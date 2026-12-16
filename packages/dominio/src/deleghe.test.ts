import { describe, it, expect } from 'vitest';
import {
  aspettaRisposta, delega, deleghePerSollecito, ripresaInCarico, rispostaArrivata, sollecitato, sollecitoDovuto, sollecitoPredefinito, statoDelega,
} from './deleghe';
import { rinvioNotturno } from './attivita';
import { gruppiUrgenza, sezioniOggi } from './viste';
import { vistaInAttesa, type DatiContesto } from './risposte';
import { IMPOSTAZIONI_PREDEFINITE } from './impostazioni';
import { attivita, scheda } from './test/fixture';

const OGGI = '2026-11-17'; // martedì

describe('sollecito predefinito', () => {
  it('nel Lavoro: 3 giorni lavorativi dopo la delega (giovedì 12 → martedì 17)', () => {
    expect(sollecitoPredefinito('2026-11-12', 'lavoro', 3)).toBe('2026-11-17');
  });
  it('salta i festivi e le ferie', () => {
    // Martedì 6 gennaio è l'Epifania: da venerdì 2 gennaio 2026, 3 lavorativi portano a giovedì 8.
    expect(sollecitoPredefinito('2026-01-02', 'lavoro', 3)).toBe('2026-01-08');
    expect(sollecitoPredefinito('2026-11-12', 'lavoro', 3, ['2026-11-16'])).toBe('2026-11-18');
  });
  it('nel Personale: giorni di calendario', () => {
    expect(sollecitoPredefinito('2026-11-12', 'personale', 3)).toBe('2026-11-15');
  });
});

describe('stato di una delega', () => {
  it('risposta arrivata, con il giorno a Roma', () => {
    expect(statoDelega({ delegataIl: '2026-11-12', sollecitoIl: OGGI, rispostaArrivataAt: '2026-11-16T23:30:00Z' }, OGGI))
      .toEqual({ tipo: 'risposta', il: '2026-11-17' });
  });
  it('sollecito oggi o passato senza risposta: nessuna risposta da N giorni, contati dalla delega', () => {
    expect(statoDelega({ delegataIl: '2026-11-11', sollecitoIl: OGGI, rispostaArrivataAt: null }, OGGI)).toEqual({ tipo: 'nessuna-risposta', giorni: 6 });
  });
  it('sollecito più avanti: in attesa da N giorni', () => {
    expect(statoDelega({ delegataIl: '2026-11-16', sollecitoIl: '2026-11-19', rispostaArrivataAt: null }, OGGI)).toEqual({ tipo: 'in-attesa', giorni: 1 });
  });
});

describe('comandi della delega', () => {
  it('delegare toglie la data pianificata e Prima di tutto, e segna il giorno', () => {
    const a = attivita({ pianificataIl: OGGI, primaDiTutto: 1, primaDiTuttoIl: OGGI });
    expect(delega(a, { personaId: 'p1', canale: 'mail', sollecitoIl: '2026-11-20' }, OGGI)).toEqual({
      personaId: 'p1', tipoAttesa: 'delega', delegataIl: OGGI, canale: 'mail', sollecitoIl: '2026-11-20', pianificataIl: null, primaDiTutto: null, primaDiTuttoIl: null,
      ora: null, durataMin: null,
    });
  });
  it('cambiare solo il sollecito non sposta la data della delega; cambiare persona sì', () => {
    const a = attivita({ personaId: 'p1', delegataIl: '2026-11-12' });
    expect(delega(a, { personaId: 'p1', canale: null, sollecitoIl: '2026-11-20' }, OGGI).delegataIl).toBe('2026-11-12');
    expect(delega(a, { personaId: 'p2', canale: null, sollecitoIl: '2026-11-20' }, OGGI).delegataIl).toBe(OGGI);
  });
  it('Sollecitato porta avanti il sollecito da oggi e dimentica la risposta vecchia', () => {
    expect(sollecitato('lavoro', OGGI, 3)).toEqual({ sollecitoIl: '2026-11-20', rispostaArrivataAt: null, ora: null, durataMin: null });
  });
  it('Ripresa in carico toglie la delega e pianifica per oggi', () => {
    expect(ripresaInCarico(OGGI)).toEqual({
      personaId: null, tipoAttesa: 'delega', delegataIl: null, canale: null, sollecitoIl: null, rispostaArrivataAt: null, pianificataIl: OGGI,
      ora: null, durataMin: null,
    });
  });
  it('un sollecito spostato toglie l\'ora; cambiare solo il canale la tiene', () => {
    const a = attivita({ personaId: 'p1', delegataIl: '2026-11-12', sollecitoIl: '2026-11-20', ora: '15:00', durataMin: 45 });
    expect(delega(a, { personaId: 'p1', canale: 'teams', sollecitoIl: '2026-11-20' }, OGGI)).toMatchObject({ ora: '15:00', durataMin: 45 });
    expect(delega(a, { personaId: 'p1', canale: 'teams', sollecitoIl: '2026-11-23' }, OGGI)).toMatchObject({ ora: null, durataMin: null });
  });
  it('la risposta arrivata porta il sollecito a oggi, se era più avanti', () => {
    expect(rispostaArrivata({ sollecitoIl: '2026-11-20' }, '2026-11-17T08:00:00Z', OGGI))
      .toEqual({ rispostaArrivataAt: '2026-11-17T08:00:00Z', sollecitoIl: OGGI, ora: null, durataMin: null });
    expect(rispostaArrivata({ sollecitoIl: '2026-11-13' }, '2026-11-17T08:00:00Z', OGGI).sollecitoIl).toBe('2026-11-13');
  });
});

