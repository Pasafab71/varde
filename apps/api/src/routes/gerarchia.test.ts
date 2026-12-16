// La gerarchia Area › Cartella › Progetto › Attività › Task sul database vero (`varde_test`), martedì
// 1° dicembre 2026, le 10 a Roma (docs/specifica-gerarchia.md). Nel codice l'attività è una «scheda» e
// il task un'«attività». Cartelle, progetti con cartella e scadenza, progetto spostato in un'altra Area,
// task spostato con «Dove», le trasformazioni, la migrazione delle riunioni e l'API di ingresso.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { CARTELLA_MIGRAZIONI } from '../db/client';
import { TOKEN_GIRO } from '../test/accesso';
import { provaSulDb, titoli } from '../test/prova';

const t = provaSulDb('2026-12-01T09:00:00Z');
const CLAUDE = { 'x-servizio-client-id': TOKEN_GIRO };
const colore = '#0ea5e9';

const area = async (nome: string) => (await t.chiama('POST', '/aree', { contesto: 'lavoro', nome })).id as string;
const progetto = async (areaId: string, nome: string, extra: Record<string, unknown> = {}) =>
  (await t.chiama('POST', '/progetti', { contesto: 'lavoro', areaId, nome, ...extra })).id as string;

describe('cartelle', () => {
  it('nascono con i progetti dentro, il nome è unico nell\'Area; eliminata, i progetti tornano nell\'Area', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const alfa = await area('Alfa');
    const disp = await progetto(alfa, 'Dispatching automatico');
    const sap = await progetto(alfa, 'Integrazione SAP');
    await progetto(alfa, 'Manutenzione 2026');
    const { id: gaia } = await t.chiama('POST', '/cartelle', { contesto: 'lavoro', areaId: alfa, nome: 'GAIA', progetti: [disp, sap] });
    await t.chiama('POST', '/cartelle', { contesto: 'lavoro', areaId: alfa, nome: 'gaia' }, 409);

    const v = await t.chiama('GET', `/viste/aree/${alfa}`);
    expect(v.cartelle.map((c: { nome: string; progetti: Array<{ nome: string }> }) => [c.nome, c.progetti.map((p) => p.nome)]))
      .toEqual([['GAIA', ['Dispatching automatico', 'Integrazione SAP']]]);
    expect(v.progetti.map((p: { nome: string }) => p.nome)).toEqual(['Manutenzione 2026']);

    // La barra: Area › cartella › progetto.
    const barra = await t.chiama('GET', '/viste/barra?contesto=lavoro');
    const gruppo = barra.gruppi.find((g: { area: { id: string } | null }) => g.area?.id === alfa);
    expect(gruppo.cartelle.map((c: { nome: string; progetti: Array<{ nome: string }> }) => [c.nome, c.progetti.map((p) => p.nome)]))
      .toEqual([['GAIA', ['Dispatching automatico', 'Integrazione SAP']]]);

    await t.chiama('PATCH', `/cartelle/${gaia}`, { nome: 'Progetto GAIA' });
    expect((await t.chiama('GET', `/viste/progetti/${disp}`)).percorso.map((p: { nome: string }) => p.nome)).toEqual(['Alfa', 'Progetto GAIA']);
    expect(await t.chiama('DELETE', `/cartelle/${gaia}`)).toEqual({ ok: true, progetti: 2 });
    const dopo = await t.chiama('GET', `/viste/aree/${alfa}`);
    expect(dopo.cartelle).toEqual([]);
    expect(dopo.progetti).toHaveLength(3);
  });

  it('la cartella di un progetto è della sua Area; «Modifica…» cambia cartella e scadenza', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const alfa = await area('Alfa');
    const avt = await area('AVT');
    const { id: gaia } = await t.chiama('POST', '/cartelle', { contesto: 'lavoro', areaId: alfa, nome: 'GAIA' });
    const { id: altra } = await t.chiama('POST', '/cartelle', { contesto: 'lavoro', areaId: avt, nome: 'Clienti' });
    const disp = await progetto(alfa, 'Dispatching automatico', { cartellaId: gaia, scadenza: '2027-01-31' });
    await t.chiama('PATCH', `/progetti/${disp}`, { cartellaId: altra }, 400);
    const v = await t.chiama('GET', `/viste/progetti/${disp}`);
    expect(v.progetto).toMatchObject({ cartella: { id: gaia, nome: 'GAIA' }, scadenza: '2027-01-31', creatoAt: '2026-12-01T09:00:00.000Z' });
    await t.chiama('PATCH', `/progetti/${disp}`, { cartellaId: null, scadenza: null });
    expect((await t.chiama('GET', `/viste/progetti/${disp}`)).progetto).toMatchObject({ cartella: null, scadenza: null });
  });
});

