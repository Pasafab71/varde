// L'impianto comune dei test sul database vero (`varde_test`): l'app costruita con un orologio che
// il test può spostare, il database svuotato prima di ogni prova, e `chiama` che controlla il codice
// di risposta. Senza Postgres `attivo()` è falso e i test si saltano.

import { afterAll, beforeAll, beforeEach, expect } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { costruisciApp } from '../server';
import type { Configurazione } from '../configurazione';
import { configurazioneDiProva } from './accesso';
import { preparaDbDiProva, svuota, type DbDiProva } from './database';

export type Metodo = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

export function provaSulDb(ora: string, config: Partial<Configurazione> = {}) {
  let pg: DbDiProva | null = null;
  let app: FastifyInstance;
  let adesso = new Date(ora);

  beforeAll(async () => {
    pg = await preparaDbDiProva();
    if (pg) app = await costruisciApp({ config: configurazioneDiProva({ authDevBypass: true, ...config }), db: pg.db, orologio: () => adesso });
  });
  afterAll(async () => {
    if (app) await app.close();
    await pg?.pool.end();
  });
  beforeEach(async () => {
    adesso = new Date(ora);
    if (pg) await svuota(pg.pool);
  });

  async function chiama(method: Metodo, url: string, payload?: unknown, atteso = 200, headers: Record<string, string> = {}) {
    const r = await app.inject({ method, url, payload: payload as object | undefined, headers });
    expect(r.statusCode, `${method} ${url}: ${r.body}`).toBe(atteso);
    return r.body ? r.json() : null;
  }

  return {
    attivo: () => pg !== null,
    get pg() { return pg!; },
    get app() { return app; },
    chiama,
    /** Sposta l'orologio dell'app. */
    vaiA: (istante: string) => { adesso = new Date(istante); },
    adesso: () => adesso,
  };
}

export const titoli = (righe: Array<{ titolo: string }>) => righe.map((r) => r.titolo);
