// Le ricorrenti: si creano, si cambiano, si eliminano (diventano non attive: le occorrenze già
// nate restano). Creandone una dovuta oggi, la prima occorrenza nasce subito. Dalla 0.9.0 la
// prossima occorrenza si può far nascere prima, per spostarla (Settimana e Domani).

import { and, asc, eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { motivoNonSpostabile, occorrenzaAnticipata, primaOccorrenza, progettoDopoCambioArea, REGOLE_RICORRENZA, regolaValida, type RegolaRicorrenza } from '@todo/dominio';
import * as schema from '../db/schema';
import type { Ambiente } from '../servizi/ambiente';
import { daRigaRicorrenza, giornata } from '../servizi/dati';
import { generaOccorrenze, occorrenzaChiusa } from '../servizi/ricorrenze';
import { progettiDelContesto, progettoPer } from './progetti';
import { conflitto, contestoDa, corpo, dataFacoltativa, dataObbligatoria, idDa, idFacoltativo, nonTrovato, nonValido, testoObbligatorio } from '../servizi/richiesta';

/** I campi della regola, letti dal corpo della richiesta. */
function regolaDa(b: Record<string, unknown>) {
  const regola = b.regola as RegolaRicorrenza;
  if (!REGOLE_RICORRENZA.includes(regola)) throw nonValido('La regola è «fissa» o «dal_completamento».');
  const numeri = (v: unknown) => (Array.isArray(v) && v.every((x) => Number.isInteger(x)) ? (v as number[]) : null);
  const intero = (v: unknown) => (Number.isInteger(v) ? (v as number) : null);
  const campi = regola === 'fissa'
    ? { regola, giorniSettimana: numeri(b.giorniSettimana)?.length ? [...new Set(numeri(b.giorniSettimana))].sort() : null, giornoMese: intero(b.giornoMese), intervalloGiorni: null }
    : { regola, giorniSettimana: null, giornoMese: null, intervalloGiorni: intero(b.intervalloGiorni) };
  if (campi.giorniSettimana) campi.giornoMese = null;
  const errore = regolaValida(campi);
  if (errore) throw nonValido(errore);
  return campi;
}

export async function rotteRicorrenze(app: FastifyInstance, amb: Ambiente): Promise<void> {
  const { db } = amb;

  app.get('/ricorrenze', async (req) => {
    const contesto = contestoDa(corpo(req.query).contesto);
    const righe = await db.select().from(schema.ricorrenze)
      .where(and(eq(schema.ricorrenze.contesto, contesto), eq(schema.ricorrenze.attiva, true)))
      .orderBy(asc(schema.ricorrenze.titolo));
    return righe.map(daRigaRicorrenza);
  });

  app.post('/ricorrenze', async (req) => {
    const b = corpo(req.body);
    const contesto = contestoDa(b.contesto);
    const titolo = testoObbligatorio(b.titolo, 'Titolo della ricorrente', 300);
    const areaId = idFacoltativo(b.areaId, 'Area') ?? null;
    const progettoId = idFacoltativo(b.progettoId, 'Progetto') ?? null;
    if (progettoId) await progettoPer(db, progettoId, contesto, areaId);
    const regola = regolaDa(b);
    const { oggi } = await giornata(db, amb.adesso(), amb.fuso);
    const prossimaIl = dataFacoltativa(b.prossimaIl, 'Prima volta') ?? primaOccorrenza(regola, oggi);
    const id = await db.transaction(async (tx) => {
      const [nuova] = await tx.insert(schema.ricorrenze).values({ contesto, titolo, areaId, progettoId, prossimaIl, ...regola }).returning({ id: schema.ricorrenze.id });
      await generaOccorrenze(tx, oggi, nuova.id);
      return nuova.id;
    });
    return { id };
  });

  app.patch('/ricorrenze/:id', async (req) => {
    const id = idDa(corpo(req.params).id, 'Ricorrenza');
    const [riga] = await db.select().from(schema.ricorrenze).where(eq(schema.ricorrenze.id, id));
    if (!riga) throw nonTrovato('Ricorrenza');
    const b = corpo(req.body);
    const modifiche: Partial<typeof schema.ricorrenze.$inferInsert> = {};
    if (b.titolo !== undefined) modifiche.titolo = testoObbligatorio(b.titolo, 'Titolo della ricorrente', 300);
    const areaId = idFacoltativo(b.areaId, 'Area');
    if (areaId !== undefined) modifiche.areaId = areaId;
    // Il progetto sta nell'Area della ricorrente: cambiando l'Area, resta solo se è della nuova.
    const nuovaArea = areaId !== undefined ? areaId : riga.areaId;
    const progettoId = idFacoltativo(b.progettoId, 'Progetto');
    if (progettoId !== undefined) {
      if (progettoId && progettoId !== riga.progettoId) await progettoPer(db, progettoId, riga.contesto, nuovaArea);
      modifiche.progettoId = progettoId && progettoId === riga.progettoId && nuovaArea !== riga.areaId
        ? progettoDopoCambioArea(progettoId, await progettiDelContesto(db, riga.contesto), nuovaArea)
        : progettoId;
    } else if (areaId !== undefined && areaId !== riga.areaId) {
      modifiche.progettoId = progettoDopoCambioArea(riga.progettoId, await progettiDelContesto(db, riga.contesto), areaId);
    }
    if (b.regola !== undefined) Object.assign(modifiche, regolaDa(b));
    const prossimaIl = dataFacoltativa(b.prossimaIl, 'Prossima volta');
    if (prossimaIl) modifiche.prossimaIl = prossimaIl;
    if (typeof b.attiva === 'boolean') modifiche.attiva = b.attiva;
    if (Object.keys(modifiche).length === 0) return { ok: true };
    const { oggi } = await giornata(db, amb.adesso(), amb.fuso);
    await db.transaction(async (tx) => {
      await tx.update(schema.ricorrenze).set({ ...modifiche, aggiornataAt: sql`now()` }).where(eq(schema.ricorrenze.id, id));
      // Il titolo, l'Area e il progetto valgono anche per l'occorrenza ancora aperta.
      const perOccorrenza: Partial<typeof schema.attivita.$inferInsert> = {};
      if (modifiche.titolo) perOccorrenza.titolo = modifiche.titolo;
      if (modifiche.areaId !== undefined) perOccorrenza.areaId = modifiche.areaId;
      if (modifiche.progettoId !== undefined) perOccorrenza.progettoId = modifiche.progettoId;
      if (Object.keys(perOccorrenza).length) {
        await tx.update(schema.attivita).set(perOccorrenza).where(and(eq(schema.attivita.ricorrenzaId, id), eq(schema.attivita.stato, 'aperta')));
      }
      await generaOccorrenze(tx, oggi, id);
    });
    return { ok: true };
  });

  // L'occorrenza prevista del giorno `il` nasce adesso, al giorno `data`: «sposta solo quell'occorrenza»
  // (Settimana, e «Anticipa a oggi» o «Scegli giorno…» in Domani). Con `fatta` nasce già fatta: è la
  // spunta di Domani. Si fa solo con la prossima occorrenza, e solo se non ce n'è una ancora aperta.
  app.post('/ricorrenze/:id/occorrenza', async (req) => {
    const id = idDa(corpo(req.params).id, 'Ricorrenza');
    const b = corpo(req.body);
    const il = dataObbligatoria(b.il, 'Giorno previsto');
    const data = dataObbligatoria(b.data, 'Nuovo giorno');
    const fatta = b.fatta === true;
    const { oggi } = await giornata(db, amb.adesso(), amb.fuso);
    if (data < oggi) throw nonValido('Il nuovo giorno non può essere passato.');
    const nuova = await db.transaction(async (tx) => {
      const [riga] = await tx.select().from(schema.ricorrenze).where(eq(schema.ricorrenze.id, id)).for('update');
      if (!riga) throw nonTrovato('Ricorrenza');
      const r = daRigaRicorrenza(riga);
      const aperte = await tx.select({ id: schema.attivita.id }).from(schema.attivita)
        .where(and(eq(schema.attivita.ricorrenzaId, id), eq(schema.attivita.stato, 'aperta')));
      const motivo = motivoNonSpostabile(r, il, oggi, aperte.length > 0);
      if (motivo) throw conflitto(motivo);
      const { pianificataIl, rinvii, prossimaIl } = occorrenzaAnticipata(r, il, data);
      const adesso = amb.adesso();
      const [creata] = await tx.insert(schema.attivita).values({
        contesto: r.contesto, titolo: r.titolo, areaId: r.areaId, progettoId: r.progettoId, pianificataIl, rinvii, origine: 'ricorrenza', ricorrenzaId: r.id, creataAt: adesso,
        ...(fatta ? { stato: 'fatta' as const, fattaAt: adesso } : {}),
      }).returning({ id: schema.attivita.id });
      await tx.update(schema.ricorrenze).set({ prossimaIl, aggiornataAt: sql`now()` }).where(eq(schema.ricorrenze.id, id));
      if (fatta) await occorrenzaChiusa(tx, id, oggi);
      return creata.id;
    });
    return { ok: true, id: nuova };
  });
}
