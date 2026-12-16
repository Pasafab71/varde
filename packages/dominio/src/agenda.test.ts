import { describe, it, expect } from 'vitest';
import { affianca, alPasso, fasceLibere, oreDellaGriglia } from './agenda';
import { cambiaOrario, minutiDi, oraDaMinuti, orarioDi, rinvioNotturno } from './attivita';
import { nomeFestivo } from './calendario';
import { IMPOSTAZIONI_PREDEFINITE } from './impostazioni';
import { vistaAgenda, vistaOggi, type DatiContesto, type Giornata } from './risposte';
import { sezioniOggi } from './viste';
import { attivita, scheda } from './test/fixture';

// Martedì 1° dicembre 2026, come nel mockup della specifica. Sabato 5 e domenica 6, martedì 8 è
// l'Immacolata.
const OGGI = '2026-12-01';
const ORARIO = { dalle: 9 * 60, alle: 18 * 60 };
const m = minutiDi;
const tratto = (dalle: string, alle: string) => ({ dalle: m(dalle), alle: m(alle) });
const testo = (fasce: Array<{ dalle: number; alle: number }>) => fasce.map((f) => `${oraDaMinuti(f.dalle)}–${oraDaMinuti(f.alle)}`);

describe('fasce libere', () => {
  it('un giorno senza niente è libero per tutto l\'orario di lavoro', () => {
    expect(testo(fasceLibere([], ORARIO))).toEqual(['09:00–18:00']);
  });

  it('tratti sovrapposti contano una volta sola; restano solo le fasce di almeno 30 minuti', () => {
    // Gli impegni del 1° dicembre nel mockup, con AVT e la nuova metodologia nello stesso orario.
    const occupati = [
      tratto('09:00', '09:15'), tratto('09:15', '09:30'), tratto('09:30', '09:45'), tratto('10:00', '13:00'),
      tratto('15:00', '15:30'), tratto('15:30', '16:30'), tratto('15:30', '16:30'), tratto('17:15', '18:00'),
    ];
    expect(testo(fasceLibere(occupati, ORARIO))).toEqual(['13:00–15:00', '16:30–17:15']);
  });

  it('quello che esce dall\'orario lo accorcia; un tratto lungo ne copre di più corti', () => {
    expect(testo(fasceLibere([tratto('08:00', '09:30'), tratto('11:00', '14:00'), tratto('12:00', '12:30')], ORARIO)))
      .toEqual(['09:30–11:00', '14:00–18:00']);
    expect(testo(fasceLibere([tratto('17:00', '20:00')], ORARIO))).toEqual(['09:00–17:00']);
  });

  it('una fascia di 29 minuti non c\'è; una di 30 sì', () => {
    expect(testo(fasceLibere([tratto('09:29', '17:30')], ORARIO))).toEqual(['17:30–18:00']);
  });

  it('con `da` le fasce partono da lì: in Oggi da adesso', () => {
    expect(testo(fasceLibere([tratto('13:00', '14:00')], ORARIO, { da: m('11:30') }))).toEqual(['11:30–13:00', '14:00–18:00']);
    expect(testo(fasceLibere([], ORARIO, { da: m('17:45') }))).toEqual([]);
  });

  it('un giorno tutto occupato non ha fasce', () => {
    expect(fasceLibere([tratto('00:00', '23:59')], ORARIO)).toEqual([]);
  });
});

