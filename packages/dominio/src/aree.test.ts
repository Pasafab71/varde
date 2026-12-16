// Le Aree: la vista Aree, l'elenco delle Aree nella barra laterale e la pagina di un'Area.
// Venerdì 20 novembre 2026.

import { describe, it, expect } from 'vitest';
import { IMPOSTAZIONI_PREDEFINITE } from './impostazioni';
import { vistaArea, vistaAree, vistaBarra, type DatiContesto } from './risposte';
import type { Area } from './schede';
import { attivita, scheda } from './test/fixture';

const OGGI = '2026-11-20';
const g = { oggi: OGGI, imp: IMPOSTAZIONI_PREDEFINITE, fuso: 'Europe/Rome' };
const area = (id: string, nome: string, ordine: number, archiviata = false): Area => ({ id, contesto: 'lavoro', nome, ordine, archiviata, colore: '#2f68c4' });

function dati(): DatiContesto {
  const aree = [area('ar-prod', 'Prodotto', 1), area('ar-cli', 'Clienti', 0), area('ar-vuota', 'Formazione', 2), area('ar-vecchia', 'Archivio', 3, true)];
  const schede = [
    scheda({ id: 'nimbo', titolo: 'Offerta Nimbo', areaId: 'ar-cli', stato: 'attiva', scadenza: '2026-11-27' }),
    scheda({ id: 'alfa', titolo: 'Rinnovo Alfa', areaId: 'ar-cli', stato: 'in_corso' }),
    scheda({ id: 'idea', titolo: 'Portale fornitori', areaId: 'ar-cli', stato: 'un_giorno' }),
    scheda({ id: 'chiusa', titolo: 'Offerta SAE', areaId: 'ar-cli', stato: 'chiusa', chiusaAt: '2026-11-10T10:00:00Z' }),
    scheda({ id: 'app', titolo: 'App mobile', areaId: 'ar-prod' }),
    scheda({ id: 'sola', titolo: 'Riordinare il NAS', areaId: null }),
    scheda({ id: 'orfana', titolo: 'Vecchio progetto', areaId: 'ar-vecchia' }),
  ];
  const att = [
    attivita({ schedaId: 'nimbo', titolo: 'Preparare la bozza', ordine: 0, stato: 'fatta' }),
    attivita({ schedaId: 'nimbo', titolo: 'Inviare a Nimbo', ordine: 1 }),
    attivita({ schedaId: 'nimbo', titolo: 'Sentire il commerciale', ordine: 2 }),
    // Sciolte: due in Clienti (una scaduta), una in Prodotto, una senza Area, una fatta in Clienti.
    attivita({ titolo: 'Chiamare SAE', areaId: 'ar-cli', pianificataIl: '2026-11-24' }),
    attivita({ titolo: 'Fattura Alfa', areaId: 'ar-cli', scadenza: '2026-11-18' }),
    attivita({ titolo: 'Provare la build', areaId: 'ar-prod' }),
    attivita({ titolo: 'Comprare il toner', areaId: null }),
    attivita({ titolo: 'Mandare il listino', areaId: 'ar-cli', stato: 'fatta' }),
  ];
  return { contesto: 'lavoro', aree, schede, attivita: att, persone: [], ricorrenze: [], voci: [], progetti: [], riunioni: [], serie: [] };
}

