// Le impostazioni sul database vero. Richiede Postgres (docker compose up -d): senza, si salta.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { costruisciApp } from '../server';
import { configurazioneDiProva } from '../test/accesso';
import { preparaDbDiProva, type DbDiProva } from '../test/database';

let pg: DbDiProva | null = null;
let app: FastifyInstance;

beforeAll(async () => {
  pg = await preparaDbDiProva();
  if (pg) app = await costruisciApp({ config: configurazioneDiProva({ authDevBypass: true }), db: pg.db });
});
afterAll(async () => {
  if (app) await app.close();
  await pg?.pool.end();
});

describe('impostazioni', () => {
  it('la migrazione crea una riga sola, con i valori dell\'analisi funzionale', async (ctx) => {
    if (!pg) return ctx.skip();
    const { rows } = await pg.pool.query('select count(*)::int as n from impostazioni');
    expect(rows[0].n).toBe(1);
    const r = await app.inject({ method: 'GET', url: '/impostazioni' });
    expect(r.statusCode).toBe(200);
    expect(r.json()).toEqual({
      giorniSollecito: 3,
      sogliaScadenza: 3,
      sogliaFerma: 3,
      sogliaRevisioneRinvii: 5,
      ferie: [],
      oraSolleciti: '09:00',
      lavoroDalle: '09:00',
      lavoroAlle: '18:00',
    });
  });
});
