import { describe, it, expect } from 'vitest';
import { giornoDi, istanteConFuso, oggi } from './tempo';

describe('oggi a Roma', () => {
  it('a mezzanotte e mezza di Roma è già il giorno dopo, anche se in UTC no', () => {
    expect(oggi(new Date('2026-11-16T23:30:00Z'))).toBe('2026-11-17'); // ora solare, UTC+1
    expect(oggi(new Date('2026-11-17T22:59:59Z'))).toBe('2026-11-17');
    expect(oggi(new Date('2026-11-17T23:00:00Z'))).toBe('2026-11-18');
  });

  it('con l\'ora legale lo scarto è di due ore', () => {
    expect(oggi(new Date('2026-06-28T22:30:00Z'))).toBe('2026-06-29');
    expect(oggi(new Date('2026-06-28T21:59:59Z'))).toBe('2026-06-28');
  });

  it('la notte del cambio dell\'ora non perde il giorno', () => {
    expect(oggi(new Date('2026-03-28T23:30:00Z'))).toBe('2026-03-29');
    expect(oggi(new Date('2026-10-24T22:30:00Z'))).toBe('2026-10-25');
  });

  it('il fuso si può dare da fuori, e un istante può essere una stringa', () => {
    expect(oggi(new Date('2026-11-16T23:30:00Z'), 'UTC')).toBe('2026-11-16');
    expect(giornoDi('2026-11-16T23:30:00Z')).toBe('2026-11-17');
  });
});

describe('un istante con l\'ora di Roma', () => {
  it('d\'inverno lo scarto è +01:00, d\'estate +02:00', () => {
    expect(istanteConFuso('2026-12-01T16:15:00Z')).toBe('2026-12-01T17:15:00+01:00');
    expect(istanteConFuso(new Date('2026-06-28T22:30:00Z'))).toBe('2026-06-29T00:30:00+02:00');
  });

  it('attorno al cambio dell\'ora, e con un altro fuso', () => {
    expect(istanteConFuso('2026-03-29T00:59:00Z')).toBe('2026-03-29T01:59:00+01:00');
    expect(istanteConFuso('2026-03-29T01:00:00Z')).toBe('2026-03-29T03:00:00+02:00');
    expect(istanteConFuso('2026-12-01T16:15:00Z', 'UTC')).toBe('2026-12-01T16:15:00+00:00');
    expect(istanteConFuso('2026-12-01T16:15:00Z', 'America/New_York')).toBe('2026-12-01T11:15:00-05:00');
  });
});
