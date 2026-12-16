// Quello che le rotte ricevono da fuori: il database, il fuso e l'orologio.
// L'orologio si inietta, così i test fissano il giorno e nessuna regola dipende dall'ora reale.

import { eq, sql } from 'drizzle-orm';
import type { DB, Esecutore } from '../db/client';
import * as schema from '../db/schema';

export interface Ambiente {
  db: DB;
  fuso: string;
  adesso: () => Date;
  /** L'indirizzo di chi usa Varde: nell'Agenda l'organizzatore che è lui si legge «tu». */
  utenteEmail?: string;
}

/**
 * Segna che una scheda è stata toccata: un'attività creata, modificata o chiusa, o il punto di
 * ripresa aggiornato. Serve a «ferma da N giorni». L'istante è quello dell'orologio iniettato.
 */
export async function tocca(db: Esecutore, schedaId: string | null | undefined, adesso: Date): Promise<void> {
  if (!schedaId) return;
  await db.update(schema.schede).set({ toccataAt: adesso, aggiornataAt: sql`now()` }).where(eq(schema.schede.id, schedaId));
}
