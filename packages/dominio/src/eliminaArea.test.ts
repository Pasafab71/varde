// L'eliminazione di un'Area vuota (1° dicembre 2026).

import { describe, it, expect } from 'vitest';
import { cosaRestaSenzaArea, cosaTieneArea, motivoAreaNonEliminabile, type ContenutoArea } from './eliminaArea';

const vuota: ContenutoArea = { cartelle: 0, progetti: 0, attivita: 0, task: 0, ricorrenti: 0, riunioni: 0, serie: 0, attivitaChiuse: 0, taskChiusi: 0 };

describe('eliminazione di un\'Area', () => {
  it('un\'Area vuota si elimina, anche con la storia, che resta senza Area', () => {
    expect(motivoAreaNonEliminabile('Alfa Progetto Gaia', vuota)).toBeNull();
    expect(cosaRestaSenzaArea(vuota)).toBeNull();
    const conStoria = { ...vuota, attivitaChiuse: 3, taskChiusi: 1 };
    expect(motivoAreaNonEliminabile('Alfa Progetto Gaia', conStoria)).toBeNull();
    expect(cosaRestaSenzaArea(conStoria)).toBe('3 attività chiuse e 1 task fatto o scartato');
  });

  it('un\'Area con qualcosa di vivo non si elimina, e il messaggio dice che cosa contiene', () => {
    const piena = { ...vuota, progetti: 2, attivita: 1, riunioni: 5, serie: 1 };
    expect(cosaTieneArea(piena)).toEqual(['2 progetti', '1 attività', '5 riunioni', '1 serie di riunioni']);
    expect(motivoAreaNonEliminabile('Alfa', piena)).toBe('L\'Area «Alfa» non è vuota: contiene 2 progetti, 1 attività, 5 riunioni e 1 serie di riunioni. Sposta o elimina quello che contiene, poi elimina l\'Area.');
    expect(cosaTieneArea({ ...vuota, cartelle: 1, task: 3, ricorrenti: 1 })).toEqual(['1 cartella', '3 task aperti', '1 ricorrente']);
  });
});
