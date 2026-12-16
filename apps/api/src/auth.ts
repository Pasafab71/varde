// Accesso tramite Cloudflare Access, sullo stesso schema di Fjorden (../Gantt-planner/apps/api/src/auth.ts).
//
// Davanti a web e API c'è Cloudflare Access. Ogni richiesta che arriva qui porta un JWT firmato dal
// team, nell'header `Cf-Access-Jwt-Assertion` (o nel cookie `CF_Authorization`). L'API lo verifica
// contro le chiavi pubbliche del team e l'AUD dell'applicazione, e ne ricava chi chiama:
//
// - una PERSONA, con il claim `email`. Entra solo se è UTENTE_EMAIL;
// - un SERVICE TOKEN, senza email e con `common_name` uguale al Client ID. Entra solo se il Client ID
//   è in SERVICE_TOKEN_IDS, e solo sulle rotte di ingresso (/ingresso/*): il giro della posta e
//   Claude scrivono da lì, e da nessun'altra parte.
//
// Le rotte del componente per Outlook (/outlook/*) fanno eccezione. Su Cloudflare stanno fuori da
// Access (policy Bypass), perché il pannello gira dentro Outlook, dove il login di Access non si può
// fare. Le protegge il CODICE PERSONALE generato in Impostazioni, nell'header
// `Authorization: Bearer <codice>`, con un limite di richieste al minuto. Il codice vale solo lì, e lì
// vale solo il codice: un JWT di Access su /outlook/* non basta, e il codice altrove non conta.
//
// In sviluppo, con AUTH_DEV_BYPASS=1, non c'è Cloudflare davanti: l'identità arriva dagli header
// X-Servizio-Client-Id o X-Utente-Email, altrimenti è la persona autorizzata.

import type { FastifyInstance, FastifyRequest } from 'fastify';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import type { Configurazione } from './configurazione';

export type Identita =
  | { tipo: 'persona'; email: string }
  | { tipo: 'servizio'; clientId: string }
  | { tipo: 'outlook' };

declare module 'fastify' {
  interface FastifyRequest {
    identita: Identita;
  }
}

/** Le rotte che non chiedono nessuna identità. Dietro Cloudflare sono comunque protette da Access. */
const ROTTE_PUBBLICHE = new Set(['/health']);

/** Il prefisso delle rotte di ingresso, le sole aperte ai service token. */
export const PREFISSO_INGRESSO = '/ingresso/';

/** Il prefisso delle rotte del componente per Outlook, le sole che accettano il codice personale. */
export const PREFISSO_OUTLOOK = '/outlook/';

/** Come si controlla chi chiama le rotte di Outlook. */
export interface AccessoOutlook {
  /** Vero se il codice è quello generato in Impostazioni. */
  codiceValido: (codice: string) => Promise<boolean>;
  /** Vero se chi chiama (il suo indirizzo IP) può fare un'altra richiesta adesso. */
  entroIlLimite: (chiave: string) => boolean;
}

/** Il codice personale della richiesta: l'header `Authorization: Bearer <codice>`. */
export function codiceDaRichiesta(headers: FastifyRequest['headers']): string | null {
  const h = primoHeader(headers.authorization);
  const m = h ? /^Bearer\s+(\S+)\s*$/i.exec(h) : null;
  return m ? m[1] : null;
}

export function issuerDelTeam(teamDomain: string): string {
  return `https://${teamDomain}`;
}

/** Le chiavi pubbliche del team, scaricate (e tenute in cache) da `jose` alla prima verifica. */
export function chiaviDelTeam(teamDomain: string): JWTVerifyGetKey {
  return createRemoteJWKSet(new URL(`${issuerDelTeam(teamDomain)}/cdn-cgi/access/certs`));
}

/**
 * Verifica un JWT di Cloudflare Access e dice chi lo presenta.
 *
 * Una persona resta una persona anche se il JWT porta altro: l'email decide.
 */
export async function identitaDaJwt(
  token: string,
  opzioni: { teamDomain: string; aud: string; chiavi: JWTVerifyGetKey },
): Promise<Identita> {
  const { payload } = await jwtVerify(token, opzioni.chiavi, {
    issuer: issuerDelTeam(opzioni.teamDomain),
    audience: opzioni.aud,
  });
  const email = payload.email;
  if (typeof email === 'string' && email) return { tipo: 'persona', email: email.toLowerCase() };
  const cn = payload.common_name;
  if (typeof cn === 'string' && cn) return { tipo: 'servizio', clientId: cn };
  throw new Error('JWT senza claim email né common_name.');
}

