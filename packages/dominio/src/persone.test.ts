import { describe, it, expect } from 'vitest';
import type { Persona } from './deleghe';
import { conEsterni, eEsterna, eFabrizio, nomeBreveProposto, nomiBrevi, parlanteDaRiconoscere, rigaPartecipanti } from './persone';
import { statoMinuta } from './riunioni';

const IO = ['fabrizio.pasini@nord.example'];
const p = (id: string, nome: string, dati: Partial<Persona> = {}): Persona => ({ id, nome, email: [], ...dati });

describe('chi è chi fra i partecipanti', () => {
  it('Fabrizio si riconosce dai suoi indirizzi e dal nome, anche scritto come Dixit', () => {
    expect(eFabrizio(p('1', 'Pasini Fabrizio'), IO)).toBe(true);
    expect(eFabrizio(p('2', 'Fabrizio Pasini'), IO)).toBe(true);
    expect(eFabrizio(p('3', 'Fabrizio'), IO)).toBe(true);
    expect(eFabrizio(p('4', 'F. P.', { email: ['Fabrizio.Pasini@nord.example'] }), IO)).toBe(true);
    expect(eFabrizio(p('5', 'Fabrizio Rossi'), IO)).toBe(false);
    expect(eFabrizio(p('6', 'Lorenzo Carli'), IO)).toBe(false);
    expect(eFabrizio(p('7', 'Fabrizio'), [])).toBe(false);
  });

  it('i parlanti che Dixit non ha riconosciuto', () => {
    expect(parlanteDaRiconoscere('Parlante A')).toBe(true);
    expect(parlanteDaRiconoscere('speaker 2')).toBe(true);
    expect(parlanteDaRiconoscere('Parlante')).toBe(false);
    expect(parlanteDaRiconoscere('Luca Palmieri')).toBe(false);
  });

  it('esterna: come segnata a mano, altrimenti dagli indirizzi; senza indirizzi interna', () => {
    expect(eEsterna(p('1', 'Bisi', { email: ['bisi@alfa.example'] }), IO)).toBe(true);
    expect(eEsterna(p('2', 'Lorenzo', { email: ['lorenzo.carli@nord.example'] }), IO)).toBe(false);
    expect(eEsterna(p('3', 'Luigi'), IO)).toBe(false);
    expect(eEsterna(p('4', 'Luigi', { esterno: true }), IO)).toBe(true);
    expect(eEsterna(p('5', 'Bisi', { email: ['bisi@alfa.example'], esterno: false }), IO)).toBe(false);
  });
});

describe('nome breve', () => {
  it('il nome di battesimo per gli interni, il cognome per gli esterni', () => {
    expect(nomeBreveProposto('Gianni Fabbri', false)).toBe('Gianni');
    expect(nomeBreveProposto('Mario Bisi', true)).toBe('Bisi');
    expect(nomeBreveProposto('Legal', false)).toBe('Legal');
  });

  it('due persone con lo stesso nome breve prendono l\'iniziale del cognome; quello scritto a mano resta com\'è', () => {
    const brevi = nomiBrevi([
      p('gf', 'Gianni Fabbri'), p('gr', 'Gianni Rossi'), p('lor', 'Lorenzo Carli'),
      p('b', 'Mario Bisi', { email: ['m.bisi@alfa.example'] }), p('x', 'Gianni Verdi', { nomeBreve: 'Nanni' }),
    ], IO);
    expect([...brevi.values()]).toEqual(['Gianni F.', 'Gianni R.', 'Lorenzo', 'Bisi', 'Nanni']);
  });
});

describe('la riga dei partecipanti', () => {
  const persone = [
    p('fab', 'Pasini Fabrizio'), p('lor', 'Lorenzo Carli'), p('gl', 'Gianni Fabbri'), p('lu', 'Luigi Neri'),
    p('b', 'Mario Bisi', { email: ['m.bisi@alfa.example'] }), p('v', 'Valentina Candela', { email: ['v.candela@alfa.example'] }),
    p('c', 'Carlo Bianchi'), p('pa', 'Parlante A'), p('pb', 'Parlante B'),
  ];
  const mappa = new Map(persone.map((x) => [x.id, x]));
  const brevi = nomiBrevi(persone, IO);
  const riga = (ids: string[]) => rigaPartecipanti(ids, mappa, brevi, IO);

  it('uno, due, tre, poi le prime due e «altri N», nell\'ordine della riunione; Fabrizio mai', () => {
    expect(riga(['fab', 'lor'])).toBe('con Lorenzo');
    expect(riga(['lor', 'fab', 'gl'])).toBe('con Lorenzo e Gianni');
    expect(riga(['lor', 'gl', 'lu'])).toBe('con Lorenzo, Gianni e Luigi');
    expect(riga(['lor', 'b', 'gl', 'lu', 'v', 'c'])).toBe('con Lorenzo, Bisi e altri 4');
  });

  it('solo Fabrizio: niente riga; parlanti non riconosciuti: «partecipanti da riconoscere»', () => {
    expect(riga(['fab'])).toBeNull();
    expect(riga([])).toBeNull();
    expect(riga(['fab', 'pa', 'pb'])).toBe('partecipanti da riconoscere');
    expect(riga(['lor', 'pa'])).toBe('con Lorenzo e partecipanti da riconoscere');
    expect(riga(['lor', 'gl', 'pa'])).toBe('con Lorenzo, Gianni e partecipanti da riconoscere');
    expect(riga(['lor', 'gl', 'lu', 'pa'])).toBe('con Lorenzo, Gianni e altri 2');
  });

  it('la minuta è da inviare solo con almeno un esterno', () => {
    expect(conEsterni(['fab', 'lor', 'gl'], mappa, IO)).toBe(false);
    expect(conEsterni(['lor', 'b'], mappa, IO)).toBe(true);
    expect(statoMinuta({ haMinuta: true, minutaInviataIl: null }, false)).toBe('interna');
    expect(statoMinuta({ haMinuta: true, minutaInviataIl: null }, true)).toBe('da_inviare');
    expect(statoMinuta({ haMinuta: true, minutaInviataIl: '2026-11-30' }, false)).toBe('inviata');
    expect(statoMinuta({ haMinuta: false, minutaInviataIl: null }, true)).toBe('assente');
  });
});
