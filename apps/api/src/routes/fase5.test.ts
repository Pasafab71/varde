// Inbox e ingresso sul database vero (`varde_test`). Martedì 17 novembre 2026, le 10 a Roma.
// Il criterio di accettazione della Fase 5: una voce mandata con lo script compare in Inbox,
// rimandandola non si duplica, e un evento `risposta_ricevuta` sul thread segna «risposta arrivata»
// sulla delega collegata.
import { describe, it, expect } from 'vitest';
import { eseguiGiroNotturno } from '../job/giroNotturno';
import { TOKEN_GIRO } from '../test/accesso';
import { provaSulDb, titoli } from '../test/prova';

const t = provaSulDb('2026-11-17T09:00:00Z');
const GIRO = { 'x-servizio-client-id': TOKEN_GIRO };

const voceProroga = {
  fonte: 'outlook', messageId: '<proroga-1@clientebeta.it>', threadId: 'thread-proroga', mittente: 'Paolo Neri <p.neri@clientebeta.it>',
  data: '2026-11-16T17:42:00Z', oggetto: 'Proroga termini consegna', tipo: 'da_rispondere',
  richiesta: 'Ci confermate entro venerdì se è possibile spostare la consegna al 15 dicembre?',
  proposta: { scheda: 'Rinnovo contratto Cliente Beta', scadenza: '2026-11-20' }, riferimento: 'Posta/2026-11-16 Proroga.eml',
};

