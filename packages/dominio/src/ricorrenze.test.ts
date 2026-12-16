import { describe, it, expect } from 'vitest';
import {
  cadeIl, dopoCompletamento, giornoIso, occorrenzaDovuta, primaDataFissa, primaOccorrenza, prossimaDataFissa, regolaValida, testoRegola,
  type Ricorrenza,
} from './ricorrenze';
import { applicaSegnaposti, etichettaSegnaposto, segnapostiDi } from './modelli';
import { rinvioNotturno } from './attivita';
import { sezioniOggi } from './viste';
import { attivita } from './test/fixture';

const OGGI = '2026-11-17'; // martedì

const lunedi: Ricorrenza = {
  id: 'r1', contesto: 'lavoro', areaId: null, progettoId: null, titolo: 'Aggiornare il piano settimanale', regola: 'fissa',
  giorniSettimana: [1], giornoMese: null, intervalloGiorni: null, prossimaIl: '2026-11-16', ultimaFattaIl: null, attiva: true,
};
const verifica: Ricorrenza = {
  ...lunedi, id: 'r2', titolo: 'Verificare il lavoro di Gianni', regola: 'dal_completamento', giorniSettimana: null, intervalloGiorni: 4,
  prossimaIl: '2026-11-17', ultimaFattaIl: '2026-11-13',
};
const primoDelMese = { ...lunedi, giorniSettimana: null, giornoMese: 31 };

describe('date delle ricorrenze a data fissa', () => {
  it('i giorni della settimana da 1 (lunedì) a 7 (domenica)', () => {
    expect(giornoIso('2026-11-16')).toBe(1);
    expect(giornoIso('2026-11-22')).toBe(7);
  });
  it('ogni lunedì: la prima data da oggi e la successiva', () => {
    expect(primaDataFissa(lunedi, OGGI)).toBe('2026-11-23');
    expect(primaDataFissa(lunedi, '2026-11-16')).toBe('2026-11-16');
    expect(prossimaDataFissa(lunedi, '2026-11-16')).toBe('2026-11-23');
  });
  it('il 31 di ogni mese, nei mesi corti, vale l\'ultimo giorno', () => {
    expect(cadeIl(primoDelMese, '2026-11-30')).toBe(true);
    expect(prossimaDataFissa(primoDelMese, '2026-11-30')).toBe('2026-12-31');
    expect(prossimaDataFissa(primoDelMese, '2027-01-31')).toBe('2027-02-28');
  });
  it('la prima occorrenza: per le fisse la prima data da oggi, per quelle dal completamento oggi', () => {
    expect(primaOccorrenza(lunedi, OGGI)).toBe('2026-11-23');
    expect(primaOccorrenza(verifica, OGGI)).toBe(OGGI);
  });
});

describe('occorrenze dovute', () => {
  it('a data fissa: arriva alla sua data e la prossima va avanti', () => {
    expect(occorrenzaDovuta(lunedi, false, '2026-11-16')).toEqual({ crea: '2026-11-16', prossimaIl: '2026-11-23' });
  });
  it('a data fissa con la precedente ancora aperta: non se ne crea una seconda, ma la data va avanti', () => {
    expect(occorrenzaDovuta(lunedi, true, '2026-11-23')).toEqual({ crea: null, prossimaIl: '2026-11-30' });
  });
  it('a data fissa dopo giorni di API spenta: una sola, con l\'ultima data dovuta', () => {
    expect(occorrenzaDovuta(lunedi, false, '2026-12-02')).toEqual({ crea: '2026-11-30', prossimaIl: '2026-12-07' });
  });
  it('dal completamento: si crea alla data, e la prossima si decide quando viene fatta', () => {
    expect(occorrenzaDovuta(verifica, false, OGGI)).toEqual({ crea: OGGI, prossimaIl: null });
    expect(occorrenzaDovuta(verifica, true, OGGI)).toEqual({ crea: null, prossimaIl: null });
    expect(dopoCompletamento(verifica, '2026-11-18')).toEqual({ ultimaFattaIl: '2026-11-18', prossimaIl: '2026-11-22' });
  });
  it('prima della data, o sospesa, niente', () => {
    expect(occorrenzaDovuta({ ...lunedi, prossimaIl: '2026-11-23' }, false, OGGI)).toEqual({ crea: null, prossimaIl: null });
    expect(occorrenzaDovuta({ ...lunedi, attiva: false }, false, OGGI)).toEqual({ crea: null, prossimaIl: null });
  });
  it('fatta un\'occorrenza a data fissa, la prossima resta la sua', () => {
    expect(dopoCompletamento({ ...lunedi, prossimaIl: '2026-11-23' }, OGGI)).toEqual({ ultimaFattaIl: OGGI, prossimaIl: '2026-11-23' });
  });
});

