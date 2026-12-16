// Gli impegni del calendario di Outlook (docs/specifica-calendario-outlook.md) sul database vero
// (`varde_test`): la fotografia di POST /ingresso/calendario, la vista Agenda, lo stato, il giro
// notturno. Martedì 1° dicembre 2026, le 11:25 a Roma.
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { eseguiGiroNotturno } from '../job/giroNotturno';
import { EMAIL, TOKEN_GIRO } from '../test/accesso';
import { provaSulDb } from '../test/prova';

const t = provaSulDb('2026-12-01T10:25:00Z');
const SCRIPT = { 'x-servizio-client-id': TOKEN_GIRO };

type Ev = Record<string, unknown>;
const ev = (id: string, inizio: string, fine: string, dati: Ev = {}): Ev => ({ id, inizio, fine, tuttoIlGiorno: false, oggetto: id, stato: 'occupato', annullato: false, ...dati });
const fotografia = (eventi: Ev[], dati: Ev = {}) => ({
  fonte: 'outlook', generato: '2026-12-01T08:15:02+01:00', dal: '2026-12-01T00:00:00+01:00', al: '2026-12-15T00:00:00+01:00', eventi, ...dati,
});
const manda = (corpo: unknown, atteso = 200) => t.chiama('POST', '/ingresso/calendario', corpo, atteso, SCRIPT);
const settimana = () => t.chiama('GET', '/viste/agenda?vista=settimana&contesto=lavoro');
const hm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
/** Gli impegni della Settimana, giorno per giorno: «2026-12-01 10:00–11:00 SAL». */
const impegni = async () => (await settimana()).giorni.flatMap((g: { data: string; impegni: Array<{ oggetto: string; dalle: number; alle: number }> }) =>
  g.impegni.map((i) => `${g.data} ${hm(i.dalle)}–${hm(i.alle)} ${i.oggetto}`));

const TRE = [
  ev('sal', '2026-12-01T10:00:00+01:00', '2026-12-01T11:00:00+01:00', { oggetto: 'SAL Progetto Gaia', luogo: 'Teams', organizzatore: 'lorenzo.carli@nord.example', categorie: ['Nordlab'] }),
  ev('steering', '2026-12-02T14:00:00Z', '2026-12-02T14:30:00Z', { oggetto: 'Gaia Steering Committee', stato: 'provvisorio' }),
  ev('notte', '2026-12-03T23:30:00Z', '2026-12-04T00:30:00Z', { oggetto: 'Rilascio notturno' }),
];

