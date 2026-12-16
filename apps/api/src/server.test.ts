// L'accesso visto da fuori: richieste HTTP vere (app.inject) con JWT firmati da chiavi locali.
// Queste rotte non toccano il database, quindi i test girano anche senza Postgres.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { creaDb } from './db/client';
import { costruisciApp } from './server';
import { EMAIL, TOKEN_GIRO, configurazioneDiProva, creaFirmatario, type Firmatario } from './test/accesso';

let f: Firmatario;
let app: FastifyInstance;
const { db, pool } = creaDb(configurazioneDiProva().databaseUrl);

beforeAll(async () => {
  f = await creaFirmatario();
  app = await costruisciApp({ config: configurazioneDiProva(), db, chiavi: f.chiavi });
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

const conToken = (token: string) => ({ 'cf-access-jwt-assertion': token });

describe('accesso via HTTP', () => {
  it('il controllo di salute è pubblico', async () => {
    const r = await app.inject({ method: 'GET', url: '/health' });
    expect(r.statusCode).toBe(200);
    expect(r.json()).toEqual({ stato: 'ok' });
  });

  it('senza token: 401', async () => {
    const r = await app.inject({ method: 'GET', url: '/utente' });
    expect(r.statusCode).toBe(401);
    expect(r.json().errore).toBeTruthy();
  });

  it('la persona autorizzata vede chi è, con l\'header o con il cookie', async () => {
    const token = await f.firma({ email: EMAIL });
    const conHeader = await app.inject({ method: 'GET', url: '/utente', headers: conToken(token) });
    expect(conHeader.statusCode).toBe(200);
    expect(conHeader.json()).toEqual({ tipo: 'persona', email: EMAIL });
    const conCookie = await app.inject({ method: 'GET', url: '/utente', headers: { cookie: `CF_Authorization=${token}` } });
    expect(conCookie.statusCode).toBe(200);
  });

  it('un\'altra persona del team: 403', async () => {
    const r = await app.inject({ method: 'GET', url: '/utente', headers: conToken(await f.firma({ email: 'collega@prova.it' })) });
    expect(r.statusCode).toBe(403);
  });

  it('un JWT di un\'altra applicazione del team: 401', async () => {
    const r = await app.inject({ method: 'GET', url: '/utente', headers: conToken(await f.firma({ email: EMAIL }, { aud: 'aud-di-fjorden' })) });
    expect(r.statusCode).toBe(401);
  });

  it('il service token entra sull\'ingresso e non altrove', async () => {
    const token = await f.firma({ common_name: TOKEN_GIRO });
    const ingresso = await app.inject({ method: 'GET', url: '/ingresso/stato', headers: conToken(token) });
    expect(ingresso.statusCode).toBe(200);
    expect(ingresso.json()).toMatchObject({ stato: 'ok', chi: TOKEN_GIRO });
    const utente = await app.inject({ method: 'GET', url: '/utente', headers: conToken(token) });
    expect(utente.statusCode).toBe(403);
  });

  it('un indirizzo costruito ad arte non aggira il controllo del prefisso', async () => {
    const token = await f.firma({ common_name: TOKEN_GIRO });
    const r = await app.inject({ method: 'GET', url: '/ingresso/../utente', headers: conToken(token) });
    expect(r.statusCode).not.toBe(200);
  });

  it('un service token sconosciuto: 403 anche sull\'ingresso', async () => {
    const r = await app.inject({ method: 'GET', url: '/ingresso/stato', headers: conToken(await f.firma({ common_name: 'token-di-fjorden.access' })) });
    expect(r.statusCode).toBe(403);
  });
});

describe('bypass di sviluppo', () => {
  it('senza Cloudflare, la persona è quella configurata e gli header simulano gli altri casi', async () => {
    const dev = await costruisciApp({ config: configurazioneDiProva({ authDevBypass: true }), db, chiavi: f.chiavi });
    try {
      expect((await dev.inject({ method: 'GET', url: '/utente' })).json()).toEqual({ tipo: 'persona', email: EMAIL });
      expect((await dev.inject({ method: 'GET', url: '/utente', headers: { 'x-utente-email': 'altro@prova.it' } })).statusCode).toBe(403);
      const servizio = { 'x-servizio-client-id': TOKEN_GIRO };
      expect((await dev.inject({ method: 'GET', url: '/ingresso/stato', headers: servizio })).statusCode).toBe(200);
      expect((await dev.inject({ method: 'GET', url: '/utente', headers: servizio })).statusCode).toBe(403);
    } finally {
      await dev.close();
    }
  });
});
