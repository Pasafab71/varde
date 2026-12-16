// La vista Agenda e l'orario delle attività (docs/specifica-calendario-outlook.md, 1° dicembre 2026) sul
// database vero (`varde_test`). Martedì 1° dicembre 2026, le 11:25 a Roma.
import { describe, it, expect } from 'vitest';
import { eseguiGiroNotturno } from '../job/giroNotturno';
import { provaSulDb, titoli } from '../test/prova';

const t = provaSulDb('2026-12-01T10:25:00Z');
const OGGI = '2026-12-01';

const nuova = async (dati: Record<string, unknown>) => (await t.chiama('POST', '/attivita', { contesto: 'lavoro', ...dati })).id as string;
const leggi = async (id: string) => (await t.chiama('GET', `/attivita/${id}`)).attivita;
const orario = (b: { dalle: number; alle: number }) => {
  const hm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  return `${hm(b.dalle)}–${hm(b.alle)}`;
};

describe('l\'orario di un\'attività', () => {
  it('nasce con l\'ora dalla finestra Nuova attività, solo con la data', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const id = await nuova({ titolo: 'Inviare PO firmato', pianificataIl: OGGI, ora: '14:00', durataMin: 45 });
    expect(await leggi(id)).toMatchObject({ ora: '14:00', durataMin: 45 });
    expect(await leggi(await nuova({ titolo: 'Senza durata', pianificataIl: OGGI, ora: '09:30' }))).toMatchObject({ ora: '09:30', durataMin: 30 });
    const r = await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Senza data', ora: '10:00' }, 400);
    expect(r.errore).toMatch(/scegli prima la data/);
  });

  it('si colloca, si sposta, si allunga e si toglie con la stessa PATCH della data', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const id = await nuova({ titolo: 'Aggiornare il cronoprogramma', pianificataIl: OGGI });
    await t.chiama('PATCH', `/attivita/${id}`, { data: OGGI, ora: '15:15', durataMin: 30 });
    expect(await leggi(id)).toMatchObject({ pianificataIl: OGGI, ora: '15:15', durataMin: 30, rinvii: 0 });
    await t.chiama('PATCH', `/attivita/${id}`, { durataMin: 60 });
    expect(await leggi(id)).toMatchObject({ ora: '15:15', durataMin: 60 });
    // Di lato nella Settimana: cambia il giorno, tiene l'ora; in avanti conta un rinvio, come sempre.
    await t.chiama('PATCH', `/attivita/${id}`, { data: '2026-12-02', ora: '15:15', durataMin: 60 });
    expect(await leggi(id)).toMatchObject({ pianificataIl: '2026-12-02', ora: '15:15', durataMin: 60, rinvii: 1 });
    // Riportata fra quelle senza ora: perde l'ora e tiene la data.
    await t.chiama('PATCH', `/attivita/${id}`, { ora: null });
    expect(await leggi(id)).toMatchObject({ pianificataIl: '2026-12-02', ora: null, durataMin: null });
    const r = await t.chiama('PATCH', `/attivita/${id}`, { ora: '25:00' }, 400);
    expect(r.errore).toMatch(/14:30/);
  });

  it('un rinvio a un altro giorno toglie l\'ora; la data cambiata con l\'ora la tiene', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const id = await nuova({ titolo: 'Preparare SAL mensile', pianificataIl: OGGI, ora: '14:00', durataMin: 60 });
    await t.chiama('POST', `/attivita/${id}/rinvia`, { data: '2026-12-02' });
    expect(await leggi(id)).toMatchObject({ pianificataIl: '2026-12-02', ora: null, durataMin: null });
    await t.chiama('PATCH', `/attivita/${id}`, { pianificataIl: '2026-12-03', ora: '11:00', durataMin: 30 });
    expect(await leggi(id)).toMatchObject({ pianificataIl: '2026-12-03', ora: '11:00' });
    await t.chiama('PATCH', `/attivita/${id}`, { pianificataIl: null });
    expect(await leggi(id)).toMatchObject({ pianificataIl: null, ora: null });
  });

  it('su una delega l\'ora vale per il giorno del sollecito; delegare in un altro giorno la toglie', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const id = await nuova({ titolo: 'Mail a Legal', pianificataIl: OGGI, ora: '10:00' });
    await t.chiama('POST', `/attivita/${id}/delega`, { persona: 'Legal', canale: 'mail', sollecitoIl: '2026-12-04', tipo: 'risposta' });
    expect(await leggi(id)).toMatchObject({ sollecitoIl: '2026-12-04', ora: null });
    await t.chiama('PATCH', `/attivita/${id}`, { data: OGGI, ora: '16:00', durataMin: 15 });
    expect(await leggi(id)).toMatchObject({ sollecitoIl: OGGI, pianificataIl: null, ora: '16:00', durataMin: 15 });
  });

  it('il rinvio notturno sposta la data e toglie l\'ora, anche a una delega col sollecito passato', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const rinviata = await nuova({ titolo: 'Rimasta indietro', pianificataIl: OGGI, ora: '14:00' });
    const delega = await nuova({ titolo: 'Sollecitare Legal', pianificataIl: OGGI });
    await t.chiama('POST', `/attivita/${delega}/delega`, { persona: 'Legal', sollecitoIl: OGGI });
    await t.chiama('PATCH', `/attivita/${delega}`, { ora: '16:00' });
    const domani = await nuova({ titolo: 'Domani alle 9', pianificataIl: '2026-12-02', ora: '09:00' });
    t.vaiA('2026-12-01T23:30:00Z');
    expect(await eseguiGiroNotturno(t.pg.db, t.adesso(), 'Europe/Rome')).toMatchObject({ esito: 'fatto', attivitaRinviate: 1 });
    expect(await leggi(rinviata)).toMatchObject({ pianificataIl: '2026-12-02', rinvii: 1, ora: null, durataMin: null });
    expect(await leggi(delega)).toMatchObject({ sollecitoIl: OGGI, ora: null });
    expect(await leggi(domani)).toMatchObject({ ora: '09:00', durataMin: 30 });
  });

  it('le ricorrenti fanno nascere le occorrenze senza ora', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await t.chiama('POST', '/ricorrenze', { contesto: 'lavoro', titolo: 'Status report', regola: 'fissa', giorniSettimana: [2] });
    const oggi = await t.chiama('GET', '/viste/oggi?contesto=lavoro');
    expect(oggi.ricorrenti).toHaveLength(1);
    expect(oggi.ricorrenti[0]).toMatchObject({ titolo: 'Status report', ora: null, durataMin: null });
  });
});

