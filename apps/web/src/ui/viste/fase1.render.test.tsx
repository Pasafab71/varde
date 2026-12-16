// Montaggio delle viste della Fase 1, con l'API finta: Oggi, Tutti i task, la pagina dell'attività, la barra
// laterale e le finestre. Si controlla quello che si vede e quello che l'interfaccia chiede al server.

import { describe, it, expect } from 'vitest';
import { screen, fireEvent, within } from '@testing-library/react';
import type { ApiFinta } from '../../test/apiFinta';
import { attendi, montaApp, nuovaApi, OGGI } from '../../test/monta';

const sezione = (nome: string) => screen.getByRole('region', { name: nome });
const titoliIn = (contenitore: HTMLElement) => [...contenitore.querySelectorAll('.riga-titolo')].map((b) => b.textContent);
const ultimaScrittura = (api: ApiFinta) => api.scritture().at(-1);
/** Il titolo della pagina, senza l'etichetta del livello («Area», «Attività») che lo precede nell'h1. */
const titoloPagina = () => {
  const h1 = screen.getByRole('heading', { level: 1 });
  return h1.textContent!.slice(h1.querySelector('.etichetta-tipo')?.textContent?.length ?? 0).trim();
};
/** Il percorso in testa alla pagina, fino al livello sopra («Lavoro › Clienti»). Anche il dettaglio del task ne ha uno. */
const percorsoInTesta = () => within(document.querySelector('.testa-livello') as HTMLElement).getByRole('navigation', { name: 'Percorso' });
const vociPercorso = () => within(percorsoInTesta()).getAllByRole('link').map((a) => a.textContent);

/** I dati della bozza, in piccolo. */
function datiDellaBozza() {
  const api = nuovaApi();
  const clienti = api.area('Clienti');
  const offerta = api.scheda({ titolo: 'Offerta Nimbo', areaId: clienti.id, colore: '#2f68c4', scadenza: '2026-11-20' });
  const release = api.scheda({ titolo: 'Release 3.2', colore: '#15803d', modalita: 'parallela' });
  api.att({ titolo: 'Preparare la bozza del documento di offerta', schedaId: offerta.id, ordine: 0, stato: 'fatta', fattaAt: '2026-11-13T10:00:00Z' });
  const finalizzare = api.att({ titolo: 'Finalizzare la bozza dell\'offerta', schedaId: offerta.id, ordine: 1, pianificataIl: OGGI, scadenza: '2026-11-20', primaDiTutto: 1, primaDiTuttoIl: OGGI });
  api.att({ titolo: 'Mandare in firma', schedaId: offerta.id, ordine: 2, pianificataIl: OGGI });
  const verbale = api.att({ titolo: 'Inviare il verbale del SAL', schedaId: release.id, pianificataIl: OGGI, scadenza: '2026-11-14', rinvii: 4 });
  const note = api.att({ titolo: 'Rivedere le note di versione', schedaId: release.id, pianificataIl: OGGI });
  api.att({ titolo: 'Chiedere a Luca Ferro la disponibilità', pianificataIl: OGGI });
  api.att({ titolo: 'Approvare le ferie di dicembre', stato: 'fatta', fattaAt: `${OGGI}T08:00:00Z` });
  api.att({ titolo: 'Rivedere il modello di stima', creataAt: '2026-10-14T08:00:00Z' });
  return { api, clienti, offerta, release, finalizzare, verbale, note };
}