describe('blocchi affiancati', () => {
  const blocco = (id: string, dalle: string, alle: string) => ({ id, ...tratto(dalle, alle) });
  const corsie = (b: ReturnType<typeof affianca<ReturnType<typeof blocco>>>) => b.map((x) => `${x.id} ${x.corsia}/${x.corsie}`);

  it('blocchi che non si toccano stanno da soli', () => {
    expect(corsie(affianca([blocco('a', '09:00', '10:00'), blocco('b', '10:00', '11:00')]))).toEqual(['a 0/1', 'b 0/1']);
  });

  it('due blocchi che si sovrappongono si dividono la larghezza: il primo a sinistra', () => {
    expect(corsie(affianca([blocco('b', '15:30', '16:30'), blocco('a', '15:00', '16:00')]))).toEqual(['a 0/2', 'b 1/2']);
  });

  it('un gruppo a catena tiene le stesse corsie; un blocco riprende la corsia lasciata libera', () => {
    expect(corsie(affianca([
      blocco('a', '09:00', '10:00'), blocco('b', '09:30', '10:30'), blocco('c', '10:00', '11:00'), blocco('d', '14:00', '15:00'),
    ]))).toEqual(['a 0/2', 'b 1/2', 'c 0/2', 'd 0/1']);
  });

  it('a parità di inizio il più lungo sta a sinistra', () => {
    expect(corsie(affianca([blocco('corto', '09:00', '09:15'), blocco('lungo', '09:00', '13:00')]))).toEqual(['lungo 0/2', 'corto 1/2']);
  });
});

describe('ore della griglia e passi', () => {
  it('dalle 8 alle 19, allargate a quello che ne esce', () => {
    expect(oreDellaGriglia([], ORARIO)).toEqual({ dalle: 8, alle: 19 });
    expect(oreDellaGriglia([tratto('19:30', '20:15')], ORARIO)).toEqual({ dalle: 8, alle: 21 });
    expect(oreDellaGriglia([], { dalle: m('07:30'), alle: m('18:00') })).toEqual({ dalle: 7, alle: 19 });
  });

  it('il passo di 15 minuti, in su, in giù o al più vicino', () => {
    expect(alPasso(m('11:25'), 'su')).toBe(m('11:30'));
    expect(alPasso(m('11:25'), 'giu')).toBe(m('11:15'));
    expect(alPasso(m('11:22'))).toBe(m('11:15'));
    expect(alPasso(m('11:23'))).toBe(m('11:30'));
  });

  it('l\'orario di un\'attività: inizio e fine', () => {
    expect(orarioDi({ ora: '09:15', durataMin: 45 })).toBe('9:15–10:00');
    expect(orarioDi({ ora: '14:00', durataMin: null })).toBe('14:00–14:30');
    expect(orarioDi({ ora: null, durataMin: null })).toBeNull();
  });
});