describe('ingresso della posta', () => {
  it('una voce entra in Inbox; rimandata non si duplica; il giro segna l\'ora', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const scheda = (await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Rinnovo contratto Cliente Beta', colore: '#c2410c' })).id;
    const primo = await t.chiama('POST', '/ingresso/posta', { fonte: 'outlook', voci: [voceProroga] }, 200, GIRO);
    expect(primo).toMatchObject({ create: 1, doppioni: 0 });
    const secondo = await t.chiama('POST', '/ingresso/posta', voceProroga, 200, GIRO);
    expect(secondo).toMatchObject({ create: 0, doppioni: 1 });

    const inbox = await t.chiama('GET', '/viste/inbox?contesto=lavoro');
    expect(inbox).toMatchObject({ totale: 1, ultimoGiro: '2026-11-17T09:00:00.000Z', fonte: 'outlook' });
    expect(inbox.voci[0]).toMatchObject({
      fonte: 'outlook', tipo: 'da_rispondere', mittenteNome: 'Paolo Neri', mittenteEmail: 'p.neri@clientebeta.it', oggetto: 'Proroga termini consegna',
      richiesta: voceProroga.richiesta, propostaScadenza: '2026-11-20', proposta: { scheda: { id: scheda, titolo: 'Rinnovo contratto Cliente Beta' } },
    });
    expect((await t.chiama('GET', '/viste/barra?contesto=lavoro')).conteggi.inbox).toBe(1);
    // Gmail va nel Personale.
    await t.chiama('POST', '/ingresso/posta', { ...voceProroga, fonte: 'gmail', messageId: 'g-1' }, 200, GIRO);
    expect((await t.chiama('GET', '/viste/inbox?contesto=personale')).totale).toBe(1);
  });

  it('un service token entra solo dalle rotte di ingresso, e i dati si controllano', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await t.chiama('GET', '/viste/inbox?contesto=lavoro', undefined, 403, GIRO);
    await t.chiama('POST', '/ingresso/posta', { ...voceProroga, fonte: 'yahoo' }, 400, GIRO);
    await t.chiama('POST', '/ingresso/posta', { ...voceProroga, richiesta: '' }, 400, GIRO);
    await t.chiama('POST', '/ingresso/posta', { ...voceProroga, tipo: 'urgente' }, 400, GIRO);
  });

  it('Accetta crea l\'attività nella scheda proposta, per oggi, con il collegamento; la risposta inviata la chiude', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const scheda = (await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Rinnovo contratto Cliente Beta', colore: '#c2410c' })).id;
    await t.chiama('POST', '/ingresso/posta', voceProroga, 200, GIRO);
    const voce = (await t.chiama('GET', '/viste/inbox?contesto=lavoro')).voci[0];
    const { attivitaId, creata } = await t.chiama('POST', `/inbox/${voce.id}/accetta`);
    // La risposta dice dove è finita l'attività: l'Inbox lo scrive, perché la voce sparisce.
    expect(creata).toEqual({
      id: attivitaId, titolo: 'Proroga termini consegna', scheda: 'Rinnovo contratto Cliente Beta', schedaId: scheda, schedaNuova: false,
      area: null, progetto: null, pianificataIl: '2026-11-17', unGiorno: false,
    });
    const d = await t.chiama('GET', `/attivita/${attivitaId}`);
    expect(d.attivita).toMatchObject({ titolo: 'Proroga termini consegna', schedaId: scheda, pianificataIl: '2026-11-17', scadenza: '2026-11-20', origine: 'outlook', tipoPosta: 'da_rispondere', postaRicevutaAt: '2026-11-16T17:42:00.000Z' });
    expect(d.collegamento).toEqual({ fonte: 'outlook', threadId: 'thread-proroga', riferimento: 'Posta/2026-11-16 Proroga.eml' });
    // I dati della mail restano visibili nel dettaglio dell'attività, con la richiesta parola per parola.
    expect(d.mail).toEqual({
      fonte: 'outlook', mittenteNome: 'Paolo Neri', mittenteEmail: 'p.neri@clientebeta.it', data: '2026-11-16T17:42:00.000Z',
      oggetto: 'Proroga termini consegna', richiesta: voceProroga.richiesta, riferimento: 'Posta/2026-11-16 Proroga.eml', casella: null,
    });
    expect((await t.chiama('GET', '/viste/inbox?contesto=lavoro')).totale).toBe(0);
    await t.chiama('POST', `/inbox/${voce.id}/accetta`, {}, 409);

    const esito = await t.chiama('POST', '/ingresso/thread', { tipo: 'risposta_inviata', fonte: 'outlook', threadId: 'thread-proroga' }, 200, GIRO);
    expect(esito).toEqual({ chiuse: 1, risposte: 0 });
    expect((await t.chiama('GET', `/attivita/${attivitaId}`)).attivita.stato).toBe('fatta');
  });

  it('Altra scheda, Attività sciolta, Un giorno, Scarta; l\'appunto veloce', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const altra = (await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Release 3.2', colore: '#15803d' })).id;
    for (const [i, m] of ['a', 'b', 'c', 'd'].entries()) {
      await t.chiama('POST', '/ingresso/posta', { ...voceProroga, messageId: m, oggetto: `Mail ${i + 1}`, proposta: { titolo: `Attività ${i + 1}`, area: 'Clienti' } }, 200, GIRO);
    }
    const voci = (await t.chiama('GET', '/viste/inbox?contesto=lavoro')).voci;
    const a = (await t.chiama('POST', `/inbox/${voci[0].id}/accetta`, { schedaId: altra, titolo: 'Slide per il comitato', scadenza: '2026-11-24' })).attivitaId;
    const b = (await t.chiama('POST', `/inbox/${voci[1].id}/accetta`, { schedaId: null })).attivitaId;
    const rc = await t.chiama('POST', `/inbox/${voci[2].id}/accetta`, { unGiorno: true });
    expect(rc.creata).toMatchObject({ titolo: 'Attività 3', scheda: null, area: 'Clienti', pianificataIl: null, unGiorno: true });
    const c = rc.attivitaId;
    await t.chiama('POST', `/inbox/${voci[3].id}/scarta`);
    expect((await t.chiama('GET', `/attivita/${a}`)).attivita).toMatchObject({ titolo: 'Slide per il comitato', schedaId: altra, scadenza: '2026-11-24' });
    expect((await t.chiama('GET', `/attivita/${b}`)).attivita).toMatchObject({ titolo: 'Attività 2', schedaId: null, area: { nome: 'Clienti' } });
    expect((await t.chiama('GET', `/attivita/${c}`)).attivita).toMatchObject({ stato: 'un_giorno' });
    expect((await t.chiama('GET', '/viste/inbox?contesto=lavoro')).totale).toBe(0);

    await t.chiama('POST', '/inbox/appunto', { contesto: 'lavoro', testo: 'Chiedere il preventivo del corso', dispositivo: 'iPhone' });
    const appunto = (await t.chiama('GET', '/viste/inbox?contesto=lavoro')).voci[0];
    expect(appunto).toMatchObject({ fonte: 'appunto', richiesta: 'Chiedere il preventivo del corso', dispositivo: 'iPhone' });
    const nata = (await t.chiama('POST', `/inbox/${appunto.id}/accetta`)).attivitaId;
    const dettaglioAppunto = await t.chiama('GET', `/attivita/${nata}`);
    expect(dettaglioAppunto.attivita).toMatchObject({ titolo: 'Chiedere il preventivo del corso', origine: 'appunto', pianificataIl: '2026-11-17' });
    // Un appunto non è una mail: il dettaglio non ha il riquadro «Dalla mail».
    expect(dettaglioAppunto.mail).toBeNull();
  });

  it('Altra scheda con un\'attività sciolta: l\'Area scelta, nessuna Area, un\'Area di un altro contesto', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const area = (await t.chiama('POST', '/aree', { contesto: 'lavoro', nome: 'Formazione' })).id;
    const personale = (await t.chiama('POST', '/aree', { contesto: 'personale', nome: 'Casa' })).id;
    for (const m of ['x', 'y', 'z']) {
      await t.chiama('POST', '/ingresso/posta', { ...voceProroga, messageId: m, proposta: { area: 'Clienti' } }, 200, GIRO);
    }
    const voci = (await t.chiama('GET', '/viste/inbox?contesto=lavoro'));
    expect(voci.aree.map((a: { nome: string }) => a.nome).sort()).toEqual(['Clienti', 'Formazione']);
    expect(voci.domani).toBe('2026-11-18');
    const [x, y, z] = voci.voci;
    const rx = await t.chiama('POST', `/inbox/${x.id}/accetta`, { schedaId: null, areaId: area, pianificataIl: '2026-11-19' });
    expect(rx.creata).toMatchObject({ scheda: null, area: 'Formazione', pianificataIl: '2026-11-19', unGiorno: false });
    expect((await t.chiama('GET', `/attivita/${rx.attivitaId}`)).attivita).toMatchObject({ schedaId: null, areaId: area });
    const ry = await t.chiama('POST', `/inbox/${y.id}/accetta`, { schedaId: null, areaId: null });
    expect((await t.chiama('GET', `/attivita/${ry.attivitaId}`)).attivita).toMatchObject({ schedaId: null, areaId: null });
    await t.chiama('POST', `/inbox/${z.id}/accetta`, { schedaId: null, areaId: personale }, 409);
    expect((await t.chiama('GET', '/viste/inbox?contesto=lavoro')).totale).toBe(1);
  });
});

