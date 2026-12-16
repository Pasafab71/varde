import { describe, it, expect } from 'vitest';
import { rinviaA } from './attivita';
import { IMPOSTAZIONI_PREDEFINITE } from './impostazioni';
import {
  colonnaStretta, giorniDellaSettimana, giornoInOggi, motivoNonSpostabile, occorrenzaAnticipata, occorrenzePreviste, prossimeAzioniSenzaData,
  tipoNelGiorno,
} from './pianificazione';
import { contaDomani, vistaDomani, vistaPannello, vistaSettimana, type DatiContesto, type Giornata } from './risposte';
import type { Ricorrenza } from './ricorrenze';
import { sezioniOggi } from './viste';
import { attivita, scheda } from './test/fixture';

// Giovedì 26 novembre 2026, come nei mockup della specifica. Venerdì 27, sabato 28, domenica 29,
// lunedì 30, martedì 1 dicembre, mercoledì 2.
const OGGI = '2026-11-26';
const giornata = (oggi = OGGI): Giornata => ({ oggi, imp: IMPOSTAZIONI_PREDEFINITE, fuso: 'Europe/Rome' });
const dati = (d: Partial<DatiContesto>): DatiContesto => ({ contesto: 'lavoro', aree: [], schede: [], attivita: [], persone: [], ricorrenze: [], voci: [], progetti: [], riunioni: [], serie: [], ...d });

function ricorrenza(r: Partial<Ricorrenza>): Ricorrenza {
  return {
    id: 'r1', contesto: 'lavoro', areaId: null, progettoId: null, titolo: 'Aggiornare piano di lavoro settimanale', regola: 'fissa',
    giorniSettimana: [5], giornoMese: null, intervalloGiorni: null, prossimaIl: '2026-11-27', ultimaFattaIl: null, attiva: true, ...r,
  };
}

describe('il giorno in cui un\'attività comparirà in Oggi', () => {
  it('pianificata: la sua data, oggi se è rimasta indietro', () => {
    expect(giornoInOggi(attivita({ pianificataIl: '2026-11-30' }), OGGI)).toBe('2026-11-30');
    expect(giornoInOggi(attivita({ pianificataIl: '2026-11-25' }), OGGI)).toBe(OGGI);
  });
  it('delegata o in attesa: il sollecito, oggi se è passato', () => {
    expect(giornoInOggi(attivita({ personaId: 'p', sollecitoIl: '2026-12-02' }), OGGI)).toBe('2026-12-02');
    expect(giornoInOggi(attivita({ personaId: 'p', sollecitoIl: '2026-11-24' }), OGGI)).toBe(OGGI);
  });
  it('senza data pianificata ma con la scadenza: il giorno della scadenza', () => {
    expect(giornoInOggi(attivita({ scadenza: '2026-11-27' }), OGGI)).toBe('2026-11-27');
  });
  it('scadenza passata e Prima di tutto: oggi, qualunque sia la data', () => {
    expect(giornoInOggi(attivita({ scadenza: '2026-11-20', pianificataIl: '2026-12-01' }), OGGI)).toBe(OGGI);
    expect(giornoInOggi(attivita({ primaDiTutto: 1, primaDiTuttoIl: OGGI, pianificataIl: null }), OGGI)).toBe(OGGI);
  });
  it('senza nessuna data, o non aperta: nessun giorno', () => {
    expect(giornoInOggi(attivita(), OGGI)).toBeNull();
    expect(giornoInOggi(attivita({ stato: 'fatta', pianificataIl: OGGI }), OGGI)).toBeNull();
    expect(giornoInOggi(attivita({ stato: 'un_giorno' }), OGGI)).toBeNull();
  });
  it('le attività con il giorno di oggi sono esattamente quelle aperte di Oggi', () => {
    const s = scheda({ id: 'seq' });
    const tutte = [
      attivita({ pianificataIl: OGGI }),
      attivita({ pianificataIl: '2026-11-24', rinvii: 1 }),
      attivita({ pianificataIl: '2026-11-27' }),
      attivita({ scadenza: OGGI }),
      attivita({ scadenza: '2026-11-25', pianificataIl: '2026-11-30' }),
      attivita({ personaId: 'p', sollecitoIl: OGGI }),
      attivita({ personaId: 'p', sollecitoIl: '2026-11-30' }),
      attivita({ ricorrenzaId: 'r', pianificataIl: '2026-11-23' }),
      attivita({ primaDiTutto: 1, primaDiTuttoIl: OGGI, pianificataIl: OGGI }),
      attivita(),
      attivita({ schedaId: 'seq', ordine: 0, pianificataIl: OGGI }),
      attivita({ schedaId: 'seq', ordine: 1, pianificataIl: OGGI }),
    ];
    const sez = sezioniOggi(tutte, [s], OGGI);
    const inOggi = [...sez.primaDiTutto, ...sez.scaduto, ...sez.solleciti, ...sez.ricorrenti, ...sez.daFareOggi].map((a) => a.id).sort();
    const colonna = vistaSettimana(dati({ attivita: tutte, schede: [s] }), giornata()).giorni[0].attivita.map((a) => a.id).sort();
    expect(colonna).toEqual(inOggi);
    // Il secondo task della scheda sequenziale non è la prossima azione: non sta in Oggi.
    expect(inOggi).not.toContain(tutte[11].id);
    expect(inOggi).toContain(tutte[3].id);
  });
});

