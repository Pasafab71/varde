// In corso, punto di ripresa, Un giorno e Revisione sul database vero (`varde_test`).
// Martedì 17 novembre 2026, le 10 a Roma.
import { describe, it, expect } from 'vitest';
import { provaSulDb, titoli } from '../test/prova';

const t = provaSulDb('2026-11-17T09:00:00Z');

const nuovaScheda = async (titolo: string, dati: Record<string, unknown> = {}) =>
  (await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo, colore: '#2f68c4', ...dati })).id as string;
const nuovaAttivita = async (dati: Record<string, unknown>) =>
  (await t.chiama('POST', '/attivita', { contesto: 'lavoro', ...dati })).id as string;

describe('In corso e punto di ripresa', () => {
  it('Metti in corso: la scheda passa in cima alla barra e nella striscia, con la prossima azione', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const s = await nuovaScheda('Offerta Nimbo');
    await nuovaScheda('Altra');
    await nuovaAttivita({ titolo: 'Far visionare la bozza', schedaId: s });
    await t.chiama('POST', `/schede/${s}/stato`, { stato: 'in_corso' });

    const barra = await t.chiama('GET', '/viste/barra?contesto=lavoro');
    expect(titoli(barra.inCorso)).toEqual(['Offerta Nimbo']);
    // Nell'elenco delle Aree la scheda in corso sta in cima al suo gruppo, segnata.
    expect(barra.gruppi.flatMap((g: { schede: { titolo: string; inCorso: boolean }[] }) => g.schede.map((x) => [x.titolo, x.inCorso])))
      .toEqual([['Offerta Nimbo', true], ['Altra', false]]);

    const striscia = await t.chiama('GET', '/viste/in-corso?contesto=lavoro');
    expect(striscia.schede[0]).toMatchObject({ titolo: 'Offerta Nimbo', prossimaAzione: { titolo: 'Far visionare la bozza' }, ripresa: null, fermaDa: null });
    await t.chiama('POST', `/schede/${s}/stato`, { stato: 'chiusa' }, 400);
  });

  it('il punto di ripresa si scrive con autore e ora, e tocca la scheda', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const s = await nuovaScheda('Offerta Nimbo');
    await t.chiama('POST', `/schede/${s}/stato`, { stato: 'in_corso' });
    // Cinque giorni lavorativi dopo, la scheda è ferma.
    t.vaiA('2026-11-24T09:00:00Z');
    let card = (await t.chiama('GET', '/viste/in-corso?contesto=lavoro')).schede[0];
    expect(card.fermaDa).toBe(5);
    await t.chiama('POST', `/schede/${s}/ripresa`, { testo: 'Bozza completa fino al capitolo 4.' });
    card = (await t.chiama('GET', '/viste/in-corso?contesto=lavoro')).schede[0];
    expect(card.ripresa).toEqual({ testo: 'Bozza completa fino al capitolo 4.', autore: 'tu', at: '2026-11-24T09:00:00.000Z' });
    expect(card.fermaDa).toBeNull();
  });

  it('la Revisione elenca le schede ferme e le attività rinviate 5 volte o più', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const s = await nuovaScheda('Analisi CR');
    await t.chiama('POST', `/schede/${s}/stato`, { stato: 'in_corso' });
    const verbale = await nuovaAttivita({ titolo: 'Verbale', pianificataIl: '2026-11-17' });
    await t.pg.pool.query('update attivita set rinvii = 6 where id = $1', [verbale]);
    t.vaiA('2026-11-23T09:00:00Z');
    const r = await t.chiama('GET', '/viste/revisione?contesto=lavoro');
    expect(r.ferme.map((x: { titolo: string; fermaDa: number }) => [x.titolo, x.fermaDa])).toEqual([['Analisi CR', 4]]);
    expect(titoli(r.rinviate)).toEqual(['Verbale']);
  });
});

describe('Un giorno', () => {
  it('un\'attività in un giorno esce da Oggi e da Prima di tutto, e si riattiva senza data', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const id = await nuovaAttivita({ titolo: 'Corso di tedesco', pianificataIl: '2026-11-17' });
    await t.chiama('POST', '/viste/oggi/prima-di-tutto', { contesto: 'lavoro', ids: [id] });
    await t.chiama('POST', `/attivita/${id}/un-giorno`, { riguardaIl: '2027-01-04' });
    const oggi = await t.chiama('GET', '/viste/oggi?contesto=lavoro');
    expect(oggi.primaDiTutto).toEqual([]);
    expect(oggi.daFareOggi).toEqual([]);
    const ug = await t.chiama('GET', '/viste/un-giorno?contesto=lavoro');
    expect(ug.attivita).toMatchObject([{ titolo: 'Corso di tedesco', riguardaIl: '2027-01-04' }]);
    expect((await t.chiama('GET', '/viste/barra?contesto=lavoro')).conteggi.unGiorno).toBe(1);

    await t.chiama('PATCH', `/attivita/${id}`, { riguardaIl: '2027-02-01' });
    expect((await t.chiama('GET', `/attivita/${id}`)).attivita.riguardaIl).toBe('2027-02-01');
    await t.chiama('POST', `/attivita/${id}/riapri`);
    expect((await t.chiama('GET', `/attivita/${id}`)).attivita).toMatchObject({ stato: 'aperta', riguardaIl: null, pianificataIl: null });
  });

  it('una scheda in un giorno toglie le sue attività dalle viste; Elimina scarta le aperte e la chiude', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const s = await nuovaScheda('Sito nuovo');
    await nuovaAttivita({ titolo: 'Scegliere il tema', schedaId: s, pianificataIl: '2026-11-17' });
    await t.chiama('POST', `/schede/${s}/stato`, { stato: 'un_giorno', riguardaIl: '2027-01-01' });
    expect((await t.chiama('GET', '/viste/oggi?contesto=lavoro')).daFareOggi).toEqual([]);
    const ug = await t.chiama('GET', '/viste/un-giorno?contesto=lavoro');
    expect(ug.schede).toMatchObject([{ titolo: 'Sito nuovo', riguardaIl: '2027-01-01', aperte: 1 }]);

    await t.chiama('POST', `/schede/${s}/scarta`);
    const v = await t.chiama('GET', `/schede/${s}`);
    expect(v.scheda.stato).toBe('chiusa');
    expect(v.attivita.map((a: { stato: string }) => a.stato)).toEqual(['scartata']);
    await t.chiama('POST', `/schede/${s}/riapri`);
    expect((await t.chiama('GET', `/schede/${s}`)).scheda).toMatchObject({ stato: 'attiva', riguardaIl: null });
  });
});
