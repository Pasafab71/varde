// Le trasformazioni della gerarchia (1° dicembre 2026, docs/specifica-gerarchia.md, «Trasformazioni» e
// «Migrazione dei dati»). Nel codice l'attività è ancora una «scheda» e il task un'«attività».
//
// - Attività → progetto: nasce un progetto con il nome dell'attività nella sua Area (o in quella scelta,
//   se l'attività non ne ha una), con la cartella facoltativa. Con `modo: 'attivita'` (preimpostato)
//   l'attività entra nel progetto con tutto quello che ha; con `modo: 'task'` i suoi task diventano task
//   del progetto e l'attività sparisce.
// - Area → progetto di un'altra Area: nasce nell'Area di destinazione un progetto con il nome
//   dell'Area, e ci entra tutto quello che stava direttamente nell'Area (attività, task, ricorrenti,
//   riunioni, serie). I progetti dell'Area passano all'Area di destinazione con il loro contenuto, e
//   le cartelle con loro (una cartella con lo stesso nome si unisce a quella che c'è già). L'Area,
//   rimasta vuota, si elimina. Le riunioni e le serie di una cartella (1° dicembre 2026) seguono la
//   cartella; nel progetto nuovo entrano solo quelle dirette dell'Area, senza cartella e senza progetto.
// - Progetto in un'altra Area: `spostaProgetto` in progetti.ts, dal «Modifica…» del progetto.

import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import * as schema from '../db/schema';
import type { Ambiente } from '../servizi/ambiente';
import { caricaScheda } from '../servizi/dati';
import { conflitto, corpo, idDa, idFacoltativo, nonTrovato, nonValido } from '../servizi/richiesta';
import { cartellaPer } from './cartelle';
import { areaDiArrivo, doppioneProgetto, prossimoOrdine } from './progetti';