describe('in attesa di una risposta', () => {
  it('Metti in attesa: come una delega, con il tipo «risposta»', () => {
    const a = attivita({ titolo: 'Mail a Legal', pianificataIl: OGGI, primaDiTutto: 2, primaDiTuttoIl: OGGI });
    const r = delega(a, { personaId: 'legal', canale: 'mail', sollecitoIl: '2026-11-20', tipo: 'risposta' }, OGGI);
    expect(r).toEqual({
      personaId: 'legal', tipoAttesa: 'risposta', delegataIl: OGGI, canale: 'mail', sollecitoIl: '2026-11-20', pianificataIl: null, primaDiTutto: null, primaDiTuttoIl: null,
      ora: null, durataMin: null,
    });
    expect(aspettaRisposta({ ...a, ...r })).toBe(true);
  });
  it('una delega non aspetta una risposta, e nemmeno un\'attività senza persona', () => {
    expect(aspettaRisposta(attivita({ personaId: 'p1', tipoAttesa: 'delega' }))).toBe(false);
    expect(aspettaRisposta(attivita({ personaId: null, tipoAttesa: 'risposta' }))).toBe(false);
  });
  it('modificare l\'attesa senza dire il tipo lo tiene, e tiene il giorno', () => {
    const a = attivita({ personaId: 'legal', tipoAttesa: 'risposta', delegataIl: '2026-11-12' });
    const r = delega(a, { personaId: 'legal', canale: 'teams', sollecitoIl: '2026-11-24' }, OGGI);
    expect(r.tipoAttesa).toBe('risposta');
    expect(r.delegataIl).toBe('2026-11-12');
  });
  it('da attesa a delega cambia il giorno: è un\'altra cosa che si aspetta', () => {
    const a = attivita({ personaId: 'legal', tipoAttesa: 'risposta', delegataIl: '2026-11-12' });
    const r = delega(a, { personaId: 'legal', canale: null, sollecitoIl: '2026-11-24', tipo: 'delega' }, OGGI);
    expect(r).toMatchObject({ tipoAttesa: 'delega', delegataIl: OGGI });
  });
  it('un task in attesa resta la prossima azione, e sta fra i Solleciti alla data', () => {
    const s = scheda({ id: 's1', modalita: 'sequenziale' });
    const mail = attivita({ schedaId: 's1', ordine: 0, titolo: 'Mail a Legal', personaId: 'legal', tipoAttesa: 'risposta', delegataIl: '2026-11-14', sollecitoIl: OGGI });
    const dopo = attivita({ schedaId: 's1', ordine: 1, titolo: 'Mail a Matteo', pianificataIl: OGGI });
    const o = sezioniOggi([mail, dopo], [s], OGGI);
    expect(o.solleciti.map((a) => a.titolo)).toEqual(['Mail a Legal']);
    expect(o.daFareOggi).toEqual([]);
  });
});

