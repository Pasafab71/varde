// I progetti: regole, barra laterale, vista Aree, pagina dell'Area e pagina del progetto.
// Venerdì 27 novembre 2026, come nella specifica.

import { describe, it, expect } from 'vitest';
import { IMPOSTAZIONI_PREDEFINITE } from './impostazioni';
import {
  apertoDiPartenza, contenutoAperto, elencoConE, motivoNonChiudibile, progettoCompatibile, progettoDopoCambioArea,
} from './progetti';
import { vistaArea, vistaAree, vistaBarra, vistaNuovaAttivita, vistaProgetto, vistaTutte, type DatiContesto } from './risposte';
import type { Ricorrenza } from './ricorrenze';
import type { Area } from './schede';
import { attivita, progetto, riunione, scheda } from './test/fixture';

const OGGI = '2026-11-27';
const g = { oggi: OGGI, imp: IMPOSTAZIONI_PREDEFINITE, fuso: 'Europe/Rome' };
const area = (id: string, nome: string, ordine: number): Area => ({ id, contesto: 'lavoro', nome, ordine, archiviata: false, colore: '#2f68c4' });

function ricorrente(r: Partial<Ricorrenza>): Ricorrenza {
  return {
    id: 'ric', contesto: 'lavoro', areaId: 'alfa', progettoId: null, titolo: 'Preparare il SAL di progetto', regola: 'fissa',
    giorniSettimana: [2], giornoMese: null, intervalloGiorni: null, prossimaIl: '2026-12-01', ultimaFattaIl: null, attiva: true, ...r,
  };
}

/** Alfa con il Progetto Gaia (tre schede, un'attività, una ricorrente), Manutenzione vuoto e una scheda fuori. nimbo senza progetti. */
function dati(): DatiContesto {
  const aree = [area('alfa', 'Alfa', 0), area('nimbo', 'nimbo', 1)];
  const gaia = progetto({ id: 'gaia', areaId: 'alfa', nome: 'Progetto Gaia', ordine: 0 });
  const manut = progetto({ id: 'manut', areaId: 'alfa', nome: 'Manutenzione', ordine: 1 });
  const vecchio = progetto({ id: 'vecchio', areaId: 'alfa', nome: 'Migrazione server', ordine: 2, stato: 'chiuso', chiusoAt: '2026-11-06T10:00:00Z' });
  const schede = [
    scheda({ id: 'onb', titolo: 'Onboarding Cleaning', areaId: 'alfa', progettoId: 'gaia', stato: 'in_corso' }),
    scheda({ id: 'disp', titolo: 'Dispatching automatico', areaId: 'alfa', progettoId: 'gaia', stato: 'in_corso' }),
    scheda({ id: 'forec', titolo: 'Forecasting volumi', areaId: 'alfa', progettoId: 'gaia', stato: 'attiva' }),
    scheda({ id: 'chiusa-gaia', titolo: 'Rilascio di ottobre', areaId: 'alfa', progettoId: 'gaia', stato: 'chiusa', chiusaAt: '2026-11-02T10:00:00Z' }),
    scheda({ id: 'cr', titolo: 'Valutazione CR Facility Cleaning', areaId: 'alfa', stato: 'attiva' }),
    scheda({ id: 'chiusa-vecchio', titolo: 'Migrazione al nuovo server di Alfa', areaId: 'alfa', progettoId: 'vecchio', stato: 'chiusa', chiusaAt: '2026-11-06T09:00:00Z' }),
    scheda({ id: 'dc', titolo: 'Migrazione DC', areaId: 'nimbo', stato: 'attiva' }),
  ];
  const att = [
    attivita({ schedaId: 'onb', titolo: 'Raccolta dati', ordine: 0, stato: 'fatta' }),
    attivita({ schedaId: 'onb', titolo: 'Analisi dei turni di pulizia con Alfa', ordine: 1 }),
    attivita({ schedaId: 'disp', titolo: 'Validare le regole di assegnazione', ordine: 0 }),
    attivita({ schedaId: 'forec', titolo: 'Raccogliere i dati storici 2025', ordine: 0 }),
    attivita({ id: 'cal', titolo: 'Rispondere ad Alfa sul calendario dei rilasci', areaId: 'alfa', progettoId: 'gaia', pianificataIl: OGGI, scadenza: '2026-11-28' }),
    attivita({ titolo: 'Chiamare il referente Alfa', areaId: 'alfa', pianificataIl: OGGI }),
    attivita({ titolo: 'Chiamare nimbo', areaId: 'nimbo', pianificataIl: OGGI }),
  ];
  return {
    contesto: 'lavoro', aree, schede, attivita: att, persone: [], ricorrenze: [ricorrente({ progettoId: 'gaia' })], voci: [],
    progetti: [gaia, manut, vecchio], riunioni: [], serie: [],
  };
}

