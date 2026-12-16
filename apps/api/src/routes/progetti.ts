// I progetti (specifica del 27 novembre 2026): un livello facoltativo fra Area e scheda. Si creano in
// un'Area, si rinominano, si riordinano dentro l'Area, si chiudono a mano (solo se dentro non resta
// niente di aperto) e si riaprono dalla pagina dell'Area.

import { and, eq, isNull, max, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { motivoNonChiudibile, vistaProgetto, type Contesto, type Progetto } from '@todo/dominio';
import type { Esecutore } from '../db/client';
import * as schema from '../db/schema';
import type { Ambiente } from '../servizi/ambiente';
import { datiContesto, daRigaProgetto, giornata } from '../servizi/dati';
import { conflitto, contestoDa, corpo, dataFacoltativa, elencoId, idDa, idFacoltativo, nonTrovato, nonValido, testoObbligatorio } from '../servizi/richiesta';
import { cartellaPer } from './cartelle';

export async function caricaProgetto(db: Esecutore, id: string): Promise<Progetto> {
  const [r] = await db.select().from(schema.progetti).where(eq(schema.progetti.id, id));
  if (!r) throw nonTrovato('Progetto');
  return daRigaProgetto(r);
}

/**
 * Il progetto scelto per una scheda, un'attività o una ricorrente dell'Area `areaId`: deve essere
 * dello stesso contesto, della stessa Area e attivo.
 */
export async function progettoPer(db: Esecutore, progettoId: string, contesto: Contesto, areaId: string | null): Promise<Progetto> {
  const [r] = await db.select().from(schema.progetti).where(eq(schema.progetti.id, progettoId));
  if (!r || r.contesto !== contesto) throw nonValido('Il progetto non è di questo contesto.');
  if (r.areaId !== areaId) throw nonValido(`Il progetto «${r.nome}» è di un'altra Area.`);
  if (r.stato === 'chiuso') throw conflitto(`Il progetto «${r.nome}» è chiuso: riaprilo dalla pagina della sua Area.`);
  return daRigaProgetto(r);
}

/** I progetti di un contesto (o solo gli attivi), per id e Area: servono quando cambia l'Area di qualcosa. */
export async function progettiDelContesto(db: Esecutore, contesto: Contesto, soloAttivi = false): Promise<Array<{ id: string; areaId: string }>> {
  return db.select({ id: schema.progetti.id, areaId: schema.progetti.areaId }).from(schema.progetti)
    .where(and(eq(schema.progetti.contesto, contesto), ...(soloAttivi ? [eq(schema.progetti.stato, 'attivo' as const)] : [])));
}

/**
 * Un altro progetto dell'Area ha già quel nome? Senza badare alle maiuscole. `nomeArea` dice in quale
 * Area, quando non è quella della pagina (le trasformazioni e gli spostamenti).
 */
export async function doppioneProgetto(db: Esecutore, areaId: string, nome: string, tranne?: string, nomeArea?: string) {
  const [d] = await db.select({ id: schema.progetti.id, stato: schema.progetti.stato }).from(schema.progetti)
    .where(and(eq(schema.progetti.areaId, areaId), sql`lower(${schema.progetti.nome}) = lower(${nome})`));
  if (!d || d.id === tranne) return;
  const dove = nomeArea ? `in ${nomeArea}` : 'in quest\'Area';
  throw conflitto(d.stato === 'chiuso'
    ? `C'è già un progetto chiuso «${nome}» ${dove}: riaprilo dalla pagina dell'Area, oppure rinomina uno dei due.`
    : `C'è già un progetto «${nome}» ${dove}: rinomina uno dei due.`);
}
const doppione = (db: Esecutore, areaId: string, nome: string, tranne?: string) => doppioneProgetto(db, areaId, nome, tranne);

/** Un'Area viva del contesto, dove può nascere o arrivare un progetto. */
export async function areaDiArrivo(db: Esecutore, areaId: string, contesto: Contesto) {
  const [a] = await db.select().from(schema.aree).where(eq(schema.aree.id, areaId));
  if (!a || a.contesto !== contesto || a.archiviata) throw nonValido('L\'Area non è fra quelle di questo contesto.');
  return a;
}

/** Il progetto nuovo va in fondo ai progetti dell'Area. */
export async function prossimoOrdine(db: Esecutore, areaId: string): Promise<number> {
  const [{ ultimo }] = await db.select({ ultimo: max(schema.progetti.ordine) }).from(schema.progetti).where(eq(schema.progetti.areaId, areaId));
  return (ultimo ?? -1) + 1;
}

/**
 * Sposta un progetto in un'altra Area con tutto il contenuto: attività, task fuori dalle attività,
 * ricorrenti, riunioni e serie. I task dentro le attività seguono la loro attività.
 */
export async function spostaProgetto(db: Esecutore, p: Progetto, areaId: string, cartellaId: string | null): Promise<void> {
  const area = await areaDiArrivo(db, areaId, p.contesto);
  await doppioneProgetto(db, area.id, p.nome, p.id, area.nome);
  if (cartellaId) await cartellaPer(db, cartellaId, area.id);
  const ordine = await prossimoOrdine(db, area.id);
  const ora = { aggiornataAt: sql`now()` };
  await db.update(schema.progetti).set({ areaId: area.id, cartellaId, ordine, ...ora }).where(eq(schema.progetti.id, p.id));
  await db.update(schema.schede).set({ areaId: area.id, ...ora }).where(eq(schema.schede.progettoId, p.id));
  await db.update(schema.attivita).set({ areaId: area.id, ...ora }).where(and(eq(schema.attivita.progettoId, p.id), isNull(schema.attivita.schedaId)));
  await db.update(schema.ricorrenze).set({ areaId: area.id, ...ora }).where(eq(schema.ricorrenze.progettoId, p.id));
  await db.update(schema.riunioni).set({ areaId: area.id, ...ora }).where(eq(schema.riunioni.progettoId, p.id));
  await db.update(schema.serieRiunioni).set({ areaId: area.id }).where(eq(schema.serieRiunioni.progettoId, p.id));
}



export async function rotteProgetti(app: FastifyInstance, amb: Ambiente): Promise<void> {
  const { db } = amb;

  // La pagina di un progetto, attivo o chiuso: il contesto è quello del progetto.
  app.get('/viste/progetti/:id', async (req) => {
    const p = await caricaProgetto(db, idDa(corpo(req.params).id, 'Progetto'));
    const adesso = amb.adesso();
    const [g, dati] = await Promise.all([giornata(db, adesso, amb.fuso), datiContesto(db, p.contesto, adesso, amb.utenteEmail)]);
    const v = vistaProgetto(dati, g, p.id);
    if (!v) throw nonTrovato('Progetto');
    return v;
  });

  // «+ Nuovo progetto…»: nome e Area. Il nome è unico nell'Area. Il progetto nuovo va in fondo.
  app.post('/progetti', async (req) => {
    const b = corpo(req.body);
    const contesto = contestoDa(b.contesto);
    const areaId = idDa(b.areaId, 'Area');
    const nome = testoObbligatorio(b.nome, 'Nome del progetto', 120);
    const [area] = await db.select().from(schema.aree).where(eq(schema.aree.id, areaId));
    if (!area || area.contesto !== contesto || area.archiviata) throw nonValido('L\'Area non è fra quelle di questo contesto.');
    await doppione(db, areaId, nome);
    // Cartella e scadenza facoltative (gerarchia, 1° dicembre 2026).
    const cartellaId = idFacoltativo(b.cartellaId, 'Cartella') ?? null;
    if (cartellaId) await cartellaPer(db, cartellaId, areaId);
    const scadenza = dataFacoltativa(b.scadenza, 'Scadenza') ?? null;
    const [{ ultimo }] = await db.select({ ultimo: max(schema.progetti.ordine) }).from(schema.progetti).where(eq(schema.progetti.areaId, areaId));
    const [nuovo] = await db.insert(schema.progetti).values({ contesto, areaId, nome, cartellaId, scadenza, ordine: (ultimo ?? -1) + 1, creataAt: amb.adesso() })
      .returning({ id: schema.progetti.id });
    return { id: nuovo.id };
  });

  // «Modifica…»: nome, Area (il progetto passa con tutto il contenuto), cartella (dell'Area, o `null`
  // per toglierla) e scadenza.
  app.patch('/progetti/:id', async (req) => {
    const p = await caricaProgetto(db, idDa(corpo(req.params).id, 'Progetto'));
    const b = corpo(req.body);
    const nuovaArea = idFacoltativo(b.areaId, 'Area');
    const altraArea = nuovaArea && nuovaArea !== p.areaId ? nuovaArea : null;
    const modifiche: Partial<typeof schema.progetti.$inferInsert> = {};
    if (b.nome !== undefined) {
      modifiche.nome = testoObbligatorio(b.nome, 'Nome del progetto', 120);
      await doppione(db, altraArea ?? p.areaId, modifiche.nome, p.id);
    }
    const cartellaId = idFacoltativo(b.cartellaId, 'Cartella');
    const scadenza = dataFacoltativa(b.scadenza, 'Scadenza');
    if (scadenza !== undefined) modifiche.scadenza = scadenza;
    if (altraArea) {
      await db.transaction(async (tx) => {
        await spostaProgetto(tx, { ...p, nome: modifiche.nome ?? p.nome }, altraArea, cartellaId ?? null);
        if (Object.keys(modifiche).length) await tx.update(schema.progetti).set({ ...modifiche, aggiornataAt: sql`now()` }).where(eq(schema.progetti.id, p.id));
      });
      return { ok: true };
    }
    if (cartellaId !== undefined) modifiche.cartellaId = cartellaId ? await cartellaPer(db, cartellaId, p.areaId) : null;
    await db.transaction(async (tx) => {
      if (Object.keys(modifiche).length) await tx.update(schema.progetti).set({ ...modifiche, aggiornataAt: sql`now()` }).where(eq(schema.progetti.id, p.id));
      // Le riunioni seguono il progetto in un'altra cartella senza scrivere niente: la cartella si
      // ricava dal progetto. Risultano modificate, così la copia sul Mac le riscrive.
      if (modifiche.cartellaId !== undefined && modifiche.cartellaId !== (p.cartellaId ?? null)) {
        await tx.update(schema.riunioni).set({ aggiornataAt: amb.adesso() }).where(eq(schema.riunioni.progettoId, p.id));
      }
    });
    return { ok: true };
  });

  // «Chiudi il progetto»: solo se dentro non ci sono schede aperte, attività aperte o ricorrenti
  // attive. Altrimenti 409, con quello che resta, detto con i numeri.
  app.post('/progetti/:id/chiudi', async (req) => {
    const p = await caricaProgetto(db, idDa(corpo(req.params).id, 'Progetto'));
    if (p.stato === 'chiuso') return { ok: true };
    const [schede, attivita, ricorrenze] = await Promise.all([
      db.select({ progettoId: schema.schede.progettoId, stato: schema.schede.stato }).from(schema.schede).where(eq(schema.schede.progettoId, p.id)),
      db.select({ progettoId: schema.attivita.progettoId, schedaId: schema.attivita.schedaId, stato: schema.attivita.stato }).from(schema.attivita)
        .where(eq(schema.attivita.progettoId, p.id)),
      db.select({ progettoId: schema.ricorrenze.progettoId, attiva: schema.ricorrenze.attiva }).from(schema.ricorrenze).where(eq(schema.ricorrenze.progettoId, p.id)),
    ]);
    const motivo = motivoNonChiudibile(p, schede, attivita, ricorrenze);
    if (motivo) throw conflitto(motivo);
    await db.update(schema.progetti).set({ stato: 'chiuso', chiusoAt: amb.adesso(), aggiornataAt: sql`now()` }).where(eq(schema.progetti.id, p.id));
    return { ok: true };
  });

  // «Riapri», da «Progetti chiusi» della pagina dell'Area. Torna in fondo ai progetti dell'Area.
  app.post('/progetti/:id/riapri', async (req) => {
    const p = await caricaProgetto(db, idDa(corpo(req.params).id, 'Progetto'));
    if (p.stato === 'attivo') return { ok: true };
    const [{ ultimo }] = await db.select({ ultimo: max(schema.progetti.ordine) }).from(schema.progetti)
      .where(and(eq(schema.progetti.areaId, p.areaId), eq(schema.progetti.stato, 'attivo')));
    await db.update(schema.progetti).set({ stato: 'attivo', chiusoAt: null, ordine: (ultimo ?? -1) + 1, aggiornataAt: sql`now()` })
      .where(eq(schema.progetti.id, p.id));
    return { ok: true };
  });

  // «Su» e «Giù» nella vista Aree: il client manda l'ordine dei progetti attivi dell'Area.
  app.post('/aree/:id/progetti/riordina', async (req) => {
    const areaId = idDa(corpo(req.params).id, 'Area');
    const ids = elencoId(corpo(req.body).ids, 'Ordine dei progetti');
    const righe = await db.select({ id: schema.progetti.id }).from(schema.progetti).where(eq(schema.progetti.areaId, areaId));
    const dellArea = new Set(righe.map((r) => r.id));
    if (ids.some((id) => !dellArea.has(id))) throw nonValido('Nell\'ordine c\'è un progetto di un\'altra Area.');
    await db.transaction(async (tx) => {
      for (const [i, id] of ids.entries()) await tx.update(schema.progetti).set({ ordine: i }).where(eq(schema.progetti.id, id));
    });
    return { ok: true };
  });
}
