import { describe, it, expect } from 'vitest';
import { oraDaMinuti } from './attivita';
import {
  calendarioVecchio, contestoImpegno, impegniDaFotografia, nomeOrganizzatore, siPuoTogliere, toccaIGiorni, toltoDopoFotografia, trattoNelGiorno,
  type EventoCalendario, type Impegno,
} from './impegni';
import { IMPOSTAZIONI_PREDEFINITE } from './impostazioni';
import { vistaAgenda, type DatiContesto, type Giornata } from './risposte';
import { attivita } from './test/fixture';

// Martedì 1° dicembre 2026, ora solare: Roma è un'ora avanti rispetto all'UTC.
const OGGI = '2026-12-01';
const testo = (fasce: Array<{ dalle: number; alle: number }>) => fasce.map((f) => `${oraDaMinuti(f.dalle)}–${oraDaMinuti(f.alle)}`);

function evento(dati: Partial<EventoCalendario> & { id: string; inizio: string; fine: string }): EventoCalendario {
  return { tuttoIlGiorno: false, oggetto: null, luogo: null, stato: 'occupato', annullato: false, organizzatore: null, categorie: [], ...dati };
}
const impegno = (dati: Partial<EventoCalendario> & { id: string; inizio: string; fine: string }): Impegno => impegniDaFotografia([evento(dati)])[0];

describe('impegni dalla fotografia', () => {
  it('si scartano gli annullati e i liberi; Personale fra le categorie, senza badare alle maiuscole, fa un impegno personale', () => {
    const impegni = impegniDaFotografia([
      evento({ id: 'a', inizio: '2026-12-01T10:00:00+01:00', fine: '2026-12-01T11:00:00+01:00', oggetto: 'SAL Progetto Gaia', categorie: ['Nordlab'] }),
      evento({ id: 'b', inizio: '2026-12-01T12:00:00+01:00', fine: '2026-12-01T13:00:00+01:00', annullato: true }),
      evento({ id: 'c', inizio: '2026-12-01T14:00:00+01:00', fine: '2026-12-01T15:00:00+01:00', stato: 'libero' }),
      evento({ id: 'd', inizio: '2026-12-01T16:00:00+01:00', fine: '2026-12-01T16:30:00+01:00', oggetto: 'Veterinario', categorie: ['PERSONALE'] }),
    ]);
    expect(impegni.map((i) => `${i.id} ${i.contesto}`)).toEqual(['a lavoro', 'd personale']);
    expect(contestoImpegno(['Rossa', ' personale '])).toBe('personale');
    expect(contestoImpegno([])).toBe('lavoro');
  });
});

describe('il tratto di un impegno nel giorno di Roma', () => {
  it('all\'ora di Roma, qualunque fuso abbia l\'istante', () => {
    expect(trattoNelGiorno({ inizio: '2026-12-01T09:00:00Z', fine: '2026-12-01T10:30:00Z', tuttoIlGiorno: false }, OGGI)).toEqual({ dalle: 600, alle: 690 });
    expect(trattoNelGiorno({ inizio: '2026-12-01T10:00:00+01:00', fine: '2026-12-01T11:00:00+01:00', tuttoIlGiorno: false }, '2026-12-02')).toBeNull();
  });

  it('a cavallo della mezzanotte: un tratto in ciascuno dei due giorni', () => {
    const notte = { inizio: '2026-12-01T22:00:00+01:00', fine: '2026-12-02T02:00:00+01:00', tuttoIlGiorno: false };
    expect(trattoNelGiorno(notte, OGGI)).toEqual({ dalle: 22 * 60, alle: 24 * 60 });
    expect(trattoNelGiorno(notte, '2026-12-02')).toEqual({ dalle: 0, alle: 120 });
  });

  it('tutto il giorno: il giorno intero, anche per più giorni; non il giorno della mezzanotte finale', () => {
    const due = { inizio: '2026-12-01T00:00:00+01:00', fine: '2026-12-03T00:00:00+01:00', tuttoIlGiorno: true };
    expect(trattoNelGiorno(due, OGGI)).toEqual({ dalle: 0, alle: 1440 });
    expect(trattoNelGiorno(due, '2026-12-02')).toEqual({ dalle: 0, alle: 1440 });
    expect(trattoNelGiorno(due, '2026-12-03')).toBeNull();
  });
});

