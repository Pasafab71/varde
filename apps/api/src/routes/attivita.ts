// Le attività: creazione, modifica, fatta, riapri, scarta, rinvio.

import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import {
  CANALI_DELEGA, MODALITA_SCHEDA, SENZA_ORA, TIPI_ATTESA, cambiaOrario, delega, dettaglioAttivita, giornoDellAttivita, inUnGiorno, motivoNonTrasformabile, ordineConNuovoPasso,
  progettoDopoCambioArea, proponiChiusura, rinviaA, ripresaInCarico, sollecitato,
  sollecitoPredefinito, type Attivita, type CanaleDelega, type ModalitaScheda, type RichiestaOrario, type TipoAttesa, type MailDiOrigine, type Scheda,
} from '@todo/dominio';
import type { DB, Esecutore } from '../db/client';
import * as schema from '../db/schema';
import { tocca, type Ambiente } from '../servizi/ambiente';
import { attivitaDellaScheda, caricaAttivita, caricaScheda, datiContesto, giornata } from '../servizi/dati';
import {
  coloreDa, conflitto, contestoDa, corpo, dataFacoltativa, dataObbligatoria, idDa, idFacoltativo, nonValido,
  testoFacoltativo, testoObbligatorio,
} from '../servizi/richiesta';
import { areaPerNome } from './aree';
import { personaPerNome } from './persone';
import { progettiDelContesto, progettoPer } from './progetti';
import { occorrenzaChiusa } from '../servizi/ricorrenze';

type Posizione = 'in-coda' | 'prossima';

/** Riscrive l'ordine dei passi di una scheda secondo l'elenco dato. */
async function scriviOrdine(db: Esecutore, ids: string[]): Promise<void> {
  for (const [i, id] of ids.entries()) await db.update(schema.attivita).set({ ordine: i }).where(eq(schema.attivita.id, id));
}

/** Una scheda in cui si può scrivere: dello stesso contesto e non chiusa. */
async function schedaDiDestinazione(db: DB, schedaId: string, contesto: Attivita['contesto']): Promise<Scheda> {
  const scheda = await caricaScheda(db, schedaId);
  if (scheda.contesto !== contesto) throw nonValido('L\'attività è di un altro contesto.');
  if (scheda.stato === 'chiusa') throw conflitto(`L'attività «${scheda.titolo}» è chiusa: riaprila per aggiungere task.`);
  return scheda;
}

/** Dopo una fatta o una scartata: c'è da proporre la chiusura della scheda? */
async function propostaDiChiusura(db: DB, schedaId: string | null) {
  if (!schedaId) return { proponiChiusura: false, scheda: null };
  const scheda = await caricaScheda(db, schedaId);
  const passi = await attivitaDellaScheda(db, schedaId);
  return { proponiChiusura: proponiChiusura(scheda, passi), scheda: { id: scheda.id, titolo: scheda.titolo } };
}

/**
 * Il giorno e l'ora chiesti da una richiesta (vista Agenda, 1° dicembre 2026): `data` (il giorno
 * dell'attività), `pianificataIl`, `ora`, `durataMin`. I campi assenti restano `undefined`.
 */
function richiestaOrario(b: Record<string, unknown>): RichiestaOrario {
  const testoOra = (v: unknown) => (v === undefined ? undefined : v === null || v === '' ? null : String(v));
  const durata = (v: unknown) => {
    if (v === undefined || v === null) return v;
    if (typeof v !== 'number') throw nonValido('Durata: un numero di minuti.');
    return v;
  };
  return {
    data: dataFacoltativa(b.data, 'Giorno'),
    pianificataIl: dataFacoltativa(b.pianificataIl, 'Data pianificata'),
    ora: testoOra(b.ora),
    durataMin: durata(b.durataMin),
  };
}

