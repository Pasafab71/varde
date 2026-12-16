import { describe, it, expect } from 'vitest';
import { CONTESTI, CONTESTO_INIZIALE, eContesto, etichettaContesto } from './contesto';

describe('contesti', () => {
  it('sono due, Lavoro e Personale, in quest\'ordine', () => {
    expect(CONTESTI.map(etichettaContesto)).toEqual(['Lavoro', 'Personale']);
  });

  it('un dispositivo nuovo parte da Lavoro', () => {
    expect(CONTESTO_INIZIALE).toBe('lavoro');
  });

  it('riconosce solo i valori validi', () => {
    expect(eContesto('lavoro')).toBe(true);
    expect(eContesto('personale')).toBe(true);
    expect(eContesto('Lavoro')).toBe(false);
    expect(eContesto('')).toBe(false);
    expect(eContesto(null)).toBe(false);
    expect(eContesto(undefined)).toBe(false);
    expect(eContesto(1)).toBe(false);
  });
});
