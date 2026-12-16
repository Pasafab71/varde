// Il componente «Invia a Varde» per Outlook sul database vero (`varde_test`): codice personale, limite
// di richieste, schede del pannello, voce in Inbox con le regole del giro della posta.
// Domenica 22 novembre 2026, le 10 a Roma.
import { afterAll, beforeAll, describe, it, expect } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { costruisciApp } from '../server';
import { configurazioneDiProva, creaFirmatario, EMAIL, TOKEN_GIRO, type Firmatario } from '../test/accesso';
import { provaSulDb } from '../test/prova';

const t = provaSulDb('2026-11-22T09:00:00Z');
const GIRO = { 'x-servizio-client-id': TOKEN_GIRO };
const colore = '#2f68c4';

async function codiceNuovo(): Promise<string> {
  return (await t.chiama('POST', '/impostazioni/outlook/codice')).codice;
}
const conCodice = (codice: string) => ({ authorization: `Bearer ${codice}` });

/** La mail come la manda il pannello: Message-ID senza parentesi, conversazione in forma EWS. */
const dalPannello = {
  messageId: 'AM6PR0102MB1234@eurprd01.prod.outlook.com',
  threadId: 'AAQkAGI2/TG93+AAA=',
  mittente: { nome: 'Paolo Neri', email: 'P.Neri@clientebeta.it' },
  data: '2026-11-21T17:42:00.000Z',
  oggetto: 'Proroga termini consegna',
  tipo: 'da_rispondere',
  richiesta: 'Ci confermate entro venerdì se è possibile spostare la consegna al 15 dicembre?',
  proposta: { titolo: 'Rispondere a Paolo sulla proroga', scadenza: '2026-11-27' },
  riferimento: 'https://outlook.office365.com/owa/?ItemID=AAMk&exvsurl=1&viewmodel=ReadMessageItem',
  casella: 'Fabrizio@Esempio.it',
};

describe('codice personale', () => {
  it('senza codice, o con un codice sbagliato, le rotte di Outlook rispondono 401', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    expect(await t.chiama('GET', '/outlook/schede', undefined, 401)).toEqual({ errore: 'Codice non valido.' });
    await t.chiama('POST', '/outlook/voce', dalPannello, 401);
    // Nessun codice generato: anche un codice qualunque è sbagliato.
    await t.chiama('GET', '/outlook/schede', undefined, 401, conCodice('varde_qualunque'));
    await codiceNuovo();
    await t.chiama('GET', '/outlook/schede', undefined, 401, conCodice('varde_qualunque'));
    await t.chiama('GET', '/outlook/schede', undefined, 401, { authorization: 'Basic abc' });
  });

  it('si genera in Impostazioni, vale finché non se ne genera un altro', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    expect(await t.chiama('GET', '/impostazioni/outlook')).toEqual({ generatoAt: null });
    const primo = await codiceNuovo();
    expect(primo).toMatch(/^varde_[A-Za-z0-9_-]{32}$/);
    expect(await t.chiama('GET', '/impostazioni/outlook')).toEqual({ generatoAt: '2026-11-22T09:00:00.000Z' });
    await t.chiama('GET', '/outlook/schede', undefined, 200, conCodice(primo));

    t.vaiA('2026-11-22T10:00:00Z');
    const secondo = await codiceNuovo();
    expect(secondo).not.toBe(primo);
    await t.chiama('GET', '/outlook/schede', undefined, 401, conCodice(primo));
    await t.chiama('GET', '/outlook/schede', undefined, 200, conCodice(secondo));
    expect(await t.chiama('GET', '/impostazioni/outlook')).toEqual({ generatoAt: '2026-11-22T10:00:00.000Z' });
  });

  it('il codice vale solo per Outlook: le altre rotte non lo accettano', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const codice = await codiceNuovo();
    // In sviluppo le altre rotte passano comunque (AUTH_DEV_BYPASS). La prova vera, con Access, è
    // nel blocco qui sotto. Qui si controlla che il codice non dia l'identità di Outlook altrove.
    expect(await t.chiama('GET', '/utente', undefined, 200, conCodice(codice))).toEqual({ tipo: 'persona', email: EMAIL });
  });

  it('oltre 60 richieste al minuto dallo stesso indirizzo: 429, anche con il codice giusto', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const codice = await codiceNuovo();
    const ip = { ...conCodice(codice), 'cf-connecting-ip': '203.0.113.7' };
    for (let i = 0; i < 60; i++) await t.chiama('GET', '/outlook/schede', undefined, 200, ip);
    expect(await t.chiama('GET', '/outlook/schede', undefined, 429, ip)).toEqual({ errore: 'Troppe richieste. Riprova fra un minuto.' });
    // Un altro indirizzo non ne risente; dopo un minuto si riparte.
    await t.chiama('GET', '/outlook/schede', undefined, 200, { ...conCodice(codice), 'cf-connecting-ip': '203.0.113.8' });
    t.vaiA('2026-11-22T09:01:00Z');
    await t.chiama('GET', '/outlook/schede', undefined, 200, ip);
  });
});

