// La gerarchia Area › Cartella › Progetto › Attività › Task (docs/specifica-gerarchia.md): il percorso,
// l'etichetta compatta, le cartelle, l'albero «Dove», la barra laterale e la pagina dell'Area.
// Martedì 1° dicembre 2026. Nel codice l'attività è una «scheda» e il task un'«attività».

import { describe, it, expect } from 'vitest';
import { IMPOSTAZIONI_PREDEFINITE } from './impostazioni';
import { etichettaCompatta, luoghi, percorsoDiPosto, percorsoTask } from './percorso';
import { cartellaDi, cartelleDi, type Cartella } from './progetti';
import {
  alberoCollocazione, alberoDove, chiaveDove, rigaRiunione, vistaArea, vistaBarra, vistaCartella, vistaProgetto, vistaRiunione, vistaRiunioni,
  vistaRiunioniPerArea, type DatiContesto,
} from './risposte';
import type { RiunioneCompleta } from './riunioni';
import type { Area } from './schede';
import { attivita, progetto, riunione, scheda } from './test/fixture';

const OGGI = '2026-12-01';
const g = { oggi: OGGI, imp: IMPOSTAZIONI_PREDEFINITE, fuso: 'Europe/Rome' };
const area = (id: string, nome: string, ordine: number, colore = '#2563eb'): Area => ({ id, contesto: 'lavoro', nome, ordine, archiviata: false, colore });
const cartella = (id: string, areaId: string, nome: string, ordine = 0): Cartella => ({ id, contesto: 'lavoro', areaId, nome, ordine });

/** Alfa con la cartella GAIA (Dispatching, Integrazione SAP), Manutenzione 2026 fuori, un'attività e due task fuori dai progetti. */
function dati(): DatiContesto {
  return {
    contesto: 'lavoro',
    aree: [area('alfa', 'Alfa', 0), area('avt', 'Gestione Area Avialink', 1, '#0c857a')],
    cartelle: [cartella('gaia', 'alfa', 'GAIA'), cartella('vuota', 'alfa', 'Archivio', 1)],
    progetti: [
      progetto({ id: 'disp', areaId: 'alfa', nome: 'Dispatching automatico', ordine: 0, cartellaId: 'gaia', scadenza: '2027-01-31' }),
      progetto({ id: 'sap', areaId: 'alfa', nome: 'Integrazione SAP', ordine: 1, cartellaId: 'gaia' }),
      progetto({ id: 'manut', areaId: 'alfa', nome: 'Manutenzione 2026', ordine: 2 }),
      // Una cartella di un'altra Area non vale: il progetto sta direttamente nella sua.
      progetto({ id: 'budget', areaId: 'avt', nome: 'Budget 2027', ordine: 0, cartellaId: 'gaia' }),
    ],
    schede: [
      scheda({ id: 'piano', titolo: 'Presentare piano progetto', areaId: 'alfa', progettoId: 'disp', stato: 'in_corso', colore: '#0ea5e9' }),
      scheda({ id: 'regole', titolo: 'Regole di assegnazione', areaId: 'alfa', progettoId: 'disp', stato: 'attiva' }),
      scheda({ id: 'offerta', titolo: 'Offerta Avialink Servizi', areaId: 'alfa', stato: 'in_corso', colore: '#f59e0b' }),
      scheda({ id: 'sciolta', titolo: 'Riordinare le note', areaId: null, stato: 'attiva' }),
    ],
    attivita: [
      attivita({ id: 'invio', schedaId: 'piano', titolo: 'Inviare il piano a Bisi', ordine: 0, pianificataIl: OGGI }),
      attivita({ id: 'cron', titolo: 'Rispondere sul cronoprogramma', areaId: 'alfa', progettoId: 'disp', pianificataIl: OGGI }),
      attivita({ id: 'badge', titolo: 'Rispondere a Ferro sul badge', areaId: 'alfa', pianificataIl: OGGI }),
      attivita({ id: 'verbale', titolo: 'Mandare il verbale del SAL', areaId: 'alfa', pianificataIl: '2026-12-03' }),
      attivita({ id: 'listino', schedaId: 'offerta', titolo: 'Chiedere il listino', ordine: 0 }),
    ],
    persone: [], ricorrenze: [], voci: [], riunioni: [], serie: [], io: [],
  };
}

