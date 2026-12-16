// Gli elenchi della barra per i menu delle finestre (3 dicembre 2026): i progetti anche dentro le
// cartelle, e tutte le attività attive, anche quelle dei progetti.
import { describe, it, expect } from 'vitest';
import { progettiDellaBarra, quanteSchedeDellaBarra, schedeDellaBarra, type GruppoBarra, type SchedaNellaBarra } from './risposte';

const scheda = (id: string, inCorso = false): SchedaNellaBarra => ({ id, titolo: id, colore: '#0ea5e9', fatte: 0, totale: 1, inCorso });
const progetto = (id: string, schede: SchedaNellaBarra[] = []) => ({ id, nome: id, schede, conteggio: schede.length, aperto: false });

const gruppi: GruppoBarra[] = [
  {
    area: { id: 'alfa', nome: 'Alfa', colore: '#0ea5e9' },
    cartelle: [{ id: 'c', nome: 'Progetto Gaia', progetti: [progetto('Fase 3', [scheda('Onboarding', true)]), progetto('Ottimizzatori')], aperto: true }],
    progetti: [progetto('Manutenzione', [scheda('Ticket')])],
    schede: [scheda('Offerta Alfa')],
    totale: 3, aperto: true,
  },
  { area: { id: 'vuota', nome: 'Vuota', colore: '#0ea5e9' }, cartelle: [], progetti: [], schede: [], totale: 0, aperto: false },
  { area: null, cartelle: [], progetti: [], schede: [scheda('Sciolta')], totale: 1, aperto: false },
];

describe('elenchi della barra per le finestre', () => {
  it('i progetti attivi, anche quelli nelle cartelle, con l\'Area e la cartella', () => {
    expect(progettiDellaBarra({ gruppi })).toEqual([
      { id: 'Fase 3', nome: 'Fase 3', areaId: 'alfa', cartella: 'Progetto Gaia' },
      { id: 'Ottimizzatori', nome: 'Ottimizzatori', areaId: 'alfa', cartella: 'Progetto Gaia' },
      { id: 'Manutenzione', nome: 'Manutenzione', areaId: 'alfa', cartella: null },
    ]);
    expect(progettiDellaBarra(null)).toEqual([]);
  });

  it('le attività per Area, anche quelle dei progetti con il nome del progetto; le Aree senza attività no', () => {
    const elenco = schedeDellaBarra({ gruppi });
    expect(elenco.map((g) => [g.area?.nome ?? null, g.schede.map((s) => `${s.progetto ?? '-'}/${s.titolo}`)])).toEqual([
      ['Alfa', ['-/Offerta Alfa', 'Fase 3/Onboarding', 'Manutenzione/Ticket']],
      [null, ['-/Sciolta']],
    ]);
  });

  it('il conto delle attività, per il colore di una nuova, conta anche quelle dei progetti e le chiuse', () => {
    expect(quanteSchedeDellaBarra({ gruppi, chiuse: [{ id: 'x', titolo: 'x', colore: '#0ea5e9', chiusaAt: null }] })).toBe(5);
  });
});