describe('accesso con Cloudflare Access davanti', () => {
  let f: Firmatario;
  let app: FastifyInstance;
  beforeAll(async () => {
    if (!t.attivo()) return;
    f = await creaFirmatario();
    app = await costruisciApp({ config: configurazioneDiProva(), db: t.pg.db, chiavi: f.chiavi, orologio: () => new Date('2026-11-22T09:00:00Z') });
  });
  afterAll(async () => { await app?.close(); });

  it('su /outlook/* il JWT di Access non basta, e altrove il codice non basta', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const codice = await codiceNuovo();
    const jwt = { 'cf-access-jwt-assertion': await f.firma({ email: EMAIL }) };
    expect((await app.inject({ method: 'GET', url: '/outlook/schede', headers: jwt })).statusCode).toBe(401);
    expect((await app.inject({ method: 'GET', url: '/outlook/schede', headers: conCodice(codice) })).statusCode).toBe(200);
    expect((await app.inject({ method: 'GET', url: '/viste/barra?contesto=lavoro', headers: conCodice(codice) })).statusCode).toBe(401);
    expect((await app.inject({ method: 'GET', url: '/impostazioni/outlook', headers: conCodice(codice) })).statusCode).toBe(401);
    expect((await app.inject({ method: 'GET', url: '/viste/barra?contesto=lavoro', headers: jwt })).statusCode).toBe(200);
  });
});