describe('voci di Claude', () => {
  /** Una cosa da fare trovata da Claude nella trascrizione di una riunione. */
  const dallaRiunione = {
    contesto: 'lavoro', chiave: '2026-11-23 Riunione SAL Nimbo.txt#1', da: 'Marco Bianchi',
    oggetto: 'Riunione SAL Nimbo, 23 novembre', data: '2026-11-23T10:30:00+01:00',
    richiesta: 'Fabrizio, mi mandi entro giovedì la tabella dei costi del secondo anno?',
    proposta: { scheda: 'Offerta Nimbo', titolo: 'Mandare a Marco la tabella dei costi del secondo anno', scadenza: '2026-11-26' },
    riferimento: 'Trascrizioni/2026-11-23 Riunione SAL Nimbo.txt',
  };

  it('entrano in Inbox con la fonte Claude, una volta sola, senza toccare il giro della posta', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const nimbo = (await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Offerta Nimbo', colore: '#2f68c4' })).id;
    const primo = await t.chiama('POST', '/ingresso/claude', {
      voci: [dallaRiunione, { contesto: 'personale', chiave: '2026-11-23 Nota vocale.m4a#1', richiesta: 'Ricordarmi di prenotare il dentista.', proposta: { area: 'Salute' } }],
    }, 200, GIRO);
    expect(primo).toMatchObject({ create: 2, doppioni: 0 });
    // Rimandata, la stessa chiave è un doppione.
    expect(await t.chiama('POST', '/ingresso/claude', dallaRiunione, 200, GIRO)).toMatchObject({ create: 0, doppioni: 1, voci: [{ chiave: dallaRiunione.chiave, esito: 'doppione' }] });

    const lavoro = await t.chiama('GET', '/viste/inbox?contesto=lavoro');
    expect(lavoro).toMatchObject({ totale: 1, ultimoGiro: null });
    expect(lavoro.voci[0]).toMatchObject({
      fonte: 'claude', tipo: 'da_fare', mittenteNome: 'Marco Bianchi', oggetto: 'Riunione SAL Nimbo, 23 novembre', dataMail: '2026-11-23T09:30:00.000Z',
      richiesta: dallaRiunione.richiesta, propostaScadenza: '2026-11-26', riferimento: dallaRiunione.riferimento,
      proposta: { scheda: { id: nimbo, titolo: 'Offerta Nimbo' } },
    });
    const personale = await t.chiama('GET', '/viste/inbox?contesto=personale');
    expect(personale.voci[0]).toMatchObject({ fonte: 'claude', richiesta: 'Ricordarmi di prenotare il dentista.', proposta: { area: { nome: 'Salute' } } });

    // Le schede e le Aree fra cui Claude sceglie la proposta, nei due contesti.
    await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Release 3.2', colore: '#15803d', area: 'Prodotto' });
    const elenco = await t.chiama('GET', '/ingresso/schede', undefined, 200, GIRO);
    expect(elenco.schede.map((x: { titolo: string; contesto: string; stato: string; area: string | null }) => [x.titolo, x.contesto, x.stato, x.area]))
      .toEqual([['Offerta Nimbo', 'lavoro', 'attiva', null], ['Release 3.2', 'lavoro', 'attiva', 'Prodotto']]);
    expect(elenco.aree).toEqual([{ nome: 'Prodotto', contesto: 'lavoro' }, { nome: 'Salute', contesto: 'personale' }]);

    // Creata l'attività, nasce da Claude e il dettaglio ne mostra la richiesta.
    const { attivitaId } = await t.chiama('POST', `/inbox/${lavoro.voci[0].id}/accetta`);
    const d = await t.chiama('GET', `/attivita/${attivitaId}`);
    expect(d.attivita).toMatchObject({ titolo: 'Mandare a Marco la tabella dei costi del secondo anno', schedaId: nimbo, scadenza: '2026-11-26', origine: 'claude' });
    expect(d.collegamento).toBeNull();
    expect(d.mail).toMatchObject({ fonte: 'claude', mittenteNome: 'Marco Bianchi', richiesta: dallaRiunione.richiesta, riferimento: dallaRiunione.riferimento });
  });

  it('i dati si controllano, e una voce sbagliata in un elenco non ne fa entrare nessuna', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await t.chiama('POST', '/ingresso/claude', { ...dallaRiunione, chiave: '' }, 400, GIRO);
    await t.chiama('POST', '/ingresso/claude', { ...dallaRiunione, contesto: 'ufficio' }, 400, GIRO);
    await t.chiama('POST', '/ingresso/claude', { ...dallaRiunione, richiesta: ' ' }, 400, GIRO);
    await t.chiama('POST', '/ingresso/claude', { ...dallaRiunione, tipo: 'urgente' }, 400, GIRO);
    await t.chiama('POST', '/ingresso/claude', { ...dallaRiunione, proposta: { scadenza: '26/11/2026' } }, 400, GIRO);
    // Una voce sbagliata in un elenco non ne fa entrare nessuna.
    await t.chiama('POST', '/ingresso/claude', { voci: [dallaRiunione, { ...dallaRiunione, chiave: 'x', contesto: '' }] }, 400, GIRO);
    expect((await t.chiama('GET', '/viste/inbox?contesto=lavoro')).totale).toBe(0);
  });
});