describe('che cosa è una card nel suo giorno', () => {
  it('scaduta, in scadenza, sollecito o pianificata', () => {
    expect(tipoNelGiorno(attivita({ scadenza: '2026-11-20' }), OGGI, OGGI)).toBe('scaduta');
    expect(tipoNelGiorno(attivita({ scadenza: '2026-11-27', pianificataIl: '2026-11-27' }), '2026-11-27', OGGI)).toBe('in-scadenza');
    expect(tipoNelGiorno(attivita({ personaId: 'p', sollecitoIl: '2026-11-27' }), '2026-11-27', OGGI)).toBe('sollecito');
    expect(tipoNelGiorno(attivita({ pianificataIl: '2026-11-27', scadenza: '2026-12-10' }), '2026-11-27', OGGI)).toBe('pianificata');
  });
});

describe('le colonne della Settimana', () => {
  it('sette giorni da oggi, anche a cavallo del mese', () => {
    expect(giorniDellaSettimana(OGGI)).toEqual(['2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02']);
  });
  it('nel Lavoro sabato, domenica, festivi e ferie vuoti sono stretti; con un\'attività tornano larghi', () => {
    expect(colonnaStretta('2026-11-28', 'lavoro', [], true)).toBe(true);
    expect(colonnaStretta('2026-11-29', 'lavoro', [], true)).toBe(true);
    expect(colonnaStretta('2026-12-08', 'lavoro', [], true)).toBe(true);
    expect(colonnaStretta('2026-12-09', 'lavoro', ['2026-12-09'], true)).toBe(true);
    expect(colonnaStretta('2026-11-28', 'lavoro', [], false)).toBe(false);
    expect(colonnaStretta('2026-11-30', 'lavoro', [], true)).toBe(false);
  });
  it('nel Personale tutte le colonne hanno la stessa larghezza', () => {
    expect(colonnaStretta('2026-11-28', 'personale', [], true)).toBe(false);
    expect(colonnaStretta('2026-12-08', 'personale', [], true)).toBe(false);
  });
});