describe('regole in parole e regole valide', () => {
  it('testo della regola', () => {
    expect(testoRegola(lunedi)).toBe('ogni lunedì');
    expect(testoRegola({ ...lunedi, giorniSettimana: [4, 1] })).toBe('ogni lunedì e giovedì');
    expect(testoRegola({ ...lunedi, giorniSettimana: [1, 3, 5] })).toBe('ogni lunedì, mercoledì e venerdì');
    expect(testoRegola({ ...lunedi, giorniSettimana: [1, 2, 3, 4, 5] })).toBe('ogni giorno lavorativo');
    expect(testoRegola({ ...lunedi, giorniSettimana: null, giornoMese: 1 })).toBe('il 1 di ogni mese');
    expect(testoRegola(verifica)).toBe('4 giorni dopo l\'ultima');
  });
  it('regole non valide', () => {
    expect(regolaValida({ ...lunedi, giorniSettimana: [] })).toBe('Scegli i giorni della settimana o il giorno del mese.');
    expect(regolaValida({ ...lunedi, giorniSettimana: [8] })).toBe('I giorni della settimana vanno da 1 a 7.');
    expect(regolaValida({ ...verifica, intervalloGiorni: 0 })).toBe('L\'intervallo va da 1 a 365 giorni.');
    expect(regolaValida(lunedi)).toBeNull();
  });
});

describe('le occorrenze nelle viste', () => {
  it('stanno in Ricorrenti, anche se rimaste indietro, e non in Da fare oggi', () => {
    const da = attivita({ titolo: 'Piano', ricorrenzaId: 'r1', pianificataIl: '2026-11-16', origine: 'ricorrenza' });
    const oggi = attivita({ titolo: 'Verifica', ricorrenzaId: 'r2', pianificataIl: OGGI, origine: 'ricorrenza' });
    const domani = attivita({ titolo: 'Domani', ricorrenzaId: 'r3', pianificataIl: '2026-11-18', origine: 'ricorrenza' });
    const s = sezioniOggi([oggi, da, domani], [], OGGI);
    expect(s.ricorrenti.map((a) => a.titolo)).toEqual(['Piano', 'Verifica']);
    expect(s.daFareOggi).toEqual([]);
  });
  it('il rinvio notturno non le sposta', () => {
    expect(rinvioNotturno([attivita({ ricorrenzaId: 'r1', pianificataIl: '2026-11-16' })], OGGI).rinviate).toEqual([]);
  });
});

describe('segnaposto dei modelli', () => {
  it('trova i segnaposto una volta, nell\'ordine', () => {
    expect(segnapostiDi(['Offerta {cliente}', 'Sentire {referente} di {cliente}', 'Inviare'])).toEqual(['cliente', 'referente']);
  });
  it('sostituisce i valori; un segnaposto senza valore resta', () => {
    expect(applicaSegnaposti('Offerta {cliente} per {anno}', { cliente: ' Nimbo ' })).toBe('Offerta Nimbo per {anno}');
  });
  it('l\'etichetta del campo', () => {
    expect(etichettaSegnaposto('cliente')).toBe('Cliente');
  });
});