describe('le deleghe nelle viste', () => {
  const marco = attivita({ titolo: 'Dati di consumo', personaId: 'p1', delegataIl: '2026-11-12', sollecitoIl: OGGI, rispostaArrivataAt: '2026-11-16T16:05:00Z' });
  const giulia = attivita({ titolo: 'Capitolato', personaId: 'p2', delegataIl: '2026-11-11', sollecitoIl: '2026-11-16' });
  const luca = attivita({ titolo: 'Test di regressione', personaId: 'p3', delegataIl: '2026-11-13', sollecitoIl: '2026-11-23', pianificataIl: '2026-11-10' });

  it('Oggi: le deleghe da sollecitare stanno in Solleciti, prima quelle con la risposta', () => {
    const s = sezioniOggi([giulia, marco, luca], [], OGGI);
    expect(s.solleciti.map((a) => a.titolo)).toEqual(['Dati di consumo', 'Capitolato']);
    // Una delegata con il sollecito più avanti non compare, anche se ha una data pianificata vecchia.
    expect(s.daFareOggi).toEqual([]);
  });

  it('Tutte: le deleghe da sollecitare nel loro gruppo; le altre fra le pianificate, alla data del sollecito', () => {
    const pianificata = attivita({ titolo: 'Mia di sabato', pianificataIl: '2026-11-21' });
    const gruppi = Object.fromEntries(gruppiUrgenza([marco, giulia, luca, pianificata], [], OGGI).map((g) => [g.chiave, g.attivita.map((a) => a.titolo)]));
    expect(gruppi.solleciti).toEqual(['Capitolato', 'Dati di consumo']);
    expect(gruppi.pianificate).toEqual(['Mia di sabato', 'Test di regressione']);
  });

  it('il rinvio notturno non tocca le delegate', () => {
    expect(rinvioNotturno([luca], OGGI).rinviate).toEqual([]);
  });

  it('sollecito dovuto solo per le aperte', () => {
    expect(sollecitoDovuto(giulia, OGGI)).toBe(true);
    expect(sollecitoDovuto({ ...giulia, stato: 'fatta' }, OGGI)).toBe(false);
    expect(sollecitoDovuto(luca, OGGI)).toBe(false);
  });

  it('In attesa: per persona (default), per scheda, per data di sollecito', () => {
    const release = scheda({ titolo: 'Release 3.2', modalita: 'parallela' });
    const ferma = scheda({ titolo: 'Ferma', stato: 'un_giorno' });
    const nascosta = attivita({ titolo: 'In una scheda in un giorno', schedaId: ferma.id, personaId: 'p1', delegataIl: OGGI, sollecitoIl: '2026-11-20' });
    const lucaInScheda = { ...luca, schedaId: release.id };
    const dati: DatiContesto = {
      contesto: 'lavoro', aree: [], schede: [release, ferma],
      attivita: [marco, giulia, lucaInScheda, nascosta, attivita({ titolo: 'Non delegata' })],
      persone: [{ id: 'p1', nome: 'Marco Bianchi', email: [] }, { id: 'p2', nome: 'Giulia Verdi', email: [] }, { id: 'p3', nome: 'Luca Ferro', email: [] }],
      ricorrenze: [], voci: [], progetti: [], riunioni: [], serie: [],
    };
    const g = { oggi: OGGI, imp: IMPOSTAZIONI_PREDEFINITE, fuso: 'Europe/Rome' };
    const titoli = (v: ReturnType<typeof vistaInAttesa>) => v.gruppi.map((x) => `${x.titolo}: ${x.attivita.map((a) => a.titolo).join(', ')}`);
    expect(titoli(vistaInAttesa(dati, g))).toEqual(['Giulia Verdi: Capitolato', 'Luca Ferro: Test di regressione', 'Marco Bianchi: Dati di consumo']);
    expect(titoli(vistaInAttesa(dati, g, 'scheda'))).toEqual(['Release 3.2: Test di regressione', 'Fuori dalle attività: Capitolato, Dati di consumo']);
    expect(titoli(vistaInAttesa(dati, g, 'sollecito'))).toEqual(['Sollecito passato: Capitolato', 'Oggi: Dati di consumo', 'lun 23 nov: Test di regressione']);
    expect(vistaInAttesa(dati, g).totale).toBe(3);
  });

  it('le deleghe in ordine di sollecito', () => {
    expect(deleghePerSollecito([luca, marco, giulia]).map((a) => a.titolo)).toEqual(['Capitolato', 'Dati di consumo', 'Test di regressione']);
  });
});