describe('la fotografia del calendario', () => {
  it('tre impegni diventano tre blocchi nei giorni giusti, all\'ora di Roma; la risposta li conta', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    expect(await manda(fotografia(TRE))).toEqual({ esito: 'ok', impegni: 3, scartati: 0, generato: '2026-12-01T07:15:02.000Z' });
    expect(await impegni()).toEqual([
      '2026-12-01 10:00–11:00 SAL Progetto Gaia', '2026-12-02 15:00–15:30 Gaia Steering Committee', '2026-12-04 0:30–1:30 Rilascio notturno',
    ]);
    const v = await settimana();
    expect(v.giorni[0].impegni[0]).toMatchObject({ luogo: 'Teams', stato: 'occupato', organizzatore: 'lorenzo.carli@nord.example', contesto: 'lavoro' });
    expect(v.giorni[1].impegni[0]).toMatchObject({ stato: 'provvisorio' });
    // La stessa fotografia una seconda volta non cambia niente.
    await manda(fotografia(TRE));
    expect(await impegni()).toHaveLength(3);
  });

  it('una fotografia nuova toglie quello che manca e sposta quello che è cambiato; fuori dalla finestra non tocca niente', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await manda(fotografia([...TRE, ev('lontano', '2026-12-10T09:00:00+01:00', '2026-12-10T10:00:00+01:00')]));
    const spostato = ev('sal', '2026-12-01T16:00:00+01:00', '2026-12-01T17:00:00+01:00', { oggetto: 'SAL Progetto Gaia' });
    await manda(fotografia([spostato, TRE[2]], { generato: '2026-12-01T08:30:00+01:00', al: '2026-12-08T00:00:00+01:00' }));
    expect(await impegni()).toEqual(['2026-12-01 16:00–17:00 SAL Progetto Gaia', '2026-12-04 0:30–1:30 Rilascio notturno']);
    const { rows } = await t.pg.pool.query('select id from impegni_calendario order by id');
    expect(rows.map((r) => r.id)).toEqual(['lontano', 'notte', 'sal']);
    // Una fotografia vuota con la finestra valida vuol dire: nessun impegno.
    expect(await manda(fotografia([], { generato: '2026-12-01T08:45:00+01:00', al: '2026-12-08T00:00:00+01:00' }))).toMatchObject({ esito: 'ok', impegni: 0 });
    expect(await impegni()).toEqual([]);
  });

  it('gli annullati e i liberi non entrano', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    expect(await manda(fotografia([
      TRE[0],
      ev('annullato', '2026-12-01T12:00:00+01:00', '2026-12-01T13:00:00+01:00', { annullato: true }),
      ev('libero', '2026-12-01T14:00:00+01:00', '2026-12-01T15:00:00+01:00', { stato: 'libero' }),
    ]))).toMatchObject({ impegni: 1, scartati: 2 });
    expect(await impegni()).toEqual(['2026-12-01 10:00–11:00 SAL Progetto Gaia']);
  });

  it('una fotografia più vecchia dell\'ultima si scarta, e la risposta lo dice', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await manda(fotografia(TRE, { generato: '2026-12-01T09:00:00+01:00' }));
    const r = await manda(fotografia([], { generato: '2026-12-01T08:45:00+01:00' }));
    expect(r).toMatchObject({ esito: 'scartata', impegni: 0, ultima: '2026-12-01T08:00:00.000Z' });
    expect(r.motivo).toMatch(/più vecchia dell'ultima/);
    expect(await impegni()).toHaveLength(3);
  });

  it('gli impegni non sono attività: non compaiono in Oggi, Tutte, Inbox, ricerca', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await manda(fotografia([...TRE, ev('casa', '2026-12-01T18:30:00+01:00', '2026-12-01T19:00:00+01:00', { oggetto: 'Veterinario', categorie: ['Personale'] })]));
    for (const contesto of ['lavoro', 'personale']) {
      const oggi = await t.chiama('GET', `/viste/oggi?contesto=${contesto}`);
      expect([...oggi.primaDiTutto, ...oggi.scaduto, ...oggi.solleciti, ...oggi.ricorrenti, ...oggi.daFareOggi]).toEqual([]);
      expect((await t.chiama('GET', `/viste/tutte?contesto=${contesto}`)).gruppi.flatMap((g: { attivita: unknown[] }) => g.attivita)).toEqual([]);
      expect((await t.chiama('GET', `/viste/inbox?contesto=${contesto}`)).voci).toEqual([]);
      expect((await t.chiama('GET', `/viste/riunioni?contesto=${contesto}&q=Veterinario`)).totale).toBe(0);
    }
    // Il contesto: Personale dalla categoria.
    expect((await settimana()).giorni[0].impegni.map((i: { oggetto: string; contesto: string }) => `${i.oggetto} ${i.contesto}`))
      .toEqual(['SAL Progetto Gaia lavoro', 'Veterinario personale']);
  });

  it('i dati si controllano; il «mostra come» di Outlook in inglese e gli istanti senza fuso (UTC) vanno bene', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    expect((await manda(fotografia([ev('x', 'domani', '2026-12-01T11:00:00+01:00')]), 400)).errore).toMatch(/Evento 1, inizio/);
    expect((await manda(fotografia([ev('x', '2026-12-01T10:00:00+01:00', '2026-12-01T11:00:00+01:00', { stato: 'impegnato' })]), 400)).errore).toMatch(/Evento 1, stato/);
    expect((await manda(fotografia([ev('x', '2026-12-01T10:00:00+01:00', '2026-12-01T09:00:00+01:00')]), 400)).errore).toMatch(/prima dell'inizio/);
    expect((await manda(fotografia([], { al: '2026-11-30T00:00:00+01:00' }), 400)).errore).toMatch(/finisce prima di cominciare/);
    await manda(fotografia([ev('connettore', '2026-12-01T13:00:00.0000000', '2026-12-01T13:30:00.0000000', { stato: 'tentative' })]));
    expect((await settimana()).giorni[0].impegni).toMatchObject([{ id: 'connettore', dalle: 14 * 60, alle: 14 * 60 + 30, stato: 'provvisorio' }]);
  });

  it('il service token manda la fotografia, ma non legge le viste', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await t.chiama('GET', '/viste/agenda?vista=oggi&contesto=lavoro', undefined, 403, SCRIPT);
  });
});