describe('prossime azioni senza data', () => {
  it('scheda sequenziale: la prima attività aperta, se non ha data', () => {
    const s = scheda({ modalita: 'sequenziale' });
    const fatta = attivita({ schedaId: s.id, ordine: 0, stato: 'fatta' });
    const prima = attivita({ schedaId: s.id, ordine: 1, titolo: 'Monitorare Sviluppo CR Cleaning' });
    const seconda = attivita({ schedaId: s.id, ordine: 2 });
    expect(prossimeAzioniSenzaData([fatta, prima, seconda], [s], OGGI).map((a) => a.id)).toEqual([prima.id]);
    // Con la data, la prossima azione è già pianificata: il task dopo non è la prossima azione.
    const datata = { ...prima, pianificataIl: '2026-11-30' };
    expect(prossimeAzioniSenzaData([fatta, datata, seconda], [s], OGGI)).toEqual([]);
  });
  it('scheda parallela: tutte le attività aperte senza data', () => {
    const s = scheda({ modalita: 'parallela' });
    const a = attivita({ schedaId: s.id });
    const b = attivita({ schedaId: s.id });
    const conData = attivita({ schedaId: s.id, pianificataIl: '2026-11-30' });
    expect(prossimeAzioniSenzaData([a, b, conData], [s], OGGI).map((x) => x.id)).toEqual([a.id, b.id]);
  });
  it('fuori le delegate, Prima di tutto di oggi, la scadenza entro la Settimana, le schede ferme', () => {
    const s = scheda({ modalita: 'parallela' });
    const delegata = attivita({ schedaId: s.id, personaId: 'p', sollecitoIl: '2026-11-30' });
    const prima = attivita({ schedaId: s.id, primaDiTutto: 1, primaDiTuttoIl: OGGI });
    const scadeVenerdi = attivita({ schedaId: s.id, scadenza: '2026-11-27' });
    const scadeFraUnMese = attivita({ schedaId: s.id, scadenza: '2026-12-28' });
    const unGiorno = scheda({ stato: 'un_giorno', modalita: 'parallela' });
    const ferma = attivita({ schedaId: unGiorno.id });
    const sciolta = attivita();
    expect(prossimeAzioniSenzaData([delegata, prima, scadeVenerdi, scadeFraUnMese, ferma, sciolta], [s, unGiorno], OGGI).map((x) => x.id))
      .toEqual([scadeFraUnMese.id]);
  });
  it('prima le schede in corso, poi le attive; dentro, dalla più vecchia', () => {
    const attiva = scheda({ stato: 'attiva', modalita: 'parallela' });
    const inCorso = scheda({ stato: 'in_corso', modalita: 'parallela' });
    const vecchia = attivita({ schedaId: attiva.id, creataAt: '2026-10-01T09:00:00Z' });
    const nuova = attivita({ schedaId: inCorso.id, creataAt: '2026-11-20T09:00:00Z' });
    const vecchiaInCorso = attivita({ schedaId: inCorso.id, creataAt: '2026-11-02T09:00:00Z' });
    expect(prossimeAzioniSenzaData([vecchia, nuova, vecchiaInCorso], [attiva, inCorso], OGGI).map((x) => x.id))
      .toEqual([vecchiaInCorso.id, nuova.id, vecchia.id]);
  });
});

