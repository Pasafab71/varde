import { describe, it, expect } from 'vitest';
import { apertaDaGiorni, attivitaVisibili, candidatePrimaDiTutto, gruppiUrgenza, sezioniOggi, statoScadenza } from './viste';
import { attivita, scheda } from './test/fixture';

const OGGI = '2026-11-17';

describe('attività visibili nelle viste generali', () => {
  it('di una scheda sequenziale compare solo la prossima azione, di una parallela tutte', () => {
    const seq = scheda({ modalita: 'sequenziale' });
    const par = scheda({ modalita: 'parallela' });
    const s1 = attivita({ schedaId: seq.id, ordine: 0, titolo: 'seq 1' });
    const s2 = attivita({ schedaId: seq.id, ordine: 1, titolo: 'seq 2' });
    const p1 = attivita({ schedaId: par.id, ordine: 0, titolo: 'par 1' });
    const p2 = attivita({ schedaId: par.id, ordine: 1, titolo: 'par 2' });
    const sciolta = attivita({ titolo: 'sciolta' });
    expect(attivitaVisibili([s1, s2, p1, p2, sciolta], [seq, par]).map((a) => a.titolo)).toEqual(['seq 1', 'par 1', 'par 2', 'sciolta']);
  });

  it('le attività di schede in un giorno o chiuse restano fuori, e così le non aperte', () => {
    const ferma = scheda({ stato: 'un_giorno', modalita: 'parallela' });
    const chiusa = scheda({ stato: 'chiusa', modalita: 'parallela' });
    expect(attivitaVisibili([
      attivita({ schedaId: ferma.id }), attivita({ schedaId: chiusa.id }),
      attivita({ stato: 'fatta' }), attivita({ stato: 'un_giorno' }), attivita({ stato: 'scartata' }),
    ], [ferma, chiusa])).toEqual([]);
  });
});

describe('sezioni di Oggi', () => {
  const offerta = scheda({ titolo: 'Offerta Nimbo' });
  const finalizzare = attivita({ titolo: 'Finalizzare la bozza dell\'offerta', schedaId: offerta.id, pianificataIl: OGGI, scadenza: '2026-11-20', primaDiTutto: 1, primaDiTuttoIl: OGGI });
  const passoDopo = attivita({ titolo: 'Mandare in firma', schedaId: offerta.id, ordine: 1, pianificataIl: OGGI });
  const rispondere = attivita({ titolo: 'Rispondere a Paolo Neri', pianificataIl: OGGI, primaDiTutto: 2, primaDiTuttoIl: OGGI });
  const verbale = attivita({ titolo: 'Inviare il verbale del SAL', pianificataIl: OGGI, scadenza: '2026-11-14', rinvii: 4 });
  const agenda = attivita({ titolo: 'Preparare l\'agenda', pianificataIl: OGGI });
  const indietro = attivita({ titolo: 'Rimasta a ieri', pianificataIl: '2026-11-16' });
  const domani = attivita({ titolo: 'Per domani', pianificataIl: '2026-11-18' });
  const sceltaIeri = attivita({ titolo: 'Scelta ieri', pianificataIl: OGGI, primaDiTutto: 1, primaDiTuttoIl: '2026-11-16' });
  const fattaStanotte = attivita({ titolo: 'Fatta a mezzanotte e mezza', stato: 'fatta', fattaAt: '2026-11-16T23:30:00Z' });
  const fattaIeri = attivita({ titolo: 'Fatta ieri', stato: 'fatta', fattaAt: '2026-11-16T18:00:00Z' });

  const s = sezioniOggi([finalizzare, passoDopo, rispondere, verbale, agenda, indietro, domani, sceltaIeri, fattaStanotte, fattaIeri], [offerta], OGGI);
  const titoli = (elenco: { titolo: string }[]) => elenco.map((a) => a.titolo);

  it('Prima di tutto: le scelte di oggi, nel loro ordine, con i posti liberi', () => {
    expect(titoli(s.primaDiTutto)).toEqual(['Finalizzare la bozza dell\'offerta', 'Rispondere a Paolo Neri']);
    expect(s.postiLiberi).toBe(1);
  });

  it('Scaduto: la scadenza passata, anche se l\'attività è pianificata per oggi', () => {
    expect(titoli(s.scaduto)).toEqual(['Inviare il verbale del SAL']);
  });

  it('Da fare oggi: pianificate per oggi o rimaste indietro, senza doppioni né passi nascosti', () => {
    expect(titoli(s.daFareOggi)).toEqual(['Rimasta a ieri', 'Preparare l\'agenda', 'Scelta ieri']);
  });

  it('Da fare oggi: anche quelle senza data pianificata che scadono oggi (26 novembre 2026)', () => {
    const scadeOggi = attivita({ titolo: 'Scade oggi, senza data' });
    const conData = attivita({ titolo: 'Scade oggi, pianificata dopo', pianificataIl: '2026-11-19' });
    const delegata = attivita({ titolo: 'Delegata, scade oggi', personaId: 'p', sollecitoIl: '2026-11-19' });
    const r = sezioniOggi([{ ...scadeOggi, scadenza: OGGI }, { ...conData, scadenza: OGGI }, { ...delegata, scadenza: OGGI }], [], OGGI);
    expect(titoli(r.daFareOggi)).toEqual(['Scade oggi, senza data']);
  });

  it('Fatte oggi: quelle segnate oggi a Roma, anche dopo la mezzanotte UTC', () => {
    expect(titoli(s.fatteOggi)).toEqual(['Fatta a mezzanotte e mezza']);
  });

  it('si possono mettere in Prima di tutto le attività di oggi non ancora scelte', () => {
    expect(titoli(candidatePrimaDiTutto(s))).toEqual(['Inviare il verbale del SAL', 'Rimasta a ieri', 'Preparare l\'agenda', 'Scelta ieri']);
  });

  it('una scelta segnata fatta esce da Prima di tutto', () => {
    const fatta = { ...rispondere, stato: 'fatta' as const, fattaAt: '2026-11-17T10:00:00Z' };
    const dopo = sezioniOggi([finalizzare, fatta], [offerta], OGGI);
    expect(titoli(dopo.primaDiTutto)).toEqual(['Finalizzare la bozza dell\'offerta']);
    expect(dopo.postiLiberi).toBe(2);
    expect(titoli(dopo.fatteOggi)).toEqual(['Rispondere a Paolo Neri']);
  });
});