describe('pannello di Outlook', () => {
  it('le schede fra cui scegliere: in corso e attive del Lavoro, prima quelle in corso', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const codice = await codiceNuovo();
    const nuova = async (titolo: string, contesto = 'lavoro') => (await t.chiama('POST', '/schede', { contesto, titolo, colore })).id;
    await nuova('Rinnovo Cliente Beta');
    const offerta = await nuova('Offerta Nimbo');
    await t.chiama('POST', `/schede/${offerta}/stato`, { stato: 'in_corso' });
    const ferma = await nuova('Analisi rimandata');
    await t.chiama('POST', `/schede/${ferma}/stato`, { stato: 'un_giorno' });
    await nuova('Casa', 'personale');
    const schede = await t.chiama('GET', '/outlook/schede', undefined, 200, conCodice(codice));
    expect(schede.map((s: { titolo: string; stato: string }) => [s.titolo, s.stato])).toEqual([['Offerta Nimbo', 'in_corso'], ['Rinnovo Cliente Beta', 'attiva']]);
    expect(schede[0]).toEqual({ id: offerta, titolo: 'Offerta Nimbo', colore, stato: 'in_corso' });
  });

  it('la mail entra nell\'Inbox del Lavoro con la scheda proposta, senza segnare il giro della posta', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const codice = await codiceNuovo();
    const scheda = (await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Rinnovo Cliente Beta', colore })).id;
    const esito = await t.chiama('POST', '/outlook/voce', { ...dalPannello, proposta: { ...dalPannello.proposta, scheda } }, 200, conCodice(codice));
    expect(esito).toMatchObject({ esito: 'creata' });

    const inbox = await t.chiama('GET', '/viste/inbox?contesto=lavoro');
    expect(inbox).toMatchObject({ totale: 1, ultimoGiro: null });
    expect(inbox.voci[0]).toMatchObject({
      id: esito.id, fonte: 'outlook', messageId: '<AM6PR0102MB1234@eurprd01.prod.outlook.com>', threadId: 'AAQkAGI2-TG93_AAA=',
      mittenteNome: 'Paolo Neri', mittenteEmail: 'p.neri@clientebeta.it', dataMail: '2026-11-21T17:42:00.000Z', oggetto: 'Proroga termini consegna',
      tipo: 'da_rispondere', richiesta: dalPannello.richiesta, propostaTitolo: 'Rispondere a Paolo sulla proroga', propostaScadenza: '2026-11-27',
      riferimento: dalPannello.riferimento, casella: 'fabrizio@esempio.it', proposta: { scheda: { id: scheda, titolo: 'Rinnovo Cliente Beta' } },
    });
    expect((await t.chiama('GET', '/viste/inbox?contesto=personale')).totale).toBe(0);

    // Creata l'attività, il dettaglio mostra la mail con la casella, per il link all'app Outlook.
    const { attivitaId } = await t.chiama('POST', `/inbox/${esito.id}/accetta`);
    expect((await t.chiama('GET', `/attivita/${attivitaId}`)).mail).toMatchObject({
      fonte: 'outlook', oggetto: 'Proroga termini consegna', richiesta: dalPannello.richiesta, riferimento: dalPannello.riferimento, casella: 'fabrizio@esempio.it',
    });
  });

  it('una mail già entrata, dal pulsante o dal giro, entra una volta sola', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const codice = await codiceNuovo();
    const primo = await t.chiama('POST', '/outlook/voce', dalPannello, 200, conCodice(codice));
    expect(await t.chiama('POST', '/outlook/voce', dalPannello, 200, conCodice(codice))).toEqual({ esito: 'doppione', id: primo.id, stato: 'da_smistare' });
    // Il giro trova la stessa mail, con le parentesi angolari: è un doppione.
    const giro = await t.chiama('POST', '/ingresso/posta', { fonte: 'outlook', voci: [{ ...dalPannello, fonte: 'outlook', messageId: '<AM6PR0102MB1234@eurprd01.prod.outlook.com>' }] }, 200, GIRO);
    expect(giro).toMatchObject({ create: 0, doppioni: 1 });
    expect((await t.chiama('GET', '/viste/inbox?contesto=lavoro')).totale).toBe(1);

    // Accettata, resta un doppione, con il suo stato.
    await t.chiama('POST', `/inbox/${primo.id}/accetta`);
    expect(await t.chiama('POST', '/outlook/voce', dalPannello, 200, conCodice(codice))).toEqual({ esito: 'doppione', id: primo.id, stato: 'smistata' });
  });

  it('una mail scartata torna in Inbox, con i dati del pannello', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const codice = await codiceNuovo();
    await t.chiama('POST', '/ingresso/posta', { fonte: 'outlook', voci: [{ ...dalPannello, fonte: 'outlook', tipo: 'da_fare', richiesta: 'Testo intero della mail', proposta: {} }] }, 200, GIRO);
    const voce = (await t.chiama('GET', '/viste/inbox?contesto=lavoro')).voci[0];
    await t.chiama('POST', `/inbox/${voce.id}/scarta`);
    expect((await t.chiama('GET', '/viste/inbox?contesto=lavoro')).totale).toBe(0);

    t.vaiA('2026-11-22T11:00:00Z');
    expect(await t.chiama('POST', '/outlook/voce', dalPannello, 200, conCodice(codice))).toEqual({ esito: 'riaperta', id: voce.id });
    const inbox = await t.chiama('GET', '/viste/inbox?contesto=lavoro');
    expect(inbox.totale).toBe(1);
    expect(inbox.voci[0]).toMatchObject({ id: voce.id, stato: 'da_smistare', tipo: 'da_rispondere', richiesta: dalPannello.richiesta, propostaTitolo: 'Rispondere a Paolo sulla proroga', creataAt: '2026-11-22T11:00:00.000Z' });
  });

  it('la risposta inviata nel thread chiude l\'attività, anche se il giro scrive il thread in forma REST', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const codice = await codiceNuovo();
    const { id } = await t.chiama('POST', '/outlook/voce', dalPannello, 200, conCodice(codice));
    const { attivitaId } = await t.chiama('POST', `/inbox/${id}/accetta`, { schedaId: null });
    expect(await t.chiama('POST', '/ingresso/thread', { tipo: 'risposta_inviata', fonte: 'outlook', threadId: 'AAQkAGI2-TG93_AAA=' }, 200, GIRO)).toEqual({ chiuse: 1, risposte: 0 });
    expect((await t.chiama('GET', `/attivita/${attivitaId}`)).attivita.stato).toBe('fatta');
  });

  it('i dati si controllano come nel giro della posta', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const codice = await codiceNuovo();
    expect(await t.chiama('POST', '/outlook/voce', { ...dalPannello, richiesta: '  ' }, 400, conCodice(codice))).toEqual({ errore: 'richiesta: il testo è obbligatorio.' });
    await t.chiama('POST', '/outlook/voce', { ...dalPannello, messageId: '' }, 400, conCodice(codice));
    await t.chiama('POST', '/outlook/voce', { ...dalPannello, tipo: 'urgente' }, 400, conCodice(codice));
    await t.chiama('POST', '/outlook/voce', { ...dalPannello, proposta: { scadenza: 'venerdì' } }, 400, conCodice(codice));
    expect((await t.chiama('GET', '/viste/inbox?contesto=lavoro')).totale).toBe(0);
  });
});
