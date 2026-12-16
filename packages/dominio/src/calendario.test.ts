import { describe, it, expect } from 'vitest';
import {
  aggiungiGiorni, aggiungiGiorniLavorativi, eData, eFestivo, eLavorativo, festiviItaliani, giorniFra,
  giornoDellaSettimana, pasqua, primoLavorativoDa,
} from './calendario';

describe('date di calendario', () => {
  it('martedì 17 novembre 2026 è un martedì', () => {
    expect(giornoDellaSettimana('2026-11-17')).toBe(2);
  });

  it('i conti sui giorni non risentono dell\'ora legale', () => {
    // Fra il 28 e il 30 marzo 2026 c'è il cambio dell'ora (29 marzo).
    expect(aggiungiGiorni('2026-03-28', 2)).toBe('2026-03-30');
    expect(giorniFra('2026-03-28', '2026-03-30')).toBe(2);
    expect(aggiungiGiorni('2026-12-31', 1)).toBe('2027-01-01');
    expect(giorniFra('2026-11-20', '2026-11-17')).toBe(-3);
  });

  it('riconosce solo date esistenti', () => {
    expect(eData('2026-11-17')).toBe(true);
    expect(eData('2026-02-30')).toBe(false);
    expect(eData('17/11/2026')).toBe(false);
    expect(eData(null)).toBe(false);
  });
});

describe('festivi italiani', () => {
  it('la Pasqua cade nelle date giuste', () => {
    expect(pasqua(2024)).toBe('2024-03-31');
    expect(pasqua(2025)).toBe('2025-04-20');
    expect(pasqua(2026)).toBe('2026-04-05');
    expect(pasqua(2027)).toBe('2027-03-28');
    expect(pasqua(2028)).toBe('2028-04-16');
    expect(pasqua(2038)).toBe('2038-04-25');
  });

  it('sono tredici, con Pasqua, Lunedì dell\'Angelo e il 29 giugno di Roma', () => {
    const f = festiviItaliani(2026);
    expect(f.size).toBe(13);
    for (const d of ['2026-01-01', '2026-01-06', '2026-04-05', '2026-04-06', '2026-04-25', '2026-05-01', '2026-06-02',
      '2026-06-29', '2026-08-15', '2026-11-01', '2026-12-08', '2026-12-25', '2026-12-26']) {
      expect(eFestivo(d), d).toBe(true);
    }
    expect(eFestivo('2026-11-17')).toBe(false);
  });
});

describe('giorni lavorativi', () => {
  it('lunedì–venerdì, senza festivi e ferie', () => {
    expect(eLavorativo('2026-11-17')).toBe(true);
    expect(eLavorativo('2026-11-21')).toBe(false); // sabato
    expect(eLavorativo('2026-11-22')).toBe(false); // domenica
    expect(eLavorativo('2026-12-08')).toBe(false); // martedì, Immacolata
    expect(eLavorativo('2026-06-29')).toBe(false); // lunedì, santi Pietro e Paolo
    expect(eLavorativo('2026-11-18', ['2026-11-18'])).toBe(false); // ferie
  });

  it('il primo lavorativo salta weekend, festivi e ferie', () => {
    expect(primoLavorativoDa('2026-11-20')).toBe('2026-11-20');
    expect(primoLavorativoDa('2026-11-21')).toBe('2026-11-23');
    expect(primoLavorativoDa('2026-12-25')).toBe('2026-12-28');
    expect(primoLavorativoDa('2026-04-04')).toBe('2026-04-07'); // sabato di Pasqua → martedì
    expect(primoLavorativoDa('2026-11-18', ['2026-11-18', '2026-11-19'])).toBe('2026-11-20');
  });

  it('aggiunge giorni lavorativi', () => {
    expect(aggiungiGiorniLavorativi('2026-11-17', 3)).toBe('2026-11-20');
    expect(aggiungiGiorniLavorativi('2026-11-20', 1)).toBe('2026-11-23');
    expect(aggiungiGiorniLavorativi('2026-12-04', 2)).toBe('2026-12-09'); // salta weekend e 8 dicembre
    expect(aggiungiGiorniLavorativi('2026-11-17', 0)).toBe('2026-11-17');
  });
});
