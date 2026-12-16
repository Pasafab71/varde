// Montaggio della Fase 5, con l'API finta: l'Inbox con le voci della bozza, l'appunto veloce, i
// comandi, il conteggio rosso nella barra, la risposta riportata nel dettaglio di una delega, e il
// riquadro «Dalla mail» nel dettaglio di un task nato da una mail.

import { afterEach, describe, it, expect, vi } from 'vitest';
import { screen, fireEvent, within } from '@testing-library/react';
import { attendi, montaApp, nuovaApi, OGGI } from '../../test/monta';

/** Il link di Outlook sul web che il pannello salva, e quello per l'app dell'iPhone che Varde ne ricava. */
const OUTLOOK_WEB = 'https://outlook.office365.com/owa/?ItemID=AAMkAGI2-TG93_AAA%3D&exvsurl=1&viewmodel=ReadMessageItem';
const OUTLOOK_APP = 'ms-outlook://emails/message/AAMkAGI2-TG93_AAA=?account=fabrizio@esempio.it';

/** Varde aperta sull'iPhone: l'app Outlook si apre con il suo link. */
function suIPhone() {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15');
}
afterEach(() => vi.restoreAllMocks());

function dati() {
  const api = nuovaApi();
  const beta = api.scheda({ titolo: 'Rinnovo contratto Cliente Beta', colore: '#c2410c' });
  const release = api.scheda({ titolo: 'Release 3.2', colore: '#15803d' });
  api.stato.ultimoGiro = `${OGGI}T12:00:00Z`;
  const proroga = api.voce({
    richiesta: 'Ci confermate entro venerdì se è possibile spostare la consegna al 15 dicembre?', mittenteNome: 'Paolo Neri',
    mittenteEmail: 'p.neri@clientebeta.it', oggetto: 'Proroga termini consegna', tipo: 'da_rispondere', dataMail: '2026-11-16T17:42:00Z',
    propostaSchedaId: beta.id, propostaScadenza: '2026-11-20', threadId: 't1', creataAt: '2026-11-16T18:00:00Z',
    riferimento: OUTLOOK_WEB, casella: 'fabrizio@esempio.it',
  });
  const slide = api.voce({
    richiesta: 'Mi servirebbero le slide aggiornate sulla release entro martedì prossimo.', mittenteNome: 'Sara Conti', mittenteEmail: 's.conti@nordlab.example',
    oggetto: 'Materiale per il comitato', tipo: 'da_fare', dataMail: `${OGGI}T08:15:00Z`, propostaSchedaId: release.id,
    propostaTitolo: 'Preparare le slide della release per il comitato',
  });
  const appunto = api.voce({ fonte: 'appunto', richiesta: 'Ricordarsi di chiedere il preventivo per il corso', dispositivo: 'iPhone', dataMail: `${OGGI}T07:10:00Z` });
  return { api, beta, release, proroga, slide, appunto };
}

