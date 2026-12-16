// Schede, attività, viste e giro notturno sul database vero (`varde_test`).
// Richiede Postgres (docker compose up -d): senza, si salta. Il giorno è fissato: martedì 17 novembre
// 2026, le 10 a Roma.
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { costruisciApp } from '../server';
import { eseguiGiroNotturno } from '../job/giroNotturno';
import { configurazioneDiProva } from '../test/accesso';
import { preparaDbDiProva, svuota, type DbDiProva } from '../test/database';

const ORA = new Date('2026-11-17T09:00:00Z');
let pg: DbDiProva | null = null;
let app: FastifyInstance;

beforeAll(async () => {
  pg = await preparaDbDiProva();
  if (pg) app = await costruisciApp({ config: configurazioneDiProva({ authDevBypass: true }), db: pg.db, orologio: () => ORA });
});
afterAll(async () => {
  if (app) await app.close();
  await pg?.pool.end();
});
beforeEach(async () => {
  if (pg) await svuota(pg.pool);
});

type Metodo = 'GET' | 'POST' | 'PATCH';
async function chiama(method: Metodo, url: string, payload?: unknown, atteso = 200) {
  const r = await app.inject({ method, url, payload: payload as object | undefined });
  expect(r.statusCode, `${method} ${url}: ${r.body}`).toBe(atteso);
  return r.json();
}

