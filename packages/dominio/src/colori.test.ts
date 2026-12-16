// La tavolozza dei colori delle attività e delle Aree: 32 colori dal 1° dicembre 2026.

import { describe, it, expect } from 'vitest';
import { COLORI, coloreARotazione, nomeColore, ORDINE_ROTAZIONE, TAVOLOZZA } from './colori';

/** I 12 colori di prima, nell'ordine di rotazione di prima. */
const PRIMA = ['#2f68c4', '#15803d', '#c2410c', '#0e7490', '#a16207', '#be185d', '#7c3aed', '#b91c1c', '#4d7c0f', '#0369a1', '#92400e', '#475569'];

describe('tavolozza', () => {
  it('32 colori diversi, con nomi diversi, scritti in minuscolo', () => {
    expect(TAVOLOZZA).toHaveLength(32);
    expect(new Set(TAVOLOZZA).size).toBe(32);
    expect(new Set(COLORI.map((c) => c.nome)).size).toBe(32);
    for (const c of TAVOLOZZA) expect(c).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('ci sono ancora i 12 colori di prima, e ci sono il giallo e il celeste', () => {
    for (const c of PRIMA) expect(TAVOLOZZA).toContain(c);
    expect(nomeColore('#EAB308')).toBe('giallo');
    expect(nomeColore('#7dd3fc')).toBe('celeste');
    expect(nomeColore('#123456')).toBeNull();
  });

  it('la rotazione passa da tutti i colori una volta sola, e comincia con i 12 di prima nel loro ordine', () => {
    expect([...ORDINE_ROTAZIONE].sort()).toEqual([...TAVOLOZZA].sort());
    expect(ORDINE_ROTAZIONE.slice(0, 12)).toEqual(PRIMA);
    expect(coloreARotazione(1)).toBe('#15803d');
    expect(coloreARotazione(12)).toBe('#eab308');
    expect(coloreARotazione(32)).toBe(PRIMA[0]);
  });
});