describe('regole dei progetti', () => {
  it('un progetto contiene solo cose della sua Area', () => {
    expect(progettoCompatibile({ areaId: 'alfa' }, 'alfa')).toBe(true);
    expect(progettoCompatibile({ areaId: 'alfa' }, 'nimbo')).toBe(false);
    expect(progettoCompatibile({ areaId: 'alfa' }, null)).toBe(false);
  });

  it('cambiando l\'Area il progetto resta solo se è della nuova Area (criterio 3)', () => {
    const progetti = [{ id: 'gaia', areaId: 'alfa' }];
    expect(progettoDopoCambioArea('gaia', progetti, 'alfa')).toBe('gaia');
    expect(progettoDopoCambioArea('gaia', progetti, 'nimbo')).toBeNull();
    expect(progettoDopoCambioArea('gaia', progetti, null)).toBeNull();
    expect(progettoDopoCambioArea(null, progetti, 'alfa')).toBeNull();
  });

  it('un progetto con dentro qualcosa di aperto non si chiude, e il motivo lo dice con i numeri (criterio 2)', () => {
    const d = dati();
    const gaia = d.progetti[0];
    expect(contenutoAperto('gaia', d.schede, d.attivita, d.ricorrenze)).toEqual({ schede: 3, attivita: 1, ricorrenti: 1 });
    expect(motivoNonChiudibile(gaia, d.schede, d.attivita, d.ricorrenze))
      .toBe('Il progetto non si può chiudere: dentro ci sono ancora 3 attività aperte, 1 task e 1 ricorrente attiva. Chiudi o sposta tutto, poi chiudi il progetto.');
    // Una scheda sola, attiva.
    const una = [scheda({ progettoId: 'gaia', stato: 'attiva' })];
    expect(motivoNonChiudibile(gaia, una, [], [])).toBe('Il progetto non si può chiudere: dentro ci sono ancora 1 attività aperta. Chiudi o sposta tutto, poi chiudi il progetto.');
    // Chiusa la scheda (o spostata), il progetto si chiude.
    expect(motivoNonChiudibile(gaia, [scheda({ progettoId: 'gaia', stato: 'chiusa' })], [], [])).toBeNull();
    // Una scheda in un giorno è ancora aperta; un'attività in un giorno anche; una ricorrente non attiva no.
    expect(contenutoAperto('gaia', [scheda({ progettoId: 'gaia', stato: 'un_giorno' })], [attivita({ progettoId: 'gaia', stato: 'un_giorno' })], [ricorrente({ progettoId: 'gaia', attiva: false })]))
      .toEqual({ schede: 1, attivita: 1, ricorrenti: 0 });
    // Le attività dentro le schede contano con la scheda, non da sole.
    expect(contenutoAperto('gaia', [], [attivita({ progettoId: 'gaia', schedaId: 'x' })], []).attivita).toBe(0);
  });

  it('«a, b e c»', () => {
    expect(elencoConE(['a'])).toBe('a');
    expect(elencoConE(['a', 'b'])).toBe('a e b');
    expect(elencoConE(['a', 'b', 'c'])).toBe('a, b e c');
  });

  it('un gruppo parte aperto se ha una scheda in corso', () => {
    expect(apertoDiPartenza([{ inCorso: false }, { inCorso: true }])).toBe(true);
    expect(apertoDiPartenza([{ inCorso: false }])).toBe(false);
    expect(apertoDiPartenza([])).toBe(false);
  });
});