describe('cartelle', () => {
  it('in ordine dentro l\'Area; la cartella di un progetto vale solo se è della sua Area', () => {
    const d = dati();
    expect(cartelleDi(d.cartelle!, 'alfa').map((c) => c.nome)).toEqual(['GAIA', 'Archivio']);
    const mappa = new Map(d.cartelle!.map((c) => [c.id, c]));
    expect(cartellaDi(d.progetti[0], mappa)?.nome).toBe('GAIA');
    expect(cartellaDi(d.progetti[3], mappa)).toBeNull();
  });
});

describe('percorso ed etichetta compatta', () => {
  it('il task porta Area, cartella, progetto e attività; l\'etichetta toglie la cartella e i pezzi già detti', () => {
    const l = luoghi(dati());
    const invio = percorsoTask({ schedaId: 'piano', areaId: null, progettoId: null }, l);
    expect(invio.map((p) => [p.livello, p.nome])).toEqual([
      ['area', 'Alfa'], ['cartella', 'GAIA'], ['progetto', 'Dispatching automatico'], ['attivita', 'Presentare piano progetto'],
    ]);
    expect(invio[0].colore).toBe('#2563eb');
    expect(invio[3].colore).toBe('#0ea5e9');
    expect(etichettaCompatta(invio).map((p) => p.nome)).toEqual(['Alfa', 'Dispatching automatico', 'Presentare piano progetto']);
    // Nella pagina del progetto si tolgono Area e progetto.
    expect(etichettaCompatta(invio, ['alfa', 'disp']).map((p) => p.nome)).toEqual(['Presentare piano progetto']);
    // Un task nel progetto, uno direttamente nell'Area, uno senza posto.
    expect(percorsoTask({ schedaId: null, areaId: 'alfa', progettoId: 'disp' }, l).map((p) => p.nome)).toEqual(['Alfa', 'GAIA', 'Dispatching automatico']);
    expect(percorsoTask({ schedaId: null, areaId: 'alfa', progettoId: null }, l).map((p) => p.nome)).toEqual(['Alfa']);
    expect(percorsoTask({ schedaId: null, areaId: null, progettoId: null }, l)).toEqual([]);
  });
});

describe('albero «Dove»', () => {
  it('per ogni Area: direttamente, le cartelle con i progetti e le loro attività, i progetti fuori, le attività fuori; in fondo «Senza area»', () => {
    const albero = alberoDove(dati());
    expect(albero.map((v) => `${'  '.repeat(v.profondita)}${v.nome}${v.posto ? '' : ' (intestazione)'}`)).toEqual([
      'Alfa (intestazione)',
      '  Direttamente in Alfa',
      '  GAIA (intestazione)',
      '    Dispatching automatico',
      '      Presentare piano progetto',
      '      Regole di assegnazione',
      '    Integrazione SAP',
      '  Archivio (intestazione)',
      '  Manutenzione 2026',
      '  Offerta Avialink Servizi',
      'Gestione Area Avialink (intestazione)',
      '  Direttamente in Gestione Area Avialink',
      '  Budget 2027',
      'Senza area (intestazione)',
      '  Da nessuna parte',
      '  Riordinare le note',
    ]);
    const piano = albero.find((v) => v.chiave === 'attivita:piano')!;
    expect(piano.posto).toEqual({ areaId: 'alfa', progettoId: 'disp', schedaId: 'piano' });
    expect(piano.percorso).toBe('Alfa › GAIA › Dispatching automatico › Presentare piano progetto');
    expect(chiaveDove({ areaId: 'alfa', progettoId: 'disp', schedaId: null })).toBe('progetto:disp');
    expect(chiaveDove({ areaId: null, progettoId: null, schedaId: null })).toBe('nessuno');
  });
});

