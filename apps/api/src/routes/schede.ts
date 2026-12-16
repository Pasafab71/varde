// Le schede: creazione, modifica, ordine dei passi, chiusura e riapertura.

import { and, eq, inArray, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { MODALITA_SCHEDA, progettoDopoCambioArea, schedaAttiva, vistaScheda, type ModalitaScheda, type StatoScheda } from '@todo/dominio';
import * as schema from '../db/schema';
import { tocca, type Ambiente } from '../servizi/ambiente';
import { attivitaDellaScheda, caricaScheda, datiContesto, giornata } from '../servizi/dati';
import {
  conflitto, contestoDa, coloreDa, corpo, dataFacoltativa, elencoId, idDa, idFacoltativo, nonValido, testoFacoltativo, testoObbligatorio,
} from '../servizi/richiesta';
import { areaPerNome } from './aree';
import { progettiDelContesto, progettoPer } from './progetti';

/** Il campo Area di una scheda arriva come nome: vuoto toglie l'Area, un nome nuovo la crea. */
async function areaDalNome(amb: Ambiente, contesto: 'lavoro' | 'personale', valore: unknown): Promise<string | null | undefined> {
  const nome = testoFacoltativo(valore, 'Area', 80);
  if (nome === undefined) return undefined;
  if (nome === null) return null;
  return areaPerNome(amb.db, contesto, nome);
}

export async function rotteSchede(app: FastifyInstance, amb: Ambiente): Promise<void> {
  const { db } = amb;

  app.get('/schede/:id', async (req) => {
    const scheda = await caricaScheda(db, idDa(corpo(req.params).id, 'Attività'));
    const adesso = amb.adesso();
    const [g, passi, dati] = await Promise.all([
      giornata(db, adesso, amb.fuso),
      attivitaDellaScheda(db, scheda.id),
      datiContesto(db, scheda.contesto, adesso, amb.utenteEmail),
    ]);
    return vistaScheda(dati, g, scheda, passi);
  });

  app.post('/schede', async (req) => {
    const b = corpo(req.body);
    const contesto = contestoDa(b.contesto);
    const titolo = testoObbligatorio(b.titolo, 'Titolo dell\'attività', 200);
    const colore = coloreDa(b.colore);
    const scadenza = dataFacoltativa(b.scadenza, 'Scadenza') ?? null;
    const areaId = (await areaDalNome(amb, contesto, b.area)) ?? null;
    // Il progetto, se c'è, è un progetto attivo della stessa Area.
    const progettoId = idFacoltativo(b.progettoId, 'Progetto') ?? null;
    if (progettoId) await progettoPer(db, progettoId, contesto, areaId);
    const [nuova] = await db.insert(schema.schede).values({ contesto, titolo, colore, scadenza, areaId, progettoId, toccataAt: amb.adesso(), creataAt: amb.adesso() })
      .returning({ id: schema.schede.id });
    return { id: nuova.id };
  });

  app.patch('/schede/:id', async (req) => {
    const scheda = await caricaScheda(db, idDa(corpo(req.params).id, 'Attività'));
    const b = corpo(req.body);
    const modifiche: Partial<typeof schema.schede.$inferInsert> = {};
    if (b.titolo !== undefined) modifiche.titolo = testoObbligatorio(b.titolo, 'Titolo dell\'attività', 200);
    if (b.colore !== undefined) modifiche.colore = coloreDa(b.colore);
    const scadenza = dataFacoltativa(b.scadenza, 'Scadenza');
    if (scadenza !== undefined) modifiche.scadenza = scadenza;
    const riguardaIl = dataFacoltativa(b.riguardaIl, 'Riguarda il');
    if (riguardaIl !== undefined) modifiche.riguardaIl = riguardaIl;
    if (b.modalita !== undefined) {
      if (!MODALITA_SCHEDA.includes(b.modalita as ModalitaScheda)) throw nonValido('La modalità è «sequenziale» o «parallela».');
      modifiche.modalita = b.modalita as ModalitaScheda;
    }
    const areaId = await areaDalNome(amb, scheda.contesto, b.area);
    if (areaId !== undefined) modifiche.areaId = areaId;
    // Il progetto sta nell'Area della scheda. Cambiando l'Area, se il progetto non è di quell'Area il
    // campo Progetto si svuota (specifica del 27 novembre 2026, criterio 3).
    const nuovaArea = areaId !== undefined ? areaId : scheda.areaId;
    const progettoId = idFacoltativo(b.progettoId, 'Progetto');
    if (progettoId !== undefined && progettoId !== scheda.progettoId) {
      if (progettoId) await progettoPer(db, progettoId, scheda.contesto, nuovaArea);
      modifiche.progettoId = progettoId;
    } else if (nuovaArea !== scheda.areaId) {
      modifiche.progettoId = progettoDopoCambioArea(scheda.progettoId, await progettiDelContesto(db, scheda.contesto), nuovaArea);
    }
    if (Object.keys(modifiche).length === 0) return { ok: true };
    await db.update(schema.schede).set({ ...modifiche, aggiornataAt: sql`now()` }).where(eq(schema.schede.id, scheda.id));
    return { ok: true };
  });

  // Il client manda l'elenco completo dei passi nel nuovo ordine.
  app.post('/schede/:id/riordina', async (req) => {
    const scheda = await caricaScheda(db, idDa(corpo(req.params).id, 'Attività'));
    const ids = elencoId(corpo(req.body).ids, 'Ordine dei task');
    const passi = await attivitaDellaScheda(db, scheda.id);
    const presenti = new Set(passi.map((a) => a.id));
    if (ids.length !== passi.length || ids.some((id) => !presenti.has(id))) {
      throw nonValido('L\'ordine deve contenere tutti e soli i task dell\'attività.');
    }
    await db.transaction(async (tx) => {
      for (const [i, id] of ids.entries()) await tx.update(schema.attivita).set({ ordine: i }).where(eq(schema.attivita.id, id));
    });
    await tocca(db, scheda.id, amb.adesso());
    return { ok: true };
  });

  app.post('/schede/:id/chiudi', async (req) => {
    const scheda = await caricaScheda(db, idDa(corpo(req.params).id, 'Attività'));
    if (scheda.stato === 'chiusa') return { ok: true };
    const aperte = (await attivitaDellaScheda(db, scheda.id)).filter((a) => a.stato === 'aperta').length;
    if (aperte > 0) {
      throw conflitto(aperte === 1
        ? 'L\'attività ha ancora un task aperto: fallo o scartalo prima di chiudere.'
        : `L'attività ha ancora ${aperte} task aperti: falli o scartali prima di chiudere.`);
    }
    await db.update(schema.schede).set({ stato: 'chiusa', chiusaAt: amb.adesso(), aggiornataAt: sql`now()` }).where(eq(schema.schede.id, scheda.id));
    return { ok: true };
  });

  // Lo stato di una scheda che lavora: in corso, attiva o in un giorno (con «riguarda il»
  // facoltativo). Una chiusa si riapre con /riapri.
  app.post('/schede/:id/stato', async (req) => {
    const scheda = await caricaScheda(db, idDa(corpo(req.params).id, 'Attività'));
    const b = corpo(req.body);
    const stato = b.stato as StatoScheda;
    if (!['in_corso', 'attiva', 'un_giorno'].includes(stato)) throw nonValido('Lo stato è «in_corso», «attiva» o «un_giorno».');
    if (scheda.stato === 'chiusa') throw conflitto(`L'attività «${scheda.titolo}» è chiusa: riaprila prima.`);
    const riguardaIl = stato === 'un_giorno' ? (dataFacoltativa(b.riguardaIl, 'Riguarda il') ?? null) : null;
    await db.update(schema.schede).set({ stato, riguardaIl, aggiornataAt: sql`now()` }).where(eq(schema.schede.id, scheda.id));
    await tocca(db, scheda.id, amb.adesso());
    return { ok: true };
  });

  // «Dove eri rimasto», scritto da Fabrizio nell'app. Claude lo scrive da /ingresso/ripresa.
  app.post('/schede/:id/ripresa', async (req) => {
    const scheda = await caricaScheda(db, idDa(corpo(req.params).id, 'Attività'));
    const testo = testoFacoltativo(corpo(req.body).testo, 'Dove eri rimasto', 2000) ?? null;
    const adesso = amb.adesso();
    await db.update(schema.schede)
      .set({ ripresaTesto: testo, ripresaAutore: testo ? 'tu' : null, ripresaAt: testo ? adesso : null, toccataAt: adesso, aggiornataAt: sql`now()` })
      .where(eq(schema.schede.id, scheda.id));
    return { ok: true };
  });

  // «Elimina» di una scheda in un giorno (Revisione settimanale): le attività aperte si scartano e la
  // scheda si chiude. Si ritrova fra le chiuse e si può riaprire.
  app.post('/schede/:id/scarta', async (req) => {
    const scheda = await caricaScheda(db, idDa(corpo(req.params).id, 'Attività'));
    if (scheda.stato === 'chiusa') return { ok: true };
    await db.transaction(async (tx) => {
      await tx.update(schema.attivita)
        .set({ stato: 'scartata', primaDiTutto: null, primaDiTuttoIl: null, aggiornataAt: sql`now()` })
        .where(and(eq(schema.attivita.schedaId, scheda.id), inArray(schema.attivita.stato, ['aperta', 'un_giorno'])));
      await tx.update(schema.schede).set({ stato: 'chiusa', chiusaAt: amb.adesso(), riguardaIl: null, aggiornataAt: sql`now()` })
        .where(eq(schema.schede.id, scheda.id));
    });
    return { ok: true };
  });

  // «Elimina…» nella testata della scheda: cancella davvero la scheda e tutte le sue attività, dopo la
  // conferma nell'app. Con loro vanno i collegamenti alla posta e le voci di Inbox che riportavano la
  // scheda o una sua attività da Un giorno. Le mail già smistate restano in Inbox, senza l'attività,
  // così la stessa mail non rientra.
  app.delete('/schede/:id', async (req) => {
    const scheda = await caricaScheda(db, idDa(corpo(req.params).id, 'Attività'));
    const ids = (await attivitaDellaScheda(db, scheda.id)).map((a) => a.id);
    await db.transaction(async (tx) => {
      await tx.delete(schema.inboxVoci).where(and(eq(schema.inboxVoci.rientroTipo, 'scheda'), eq(schema.inboxVoci.rientroId, scheda.id)));
      if (ids.length > 0) {
        await tx.delete(schema.inboxVoci).where(and(eq(schema.inboxVoci.rientroTipo, 'attivita'), inArray(schema.inboxVoci.rientroId, ids)));
        await tx.update(schema.inboxVoci).set({ attivitaId: null, aggiornataAt: sql`now()` }).where(inArray(schema.inboxVoci.attivitaId, ids));
        await tx.delete(schema.collegamentiPosta).where(inArray(schema.collegamentiPosta.attivitaId, ids));
        await tx.delete(schema.attivita).where(eq(schema.attivita.schedaId, scheda.id));
      }
      await tx.delete(schema.schede).where(eq(schema.schede.id, scheda.id));
    });
    return { ok: true, attivita: ids.length };
  });

  app.post('/schede/:id/riapri', async (req) => {
    const scheda = await caricaScheda(db, idDa(corpo(req.params).id, 'Attività'));
    if (schedaAttiva(scheda)) return { ok: true };
    await db.update(schema.schede).set({ stato: 'attiva', chiusaAt: null, riguardaIl: null, aggiornataAt: sql`now()` }).where(eq(schema.schede.id, scheda.id));
    await tocca(db, scheda.id, amb.adesso());
    return { ok: true };
  });
}
