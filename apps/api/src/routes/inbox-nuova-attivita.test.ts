// «+ Nuova attività» dall'Inbox (richiesta di Fabrizio del 3 dicembre 2026), sul database vero
// (`varde_test`): dalla finestra «Aggiungi a un'attività…» nasce un'attività nuova, in un'Area e in un
// progetto, con il task della voce dentro. E un task fuori dalle attività va anche in un progetto.
// Martedì 17 novembre 2026, le 10 a Roma.
import { describe, it, expect } from 'vitest';
import { TOKEN_GIRO } from '../test/accesso';
import { provaSulDb, titoli } from '../test/prova';

const t = provaSulDb('2026-11-17T09:00:00Z');
const GIRO = { 'x-servizio-client-id': TOKEN_GIRO };

const mail = (messageId: string, proposta: Record<string, unknown> = {}) => ({
  fonte: 'outlook', messageId, threadId: `thread-${messageId}`, mittente: 'Paolo Neri <p.neri@clientedelta.it>',
  data: '2026-11-16T17:42:00Z', oggetto: 'Richiesta di offerta', tipo: 'da_fare',
  richiesta: 'Ci mandate un\'offerta per il secondo anno di assistenza?', proposta, riferimento: `Posta/${messageId}.eml`,
});

/** L'Area Clienti con il progetto Delta, e un progetto in un'altra Area. */
async function clienti() {
  const area = (await t.chiama('POST', '/aree', { contesto: 'lavoro', nome: 'Clienti' })).id as string;
  const delta = (await t.chiama('POST', '/progetti', { contesto: 'lavoro', areaId: area, nome: 'Delta' })).id as string;
  const altra = (await t.chiama('POST', '/aree', { contesto: 'lavoro', nome: 'Formazione' })).id as string;
  const corsi = (await t.chiama('POST', '/progetti', { contesto: 'lavoro', areaId: altra, nome: 'Corsi' })).id as string;
  return { area, delta, altra, corsi };
}

async function voce(messageId: string, proposta: Record<string, unknown> = {}) {
  await t.chiama('POST', '/ingresso/posta', mail(messageId, proposta), 200, GIRO);
  return (await t.chiama('GET', '/viste/inbox?contesto=lavoro')).voci.find((v: { messageId: string }) => v.messageId === messageId).id as string;
}

const quanteSchede = async () => Number((await t.pg.pool.query('select count(*) from schede')).rows[0].count);