describe('barra laterale: Area › Progetto › schede (criterio 1)', () => {
  it('prima i progetti attivi nel loro ordine, poi le schede fuori dai progetti', () => {
    const b = vistaBarra(dati(), g);
    const alfa = b.gruppi[0];
    expect(alfa.area?.nome).toBe('Alfa');
    expect(alfa.progetti.map((p) => p.nome)).toEqual(['Progetto Gaia', 'Manutenzione']);
    expect(alfa.progetti[0].schede.map((s) => s.titolo)).toEqual(['Onboarding Cleaning', 'Dispatching automatico', 'Forecasting volumi']);
    expect(alfa.progetti[0].schede.map((s) => s.inCorso)).toEqual([true, true, false]);
    // Il progetto parte aperto perché ha una scheda in corso; Manutenzione, senza schede, chiuso.
    expect(alfa.progetti[0].aperto).toBe(true);
    expect(alfa.progetti[1]).toMatchObject({ schede: [], aperto: false });
    expect(alfa.schede.map((s) => s.titolo)).toEqual(['Valutazione CR Facility Cleaning']);
    // Il numero accanto all'Area conta anche le schede dei progetti, e dal 1° dicembre 2026 i task aperti
    // fuori dalle schede (due, in questi dati); l'Area parte aperta.
    expect(alfa.totale).toBe(6);
    expect(alfa.aperto).toBe(true);
    // nimbo non ha progetti, e parte chiusa.
    expect(b.gruppi[1]).toMatchObject({ area: { nome: 'nimbo' }, progetti: [], totale: 2, aperto: false });
  });

  it('una scheda di un progetto chiuso sta con quelle fuori dai progetti, così non sparisce', () => {
    const d = dati();
    d.schede.push(scheda({ titolo: 'Riaperta', areaId: 'alfa', progettoId: 'vecchio', stato: 'attiva' }));
    const alfa = vistaBarra(d, g).gruppi[0];
    expect(alfa.progetti.map((p) => p.nome)).toEqual(['Progetto Gaia', 'Manutenzione']);
    expect(alfa.schede.map((s) => s.titolo)).toEqual(['Valutazione CR Facility Cleaning', 'Riaperta']);
  });
});

describe('vista Aree e pagina dell\'Area', () => {
  it('Aree: per ogni Area prima i progetti con le schede aperte, poi le schede fuori dai progetti', () => {
    const v = vistaAree(dati(), g);
    expect(v.gruppi[0].progetti).toEqual([
      { id: 'gaia', nome: 'Progetto Gaia', schedeAperte: 3 },
      { id: 'manut', nome: 'Manutenzione', schedeAperte: 0 },
    ]);
    expect(v.gruppi[0].schede.map((s) => s.titolo)).toEqual(['Valutazione CR Facility Cleaning']);
  });

  it('pagina dell\'Area: progetti, schede e attività fuori dai progetti, chiuse, progetti chiusi', () => {
    const d = dati();
    d.riunioni = [
      riunione({ titolo: 'SAL Progetto Gaia', areaId: 'alfa', progettoId: 'gaia', data: '2026-11-25' }),
      riunione({ titolo: 'Onboarding con Alfa', schedaId: 'onb', data: '2026-11-24' }),
      riunione({ titolo: 'SAL nimbo', areaId: 'nimbo', data: '2026-11-23' }),
    ];
    const v = vistaArea(d, g, 'alfa')!;
    expect(v.progetti[0]).toMatchObject({
      id: 'gaia', nome: 'Progetto Gaia', inCorso: 2, aperte: 3, scadenza: null, riunioni: 1,
      // La prima scheda in corso, nell'ordine delle schede (in corso, poi per titolo).
      prossima: { titolo: 'Validare le regole di assegnazione', scheda: { id: 'disp', titolo: 'Dispatching automatico', colore: '#2f68c4' } },
    });
    expect(v.progetti[1]).toMatchObject({ nome: 'Manutenzione', inCorso: 0, aperte: 0, prossima: null });
    expect(v.schede.map((s) => s.titolo)).toEqual(['Valutazione CR Facility Cleaning']);
    expect(v.sciolte.flatMap((x) => x.attivita.map((a) => a.titolo))).toEqual(['Chiamare il referente Alfa']);
    // Le chiuse dei progetti stanno nelle pagine dei progetti.
    expect(v.chiuse).toEqual([]);
    expect(v.progettiChiusi).toEqual([{ id: 'vecchio', nome: 'Migrazione server', chiusoAt: '2026-11-06T10:00:00Z' }]);
    // Anche le riunioni dei suoi progetti e delle sue schede, dalla più recente.
    expect(v.riunioni.riunioni.map((r) => r.titolo)).toEqual(['SAL Progetto Gaia', 'Onboarding con Alfa']);
    expect(v.riunioni.totale).toBe(2);
  });
});

