// Le occorrenze delle ricorrenti: quando nascono e che cosa succede quando una è fatta. Le regole
// sono nel dominio (ricorrenze.ts); qui come si applicano al database.

import { and, eq, inArray, lte, sql } from 'drizzle-orm';
import { dopoCompletamento, occorrenzaDovuta, type Data } from '@todo/dominio';
import type { Esecutore } from '../db/client';
import * as schema from '../db/schema';
import { daRigaRicorrenza } from './dati';

/**
 * Crea le occorrenze dovute fino a oggi e porta avanti le date delle ricorrenze. Gira nel giro
 * notturno e quando una ricorrente si crea o cambia. Con `soloId` guarda una ricorrenza sola.
 * Restituisce quante occorrenze ha creato.
 */
export async function generaOccorrenze(db: Esecutore, oggi: Data, soloId?: string): Promise<number> {
  const condizioni = [eq(schema.ricorrenze.attiva, true), lte(schema.ricorrenze.prossimaIl, oggi)];
  if (soloId) condizioni.push(eq(schema.ricorrenze.id, soloId));
  const righe = await db.select().from(schema.ricorrenze).where(and(...condizioni));
  if (!righe.length) return 0;
  const aperte = await db.select({ ricorrenzaId: schema.attivita.ricorrenzaId }).from(schema.attivita)
    .where(and(inArray(schema.attivita.ricorrenzaId, righe.map((r) => r.id)), eq(schema.attivita.stato, 'aperta')));
  const conAperta = new Set(aperte.map((a) => a.ricorrenzaId));
  let create = 0;
  for (const riga of righe) {
    const r = daRigaRicorrenza(riga);
    const { crea, prossimaIl } = occorrenzaDovuta(r, conAperta.has(r.id), oggi);
    if (crea) {
      await db.insert(schema.attivita).values({
        contesto: r.contesto, titolo: r.titolo, areaId: r.areaId, progettoId: r.progettoId, pianificataIl: crea, origine: 'ricorrenza', ricorrenzaId: r.id,
      });
      create++;
    }
    if (prossimaIl) await db.update(schema.ricorrenze).set({ prossimaIl, aggiornataAt: sql`now()` }).where(eq(schema.ricorrenze.id, r.id));
  }
  return create;
}

/** Un'occorrenza fatta o scartata: la ricorrenza registra l'ultima e, se è dal completamento, la prossima. */
export async function occorrenzaChiusa(db: Esecutore, ricorrenzaId: string | null, giorno: Data): Promise<void> {
  if (!ricorrenzaId) return;
  const [riga] = await db.select().from(schema.ricorrenze).where(eq(schema.ricorrenze.id, ricorrenzaId));
  if (!riga) return;
  const { ultimaFattaIl, prossimaIl } = dopoCompletamento(daRigaRicorrenza(riga), giorno);
  await db.update(schema.ricorrenze).set({ ultimaFattaIl, prossimaIl, aggiornataAt: sql`now()` }).where(eq(schema.ricorrenze.id, ricorrenzaId));
}