const nuovaScheda = async (dati: Record<string, unknown> = {}) =>
  (await chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Offerta Nimbo', colore: '#2F68C4', ...dati })).id as string;
const nuovaAttivita = async (dati: Record<string, unknown>) =>
  (await chiama('POST', '/attivita', { contesto: 'lavoro', ...dati })).id as string;
const titoli = (righe: { titolo: string }[]) => righe.map((r) => r.titolo);

describe('schede e Aree', () => {
  it('una scheda nuova con un\'Area nuova; la stessa Area scritta diversa si riusa', async (ctx) => {
    if (!pg) return ctx.skip();
    const s1 = await nuovaScheda({ area: 'Clienti', scadenza: '2026-11-20' });
    const s2 = await nuovaScheda({ titolo: 'Rinnovo Cliente Beta', area: ' clienti ' });
    await nuovaScheda({ titolo: 'Senza area' });

    const aree = await chiama('GET', '/aree?contesto=lavoro');
    expect(aree.map((a: { nome: string }) => a.nome)).toEqual(['Clienti']);

    const s = await chiama('GET', `/schede/${s1}`);
    expect(s.scheda).toMatchObject({ titolo: 'Offerta Nimbo', colore: '#2f68c4', stato: 'attiva', modalita: 'sequenziale', scadenza: '2026-11-20' });
    expect(s.area.nome).toBe('Clienti');
    expect(s).toMatchObject({ oggi: '2026-11-17', domani: '2026-11-18', scorciatoie: ['2026-11-19', '2026-11-20', '2026-11-23'] });

    const barra = await chiama('GET', '/viste/barra?contesto=lavoro');
    expect(barra.gruppi.map((g: { area: { nome: string } | null; schede: { id: string }[] }) => [g.area?.nome ?? null, g.schede.map((x) => x.id)]))
      .toEqual([['Clienti', [s1, s2]], [null, [expect.any(String)]]]);
  });

  it('le Aree si rinominano e si riordinano, senza doppioni', async (ctx) => {
    if (!pg) return ctx.skip();
    await nuovaScheda({ area: 'Clienti' });
    await nuovaScheda({ area: 'Team' });
    const [clienti, team] = await chiama('GET', '/aree?contesto=lavoro');
    await chiama('PATCH', `/aree/${clienti.id}`, { nome: 'team' }, 409);
    await chiama('PATCH', `/aree/${clienti.id}`, { nome: 'Clienti e partner' });
    await chiama('POST', '/aree/riordina', { contesto: 'lavoro', ids: [team.id, clienti.id] });
    expect((await chiama('GET', '/aree?contesto=lavoro')).map((a: { nome: string }) => a.nome)).toEqual(['Team', 'Clienti e partner']);
  });

  it('modifica di titolo, colore, modalità, scadenza e Area', async (ctx) => {
    if (!pg) return ctx.skip();
    const id = await nuovaScheda();
    await chiama('PATCH', `/schede/${id}`, { titolo: 'Offerta Nimbo 2027', colore: '#15803d', modalita: 'parallela', scadenza: null, area: 'Clienti' });
    const s = await chiama('GET', `/schede/${id}`);
    expect(s.scheda).toMatchObject({ titolo: 'Offerta Nimbo 2027', colore: '#15803d', modalita: 'parallela', scadenza: null });
    expect(s.area.nome).toBe('Clienti');
    await chiama('PATCH', `/schede/${id}`, { modalita: 'a caso' }, 400);
    await chiama('PATCH', `/schede/${id}`, { colore: 'blu' }, 400);
  });
});

describe('passi di una scheda', () => {
  it('«+ Aggiungi un passo» va in coda; aggiunta per oggi diventa la prossima azione e compare in Oggi', async (ctx) => {
    if (!pg) return ctx.skip();
    const s = await nuovaScheda();
    for (const titolo of ['Preparare la bozza', 'Far visionare la bozza', 'Mandare in firma']) {
      await nuovaAttivita({ schedaId: s, titolo });
    }
    let scheda = await chiama('GET', `/schede/${s}`);
    expect(titoli(scheda.attivita)).toEqual(['Preparare la bozza', 'Far visionare la bozza', 'Mandare in firma']);
    expect(scheda.avanzamento).toEqual({ fatte: 0, totale: 3 });

    await chiama('POST', `/attivita/${scheda.attivita[0].id}/fatta`);
    await nuovaAttivita({ schedaId: s, titolo: 'Telefonare al cliente', pianificataIl: '2026-11-17', posizione: 'prossima' });
    scheda = await chiama('GET', `/schede/${s}`);
    expect(titoli(scheda.attivita)).toEqual(['Preparare la bozza', 'Telefonare al cliente', 'Far visionare la bozza', 'Mandare in firma']);
    expect(scheda.attivita.find((a: { id: string }) => a.id === scheda.prossimaAzioneId).titolo).toBe('Telefonare al cliente');

    const oggi = await chiama('GET', '/viste/oggi?contesto=lavoro');
    expect(titoli(oggi.daFareOggi)).toEqual(['Telefonare al cliente']);
    expect(oggi.daFareOggi[0].scheda).toMatchObject({ titolo: 'Offerta Nimbo', colore: '#2f68c4' });
  });

  it('il riordino vuole tutti e soli i passi', async (ctx) => {
    if (!pg) return ctx.skip();
    const s = await nuovaScheda();
    const a = await nuovaAttivita({ schedaId: s, titolo: 'A' });
    const b = await nuovaAttivita({ schedaId: s, titolo: 'B' });
    await chiama('POST', `/schede/${s}/riordina`, { ids: [b] }, 400);
    await chiama('POST', `/schede/${s}/riordina`, { ids: [b, a] });
    expect(titoli((await chiama('GET', `/schede/${s}`)).attivita)).toEqual(['B', 'A']);
  });

  it('nelle viste di una sequenziale c\'è solo la prossima azione, di una parallela tutte', async (ctx) => {
    if (!pg) return ctx.skip();
    const seq = await nuovaScheda();
    const par = await nuovaScheda({ titolo: 'Release 3.2' });
    await chiama('PATCH', `/schede/${par}`, { modalita: 'parallela' });
    for (const [schedaId, titolo] of [[seq, 'seq 1'], [seq, 'seq 2'], [par, 'par 1'], [par, 'par 2']]) {
      await nuovaAttivita({ schedaId, titolo, pianificataIl: '2026-11-17' });
    }
    const oggi = await chiama('GET', '/viste/oggi?contesto=lavoro');
    expect(titoli(oggi.daFareOggi).sort()).toEqual(['par 1', 'par 2', 'seq 1']);
  });
});

describe('Oggi', () => {
  it('sezioni, Prima di tutto, fatte, contesti separati', async (ctx) => {
    if (!pg) return ctx.skip();
    const verbale = await nuovaAttivita({ titolo: 'Inviare il verbale', pianificataIl: '2026-11-17', scadenza: '2026-11-14' });
    const agenda = await nuovaAttivita({ titolo: 'Preparare l\'agenda', pianificataIl: '2026-11-17' });
    const note = await nuovaAttivita({ titolo: 'Rivedere le note', pianificataIl: '2026-11-17' });
    await nuovaAttivita({ titolo: 'Per domani', pianificataIl: '2026-11-18' });
    await nuovaAttivita({ contesto: 'personale', titolo: 'Bolletta della luce', pianificataIl: '2026-11-17' });

    await chiama('POST', '/viste/oggi/prima-di-tutto', { contesto: 'lavoro', ids: [note, verbale] });
    let oggi = await chiama('GET', '/viste/oggi?contesto=lavoro');
    expect(titoli(oggi.primaDiTutto)).toEqual(['Rivedere le note', 'Inviare il verbale']);
    expect(oggi.primaDiTutto.map((a: { primaDiTutto: number }) => a.primaDiTutto)).toEqual([1, 2]);
    expect(oggi.postiLiberi).toBe(1);
    expect(titoli(oggi.scaduto)).toEqual([]);
    expect(titoli(oggi.daFareOggi)).toEqual(['Preparare l\'agenda']);

    // Fatta: passa in Fatte oggi e libera il posto.
    const esito = await chiama('POST', `/attivita/${note}/fatta`);
    expect(esito).toEqual({ proponiChiusura: false, scheda: null });
    oggi = await chiama('GET', '/viste/oggi?contesto=lavoro');
    expect(titoli(oggi.primaDiTutto)).toEqual(['Inviare il verbale']);
    expect(titoli(oggi.fatteOggi)).toEqual(['Rivedere le note']);

    // Riaperta: torna fra le attività di oggi, non in Prima di tutto.
    await chiama('POST', `/attivita/${note}/riapri`);
    oggi = await chiama('GET', '/viste/oggi?contesto=lavoro');
    expect(titoli(oggi.daFareOggi)).toEqual(['Preparare l\'agenda', 'Rivedere le note']);

    const barra = await chiama('GET', '/viste/barra?contesto=lavoro');
    expect(barra.conteggi).toEqual({ inbox: 0, oggi: 3, domani: 1, tutte: 4, inAttesa: 0, unGiorno: 0 });
    const personale = await chiama('GET', '/viste/oggi?contesto=personale');
    expect(titoli(personale.daFareOggi)).toEqual(['Bolletta della luce']);
    // Il numeretto dell'interruttore: le cose da fare oggi di ciascun contesto, come «Oggi» nella barra.
    expect(await chiama('GET', '/viste/contesti')).toEqual({ oggi: { lavoro: 3, personale: 1 } });
    expect(personale.domani).toBe('2026-11-18');
    expect(agenda).toBeTruthy();
  });

  it('Prima di tutto rifiuta più di tre attività, quelle chiuse e quelle di un altro contesto', async (ctx) => {
    if (!pg) return ctx.skip();
    const ids = [];
    for (let i = 0; i < 4; i++) ids.push(await nuovaAttivita({ titolo: `A${i}`, pianificataIl: '2026-11-17' }));
    await chiama('POST', '/viste/oggi/prima-di-tutto', { contesto: 'lavoro', ids }, 400);
    const altra = await nuovaAttivita({ contesto: 'personale', titolo: 'P' });
    await chiama('POST', '/viste/oggi/prima-di-tutto', { contesto: 'lavoro', ids: [altra] }, 400);
    await chiama('POST', `/attivita/${ids[0]}/fatta`);
    await chiama('POST', '/viste/oggi/prima-di-tutto', { contesto: 'lavoro', ids: [ids[0]] }, 400);
    await chiama('POST', '/viste/oggi/prima-di-tutto', { contesto: 'lavoro', ids: [ids[1], ids[1]] }, 400);
  });

  it('Domani rinvia e conta, e toglie da Prima di tutto', async (ctx) => {
    if (!pg) return ctx.skip();
    const id = await nuovaAttivita({ titolo: 'Da rinviare', pianificataIl: '2026-11-17' });
    await chiama('POST', '/viste/oggi/prima-di-tutto', { contesto: 'lavoro', ids: [id] });
    expect((await chiama('GET', `/attivita/${id}`)).primaDiTutto).toEqual([id]);
    await chiama('POST', `/attivita/${id}/rinvia`, { data: '2026-11-18' });
    const { attivita } = await chiama('GET', `/attivita/${id}`);
    expect(attivita).toMatchObject({ pianificataIl: '2026-11-18', rinvii: 1, primaDiTutto: null });
    await chiama('POST', `/attivita/${id}/rinvia`, { data: '31/12' }, 400);
  });
});

describe('dettaglio di un\'attività', () => {
  it('si modificano titolo, note, scadenza e data (che conta come rinvio se va avanti)', async (ctx) => {
    if (!pg) return ctx.skip();
    const id = await nuovaAttivita({ titolo: 'Bozza', pianificataIl: '2026-11-17' });
    await chiama('PATCH', `/attivita/${id}`, { titolo: 'Bozza finale', note: 'Dopo la call', scadenza: '2026-11-27', pianificataIl: '2026-11-19' });
    const d = await chiama('GET', `/attivita/${id}`);
    expect(d.attivita).toMatchObject({ titolo: 'Bozza finale', note: 'Dopo la call', scadenza: '2026-11-27', pianificataIl: '2026-11-19', rinvii: 1 });
    await chiama('PATCH', `/attivita/${id}`, { titolo: '  ' }, 400);
  });

  it('una sciolta si sposta in una scheda (in coda) e torna sciolta', async (ctx) => {
    if (!pg) return ctx.skip();
    const s = await nuovaScheda({ area: 'Clienti' });
    await nuovaAttivita({ schedaId: s, titolo: 'Primo passo' });
    const id = await nuovaAttivita({ titolo: 'Sciolta' });
    await chiama('PATCH', `/attivita/${id}`, { schedaId: s });
    expect(titoli((await chiama('GET', `/schede/${s}`)).attivita)).toEqual(['Primo passo', 'Sciolta']);
    expect((await chiama('GET', `/attivita/${id}`)).attivita.area.nome).toBe('Clienti');
    await chiama('PATCH', `/attivita/${id}`, { schedaId: null });
    expect((await chiama('GET', `/attivita/${id}`)).attivita.scheda).toBeNull();
  });

  it('un\'attività si scarta e non compare più', async (ctx) => {
    if (!pg) return ctx.skip();
    const id = await nuovaAttivita({ titolo: 'Inutile', pianificataIl: '2026-11-17' });
    await chiama('POST', `/attivita/${id}/scarta`);
    const oggi = await chiama('GET', '/viste/oggi?contesto=lavoro');
    expect(oggi.daFareOggi).toEqual([]);
    expect(oggi.fatteOggi).toEqual([]);
  });

  it('un id che non esiste: 404 con un messaggio', async (ctx) => {
    if (!pg) return ctx.skip();
    const r = await app.inject({ method: 'GET', url: '/attivita/00000000-0000-0000-0000-000000000000' });
    expect(r.statusCode).toBe(404);
    expect(r.json().errore).toBe('Task non trovato.');
    expect((await app.inject({ method: 'GET', url: '/schede/abc' })).statusCode).toBe(404);
  });
});

describe('chiusura di una scheda', () => {
  it('l\'ultima fatta propone la chiusura; chiusa sparisce dalle viste e sta fra le chiuse; si riapre', async (ctx) => {
    if (!pg) return ctx.skip();
    const s = await nuovaScheda();
    const a = await nuovaAttivita({ schedaId: s, titolo: 'Unico passo', pianificataIl: '2026-11-17' });
    const b = await nuovaAttivita({ schedaId: s, titolo: 'Passo in più' });

    await chiama('POST', `/schede/${s}/chiudi`, undefined, 409);
    expect(await chiama('POST', `/attivita/${a}/fatta`)).toEqual({ proponiChiusura: false, scheda: { id: s, titolo: 'Offerta Nimbo' } });
    expect(await chiama('POST', `/attivita/${b}/scarta`)).toEqual({ proponiChiusura: true, scheda: { id: s, titolo: 'Offerta Nimbo' } });

    await chiama('POST', `/schede/${s}/chiudi`);
    let barra = await chiama('GET', '/viste/barra?contesto=lavoro');
    expect(barra.gruppi).toEqual([]);
    expect(barra.chiuse.map((x: { id: string }) => x.id)).toEqual([s]);
    expect((await chiama('GET', `/schede/${s}`)).scheda.stato).toBe('chiusa');

    await chiama('POST', '/attivita', { contesto: 'lavoro', schedaId: s, titolo: 'Tardi' }, 409);
    await chiama('POST', `/attivita/${a}/riapri`, undefined, 409);

    await chiama('POST', `/schede/${s}/riapri`);
    barra = await chiama('GET', '/viste/barra?contesto=lavoro');
    expect(barra.chiuse).toEqual([]);
    expect(barra.gruppi[0].schede[0]).toMatchObject({ id: s, fatte: 1, totale: 1 });
  });
});

describe('Tutte le attività', () => {
  it('gruppi di urgenza, filtro per Area e «aperta da»', async (ctx) => {
    if (!pg) return ctx.skip();
    const clienti = await nuovaScheda({ area: 'Clienti' });
    await chiama('PATCH', `/schede/${clienti}`, { modalita: 'parallela' });
    await nuovaAttivita({ schedaId: clienti, titolo: 'Scaduta', scadenza: '2026-11-14', pianificataIl: '2026-11-17' });
    await nuovaAttivita({ schedaId: clienti, titolo: 'In scadenza', scadenza: '2026-11-20' });
    await nuovaAttivita({ titolo: 'Pianificata', pianificataIl: '2026-11-19' });
    await nuovaAttivita({ titolo: 'Senza data' });

    const tutte = await chiama('GET', '/viste/tutte?contesto=lavoro');
    expect(tutte.gruppi.map((g: { chiave: string; attivita: { titolo: string }[] }) => [g.chiave, titoli(g.attivita)])).toEqual([
      ['scadute', ['Scaduta']],
      ['in-scadenza', ['In scadenza']],
      ['solleciti', []],
      ['pianificate', ['Pianificata']],
      ['senza-data', ['Senza data']],
    ]);
    expect(tutte.gruppi[1].titolo).toBe('In scadenza nei prossimi 3 giorni');
    expect(tutte).toMatchObject({ totale: 4, schede: 1 });
    expect(tutte.gruppi[4].attivita[0].apertaDaGiorni).toBe(0);

    const area = tutte.aree[0];
    const filtrate = await chiama('GET', `/viste/tutte?contesto=lavoro&area=${area.id}`);
    expect(filtrate.totale).toBe(2);
  });
});

describe('giro notturno', () => {
  it('sabato porta il Lavoro di venerdì a lunedì e il Personale a sabato, una volta sola', async (ctx) => {
    if (!pg) return ctx.skip();
    const lavoro = await nuovaAttivita({ titolo: 'Lavoro di venerdì', pianificataIl: '2026-11-20' });
    const personale = await nuovaAttivita({ contesto: 'personale', titolo: 'Personale di venerdì', pianificataIl: '2026-11-20' });
    const scelta = await nuovaAttivita({ titolo: 'Scelta', pianificataIl: '2026-11-17' });
    await chiama('POST', '/viste/oggi/prima-di-tutto', { contesto: 'lavoro', ids: [scelta] });

    const sabato = new Date('2026-11-20T23:30:00Z'); // 00:30 di sabato 21, a Roma
    const [primo, secondo] = await Promise.all([
      eseguiGiroNotturno(pg.db, sabato, 'Europe/Rome'),
      eseguiGiroNotturno(pg.db, sabato, 'Europe/Rome'),
    ]);
    const esiti = [primo.esito, secondo.esito].sort();
    expect(esiti[0]).toBe('fatto');
    expect(['gia-fatto', 'occupato']).toContain(esiti[1]);
    expect(await eseguiGiroNotturno(pg.db, sabato, 'Europe/Rome')).toEqual({ esito: 'gia-fatto', giorno: '2026-11-21' });

    const leggi = async (id: string) => (await chiama('GET', `/attivita/${id}`)).attivita;
    expect(await leggi(lavoro)).toMatchObject({ pianificataIl: '2026-11-23', rinvii: 1 });
    expect(await leggi(personale)).toMatchObject({ pianificataIl: '2026-11-21', rinvii: 1 });
    expect(await leggi(scelta)).toMatchObject({ primaDiTutto: null, pianificataIl: '2026-11-23', rinvii: 1 });

    // Domenica il Lavoro non si muove più, il Personale sì.
    await eseguiGiroNotturno(pg.db, new Date('2026-11-21T23:30:00Z'), 'Europe/Rome');
    expect(await leggi(lavoro)).toMatchObject({ pianificataIl: '2026-11-23', rinvii: 1 });
    expect(await leggi(personale)).toMatchObject({ pianificataIl: '2026-11-22', rinvii: 2 });
  });
});

describe('validazione', () => {
  it('messaggi leggibili per input sbagliati', async (ctx) => {
    if (!pg) return ctx.skip();
    expect((await chiama('POST', '/schede', { contesto: 'lavoro', titolo: '', colore: '#000000' }, 400)).errore).toMatch(/Titolo/);
    expect((await chiama('POST', '/attivita', { contesto: 'ufficio', titolo: 'x' }, 400)).errore).toMatch(/contesto/);
    expect((await chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'x', scadenza: '2026-02-30' }, 400)).errore).toMatch(/Scadenza/);
    const s = await nuovaScheda();
    expect((await chiama('POST', '/attivita', { contesto: 'personale', titolo: 'x', schedaId: s }, 400)).errore).toMatch(/altro contesto/);
  });
});