describe('thread e deleghe', () => {
  it('la risposta della persona nel thread collegato segna «risposta arrivata», con il testo, e impara l\'indirizzo', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await t.chiama('POST', '/ingresso/posta', { ...voceProroga, messageId: 'dati-1', threadId: 'thread-dati', proposta: { titolo: 'Dati di consumo' } }, 200, GIRO);
    const voce = (await t.chiama('GET', '/viste/inbox?contesto=lavoro')).voci[0];
    const { attivitaId } = await t.chiama('POST', `/inbox/${voce.id}/accetta`);
    await t.chiama('POST', `/attivita/${attivitaId}/delega`, { persona: 'Marco Bianchi', canale: 'mail', sollecitoIl: '2026-11-20' });

    // Scrive qualcun altro: niente.
    expect(await t.chiama('POST', '/ingresso/thread', { tipo: 'risposta_ricevuta', fonte: 'outlook', threadId: 'thread-dati', mittente: 'Giulia <g@x.it>' }, 200, GIRO))
      .toEqual({ chiuse: 0, risposte: 0 });
    const esito = await t.chiama('POST', '/ingresso/thread', {
      eventi: [{
        tipo: 'risposta_ricevuta', fonte: 'outlook', threadId: 'thread-dati', mittente: { nome: 'Marco Bianchi', email: 'M.Bianchi@nordlab.example' },
        data: '2026-11-16T16:05:00Z', oggetto: 'R: Dati di consumo per offerta Nimbo', testo: 'Ti allego i consumi degli ultimi 12 mesi.',
      }],
    }, 200, GIRO);
    expect(esito).toEqual({ chiuse: 0, risposte: 1 });
    const d = (await t.chiama('GET', `/attivita/${attivitaId}`)).attivita;
    expect(d).toMatchObject({
      rispostaArrivataAt: '2026-11-16T16:05:00.000Z', sollecitoIl: '2026-11-17', rispostaDa: 'Marco Bianchi',
      rispostaOggetto: 'R: Dati di consumo per offerta Nimbo', rispostaTesto: 'Ti allego i consumi degli ultimi 12 mesi.',
    });
    expect(titoli((await t.chiama('GET', '/viste/oggi?contesto=lavoro')).solleciti)).toEqual(['Dati di consumo']);
    expect((await t.chiama('GET', '/persone'))[0].email).toEqual(['m.bianchi@nordlab.example']);
  });
});

