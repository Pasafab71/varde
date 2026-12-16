// Il giro notturno delle 00:00 di Roma: rinvio delle attività rimaste indietro (che perdono l'ora),
// azzeramento di «Prima di tutto», occorrenze delle ricorrenti dovute, voci di Un giorno da riguardare in Inbox. Le regole stanno nel dominio (`rinvioNotturno`); qui c'è come si eseguono.
//
// Il giro si prova ogni minuto e si fa una volta sola al giorno:
// - un lock di Postgres (`pg_try_advisory_xact_lock`) impedisce a due istanze di farlo insieme;
// - la riga del giorno in `giri_notturni` dice che è già stato fatto, così un riavvio non lo rifà;
// - se l'API era ferma a mezzanotte, il giro parte appena si riaccende. Il rinvio è idempotente:
//   un'attività rimasta indietro di più giorni conta comunque un solo rinvio.

import { and, eq, inArray, isNotNull, lt, or, sql } from 'drizzle-orm';
import { oggi as oggiDi, rinvioNotturno } from '@todo/dominio';
import type { DB } from '../db/client';
import * as schema from '../db/schema';
import { daRigaAttivita } from '../servizi/dati';
import { generaOccorrenze } from '../servizi/ricorrenze';
import { riportaInInbox } from '../servizi/inbox';
import { togliImpegniVecchi } from '../servizi/calendario';
import { giroNotifiche, type Notificatore } from '../servizi/notifiche';

/** La chiave del lock: un numero qualunque, uguale per tutte le istanze. «VARDE» in esadecimale. */
const CHIAVE_LOCK = 0x5641524445;

export type EsitoGiro =
  | { esito: 'fatto'; giorno: string; attivitaRinviate: number; primaDiTuttoAzzerate: number; occorrenze: number }
  | { esito: 'gia-fatto'; giorno: string }
  | { esito: 'occupato'; giorno: string };

export async function eseguiGiroNotturno(db: DB, adesso: Date, fuso: string): Promise<EsitoGiro> {
  const giorno = oggiDi(adesso, fuso);
  return db.transaction(async (tx) => {
    const { rows } = await tx.execute<{ preso: boolean }>(sql`select pg_try_advisory_xact_lock(${CHIAVE_LOCK}) as preso`);
    if (!rows[0]?.preso) return { esito: 'occupato', giorno };

    const [giaFatto] = await tx.select().from(schema.giriNotturni).where(eq(schema.giriNotturni.giorno, giorno));
    if (giaFatto) return { esito: 'gia-fatto', giorno };

    const [imp] = await tx.select({ ferie: schema.impostazioni.ferie }).from(schema.impostazioni).limit(1);
    const righe = await tx.select().from(schema.attivita).where(or(
      and(eq(schema.attivita.stato, 'aperta'), lt(schema.attivita.pianificataIl, giorno)),
      isNotNull(schema.attivita.primaDiTutto),
      and(eq(schema.attivita.stato, 'aperta'), isNotNull(schema.attivita.ora)),
    ));
    const { rinviate, primaDiTuttoAzzerate, senzaOra } = rinvioNotturno(righe.map(daRigaAttivita), giorno, imp?.ferie ?? []);

    for (const r of rinviate) {
      await tx.update(schema.attivita)
        .set({ pianificataIl: r.pianificataIl, rinvii: r.rinvii, aggiornataAt: sql`now()` })
        .where(eq(schema.attivita.id, r.id));
    }
    // L'orario di ieri non vale per oggi (vista Agenda, 1° dicembre 2026).
    if (senzaOra.length) {
      await tx.update(schema.attivita).set({ ora: null, durataMin: null }).where(inArray(schema.attivita.id, senzaOra));
    }
    if (primaDiTuttoAzzerate.length) {
      await tx.update(schema.attivita).set({ primaDiTutto: null, primaDiTuttoIl: null })
        .where(inArray(schema.attivita.id, primaDiTuttoAzzerate));
    }
    // Le occorrenze delle ricorrenti dovute oggi (dopo il rinvio: le nuove non vanno rinviate).
    const occorrenze = await generaOccorrenze(tx, giorno);
    // Le voci di Un giorno arrivate alla data «riguarda il» tornano in Inbox.
    await riportaInInbox(tx, giorno);
    // Gli impegni di Outlook finiti da più di 30 giorni non servono più.
    await togliImpegniVecchi(tx, adesso);
    await tx.insert(schema.giriNotturni).values({ giorno, attivitaRinviate: rinviate.length, primaDiTuttoAzzerate: primaDiTuttoAzzerate.length });
    return { esito: 'fatto', giorno, attivitaRinviate: rinviate.length, primaDiTuttoAzzerate: primaDiTuttoAzzerate.length, occorrenze };
  });
}

/** Avvia i job: un controllo subito e poi uno al minuto. Restituisce la funzione che li ferma. */
export function avviaJob(
  db: DB,
  opzioni: {
    fuso: string;
    adesso?: () => Date;
    notificatore?: Pick<Notificatore, 'invia'>;
    log: { info: (o: object, m: string) => void; error: (o: object, m: string) => void };
  },
): () => void {
  const adesso = opzioni.adesso ?? (() => new Date());
  let inCorso = false;
  const giro = async () => {
    if (inCorso) return;
    inCorso = true;
    try {
      const esito = await eseguiGiroNotturno(db, adesso(), opzioni.fuso);
      if (esito.esito === 'fatto') opzioni.log.info(esito, 'Giro notturno eseguito.');
    } catch (err) {
      opzioni.log.error({ err }, 'Giro notturno fallito: si riprova fra un minuto.');
    }
    try {
      if (opzioni.notificatore) {
        const inviate = await giroNotifiche(db, adesso(), opzioni.fuso, opzioni.notificatore);
        if (inviate.length) opzioni.log.info({ chiavi: inviate.map((n) => n.chiave) }, 'Notifiche inviate.');
      }
    } catch (err) {
      opzioni.log.error({ err }, 'Giro delle notifiche fallito: si riprova fra un minuto.');
    } finally {
      inCorso = false;
    }
  };
  void giro();
  const timer = setInterval(giro, 60_000);
  return () => clearInterval(timer);
}