describe('barra laterale e pagine', () => {
  it('la barra: cartelle, poi progetti, poi attività; il numero dell\'Area conta attività e task aperti fuori dalle attività', () => {
    const v = vistaBarra(dati(), g);
    const alfa = v.gruppi.find((x) => x.area?.id === 'alfa')!;
    expect(alfa.cartelle.map((c) => [c.nome, c.progetti.map((p) => p.nome)])).toEqual([['GAIA', ['Dispatching automatico', 'Integrazione SAP']], ['Archivio', []]]);
    expect(alfa.progetti.map((p) => p.nome)).toEqual(['Manutenzione 2026']);
    expect(alfa.schede.map((s) => s.titolo)).toEqual(['Offerta Avialink Servizi']);
    // 3 attività (piano, regole, offerta) e 3 task aperti fuori dalle attività (cron, badge, verbale).
    expect(alfa.totale).toBe(6);
  });

  it('la pagina dell\'Area: cartelle con i riquadri dei progetti, progetti fuori, attività e task fuori dai progetti', () => {
    const v = vistaArea(dati(), g, 'alfa')!;
    expect(v.cartelle.map((c) => [c.nome, c.progetti.map((p) => p.nome)])).toEqual([['GAIA', ['Dispatching automatico', 'Integrazione SAP']], ['Archivio', []]]);
    const disp = v.cartelle[0].progetti[0];
    expect(disp).toMatchObject({ inCorso: 1, aperte: 2, task: 1, scadenza: '2027-01-31', prossima: { titolo: 'Inviare il piano a Bisi' } });
    expect(disp.avanzamento).toEqual({ fatte: 0, totale: 2 });
    expect(v.progetti.map((p) => p.nome)).toEqual(['Manutenzione 2026']);
    expect(v.schede.map((s) => s.titolo)).toEqual(['Offerta Avialink Servizi']);
    expect(v.sciolte.flatMap((x) => x.attivita.map((a) => a.titolo))).toEqual(['Rispondere a Ferro sul badge', 'Mandare il verbale del SAL']);
    expect(v.altreAree.map((a) => a.nome)).toEqual(['Gestione Area Avialink']);
  });

  it('la pagina del progetto: percorso con la cartella, conteggi, cartelle e Aree per «Modifica…»', () => {
    const v = vistaProgetto(dati(), g, 'disp')!;
    expect(v.percorso.map((p) => p.nome)).toEqual(['Alfa', 'GAIA']);
    expect(v.progetto.cartella).toEqual({ id: 'gaia', nome: 'GAIA' });
    expect(v.conteggi).toEqual({ attivita: 2, task: 1, riunioni: 0 });
    expect(v.cartelle.map((c) => [c.nome, c.areaId])).toEqual([['GAIA', 'alfa'], ['Archivio', 'alfa']]);
    expect(v.aree.map((a) => a.nome)).toEqual(['Alfa', 'Gestione Area Avialink']);
  });
});

