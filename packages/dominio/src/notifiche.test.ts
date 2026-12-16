import { describe, it, expect } from 'vitest';
import { riepilogoSolleciti } from './notifiche';
import { istanteDi, oraDi } from './tempo';

// Martedì 17 novembre 2026: ora solare, Roma = UTC+1.
const alle = (ora: string, giorno = '2026-11-17') => istanteDi(giorno, ora);

describe('istanti di Roma', () => {
  it('le 8:30 di Roma, d\'inverno e d\'estate', () => {
    expect(istanteDi('2026-11-17', '08:30').toISOString()).toBe('2026-11-17T07:30:00.000Z');
    expect(istanteDi('2026-06-17', '08:30').toISOString()).toBe('2026-06-17T06:30:00.000Z');
    expect(oraDi(new Date('2026-11-17T07:30:00Z'))).toBe('08:30');
  });
});

describe('riepilogo dei solleciti', () => {
  it('alle 9:00, con i nomi; nel Lavoro solo nei giorni lavorativi', () => {
    expect(riepilogoSolleciti('lavoro', ['Marco Bianchi', 'Giulia Verdi'], alle('08:59'), '09:00', [])).toBeNull();
    expect(riepilogoSolleciti('lavoro', ['Marco Bianchi', 'Giulia Verdi'], alle('09:00'), '09:00', [])).toEqual({
      chiave: 'solleciti:lavoro:2026-11-17', titolo: 'Solleciti di oggi', testo: '2 solleciti: Marco Bianchi, Giulia Verdi', url: '/',
    });
    expect(riepilogoSolleciti('lavoro', ['Marco'], alle('09:00', '2026-11-21'), '09:00', [])).toBeNull();
    expect(riepilogoSolleciti('personale', ['Marco'], alle('09:00', '2026-11-21'), '09:00', [])?.testo).toBe('Una persona da sollecitare: Marco');
    expect(riepilogoSolleciti('lavoro', [], alle('09:00'), '09:00', [])).toBeNull();
  });
});
