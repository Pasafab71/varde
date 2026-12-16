// Le notifiche Web Push: le chiavi VAPID, l'invio a tutti i dispositivi iscritti, e il giro delle
// notifiche che gira ogni minuto (il riepilogo dei solleciti; le notifiche dei corsi sono state tolte
// nella 0.9.0). Le regole di quando inviare stanno nel dominio (notifiche.ts); qui come si inviano
// una volta sola.
//
// Una notifica si registra in `notifiche_inviate` con la sua chiave PRIMA di inviarla: se due
// istanze girano insieme, o l'API si riavvia, la stessa chiave non parte due volte. Il prezzo è che
// un invio fallito non si riprova: per un promemoria va bene così.

import { and, eq, sql } from 'drizzle-orm';
import webpush from 'web-push';
import { delegheVisibili, riepilogoSolleciti, sollecitoDovuto, CONTESTI, type NotificaDaInviare } from '@todo/dominio';
import type { DB, Esecutore } from '../db/client';
import * as schema from '../db/schema';
import { caricaImpostazioni, daRigaAttivita, daRigaPersona, daRigaScheda } from './dati';

export interface ChiaviVapid {
  pubblica: string;
  privata: string;
}

/** Le chiavi VAPID: quelle della configurazione, o quelle del database (generate la prima volta). */
export async function chiaviVapid(db: Esecutore, daConfigurazione: ChiaviVapid | null): Promise<ChiaviVapid> {
  if (daConfigurazione) return daConfigurazione;
  const [riga] = await db.select().from(schema.chiaviPush).where(eq(schema.chiaviPush.id, 1));
  if (riga) return { pubblica: riga.pubblica, privata: riga.privata };
  const nuove = webpush.generateVAPIDKeys();
  await db.insert(schema.chiaviPush).values({ id: 1, pubblica: nuove.publicKey, privata: nuove.privateKey }).onConflictDoNothing();
  const [letta] = await db.select().from(schema.chiaviPush).where(eq(schema.chiaviPush.id, 1));
  return { pubblica: letta.pubblica, privata: letta.privata };
}

/** Chi spedisce una notifica a un'iscrizione. I test ne passano uno finto. */
export type Spedizioniere = (
  iscrizione: { endpoint: string; keys: { p256dh: string; auth: string } },
  carico: string,
  chiavi: ChiaviVapid,
  subject: string,
) => Promise<void>;

export const spedizioniereWebPush: Spedizioniere = async (iscrizione, carico, chiavi, subject) => {
  await webpush.sendNotification(iscrizione, carico, {
    vapidDetails: { subject, publicKey: chiavi.pubblica, privateKey: chiavi.privata },
    TTL: 60 * 60,
  });
};

export interface Notificatore {
  /** Invia a tutti i dispositivi iscritti. Restituisce a quanti è arrivata. */
  invia: (n: Pick<NotificaDaInviare, 'titolo' | 'testo' | 'url'>) => Promise<number>;
  chiavePubblica: () => Promise<string>;
}

export function creaNotificatore(db: DB, opzioni: { vapid: ChiaviVapid | null; subject: string; spedisci?: Spedizioniere; log?: (m: string) => void }): Notificatore {
  const spedisci = opzioni.spedisci ?? spedizioniereWebPush;
  return {
    chiavePubblica: async () => (await chiaviVapid(db, opzioni.vapid)).pubblica,
    invia: async (n) => {
      const chiavi = await chiaviVapid(db, opzioni.vapid);
      const iscrizioni = await db.select().from(schema.pushIscrizioni);
      const carico = JSON.stringify({ titolo: n.titolo, testo: n.testo, url: n.url });
      let arrivate = 0;
      for (const i of iscrizioni) {
        try {
          await spedisci({ endpoint: i.endpoint, keys: { p256dh: i.p256dh, auth: i.auth } }, carico, chiavi, opzioni.subject);
          arrivate++;
        } catch (err) {
          const codice = (err as { statusCode?: number }).statusCode;
          // 404 e 410: l'iscrizione non vale più (app tolta, permesso revocato). Si toglie.
          if (codice === 404 || codice === 410) await db.delete(schema.pushIscrizioni).where(eq(schema.pushIscrizioni.id, i.id));
          else opzioni.log?.(`Invio della notifica non riuscito (${codice ?? 'errore'}): ${(err as Error).message}`);
        }
      }
      return arrivate;
    },
  };
}

/** La chiave è nuova? Se sì la registra, e la notifica si può inviare. */
async function primaVolta(db: Esecutore, n: NotificaDaInviare): Promise<boolean> {
  const tipo = n.chiave.split(':')[0];
  const r = await db.insert(schema.notificheInviate).values({ chiave: n.chiave, tipo }).onConflictDoNothing().returning({ chiave: schema.notificheInviate.chiave });
  return r.length > 0;
}

/** «VARDE» + 1: un lock diverso da quello del giro notturno. */
const CHIAVE_LOCK_NOTIFICHE = 0x5641524446;

/** Il giro delle notifiche, ogni minuto: il riepilogo dei solleciti. Restituisce le notifiche partite. */
export async function giroNotifiche(db: DB, adesso: Date, fuso: string, notificatore: Pick<Notificatore, 'invia'>): Promise<NotificaDaInviare[]> {
  const daInviare: NotificaDaInviare[] = await db.transaction(async (tx) => {
    const { rows } = await tx.execute<{ preso: boolean }>(sql`select pg_try_advisory_xact_lock(${CHIAVE_LOCK_NOTIFICHE}) as preso`);
    if (!rows[0]?.preso) return [];
    const imp = await caricaImpostazioni(tx);
    const dovute: NotificaDaInviare[] = [];

    // Il riepilogo dei solleciti, per contesto.
    for (const contesto of CONTESTI) {
      const [attivita, schede, persone] = await Promise.all([
        tx.select().from(schema.attivita).where(and(eq(schema.attivita.contesto, contesto), eq(schema.attivita.stato, 'aperta'))),
        tx.select().from(schema.schede).where(eq(schema.schede.contesto, contesto)),
        tx.select().from(schema.persone),
      ]);
      const giorno = new Intl.DateTimeFormat('en-CA', { timeZone: fuso }).format(adesso);
      const nomi = new Map(persone.map(daRigaPersona).map((p) => [p.id, p.nome]));
      const dovuti = delegheVisibili(attivita.map(daRigaAttivita), schede.map(daRigaScheda)).filter((a) => sollecitoDovuto(a, giorno));
      const n = riepilogoSolleciti(contesto, dovuti.map((a) => nomi.get(a.personaId!) ?? 'qualcuno'), adesso, imp.oraSolleciti, imp.ferie, fuso);
      if (n) dovute.push(n);
    }

    const nuove: NotificaDaInviare[] = [];
    for (const n of dovute) if (await primaVolta(tx, n)) nuove.push(n);
    return nuove;
  });
  for (const n of daInviare) await notificatore.invia(n);
  return daInviare;
}
