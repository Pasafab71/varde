// Le regole dello storico. Il primo test è quello che conta: se si incrementa la versione senza
// scriverne le note, qui si rompe.

import { describe, it, expect } from 'vitest';
import { version as versioneApp } from '../../../package.json';
import { NOTE_VERSIONI, ULTIMA_VERSIONE, perFamiglia } from './noteVersioni';

/** "0.1.9" → [0, 1, 9], per confrontare i numeri e non le stringhe ("0.1.9" > "0.1.10"). */
const parti = (v: string) => v.split('.').map(Number);

describe('note di versione', () => {
  it('la versione in esecuzione ha le sue note, ed è la prima dell\'elenco', () => {
    expect(ULTIMA_VERSIONE.versione).toBe(versioneApp);
  });

  it('l\'ordine è dalla più recente alla più vecchia, senza doppioni', () => {
    for (let i = 1; i < NOTE_VERSIONI.length; i++) {
      const [a, b] = [parti(NOTE_VERSIONI[i - 1].versione), parti(NOTE_VERSIONI[i].versione)];
      const piuRecente = a[0] !== b[0] ? a[0] > b[0] : a[1] !== b[1] ? a[1] > b[1] : a[2] > b[2];
      expect(piuRecente, `${NOTE_VERSIONI[i - 1].versione} deve venire prima di ${NOTE_VERSIONI[i].versione}`).toBe(true);
    }
  });

  it('ogni voce ha un titolo, una data valida e almeno una riga da leggere', () => {
    for (const n of NOTE_VERSIONI) {
      expect(n.titolo.trim(), n.versione).not.toBe('');
      expect(n.data, n.versione).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect((n.novita?.length ?? 0) + (n.correzioni?.length ?? 0), n.versione).toBeGreaterThan(0);
    }
  });

  it('le date seguono l\'ordine delle versioni', () => {
    for (let i = 1; i < NOTE_VERSIONI.length; i++) {
      expect(NOTE_VERSIONI[i - 1].data >= NOTE_VERSIONI[i].data, NOTE_VERSIONI[i].versione).toBe(true);
    }
  });

  it('nel testo non c\'è il trattino lungo negli incisi (regole di scrittura in CLAUDE.md)', () => {
    for (const n of NOTE_VERSIONI) {
      for (const riga of [n.titolo, ...(n.novita ?? []), ...(n.correzioni ?? [])]) {
        expect(riga, n.versione).not.toMatch(/—/);
      }
    }
  });

  it('il raggruppamento per famiglia tiene tutte le voci, nell\'ordine', () => {
    expect(perFamiglia().flatMap((g) => g.versioni)).toEqual(NOTE_VERSIONI);
  });
});