describe('ripresa da Claude e schede in corso', () => {
  it('Claude scrive il punto di ripresa per titolo; le schede in corso di entrambi i contesti', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const s = (await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Offerta Nimbo', colore: '#2f68c4' })).id;
    await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Far visionare la bozza', schedaId: s });
    await t.chiama('POST', `/schede/${s}/stato`, { stato: 'in_corso' });
    const p = (await t.chiama('POST', '/schede', { contesto: 'personale', titolo: 'Trasloco', colore: '#be185d' })).id;
    await t.chiama('POST', `/schede/${p}/stato`, { stato: 'in_corso' });

    expect(await t.chiama('GET', '/ingresso/schede-in-corso', undefined, 200, GIRO)).toMatchObject([
      { id: s, titolo: 'Offerta Nimbo', contesto: 'lavoro', prossimaAzione: 'Far visionare la bozza', ripresa: null },
      { id: p, titolo: 'Trasloco', contesto: 'personale' },
    ]);
    await t.chiama('POST', '/ingresso/ripresa', { scheda: 'offerta nimbo', testo: 'Bozza completa fino al capitolo 4.' }, 200, GIRO);
    const card = (await t.chiama('GET', '/viste/in-corso?contesto=lavoro')).schede[0];
    expect(card.ripresa).toEqual({ testo: 'Bozza completa fino al capitolo 4.', autore: 'claude', at: '2026-11-17T09:00:00.000Z' });
    const errore = await t.chiama('POST', '/ingresso/ripresa', { scheda: 'Fjorden', testo: 'x' }, 404, GIRO);
    expect(errore.errore).toContain('In corso: Offerta Nimbo, Trasloco');
  });
});

