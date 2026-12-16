import { describe, it, expect } from 'vitest';
import {
  avanzamento, motivoNonTrasformabile, ordineConNuovoPasso, passiDaTesto, passiInOrdine, posizioneNuovaAttivita, prossimaAzione,
  proponiChiusura, puoChiudere, schedaAttiva,
} from './schede';
import { attivita, scheda } from './test/fixture';

describe('scheda', () => {
  const passi = [
    attivita({ ordine: 2, titolo: 'Terzo' }),
    attivita({ ordine: 0, titolo: 'Primo', stato: 'fatta' }),
    attivita({ ordine: 1, titolo: 'Secondo' }),
    attivita({ ordine: 3, titolo: 'In un giorno', stato: 'un_giorno' }),
    attivita({ ordine: 4, titolo: 'Scartato', stato: 'scartata' }),
  ];

  it('i passi stanno nel loro ordine', () => {
    expect(passiInOrdine(passi).map((a) => a.titolo)).toEqual(['Primo', 'Secondo', 'Terzo', 'In un giorno', 'Scartato']);
  });

  it('l\'avanzamento esclude le attività in un giorno e le scartate', () => {
    expect(avanzamento(passi)).toEqual({ fatte: 1, totale: 3 });
  });

  it('la prossima azione è la prima attività aperta nell\'ordine', () => {
    expect(prossimaAzione(passi)?.titolo).toBe('Secondo');
    expect(prossimaAzione([attivita({ stato: 'fatta' })])).toBeNull();
  });

  it('propone la chiusura solo quando tutte le attività che contano sono fatte', () => {
    const s = scheda();
    expect(proponiChiusura(s, passi)).toBe(false);
    expect(proponiChiusura(s, [attivita({ stato: 'fatta' }), attivita({ stato: 'un_giorno' })])).toBe(true);
    expect(proponiChiusura(s, [attivita({ stato: 'un_giorno' })])).toBe(false); // niente di fatto
    expect(proponiChiusura(scheda({ stato: 'chiusa' }), [attivita({ stato: 'fatta' })])).toBe(false);
  });

  it('si chiude solo senza attività aperte', () => {
    expect(puoChiudere(passi)).toBe(false);
    expect(puoChiudere([attivita({ stato: 'fatta' }), attivita({ stato: 'scartata' })])).toBe(true);
    expect(puoChiudere([])).toBe(true);
  });

  it('in corso e attive lavorano, in un giorno e chiuse no', () => {
    expect(schedaAttiva({ stato: 'attiva' })).toBe(true);
    expect(schedaAttiva({ stato: 'in_corso' })).toBe(true);
    expect(schedaAttiva({ stato: 'un_giorno' })).toBe(false);
    expect(schedaAttiva({ stato: 'chiusa' })).toBe(false);
  });
});

describe('un passo nuovo', () => {
  const fatto = attivita({ id: 'f', ordine: 0, stato: 'fatta' });
  const prossimo = attivita({ id: 'p', ordine: 1 });
  const dopo = attivita({ id: 'd', ordine: 2 });

  it('«+ Aggiungi un passo» lo mette in coda', () => {
    expect(ordineConNuovoPasso([dopo, fatto, prossimo], 'n', 'in-coda')).toEqual(['f', 'p', 'd', 'n']);
  });

  it('aggiunto per oggi a una sequenziale, diventa la prossima azione', () => {
    expect(ordineConNuovoPasso([dopo, fatto, prossimo], 'n', 'prossima')).toEqual(['f', 'n', 'p', 'd']);
  });

  it('se sono tutti fatti, va in fondo', () => {
    expect(ordineConNuovoPasso([fatto], 'n', 'prossima')).toEqual(['f', 'n']);
  });
});

describe('posizione di un\'attività nuova in una scheda', () => {
  it('per oggi entra come prossima azione, per un altro giorno o senza data va in coda', () => {
    expect(posizioneNuovaAttivita('2026-11-20', '2026-11-20')).toBe('prossima');
    expect(posizioneNuovaAttivita('2026-11-23', '2026-11-20')).toBe('in-coda');
    expect(posizioneNuovaAttivita(null, '2026-11-20')).toBe('in-coda');
  });
});

describe('trasformare un task in attività (nel codice: un\'attività in scheda)', () => {
  it('si può con un task aperto fuori dalle attività', () => {
    expect(motivoNonTrasformabile(attivita())).toBeNull();
  });

  it('non si può con un task fatto, in un giorno, ricorrente o già dentro un\'attività (gerarchia, 1° dicembre 2026)', () => {
    expect(motivoNonTrasformabile(attivita({ stato: 'fatta' }))).toMatch(/solo i task aperti/);
    expect(motivoNonTrasformabile(attivita({ stato: 'un_giorno' }))).toMatch(/solo i task aperti/);
    expect(motivoNonTrasformabile(attivita({ ricorrenzaId: 'r1' }))).toMatch(/ricorrente/);
    expect(motivoNonTrasformabile(attivita({ schedaId: 's1' }))).toMatch(/dentro un'attività non si trasforma/);
  });

  it('i passi si scrivono uno per riga: spazi ai lati e righe vuote non contano', () => {
    expect(passiDaTesto('  Scegliere la data \n\n Invitare  \n   \n')).toEqual(['Scegliere la data', 'Invitare']);
    expect(passiDaTesto('')).toEqual([]);
  });
});
