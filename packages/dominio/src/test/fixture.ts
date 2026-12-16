// Attività e schede d'esempio per i test, con valori predefiniti sensati.

import type { Attivita } from '../attivita';
import type { Scheda } from '../schede';
import type { Progetto } from '../progetti';
import type { Riunione } from '../riunioni';

let progressivo = 0;

export function attivita(dati: Partial<Attivita> = {}): Attivita {
  progressivo += 1;
  return {
    id: `a${progressivo}`,
    contesto: 'lavoro',
    schedaId: null,
    areaId: null,
    progettoId: null,
    riunioneId: null,
    titolo: `Attività ${progressivo}`,
    note: null,
    ordine: 0,
    stato: 'aperta',
    pianificataIl: null,
    scadenza: null,
    rinvii: 0,
    primaDiTutto: null,
    primaDiTuttoIl: null,
    origine: 'manuale',
    personaId: null,
    tipoAttesa: 'delega',
    delegataIl: null,
    canale: null,
    sollecitoIl: null,
    rispostaArrivataAt: null,
    riguardaIl: null,
    ricorrenzaId: null,
    tipoPosta: null,
    postaRicevutaAt: null,
    rispostaDa: null,
    rispostaOggetto: null,
    rispostaTesto: null,
    fattaAt: null,
    creataAt: `2026-11-01T09:00:${String(progressivo % 60).padStart(2, '0')}Z`,
    ora: null,
    durataMin: null,
    ...dati,
  };
}

export function scheda(dati: Partial<Scheda> = {}): Scheda {
  progressivo += 1;
  return {
    id: `s${progressivo}`,
    contesto: 'lavoro',
    areaId: null,
    progettoId: null,
    titolo: `Scheda ${progressivo}`,
    colore: '#2f68c4',
    stato: 'attiva',
    modalita: 'sequenziale',
    scadenza: null,
    riguardaIl: null,
    ripresaTesto: null,
    ripresaAutore: null,
    ripresaAt: null,
    toccataAt: '2026-11-01T09:00:00Z',
    chiusaAt: null,
    creataAt: '2026-11-01T09:00:00Z',
    ...dati,
  };
}

export function progetto(dati: Partial<Progetto> & { areaId: string }): Progetto {
  progressivo += 1;
  return { id: `p${progressivo}`, contesto: 'lavoro', nome: `Progetto ${progressivo}`, ordine: 0, stato: 'attivo', chiusoAt: null, ...dati };
}

export function riunione(dati: Partial<Riunione> = {}): Riunione {
  progressivo += 1;
  return {
    id: `r${progressivo}`, contesto: 'lavoro', chiave: `dixit/${progressivo}`, titolo: `Riunione ${progressivo}`, data: '2026-11-25', ora: null,
    durataMin: null, areaId: null, cartellaId: null, progettoId: null, schedaId: null, serieId: null, fonte: 'dixit', haMinuta: false, minutaInviataIl: null,
    riferimento: null, apertaAt: null, partecipanti: [], creataAt: '2026-11-25T12:00:00Z', ...dati,
  };
}