describe('vista Aree', () => {
  it('elenca tutte le Aree nel loro ordine, anche quelle senza schede, e in fondo «Senza area»', () => {
    const v = vistaAree(dati(), g);
    expect(v.gruppi.map((x) => x.area?.nome ?? 'Senza area')).toEqual(['Clienti', 'Prodotto', 'Formazione', 'Senza area']);
    expect(v.gruppi[2].schede).toEqual([]);
  });

  it('in un\'Area prima le schede in corso, poi le attive, poi quelle in un giorno; le chiuse no', () => {
    const clienti = vistaAree(dati(), g).gruppi[0];
    expect(clienti.schede.map((s) => [s.titolo, s.stato])).toEqual([
      ['Rinnovo Alfa', 'in_corso'],
      ['Offerta Nimbo', 'attiva'],
      ['Portale fornitori', 'un_giorno'],
    ]);
  });

  it('ogni scheda ha avanzamento, scadenza e prossima azione', () => {
    const nimbo = vistaAree(dati(), g).gruppi[0].schede[1];
    expect(nimbo).toMatchObject({ id: 'nimbo', fatte: 1, totale: 3, scadenza: '2026-11-27', prossima: 'Inviare a Nimbo' });
    expect(vistaAree(dati(), g).gruppi[0].schede[0].prossima).toBeNull();
  });

  it('le schede di un\'Area archiviata stanno con quelle senza Area', () => {
    const senza = vistaAree(dati(), g).gruppi.at(-1)!;
    expect(senza.area).toBeNull();
    expect(senza.schede.map((s) => s.titolo)).toEqual(['Riordinare il NAS', 'Vecchio progetto']);
  });

  it('senza schede senza Area, il gruppo «Senza area» non c\'è', () => {
    const d = dati();
    d.schede = d.schede.filter((s) => s.areaId && s.areaId !== 'ar-vecchia');
    expect(vistaAree(d, g).gruppi.map((x) => x.area?.nome)).toEqual(['Clienti', 'Prodotto', 'Formazione']);
  });
});

describe('elenco delle Aree nella barra laterale', () => {
  it('tutte le Aree nel loro ordine, anche quelle vuote, e in fondo «Senza area»', () => {
    const b = vistaBarra(dati(), g);
    expect(b.gruppi.map((x) => x.area?.nome ?? 'Senza area')).toEqual(['Clienti', 'Prodotto', 'Formazione', 'Senza area']);
    expect(b.gruppi[2].schede).toEqual([]);
  });

  it('in un\'Area le schede in corso in cima, segnate, poi le attive; quelle in un giorno e le chiuse no', () => {
    const clienti = vistaBarra(dati(), g).gruppi[0];
    expect(clienti.schede.map((s) => [s.titolo, s.inCorso])).toEqual([['Rinnovo Alfa', true], ['Offerta Nimbo', false]]);
    expect(clienti.schede[1]).toMatchObject({ fatte: 1, totale: 3 });
  });

  it('le Aree della barra sono in ordine anche per la scelta dell\'Area', () => {
    expect(vistaBarra(dati(), g).aree.map((a) => a.nome)).toEqual(['Clienti', 'Prodotto', 'Formazione']);
  });
});

describe('pagina di un\'Area', () => {
  it('le schede dell\'Area come nella vista Aree, e le chiuse a parte', () => {
    const v = vistaArea(dati(), g, 'ar-cli')!;
    expect(v.area).toEqual({ id: 'ar-cli', nome: 'Clienti', contesto: 'lavoro', colore: '#2f68c4' });
    expect(v.schede.map((s) => s.titolo)).toEqual(['Rinnovo Alfa', 'Offerta Nimbo', 'Portale fornitori']);
    expect(v.chiuse).toEqual([{ id: 'chiusa', titolo: 'Offerta SAE', colore: expect.any(String), chiusaAt: '2026-11-10T10:00:00Z' }]);
  });

  it('le attività aperte dell\'Area fuori dalle schede, nei gruppi di urgenza; i gruppi vuoti no', () => {
    const v = vistaArea(dati(), g, 'ar-cli')!;
    expect(v.sciolte.map((x) => [x.titolo, x.attivita.map((a) => a.titolo)])).toEqual([
      ['Scaduti', ['Fattura Alfa']],
      ['Pianificati', ['Chiamare SAE']],
    ]);
    expect(v.sciolte[0].attivita[0].area).toEqual({ id: 'ar-cli', nome: 'Clienti' });
  });

  it('un\'Area vuota ha la pagina, un\'Area archiviata o di un altro contesto no', () => {
    expect(vistaArea(dati(), g, 'ar-vuota')).toMatchObject({ schede: [], sciolte: [], chiuse: [] });
    expect(vistaArea(dati(), g, 'ar-vecchia')).toBeNull();
    expect(vistaArea(dati(), g, 'non-esiste')).toBeNull();
  });
});