/** Il token di Access della richiesta: l'header `Cf-Access-Jwt-Assertion`, o il cookie `CF_Authorization`. */
export function tokenDaRichiesta(headers: FastifyRequest['headers']): string | null {
  const h = headers['cf-access-jwt-assertion'];
  const header = Array.isArray(h) ? h[0] : h;
  if (header) return header;
  const cookie = headers.cookie;
  if (cookie) {
    const m = /(?:^|;\s*)CF_Authorization=([^;]+)/.exec(cookie);
    if (m) return decodeURIComponent(m[1]);
  }
  return null;
}

function primoHeader(valore: string | string[] | undefined): string | undefined {
  return Array.isArray(valore) ? valore[0] : valore;
}

/** L'identità nel bypass di sviluppo. */
function identitaInSviluppo(req: FastifyRequest, config: Configurazione): Identita {
  const clientId = primoHeader(req.headers['x-servizio-client-id']);
  if (clientId) return { tipo: 'servizio', clientId };
  const email = primoHeader(req.headers['x-utente-email']);
  return { tipo: 'persona', email: (email ?? config.utenteEmail).toLowerCase() };
}

export type Esito = { ammesso: true } | { ammesso: false; errore: string };

/**
 * Chi può fare cosa. Funzione pura: riceve l'identità già verificata e la rotta richiesta.
 *
 * `rotta` è il modello della rotta che Fastify ha riconosciuto (per esempio `/ingresso/stato`), non
 * l'indirizzo grezzo: così un indirizzo costruito ad arte («/ingresso/../utente») non passa il
 * controllo del prefisso. Se nessuna rotta corrisponde, `rotta` è assente.
 */
export function autorizza(identita: Identita, rotta: string | undefined, config: Configurazione): Esito {
  if (identita.tipo === 'outlook') return { ammesso: false, errore: 'Il codice di Outlook vale solo per il componente di Outlook.' };
  if (identita.tipo === 'persona') {
    if (identita.email === config.utenteEmail) return { ammesso: true };
    return { ammesso: false, errore: 'Questo account non è autorizzato a usare Varde.' };
  }
  if (!config.serviceTokenIds.includes(identita.clientId)) {
    return { ammesso: false, errore: 'Service token non autorizzato.' };
  }
  if (!rotta?.startsWith(PREFISSO_INGRESSO)) {
    return { ammesso: false, errore: 'Un service token può usare solo le rotte di ingresso.' };
  }
  return { ammesso: true };
}

/** Applica l'accesso a tutte le rotte dell'istanza, tranne quelle pubbliche. */
export function aggiungiAccesso(app: FastifyInstance, config: Configurazione, chiavi: JWTVerifyGetKey, outlook: AccessoOutlook): void {
  // Il valore iniziale è null (Fastify 5 vuole null per gli oggetti): l'hook qui sotto lo riempie
  // prima di ogni rotta protetta. `never` perché i tipi di Fastify non digeriscono un'unione qui.
  app.decorateRequest('identita', null as never);
  // preHandler e non onRequest: a questo punto Fastify ha già riconosciuto la rotta, e il controllo
  // del prefisso /ingresso/ si fa sul modello della rotta, non sull'indirizzo scritto dal client.
  app.addHook('preHandler', async (req, reply) => {
    const rotta = req.routeOptions.url;
    if (rotta && ROTTE_PUBBLICHE.has(rotta)) return;

    // Outlook: solo il codice personale, anche in sviluppo. Il limite si conta prima del codice, così
    // non si possono provare codici a raffica. Dietro Cloudflare l'IP vero è in CF-Connecting-IP.
    if (rotta?.startsWith(PREFISSO_OUTLOOK)) {
      const chi = primoHeader(req.headers['cf-connecting-ip']) ?? req.ip;
      if (!outlook.entroIlLimite(chi)) return reply.code(429).send({ errore: 'Troppe richieste. Riprova fra un minuto.' });
      const codice = codiceDaRichiesta(req.headers);
      if (!codice || !(await outlook.codiceValido(codice))) return reply.code(401).send({ errore: 'Codice non valido.' });
      req.identita = { tipo: 'outlook' };
      return;
    }

    let identita: Identita;
    if (config.authDevBypass) {
      identita = identitaInSviluppo(req, config);
    } else {
      const token = tokenDaRichiesta(req.headers);
      if (!token) return reply.code(401).send({ errore: 'Accesso richiesto.' });
      try {
        identita = await identitaDaJwt(token, { teamDomain: config.accessTeamDomain, aud: config.accessAud, chiavi });
      } catch {
        return reply.code(401).send({ errore: 'Il token di accesso non è valido o è scaduto.' });
      }
    }

    const esito = autorizza(identita, rotta, config);
    if (!esito.ammesso) return reply.code(403).send({ errore: esito.errore });
    req.identita = identita;
  });
}