export async function rotteTrasformazioni(app: FastifyInstance, amb: Ambiente): Promise<void> {
  const { db } = amb;

  // «Trasforma in progetto…» nella pagina di un'attività.
  app.post('/schede/:id/trasforma-in-progetto', async (req) => {
    const s = await caricaScheda(db, idDa(corpo(req.params).id, 'Attività'));
    if (s.stato === 'chiusa') throw conflitto('Un\'attività chiusa non diventa un progetto: prima riaprila.');
    const b = corpo(req.body);
    const modo = b.modo === 'task' ? 'task' : 'attivita';
    const areaId = s.areaId ?? idFacoltativo(b.areaId, 'Area') ?? null;
    if (!areaId) throw nonValido('Scegli l\'Area del progetto: l\'attività non ne ha una.');
    const area = await areaDiArrivo(db, areaId, s.contesto);
    const nome = s.titolo.trim().slice(0, 120);
    await doppioneProgetto(db, area.id, nome);
    const cartellaId = idFacoltativo(b.cartellaId, 'Cartella') ?? null;
    if (cartellaId) await cartellaPer(db, cartellaId, area.id);
    const adesso = amb.adesso();

    const id = await db.transaction(async (tx) => {
      const [nuovo] = await tx.insert(schema.progetti)
        .values({ contesto: s.contesto, areaId: area.id, nome, cartellaId, scadenza: s.scadenza, ordine: await prossimoOrdine(tx, area.id), creataAt: adesso })
        .returning({ id: schema.progetti.id });
      if (modo === 'attivita') {
        await tx.update(schema.schede).set({ areaId: area.id, progettoId: nuovo.id, aggiornataAt: sql`now()` }).where(eq(schema.schede.id, s.id));
        return nuovo.id;
      }
      // I task diventano task del progetto, con date, deleghe e note. L'attività sparisce: le voci di
      // Inbox che la proponevano propongono l'Area, quelle che la facevano tornare fra le attive spariscono.
      await tx.update(schema.attivita).set({ schedaId: null, areaId: area.id, progettoId: nuovo.id, ordine: 0, aggiornataAt: sql`now()` })
        .where(eq(schema.attivita.schedaId, s.id));
      await tx.update(schema.inboxVoci).set({ propostaSchedaId: null, propostaAreaId: area.id, aggiornataAt: sql`now()` })
        .where(eq(schema.inboxVoci.propostaSchedaId, s.id));
      await tx.delete(schema.inboxVoci).where(and(eq(schema.inboxVoci.rientroTipo, 'scheda'), eq(schema.inboxVoci.rientroId, s.id)));
      await tx.update(schema.riunioni).set({ schedaId: null }).where(eq(schema.riunioni.schedaId, s.id));
      await tx.delete(schema.schede).where(eq(schema.schede.id, s.id));
      return nuovo.id;
    });
    return { id };
  });

  // «Trasforma in progetto di…» nella pagina di un'Area.
  app.post('/aree/:id/trasforma-in-progetto', async (req) => {
    const idArea = idDa(corpo(req.params).id, 'Area');
    const [sorgente] = await db.select().from(schema.aree).where(eq(schema.aree.id, idArea));
    if (!sorgente || sorgente.archiviata) throw nonTrovato('Area');
    const b = corpo(req.body);
    const arrivo = await areaDiArrivo(db, idDa(b.areaId, 'Area di destinazione'), sorgente.contesto);
    if (arrivo.id === sorgente.id) throw nonValido('Scegli un\'altra Area: un\'Area non diventa un progetto di sé stessa.');
    const cartellaId = idFacoltativo(b.cartellaId, 'Cartella') ?? null;
    if (cartellaId) await cartellaPer(db, cartellaId, arrivo.id);
    const nome = sorgente.nome.trim().slice(0, 120);
    await doppioneProgetto(db, arrivo.id, nome, undefined, arrivo.nome);
    const suoiProgetti = await db.select().from(schema.progetti).where(eq(schema.progetti.areaId, sorgente.id));
    for (const p of suoiProgetti) await doppioneProgetto(db, arrivo.id, p.nome, undefined, arrivo.nome);
    const adesso = amb.adesso();
    const ora = { aggiornataAt: sql`now()` };

    const id = await db.transaction(async (tx) => {
      const [nuovo] = await tx.insert(schema.progetti)
        .values({ contesto: sorgente.contesto, areaId: arrivo.id, nome, cartellaId, ordine: await prossimoOrdine(tx, arrivo.id), creataAt: adesso })
        .returning({ id: schema.progetti.id });
      // Quello che stava direttamente nell'Area entra nel progetto nuovo.
      const nel = { areaId: arrivo.id, progettoId: nuovo.id };
      await tx.update(schema.schede).set({ ...nel, ...ora }).where(and(eq(schema.schede.areaId, sorgente.id), isNull(schema.schede.progettoId)));
      await tx.update(schema.attivita).set({ ...nel, ...ora }).where(and(eq(schema.attivita.areaId, sorgente.id), isNull(schema.attivita.progettoId)));
      await tx.update(schema.ricorrenze).set({ ...nel, ...ora }).where(and(eq(schema.ricorrenze.areaId, sorgente.id), isNull(schema.ricorrenze.progettoId)));
      // Le riunioni e le serie di una cartella seguono la cartella (sotto): nel progetto entrano solo quelle dirette.
      await tx.update(schema.riunioni).set({ ...nel, ...ora })
        .where(and(eq(schema.riunioni.areaId, sorgente.id), isNull(schema.riunioni.progettoId), isNull(schema.riunioni.cartellaId)));
      await tx.update(schema.serieRiunioni).set({ ...nel, ...ora })
        .where(and(eq(schema.serieRiunioni.areaId, sorgente.id), isNull(schema.serieRiunioni.progettoId), isNull(schema.serieRiunioni.cartellaId)));
      // Il resto (nei progetti dell'Area) cambia solo Area.
      await tx.update(schema.schede).set({ areaId: arrivo.id, ...ora }).where(eq(schema.schede.areaId, sorgente.id));
      await tx.update(schema.attivita).set({ areaId: arrivo.id, ...ora }).where(eq(schema.attivita.areaId, sorgente.id));
      await tx.update(schema.ricorrenze).set({ areaId: arrivo.id, ...ora }).where(eq(schema.ricorrenze.areaId, sorgente.id));
      await tx.update(schema.riunioni).set({ areaId: arrivo.id, ...ora }).where(eq(schema.riunioni.areaId, sorgente.id));
      await tx.update(schema.serieRiunioni).set({ areaId: arrivo.id, ...ora }).where(eq(schema.serieRiunioni.areaId, sorgente.id));
      await tx.update(schema.inboxVoci).set({ propostaAreaId: arrivo.id, ...ora }).where(eq(schema.inboxVoci.propostaAreaId, sorgente.id));
      // Le cartelle passano con i loro progetti; una cartella con lo stesso nome si unisce a quella che c'è.
      const suePartenza = await tx.select().from(schema.cartelle).where(eq(schema.cartelle.areaId, sorgente.id));
      const giaArrivo = await tx.select().from(schema.cartelle).where(eq(schema.cartelle.areaId, arrivo.id));
      let ordineCartella = giaArrivo.reduce((m, c) => Math.max(m, c.ordine), -1) + 1;
      const cartellaNuova = new Map<string, string>();
      for (const c of suePartenza) {
        const uguale = giaArrivo.find((x) => x.nome.toLowerCase() === c.nome.toLowerCase());
        if (uguale) cartellaNuova.set(c.id, uguale.id);
        else {
          await tx.update(schema.cartelle).set({ areaId: arrivo.id, ordine: ordineCartella++, ...ora }).where(eq(schema.cartelle.id, c.id));
          cartellaNuova.set(c.id, c.id);
        }
      }
      let ordineProgetto = await prossimoOrdine(tx, arrivo.id);
      for (const p of suoiProgetti) {
        await tx.update(schema.progetti)
          .set({ areaId: arrivo.id, cartellaId: p.cartellaId ? cartellaNuova.get(p.cartellaId) ?? null : null, ordine: ordineProgetto++, ...ora })
          .where(eq(schema.progetti.id, p.id));
      }
      const unite = [...cartellaNuova].filter(([da, a]) => da !== a);
      // Le riunioni e le serie di una cartella che si unisce passano a quella che c'era già.
      for (const [da, a] of unite) {
        await tx.update(schema.riunioni).set({ cartellaId: a, ...ora }).where(eq(schema.riunioni.cartellaId, da));
        await tx.update(schema.serieRiunioni).set({ cartellaId: a, ...ora }).where(eq(schema.serieRiunioni.cartellaId, da));
      }
      if (unite.length) await tx.delete(schema.cartelle).where(inArray(schema.cartelle.id, unite.map(([da]) => da)));
      // L'Area è vuota: si elimina.
      await tx.delete(schema.aree).where(eq(schema.aree.id, sorgente.id));
      return nuovo.id;
    });
    return { id };
  });
}