describe('il giorno e l\'ora di un\'attività', () => {
  const esito = (r: ReturnType<typeof cambiaOrario>) => ('errore' in r ? r.errore : r.modifiche);

  it('l\'ora si dà a un\'attività con la data, con 30 minuti se la durata non c\'è', () => {
    expect(esito(cambiaOrario(attivita({ pianificataIl: OGGI }), { ora: '14:00' }, OGGI))).toEqual({ ora: '14:00', durataMin: 30 });
    expect(esito(cambiaOrario(attivita({ pianificataIl: OGGI, ora: '10:00', durataMin: 60 }), { ora: '14:00' }, OGGI))).toEqual({ ora: '14:00', durataMin: 60 });
  });

  it('senza giorno non c\'è ora', () => {
    expect(esito(cambiaOrario(attivita({}), { ora: '14:00' }, OGGI))).toMatch(/scegli prima la data/);
  });

  it('dare il giorno e l\'ora insieme: dal riquadro Da collocare, o di lato nella Settimana', () => {
    const a = attivita({ pianificataIl: OGGI, ora: '10:00', durataMin: 45 });
    expect(esito(cambiaOrario(a, { data: '2026-12-02', ora: '10:00', durataMin: 45 }, OGGI)))
      .toEqual({ pianificataIl: '2026-12-02', rinvii: 1, primaDiTutto: null, primaDiTuttoIl: null, ora: '10:00', durataMin: 45 });
    expect(esito(cambiaOrario(attivita({}), { data: OGGI, ora: '09:15' }, OGGI)))
      .toEqual({ pianificataIl: OGGI, rinvii: 0, primaDiTutto: null, primaDiTuttoIl: null, ora: '09:15', durataMin: 30 });
  });

  it('un giorno che cambia senza ora toglie l\'ora: l\'orario di un giorno non vale per un altro', () => {
    const a = attivita({ pianificataIl: OGGI, ora: '10:00', durataMin: 45 });
    expect(esito(cambiaOrario(a, { data: '2026-12-02' }, OGGI))).toMatchObject({ pianificataIl: '2026-12-02', ora: null, durataMin: null });
    expect(esito(cambiaOrario(a, { pianificataIl: null }, OGGI))).toMatchObject({ pianificataIl: null, ora: null, durataMin: null });
    // Lo stesso giorno non cambia niente.
    expect(esito(cambiaOrario(a, { pianificataIl: OGGI }, OGGI))).toEqual({});
  });

  it('su una delega o un\'attesa il giorno è quello del sollecito', () => {
    const d = attivita({ personaId: 'p1', sollecitoIl: OGGI, ora: '15:00', durataMin: 30 });
    expect(esito(cambiaOrario(d, { data: '2026-12-03', ora: '11:00' }, OGGI))).toEqual({ sollecitoIl: '2026-12-03', ora: '11:00', durataMin: 30 });
    expect(esito(cambiaOrario(d, { data: null }, OGGI))).toMatch(/giorno del sollecito/);
    expect(esito(cambiaOrario(attivita({ personaId: 'p1', sollecitoIl: OGGI }), { ora: '16:00' }, OGGI))).toEqual({ ora: '16:00', durataMin: 30 });
  });

  it('la durata da sola: serve l\'ora, da 15 minuti a 12 ore, e non oltre mezzanotte', () => {
    const a = attivita({ pianificataIl: OGGI, ora: '10:00', durataMin: 30 });
    expect(esito(cambiaOrario(a, { durataMin: 75 }, OGGI))).toEqual({ durataMin: 75 });
    expect(esito(cambiaOrario(attivita({ pianificataIl: OGGI }), { durataMin: 75 }, OGGI))).toMatch(/scegli prima l'ora/);
    expect(esito(cambiaOrario(a, { durataMin: 10 }, OGGI))).toMatch(/da 15 minuti/);
    expect(esito(cambiaOrario(attivita({ pianificataIl: OGGI }), { ora: '23:00', durataMin: 90 }, OGGI))).toMatch(/dopo mezzanotte/);
  });

  it('togliere l\'ora lascia la data', () => {
    expect(esito(cambiaOrario(attivita({ pianificataIl: OGGI, ora: '10:00', durataMin: 30 }), { ora: null }, OGGI))).toEqual({ ora: null, durataMin: null });
  });
});

describe('il rinvio notturno toglie l\'ora', () => {
  it('alle rinviate, e alle attività aperte il cui giorno è passato; non a quelle di oggi', () => {
    const rinviata = attivita({ pianificataIl: '2026-11-30', ora: '14:00', durataMin: 30 });
    const delega = attivita({ personaId: 'p1', sollecitoIl: '2026-11-30', ora: '15:00', durataMin: 30 });
    const diOggi = attivita({ pianificataIl: OGGI, ora: '09:00', durataMin: 30 });
    const fatta = attivita({ pianificataIl: '2026-11-30', ora: '10:00', durataMin: 30, stato: 'fatta' });
    const senza = attivita({ pianificataIl: '2026-11-30' });
    const { rinviate, senzaOra } = rinvioNotturno([rinviata, delega, diOggi, fatta, senza], OGGI);
    expect(rinviate.map((r) => r.id)).toEqual([rinviata.id, senza.id]);
    expect(senzaOra).toEqual([rinviata.id, delega.id]);
  });
});

describe('le viste a elenco in ordine di ora', () => {
  it('in Da fare oggi prima quelle con l\'ora, in ordine di ora, poi le altre', () => {
    const senza = attivita({ titolo: 'senza ora', pianificataIl: OGGI });
    const tardi = attivita({ titolo: '16:30', pianificataIl: OGGI, ora: '16:30', durataMin: 30 });
    const presto = attivita({ titolo: '14:00', pianificataIl: OGGI, ora: '14:00', durataMin: 30 });
    const scade = attivita({ titolo: 'scade oggi', scadenza: OGGI });
    expect(sezioniOggi([senza, tardi, presto, scade], [], OGGI).daFareOggi.map((a) => a.titolo)).toEqual(['14:00', '16:30', 'scade oggi', 'senza ora']);
  });
});

describe('i nomi dei festivi', () => {
  it('fissi, Pasqua e Lunedì dell\'Angelo; un giorno qualunque non ne ha', () => {
    expect(nomeFestivo('2026-12-08')).toBe('Immacolata');
    expect(nomeFestivo('2026-04-05')).toBe('Pasqua');
    expect(nomeFestivo('2026-04-06')).toBe('Lunedì dell\'Angelo');
    expect(nomeFestivo('2026-06-29')).toBe('Santi Pietro e Paolo');
    expect(nomeFestivo('2026-12-01')).toBeNull();
  });
});

describe('vista Agenda', () => {
  const giornata = (oggi = OGGI, adesso = `${OGGI}T10:25:00Z`): Giornata => ({ oggi, imp: IMPOSTAZIONI_PREDEFINITE, fuso: 'Europe/Rome', adesso });
  const dati = (d: Partial<DatiContesto>): DatiContesto => ({ contesto: 'lavoro', aree: [], schede: [], attivita: [], persone: [], ricorrenze: [], voci: [], progetti: [], riunioni: [], serie: [], ...d });
  const area = { id: 'ar1', contesto: 'lavoro' as const, nome: 'Alfa Manutenzione', ordine: 0, archiviata: false, colore: '#92400e' };

  it('Oggi: le attività con l\'ora nella griglia, le altre Da collocare, di entrambi i contesti', () => {
    const po = attivita({ titolo: 'Inviare PO firmato', pianificataIl: OGGI, ora: '14:00', durataMin: 45, areaId: area.id });
    const gianni = attivita({ titolo: 'Rivedere il lavoro di Gianni', pianificataIl: OGGI, ora: '16:30', durataMin: 60 });
    const cronoprogramma = attivita({ titolo: 'Aggiornare il cronoprogramma', pianificataIl: OGGI });
    const bollo = attivita({ titolo: 'Pagare il bollo auto', contesto: 'personale', pianificataIl: OGGI, ora: '13:00', durataMin: 30 });
    const lavoro = dati({ aree: [area], attivita: [po, gianni, cronoprogramma] });
    const personale = dati({ contesto: 'personale', attivita: [bollo] });
    const v = vistaAgenda([lavoro, personale], giornata(), 'oggi', 'lavoro');
    expect(v.adesso).toBe('11:25');
    expect(v.giorni).toHaveLength(1);
    const g = v.giorni[0];
    expect(g.blocchi.map((b) => `${b.titolo} ${oraDaMinuti(b.dalle)}–${oraDaMinuti(b.alle)} ${b.contesto}`)).toEqual([
      'Pagare il bollo auto 13:00–13:30 personale', 'Inviare PO firmato 14:00–14:45 lavoro', 'Rivedere il lavoro di Gianni 16:30–17:30 lavoro',
    ]);
    expect(g.blocchi[1].colore).toBe('#92400e');
    expect(g.senzaOra.map((a) => a.titolo)).toEqual(['Aggiornare il cronoprogramma']);
    // Le fasce partono da adesso (11:25, cioè 11:30) e contano anche l'attività personale.
    expect(testo(g.liberi)).toEqual(['11:30–13:00', '13:30–14:00', '14:45–16:30', '17:30–18:00']);
    // Lo stesso Oggi a elenco mette prima quelle con l'ora.
    expect(vistaOggi(lavoro, giornata()).daFareOggi.map((a) => a.titolo)).toEqual(['Inviare PO firmato', 'Rivedere il lavoro di Gianni', 'Aggiornare il cronoprogramma']);
  });

  it('un\'attività che si sovrappone a un\'altra si affianca; una con l\'ora di un altro giorno sta fra quelle senza', () => {
    const a1 = attivita({ titolo: 'prima', pianificataIl: OGGI, ora: '10:00', durataMin: 60 });
    const a2 = attivita({ titolo: 'seconda', pianificataIl: OGGI, ora: '10:30', durataMin: 30 });
    const scaduta = attivita({ titolo: 'scaduta', scadenza: '2026-11-27', pianificataIl: '2026-12-04', ora: '09:00', durataMin: 30 });
    const g = vistaAgenda([dati({ attivita: [a1, a2, scaduta] })], giornata(), 'oggi', 'lavoro').giorni[0];
    expect(g.blocchi.map((b) => `${b.titolo} ${b.corsia}/${b.corsie}`)).toEqual(['prima 0/2', 'seconda 1/2']);
    expect(g.senzaOra.map((a) => `${a.titolo} ${a.tipo}`)).toEqual(['scaduta scaduta']);
  });

  it('Settimana: sette giorni da oggi; nel fine settimana e nei festivi niente fasce libere, la festa ha il nome', () => {
    const venerdi = '2026-12-04';
    const v = vistaAgenda([dati({}), dati({ contesto: 'personale' })], giornata(venerdi, `${venerdi}T07:00:00Z`), 'settimana', 'lavoro');
    expect(v.giorni.map((g) => g.data)).toEqual(['2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10']);
    expect(v.giorni.map((g) => g.liberi.length)).toEqual([1, 0, 0, 1, 0, 1, 1]);
    expect(v.giorni.map((g) => g.weekend)).toEqual([false, true, true, false, false, false, false]);
    expect(v.giorni[4].festa).toBe('Immacolata');
    // Oggi (alle 8 di Roma) le fasce partono dall'inizio dell'orario.
    expect(testo(v.giorni[0].liberi)).toEqual(['09:00–18:00']);
  });

  it('nei giorni di ferie niente fasce libere', () => {
    const g: Giornata = { ...giornata(), imp: { ...IMPOSTAZIONI_PREDEFINITE, ferie: ['2026-12-02'] } };
    const v = vistaAgenda([dati({})], g, 'settimana', 'lavoro');
    expect(v.giorni[1]).toMatchObject({ data: '2026-12-02', ferie: true, lavorativo: false, liberi: [] });
  });

  it('Domani di venerdì nel Lavoro è lunedì: del Lavoro anche il fine settimana in mezzo, del Personale solo lunedì', () => {
    const venerdi = '2026-12-04';
    const sabatoLavoro = attivita({ titolo: 'sabato lavoro', pianificataIl: '2026-12-05' });
    const lunedi = attivita({ titolo: 'lunedì lavoro', pianificataIl: '2026-12-07', ora: '09:00', durataMin: 30 });
    const sabatoCasa = attivita({ titolo: 'sabato casa', contesto: 'personale', pianificataIl: '2026-12-05' });
    const lunediCasa = attivita({ titolo: 'lunedì casa', contesto: 'personale', pianificataIl: '2026-12-07' });
    const v = vistaAgenda([dati({ attivita: [sabatoLavoro, lunedi] }), dati({ contesto: 'personale', attivita: [sabatoCasa, lunediCasa] })],
      giornata(venerdi, `${venerdi}T07:00:00Z`), 'domani', 'lavoro');
    expect(v.domani).toBe('2026-12-07');
    expect(v.giorni.map((g) => g.data)).toEqual(['2026-12-07']);
    expect(v.giorni[0].blocchi.map((b) => b.titolo)).toEqual(['lunedì lavoro']);
    expect(v.giorni[0].senzaOra.map((a) => a.titolo).sort()).toEqual(['lunedì casa', 'sabato lavoro']);
    // Fuori da Oggi le fasce partono dall'inizio dell'orario.
    expect(testo(v.giorni[0].liberi)).toEqual(['09:30–18:00']);
  });

  it('la griglia si allarga a un\'attività fuori dalle 8–19', () => {
    const sera = attivita({ titolo: 'sera', pianificataIl: OGGI, ora: '19:30', durataMin: 60 });
    expect(vistaAgenda([dati({ attivita: [sera], schede: [scheda()] })], giornata(), 'oggi', 'lavoro').griglia).toEqual({ dalle: 8, alle: 21 });
  });
});