describe('Un giorno torna in Inbox', () => {
  it('alla data «riguarda il» la voce torna in Inbox; Accetta la riattiva', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const id = (await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Corso di tedesco' })).id;
    await t.chiama('POST', `/attivita/${id}/un-giorno`, { riguardaIl: '2026-11-19' });
    await eseguiGiroNotturno(t.pg.db, new Date('2026-11-18T23:05:00Z'), 'Europe/Rome');
    t.vaiA('2026-11-19T09:00:00Z');
    const inbox = await t.chiama('GET', '/viste/inbox?contesto=lavoro');
    expect(inbox.voci).toMatchObject([{ fonte: 'riguarda', richiesta: 'Corso di tedesco', rientro: { tipo: 'attivita', id } }]);
    expect((await t.chiama('GET', `/attivita/${id}`)).attivita).toMatchObject({ stato: 'un_giorno', riguardaIl: null });
    await t.chiama('POST', `/inbox/${inbox.voci[0].id}/accetta`);
    expect((await t.chiama('GET', `/attivita/${id}`)).attivita.stato).toBe('aperta');
  });
});

describe('Eliminare una scheda', () => {
  it('cancella la scheda e tutti i suoi task; la mail resta in Inbox fra le smistate, senza attività', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const scheda = (await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Rinnovo contratto Cliente Beta', colore: '#c2410c' })).id;
    const altra = (await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Offerta Nimbo', colore: '#2f68c4' })).id;
    await t.chiama('POST', '/ingresso/posta', voceProroga, 200, GIRO);
    const voce = (await t.chiama('GET', '/viste/inbox?contesto=lavoro')).voci[0];
    const dallaMail = (await t.chiama('POST', `/inbox/${voce.id}/accetta`)).attivitaId;
    const delegata = (await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Bozza del contratto', schedaId: scheda })).id;
    await t.chiama('POST', `/attivita/${delegata}/delega`, { persona: 'Paolo Neri', canale: 'mail', sollecitoIl: '2026-11-20' });
    const fatta = (await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Chiamare l\'ufficio legale', schedaId: scheda })).id;
    await t.chiama('POST', `/attivita/${fatta}/fatta`);
    const resta = (await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Slide per il comitato', schedaId: altra })).id;

    expect(await t.chiama('DELETE', `/schede/${scheda}`)).toEqual({ ok: true, attivita: 3 });

    await t.chiama('GET', `/schede/${scheda}`, undefined, 404);
    for (const id of [dallaMail, delegata, fatta]) await t.chiama('GET', `/attivita/${id}`, undefined, 404);
    expect((await t.chiama('GET', `/attivita/${resta}`)).attivita.titolo).toBe('Slide per il comitato');
    const barra = await t.chiama('GET', '/viste/barra?contesto=lavoro');
    expect(barra.gruppi.flatMap((g: { schede: { titolo: string }[] }) => titoli(g.schede))).toEqual(['Offerta Nimbo']);
    // La mail era già smistata: rimandata, resta un doppione e non torna da smistare.
    expect(await t.chiama('POST', '/ingresso/posta', voceProroga, 200, GIRO)).toMatchObject({ create: 0, doppioni: 1 });
    expect((await t.chiama('GET', '/viste/inbox?contesto=lavoro')).totale).toBe(0);
    await t.chiama('DELETE', `/schede/${scheda}`, undefined, 404);
  });

  it('una scheda tornata in Inbox da Un giorno lascia l\'Inbox con lei', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const scheda = (await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Sito nuovo', colore: '#2f68c4' })).id;
    await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Scegliere il tema', schedaId: scheda });
    await t.chiama('POST', `/schede/${scheda}/stato`, { stato: 'un_giorno', riguardaIl: '2026-11-19' });
    await eseguiGiroNotturno(t.pg.db, new Date('2026-11-18T23:05:00Z'), 'Europe/Rome');
    t.vaiA('2026-11-19T09:00:00Z');
    expect((await t.chiama('GET', '/viste/inbox?contesto=lavoro')).voci).toMatchObject([{ fonte: 'riguarda', rientro: { tipo: 'scheda', id: scheda } }]);

    expect(await t.chiama('DELETE', `/schede/${scheda}`)).toEqual({ ok: true, attivita: 1 });
    expect((await t.chiama('GET', '/viste/inbox?contesto=lavoro')).totale).toBe(0);
  });
});