describe('gruppi di urgenza', () => {
  const scaduta = attivita({ titolo: 'scaduta', scadenza: '2026-11-14', pianificataIl: OGGI });
  const vicinaOggi = attivita({ titolo: 'scade oggi', scadenza: OGGI });
  const vicina = attivita({ titolo: 'scade venerdì', scadenza: '2026-11-20', pianificataIl: OGGI });
  const lontana = attivita({ titolo: 'scade sabato, pianificata giovedì', scadenza: '2026-11-21', pianificataIl: '2026-11-19' });
  const pianificataOggi = attivita({ titolo: 'oggi', pianificataIl: OGGI });
  const vecchia = attivita({ titolo: 'aperta da tanto', creataAt: '2026-10-14T08:00:00Z' });
  const recente = attivita({ titolo: 'aperta da poco', creataAt: '2026-11-08T08:00:00Z' });

  const gruppi = gruppiUrgenza([recente, pianificataOggi, lontana, vicina, vicinaOggi, scaduta, vecchia], [], OGGI);
  const mappa = Object.fromEntries(gruppi.map((g) => [g.chiave, g.attivita.map((a) => a.titolo)]));

  it('l\'ordine dei gruppi è fisso', () => {
    expect(gruppi.map((g) => g.chiave)).toEqual(['scadute', 'in-scadenza', 'solleciti', 'pianificate', 'senza-data']);
  });

  it('ogni attività sta nel primo gruppo che la riguarda', () => {
    expect(mappa).toEqual({
      scadute: ['scaduta'],
      'in-scadenza': ['scade oggi', 'scade venerdì'],
      solleciti: [],
      pianificate: ['oggi', 'scade sabato, pianificata giovedì'],
      'senza-data': ['aperta da tanto', 'aperta da poco'],
    });
  });

  it('la soglia di scadenza si può cambiare', () => {
    const g = gruppiUrgenza([vicina], [], OGGI, 1);
    expect(g.find((x) => x.chiave === 'pianificate')?.attivita).toHaveLength(1);
  });

  it('«aperta da N giorni» conta i giorni di calendario a Roma', () => {
    expect(apertaDaGiorni(vecchia, OGGI)).toBe(34);
    expect(apertaDaGiorni({ creataAt: '2026-11-16T23:30:00Z' }, OGGI)).toBe(0);
  });

  it('lo stato della scadenza dice il colore del badge', () => {
    expect(statoScadenza('2026-11-14', OGGI)).toBe('scaduta');
    expect(statoScadenza(OGGI, OGGI)).toBe('vicina');
    expect(statoScadenza('2026-11-20', OGGI)).toBe('vicina');
    expect(statoScadenza('2026-11-21', OGGI)).toBe('lontana');
    expect(statoScadenza(null, OGGI)).toBeNull();
  });
});
