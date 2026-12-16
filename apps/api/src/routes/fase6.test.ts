// Notifiche e impostazioni sul database vero (`varde_test`). Martedì 17 novembre 2026. I corsi sono
// stati tolti nella 0.9.0: le loro prove con loro.
import { describe, it, expect } from 'vitest';
import { creaNotificatore, giroNotifiche, type Spedizioniere } from '../servizi/notifiche';
import { provaSulDb, titoli } from '../test/prova';

// Le 9:00 di Roma (ora solare: UTC+1).
const t = provaSulDb('2026-11-17T08:00:00Z');

describe('notifiche', () => {
  it('il giro delle notifiche: il riepilogo dei solleciti, una volta sola', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const delegata = (await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Capitolato' })).id;
    await t.chiama('POST', `/attivita/${delegata}/delega`, { persona: 'Giulia Verdi', sollecitoIl: '2026-11-17' });
    const inviate: string[] = [];
    const finto = { invia: async (n: { titolo: string; testo: string }) => { inviate.push(`${n.titolo}: ${n.testo}`); return 1; } };

    // Alle 8:20 di Roma: prima del riepilogo.
    expect(await giroNotifiche(t.pg.db, new Date('2026-11-17T07:20:00Z'), 'Europe/Rome', finto)).toEqual([]);
    // Alle 9:00: il riepilogo.
    const prime = await giroNotifiche(t.pg.db, new Date('2026-11-17T08:00:00Z'), 'Europe/Rome', finto);
    expect(prime.map((n) => n.chiave.split(':')[0])).toEqual(['solleciti']);
    expect(inviate).toContain('Solleciti di oggi: Una persona da sollecitare: Giulia Verdi');
    // Un minuto dopo: niente di nuovo.
    expect(await giroNotifiche(t.pg.db, new Date('2026-11-17T08:01:00Z'), 'Europe/Rome', finto)).toEqual([]);
  });

  it('iscrizioni, chiave pubblica stabile, invio a tutti, iscrizioni scadute tolte', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { chiave } = await t.chiama('GET', '/push/chiave');
    expect(chiave).toMatch(/^[A-Za-z0-9_-]{80,}$/);
    expect((await t.chiama('GET', '/push/chiave')).chiave).toBe(chiave);
    await t.chiama('POST', '/push/iscrizione', { endpoint: 'https://push.apple.com/abc', keys: { p256dh: 'p', auth: 'a' }, dispositivo: 'iPhone' });
    await t.chiama('POST', '/push/iscrizione', { endpoint: 'https://fcm.googleapis.com/xyz', keys: { p256dh: 'p2', auth: 'a2' }, dispositivo: 'Mac' });
    await t.chiama('POST', '/push/iscrizione', { endpoint: 'http://non-sicuro', keys: {} }, 400);
    expect((await t.chiama('GET', '/push/iscrizioni')).map((i: { dispositivo: string }) => i.dispositivo).sort()).toEqual(['Mac', 'iPhone']);

    const spedite: string[] = [];
    const spedisci: Spedizioniere = async (i, carico) => {
      if (i.endpoint.includes('apple')) throw Object.assign(new Error('scaduta'), { statusCode: 410 });
      spedite.push(`${i.endpoint} ${carico}`);
    };
    const n = creaNotificatore(t.pg.db, { vapid: null, subject: 'mailto:fabrizio@esempio.it', spedisci });
    expect(await n.invia({ titolo: 'Prova', testo: 'Testo', url: '/' })).toBe(1);
    expect(spedite).toEqual(['https://fcm.googleapis.com/xyz {"titolo":"Prova","testo":"Testo","url":"/"}']);
    expect((await t.chiama('GET', '/push/iscrizioni')).map((i: { dispositivo: string }) => i.dispositivo)).toEqual(['Mac']);
    await t.chiama('DELETE', '/push/iscrizione', { endpoint: 'https://fcm.googleapis.com/xyz' });
    expect(await t.chiama('GET', '/push/iscrizioni')).toEqual([]);
  });
});

describe('impostazioni', () => {
  it('si cambiano, con i controlli; i valori nuovi valgono subito', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const imp = await t.chiama('PATCH', '/impostazioni', { giorniSollecito: 5, oraSolleciti: '09:30', ferie: ['2026-12-24', '2026-12-24', '2026-12-23'] });
    expect(imp).toMatchObject({ giorniSollecito: 5, oraSolleciti: '09:30', ferie: ['2026-12-23', '2026-12-24'] });
    const id = (await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Dati' })).id;
    expect((await t.chiama('GET', `/attivita/${id}`)).sollecitoPredefinito).toBe('2026-11-24');
    await t.chiama('PATCH', '/impostazioni', { giorniSollecito: 0 }, 400);
    await t.chiama('PATCH', '/impostazioni', { oraSolleciti: '25:00' }, 400);
    await t.chiama('PATCH', '/impostazioni', { ferie: ['2026-02-30'] }, 400);
    await t.chiama('PATCH', '/impostazioni', { giorniSollecito: 3, oraSolleciti: '09:00', ferie: [] });
    expect(titoli([])).toEqual([]);
  });
});