describe('i giorni che un impegno tocca, per la lettura del calendario', () => {
  it('un impegno tocca il suo giorno di Roma, anche se in UTC è il giorno prima', () => {
    const presto = { inizio: '2026-12-01T23:30:00Z', fine: '2026-12-02T00:15:00Z', tuttoIlGiorno: false }; // 0:30–1:15 del 2 a Roma
    expect(toccaIGiorni(presto, OGGI, OGGI)).toBe(false);
    expect(toccaIGiorni(presto, '2026-12-02', '2026-12-02')).toBe(true);
  });

  it('a cavallo della mezzanotte tocca tutti e due i giorni', () => {
    const notte = { inizio: '2026-12-01T22:00:00+01:00', fine: '2026-12-02T02:00:00+01:00', tuttoIlGiorno: false };
    expect(toccaIGiorni(notte, OGGI, OGGI)).toBe(true);
    expect(toccaIGiorni(notte, '2026-12-02', '2026-12-02')).toBe(true);
    expect(toccaIGiorni(notte, '2026-12-03', '2026-12-05')).toBe(false);
  });

  it('uno che finisce a mezzanotte non tocca il giorno dopo; uno di tutto il giorno non tocca il giorno della sua mezzanotte finale', () => {
    expect(toccaIGiorni({ inizio: '2026-12-01T23:00:00+01:00', fine: '2026-12-02T00:00:00+01:00', tuttoIlGiorno: false }, '2026-12-02', '2026-12-02')).toBe(false);
    const due = { inizio: '2026-12-01T00:00:00+01:00', fine: '2026-12-03T00:00:00+01:00', tuttoIlGiorno: true };
    expect(toccaIGiorni(due, '2026-11-30', '2026-11-30')).toBe(false);
    expect(toccaIGiorni(due, '2026-12-02', '2026-12-10')).toBe(true);
    expect(toccaIGiorni(due, '2026-12-03', '2026-12-03')).toBe(false);
  });

  it('un intervallo rovesciato non tocca niente', () => {
    expect(toccaIGiorni({ inizio: '2026-12-01T10:00:00+01:00', fine: '2026-12-01T11:00:00+01:00', tuttoIlGiorno: false }, '2026-12-02', OGGI)).toBe(false);
  });
});

describe('impegni provvisori tolti dall\'Agenda', () => {
  it('si toglie solo un impegno provvisorio', () => {
    expect(siPuoTogliere({ stato: 'provvisorio' })).toBe(true);
    for (const stato of ['occupato', 'fuori_sede', 'altrove'] as const) expect(siPuoTogliere({ stato })).toBe(false);
  });

  it('il segno resta finché l\'impegno è provvisorio; accettato in Outlook, cade', () => {
    const tolto = '2026-12-02T09:00:00.000Z';
    expect(toltoDopoFotografia('provvisorio', tolto)).toBe(tolto);
    expect(toltoDopoFotografia('provvisorio', null)).toBeNull();
    expect(toltoDopoFotografia('occupato', tolto)).toBeNull();
    expect(toltoDopoFotografia('fuori_sede', tolto)).toBeNull();
  });

  it('le categorie restano sull\'impegno', () => {
    expect(impegno({ id: 'a', inizio: '2026-12-01T10:00:00+01:00', fine: '2026-12-01T11:00:00+01:00', categorie: ['Nordlab', 'Personale'] }).categorie)
      .toEqual(['Nordlab', 'Personale']);
  });
});