describe('occorrenze previste', () => {
  it('a data fissa: tutte le date della regola nella finestra, spostabile solo la prossima', () => {
    const r = ricorrenza({ giorniSettimana: [1, 3, 5], prossimaIl: '2026-11-27' });
    expect(occorrenzePreviste([r], [], OGGI, '2026-12-02').map((p) => [p.il, p.spostabile])).toEqual([
      ['2026-11-27', true], ['2026-11-30', false], ['2026-12-02', false],
    ]);
  });
  it('dal completamento: una sola, alla data decisa dall\'ultima fatta', () => {
    const r = ricorrenza({ regola: 'dal_completamento', giorniSettimana: null, intervalloGiorni: 4, prossimaIl: '2026-11-30' });
    expect(occorrenzePreviste([r], [], OGGI, '2026-12-02').map((p) => [p.il, p.spostabile])).toEqual([['2026-11-30', true]]);
    expect(occorrenzePreviste([{ ...r, prossimaIl: '2026-12-10' }], [], OGGI, '2026-12-02')).toEqual([]);
  });
  it('con un\'occorrenza ancora aperta non ne nascono altre, e non se ne prevedono', () => {
    const r = ricorrenza({ giorniSettimana: [1, 3, 5] });
    expect(occorrenzePreviste([r], [attivita({ ricorrenzaId: r.id, pianificataIl: '2026-11-23' })], OGGI, '2026-12-02')).toEqual([]);
    expect(occorrenzePreviste([r], [attivita({ ricorrenzaId: r.id, stato: 'fatta' })], OGGI, '2026-12-02')).toHaveLength(3);
    expect(occorrenzePreviste([{ ...r, attiva: false }], [], OGGI, '2026-12-02')).toEqual([]);
  });
  it('si sposta solo la prossima, prima che nasca', () => {
    const r = ricorrenza({ prossimaIl: '2026-11-27' });
    expect(motivoNonSpostabile(r, '2026-11-27', OGGI, false)).toBeNull();
    expect(motivoNonSpostabile(r, '2026-12-04', OGGI, false)).toMatch(/solo la prossima/);
    expect(motivoNonSpostabile(r, '2026-11-27', OGGI, true)).toMatch(/già un'occorrenza aperta/);
    expect(motivoNonSpostabile({ ...r, attiva: false }, '2026-11-27', OGGI, false)).toMatch(/non è più attiva/);
  });
  it('spostata più avanti conta un rinvio; a data fissa la ricorrenza passa alla data dopo', () => {
    const r = ricorrenza({ prossimaIl: '2026-11-27' });
    expect(occorrenzaAnticipata(r, '2026-11-27', '2026-11-30')).toEqual({ pianificataIl: '2026-11-30', rinvii: 1, prossimaIl: '2026-12-04' });
    expect(occorrenzaAnticipata(r, '2026-11-27', OGGI)).toEqual({ pianificataIl: OGGI, rinvii: 0, prossimaIl: '2026-12-04' });
    const dc = ricorrenza({ regola: 'dal_completamento', giorniSettimana: null, intervalloGiorni: 4, prossimaIl: '2026-11-30' });
    expect(occorrenzaAnticipata(dc, '2026-11-30', OGGI).prossimaIl).toBe('2026-11-30');
  });
});

describe('spostare una card nella Settimana', () => {
  it('in avanti conta un rinvio, indietro no; dare la data a una senza data non è un rinvio', () => {
    const a = attivita({ pianificataIl: '2026-11-27', rinvii: 1 });
    expect(rinviaA(a, '2026-11-30', OGGI).rinvii).toBe(2);
    expect(rinviaA(a, OGGI, OGGI).rinvii).toBe(1);
    expect(rinviaA(attivita(), '2026-11-30', OGGI).rinvii).toBe(0);
  });
});

describe('vista Domani', () => {
  it('scadenze, solleciti e pianificate di domani, con le ricorrenti che nascono stanotte', () => {
    const scade = attivita({ titolo: 'Inviare PO firmato al fornitore', scadenza: '2026-11-27' });
    const sollecito = attivita({ titolo: 'Stima CR Cleaning', personaId: 'p', sollecitoIl: '2026-11-27' });
    const pianificata = attivita({ titolo: 'Rivedere il lavoro di Gianni', pianificataIl: '2026-11-27' });
    const dopodomani = attivita({ pianificataIl: '2026-11-30' });
    const oggi = attivita({ pianificataIl: OGGI });
    const v = vistaDomani(dati({ attivita: [scade, sollecito, pianificata, dopodomani, oggi], ricorrenze: [ricorrenza({})] }), giornata());
    expect(v.il).toBe('2026-11-27');
    expect(v.inScadenza.map((a) => a.titolo)).toEqual(['Inviare PO firmato al fornitore']);
    expect(v.solleciti.map((a) => a.titolo)).toEqual(['Stima CR Cleaning']);
    expect(v.pianificate.map((a) => a.titolo)).toEqual(['Rivedere il lavoro di Gianni', 'Aggiornare piano di lavoro settimanale']);
    expect(v.pianificate[1]).toMatchObject({ prevista: { il: '2026-11-27', spostabile: true }, ricorrenza: { regola: 'ogni venerdì' } });
    expect(contaDomani(v)).toBe(4);
  });
  it('di venerdì, nel Lavoro, domani è lunedì e comprende il fine settimana', () => {
    const sabato = attivita({ titolo: 'sabato', pianificataIl: '2026-11-28' });
    const lunedi = attivita({ titolo: 'lunedì', pianificataIl: '2026-11-30' });
    const martedi = attivita({ titolo: 'martedì', pianificataIl: '2026-12-01' });
    const v = vistaDomani(dati({ attivita: [sabato, lunedi, martedi] }), giornata('2026-11-27'));
    expect(v.il).toBe('2026-11-30');
    expect(v.pianificate.map((a) => a.titolo)).toEqual(['sabato', 'lunedì']);
    const personale = vistaDomani(dati({ contesto: 'personale', attivita: [sabato, lunedi, martedi].map((a) => ({ ...a, contesto: 'personale' as const })) }), giornata('2026-11-27'));
    expect(personale.il).toBe('2026-11-28');
    expect(personale.pianificate.map((a) => a.titolo)).toEqual(['sabato']);
  });
});

describe('vista Settimana', () => {
  it('ogni attività nel suo giorno, in ordine: scadute, in scadenza, solleciti, pianificate', () => {
    const p = attivita({ titolo: 'pianificata', pianificataIl: OGGI });
    const s = attivita({ titolo: 'sollecito', personaId: 'p', sollecitoIl: '2026-11-24' });
    const sc = attivita({ titolo: 'scaduta', scadenza: '2026-11-25' });
    const inSc = attivita({ titolo: 'in scadenza', scadenza: OGGI });
    const ven = attivita({ titolo: 'venerdì', pianificataIl: '2026-11-27', rinvii: 3 });
    const mer = attivita({ titolo: 'sollecito mercoledì', personaId: 'p', sollecitoIl: '2026-12-02' });
    const v = vistaSettimana(dati({ attivita: [p, s, sc, inSc, ven, mer] }), giornata());
    expect(v.giorni.map((g) => g.data)).toEqual(giorniDellaSettimana(OGGI));
    expect(v.giorni[0].attivita.map((a) => [a.titolo, a.tipo])).toEqual([
      ['scaduta', 'scaduta'], ['in scadenza', 'in-scadenza'], ['sollecito', 'sollecito'], ['pianificata', 'pianificata'],
    ]);
    expect(v.giorni[1].attivita.map((a) => a.titolo)).toEqual(['venerdì']);
    expect(v.giorni[6].attivita.map((a) => [a.titolo, a.tipo])).toEqual([['sollecito mercoledì', 'sollecito']]);
  });
  it('nel Lavoro sabato e domenica vuoti sono stretti, e larghi appena ricevono un\'attività', () => {
    const v = vistaSettimana(dati({ attivita: [attivita({ pianificataIl: '2026-11-29' })] }), giornata());
    expect(v.giorni.map((g) => [g.data, g.nonLavorativo, g.stretto])).toEqual([
      ['2026-11-26', false, false], ['2026-11-27', false, false], ['2026-11-28', true, true], ['2026-11-29', true, false],
      ['2026-11-30', false, false], ['2026-12-01', false, false], ['2026-12-02', false, false],
    ]);
  });
  it('le occorrenze previste stanno nei loro giorni', () => {
    const r = ricorrenza({ giorniSettimana: [1, 5] });
    const v = vistaSettimana(dati({ ricorrenze: [r] }), giornata());
    expect(v.giorni.filter((g) => g.attivita.length).map((g) => [g.data, g.attivita[0].prevista?.spostabile])).toEqual([
      ['2026-11-27', true], ['2026-11-30', false],
    ]);
  });
});

describe('il pannello di Oggi', () => {
  it('In attesa: tutte le deleghe aperte, anche con il sollecito più avanti, per data di sollecito', () => {
    const dopo = attivita({ titolo: 'Report test Go Live', personaId: 'p', sollecitoIl: '2026-12-02' });
    const scaduto = attivita({ titolo: 'Mail a Legal', personaId: 'p', tipoAttesa: 'risposta', sollecitoIl: '2026-11-25' });
    const mezzo = attivita({ titolo: 'Stima CR Cleaning', personaId: 'p', sollecitoIl: '2026-11-30' });
    const v = vistaPannello(dati({ attivita: [dopo, scaduto, mezzo] }), giornata());
    expect(v.inAttesa.map((a) => a.titolo)).toEqual(['Mail a Legal', 'Stima CR Cleaning', 'Report test Go Live']);
  });
});