export async function rotteAttivita(app: FastifyInstance, amb: Ambiente): Promise<void> {
  const { db } = amb;
  const idAttivita = (params: unknown) => idDa(corpo(params).id, 'Task');

  // Il dettaglio: l'attività, i giorni dei comandi, e le schede e le Aree in cui si può spostare. Se
  // l'attività è nata da una mail, o da una voce di Claude, anche quella, con i dati che aveva in Inbox
  // (riquadro «Dalla mail» o «Da Claude»).
  app.get('/attivita/:id', async (req) => {
    const a = await caricaAttivita(db, idAttivita(req.params));
    const adesso = amb.adesso();
    const v = schema.inboxVoci;
    const [g, dati, [collegamento], [voce]] = await Promise.all([
      giornata(db, adesso, amb.fuso),
      datiContesto(db, a.contesto, adesso, amb.utenteEmail),
      db.select({ fonte: schema.collegamentiPosta.fonte, threadId: schema.collegamentiPosta.threadId, riferimento: schema.collegamentiPosta.riferimento })
        .from(schema.collegamentiPosta).where(eq(schema.collegamentiPosta.attivitaId, a.id)).limit(1),
      db.select().from(v).where(and(eq(v.attivitaId, a.id), inArray(v.fonte, ['outlook', 'gmail', 'claude']))).orderBy(desc(v.aggiornataAt)).limit(1),
    ]);
    const mail: MailDiOrigine | null = voce && (voce.fonte === 'outlook' || voce.fonte === 'gmail' || voce.fonte === 'claude') ? {
      fonte: voce.fonte,
      mittenteNome: voce.mittenteNome,
      mittenteEmail: voce.mittenteEmail,
      data: voce.dataMail?.toISOString() ?? null,
      oggetto: voce.oggetto,
      richiesta: voce.richiestaTestuale,
      riferimento: voce.riferimento,
      casella: voce.casella,
    } : null;
    return dettaglioAttivita(dati, g, a, collegamento ?? null, mail);
  });

  // Un'attività nuova: dall'aggiunta nella scheda, o dalla finestra «Nuova attività» del pulsante +
  // (0.9.0), che può anche metterla in Un giorno (`unGiorno`) o farla nascere delegata (`persona`:
  // delegata oggi, con il sollecito predefinito, senza data pianificata). Un'attività senza scheda
  // senza data non resterebbe in nessuna vista: la finestra la manda a oggi.
  app.post('/attivita', async (req) => {
    const b = corpo(req.body);
    const contesto = contestoDa(b.contesto);
    const titolo = testoObbligatorio(b.titolo, 'Titolo del task', 300);
    const schedaId = idFacoltativo(b.schedaId, 'Attività') ?? null;
    let pianificataIl = dataFacoltativa(b.pianificataIl, 'Data pianificata') ?? null;
    const scadenza = dataFacoltativa(b.scadenza, 'Scadenza') ?? null;
    const note = testoFacoltativo(b.note, 'Note') ?? null;
    const posizione: Posizione = b.posizione === 'prossima' ? 'prossima' : 'in-coda';
    const unGiorno = b.unGiorno === true;
    const nomePersona = testoFacoltativo(b.persona, 'Persona', 120) ?? null;
    if (unGiorno && nomePersona) throw nonValido('Un task in Un giorno non si delega.');
    if (schedaId) await schedaDiDestinazione(db, schedaId, contesto);
    const areaId = schedaId ? null : (idFacoltativo(b.areaId, 'Area') ?? null);
    // Il progetto vale solo fuori dalle schede (dentro vale quello della scheda): la finestra lo manda
    // quando si parte dalla pagina di un progetto.
    const progettoId = schedaId ? null : (idFacoltativo(b.progettoId, 'Progetto') ?? null);
    if (progettoId) await progettoPer(db, progettoId, contesto, areaId);
    const g = await giornata(db, amb.adesso(), amb.fuso);
    let stato: Partial<typeof schema.attivita.$inferInsert> = {};
    if (unGiorno) {
      stato = inUnGiorno(null);
      pianificataIl = null;
    } else if (nomePersona) {
      const personaId = await personaPerNome(db, nomePersona);
      const sollecitoIl = sollecitoPredefinito(g.oggi, contesto, g.imp.giorniSollecito, g.imp.ferie);
      stato = delega({ personaId: null, delegataIl: null, tipoAttesa: 'delega' }, { personaId, canale: null, sollecitoIl, tipo: 'delega' }, g.oggi);
      pianificataIl = null;
    }

    // L'ora facoltativa accanto alla data (vista Agenda, 1° dicembre 2026): vale solo con la data.
    let orario: { ora: string | null; durataMin: number | null } = SENZA_ORA;
    const { ora, durataMin } = richiestaOrario(b);
    if (ora) {
      const base = { personaId: null, pianificataIl, sollecitoIl: null, rinvii: 0, primaDiTutto: null, primaDiTuttoIl: null, ora: null, durataMin: null } as unknown as Attivita;
      const esito = cambiaOrario(base, { ora, durataMin }, g.oggi);
      if ('errore' in esito) throw nonValido(esito.errore);
      orario = { ora: esito.modifiche.ora ?? null, durataMin: esito.modifiche.durataMin ?? null };
    }

    const id = await db.transaction(async (tx) => {
      const [nuova] = await tx.insert(schema.attivita)
        .values({ contesto, titolo, schedaId, areaId, progettoId, pianificataIl, scadenza, note, ...stato, ...orario, creataAt: amb.adesso() })
        .returning({ id: schema.attivita.id });
      if (schedaId) {
        const passi = (await tx.select().from(schema.attivita).where(eq(schema.attivita.schedaId, schedaId)))
          .filter((r) => r.id !== nuova.id)
          .map((r) => ({ id: r.id, stato: r.stato, ordine: r.ordine, creataAt: r.creataAt.toISOString() }));
        await scriviOrdine(tx, ordineConNuovoPasso(passi, nuova.id, posizione));
      }
      return nuova.id;
    });
    await tocca(db, schedaId, amb.adesso());
    return { id };
  });

  app.patch('/attivita/:id', async (req) => {
    const a = await caricaAttivita(db, idAttivita(req.params));
    const b = corpo(req.body);
    const modifiche: Partial<typeof schema.attivita.$inferInsert> = {};
    if (b.titolo !== undefined) modifiche.titolo = testoObbligatorio(b.titolo, 'Titolo del task', 300);
    const note = testoFacoltativo(b.note, 'Note');
    if (note !== undefined) modifiche.note = note;
    const scadenza = dataFacoltativa(b.scadenza, 'Scadenza');
    if (scadenza !== undefined) modifiche.scadenza = scadenza;
    // Il giorno e l'ora: dal campo «Pianificata» e dall'ora del dettaglio, o dal trascinamento
    // nell'Agenda (`data`, `ora`, `durataMin`). Un giorno che cambia senza ora toglie l'ora.
    const orario = richiestaOrario(b);
    if (Object.values(orario).some((v) => v !== undefined)) {
      const { oggi } = await giornata(db, amb.adesso(), amb.fuso);
      const esito = cambiaOrario(a, orario, oggi);
      if ('errore' in esito) throw nonValido(esito.errore);
      Object.assign(modifiche, esito.modifiche);
    }
    // Lo spostamento con «Dove» (gerarchia, 1° dicembre 2026) toglie il task dall'attività e gli dà
    // Area e progetto nella stessa richiesta: Area e progetto valgono se dopo la modifica il task
    // sta fuori dalle attività.
    const schedaId = idFacoltativo(b.schedaId, 'Attività');
    const cambiaScheda = schedaId !== undefined && schedaId !== a.schedaId;
    const fuoriDopo = cambiaScheda ? schedaId === null : a.schedaId === null;
    const areaId = idFacoltativo(b.areaId, 'Area');
    if (areaId !== undefined && fuoriDopo) modifiche.areaId = areaId;
    // Il progetto di un'attività fuori dalle schede sta nella sua Area: cambiando l'Area, resta solo
    // se è della nuova.
    if (fuoriDopo) {
      const nuovaArea = modifiche.areaId !== undefined ? modifiche.areaId : a.areaId;
      const progettoId = idFacoltativo(b.progettoId, 'Progetto');
      if (progettoId !== undefined && progettoId !== a.progettoId) {
        if (progettoId) await progettoPer(db, progettoId, a.contesto, nuovaArea);
        modifiche.progettoId = progettoId;
      } else if (nuovaArea !== a.areaId) {
        modifiche.progettoId = progettoDopoCambioArea(a.progettoId, await progettiDelContesto(db, a.contesto), nuovaArea);
      }
    }
    const riguardaIl = dataFacoltativa(b.riguardaIl, 'Riguarda il');
    if (riguardaIl !== undefined) modifiche.riguardaIl = riguardaIl;

    // Lo spostamento in un'altra scheda (o fuori, sciolta): in coda alla nuova scheda.
    if (cambiaScheda) {
      if (schedaId) {
        await schedaDiDestinazione(db, schedaId, a.contesto);
        const passi = await attivitaDellaScheda(db, schedaId);
        modifiche.ordine = passi.length ? Math.max(...passi.map((p) => p.ordine)) + 1 : 0;
        modifiche.areaId = null;
        // In una scheda vale il progetto della scheda.
        modifiche.progettoId = null;
      }
      modifiche.schedaId = schedaId;
    }
    if (Object.keys(modifiche).length === 0) return { ok: true };
    await db.update(schema.attivita).set({ ...modifiche, aggiornataAt: sql`now()` }).where(eq(schema.attivita.id, a.id));
    await tocca(db, a.schedaId, amb.adesso());
    if (cambiaScheda) await tocca(db, schedaId, amb.adesso());
    return { ok: true };
  });

  // «Trasforma in attività…» (nel codice «in scheda»): il task diventa il primo task di un'attività
  // nuova con il suo nome, nello stesso posto (Area e progetto), e tiene date, note, delega e mail.
  // Si sceglie l'ordine dei task e il colore. Un task dentro un'attività non si trasforma (gerarchia,
  // 1° dicembre 2026). `titolo`, `passi` e `area` restano per compatibilità: senza, l'attività prende il
  // nome del task e il suo posto.
  app.post('/attivita/:id/trasforma-in-scheda', async (req) => {
    const a = await caricaAttivita(db, idAttivita(req.params));
    const motivo = motivoNonTrasformabile(a);
    if (motivo) throw conflitto(motivo);
    const b = corpo(req.body);
    const titolo = b.titolo === undefined ? a.titolo.slice(0, 200) : testoObbligatorio(b.titolo, 'Titolo dell\'attività', 200);
    const colore = coloreDa(b.colore);
    if (b.modalita !== undefined && !MODALITA_SCHEDA.includes(b.modalita as ModalitaScheda)) throw nonValido('L\'ordine dei task è «sequenziale» o «parallela».');
    const modalita = (b.modalita ?? 'sequenziale') as ModalitaScheda;
    const scadenza = b.scadenza === undefined ? null : dataFacoltativa(b.scadenza, 'Scadenza') ?? null;
    const nomeArea = testoFacoltativo(b.area, 'Area', 80);
    if (b.passi !== undefined && (!Array.isArray(b.passi) || b.passi.some((p) => typeof p !== 'string'))) throw nonValido('I task sono un elenco di titoli.');
    const passi = b.passi === undefined ? [a.titolo] : (b.passi as string[]).map((p) => p.trim()).filter(Boolean).map((p) => testoObbligatorio(p, 'Task', 300));
    if (passi.length === 0) throw nonValido('Scrivi almeno il primo task: è il task di adesso.');
    const adesso = amb.adesso();
    const progetti = await progettiDelContesto(db, a.contesto, true);

    const id = await db.transaction(async (tx) => {
      const areaId = nomeArea === undefined ? a.areaId : nomeArea ? await areaPerNome(tx, a.contesto, nomeArea) : null;
      const progettoId = progettoDopoCambioArea(a.progettoId, progetti, areaId);
      const [nuova] = await tx.insert(schema.schede)
        .values({ contesto: a.contesto, titolo, colore, modalita, scadenza, areaId, progettoId, toccataAt: adesso, creataAt: adesso })
        .returning({ id: schema.schede.id });
      await tx.update(schema.attivita)
        .set({ schedaId: nuova.id, areaId: null, progettoId: null, ordine: 0, titolo: passi[0], aggiornataAt: sql`now()` })
        .where(eq(schema.attivita.id, a.id));
      for (const [i, t] of passi.slice(1).entries()) {
        await tx.insert(schema.attivita).values({ contesto: a.contesto, titolo: t, schedaId: nuova.id, ordine: i + 1, creataAt: adesso });
      }
      return nuova.id;
    });
    return { id };
  });

  // «Domani» e «Scegli giorno…». Su una delegata spostano il sollecito, senza contare un rinvio.
  app.post('/attivita/:id/rinvia', async (req) => {
    const a = await caricaAttivita(db, idAttivita(req.params));
    if (a.stato !== 'aperta') throw conflitto('Si rinviano solo i task aperti.');
    const data = dataObbligatoria(corpo(req.body).data, 'Nuova data');
    const { oggi } = await giornata(db, amb.adesso(), amb.fuso);
    const modifiche = a.personaId ? { sollecitoIl: data } : rinviaA(a, data, oggi);
    // Un rinvio a un altro giorno toglie l'ora: l'orario di un giorno non vale per un altro.
    const senzaOra = data !== giornoDellAttivita(a) ? SENZA_ORA : {};
    await db.update(schema.attivita).set({ ...modifiche, ...senzaOra, aggiornataAt: sql`now()` }).where(eq(schema.attivita.id, a.id));
    await tocca(db, a.schedaId, amb.adesso());
    return { ok: true };
  });

  // Un giorno: l'attività esce dalle viste, con «riguarda il» facoltativo.
  app.post('/attivita/:id/un-giorno', async (req) => {
    const a = await caricaAttivita(db, idAttivita(req.params));
    if (a.stato !== 'aperta' && a.stato !== 'un_giorno') throw conflitto('In Un giorno vanno solo i task aperti.');
    const riguardaIl = dataFacoltativa(corpo(req.body).riguardaIl, 'Riguarda il') ?? null;
    await db.update(schema.attivita).set({ ...inUnGiorno(riguardaIl), aggiornataAt: sql`now()` }).where(eq(schema.attivita.id, a.id));
    await tocca(db, a.schedaId, amb.adesso());
    return { ok: true };
  });

  // La delega: persona (scritta per nome, l'elenco cresce da solo), canale facoltativo, sollecito
  // (predefinito: 3 giorni lavorativi). Si usa anche per cambiare una delega già fatta. Con
  // `tipo: 'risposta'` è «Metti in attesa…»: Fabrizio ha fatto la sua parte e aspetta la risposta
  // della persona. Senza `tipo` una delega resta delega, e un'attesa resta attesa.
  app.post('/attivita/:id/delega', async (req) => {
    const a = await caricaAttivita(db, idAttivita(req.params));
    if (a.stato !== 'aperta') throw conflitto('Si delegano, o si mettono in attesa, solo i task aperti.');
    const b = corpo(req.body);
    let tipo: TipoAttesa | undefined;
    if (b.tipo !== undefined && b.tipo !== null) {
      if (!TIPI_ATTESA.includes(b.tipo as TipoAttesa)) throw nonValido('Il tipo è «delega» o «risposta».');
      tipo = b.tipo as TipoAttesa;
    }
    const nome = testoObbligatorio(b.persona, 'Persona', 120);
    let canale: CanaleDelega | null = null;
    if (b.canale !== undefined && b.canale !== null && b.canale !== '') {
      if (!CANALI_DELEGA.includes(b.canale as CanaleDelega)) throw nonValido('Il canale è mail, teams, voce o altro.');
      canale = b.canale as CanaleDelega;
    }
    const g = await giornata(db, amb.adesso(), amb.fuso);
    const sollecitoIl = dataFacoltativa(b.sollecitoIl, 'Sollecito') ?? sollecitoPredefinito(g.oggi, a.contesto, g.imp.giorniSollecito, g.imp.ferie);
    const personaId = await personaPerNome(db, nome);
    await db.update(schema.attivita).set({ ...delega(a, { personaId, canale, sollecitoIl, tipo }, g.oggi), aggiornataAt: sql`now()` })
      .where(eq(schema.attivita.id, a.id));
    await tocca(db, a.schedaId, amb.adesso());
    return { ok: true, personaId };
  });

  // «Sollecitato»: il sollecito va avanti dei giorni predefiniti, da oggi.
  app.post('/attivita/:id/sollecitato', async (req) => {
    const a = await caricaAttivita(db, idAttivita(req.params));
    if (!a.personaId) throw conflitto('Il task non è delegato e non aspetta una risposta.');
    const g = await giornata(db, amb.adesso(), amb.fuso);
    const modifiche = sollecitato(a.contesto, g.oggi, g.imp.giorniSollecito, g.imp.ferie);
    await db.update(schema.attivita).set({ ...modifiche, rispostaArrivataAt: null, aggiornataAt: sql`now()` }).where(eq(schema.attivita.id, a.id));
    await tocca(db, a.schedaId, amb.adesso());
    return { ok: true, sollecitoIl: modifiche.sollecitoIl };
  });

  // «Ripresa in carico», o «Togli dall'attesa»: la delega o l'attesa si toglie e l'attività torna da
  // fare oggi.
  app.post('/attivita/:id/ripresa-in-carico', async (req) => {
    const a = await caricaAttivita(db, idAttivita(req.params));
    if (!a.personaId) return { ok: true };
    const { oggi } = await giornata(db, amb.adesso(), amb.fuso);
    const r = ripresaInCarico(oggi);
    await db.update(schema.attivita).set({ ...r, rispostaArrivataAt: null, aggiornataAt: sql`now()` }).where(eq(schema.attivita.id, a.id));
    await tocca(db, a.schedaId, amb.adesso());
    return { ok: true };
  });

  app.post('/attivita/:id/fatta', async (req) => {
    const a = await caricaAttivita(db, idAttivita(req.params));
    if (a.stato !== 'fatta') {
      // Fatta, lascia il suo posto in Prima di tutto (analisi funzionale, «Prima di tutto»).
      await db.update(schema.attivita)
        .set({ stato: 'fatta', fattaAt: amb.adesso(), primaDiTutto: null, primaDiTuttoIl: null, aggiornataAt: sql`now()` })
        .where(eq(schema.attivita.id, a.id));
      await tocca(db, a.schedaId, amb.adesso());
      await occorrenzaChiusa(db, a.ricorrenzaId, (await giornata(db, amb.adesso(), amb.fuso)).oggi);
    }
    return propostaDiChiusura(db, a.schedaId);
  });

  app.post('/attivita/:id/scarta', async (req) => {
    const a = await caricaAttivita(db, idAttivita(req.params));
    if (a.stato !== 'scartata') {
      await db.update(schema.attivita)
        .set({ stato: 'scartata', fattaAt: null, primaDiTutto: null, primaDiTuttoIl: null, aggiornataAt: sql`now()` })
        .where(eq(schema.attivita.id, a.id));
      await tocca(db, a.schedaId, amb.adesso());
      // Scartare un'occorrenza è saltare questa volta: per le ricorrenti dal completamento la
      // prossima si conta da oggi.
      if (a.stato === 'aperta') await occorrenzaChiusa(db, a.ricorrenzaId, (await giornata(db, amb.adesso(), amb.fuso)).oggi);
    }
    return propostaDiChiusura(db, a.schedaId);
  });

  app.post('/attivita/:id/riapri', async (req) => {
    const a = await caricaAttivita(db, idAttivita(req.params));
    if (a.stato === 'aperta') return { ok: true };
    if (a.schedaId) {
      const scheda = await caricaScheda(db, a.schedaId);
      if (scheda.stato === 'chiusa') throw conflitto(`L'attività «${scheda.titolo}» è chiusa: riaprila prima.`);
    }
    // Da Un giorno torna aperta senza data: si ritrova in Tutte le attività, fra quelle senza data.
    await db.update(schema.attivita).set({ stato: 'aperta', fattaAt: null, riguardaIl: null, aggiornataAt: sql`now()` }).where(eq(schema.attivita.id, a.id));
    await tocca(db, a.schedaId, amb.adesso());
    return { ok: true };
  });
}
