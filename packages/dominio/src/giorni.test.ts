import { describe, it, expect } from 'vitest';
import { domani, primoGiornoUtile, scorciatoieGiorni } from './giorni';

describe('Domani', () => {
  it('nel Lavoro porta al prossimo giorno lavorativo', () => {
    expect(domani('2026-11-17', 'lavoro')).toBe('2026-11-18');
    expect(domani('2026-11-20', 'lavoro')).toBe('2026-11-23'); // venerdì → lunedì
    expect(domani('2026-12-24', 'lavoro')).toBe('2026-12-28'); // salta Natale e Santo Stefano
    expect(domani('2026-11-17', 'lavoro', ['2026-11-18'])).toBe('2026-11-19'); // ferie
  });

  it('nel Personale è il giorno dopo, anche di sabato', () => {
    expect(domani('2026-11-20', 'personale')).toBe('2026-11-21');
    expect(domani('2026-12-24', 'personale')).toBe('2026-12-25');
  });
});

describe('scorciatoie di Scegli giorno…', () => {
  it('nel Lavoro sono i tre giorni lavorativi dopo Domani, come nella bozza', () => {
    expect(scorciatoieGiorni('2026-11-17', 'lavoro')).toEqual(['2026-11-19', '2026-11-20', '2026-11-23']);
  });

  it('nel Personale sono i tre giorni di calendario dopo Domani', () => {
    expect(scorciatoieGiorni('2026-11-17', 'personale')).toEqual(['2026-11-19', '2026-11-20', '2026-11-21']);
  });
});

describe('primo giorno utile', () => {
  it('nel Lavoro salta il weekend, nel Personale no', () => {
    expect(primoGiornoUtile('2026-11-21', 'lavoro')).toBe('2026-11-23');
    expect(primoGiornoUtile('2026-11-21', 'personale')).toBe('2026-11-21');
  });
});