describe('fasce libere con gli impegni', () => {
  const giornata: Giornata = { oggi: OGGI, imp: IMPOSTAZIONI_PREDEFINITE, fuso: 'Europe/Rome', adesso: '2026-12-01T07:00:00Z' };
  const dati = (d: Partial<DatiContesto>): DatiContesto => ({ contesto: 'lavoro', aree: [], schede: [], attivita: [], persone: [], ricorrenze: [], voci: [], progetti: [], riunioni: [], serie: [], ...d });
  const liberiCon = (impegni: Impegno[], att: ReturnType<typeof attivita>[] = []) =>
    testo(vistaAgenda([dati({ attivita: att }), dati({ contesto: 'personale' })], giornata, 'oggi', 'lavoro', { impegni, stato: null, io: [] }).giorni[0].liberi);
  const ora = (o: string) => `2026-12-01T${o}:00+01:00`;

  it('un giorno senza impegni è libero per tutto l\'orario di lavoro', () => {
    expect(liberiCon([])).toEqual(['09:00–18:00']);
  });

  it('impegni sovrapposti, i provvisori compresi, e le attività con l\'ora', () => {
    expect(liberiCon([
      impegno({ id: 'stand', inizio: ora('09:00'), fine: ora('09:45'), stato: 'provvisorio' }),
      impegno({ id: 'corso', inizio: ora('10:00'), fine: ora('13:00') }),
      impegno({ id: 'spec', inizio: ora('15:30'), fine: ora('16:30') }),
      impegno({ id: 'avt', inizio: ora('15:30'), fine: ora('16:30'), stato: 'provvisorio' }),
      impegno({ id: 'status', inizio: ora('17:15'), fine: ora('18:00') }),
    ], [attivita({ pianificataIl: OGGI, ora: '14:00', durataMin: 45 })])).toEqual(['13:00–14:00', '14:45–15:30', '16:30–17:15']);
  });

  it('un impegno personale occupa anche le fasce del Lavoro', () => {
    expect(liberiCon([impegno({ id: 'vet', inizio: ora('09:00'), fine: ora('17:00'), categorie: ['Personale'] })])).toEqual(['17:00–18:00']);
  });

  it('un impegno di tutto il giorno occupa la giornata; «altrove» no, dice solo dove si lavora', () => {
    expect(liberiCon([impegno({ id: 'ferie', inizio: ora('00:00'), fine: '2026-12-02T00:00:00+01:00', tuttoIlGiorno: true, stato: 'fuori_sede' })])).toEqual([]);
    expect(liberiCon([impegno({ id: 'alfa', inizio: ora('00:00'), fine: '2026-12-02T00:00:00+01:00', tuttoIlGiorno: true, stato: 'altrove' })])).toEqual(['09:00–18:00']);
  });

  it('un impegno dalla sera prima che finisce alle 10 lascia libero dalle 10', () => {
    expect(liberiCon([impegno({ id: 'notte', inizio: '2026-11-30T22:00:00+01:00', fine: ora('10:00') })])).toEqual(['10:00–18:00']);
  });
});