describe('«+ Nuova attività» dall\'Inbox', () => {
  it('l\'attività nasce nell\'Area e nel progetto scelti, con il task della voce dentro e il collegamento alla mail', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { area, delta } = await clienti();
    const id = await voce('offerta-1', { area: 'Formazione' });
    const r = await t.chiama('POST', `/inbox/${id}/accetta`, {
      nuovaScheda: { titolo: 'Offerta Delta secondo anno', colore: '#c2410c' }, areaId: area, progettoId: delta,
      titolo: 'Preparare l\'offerta', pianificataIl: '2026-11-18', scadenza: '2026-11-20',
    });
    expect(r.creata).toMatchObject({
      titolo: 'Preparare l\'offerta', scheda: 'Offerta Delta secondo anno', schedaNuova: true, area: 'Clienti', progetto: 'Delta',
      pianificataIl: '2026-11-18', unGiorno: false,
    });
    const s = await t.chiama('GET', `/schede/${r.creata.schedaId}`);
    expect(s.scheda).toMatchObject({ titolo: 'Offerta Delta secondo anno', colore: '#c2410c', areaId: area, progettoId: delta, stato: 'attiva' });
    expect(titoli(s.attivita)).toEqual(['Preparare l\'offerta']);
    const d = await t.chiama('GET', `/attivita/${r.attivitaId}`);
    expect(d.attivita).toMatchObject({ schedaId: r.creata.schedaId, areaId: null, progettoId: null, pianificataIl: '2026-11-18', scadenza: '2026-11-20', origine: 'outlook' });
    expect(d.collegamento).toMatchObject({ fonte: 'outlook', threadId: 'thread-offerta-1' });
    // L'attività è nel progetto: la pagina del progetto la mostra.
    const p = await t.chiama('GET', `/viste/progetti/${delta}`);
    expect(JSON.stringify(p)).toContain('Offerta Delta secondo anno');
    expect((await t.chiama('GET', '/viste/inbox?contesto=lavoro')).totale).toBe(0);
  });

  it('senza progetto sta nell\'Area; senza Area sta fuori dalle Aree; in Un giorno il task resta in Un giorno', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { area } = await clienti();
    const a = await t.chiama('POST', `/inbox/${await voce('a')}/accetta`, { nuovaScheda: { titolo: 'Solo Area', colore: '#0ea5e9' }, areaId: area, progettoId: null });
    expect(a.creata).toMatchObject({ scheda: 'Solo Area', area: 'Clienti', progetto: null, pianificataIl: '2026-11-17' });
    expect((await t.chiama('GET', `/schede/${a.creata.schedaId}`)).scheda).toMatchObject({ areaId: area, progettoId: null });
    const b = await t.chiama('POST', `/inbox/${await voce('b', { area: 'Clienti' })}/accetta`, { nuovaScheda: { titolo: 'Senza Area', colore: '#0ea5e9' }, areaId: null });
    expect(b.creata).toMatchObject({ scheda: 'Senza Area', area: null, progetto: null });
    expect((await t.chiama('GET', `/schede/${b.creata.schedaId}`)).scheda).toMatchObject({ areaId: null, progettoId: null });
    const c = await t.chiama('POST', `/inbox/${await voce('c')}/accetta`, { nuovaScheda: { titolo: 'Per un giorno', colore: '#0ea5e9' }, areaId: area, unGiorno: true });
    expect(c.creata).toMatchObject({ scheda: 'Per un giorno', schedaNuova: true, unGiorno: true, pianificataIl: null });
  });

  it('un progetto di un\'altra Area, un progetto chiuso, un nome vuoto o un colore sbagliato non creano niente', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { area, delta, corsi } = await clienti();
    const id = await voce('errori');
    const prova = (corpo: Record<string, unknown>, atteso: number) => t.chiama('POST', `/inbox/${id}/accetta`, { areaId: area, ...corpo }, atteso);
    expect((await prova({ nuovaScheda: { titolo: 'X', colore: '#0ea5e9' }, progettoId: corsi }, 400)).errore).toMatch(/di un'altra Area/);
    expect((await prova({ nuovaScheda: { titolo: '  ', colore: '#0ea5e9' } }, 400)).errore).toMatch(/Nome dell'attività/);
    await prova({ nuovaScheda: { titolo: 'X', colore: 'rosso' } }, 400);
    await t.chiama('POST', `/progetti/${delta}/chiudi`);
    expect((await prova({ nuovaScheda: { titolo: 'X', colore: '#0ea5e9' }, progettoId: delta }, 409)).errore).toMatch(/è chiuso/);
    expect(await quanteSchede()).toBe(0);
    expect((await t.chiama('GET', '/viste/inbox?contesto=lavoro')).totale).toBe(1);
  });

  it('da una voce di una riunione, senza progetto scelto, l\'attività nasce nel progetto della riunione', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const alfa = (await t.chiama('POST', '/aree', { contesto: 'lavoro', nome: 'Alfa' })).id;
    const gaia = (await t.chiama('POST', '/progetti', { contesto: 'lavoro', areaId: alfa, nome: 'Progetto Gaia' })).id;
    await t.chiama('POST', '/ingresso/riunione', {
      contesto: 'lavoro', chiave: 'dixit/sal', titolo: 'SAL Progetto Gaia', data: '2026-11-16', fonte: 'dixit', area: 'Alfa', progetto: 'Progetto Gaia',
      resoconto: '<p>Stato.</p>', cose: [{ chiave: 'sal-1', richiesta: 'Valutiamo i test di carico.', da: 'Donata Gatti', proposta: { area: 'Alfa' } }],
    }, 200, GIRO);
    const id = (await t.chiama('GET', '/viste/inbox?contesto=lavoro')).voci[0].id;
    const r = await t.chiama('POST', `/inbox/${id}/accetta`, { nuovaScheda: { titolo: 'Test di carico', colore: '#0ea5e9' }, areaId: alfa });
    expect(r.creata).toMatchObject({ scheda: 'Test di carico', area: 'Alfa', progetto: 'Progetto Gaia' });
    expect((await t.chiama('GET', `/schede/${r.creata.schedaId}`)).scheda).toMatchObject({ areaId: alfa, progettoId: gaia });
  });
});

describe('un task fuori dalle attività, in un progetto', () => {
  it('con «Nessuna» attività il task va nell\'Area e nel progetto scelti', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { area, delta, corsi } = await clienti();
    const r = await t.chiama('POST', `/inbox/${await voce('sciolto')}/accetta`, { schedaId: null, areaId: area, progettoId: delta });
    expect(r.creata).toMatchObject({ scheda: null, schedaId: null, schedaNuova: false, area: 'Clienti', progetto: 'Delta' });
    expect((await t.chiama('GET', `/attivita/${r.attivitaId}`)).attivita).toMatchObject({ schedaId: null, areaId: area, progettoId: delta });
    await t.chiama('POST', `/inbox/${await voce('sbagliato')}/accetta`, { schedaId: null, areaId: area, progettoId: corsi }, 400);
  });
});