describe('pagina del progetto', () => {
  it('schede, attività fuori dalle schede, ricorrenti, riunioni, chiuse e quello che resta aperto', () => {
    const d = dati();
    d.riunioni = [riunione({ titolo: 'SAL Progetto Gaia', areaId: 'alfa', progettoId: 'gaia' })];
    const v = vistaProgetto(d, g, 'gaia')!;
    expect(v.progetto).toMatchObject({ nome: 'Progetto Gaia', stato: 'attivo', area: { id: 'alfa', nome: 'Alfa' } });
    expect(v.schede.map((s) => [s.titolo, s.stato, s.prossima])).toEqual([
      ['Dispatching automatico', 'in_corso', 'Validare le regole di assegnazione'],
      ['Onboarding Cleaning', 'in_corso', 'Analisi dei turni di pulizia con Alfa'],
      ['Forecasting volumi', 'attiva', 'Raccogliere i dati storici 2025'],
    ]);
    expect(v.sciolte.flatMap((x) => x.attivita.map((a) => a.id))).toEqual(['cal']);
    expect(v.ricorrenti).toEqual([{ id: 'ric', titolo: 'Preparare il SAL di progetto', regola: 'ogni martedì', prossimaIl: '2026-12-01' }]);
    expect(v.riunioni.riunioni.map((r) => r.titolo)).toEqual(['SAL Progetto Gaia']);
    expect(v.chiuse.map((s) => s.titolo)).toEqual(['Rilascio di ottobre']);
    expect(v.aperto).toEqual({ schede: 3, attivita: 1, ricorrenti: 1 });
    expect(vistaProgetto(d, g, 'nessuno')).toBeNull();
  });

  it('anche un progetto chiuso ha la sua pagina', () => {
    const v = vistaProgetto(dati(), g, 'vecchio')!;
    expect(v.progetto.stato).toBe('chiuso');
    expect(v.chiuse.map((s) => s.titolo)).toEqual(['Migrazione al nuovo server di Alfa']);
  });
});

describe('effetti sul resto', () => {
  it('Tutte le attività si filtrano per progetto: le attività delle sue schede e quelle fuori dalle schede', () => {
    const v = vistaTutte(dati(), g, { progetto: 'gaia' });
    expect(v.gruppi.flatMap((x) => x.attivita.map((a) => a.titolo)).sort()).toEqual([
      'Analisi dei turni di pulizia con Alfa', 'Raccogliere i dati storici 2025', 'Rispondere ad Alfa sul calendario dei rilasci', 'Validare le regole di assegnazione',
    ]);
    expect(v.progetti.map((p) => p.nome)).toEqual(['Progetto Gaia', 'Manutenzione']);
  });

  it('le righe portano il progetto: della scheda, o il loro', () => {
    const v = vistaTutte(dati(), g);
    const righe = v.gruppi.flatMap((x) => x.attivita);
    expect(righe.find((a) => a.titolo === 'Validare le regole di assegnazione')?.progetto).toEqual({ id: 'gaia', nome: 'Progetto Gaia' });
    expect(righe.find((a) => a.id === 'cal')?.progetto).toEqual({ id: 'gaia', nome: 'Progetto Gaia' });
    expect(righe.find((a) => a.titolo === 'Chiamare nimbo')?.progetto).toBeNull();
  });

  it('Nuova attività: le schede portano il loro progetto, per il menu raggruppato', () => {
    const v = vistaNuovaAttivita(dati(), g);
    expect(v.progetti).toEqual([
      { id: 'gaia', nome: 'Progetto Gaia', areaId: 'alfa' },
      { id: 'manut', nome: 'Manutenzione', areaId: 'alfa' },
    ]);
    expect(v.schede.find((s) => s.id === 'onb')?.progettoId).toBe('gaia');
    expect(v.schede.find((s) => s.id === 'cr')?.progettoId).toBeNull();
  });
});