// Le riunioni nelle cartelle (1° dicembre 2026, docs/modifica-riunioni-cartella.md): una riunione si
// lega a un'Area, a una cartella o a un progetto. Nella cartella GAIA stanno i progetti Dispatching
// automatico e Integrazione SAP (chiuso qui sotto per la pagina della cartella).
describe('riunioni nelle cartelle', () => {
  /** Il SAL della cartella, l'avvio di Dispatching, una riunione di Manutenzione e una diretta di Alfa. */
  function conRiunioni(): DatiContesto {
    const d = dati();
    d.progetti.push(progetto({ id: 'vecchio', areaId: 'alfa', nome: 'Gara 2025', ordine: 3, cartellaId: 'gaia', stato: 'chiuso', chiusoAt: '2026-10-01T10:00:00Z' }));
    d.riunioni = [
      riunione({ id: 'sal', titolo: 'SAL con Alfa', data: '2026-11-30', areaId: 'alfa', cartellaId: 'gaia' }),
      riunione({ id: 'avvio', titolo: 'Avvio del dispatching', data: '2026-11-27', areaId: 'alfa', progettoId: 'disp' }),
      riunione({ id: 'gara', titolo: 'Chiusura della gara', data: '2026-09-30', areaId: 'alfa', progettoId: 'vecchio' }),
      riunione({ id: 'manut', titolo: 'Stato della manutenzione', data: '2026-11-26', areaId: 'alfa', progettoId: 'manut' }),
      riunione({ id: 'diretta', titolo: 'Riunione di Area', data: '2026-11-25', areaId: 'alfa' }),
    ];
    return d;
  }

  it('il percorso di una riunione della cartella è Area › cartella, e l\'etichetta compatta la tiene', () => {
    const l = luoghi(conRiunioni());
    const sal = percorsoDiPosto('alfa', null, l, 'gaia');
    expect(sal.map((p) => [p.livello, p.nome])).toEqual([['area', 'Alfa'], ['cartella', 'GAIA']]);
    expect(etichettaCompatta(sal).map((p) => p.nome)).toEqual(['Alfa', 'GAIA']);
    // Con il progetto la cartella si toglie: dopo c'è il progetto.
    const avvio = percorsoDiPosto('alfa', 'disp', l);
    expect(avvio.map((p) => p.nome)).toEqual(['Alfa', 'GAIA', 'Dispatching automatico']);
    expect(etichettaCompatta(avvio).map((p) => p.nome)).toEqual(['Alfa', 'Dispatching automatico']);
    // Nella pagina della cartella non si ripetono Area e cartella.
    expect(etichettaCompatta(sal, ['alfa', 'gaia'])).toEqual([]);
    expect(etichettaCompatta(avvio, ['alfa', 'gaia']).map((p) => p.nome)).toEqual(['Dispatching automatico']);
    // Una cartella di un'altra Area non conta.
    expect(percorsoDiPosto('avt', null, l, 'gaia').map((p) => p.nome)).toEqual(['Gestione Area Avialink']);
  });

  it('la riga della riunione porta la cartella, sua o del progetto', () => {
    const d = conRiunioni();
    const riga = rigaRiunione(d);
    expect(riga(d.riunioni[0])).toMatchObject({ cartella: { id: 'gaia', nome: 'GAIA' }, progetto: null, area: { id: 'alfa' } });
    expect(riga(d.riunioni[1])).toMatchObject({ cartella: { id: 'gaia', nome: 'GAIA' }, progetto: { id: 'disp' } });
    expect(riga(d.riunioni[3]).cartella).toBeNull();
  });

  it('vistaCartella: progetti attivi e chiusi, riunioni della cartella e dei suoi progetti dalla più recente', () => {
    const v = vistaCartella(conRiunioni(), g, 'gaia')!;
    expect(v.cartella).toEqual({ id: 'gaia', nome: 'GAIA', contesto: 'lavoro', area: { id: 'alfa', nome: 'Alfa', colore: '#2563eb' } });
    expect(v.percorso.map((p) => p.nome)).toEqual(['Alfa']);
    expect(v.progetti.map((p) => p.nome)).toEqual(['Dispatching automatico', 'Integrazione SAP']);
    expect(v.progetti[0]).toMatchObject({ inCorso: 1, riunioni: 1 });
    expect(v.progettiChiusi.map((p) => p.nome)).toEqual(['Gara 2025']);
    expect(v.riunioni.riunioni.map((r) => r.titolo)).toEqual(['SAL con Alfa', 'Avvio del dispatching', 'Chiusura della gara']);
    expect(v.conteggi).toEqual({ progetti: 2, riunioni: 3, legate: 1 });
    expect(v.cartelle.map((c) => c.nome)).toEqual(['GAIA', 'Archivio']);
    expect(vistaCartella(conRiunioni(), g, 'sparita')).toBeNull();
  });

  it('la pagina dell\'Area e la vista Riunioni tengono le riunioni della cartella nella sua Area', () => {
    const d = conRiunioni();
    expect(vistaArea(d, g, 'alfa')!.riunioni.totale).toBe(5);
    const elenco = vistaRiunioni(d, g, { area: 'alfa' });
    expect(elenco.totale).toBe(5);
    expect(elenco.contiPerArea).toEqual({ alfa: 5 });
    // Il filtro della cartella: le sue riunioni e quelle dei suoi progetti.
    const cartella = vistaRiunioni(d, g, { cartella: 'gaia' });
    expect(cartella.giorni.flatMap((x) => x.riunioni.map((r) => r.titolo))).toEqual(['SAL con Alfa', 'Avvio del dispatching', 'Chiusura della gara']);
    expect(cartella.cartella).toEqual({ id: 'gaia', nome: 'GAIA', areaId: 'alfa' });
    // Per Area: la riunione della cartella sta nel riquadro di Alfa, con il nome della cartella.
    const perArea = vistaRiunioniPerArea(d, g, 'tutto');
    expect(perArea.riquadri.map((r) => r.area?.nome)).toEqual(['Alfa']);
    expect(perArea.riquadri[0].voci.map((x) => [x.titoloCorto, x.posto])).toEqual([
      ['SAL con Alfa', 'GAIA'], ['Avvio del dispatching', 'Dispatching automatico'], ['Stato della manutenzione', 'Manutenzione 2026'], ['Riunione di Area', null], ['Chiusura della gara', 'Gara 2025'],
    ]);
  });

  it('l\'albero della collocazione: Area, le cartelle con i loro progetti, i progetti fuori; in fondo «Senza area»', () => {
    const d = conRiunioni();
    const albero = alberoCollocazione(d);
    expect(albero.map((v) => `${'  '.repeat(v.profondita)}${v.nome}${v.posto ? '' : ' (intestazione)'}`)).toEqual([
      'Alfa (intestazione)',
      '  Direttamente in Alfa',
      '  GAIA',
      '    Dispatching automatico',
      '    Integrazione SAP',
      '  Archivio',
      '  Manutenzione 2026',
      'Gestione Area Avialink (intestazione)',
      '  Direttamente in Gestione Area Avialink',
      '  Budget 2027',
      'Senza area (intestazione)',
      '  Da nessuna parte',
    ]);
    expect(albero.find((v) => v.chiave === 'cartella:gaia')!.posto).toEqual({ areaId: 'alfa', cartellaId: 'gaia', progettoId: null, schedaId: null });
    expect(albero.find((v) => v.chiave === 'progetto:disp')!.percorso).toBe('Alfa › GAIA › Dispatching automatico');
    // Il progetto chiuso in cui sta la riunione resta fra le scelte, in fondo alla sua cartella.
    expect(alberoCollocazione(d, 'vecchio').filter((v) => v.profondita === 2).map((v) => v.nome)).toEqual(['Dispatching automatico', 'Integrazione SAP', 'Gara 2025 (chiuso)']);
    expect(chiaveDove({ areaId: 'alfa', cartellaId: 'gaia', progettoId: null, schedaId: null })).toBe('cartella:gaia');
  });

  it('la pagina della riunione dà la cartella e la voce dell\'albero in cui sta', () => {
    const d = conRiunioni();
    const r: RiunioneCompleta = { ...d.riunioni[0], resoconto: '<p>x</p>', minuta: null, minutaModificata: false };
    const v = vistaRiunione(d, g, r, [], []);
    expect(v.riunione).toMatchObject({ areaId: 'alfa', cartellaId: 'gaia', progettoId: null });
    expect(v.riunione.percorso.map((p) => p.nome)).toEqual(['Alfa', 'GAIA']);
    expect(v.scelte.chiave).toBe('cartella:gaia');
    expect(v.scelte.dove.some((x) => x.chiave === 'cartella:gaia')).toBe(true);
  });
});
