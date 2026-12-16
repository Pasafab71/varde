// Le notifiche Web Push: la chiave pubblica, l'iscrizione di un dispositivo e una notifica di prova.

import { eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import * as schema from '../db/schema';
import type { Ambiente } from '../servizi/ambiente';
import type { Notificatore } from '../servizi/notifiche';
import { corpo, nonValido, testoFacoltativo } from '../servizi/richiesta';

export async function rottePush(app: FastifyInstance, { db }: Ambiente, notificatore: Notificatore): Promise<void> {
  app.get('/push/chiave', async () => ({ chiave: await notificatore.chiavePubblica() }));

  app.get('/push/iscrizioni', async () => {
    const righe = await db.select({ endpoint: schema.pushIscrizioni.endpoint, dispositivo: schema.pushIscrizioni.dispositivo, creataAt: schema.pushIscrizioni.creataAt })
      .from(schema.pushIscrizioni);
    return righe.map((r) => ({ ...r, creataAt: r.creataAt.toISOString() }));
  });

  // L'iscrizione del browser (PushSubscription.toJSON()) e un'etichetta del dispositivo.
  app.post('/push/iscrizione', async (req) => {
    const b = corpo(req.body);
    const chiavi = corpo(b.keys);
    if (typeof b.endpoint !== 'string' || !/^https:\/\//.test(b.endpoint) || typeof chiavi.p256dh !== 'string' || typeof chiavi.auth !== 'string') {
      throw nonValido('Iscrizione non valida: servono endpoint e chiavi.');
    }
    const dispositivo = testoFacoltativo(b.dispositivo, 'Dispositivo', 60) ?? null;
    await db.insert(schema.pushIscrizioni).values({ endpoint: b.endpoint, p256dh: chiavi.p256dh, auth: chiavi.auth, dispositivo })
      .onConflictDoUpdate({ target: schema.pushIscrizioni.endpoint, set: { p256dh: chiavi.p256dh, auth: chiavi.auth, dispositivo, aggiornataAt: sql`now()` } });
    return { ok: true };
  });

  app.delete('/push/iscrizione', async (req) => {
    const endpoint = corpo(req.body).endpoint;
    if (typeof endpoint !== 'string') throw nonValido('Manca l\'endpoint.');
    await db.delete(schema.pushIscrizioni).where(eq(schema.pushIscrizioni.endpoint, endpoint));
    return { ok: true };
  });

  app.post('/push/prova', async () => {
    const arrivate = await notificatore.invia({ titolo: 'Varde', testo: 'Le notifiche funzionano su questo dispositivo.', url: '/impostazioni' });
    return { arrivate };
  });
}