describe('stato del calendario, fasce libere e giro notturno', () => {
  it('lo stato dice quando è arrivata l\'ultima fotografia; prima non c\'è', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const stato = await t.chiama('GET', '/ingresso/stato', undefined, 200, SCRIPT);
    expect(stato.calendario).toBeNull();
    // La versione è quella di apps/web/package.json, l'unica fonte.
    expect(stato.versione).toBe(JSON.parse(readFileSync(new URL('../../../web/package.json', import.meta.url), 'utf8')).version);
    expect((await settimana()).calendario).toBeNull();
    await manda(fotografia(TRE, { generato: '2026-12-01T11:15:00+01:00' }));
    expect((await t.chiama('GET', '/ingresso/stato', undefined, 200, SCRIPT)).calendario)
      .toEqual({ generato: '2026-12-01T10:15:00.000Z', ricevuto: '2026-12-01T10:25:00.000Z' });
    expect((await settimana()).calendario).toMatchObject({ vecchio: false });
    // Più di due ore dopo la fotografia il calendario è vecchio.
    t.vaiA('2026-12-01T12:20:00Z');
    expect((await settimana()).calendario).toMatchObject({ vecchio: true });
  });

  it('le fasce libere contano gli impegni, i provvisori e i personali; l\'organizzatore che è Fabrizio è «tu»', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await manda(fotografia([
      ev('corso', '2026-12-01T12:00:00+01:00', '2026-12-01T13:00:00+01:00', { stato: 'provvisorio', organizzatore: EMAIL.toUpperCase() }),
      ev('vet', '2026-12-01T16:00:00+01:00', '2026-12-01T16:30:00+01:00', { categorie: ['Personale'] }),
    ]));
    const g = (await t.chiama('GET', '/viste/agenda?vista=oggi&contesto=lavoro')).giorni[0];
    expect(g.liberi.map((f: { dalle: number; alle: number }) => `${hm(f.dalle)}–${hm(f.alle)}`)).toEqual(['11:30–12:00', '13:00–16:00', '16:30–18:00']);
    expect(g.impegni[0].organizzatore).toBe('tu');
  });

  it('il giro notturno cancella gli impegni finiti da più di 30 giorni', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await manda(fotografia([
      ev('vecchio', '2026-10-30T10:00:00+01:00', '2026-10-30T11:00:00+01:00'),
      ev('recente', '2026-11-05T10:00:00+01:00', '2026-11-05T11:00:00+01:00'),
    ], { dal: '2026-10-01T00:00:00+01:00' }));
    t.vaiA('2026-12-01T23:30:00Z');
    await eseguiGiroNotturno(t.pg.db, t.adesso(), 'Europe/Rome');
    const { rows } = await t.pg.pool.query('select id from impegni_calendario');
    expect(rows.map((r) => r.id)).toEqual(['recente']);
  });
});

