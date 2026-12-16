// La fabbrica dell'app Fastify. È separata da index.ts così i test la costruiscono con la loro
// configurazione e il loro orologio, e usano app.inject() senza aprire una porta.
import Fastify, { type FastifyInstance } from 'fastify';
import type { JWTVerifyGetKey } from 'jose';
import type { Configurazione } from './configurazione';
import type { DB } from './db/client';
import { aggiungiAccesso, chiaviDelTeam } from './auth';
import { ErroreRichiesta } from './servizi/richiesta';
import type { Ambiente } from './servizi/ambiente';
import { rotteUtente } from './routes/utente';
import { rotteIngresso } from './routes/ingresso';
import { rotteImpostazioni } from './routes/impostazioni';
import { rotteViste } from './routes/viste';
import { rotteAree } from './routes/aree';
import { rotteSchede } from './routes/schede';
import { rotteAttivita } from './routes/attivita';
import { rottePersone } from './routes/persone';
import { rotteRicorrenze } from './routes/ricorrenze';
import { rotteModelli } from './routes/modelli';
import { rotteInbox } from './routes/inbox';
import { rotteProgetti } from './routes/progetti';
import { rotteCartelle } from './routes/cartelle';
import { rotteTrasformazioni } from './routes/trasformazioni';
import { rotteRiunioni } from './routes/riunioni';
import { rotteOutlook } from './routes/outlook';
import { rotteImpegni } from './routes/impegni';
import { codiceValido } from './servizi/codiceOutlook';
import { creaLimite } from './servizi/limite';
import { rottePush } from './routes/push';
import { creaNotificatore, type Notificatore } from './servizi/notifiche';

export interface Dipendenze {
  config: Configurazione;
  db: DB;
  /** Le chiavi con cui verificare i JWT. Predefinite: quelle del team Access. I test ne passano di locali. */
  chiavi?: JWTVerifyGetKey;
  /** L'ora corrente. Predefinita: quella reale. I test fissano il giorno. */
  orologio?: () => Date;
  logger?: boolean;
  /** Chi invia le notifiche. Predefinito: Web Push vero. I test ne passano uno finto. */
  notificatore?: Notificatore;
}

// ⚠️ Le rotte stanno a root: in produzione Coolify toglie il prefisso /api prima di inoltrare la
// richiesta, e in sviluppo fa lo stesso il proxy di Vite.
export async function costruisciApp({ config, db, chiavi, orologio, logger = false, notificatore }: Dipendenze): Promise<FastifyInstance> {
  const app = Fastify({ logger });

  // Errori con un messaggio leggibile: quelli previsti col loro codice, gli altri come 500.
  app.setErrorHandler((err, req, reply) => {
    if (err instanceof ErroreRichiesta) return reply.code(err.codice).send({ errore: err.message });
    const codice = (err as { statusCode?: number }).statusCode;
    if (codice && codice >= 400 && codice < 500) return reply.code(codice).send({ errore: 'Richiesta non valida.' });
    req.log.error({ err }, 'Errore non previsto');
    return reply.code(500).send({ errore: 'Errore interno del server. Riprova fra poco.' });
  });

  // Un corpo JSON vuoto vale {}: i comandi senza dati (fatta, avviata…) chiamati con curl spesso
  // mandano l'header Content-Type senza corpo, e Fastify li rifiuterebbe.
  app.removeContentTypeParser('application/json');
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (_req, testo, fatto) => {
    if (!testo || !String(testo).trim()) return fatto(null, {});
    try {
      fatto(null, JSON.parse(String(testo)));
    } catch {
      fatto(new ErroreRichiesta(400, 'Il corpo della richiesta non è un JSON valido.'), undefined);
    }
  });

  // Controllo di salute per Coolify: risponde dall'interno del container, senza Cloudflare davanti.
  app.get('/health', async () => ({ stato: 'ok' }));

  const adesso = orologio ?? (() => new Date());
  aggiungiAccesso(app, config, chiavi ?? chiaviDelTeam(config.accessTeamDomain), {
    codiceValido: (codice) => codiceValido(db, codice),
    // 60 richieste al minuto per indirizzo: il pannello ne fa due per mail.
    entroIlLimite: creaLimite(60, 60_000, adesso),
  });

  const ambiente: Ambiente = { db, fuso: config.fuso, adesso, utenteEmail: config.utenteEmail };
  await rotteUtente(app);
  await rotteIngresso(app, ambiente);
  await rotteImpostazioni(app, db, adesso);
  await rotteViste(app, ambiente);
  await rotteAree(app, ambiente);
  await rotteSchede(app, ambiente);
  await rotteAttivita(app, ambiente);
  await rottePersone(app, ambiente);
  await rotteRicorrenze(app, ambiente);
  await rotteModelli(app, ambiente);
  await rotteInbox(app, ambiente);
  await rotteProgetti(app, ambiente);
  await rotteCartelle(app, ambiente);
  await rotteTrasformazioni(app, ambiente);
  await rotteRiunioni(app, ambiente);
  await rotteOutlook(app, ambiente);
  await rotteImpegni(app, ambiente);
  await rottePush(app, ambiente, notificatore ?? creaNotificatore(db, { vapid: config.vapid, subject: config.vapidSubject, log: (m) => app.log.warn(m) }));

  return app;
}
