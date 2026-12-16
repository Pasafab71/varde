import { describe, it, expect } from 'vitest';
import { giorniLavorativiFra } from './calendario';
import { cardInCorso, inUnGiorno, schedaFerma } from './inCorso';
import { IMPOSTAZIONI_PREDEFINITE } from './impostazioni';
import { vistaBarra, vistaInCorso, vistaRevisione, vistaUnGiorno, type DatiContesto } from './risposte';
import { attivita, scheda } from './test/fixture';

const OGGI = '2026-11-17'; // martedì
const g = { oggi: OGGI, imp: IMPOSTAZIONI_PREDEFINITE, fuso: 'Europe/Rome' };

describe('giorni lavorativi fra due date', () => {
  it('conta i lavorativi dopo la prima fino alla seconda compresa', () => {
    expect(giorniLavorativiFra('2026-11-12', '2026-11-17')).toBe(3); // ven, lun, mar
    expect(giorniLavorativiFra(OGGI, OGGI)).toBe(0);
    expect(giorniLavorativiFra('2026-11-18', OGGI)).toBe(0);
  });
});

describe('scheda ferma', () => {
  it('in corso e non toccata da 3 giorni lavorativi: ferma da N', () => {
    // Toccata giovedì 12 alle 18 di Roma: venerdì, lunedì e martedì fanno 3.
    expect(schedaFerma(scheda({ stato: 'in_corso', toccataAt: '2026-11-12T17:00:00Z' }), OGGI, 3)).toBe(3);
    expect(schedaFerma(scheda({ stato: 'in_corso', toccataAt: '2026-11-13T17:00:00Z' }), OGGI, 3)).toBeNull();
  });
  it('il weekend non conta nel Lavoro, nel Personale sì', () => {
    const toccata = '2026-11-13T17:00:00Z'; // venerdì
    expect(schedaFerma(scheda({ stato: 'in_corso', toccataAt: toccata }), OGGI, 3)).toBeNull();
    expect(schedaFerma(scheda({ stato: 'in_corso', toccataAt: toccata, contesto: 'personale' }), OGGI, 3)).toBe(4);
  });
  it('solo le schede in corso possono essere ferme', () => {
    expect(schedaFerma(scheda({ stato: 'attiva', toccataAt: '2026-11-01T09:00:00Z' }), OGGI, 3)).toBeNull();
  });
});

describe('card In corso', () => {
  it('prossima azione, punto di ripresa, avanzamento e ferma', () => {
    const s = scheda({ titolo: 'Offerta Nimbo', stato: 'in_corso', toccataAt: '2026-11-17T08:00:00Z', ripresaTesto: 'Bozza fino al capitolo 4.', ripresaAutore: 'claude', ripresaAt: '2026-11-17T07:00:00Z' });
    const a1 = attivita({ schedaId: s.id, ordine: 0, stato: 'fatta' });
    const a2 = attivita({ schedaId: s.id, ordine: 1, titolo: 'Far visionare la bozza' });
    const a3 = attivita({ schedaId: s.id, ordine: 2, stato: 'un_giorno' });
    expect(cardInCorso(s, [a1, a2, a3], OGGI, 3)).toMatchObject({
      titolo: 'Offerta Nimbo', prossimaAzione: { id: a2.id, titolo: 'Far visionare la bozza', attesa: null, risposta: false },
      ripresa: { testo: 'Bozza fino al capitolo 4.', autore: 'claude' }, fermaDa: null, fatte: 1, totale: 2,
    });
  });
  it('la prossima azione in attesa di una risposta lo dice, e dice se la risposta è arrivata', () => {
    const s = scheda({ titolo: 'Offerta rinnovo', stato: 'in_corso', toccataAt: '2026-11-17T08:00:00Z' });
    const mail = attivita({ schedaId: s.id, ordine: 0, titolo: 'Mail a Legal', personaId: 'legal', tipoAttesa: 'risposta', delegataIl: '2026-11-16', sollecitoIl: '2026-11-19' });
    const dopo = attivita({ schedaId: s.id, ordine: 1, titolo: 'Mail a Matteo' });
    expect(cardInCorso(s, [mail, dopo], OGGI, 3).prossimaAzione).toEqual({ id: mail.id, titolo: 'Mail a Legal', attesa: 'risposta', risposta: false });
    const arrivata = { ...mail, rispostaArrivataAt: '2026-11-17T09:00:00Z' };
    expect(cardInCorso(s, [arrivata, dopo], OGGI, 3).prossimaAzione).toMatchObject({ attesa: 'risposta', risposta: true });
  });
  it('oltre 6 schede in corso l\'avviso si accende', () => {
    const schede = Array.from({ length: 7 }, () => scheda({ stato: 'in_corso' }));
    const dati: DatiContesto = { contesto: 'lavoro', aree: [], schede, attivita: [], persone: [], ricorrenze: [], voci: [], progetti: [], riunioni: [], serie: [] };
    expect(vistaInCorso(dati, g).avviso).toBe(true);
    expect(vistaInCorso({ ...dati, schede: schede.slice(0, 6) }, g).avviso).toBe(false);
  });
});

