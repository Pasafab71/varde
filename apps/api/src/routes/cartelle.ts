// Le cartelle (gerarchia, 1° dicembre 2026, docs/specifica-gerarchia.md): facoltative, dentro un'Area,
// raggruppano progetti della stessa Area. Si creano (anche con i progetti da metterci dentro), si
// rinominano, si riordinano e si eliminano: i loro progetti tornano direttamente nell'Area. Dallo
// stesso giorno (docs/modifica-riunioni-cartella.md) una cartella ha la sua pagina, con i progetti e
// le riunioni della cartella e dei suoi progetti.

import { and, eq, inArray, max, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { vistaCartella } from '@todo/dominio';
import type { Esecutore } from '../db/client';
import * as schema from '../db/schema';
import type { Ambiente } from '../servizi/ambiente';
import { datiContesto, giornata } from '../servizi/dati';
import { conflitto, contestoDa, corpo, elencoId, idDa, nonTrovato, nonValido, testoObbligatorio } from '../servizi/richiesta';

/** Un'altra cartella della stessa Area ha già quel nome? Senza badare alle maiuscole. */
async function doppione(db: Esecutore, areaId: string, nome: string, tranne?: string) {
  const [d] = await db.select({ id: schema.cartelle.id }).from(schema.cartelle)
    .where(and(eq(schema.cartelle.areaId, areaId), sql`lower(${schema.cartelle.nome}) = lower(${nome})`));
  if (d && d.id !== tranne) throw conflitto(`C'è già una cartella «${nome}» in quest'Area.`);
}

/** La cartella scelta per un progetto dell'Area `areaId`: deve essere della stessa Area. */
export async function cartellaPer(db: Esecutore, cartellaId: string, areaId: string): Promise<string> {
  const [c] = await db.select().from(schema.cartelle).where(eq(schema.cartelle.id, cartellaId));
  if (!c) throw nonTrovato('Cartella');
  if (c.areaId !== areaId) throw nonValido(`La cartella «${c.nome}» è di un'altra Area.`);
  return c.id;
}

/** I progetti da mettere in una cartella: tutti dell'Area della cartella. */
async function progettiDellArea(db: Esecutore, ids: string[], areaId: string) {
  if (!ids.length) return;
  const righe = await db.select({ id: schema.progetti.id, areaId: schema.progetti.areaId }).from(schema.progetti).where(inArray(schema.progetti.id, ids));
  if (righe.length !== ids.length || righe.some((r) => r.areaId !== areaId)) throw nonValido('Nella cartella vanno solo progetti della sua Area.');
}

export async function rotteCartelle(app: FastifyInstance, amb: Ambiente): Promise<void> {
  const { db } = amb;
  const idCartella = (params: unknown) => idDa(corpo(params).id, 'Cartella');
  const carica = async (id: string) => {
    const [c] = await db.select().from(schema.cartelle).where(eq(schema.cartelle.id, id));
    if (!c) throw nonTrovato('Cartella');
    return c;
  };

  // La pagina di una cartella: il contesto è quello della cartella. Una cartella di un'Area archiviata non ha pagina.
  app.get('/viste/cartelle/:id', async (req) => {
    const c = await carica(idCartella(req.params));
    const adesso = amb.adesso();
    const [g, dati] = await Promise.all([giornata(db, adesso, amb.fuso), datiContesto(db, c.contesto, adesso, amb.utenteEmail)]);
    const v = vistaCartella(dati, g, c.id);
    if (!v) throw nonTrovato('Cartella');
    return v;
  });

  // «+ Nuova cartella»: nome, Area e, facoltativi, i progetti da metterci dentro. Va in fondo all'Area.
  app.post('/cartelle', async (req) => {
    const b = corpo(req.body);
    const contesto = contestoDa(b.contesto);
    const areaId = idDa(b.areaId, 'Area');
    const nome = testoObbligatorio(b.nome, 'Nome della cartella', 120);
    const progetti = b.progetti === undefined ? [] : elencoId(b.progetti, 'Progetti');
    const [area] = await db.select().from(schema.aree).where(eq(schema.aree.id, areaId));
    if (!area || area.contesto !== contesto || area.archiviata) throw nonValido('L\'Area non è fra quelle di questo contesto.');
    await doppione(db, areaId, nome);
    await progettiDellArea(db, progetti, areaId);
    const id = await db.transaction(async (tx) => {
      const [{ ultima }] = await tx.select({ ultima: max(schema.cartelle.ordine) }).from(schema.cartelle).where(eq(schema.cartelle.areaId, areaId));
      const [nuova] = await tx.insert(schema.cartelle).values({ contesto, areaId, nome, ordine: (ultima ?? -1) + 1, creataAt: amb.adesso() })
        .returning({ id: schema.cartelle.id });
      if (progetti.length) await tx.update(schema.progetti).set({ cartellaId: nuova.id, aggiornataAt: sql`now()` }).where(inArray(schema.progetti.id, progetti));
      return nuova.id;
    });
    return { id };
  });

  // «Rinomina…».
  app.patch('/cartelle/:id', async (req) => {
    const c = await carica(idCartella(req.params));
    const nome = testoObbligatorio(corpo(req.body).nome, 'Nome della cartella', 120);
    await doppione(db, c.areaId, nome, c.id);
    await db.update(schema.cartelle).set({ nome, aggiornataAt: sql`now()` }).where(eq(schema.cartelle.id, c.id));
    return { ok: true };
  });

  // «Elimina…»: i progetti della cartella tornano direttamente nell'Area, e le riunioni e le serie
  // della cartella restano nell'Area (la chiave esterna si svuota da sola). Restituisce quanti progetti.
  // Le riunioni della cartella e dei suoi progetti risultano modificate: la copia sul Mac le riscrive.
  app.delete('/cartelle/:id', async (req) => {
    const c = await carica(idCartella(req.params));
    const adesso = amb.adesso();
    return db.transaction(async (tx) => {
      const tornati = await tx.update(schema.progetti).set({ cartellaId: null, aggiornataAt: sql`now()` })
        .where(eq(schema.progetti.cartellaId, c.id)).returning({ id: schema.progetti.id });
      const tocca = [eq(schema.riunioni.cartellaId, c.id), ...(tornati.length ? [inArray(schema.riunioni.progettoId, tornati.map((p) => p.id))] : [])];
      await tx.update(schema.riunioni).set({ aggiornataAt: adesso }).where(sql.join(tocca, sql` or `));
      await tx.delete(schema.cartelle).where(eq(schema.cartelle.id, c.id));
      return { ok: true, progetti: tornati.length };
    });
  });

  // L'ordine delle cartelle di un'Area.
  app.post('/aree/:id/cartelle/riordina', async (req) => {
    const areaId = idDa(corpo(req.params).id, 'Area');
    const ids = elencoId(corpo(req.body).ids, 'Ordine delle cartelle');
    const righe = await db.select({ id: schema.cartelle.id }).from(schema.cartelle).where(eq(schema.cartelle.areaId, areaId));
    const dellArea = new Set(righe.map((r) => r.id));
    if (ids.some((id) => !dellArea.has(id))) throw nonValido('Nell\'ordine c\'è una cartella di un\'altra Area.');
    await db.transaction(async (tx) => {
      for (const [i, id] of ids.entries()) await tx.update(schema.cartelle).set({ ordine: i }).where(eq(schema.cartelle.id, id));
    });
    return { ok: true };
  });
}