describe('vista Agenda', () => {
  it('Oggi: attività dei due contesti, con l\'ora nella griglia; fasce libere da adesso', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await nuova({ titolo: 'Inviare PO firmato', pianificataIl: OGGI, ora: '14:00', durataMin: 45 });
    await nuova({ titolo: 'Rivedere il lavoro di Gianni', pianificataIl: OGGI, ora: '16:30', durataMin: 60 });
    await nuova({ titolo: 'Aggiornare il cronoprogramma', pianificataIl: OGGI });
    await t.chiama('POST', '/attivita', { contesto: 'personale', titolo: 'Pagare il bollo auto', pianificataIl: OGGI, ora: '13:00' });
    const v = await t.chiama('GET', '/viste/agenda?vista=oggi&contesto=lavoro');
    expect(v).toMatchObject({ vista: 'oggi', oggi: OGGI, adesso: '11:25', orario: { dalle: 540, alle: 1080 }, griglia: { dalle: 8, alle: 19 } });
    const g = v.giorni[0];
    expect(g.blocchi.map((b: { titolo: string; contesto: string; dalle: number; alle: number }) => `${b.titolo} ${orario(b)} ${b.contesto}`)).toEqual([
      'Pagare il bollo auto 13:00–13:30 personale', 'Inviare PO firmato 14:00–14:45 lavoro', 'Rivedere il lavoro di Gianni 16:30–17:30 lavoro',
    ]);
    expect(titoli(g.senzaOra)).toEqual(['Aggiornare il cronoprogramma']);
    expect(g.liberi.map(orario)).toEqual(['11:30–13:00', '13:30–14:00', '14:45–16:30', '17:30–18:00']);
  });

  it('Settimana: sette giorni; il fine settimana senza fasce libere', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await nuova({ titolo: 'Preparare SAL mensile', pianificataIl: '2026-12-02', ora: '14:00', durataMin: 60 });
    await nuova({ titolo: 'Stima CR Cleaning', pianificataIl: '2026-12-03' });
    const v = await t.chiama('GET', '/viste/agenda?vista=settimana&contesto=lavoro');
    expect(v.giorni.map((g: { data: string; weekend: boolean; liberi: unknown[] }) => [g.data, g.weekend, g.liberi.length])).toEqual([
      ['2026-12-01', false, 1], ['2026-12-02', false, 2], ['2026-12-03', false, 1], ['2026-12-04', false, 1],
      ['2026-12-05', true, 0], ['2026-12-06', true, 0], ['2026-12-07', false, 1],
    ]);
    expect(titoli(v.giorni[1].blocchi)).toEqual(['Preparare SAL mensile']);
    expect(titoli(v.giorni[2].senzaOra)).toEqual(['Stima CR Cleaning']);
  });

  it('la vista va scelta fra oggi, domani e settimana', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const r = await t.chiama('GET', '/viste/agenda?vista=mese&contesto=lavoro', undefined, 400);
    expect(r.errore).toMatch(/settimana/);
  });

  it('l\'orario di lavoro si imposta, e non finisce prima di cominciare', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    expect(await t.chiama('GET', '/impostazioni')).toMatchObject({ lavoroDalle: '09:00', lavoroAlle: '18:00' });
    expect(await t.chiama('PATCH', '/impostazioni', { lavoroDalle: '08:30', lavoroAlle: '17:30' })).toMatchObject({ lavoroDalle: '08:30', lavoroAlle: '17:30' });
    const r = await t.chiama('PATCH', '/impostazioni', { lavoroAlle: '08:00' }, 400);
    expect(r.errore).toMatch(/finisce prima di cominciare/);
    const v = await t.chiama('GET', '/viste/agenda?vista=domani&contesto=lavoro');
    expect(v.orario).toEqual({ dalle: 510, alle: 1050 });
    // Le impostazioni non si svuotano fra una prova e l'altra: si rimettono come erano.
    await t.chiama('PATCH', '/impostazioni', { lavoroDalle: '09:00', lavoroAlle: '18:00' });
  });
});
