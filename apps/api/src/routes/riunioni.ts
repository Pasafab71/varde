// Le riunioni nell'app (specifica del 27 novembre 2026): la vista Riunioni con la ricerca, la pagina di
// una riunione (che alla prima lettura la segna aperta), «Modifica…», la minuta modificata sul posto,
// «Segna come inviata», «Elimina…», e le serie. Le riunioni arrivano da Claude con /ingresso/riunione.

import { and, asc, eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { PERIODI_RIUNIONI, SENZA_AREA, vistaRiunione, vistaRiunioni, vistaRiunioniPerArea, type Collocazione, type PeriodoRiunioni } from '@todo/dominio';
import * as schema from '../db/schema';
import type { Ambiente } from '../servizi/ambiente';
import { caricaRiunione, datiContesto, daRigaAttivita, daRigaSerie, daRigaVoce, giornata } from '../servizi/dati';
import {
  cercaRiunioni, collocazioneDaId, coseDellaRiunione, durataDa, htmlDa, indicizza, oraDa, partecipantiDa, scriviPartecipanti, serieDa, seriePerNome,
} from '../servizi/riunioni';
import {
  contestoDa, corpo, dataFacoltativa, dataObbligatoria, idDa, idFacoltativo, nonValido, testoFacoltativo, testoObbligatorio,
} from '../servizi/richiesta';

export async function rotteRiunioni(app: FastifyInstance, amb: Ambiente): Promise<void> {
  const { db } = amb;
  const idRiunione = (params: unknown) => idDa(corpo(params).id, 'Riunione');

  // La vista Riunioni, Elenco: filtri per Area (o `area=senza`), cartella (1° dicembre 2026), progetto,
  // scheda, persona e serie, che si combinano, e la ricerca nel titolo, nel resoconto e nella minuta
  // (indice di testo in italiano).
  app.get('/viste/riunioni', async (req) => {
    const q = corpo(req.query);
    const contesto = contestoDa(q.contesto);
    const senzaArea = q.area === SENZA_AREA;
    const filtri = {
      senzaArea,
      area: senzaArea ? null : idFacoltativo(q.area, 'Area'),
      cartella: idFacoltativo(q.cartella, 'Cartella'),
      progetto: idFacoltativo(q.progetto, 'Progetto'),
      scheda: idFacoltativo(q.scheda, 'Attività'),
      persona: idFacoltativo(q.persona, 'Persona'),
      serie: idFacoltativo(q.serie, 'Serie'),
    };
    const testo = testoFacoltativo(q.q, 'Ricerca', 200) ?? '';
    const adesso = amb.adesso();
    const [g, dati, trovate] = await Promise.all([giornata(db, adesso, amb.fuso), datiContesto(db, contesto, adesso, amb.utenteEmail), cercaRiunioni(db, contesto, testo)]);
    return vistaRiunioni(dati, g, filtri, trovate);
  });

  // La vista Riunioni, Per Area (27 novembre 2026): un riquadro per ogni Area con riunioni nel periodo
  // (30 o 90 giorni, o tutto), con la stessa ricerca della vista Elenco.
  app.get('/viste/riunioni/per-area', async (req) => {
    const q = corpo(req.query);
    const contesto = contestoDa(q.contesto);
    const periodo = (q.periodo === undefined || q.periodo === '' ? '30' : q.periodo) as PeriodoRiunioni;
    if (!PERIODI_RIUNIONI.includes(periodo)) throw nonValido('Il periodo è «30», «90» o «tutto».');
    const testo = testoFacoltativo(q.q, 'Ricerca', 200) ?? '';
    const adesso = amb.adesso();
    const [g, dati, trovate] = await Promise.all([giornata(db, adesso, amb.fuso), datiContesto(db, contesto, adesso, amb.utenteEmail), cercaRiunioni(db, contesto, testo)]);
    return vistaRiunioniPerArea(dati, g, periodo, trovate);
  });

  // La pagina di una riunione. La prima lettura la segna aperta: esce da «Riunioni nuove».
  app.get('/viste/riunioni/:id', async (req) => {
    const id = idRiunione(req.params);
    const adesso = amb.adesso();
    await db.update(schema.riunioni).set({ apertaAt: adesso }).where(and(eq(schema.riunioni.id, id), sql`${schema.riunioni.apertaAt} is null`));
    const r = await caricaRiunione(db, id);
    const [g, dati, cose] = await Promise.all([giornata(db, adesso, amb.fuso), datiContesto(db, r.contesto, adesso, amb.utenteEmail), coseDellaRiunione(db, id)]);
    return vistaRiunione(dati, g, r, cose.attivita.map(daRigaAttivita), cose.voci.map(daRigaVoce));
  });

  // «Modifica…»: titolo, data, ora, durata, Area, cartella, progetto, scheda, serie (id, nome nuovo o
  // null) e partecipanti (per nome: un nome nuovo entra nell'elenco delle persone). La cartella
  // (1° dicembre 2026) vale solo senza progetto. Cambiando Area o progetto senza dire la cartella, la
  // cartella si toglie: il menu dell'app manda sempre tutti e tre.
  app.patch('/riunioni/:id', async (req) => {
    const r = await caricaRiunione(db, idRiunione(req.params));
    const b = corpo(req.body);
    const modifiche: Partial<typeof schema.riunioni.$inferInsert> = {};
    if (b.titolo !== undefined) modifiche.titolo = testoObbligatorio(b.titolo, 'Titolo', 300);
    if (b.data !== undefined) modifiche.data = dataObbligatoria(b.data, 'Data');
    const ora = oraDa(b.ora, 'Ora');
    if (ora !== undefined) modifiche.ora = ora;
    const durata = durataDa(b.durataMin, 'Durata');
    if (durata !== undefined) modifiche.durataMin = durata;
    const cambiaPosto = b.areaId !== undefined || b.cartellaId !== undefined || b.progettoId !== undefined || b.schedaId !== undefined;
    let posto: Collocazione = { areaId: r.areaId, cartellaId: r.cartellaId, progettoId: r.progettoId, schedaId: r.schedaId };
    if (cambiaPosto) {
      const cartellaTenuta = b.areaId === undefined && b.progettoId === undefined ? r.cartellaId : null;
      posto = await collocazioneDaId(db, r.contesto, {
        areaId: b.areaId !== undefined ? (idFacoltativo(b.areaId, 'Area') ?? null) : r.areaId,
        cartellaId: b.cartellaId !== undefined ? (idFacoltativo(b.cartellaId, 'Cartella') ?? null) : cartellaTenuta,
        progettoId: b.progettoId !== undefined ? (idFacoltativo(b.progettoId, 'Progetto') ?? null) : r.progettoId,
        schedaId: b.schedaId !== undefined ? (idFacoltativo(b.schedaId, 'Attività') ?? null) : r.schedaId,
      });
      Object.assign(modifiche, posto);
    }
    await db.transaction(async (tx) => {
      if (b.serie !== undefined) modifiche.serieId = await serieDa(tx, r.contesto, b.serie, posto, 'Serie');
      // L'ultima modifica cambia anche quando cambiano solo i partecipanti: la copia sul Mac la riscrive.
      if (Object.keys(modifiche).length || b.partecipanti !== undefined) {
        await tx.update(schema.riunioni).set({ ...modifiche, aggiornataAt: amb.adesso() }).where(eq(schema.riunioni.id, r.id));
      }
      if (b.partecipanti !== undefined) await scriviPartecipanti(tx, r.id, await partecipantiDa(tx, b.partecipanti, 'Partecipanti'));
      if (modifiche.titolo) await indicizza(tx, r.id);
    });
    return { ok: true };
  });

  // La minuta modificata sul posto. Da qui in avanti l'ingresso non la riscrive più.
  app.put('/riunioni/:id/minuta', async (req) => {
    const r = await caricaRiunione(db, idRiunione(req.params));
    const minuta = htmlDa(corpo(req.body).html, 'Minuta');
    await db.update(schema.riunioni).set({ minuta, minutaModificata: true, aggiornataAt: amb.adesso() }).where(eq(schema.riunioni.id, r.id));
    await indicizza(db, r.id);
    return { ok: true, minuta };
  });

  // «Segna come inviata» (con il giorno) e il suo «Annulla» (`il: null`).
  app.post('/riunioni/:id/minuta-inviata', async (req) => {
    const r = await caricaRiunione(db, idRiunione(req.params));
    const il = dataFacoltativa(corpo(req.body).il, 'Inviata il') ?? null;
    await db.update(schema.riunioni).set({ minutaInviataIl: il, aggiornataAt: amb.adesso() }).where(eq(schema.riunioni.id, r.id));
    return { ok: true };
  });

  // «Elimina…»: la riunione sparisce. Le attività nate da lei restano, senza il collegamento; le voci
  // di Inbox ancora da smistare restano anche loro (le chiavi esterne si svuotano da sole).
  app.delete('/riunioni/:id', async (req) => {
    const r = await caricaRiunione(db, idRiunione(req.params));
    await db.delete(schema.riunioni).where(eq(schema.riunioni.id, r.id));
    return { ok: true };
  });

  app.get('/serie', async (req) => {
    const contesto = contestoDa(corpo(req.query).contesto);
    const righe = await db.select().from(schema.serieRiunioni).where(eq(schema.serieRiunioni.contesto, contesto)).orderBy(asc(schema.serieRiunioni.nome));
    return righe.map(daRigaSerie);
  });

  // Una serie nuova, con l'Area, la cartella e il progetto facoltativi. Un nome già usato restituisce quella che c'è.
  app.post('/serie', async (req) => {
    const b = corpo(req.body);
    const contesto = contestoDa(b.contesto);
    const nome = testoObbligatorio(b.nome, 'Nome della serie', 200);
    const posto = await collocazioneDaId(db, contesto, {
      areaId: idFacoltativo(b.areaId, 'Area') ?? null, cartellaId: idFacoltativo(b.cartellaId, 'Cartella') ?? null,
      progettoId: idFacoltativo(b.progettoId, 'Progetto') ?? null, schedaId: null,
    });
    return { id: await seriePerNome(db, contesto, nome, posto) };
  });
}