describe('Un giorno', () => {
  it('mettere in un giorno toglie data e Prima di tutto', () => {
    expect(inUnGiorno('2027-01-04')).toEqual({ stato: 'un_giorno', riguardaIl: '2027-01-04', pianificataIl: null, primaDiTutto: null, primaDiTuttoIl: null, ora: null, durataMin: null });
  });

  const offerta = scheda({ titolo: 'Offerta', stato: 'in_corso' });
  const ferma = scheda({ titolo: 'Sito nuovo', stato: 'un_giorno', riguardaIl: '2027-01-01' });
  const chiusa = scheda({ titolo: 'Vecchia', stato: 'chiusa' });
  const dati: DatiContesto = {
    contesto: 'lavoro', aree: [], schede: [offerta, ferma, chiusa], persone: [], ricorrenze: [], voci: [], progetti: [], riunioni: [], serie: [],
    attivita: [
      attivita({ titolo: 'Versione in inglese', schedaId: offerta.id, stato: 'un_giorno' }),
      attivita({ titolo: 'Corso di tedesco', stato: 'un_giorno', riguardaIl: '2026-12-01' }),
      attivita({ titolo: 'In una chiusa', schedaId: chiusa.id, stato: 'un_giorno' }),
      attivita({ titolo: 'Dentro la scheda ferma', schedaId: ferma.id }),
    ],
  };

  it('la vista Un giorno: le schede e le attività, prima quelle con la data più vicina', () => {
    const v = vistaUnGiorno(dati, g);
    expect(v.schede.map((s) => [s.titolo, s.aperte])).toEqual([['Sito nuovo', 1]]);
    expect(v.attivita.map((a) => a.titolo)).toEqual(['Corso di tedesco', 'Versione in inglese']);
  });

  it('la barra: le schede in corso in cima al loro gruppo, poi le attive, e il conteggio di Un giorno', () => {
    const b = vistaBarra({ ...dati, schede: [...dati.schede, scheda({ titolo: 'Attiva' })] }, g);
    expect(b.inCorso.map((s) => s.titolo)).toEqual(['Offerta']);
    expect(b.gruppi.flatMap((x) => x.schede.map((s) => [s.titolo, s.inCorso]))).toEqual([['Offerta', true], ['Attiva', false]]);
    expect(b.conteggi.unGiorno).toBe(3);
  });
});

describe('Revisione settimanale', () => {
  it('schede ferme, deleghe senza risposta oltre il sollecito, rinviate 5 volte o più, Un giorno', () => {
    const ferma = scheda({ titolo: 'Analisi CR', stato: 'in_corso', toccataAt: '2026-11-11T09:00:00Z' });
    const viva = scheda({ titolo: 'Fjorden', stato: 'in_corso', toccataAt: '2026-11-17T08:00:00Z' });
    const dati: DatiContesto = {
      contesto: 'lavoro', aree: [], schede: [ferma, viva], persone: [], ricorrenze: [], voci: [], progetti: [], riunioni: [], serie: [],
      attivita: [
        attivita({ titolo: 'Capitolato', personaId: 'p', delegataIl: '2026-11-10', sollecitoIl: '2026-11-13' }),
        attivita({ titolo: 'Con risposta', personaId: 'p', delegataIl: '2026-11-10', sollecitoIl: '2026-11-13', rispostaArrivataAt: '2026-11-16T09:00:00Z' }),
        attivita({ titolo: 'Sollecito oggi', personaId: 'p', delegataIl: '2026-11-12', sollecitoIl: OGGI }),
        attivita({ titolo: 'Verbale', pianificataIl: OGGI, rinvii: 6 }),
        attivita({ titolo: 'Note', pianificataIl: OGGI, rinvii: 5 }),
        attivita({ titolo: 'Poche', pianificataIl: OGGI, rinvii: 4 }),
        attivita({ titolo: 'Un giorno', stato: 'un_giorno' }),
      ],
    };
    const v = vistaRevisione(dati, g);
    expect(v.ferme.map((s) => [s.titolo, s.fermaDa])).toEqual([['Analisi CR', 4]]);
    expect(v.deleghe.map((a) => a.titolo)).toEqual(['Capitolato']);
    expect(v.rinviate.map((a) => a.titolo)).toEqual(['Verbale', 'Note']);
    expect(v.unGiorno.attivita.map((a) => a.titolo)).toEqual(['Un giorno']);
  });
});
