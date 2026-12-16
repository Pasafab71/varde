// Le Aree. Si creano anche dal campo Area di una scheda, scrivendo un nome nuovo.

import { and, asc, count, eq, inArray, max, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { coloreARotazione, motivoAreaNonEliminabile, type ContenutoArea, type Contesto } from '@todo/dominio';
import type { Esecutore } from '../db/client';
import * as schema from '../db/schema';
import type { Ambiente } from '../servizi/ambiente';
import { daRigaArea } from '../servizi/dati';
import { coloreDa, conflitto, contestoDa, corpo, elencoId, idDa, nonTrovato, nonValido, testoObbligatorio } from '../servizi/richiesta';

/**
 * L'Area con quel nome nel contesto, senza badare alle maiuscole. Se non c'è, la crea in fondo, con il
 * colore successivo della tavolozza.
 */
export async function areaPerNome(db: Esecutore, contesto: Contesto, nome: string): Promise<string> {
  const pulito = nome.trim();
  const condizione = and(eq(schema.aree.contesto, contesto), sql`lower(${schema.aree.nome}) = lower(${pulito})`);
  const [esistente] = await db.select({ id: schema.aree.id, archiviata: schema.aree.archiviata }).from(schema.aree).where(condizione);
  if (esistente) {
    if (esistente.archiviata) await db.update(schema.aree).set({ archiviata: false }).where(eq(schema.aree.id, esistente.id));
    return esistente.id;
  }
  const [{ ultimo, quante }] = await db.select({ ultimo: max(schema.aree.ordine), quante: count() }).from(schema.aree).where(eq(schema.aree.contesto, contesto));
  const [nuova] = await db.insert(schema.aree).values({ contesto, nome: pulito, ordine: (ultimo ?? -1) + 1, colore: coloreARotazione(quante) })
    .onConflictDoNothing().returning({ id: schema.aree.id });
  if (nuova) return nuova.id;
  // Creata nel frattempo da un'altra richiesta: si rilegge.
  const [riletta] = await db.select({ id: schema.aree.id }).from(schema.aree).where(condizione);
  return riletta.id;
}

/** Quello che c'è in un'Area, contato: decide se si può eliminare (dominio, `eliminaArea.ts`). */
export async function contenutoArea(db: Esecutore, areaId: string): Promise<ContenutoArea> {
  // Una query alla volta: dentro una transazione il client è uno solo.
  const quanti = async (q: () => Promise<Array<{ n: number }>>) => Number((await q())[0]?.n ?? 0);
  const conteggi: number[] = [];
  for (const q of [
    () => db.select({ n: count() }).from(schema.cartelle).where(eq(schema.cartelle.areaId, areaId)),
    () => db.select({ n: count() }).from(schema.progetti).where(eq(schema.progetti.areaId, areaId)),
    () => db.select({ n: count() }).from(schema.schede).where(and(eq(schema.schede.areaId, areaId), inArray(schema.schede.stato, ['in_corso', 'attiva', 'un_giorno']))),
    () => db.select({ n: count() }).from(schema.schede).where(and(eq(schema.schede.areaId, areaId), eq(schema.schede.stato, 'chiusa'))),
    () => db.select({ n: count() }).from(schema.attivita).where(and(eq(schema.attivita.areaId, areaId), inArray(schema.attivita.stato, ['aperta', 'un_giorno']))),
    () => db.select({ n: count() }).from(schema.attivita).where(and(eq(schema.attivita.areaId, areaId), inArray(schema.attivita.stato, ['fatta', 'scartata']))),
    () => db.select({ n: count() }).from(schema.ricorrenze).where(eq(schema.ricorrenze.areaId, areaId)),
    () => db.select({ n: count() }).from(schema.riunioni).where(eq(schema.riunioni.areaId, areaId)),
    () => db.select({ n: count() }).from(schema.serieRiunioni).where(eq(schema.serieRiunioni.areaId, areaId)),
  ]) conteggi.push(await quanti(q));
  const [cartelle, progetti, attivita, attivitaChiuse, task, taskChiusi, ricorrenti, riunioni, serie] = conteggi;
  return { cartelle, progetti, attivita, task, ricorrenti, riunioni, serie, attivitaChiuse, taskChiusi };
}

export async function rotteAree(app: FastifyInstance, { db }: Ambiente): Promise<void> {
  app.get('/aree', async (req) => {
    const contesto = contestoDa(corpo(req.query).contesto);
    const righe = await db.select().from(schema.aree)
      .where(and(eq(schema.aree.contesto, contesto), eq(schema.aree.archiviata, false)))
      .orderBy(asc(schema.aree.ordine), asc(schema.aree.creataAt));
    return righe.map(daRigaArea);
  });

  app.post('/aree', async (req) => {
    const b = corpo(req.body);
    const id = await areaPerNome(db, contestoDa(b.contesto), testoObbligatorio(b.nome, 'Nome dell\'Area', 80));
    return { id };
  });

  // Il nome (unico nel contesto) e, dal 27 novembre 2026, il colore.
  app.patch('/aree/:id', async (req) => {
    const id = idDa(corpo(req.params).id, 'Area');
    const b = corpo(req.body);
    const [area] = await db.select().from(schema.aree).where(eq(schema.aree.id, id));
    if (!area) throw nonTrovato('Area');
    const modifiche: Partial<typeof schema.aree.$inferInsert> = {};
    if (b.nome !== undefined || b.colore === undefined) {
      const nome = testoObbligatorio(b.nome, 'Nome dell\'Area', 80);
      const [doppione] = await db.select({ id: schema.aree.id }).from(schema.aree)
        .where(and(eq(schema.aree.contesto, area.contesto), sql`lower(${schema.aree.nome}) = lower(${nome})`));
      if (doppione && doppione.id !== id) throw conflitto(`C'è già un'Area «${nome}».`);
      modifiche.nome = nome;
    }
    if (b.colore !== undefined) modifiche.colore = coloreDa(b.colore);
    await db.update(schema.aree).set({ ...modifiche, aggiornataAt: sql`now()` }).where(eq(schema.aree.id, id));
    return { ok: true };
  });

  // Quello che c'è nell'Area: la finestra «Elimina l'Area…» dice se si può eliminare e che cosa resta.
  app.get('/aree/:id/contenuto', async (req) => {
    const id = idDa(corpo(req.params).id, 'Area');
    const [area] = await db.select({ id: schema.aree.id }).from(schema.aree).where(eq(schema.aree.id, id));
    if (!area) throw nonTrovato('Area');
    return contenutoArea(db, id);
  });

  // Elimina un'Area vuota (1° dicembre 2026). Con qualcosa di vivo dentro risponde 409 e dice che cosa.
  // Le attività chiuse e i task fatti o scartati restano, senza Area (`on delete set null`).
  app.delete('/aree/:id', async (req) => {
    const id = idDa(corpo(req.params).id, 'Area');
    return db.transaction(async (tx) => {
      const [area] = await tx.select().from(schema.aree).where(eq(schema.aree.id, id)).for('update');
      if (!area) throw nonTrovato('Area');
      const contenuto = await contenutoArea(tx, id);
      const motivo = motivoAreaNonEliminabile(area.nome, contenuto);
      if (motivo) throw conflitto(motivo);
      await tx.delete(schema.aree).where(eq(schema.aree.id, id));
      return { ok: true, attivitaChiuse: contenuto.attivitaChiuse, taskChiusi: contenuto.taskChiusi };
    });
  });

  app.post('/aree/riordina', async (req) => {
    const b = corpo(req.body);
    const contesto = contestoDa(b.contesto);
    const ids = elencoId(b.ids, 'Ordine delle Aree');
    const righe = await db.select({ id: schema.aree.id }).from(schema.aree).where(eq(schema.aree.contesto, contesto));
    const tutte = new Set(righe.map((r) => r.id));
    if (ids.some((id) => !tutte.has(id))) throw nonValido('Nell\'ordine c\'è un\'Area di un altro contesto.');
    await db.transaction(async (tx) => {
      for (const [i, id] of ids.entries()) await tx.update(schema.aree).set({ ordine: i }).where(eq(schema.aree.id, id));
    });
    return { ok: true };
  });
}