describe('Inbox', () => {
  it('le voci della bozza: fonte, tipo, quando, mittente, oggetto, richiesta testuale, proposta', async () => {
    dati();
    await montaApp('/inbox');
    expect(screen.getByText('Lavoro · 3 da smistare · ultimo giro della posta alle 13:00')).toBeTruthy();
    const voce = screen.getByRole('article', { name: 'Proroga termini consegna' });
    expect(within(voce).getByText('Outlook')).toBeTruthy();
    expect(within(voce).getByText('da rispondere')).toBeTruthy();
    expect(within(voce).getByText('ieri 18:42')).toBeTruthy();
    expect(voce.textContent).toContain('Da: Paolo Neri <p.neri@clientebeta.it>');
    expect(within(voce).getByText('«Ci confermate entro venerdì se è possibile spostare la consegna al 15 dicembre?»')).toBeTruthy();
    expect(within(voce).getByText('Rinnovo contratto Cliente Beta')).toBeTruthy();
    expect(within(voce).getByText('scadenza proposta ven 20 nov')).toBeTruthy();
    const slide = screen.getByRole('article', { name: 'Materiale per il comitato' });
    expect(within(slide).getByText('da fare')).toBeTruthy();
    expect(within(slide).getByText('nuovo task: «Preparare le slide della release per il comitato»')).toBeTruthy();
    const appunto = screen.getByRole('article', { name: 'Ricordarsi di chiedere il preventivo per il corso' });
    expect(appunto.textContent).toContain('Da: tu, da iPhone');
    // Senza attività e senza Area la proposta non mostra niente.
    expect(appunto.querySelector('.etichetta-percorso')).toBeNull();
    expect(appunto.textContent).not.toContain('Proposta:');
    // Sul Mac «Apri la mail» apre Outlook sul web; senza riferimento (l'appunto, la mail del giro senza link) non c'è.
    expect(within(voce).getByRole('link', { name: 'Apri la mail' }).getAttribute('href')).toBe(OUTLOOK_WEB);
    expect(within(slide).queryByRole('link', { name: 'Apri la mail' })).toBeNull();
    expect(within(appunto).queryByRole('link', { name: 'Apri la mail' })).toBeNull();
  });

  it('Crea task: la voce esce e una riga dice dove è finito il task; Fuori dalle attività, Un giorno e Scarta', async () => {
    const { api, proroga, slide, appunto } = dati();
    await montaApp('/inbox');
    fireEvent.click(within(screen.getByRole('article', { name: 'Proroga termini consegna' })).getByRole('button', { name: 'Crea task' }));
    await attendi();
    expect(api.scritture().at(-1)).toEqual({ metodo: 'POST', percorso: `/inbox/${proroga.id}/accetta`, corpo: {} });
    expect(screen.queryByRole('article', { name: 'Proroga termini consegna' })).toBeNull();
    expect(api.attivita.at(-1)).toMatchObject({ titolo: 'Proroga termini consegna', pianificataIl: OGGI, scadenza: '2026-11-20' });
    const esito = screen.getByRole('status');
    expect(esito.textContent).toContain('Task creato. «Proroga termini consegna» è nell\'attività «Rinnovo contratto Cliente Beta», per oggi.');
    // «Apri il task» apre il dettaglio, con la mail da cui è nato.
    fireEvent.click(within(esito).getByRole('button', { name: 'Apri il task' }));
    await attendi();
    const finestra = screen.getByRole('dialog', { name: 'Proroga termini consegna' });
    const mail = within(finestra).getByRole('region', { name: 'Dalla mail' });
    expect(within(mail).getByText('Dalla mail · Outlook, ricevuta lun 16 nov, 18:42')).toBeTruthy();
    expect(mail.textContent).toContain('Da: Paolo Neri <p.neri@clientebeta.it>');
    expect(mail.textContent).toContain('Oggetto: Proroga termini consegna');
    expect(within(mail).getByText('«Ci confermate entro venerdì se è possibile spostare la consegna al 15 dicembre?»')).toBeTruthy();
    // Sul Mac l'app Outlook non si apre su una mail precisa: «Apri la mail» porta a Outlook sul web.
    expect(within(mail).getByRole('link', { name: 'Apri la mail' }).getAttribute('href')).toBe(OUTLOOK_WEB);
    expect(within(mail).queryByRole('link', { name: 'Apri in Outlook sul web' })).toBeNull();
    fireEvent.click(within(finestra).getAllByRole('button', { name: 'Chiudi' }).at(-1)!);
    await attendi();

    fireEvent.click(within(screen.getByRole('article', { name: 'Materiale per il comitato' })).getByRole('button', { name: 'Fuori dalle attività' }));
    await attendi();
    expect(api.scritture().at(-1)).toEqual({ metodo: 'POST', percorso: `/inbox/${slide.id}/accetta`, corpo: { schedaId: null } });
    expect(screen.getByRole('status').textContent).toContain('Task creato. «Preparare le slide della release per il comitato» è per oggi.');
    fireEvent.click(within(screen.getByRole('status')).getByRole('button', { name: 'Chiudi l\'avviso' }));
    expect(screen.queryByRole('status')).toBeNull();
    fireEvent.click(within(screen.getByRole('article', { name: /preventivo/ })).getByRole('button', { name: 'Scarta' }));
    await attendi();
    expect(api.scritture().at(-1)?.percorso).toBe(`/inbox/${appunto.id}/scarta`);
    expect(screen.getByText(/Niente da smistare/)).toBeTruthy();
  });

  it('sull\'iPhone «Apri la mail» apre l\'app Outlook, con Outlook sul web accanto nel dettaglio', async () => {
    suIPhone();
    const { proroga } = dati();
    await montaApp('/inbox');
    const voce = screen.getByRole('article', { name: 'Proroga termini consegna' });
    expect(within(voce).getByRole('link', { name: 'Apri la mail' }).getAttribute('href')).toBe(OUTLOOK_APP);
    expect(within(voce).queryByRole('link', { name: 'Apri in Outlook sul web' })).toBeNull();
    fireEvent.click(within(voce).getByRole('button', { name: 'Crea task' }));
    await attendi();
    expect(screen.queryByRole('article', { name: 'Proroga termini consegna' })).toBeNull();
    fireEvent.click(within(screen.getByRole('status')).getByRole('button', { name: 'Apri il task' }));
    await attendi();
    const mail = within(screen.getByRole('dialog')).getByRole('region', { name: 'Dalla mail' });
    expect(within(mail).getByRole('link', { name: 'Apri la mail' }).getAttribute('href')).toBe(OUTLOOK_APP);
    expect(within(mail).getByRole('link', { name: 'Apri in Outlook sul web' }).getAttribute('href')).toBe(OUTLOOK_WEB);
    expect(proroga.stato).toBe('smistata');
  });

  it('Aggiungi a un\'attività… sceglie attività, titolo e date', async () => {
    const { api, release, proroga } = dati();
    await montaApp('/inbox');
    fireEvent.click(within(screen.getByRole('article', { name: 'Proroga termini consegna' })).getByRole('button', { name: 'Aggiungi a un\'attività…' }));
    await attendi();
    const finestra = screen.getByRole('dialog', { name: 'Aggiungi a un\'attività' });
    fireEvent.change(within(finestra).getByLabelText('Attività'), { target: { value: release.id } });
    fireEvent.change(within(finestra).getByLabelText('Task'), { target: { value: 'Rispondere sulla proroga' } });
    // Con un'attività l'Area non c'è: è quella dell'attività.
    expect(within(finestra).queryByLabelText('Area')).toBeNull();
    fireEvent.click(within(finestra).getByRole('button', { name: 'Crea task' }));
    await attendi();
    expect(api.scritture().at(-1)).toEqual({
      metodo: 'POST', percorso: `/inbox/${proroga.id}/accetta`,
      corpo: { schedaId: release.id, titolo: 'Rispondere sulla proroga', pianificataIl: OGGI, scadenza: '2026-11-20' },
    });
  });

  it('Aggiungi a un\'attività… senza attività: si sceglie l\'Area, che parte da quella proposta', async () => {
    const { api, slide } = dati();
    const clienti = api.area('Clienti');
    const formazione = api.area('Formazione');
    const proposta = api.voce({ richiesta: 'Il corso parte a gennaio.', oggetto: 'Re: Corso Online', propostaAreaId: clienti.id });
    await montaApp('/inbox');
    fireEvent.click(within(screen.getByRole('article', { name: 'Re: Corso Online' })).getByRole('button', { name: 'Aggiungi a un\'attività…' }));
    await attendi();
    let finestra = screen.getByRole('dialog', { name: 'Aggiungi a un\'attività' });
    const area = within(finestra).getByLabelText('Area') as HTMLSelectElement;
    expect(area.value).toBe(clienti.id);
    expect([...area.options].map((o) => o.textContent)).toEqual(['Nessuna', 'Clienti', 'Formazione']);
    fireEvent.change(area, { target: { value: formazione.id } });
    fireEvent.change(within(finestra).getByLabelText('Pianificato'), { target: { value: '2026-11-20' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Crea task' }));
    await attendi();
    expect(api.scritture().at(-1)).toEqual({
      metodo: 'POST', percorso: `/inbox/${proposta.id}/accetta`,
      corpo: { schedaId: null, areaId: formazione.id, progettoId: null, titolo: 'Re: Corso Online', pianificataIl: '2026-11-20', scadenza: null },
    });
    expect(api.attivita.at(-1)).toMatchObject({ schedaId: null, areaId: formazione.id });
    expect(screen.getByRole('status').textContent).toContain('«Re: Corso Online» è nell\'Area «Formazione», per ven 20 nov.');

    // Passando da un'attività a «Nessuna» compare l'Area. «Nessuna» come Area manda null.
    fireEvent.click(within(screen.getByRole('article', { name: 'Materiale per il comitato' })).getByRole('button', { name: 'Aggiungi a un\'attività…' }));
    await attendi();
    finestra = screen.getByRole('dialog', { name: 'Aggiungi a un\'attività' });
    expect(within(finestra).queryByLabelText('Area')).toBeNull();
    expect((within(finestra).getByLabelText('Attività') as HTMLSelectElement).options[0].textContent).toBe('Nessuna');
    fireEvent.change(within(finestra).getByLabelText('Attività'), { target: { value: '' } });
    expect((within(finestra).getByLabelText('Area') as HTMLSelectElement).value).toBe('');
    fireEvent.click(within(finestra).getByRole('button', { name: 'Crea task' }));
    await attendi();
    expect(api.scritture().at(-1)?.corpo).toMatchObject({ schedaId: null, areaId: null });
    expect(api.scritture().at(-1)?.percorso).toBe(`/inbox/${slide.id}/accetta`);
  });

  it('«+ Nuova attività»: l\'attività nasce con il nome, nell\'Area e nel progetto scelti, con il task dentro', async () => {
    const { api } = dati();
    const clienti = api.area('Clienti');
    const gaia = api.cartella({ nome: 'Progetto Gaia', areaId: clienti.id });
    const fase3 = api.progetto({ nome: 'Fase 3', areaId: clienti.id, cartellaId: gaia.id });
    const manutenzione = api.progetto({ nome: 'Manutenzione', areaId: clienti.id });
    const ticket = api.scheda({ titolo: 'Ticket', areaId: clienti.id, progettoId: manutenzione.id });
    const offerta = api.voce({ richiesta: 'Ci mandate l\'offerta per il secondo anno?', oggetto: 'Offerta secondo anno', propostaAreaId: clienti.id });
    await montaApp('/inbox');
    fireEvent.click(within(screen.getByRole('article', { name: 'Offerta secondo anno' })).getByRole('button', { name: 'Aggiungi a un\'attività…' }));
    await attendi();
    const finestra = screen.getByRole('dialog', { name: 'Aggiungi a un\'attività' });
    const attivita = within(finestra).getByLabelText('Attività') as HTMLSelectElement;
    // Le attività dei progetti si scelgono anche loro, con il nome del progetto davanti.
    expect([...attivita.options].map((o) => o.textContent)).toEqual(['Nessuna', '+ Nuova attività', 'Manutenzione › Ticket', 'Rinnovo contratto Cliente Beta', 'Release 3.2']);
    expect([...attivita.querySelectorAll('optgroup')].map((g) => g.label)).toEqual(['Clienti', 'Senza Area']);
    expect([...attivita.options].find((o) => o.textContent === 'Manutenzione › Ticket')!.value).toBe(ticket.id);
    fireEvent.change(attivita, { target: { value: 'nuova' } });
    const nome = within(finestra).getByLabelText('Nome dell\'attività') as HTMLInputElement;
    expect(nome.value).toBe('Offerta secondo anno');
    expect((within(finestra).getByLabelText('Area') as HTMLSelectElement).value).toBe(clienti.id);
    // I progetti dell'Area, anche quelli dentro una cartella.
    const progetto = within(finestra).getByLabelText('Progetto') as HTMLSelectElement;
    expect([...progetto.options].map((o) => o.textContent)).toEqual(['Nessuno', 'Progetto Gaia › Fase 3', 'Manutenzione']);
    // Senza nome non nasce niente, e l'errore sta accanto al campo.
    fireEvent.change(nome, { target: { value: '  ' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Crea attività e task' }));
    expect(finestra.textContent).toContain('Scrivi il nome dell\'attività.');
    expect(api.scritture()).toEqual([]);
    fireEvent.change(nome, { target: { value: 'Offerta Delta' } });
    fireEvent.change(progetto, { target: { value: fase3.id } });
    fireEvent.change(within(finestra).getByLabelText('Task'), { target: { value: 'Preparare l\'offerta' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Crea attività e task' }));
    await attendi();
    const scritta = api.scritture().at(-1)!;
    expect(scritta.percorso).toBe(`/inbox/${offerta.id}/accetta`);
    expect(scritta.corpo).toEqual({
      nuovaScheda: { titolo: 'Offerta Delta', colore: expect.stringMatching(/^#[0-9a-f]{6}$/) }, areaId: clienti.id, progettoId: fase3.id,
      titolo: 'Preparare l\'offerta', pianificataIl: OGGI, scadenza: null,
    });
    const nata = api.schede.at(-1)!;
    expect(nata).toMatchObject({ titolo: 'Offerta Delta', areaId: clienti.id, progettoId: fase3.id });
    expect(api.attivita.at(-1)).toMatchObject({ titolo: 'Preparare l\'offerta', schedaId: nata.id, areaId: null });
    const esito = screen.getByRole('status');
    expect(esito.textContent).toContain('Attività «Offerta Delta» creata nel progetto «Fase 3», con il task «Preparare l\'offerta» per oggi.');
    expect(within(esito).getByRole('button', { name: 'Apri l\'attività' })).toBeTruthy();
  });

  it('«Nessuna» attività: il task va anche in un progetto dell\'Area; cambiando l\'Area il progetto si perde', async () => {
    const { api } = dati();
    const clienti = api.area('Clienti');
    const formazione = api.area('Formazione');
    const delta = api.progetto({ nome: 'Delta', areaId: clienti.id });
    const voce = api.voce({ richiesta: 'Serve un preventivo.', oggetto: 'Preventivo', propostaAreaId: clienti.id });
    await montaApp('/inbox');
    fireEvent.click(within(screen.getByRole('article', { name: 'Preventivo' })).getByRole('button', { name: 'Aggiungi a un\'attività…' }));
    await attendi();
    const finestra = screen.getByRole('dialog', { name: 'Aggiungi a un\'attività' });
    fireEvent.change(within(finestra).getByLabelText('Progetto'), { target: { value: delta.id } });
    fireEvent.change(within(finestra).getByLabelText('Area'), { target: { value: formazione.id } });
    // Formazione non ha progetti: il campo sparisce, e il progetto non parte.
    expect(within(finestra).queryByLabelText('Progetto')).toBeNull();
    fireEvent.change(within(finestra).getByLabelText('Area'), { target: { value: clienti.id } });
    fireEvent.change(within(finestra).getByLabelText('Progetto'), { target: { value: delta.id } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Crea task' }));
    await attendi();
    expect(api.scritture().at(-1)).toEqual({
      metodo: 'POST', percorso: `/inbox/${voce.id}/accetta`,
      corpo: { schedaId: null, areaId: clienti.id, progettoId: delta.id, titolo: 'Preventivo', pianificataIl: OGGI, scadenza: null },
    });
    expect(api.attivita.at(-1)).toMatchObject({ schedaId: null, areaId: clienti.id, progettoId: delta.id });
    expect(screen.getByRole('status').textContent).toContain('Task creato. «Preventivo» è nel progetto «Delta», per oggi.');
  });

  it('l\'appunto veloce va in Inbox; la barra conta le voci in rosso', async () => {
    const { api } = dati();
    await montaApp('/inbox');
    const voce = screen.getByRole('navigation', { name: 'Navigazione' }).querySelector('a[href="/inbox"] .conteggio') as HTMLElement;
    expect(voce.textContent).toBe('3');
    expect(voce.className).toContain('urgente');
    fireEvent.change(screen.getByLabelText('Appunto veloce'), { target: { value: 'Prenotare la sala' } });
    fireEvent.submit(screen.getByLabelText('Appunto veloce').closest('form')!);
    await attendi();
    expect(api.scritture().at(-1)).toEqual({ metodo: 'POST', percorso: '/inbox/appunto', corpo: { contesto: 'lavoro', testo: 'Prenotare la sala', dispositivo: 'Mac' } });
    expect(screen.getByRole('article', { name: 'Prenotare la sala' })).toBeTruthy();
  });

  it('una voce tornata da Un giorno: Riattiva, Lascia in Un giorno, Scarta', async () => {
    const api = nuovaApi();
    const tedesco = api.att({ titolo: 'Corso di tedesco', stato: 'un_giorno' });
    api.voce({ fonte: 'riguarda', richiesta: 'Corso di tedesco', oggetto: 'Da Un giorno', rientro: { tipo: 'attivita', id: tedesco.id } });
    await montaApp('/inbox');
    const voce = screen.getByRole('article', { name: 'Da Un giorno' });
    expect(within(voce).getByText('Da riguardare')).toBeTruthy();
    expect(within(voce).getByRole('button', { name: 'Riattiva' })).toBeTruthy();
    expect(within(voce).getByRole('button', { name: 'Lascia in Un giorno' })).toBeTruthy();
  });
});

describe('i task nati dalla posta', () => {
  it('la riga dice «da rispondere» e da dove viene; il dettaglio di una delega riporta la risposta', async () => {
    const api = nuovaApi();
    const marco = api.persona('Marco Bianchi');
    api.att({ titolo: 'Rispondere a Paolo Neri', pianificataIl: OGGI, origine: 'outlook', tipoPosta: 'da_rispondere', postaRicevutaAt: '2026-11-16T17:42:00Z' });
    const dati = api.att({
      titolo: 'Dati di consumo', personaId: marco.id, delegataIl: '2026-11-12', canale: 'mail', sollecitoIl: OGGI,
      rispostaArrivataAt: '2026-11-16T16:05:00Z', rispostaDa: 'Marco Bianchi', rispostaOggetto: 'R: Dati di consumo per offerta Nimbo',
      rispostaTesto: 'Ti allego i consumi degli ultimi 12 mesi.',
    });
    api.collegamenti.set(dati.id, { fonte: 'gmail', threadId: 't', riferimento: 'https://mail.google.com/mail/u/0/#all/abc' });
    await montaApp();
    const riga = screen.getByRole('button', { name: 'Rispondere a Paolo Neri' }).closest('.riga') as HTMLElement;
    expect(within(riga).getByText('da rispondere')).toBeTruthy();
    expect(within(riga).getByText('Outlook · ricevuta ieri 18:42')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Dati di consumo' }));
    await attendi();
    const finestra = screen.getByRole('dialog');
    expect(within(finestra).getByText('Risposta arrivata nel thread collegato')).toBeTruthy();
    expect(finestra.textContent).toContain('Da: Marco Bianchi · lun 16 nov, 17:05');
    expect(within(finestra).getByText('«Ti allego i consumi degli ultimi 12 mesi.»')).toBeTruthy();
    expect(within(finestra).getByRole('link', { name: 'Apri la mail' }).getAttribute('href')).toBe('https://mail.google.com/mail/u/0/#all/abc');
  });

  it('una voce di Claude da una trascrizione: in Inbox e nel dettaglio, con chi l\'ha chiesta e il documento', async () => {
    const api = nuovaApi();
    const v = api.voce({
      fonte: 'claude', tipo: 'da_fare', mittenteNome: 'Marco Bianchi', oggetto: 'Riunione SAL Nimbo, 23 novembre', dataMail: '2026-11-16T09:30:00Z',
      richiesta: 'Fabrizio, mi mandi entro giovedì la tabella dei costi del secondo anno?', propostaTitolo: 'Mandare a Marco la tabella dei costi',
      riferimento: 'Trascrizioni/2026-11-23 Riunione SAL Nimbo.txt',
    });
    await montaApp('/inbox');
    const voce = screen.getByRole('article', { name: 'Riunione SAL Nimbo, 23 novembre' });
    expect(within(voce).getByText('Claude')).toBeTruthy();
    expect(voce.textContent).toContain('Da: Marco Bianchi');
    expect(within(voce).getByRole('button', { name: 'Copia il percorso del documento' })).toBeTruthy();
    fireEvent.click(within(voce).getByRole('button', { name: 'Crea task' }));
    await attendi();
    expect(api.scritture().at(-1)?.percorso).toBe(`/inbox/${v.id}/accetta`);
    fireEvent.click(within(screen.getByRole('status')).getByRole('button', { name: 'Apri il task' }));
    await attendi();
    const blocco = within(screen.getByRole('dialog')).getByRole('region', { name: 'Da Claude' });
    expect(within(blocco).getByText('Da Claude, lun 16 nov, 10:30')).toBeTruthy();
    expect(blocco.textContent).toContain('Da: Marco Bianchi');
    expect(blocco.textContent).toContain('Oggetto: Riunione SAL Nimbo, 23 novembre');
    expect(within(blocco).getByText('«Fabrizio, mi mandi entro giovedì la tabella dei costi del secondo anno?»')).toBeTruthy();
    expect(within(blocco).getByRole('button', { name: 'Copia il percorso del documento' })).toBeTruthy();
  });

  it('un task nato da una mail del giro, con il percorso del file: il riquadro offre di copiarlo', async () => {
    const api = nuovaApi();
    const v = api.voce({ richiesta: 'Mandateci il calendario.', mittenteNome: 'Ufficio acquisti', oggetto: 'Calendario', riferimento: 'Posta/2026-11-16 Calendario.eml' });
    await montaApp('/inbox');
    fireEvent.click(within(screen.getByRole('article', { name: 'Calendario' })).getByRole('button', { name: 'Crea task' }));
    await attendi();
    expect(api.scritture().at(-1)?.percorso).toBe(`/inbox/${v.id}/accetta`);
    fireEvent.click(within(screen.getByRole('status')).getByRole('button', { name: 'Apri il task' }));
    await attendi();
    const mail = within(screen.getByRole('dialog')).getByRole('region', { name: 'Dalla mail' });
    expect(within(mail).getByText('«Mandateci il calendario.»')).toBeTruthy();
    expect(within(mail).getByRole('button', { name: 'Copia il percorso della mail' })).toBeTruthy();
    expect(within(mail).queryByRole('link')).toBeNull();
  });
});