// 2 dicembre 2026, docs/modifica-calendario-lettura.md.
describe('la lettura degli impegni per Claude', () => {
  const leggi = (q: string, atteso = 200, headers = SCRIPT) => t.chiama('GET', `/ingresso/calendario?${q}`, undefined, atteso, headers);

  it('dopo una fotografia dà gli impegni dei giorni chiesti, in ordine, con l\'ora di Roma e i campi registrati', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await manda(fotografia([
      TRE[1], TRE[0],
      ev('status', '2026-12-01T16:15:00Z', '2026-12-01T17:00:00Z', { oggetto: 'Status Update Review', luogo: 'Riunione Microsoft Teams', organizzatore: EMAIL }),
    ]));
    expect(await leggi('dal=2026-12-01&al=2026-12-01')).toEqual([
      {
        id: 'sal', inizio: '2026-12-01T10:00:00+01:00', fine: '2026-12-01T11:00:00+01:00', tuttoIlGiorno: false, oggetto: 'SAL Progetto Gaia',
        luogo: 'Teams', stato: 'occupato', organizzatore: 'lorenzo.carli@nord.example', categorie: ['Nordlab'], contesto: 'lavoro',
      },
      {
        id: 'status', inizio: '2026-12-01T17:15:00+01:00', fine: '2026-12-01T18:00:00+01:00', tuttoIlGiorno: false, oggetto: 'Status Update Review',
        luogo: 'Riunione Microsoft Teams', stato: 'occupato', organizzatore: EMAIL, categorie: [], contesto: 'lavoro',
      },
    ]);
    expect((await leggi('dal=2026-12-01&al=2026-12-02')).map((i: { id: string }) => i.id)).toEqual(['sal', 'status', 'steering']);
    expect(await leggi('dal=2026-12-05&al=2026-12-06')).toEqual([]);
  });

  it('un impegno a cavallo della mezzanotte compare in tutti e due i giorni; uno di tutto il giorno nei suoi giorni', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await manda(fotografia([
      ev('notte', '2026-12-04T23:00:00+01:00', '2026-12-05T01:00:00+01:00', { oggetto: 'Rilascio notturno' }),
      ev('ferie', '2026-12-07T00:00:00+01:00', '2026-12-09T00:00:00+01:00', { tuttoIlGiorno: true, stato: 'fuori_sede' }),
    ]));
    expect((await leggi('dal=2026-12-04&al=2026-12-04')).map((i: { id: string }) => i.id)).toEqual(['notte']);
    expect((await leggi('dal=2026-12-05&al=2026-12-05')).map((i: { id: string }) => i.id)).toEqual(['notte']);
    expect(await leggi('dal=2026-12-06&al=2026-12-06')).toEqual([]);
    expect((await leggi('dal=2026-12-08&al=2026-12-08')).map((i: { id: string }) => i.id)).toEqual(['ferie']);
    expect(await leggi('dal=2026-12-09&al=2026-12-09')).toEqual([]);
  });

  it('il contesto filtra; i dati si controllano; più di 31 giorni risponde 400', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await manda(fotografia([TRE[0], ev('vet', '2026-12-01T18:30:00+01:00', '2026-12-01T19:00:00+01:00', { categorie: ['Personale'] })]));
    expect((await leggi('dal=2026-12-01&al=2026-12-01&contesto=personale')).map((i: { id: string }) => i.id)).toEqual(['vet']);
    expect((await leggi('dal=2026-12-01&al=2026-12-01&contesto=lavoro')).map((i: { id: string }) => i.id)).toEqual(['sal']);
    expect((await leggi('dal=2026-12-01&al=2026-12-31')).length).toBe(2);
    expect((await leggi('dal=2026-12-01&al=2027-01-01', 400)).errore).toMatch(/al massimo 31 giorni/);
    expect((await leggi('dal=2026-12-02&al=2026-12-01', 400)).errore).toMatch(/finisce prima di cominciare/);
    expect((await leggi('dal=ieri&al=2026-12-01', 400)).errore).toMatch(/^dal:/);
    expect((await leggi('dal=2026-12-01', 400)).errore).toMatch(/^al:/);
    expect((await leggi('dal=2026-12-01&al=2026-12-01&contesto=casa', 400)).errore).toBeTruthy();
  });

  it('come le altre rotte di ingresso: un service token non ammesso non entra', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await leggi('dal=2026-12-01&al=2026-12-01', 403, { 'x-servizio-client-id': 'un-altro-token.access' });
  });
});