describe('spostamenti', () => {
  it('un progetto passa in un\'altra Area con attività, task, ricorrenti e riunioni', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const vecchia = await area('Alfa Progetto Gaia');
    const alfa = await area('Alfa');
    const { id: gaia } = await t.chiama('POST', '/cartelle', { contesto: 'lavoro', areaId: alfa, nome: 'GAIA' });
    const disp = await progetto(vecchia, 'Dispatching automatico');
    const piano = (await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Presentare piano progetto', area: 'Alfa Progetto Gaia', progettoId: disp, colore })).id;
    await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Inviare il piano', schedaId: piano });
    const task = (await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Aggiornare il budget', areaId: vecchia, progettoId: disp })).id;
    await t.chiama('POST', '/ingresso/riunione', {
      contesto: 'lavoro', chiave: 'r/1', titolo: 'Avvio', data: '2026-11-10', area: 'Alfa Progetto Gaia', progetto: 'Dispatching automatico', resoconto: '<p>x</p>',
    }, 200, CLAUDE);

    await t.chiama('PATCH', `/progetti/${disp}`, { areaId: alfa, cartellaId: gaia });
    const v = await t.chiama('GET', `/viste/progetti/${disp}`);
    expect(v.percorso.map((p: { nome: string }) => p.nome)).toEqual(['Alfa', 'GAIA']);
    expect(titoli(v.schede)).toEqual(['Presentare piano progetto']);
    expect(v.riunioni.totale).toBe(1);
    expect((await t.chiama('GET', `/schede/${piano}`)).scheda.areaId).toBe(alfa);
    expect((await t.chiama('GET', `/attivita/${task}`)).attivita).toMatchObject({ areaId: alfa, progettoId: disp });
    expect((await t.chiama('GET', `/viste/aree/${vecchia}`)).progetti).toEqual([]);
  });

  it('un progetto non passa in un\'Area che ha già un progetto con lo stesso nome', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const a = await area('A');
    const b = await area('B');
    const uno = await progetto(a, 'Budget 2027');
    await progetto(b, 'budget 2027');
    await t.chiama('PATCH', `/progetti/${uno}`, { areaId: b }, 409);
  });

  it('«Dove» porta un task fuori dalla sua attività, in un progetto, in una richiesta sola', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const alfa = await area('Alfa');
    const disp = await progetto(alfa, 'Dispatching automatico');
    const piano = (await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Presentare piano progetto', area: 'Alfa', colore })).id;
    const task = (await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Inviare il piano', schedaId: piano })).id;
    await t.chiama('PATCH', `/attivita/${task}`, { schedaId: null, areaId: alfa, progettoId: disp });
    const d = await t.chiama('GET', `/attivita/${task}`);
    expect(d.attivita).toMatchObject({ schedaId: null, areaId: alfa, progettoId: disp });
    expect(d.attivita.percorso.map((p: { nome: string }) => p.nome)).toEqual(['Alfa', 'Dispatching automatico']);
    // E torna dentro: il posto è quello dell'attività.
    await t.chiama('PATCH', `/attivita/${task}`, { schedaId: piano, areaId: null, progettoId: null });
    expect((await t.chiama('GET', `/attivita/${task}`)).attivita).toMatchObject({ schedaId: piano, areaId: null, progettoId: null });
  });
});

describe('trasformazioni', () => {
  it('attività → progetto: l\'attività entra nel progetto nuovo, nella cartella scelta', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const alfa = await area('Alfa');
    const { id: gaia } = await t.chiama('POST', '/cartelle', { contesto: 'lavoro', areaId: alfa, nome: 'GAIA' });
    const offerta = (await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Offerta Avialink Servizi', area: 'Alfa', colore, scadenza: '2026-12-20' })).id;
    await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Chiedere il listino', schedaId: offerta });
    const { id } = await t.chiama('POST', `/schede/${offerta}/trasforma-in-progetto`, { cartellaId: gaia });
    const v = await t.chiama('GET', `/viste/progetti/${id}`);
    expect(v.progetto).toMatchObject({ nome: 'Offerta Avialink Servizi', cartella: { id: gaia }, scadenza: '2026-12-20' });
    expect(titoli(v.schede)).toEqual(['Offerta Avialink Servizi']);
    // Una seconda volta no: il progetto con quel nome c'è già.
    await t.chiama('POST', `/schede/${offerta}/trasforma-in-progetto`, {}, 409);
  });

  it('attività → progetto, i task diventano del progetto: l\'attività sparisce, date e note restano', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const offerta = (await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Offerta Avialink Servizi', colore })).id;
    const uno = (await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Chiedere il listino', schedaId: offerta, pianificataIl: '2026-12-02', note: 'a Davide' })).id;
    await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Mandare l\'offerta', schedaId: offerta });
    // Senza Area si sceglie l'Area.
    await t.chiama('POST', `/schede/${offerta}/trasforma-in-progetto`, { modo: 'task' }, 400);
    const alfa = await area('Alfa');
    const { id } = await t.chiama('POST', `/schede/${offerta}/trasforma-in-progetto`, { modo: 'task', areaId: alfa });
    const v = await t.chiama('GET', `/viste/progetti/${id}`);
    expect(v.schede).toEqual([]);
    expect(v.conteggi).toEqual({ attivita: 0, task: 2, riunioni: 0 });
    expect((await t.chiama('GET', `/attivita/${uno}`)).attivita).toMatchObject({ schedaId: null, areaId: alfa, progettoId: id, pianificataIl: '2026-12-02', note: 'a Davide' });
    await t.chiama('GET', `/schede/${offerta}`, undefined, 404);
  });

  it('Area → progetto di un\'altra Area: il contenuto diretto entra nel progetto, i progetti e le cartelle passano, l\'Area sparisce', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const vecchia = await area('Manutenzione Alfa');
    const alfa = await area('Alfa');
    const { id: gaia } = await t.chiama('POST', '/cartelle', { contesto: 'lavoro', areaId: alfa, nome: 'GAIA' });
    await t.chiama('POST', '/cartelle', { contesto: 'lavoro', areaId: vecchia, nome: 'gaia' });
    const { id: contratti } = await t.chiama('POST', '/cartelle', { contesto: 'lavoro', areaId: vecchia, nome: 'Contratti' });
    const rinnovo = await progetto(vecchia, 'Rinnovo 2027', { cartellaId: contratti });
    const diretta = (await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Verifica impianti', area: 'Manutenzione Alfa', colore })).id;
    const task = (await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Chiamare Ferro', areaId: vecchia })).id;
    await t.chiama('POST', '/ingresso/riunione', {
      contesto: 'lavoro', chiave: 'r/2', titolo: 'SAL manutenzione', data: '2026-11-20', area: 'Manutenzione Alfa', resoconto: '<p>x</p>',
    }, 200, CLAUDE);

    const { id } = await t.chiama('POST', `/aree/${vecchia}/trasforma-in-progetto`, { areaId: alfa, cartellaId: gaia });
    const v = await t.chiama('GET', `/viste/progetti/${id}`);
    expect(v.progetto).toMatchObject({ nome: 'Manutenzione Alfa', area: { id: alfa }, cartella: { id: gaia } });
    expect(titoli(v.schede)).toEqual(['Verifica impianti']);
    expect(v.riunioni.totale).toBe(1);
    expect((await t.chiama('GET', `/attivita/${task}`)).attivita).toMatchObject({ areaId: alfa, progettoId: id });
    expect((await t.chiama('GET', `/schede/${diretta}`)).scheda).toMatchObject({ areaId: alfa, progettoId: id });
    const pagina = await t.chiama('GET', `/viste/aree/${alfa}`);
    expect(pagina.cartelle.map((c: { nome: string; progetti: Array<{ nome: string }> }) => [c.nome, c.progetti.map((p) => p.nome)]))
      .toEqual([['GAIA', ['Manutenzione Alfa']], ['Contratti', ['Rinnovo 2027']]]);
    expect((await t.chiama('GET', `/viste/progetti/${rinnovo}`)).progetto.area.id).toBe(alfa);
    await t.chiama('GET', `/viste/aree/${vecchia}`, undefined, 404);
  });
});

describe('migrazione delle riunioni', () => {
  it('una riunione legata a una scheda passa al progetto della scheda, o alla sua Area', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const alfa = await area('Alfa');
    const disp = await progetto(alfa, 'Dispatching automatico');
    const nelProgetto = (await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Piano', area: 'Alfa', progettoId: disp, colore })).id;
    const nellArea = (await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Offerta', area: 'Alfa', colore })).id;
    for (const [chiave, titolo] of [['m/1', 'Domande sul piano'], ['m/2', 'Infrastruttura']]) {
      await t.chiama('POST', '/ingresso/riunione', { contesto: 'lavoro', chiave, titolo, data: '2026-11-27', resoconto: '<p>x</p>' }, 200, CLAUDE);
    }
    // Come prima della 0018: la riunione stava nella scheda, senza Area né progetto.
    await t.pg.pool.query('update riunioni set scheda_id = $1, area_id = null, progetto_id = null where chiave = $2', [nelProgetto, 'm/1']);
    await t.pg.pool.query('update riunioni set scheda_id = $1, area_id = null, progetto_id = null where chiave = $2', [nellArea, 'm/2']);
    const sql = readFileSync(join(CARTELLA_MIGRAZIONI, '0018_gerarchia.sql'), 'utf8');
    await t.pg.pool.query(sql.slice(sql.indexOf('UPDATE "riunioni"')));
    const { rows } = await t.pg.pool.query('select chiave, area_id, progetto_id, scheda_id from riunioni order by chiave');
    expect(rows).toEqual([
      { chiave: 'm/1', area_id: alfa, progetto_id: disp, scheda_id: null },
      { chiave: 'm/2', area_id: alfa, progetto_id: null, scheda_id: null },
    ]);
  });
});

describe('API di ingresso con i nomi nuovi', () => {
  it('/ingresso/attivita come /ingresso/schede, con cartelle e progetti; la proposta accetta `attivita`', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const alfa = await area('Alfa');
    const { id: gaia } = await t.chiama('POST', '/cartelle', { contesto: 'lavoro', areaId: alfa, nome: 'GAIA' });
    const disp = await progetto(alfa, 'Dispatching automatico', { cartellaId: gaia });
    const piano = (await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Presentare piano progetto', area: 'Alfa', progettoId: disp, colore })).id;

    const nuovo = await t.chiama('GET', '/ingresso/attivita', undefined, 200, CLAUDE);
    const vecchio = await t.chiama('GET', '/ingresso/schede', undefined, 200, CLAUDE);
    expect(vecchio).toEqual(nuovo);
    expect(nuovo.attivita).toEqual(nuovo.schede);
    expect(nuovo.attivita[0]).toMatchObject({ id: piano, area: 'Alfa', progetto: 'Dispatching automatico' });
    expect(nuovo.cartelle).toEqual([{ id: gaia, nome: 'GAIA', area: 'Alfa', contesto: 'lavoro' }]);
    expect(nuovo.progetti[0]).toMatchObject({ nome: 'Dispatching automatico', cartella: 'GAIA' });

    await t.chiama('POST', '/ingresso/claude', {
      contesto: 'lavoro', chiave: 'n/1', richiesta: 'Manda il piano a Bisi', proposta: { attivita: 'Presentare piano progetto', titolo: 'Inviare il piano a Bisi' },
    }, 200, CLAUDE);
    const inbox = await t.chiama('GET', '/viste/inbox?contesto=lavoro');
    expect(inbox.voci[0].proposta.scheda.id).toBe(piano);
    expect(inbox.voci[0].proposta.percorso.map((p: { nome: string }) => p.nome)).toEqual(['Alfa', 'GAIA', 'Dispatching automatico', 'Presentare piano progetto']);

    const ripresa = await t.chiama('POST', '/ingresso/ripresa', { attivita: 'Presentare piano progetto', testo: 'Manca la parte sui costi.' }, 200, CLAUDE);
    expect(ripresa).toEqual({ ok: true, attivita: { id: piano, titolo: 'Presentare piano progetto' }, scheda: { id: piano, titolo: 'Presentare piano progetto' } });
    await t.chiama('POST', `/schede/${piano}/stato`, { stato: 'in_corso' });
    expect(await t.chiama('GET', '/ingresso/attivita-in-corso', undefined, 200, CLAUDE)).toEqual(await t.chiama('GET', '/ingresso/schede-in-corso', undefined, 200, CLAUDE));
  });
});