describe('vista Agenda con gli impegni', () => {
  const giornata: Giornata = { oggi: OGGI, imp: IMPOSTAZIONI_PREDEFINITE, fuso: 'Europe/Rome', adesso: '2026-12-01T10:25:00Z' };
  const dati = (d: Partial<DatiContesto>): DatiContesto => ({ contesto: 'lavoro', aree: [], schede: [], attivita: [], persone: [], ricorrenze: [], voci: [], progetti: [], riunioni: [], serie: [], ...d });

  it('gli impegni nel loro giorno, chi organizza come si legge, quelli di tutto il giorno a parte, lo stato del calendario', () => {
    const domenica = { id: 'p1', nome: 'Donata Gatti', email: ['donata.gatti@nord.example'] };
    const impegni = impegniDaFotografia([
      evento({ id: 'sal', inizio: '2026-12-02T15:30:00+01:00', fine: '2026-12-02T16:30:00+01:00', oggetto: 'Spec - nuova metodologia', organizzatore: 'Donata.gatti@nord.example' }),
      evento({ id: 'status', inizio: '2026-12-01T17:15:00+01:00', fine: '2026-12-01T18:00:00+01:00', oggetto: 'Status Update Review', organizzatore: 'fabrizio@nord.example' }),
      evento({ id: 'corso', inizio: '2026-12-01T10:00:00+01:00', fine: '2026-12-01T13:00:00+01:00', oggetto: 'Corso NIS2', organizzatore: 'francesco@formazione.example' }),
      evento({ id: 'imm', inizio: '2026-12-03T00:00:00+01:00', fine: '2026-12-04T00:00:00+01:00', tuttoIlGiorno: true, oggetto: 'Fiera', stato: 'fuori_sede' }),
    ]);
    const v = vistaAgenda([dati({ persone: [domenica] }), dati({ contesto: 'personale', persone: [domenica] })], giornata, 'settimana', 'lavoro', {
      impegni, stato: { generato: '2026-12-01T10:15:00Z', ricevuto: '2026-12-01T10:16:00Z' }, io: ['Fabrizio@nord.example'],
    });
    expect(v.giorni[0].impegni.map((i) => `${oraDaMinuti(i.dalle)} ${i.oggetto} · ${i.organizzatore}`)).toEqual([
      '10:00 Corso NIS2 · francesco@formazione.example', '17:15 Status Update Review · tu',
    ]);
    expect(v.giorni[1].impegni.map((i) => i.organizzatore)).toEqual(['Donata Gatti']);
    expect(v.giorni[2].impegni).toEqual([]);
    expect(v.giorni[2].tuttoIlGiorno.map((i) => i.oggetto)).toEqual(['Fiera']);
    expect(v.giorni[2].liberi).toEqual([]);
    expect(v.calendario).toEqual({ generato: '2026-12-01T10:15:00Z', ricevuto: '2026-12-01T10:16:00Z', vecchio: false });
  });

  it('il calendario è vecchio dopo 2 ore dall\'ultima fotografia', () => {
    expect(calendarioVecchio({ generato: '2026-12-01T08:24:00Z', ricevuto: '2026-12-01T10:20:00Z' }, new Date('2026-12-01T10:25:00Z'))).toBe(true);
    expect(calendarioVecchio({ generato: '2026-12-01T08:26:00Z', ricevuto: '2026-12-01T08:26:00Z' }, new Date('2026-12-01T10:25:00Z'))).toBe(false);
    expect(calendarioVecchio(null, new Date())).toBe(false);
  });

  it('chi organizza: tu, una persona nota, o l\'indirizzo', () => {
    const persone = [{ nome: 'Luca Palmieri', email: ['l.palmieri@alfa.example'] }];
    expect(nomeOrganizzatore('L.Palmieri@Alfa.example', persone, new Set())).toBe('Luca Palmieri');
    expect(nomeOrganizzatore('fabrizio@nord.example', persone, new Set(['fabrizio@nord.example']))).toBe('tu');
    expect(nomeOrganizzatore('altro@x.it', persone, new Set())).toBe('altro@x.it');
    expect(nomeOrganizzatore(null, persone, new Set())).toBeNull();
  });

  it('chi organizza arriva anche come nome, come lo manda lo script del Mac', () => {
    const persone = [{ nome: 'Luca Palmieri', email: [] }];
    const io = new Set(['fabrizio.pasini@nord.example']);
    expect(nomeOrganizzatore('Fabrizio Pasini', persone, io)).toBe('tu');
    expect(nomeOrganizzatore('luca palmieri', persone, io)).toBe('Luca Palmieri');
    expect(nomeOrganizzatore('Donata Gatti', persone, io)).toBe('Donata Gatti');
  });
});