describe('impegni provvisori tolti dall\'Agenda', () => {
  const togli = (id: string, atteso = 200) => t.chiama('POST', '/impegni/togli', { id }, atteso);
  const rimetti = (id: string, atteso = 200) => t.chiama('POST', '/impegni/rimetti', { id }, atteso);
  const tolti = () => t.chiama('GET', '/impegni/tolti');
  const oggi = async () => (await t.chiama('GET', '/viste/agenda?vista=oggi&contesto=lavoro')).giorni[0];
  const liberi = (g: { liberi: Array<{ dalle: number; alle: number }> }) => g.liberi.map((f) => `${hm(f.dalle)}–${hm(f.alle)}`);
  // Un id come quelli di Outlook, con «/», «+» e «=».
  const ID = 'AAMkAGI2/ab+cd==';
  const corso = (dati: Ev = {}) => ev(ID, '2026-12-01T12:00:00+01:00', '2026-12-01T13:00:00+01:00', { oggetto: 'Corso sicurezza', stato: 'provvisorio', ...dati });

  it('tolto, l\'impegno sparisce dall\'Agenda, dalle fasce libere e dalla lettura di Claude; il giro dopo non lo rimette', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await manda(fotografia([corso()]));
    expect(liberi(await oggi())).toEqual(['11:30–12:00', '13:00–18:00']);
    expect(await togli(ID)).toEqual({ ok: true });
    expect((await oggi()).impegni).toEqual([]);
    expect(liberi(await oggi())).toEqual(['11:30–18:00']);
    expect(await t.chiama('GET', '/ingresso/calendario?dal=2026-12-01&al=2026-12-01', undefined, 200, SCRIPT)).toEqual([]);
    expect(await tolti()).toEqual([{
      id: ID, oggetto: 'Corso sicurezza', inizio: '2026-12-01T11:00:00.000Z', fine: '2026-12-01T12:00:00.000Z', tuttoIlGiorno: false,
      contesto: 'lavoro', tolto: '2026-12-01T10:25:00.000Z',
    }]);
    // Il giro successivo: l'impegno è ancora provvisorio, anche se l'organizzatore l'ha spostato.
    t.vaiA('2026-12-01T10:40:00Z');
    await manda(fotografia([corso({ inizio: '2026-12-01T14:00:00+01:00', fine: '2026-12-01T15:00:00+01:00' })], { generato: '2026-12-01T11:40:00+01:00' }));
    expect((await oggi()).impegni).toEqual([]);
    expect((await tolti()).map((x: { inizio: string; tolto: string }) => `${x.inizio} ${x.tolto}`)).toEqual(['2026-12-01T13:00:00.000Z 2026-12-01T10:25:00.000Z']);
    // Toglierlo di nuovo non cambia niente.
    await togli(ID);
    expect((await tolti())[0].tolto).toBe('2026-12-01T10:25:00.000Z');
  });

  it('accettato in Outlook, l\'impegno torna da solo; se torna provvisorio si vede, finché non lo si toglie di nuovo', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await manda(fotografia([corso()]));
    await togli(ID);
    await manda(fotografia([corso({ stato: 'occupato' })], { generato: '2026-12-01T08:30:00+01:00' }));
    expect((await oggi()).impegni).toMatchObject([{ id: ID, stato: 'occupato' }]);
    expect(await tolti()).toEqual([]);
    await manda(fotografia([corso()], { generato: '2026-12-01T08:45:00+01:00' }));
    expect((await oggi()).impegni).toMatchObject([{ id: ID, stato: 'provvisorio' }]);
  });

  it('rimesso, torna subito; cancellato in Outlook, sparisce anche dall\'elenco dei tolti', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await manda(fotografia([corso(), TRE[0]]));
    await togli(ID);
    expect(await rimetti(ID)).toEqual({ ok: true });
    expect((await oggi()).impegni.map((i: { id: string }) => i.id)).toEqual(['sal', ID]);
    expect(await tolti()).toEqual([]);
    await togli(ID);
    await manda(fotografia([TRE[0]], { generato: '2026-12-01T08:30:00+01:00' }));
    expect(await tolti()).toEqual([]);
    await rimetti(ID, 404);
  });

  it('si tolgono solo i provvisori; un impegno che non c\'è risponde 404; il service token non toglie', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await manda(fotografia([TRE[0]]));
    expect((await togli('sal', 409)).errore).toMatch(/solo gli impegni provvisori/);
    expect((await togli('nessuno', 404)).errore).toBe('Impegno non trovato.');
    expect((await t.chiama('POST', '/impegni/togli', {}, 400)).errore).toMatch(/id/);
    await t.chiama('POST', '/impegni/togli', { id: 'sal' }, 403, SCRIPT);
  });

  it('un impegno tolto e finito non sta più nell\'elenco', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await manda(fotografia([corso()]));
    await togli(ID);
    t.vaiA('2026-12-01T12:30:00Z');
    expect(await tolti()).toEqual([]);
  });
});
