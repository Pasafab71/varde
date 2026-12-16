// Ricorrenti e modelli sul database vero (`varde_test`). Martedì 17 novembre 2026, le 10 a Roma.
import { describe, it, expect } from 'vitest';
import { eseguiGiroNotturno } from '../job/giroNotturno';
import { provaSulDb, titoli } from '../test/prova';

const t = provaSulDb('2026-11-17T09:00:00Z');

describe('ricorrenti', () => {
  it('a data fissa: la prima occorrenza arriva alla sua data, una sola anche se la precedente è aperta', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const area = (await t.chiama('POST', '/aree', { contesto: 'lavoro', nome: 'Team' })).id;
    const { id } = await t.chiama('POST', '/ricorrenze', { contesto: 'lavoro', titolo: 'Aggiornare il piano settimanale', areaId: area, regola: 'fissa', giorniSettimana: [1] });
    let [r] = await t.chiama('GET', '/ricorrenze?contesto=lavoro');
    expect(r).toMatchObject({ id, prossimaIl: '2026-11-23', giorniSettimana: [1] });
    expect((await t.chiama('GET', '/viste/oggi?contesto=lavoro')).ricorrenti).toEqual([]);

    // Lunedì 23 il giro notturno la crea.
    await eseguiGiroNotturno(t.pg.db, new Date('2026-11-22T23:05:00Z'), 'Europe/Rome');
    t.vaiA('2026-11-23T09:00:00Z');
    let oggi = await t.chiama('GET', '/viste/oggi?contesto=lavoro');
    expect(titoli(oggi.ricorrenti)).toEqual(['Aggiornare il piano settimanale']);
    expect(oggi.ricorrenti[0]).toMatchObject({ origine: 'ricorrenza', pianificataIl: '2026-11-23', area: { nome: 'Team' }, ricorrenza: { regola: 'ogni lunedì' } });

    // Non fatta: il lunedì dopo non se ne crea una seconda, e quella resta del 23.
    await eseguiGiroNotturno(t.pg.db, new Date('2026-11-29T23:05:00Z'), 'Europe/Rome');
    t.vaiA('2026-11-30T09:00:00Z');
    oggi = await t.chiama('GET', '/viste/oggi?contesto=lavoro');
    expect(oggi.ricorrenti.map((a: { pianificataIl: string }) => a.pianificataIl)).toEqual(['2026-11-23']);
    [r] = await t.chiama('GET', '/ricorrenze?contesto=lavoro');
    expect(r.prossimaIl).toBe('2026-12-07');
  });

  it('dal completamento: la prossima si conta da quando l\'occorrenza è fatta', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await t.chiama('POST', '/ricorrenze', { contesto: 'lavoro', titolo: 'Verificare il lavoro di Gianni', regola: 'dal_completamento', intervalloGiorni: 4 });
    // Nasce subito, per oggi.
    const oggi = await t.chiama('GET', '/viste/oggi?contesto=lavoro');
    expect(titoli(oggi.ricorrenti)).toEqual(['Verificare il lavoro di Gianni']);
    await t.chiama('POST', `/attivita/${oggi.ricorrenti[0].id}/fatta`);
    const [r] = await t.chiama('GET', '/ricorrenze?contesto=lavoro');
    expect(r).toMatchObject({ ultimaFattaIl: '2026-11-17', prossimaIl: '2026-11-21' });
    // Il giro notturno del 21 crea la prossima.
    await eseguiGiroNotturno(t.pg.db, new Date('2026-11-20T23:05:00Z'), 'Europe/Rome');
    t.vaiA('2026-11-21T09:00:00Z');
    expect(titoli((await t.chiama('GET', '/viste/oggi?contesto=lavoro')).ricorrenti)).toEqual(['Verificare il lavoro di Gianni']);
  });

  it('le regole si controllano; eliminare la rende non attiva; la barra le elenca', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await t.chiama('POST', '/ricorrenze', { contesto: 'lavoro', titolo: 'X', regola: 'fissa', giorniSettimana: [] }, 400);
    await t.chiama('POST', '/ricorrenze', { contesto: 'lavoro', titolo: 'X', regola: 'dal_completamento', intervalloGiorni: 0 }, 400);
    const { id } = await t.chiama('POST', '/ricorrenze', { contesto: 'lavoro', titolo: 'Bolletta', regola: 'fissa', giornoMese: 5 });
    expect((await t.chiama('GET', '/viste/barra?contesto=lavoro')).ricorrenti).toEqual([{ id, titolo: 'Bolletta', regola: 'il 5 di ogni mese', prossimaIl: '2026-12-05' }]);
    await t.chiama('PATCH', `/ricorrenze/${id}`, { titolo: 'Pagare la bolletta' });
    expect((await t.chiama('GET', '/ricorrenze?contesto=lavoro'))[0].titolo).toBe('Pagare la bolletta');
    await t.chiama('PATCH', `/ricorrenze/${id}`, { attiva: false });
    expect(await t.chiama('GET', '/ricorrenze?contesto=lavoro')).toEqual([]);
  });
});

describe('modelli', () => {
  it('salva come modello e crea da modello con i segnaposto', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const s = (await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Offerta Nimbo', colore: '#2f68c4' })).id;
    for (const titolo of ['Preparare la bozza', 'Far visionare la bozza', 'Inviare a Nimbo']) {
      await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo, schedaId: s });
    }
    const { id: modello } = await t.chiama('POST', `/schede/${s}/salva-modello`, {
      nome: 'Offerta', titoloModello: 'Offerta {cliente}', passi: ['Preparare la bozza', 'Far visionare la bozza', 'Inviare a {cliente}'],
    });
    const modelli = await t.chiama('GET', '/modelli?contesto=lavoro');
    expect(modelli).toMatchObject([{ id: modello, nome: 'Offerta', titoloModello: 'Offerta {cliente}', modalita: 'sequenziale' }]);

    const { id: nuova } = await t.chiama('POST', '/schede/da-modello', { modelloId: modello, valori: { cliente: 'Cliente Beta' }, area: 'Clienti', scadenza: '2026-12-04', colore: '#c2410c' });
    const v = await t.chiama('GET', `/schede/${nuova}`);
    expect(v.scheda).toMatchObject({ titolo: 'Offerta Cliente Beta', scadenza: '2026-12-04', colore: '#c2410c' });
    expect(v.area.nome).toBe('Clienti');
    expect(titoli(v.attivita)).toEqual(['Preparare la bozza', 'Far visionare la bozza', 'Inviare a Cliente Beta']);

    await t.chiama('DELETE', `/modelli/${modello}`);
    expect(await t.chiama('GET', '/modelli?contesto=lavoro')).toEqual([]);
  });
});
