// Avvio dell'API di Varde.
import { leggiConfigurazione } from './configurazione';
import { creaDb } from './db/client';
import { avviaJob } from './job/giroNotturno';
import { costruisciApp } from './server';
import { creaNotificatore } from './servizi/notifiche';

try {
  process.loadEnvFile();
} catch {
  // Nessun file .env: si usano le variabili d'ambiente già presenti (in produzione).
}

const config = leggiConfigurazione();
if (config.authDevBypass) {
  console.warn(`⚠️  AUTH_DEV_BYPASS attivo: nessuna verifica di Cloudflare Access. Utente: ${config.utenteEmail}`);
}

const { db } = creaDb(config.databaseUrl);
const notificatore = creaNotificatore(db, { vapid: config.vapid, subject: config.vapidSubject, log: (m) => console.warn(m) });
const app = await costruisciApp({ config, db, logger: true, notificatore });

// I job girano dentro l'API: il giro notturno delle 00:00 e, ogni minuto, le notifiche.
const fermaJob = avviaJob(db, { fuso: config.fuso, log: app.log, notificatore });
app.addHook('onClose', async () => fermaJob());

app.listen({ port: config.porta, host: '0.0.0.0' }).catch((err) => {
  app.log.error(err);
  process.exit(1);
});