describe('Oggi', () => {
  it('le sezioni della bozza, ciascuna con i suoi task', async () => {
    datiDellaBozza();
    await montaApp();
    expect(titoliIn(sezione('Prima di tutto'))).toEqual(['Finalizzare la bozza dell\'offerta']);
    expect(within(sezione('Prima di tutto')).getByText('1 di 3')).toBeTruthy();
    expect(within(sezione('Prima di tutto')).getByRole('button', { name: /Trascina qui un secondo task/ })).toBeTruthy();
    expect(titoliIn(sezione('Scaduto'))).toEqual(['Inviare il verbale del SAL']);
    // Dell'attività sequenziale solo la prossima azione. «Mandare in firma» non compare.
    expect(titoliIn(sezione('Da fare oggi'))).toEqual(['Rivedere le note di versione', 'Chiedere a Luca Ferro la disponibilità']);
    expect(titoliIn(sezione('Fatti oggi'))).toEqual(['Approvare le ferie di dicembre']);
  });

  it('la meta di una riga: etichetta del percorso, scadenza, rinvii', async () => {
    datiDellaBozza();
    await montaApp();
    const scaduto = sezione('Scaduto');
    expect(within(scaduto).getByRole('link', { name: 'Release 3.2' })).toBeTruthy();
    expect(within(scaduto).getByText('scaduto sab 14 nov')).toBeTruthy();
    expect(within(scaduto).getByText('rinviato 4 volte')).toBeTruthy();
    expect(within(sezione('Prima di tutto')).getByText('scade ven 20 nov')).toBeTruthy();
    // L'etichetta dice Area › Attività, ogni pezzo è un collegamento.
    const etichetta = sezione('Prima di tutto').querySelector('.etichetta-percorso') as HTMLElement;
    expect(within(etichetta).getAllByRole('link').map((a) => a.textContent)).toEqual(['Clienti', 'Offerta Nimbo']);
    // Un task che non sta da nessuna parte non ha l'etichetta: niente «Attività sciolta».
    const sciolto = within(sezione('Da fare oggi')).getByText('Chiedere a Luca Ferro la disponibilità').closest('.riga') as HTMLElement;
    expect(sciolto.querySelector('.etichetta-percorso')).toBeNull();
    expect(within(sezione('Da fare oggi')).queryByText('Attività sciolta')).toBeNull();
  });

  it('la casella segna fatto il task, e la riga passa in Fatti oggi', async () => {
    const { api, note } = datiDellaBozza();
    await montaApp();
    fireEvent.click(within(sezione('Da fare oggi')).getByRole('checkbox', { name: 'Segna fatto: Rivedere le note di versione' }));
    await attendi();
    expect(ultimaScrittura(api)).toEqual({ metodo: 'POST', percorso: `/attivita/${note.id}/fatta`, corpo: undefined });
    expect(titoliIn(sezione('Fatti oggi'))).toContain('Rivedere le note di versione');
  });

  it('Domani rinvia al prossimo giorno lavorativo', async () => {
    const { api, note } = datiDellaBozza();
    await montaApp();
    const riga = within(sezione('Da fare oggi')).getByText('Rivedere le note di versione').closest('.riga') as HTMLElement;
    fireEvent.click(within(riga).getByRole('button', { name: 'Domani' }));
    await attendi();
    expect(ultimaScrittura(api)).toEqual({ metodo: 'POST', percorso: `/attivita/${note.id}/rinvia`, corpo: { data: '2026-11-18' } });
  });

  it('Scegli giorno… mostra le scorciatoie, il calendario e la scadenza, e rinvia al giorno scelto', async () => {
    const { api, finalizzare } = datiDellaBozza();
    await montaApp();
    const riga = within(sezione('Prima di tutto')).getByText('Finalizzare la bozza dell\'offerta').closest('.riga') as HTMLElement;
    fireEvent.click(within(riga).getByRole('button', { name: 'Scegli giorno…' }));
    const riquadro = screen.getByRole('dialog', { name: 'Scegli giorno' });
    expect(within(riquadro).getAllByRole('button').slice(0, 3).map((b) => b.textContent)).toEqual(['Gio 19', 'Ven 20', 'Lun 23']);
    expect(within(riquadro).getByText('Novembre 2026')).toBeTruthy();
    expect(within(riquadro).getByRole('button', { name: '17 Novembre 2026, oggi' }).className).toContain('oggi');
    expect(within(riquadro).getByRole('button', { name: '20 Novembre 2026, scadenza' }).className).toContain('scadenza');
    expect(within(riquadro).getByText(/Ven 20 è la scadenza del task/)).toBeTruthy();
    expect((within(riquadro).getByRole('button', { name: '16 Novembre 2026' }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(within(riquadro).getByRole('button', { name: 'Lun 23' }));
    await attendi();
    expect(screen.queryByRole('dialog', { name: 'Scegli giorno' })).toBeNull();
    expect(ultimaScrittura(api)).toEqual({ metodo: 'POST', percorso: `/attivita/${finalizzare.id}/rinvia`, corpo: { data: '2026-11-23' } });
  });

  it('Esc chiude Scegli giorno… senza rinviare', async () => {
    const { api } = datiDellaBozza();
    await montaApp();
    fireEvent.click(within(sezione('Scaduto')).getByRole('button', { name: 'Scegli giorno…' }));
    expect(screen.getByRole('dialog', { name: 'Scegli giorno' })).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Scegli giorno' })).toBeNull();
    expect(api.scritture()).toEqual([]);
  });

  it('il posto libero di Prima di tutto si clicca e fa scegliere fra i task di oggi', async () => {
    const { api, finalizzare, verbale } = datiDellaBozza();
    await montaApp();
    fireEvent.click(within(sezione('Prima di tutto')).getByRole('button', { name: /Trascina qui un secondo task/ }));
    const finestra = screen.getByRole('dialog', { name: 'Prima di tutto' });
    expect([...finestra.querySelectorAll('.scelta > span:first-child')].map((s) => s.textContent))
      .toEqual(['Inviare il verbale del SAL', 'Rivedere le note di versione', 'Chiedere a Luca Ferro la disponibilità']);
    fireEvent.click(within(finestra).getByRole('button', { name: /Inviare il verbale del SAL/ }));
    await attendi();
    expect(ultimaScrittura(api)).toEqual({ metodo: 'POST', percorso: '/viste/oggi/prima-di-tutto', corpo: { contesto: 'lavoro', ids: [finalizzare.id, verbale.id] } });
    expect(titoliIn(sezione('Prima di tutto'))).toEqual(['Finalizzare la bozza dell\'offerta', 'Inviare il verbale del SAL']);
    expect([...sezione('Prima di tutto').querySelectorAll('.posto')].map((p) => p.textContent)).toEqual(['1', '2']);
  });

  it('all\'ultimo task fatto propone di chiudere l\'attività, e la chiude', async () => {
    const api = nuovaApi();
    const s = api.scheda({ titolo: 'Inserimento coordinatrice' });
    api.att({ titolo: 'Unico passo', schedaId: s.id, pianificataIl: OGGI });
    await montaApp();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Segna fatto: Unico passo' }));
    await attendi();
    const proposta = screen.getByRole('dialog', { name: 'Chiudere l\'attività?' });
    expect(proposta.textContent).toContain('Tutti i task di «Inserimento coordinatrice» sono fatti.');
    fireEvent.click(within(proposta).getByRole('button', { name: 'Chiudi l\'attività' }));
    await attendi();
    expect(ultimaScrittura(api)?.percorso).toBe(`/schede/${s.id}/chiudi`);
    const barra = screen.getByRole('navigation', { name: 'Navigazione' });
    expect(within(barra).getByRole('button', { name: /Chiuse/ }).getAttribute('aria-expanded')).toBe('false');
  });

  it('il titolo apre il dettaglio, dove si modifica e si segna fatto', async () => {
    const { api, verbale } = datiDellaBozza();
    await montaApp();
    fireEvent.click(within(sezione('Scaduto')).getByRole('button', { name: 'Inviare il verbale del SAL' }));
    await attendi();
    const finestra = screen.getByRole('dialog', { name: 'Inviare il verbale del SAL' });
    // In basso a destra «Chiudi» è il pulsante primario; «Segna come fatto» è un pulsante normale.
    const piede = within(finestra).getAllByRole('button').filter((b) => b.closest('.modale-piede, footer'));
    expect(piede.at(-1)?.textContent).toBe('Chiudi');
    expect(piede.at(-1)?.className).toContain('primario');
    expect(within(finestra).getByRole('button', { name: 'Segna come fatto' }).className).not.toContain('primario');
    // Sotto il titolo il percorso del task: qui solo l'attività, che non ha un'Area.
    expect(finestra.textContent).toContain('Release 3.2');
    const titolo = within(finestra).getByLabelText('Titolo');
    fireEvent.change(titolo, { target: { value: 'Inviare il verbale del SAL di novembre' } });
    fireEvent.blur(titolo);
    await attendi();
    expect(ultimaScrittura(api)).toEqual({ metodo: 'PATCH', percorso: `/attivita/${verbale.id}`, corpo: { titolo: 'Inviare il verbale del SAL di novembre' } });

    // Un titolo vuoto non si salva: l'errore compare accanto al campo.
    fireEvent.change(titolo, { target: { value: '  ' } });
    fireEvent.blur(titolo);
    expect(within(finestra).getByRole('alert').textContent).toBe('Titolo: non può restare vuoto.');

    fireEvent.click(within(finestra).getByRole('button', { name: 'Metti in Prima di tutto' }));
    await attendi();
    expect(ultimaScrittura(api)?.percorso).toBe('/viste/oggi/prima-di-tutto');

    // «Chiudi» salva il campo che si stava scrivendo (uscendo dal campo) e chiude, senza segnarlo fatto.
    const note = within(finestra).getByLabelText('Note');
    fireEvent.change(note, { target: { value: 'Allegare il cronoprogramma' } });
    fireEvent.blur(note);
    fireEvent.click(piede.at(-1)!);
    await attendi();
    expect(ultimaScrittura(api)).toEqual({ metodo: 'PATCH', percorso: `/attivita/${verbale.id}`, corpo: { note: 'Allegare il cronoprogramma' } });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(api.attivita.find((x) => x.id === verbale.id)?.stato).toBe('aperta');

    // Messo in Prima di tutto, il task adesso sta lì.
    fireEvent.click(within(sezione('Prima di tutto')).getByRole('button', { name: 'Inviare il verbale del SAL di novembre' }));
    await attendi();

    fireEvent.click(within(screen.getByRole('dialog', { name: /Inviare il verbale/ })).getByRole('button', { name: 'Segna come fatto' }));
    await attendi();
    expect(ultimaScrittura(api)?.percorso).toBe(`/attivita/${verbale.id}/fatta`);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('Tutti i task', () => {
  it('i gruppi di urgenza, con le colonne della bozza', async () => {
    datiDellaBozza();
    await montaApp('/tutte');
    const tabella = screen.getByRole('table');
    const gruppi = [...tabella.querySelectorAll('tr.gruppo')].map((r) => r.textContent);
    expect(gruppi).toEqual(['Scaduti · 1', 'In scadenza nei prossimi 3 giorni · 1', 'Pianificati · 2', 'Senza data, dal più vecchio · 1']);
    expect(within(tabella).getByText('aperto da 34 giorni')).toBeTruthy();
    expect(screen.getByText('Lavoro · 5 task aperti in 2 attività')).toBeTruthy();
    const verbale = within(tabella).getByRole('button', { name: 'Inviare il verbale del SAL' }).closest('tr')!;
    expect(within(verbale).getByText('sab 14 nov').className).toContain('rosso');
    expect(within(verbale).getByText('4').className).toContain('avv');
  });

  it('il filtro per Area chiede solo i task di quell\'Area (dalla 0.10.0 è il menu «Area o progetto»)', async () => {
    const { api, clienti } = datiDellaBozza();
    await montaApp('/tutte');
    const filtro = screen.getByRole('group', { name: 'Filtro' });
    expect(within(filtro).getAllByRole('button').map((b) => b.textContent)).toEqual(['Tutti', 'Solo miei', 'Solo in attesa']);
    const menu = screen.getByRole('combobox', { name: 'Area o progetto:' }) as HTMLSelectElement;
    expect([...menu.options].map((o) => o.textContent)).toEqual(['tutte', 'Clienti']);
    fireEvent.change(menu, { target: { value: `a:${clienti.id}` } });
    await attendi();
    expect(api.chiamate.at(-1)?.percorso).toBe(`/viste/tutte?contesto=lavoro&area=${clienti.id}`);
    // La riga dei filtri resta a schermo mentre arrivano i dati: è lo stesso elemento.
    expect(screen.getByRole('group', { name: 'Filtro' })).toBe(filtro);
    expect(screen.getByText('Lavoro · 1 task aperto in 1 attività')).toBeTruthy();
    // I due filtri si combinano.
    fireEvent.click(within(filtro).getByRole('button', { name: 'Solo miei' }));
    await attendi();
    expect(api.chiamate.at(-1)?.percorso).toBe(`/viste/tutte?contesto=lavoro&area=${clienti.id}&filtro=mie`);
  });
});

describe('Attività', () => {
  it('testata, task numerati, prossima azione e dettaglio', async () => {
    const { offerta, clienti } = datiDellaBozza();
    await montaApp(`/scheda/${offerta.id}`);
    // In alto il percorso: il contesto e l'Area, che è un collegamento alla sua pagina.
    expect(percorsoInTesta().textContent).toBe('Lavoro›Clienti');
    expect(vociPercorso()).toEqual(['Clienti']);
    expect(within(percorsoInTesta()).getByRole('link', { name: 'Clienti' }).getAttribute('href')).toBe(`/area/${clienti.id}`);
    expect(document.querySelector('h1 .etichetta-tipo')?.textContent).toBe('Attività');
    expect(titoloPagina()).toBe('Offerta Nimbo');
    // Sotto il titolo lo stato e la modalità.
    expect(document.querySelector('.testa-livello .sotto')?.textContent).toMatch(/^Attiva · sequenziale/);
    expect(screen.getByText('1 di 3 task fatti')).toBeTruthy();
    const task = sezione('Task');
    expect(titoliIn(task)).toEqual(['Preparare la bozza del documento di offerta', 'Finalizzare la bozza dell\'offerta', 'Mandare in firma']);
    expect(within(task).getByText('in ordine, uno alla volta')).toBeTruthy();
    expect(within(task).getByText('fatto il 13 nov')).toBeTruthy();
    const prossima = within(task).getByText('prossima azione').closest('.riga')!;
    expect(prossima.textContent).toContain('Finalizzare la bozza dell\'offerta');
    // Il task dopo la prossima azione si legge come «più avanti».
    expect(within(task).getByRole('button', { name: 'Mandare in firma' }).className).toContain('piu-avanti');
    // Il dettaglio mostra la prossima azione, se non si è scelto altro.
    const dettaglio = screen.getByRole('complementary', { name: 'Dettaglio del task' });
    expect(within(dettaglio).getByText('Dettaglio · task 2')).toBeTruthy();
    expect((within(dettaglio).getByLabelText('Titolo') as HTMLInputElement).value).toBe('Finalizzare la bozza dell\'offerta');
  });

  it('«+ Aggiungi un task» lo mette in coda; Alt+↓ lo sposta; Parallela cambia la modalità', async () => {
    const { api, offerta } = datiDellaBozza();
    await montaApp(`/scheda/${offerta.id}`);
    const campo = screen.getByRole('textbox', { name: 'Nuovo task dell\'attività' });
    fireEvent.change(campo, { target: { value: 'Inviare al cliente' } });
    fireEvent.submit(campo.closest('form')!);
    await attendi();
    expect(ultimaScrittura(api)?.corpo).toEqual({ contesto: 'lavoro', titolo: 'Inviare al cliente', schedaId: offerta.id, posizione: 'in-coda' });
    expect(titoliIn(sezione('Task')).at(-1)).toBe('Inviare al cliente');

    fireEvent.keyDown(within(sezione('Task')).getByRole('button', { name: 'Mandare in firma' }), { key: 'ArrowDown', altKey: true });
    await attendi();
    expect(ultimaScrittura(api)?.percorso).toBe(`/schede/${offerta.id}/riordina`);
    expect(titoliIn(sezione('Task')).slice(-2)).toEqual(['Inviare al cliente', 'Mandare in firma']);

    fireEvent.click(within(screen.getByRole('group', { name: 'Ordine dei task' })).getByRole('button', { name: 'Parallela' }));
    await attendi();
    expect(ultimaScrittura(api)).toEqual({ metodo: 'PATCH', percorso: `/schede/${offerta.id}`, corpo: { modalita: 'parallela' } });
  });

  it('«Elimina…» dice cosa si perde; Annulla non cancella; «Elimina l\'attività» la cancella e apre la sua Area', async () => {
    const { api, offerta, clienti } = datiDellaBozza();
    await montaApp(`/scheda/${offerta.id}`);
    const comando = screen.getByRole('button', { name: 'Elimina…' });
    expect(comando.className).toBe('pericolo');
    fireEvent.click(comando);
    let finestra = screen.getByRole('dialog', { name: 'Elimina l\'attività' });
    expect(finestra.textContent).toContain('Si cancellano l\'attività «Offerta Nimbo» e i suoi 3 task. Fra questi, 2 sono ancora da fare.');
    expect(finestra.textContent).toContain('Non si può annullare.');
    fireEvent.click(within(finestra).getByRole('button', { name: 'Annulla' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(api.scritture().some((c) => c.metodo === 'DELETE')).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Elimina…' }));
    finestra = screen.getByRole('dialog', { name: 'Elimina l\'attività' });
    // Il rosso pieno sta solo sul primario della conferma.
    const conferma = within(finestra).getByRole('button', { name: 'Elimina l\'attività' });
    expect(conferma.className).toBe('distruttivo');
    fireEvent.click(conferma);
    await attendi();
    expect(ultimaScrittura(api)).toMatchObject({ metodo: 'DELETE', percorso: `/schede/${offerta.id}` });
    expect(window.location.pathname).toBe(`/area/${clienti.id}`);
    expect(titoloPagina()).toBe('Clienti');
    expect(api.schede.map((s) => s.titolo)).toEqual(['Release 3.2']);
    expect(api.attivita.some((a) => a.schedaId === offerta.id)).toBe(false);
  });

  it('un\'attività senza Area e senza task: la conferma lo dice, e dopo si torna a Oggi', async () => {
    const api = nuovaApi();
    const s = api.scheda({ titolo: 'Vuota' });
    await montaApp(`/scheda/${s.id}`);
    fireEvent.click(screen.getByRole('button', { name: 'Elimina…' }));
    const finestra = screen.getByRole('dialog', { name: 'Elimina l\'attività' });
    expect(finestra.textContent).toContain('L\'attività «Vuota» non ha task. Eliminandola, sparisce da Varde.');
    fireEvent.click(within(finestra).getByRole('button', { name: 'Elimina l\'attività' }));
    await attendi();
    expect(window.location.pathname).toBe('/');
    expect(api.schede).toEqual([]);
  });

  it('un\'attività chiusa si legge e si riapre', async () => {
    const api = nuovaApi();
    const s = api.scheda({ titolo: 'Vecchia', stato: 'chiusa', chiusaAt: '2026-11-10T10:00:00Z' });
    api.att({ titolo: 'Fatto', schedaId: s.id, stato: 'fatta', fattaAt: '2026-11-10T09:00:00Z' });
    await montaApp(`/scheda/${s.id}`);
    // Senza Area il percorso ha solo il contesto; sotto il titolo lo stato dice che è chiusa.
    expect(percorsoInTesta().textContent).toBe('Lavoro');
    expect(document.querySelector('.testa-livello .sotto')?.textContent).toBe('Chiusa · sequenziale');
    expect(screen.queryByRole('textbox', { name: 'Nuovo task dell\'attività' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Riapri' }));
    await attendi();
    expect(ultimaScrittura(api)?.percorso).toBe(`/schede/${s.id}/riapri`);
  });

  it('cambiando contesto, l\'attività aperta lascia il posto a Oggi', async () => {
    const { offerta } = datiDellaBozza();
    await montaApp(`/scheda/${offerta.id}`);
    fireEvent.click(within(screen.getAllByRole('group', { name: 'Contesto' })[0]).getByRole('button', { name: 'Personale' }));
    await attendi();
    expect(window.location.pathname).toBe('/');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Oggi');
  });
});

describe('barra laterale e nuova attività', () => {
  it('conteggi, attività per Area con l\'avanzamento, e quelle senza Area', async () => {
    datiDellaBozza();
    await montaApp();
    const barra = screen.getByRole('navigation', { name: 'Navigazione' });
    // Prima di tutto 1, Scaduto 1, Da fare oggi 2.
    expect(within(barra).getByRole('link', { name: /^Oggi/ }).textContent).toBe('Oggi4');
    expect(within(barra).getByRole('link', { name: /^Aree/ }).textContent).toBe('Aree · 1');
    expect(within(barra).getByRole('link', { name: /^Clienti/ }).textContent).toBe('Clienti1');
    // Senza attività in corso l'Area parte chiusa: la freccia la apre.
    const freccia = within(barra).getByRole('button', { name: 'Contenuto di Clienti' });
    expect(freccia.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(freccia);
    expect(freccia.getAttribute('aria-expanded')).toBe('true');
    expect(within(barra).getByRole('link', { name: /Offerta Nimbo/ }).textContent).toBe('Offerta Nimbo1/3');
    expect(within(barra).getByRole('button', { name: /Senza area/ })).toBeTruthy();
  });

  it('«+ Nuova attività» chiede il titolo, crea l\'attività e la apre', async () => {
    const { api } = datiDellaBozza();
    await montaApp();
    fireEvent.click(screen.getByRole('button', { name: '+ Nuova attività' }));
    const finestra = screen.getByRole('dialog', { name: 'Nuova attività' });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Crea l\'attività' }));
    expect(within(finestra).getByRole('alert').textContent).toBe('Il titolo è obbligatorio.');
    expect(api.scritture()).toEqual([]);

    fireEvent.change(within(finestra).getByLabelText('Titolo'), { target: { value: 'Analisi funzionale CR' } });
    fireEvent.change(within(finestra).getByLabelText('Area'), { target: { value: 'Prodotto' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Crea l\'attività' }));
    await attendi();
    expect(ultimaScrittura(api)?.corpo).toMatchObject({ contesto: 'lavoro', titolo: 'Analisi funzionale CR', area: 'Prodotto', scadenza: null });
    expect(window.location.pathname).toMatch(/^\/scheda\//);
    expect(titoloPagina()).toBe('Analisi funzionale CR');
  });
});
