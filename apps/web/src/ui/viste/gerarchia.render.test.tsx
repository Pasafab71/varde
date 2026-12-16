// Montaggio delle parti nuove della gerarchia del 1° dicembre 2026, con l'API finta: la pagina
// dell'Area con cartelle e progetti, le cartelle, «Modifica…» dell'Area e del progetto, la pagina
// dell'attività con «Trasforma in progetto…», il campo «Dove» nel dettaglio di un task, «+ Nuovo task»
// dalla pagina di un progetto e l'etichetta compatta nelle righe di Oggi.
// Nel codice l'attività è una «scheda» e il task un'«attività». Martedì 17 novembre 2026.

import { describe, it, expect } from 'vitest';
import { screen, fireEvent, within } from '@testing-library/react';
import { attendi, montaApp, nuovaApi, OGGI } from '../../test/monta';

type Api = ReturnType<typeof nuovaApi>;

/** La vista aperta, senza la barra laterale e senza le finestre. */
const pagina = () => screen.getByRole('main');
const sezione = (nome: string) => within(pagina()).getByRole('region', { name: nome });
const cartella = (nome: string) => within(pagina()).getByRole('group', { name: `Cartella ${nome}` });
/** L'etichetta del livello in testata: «Area», «Progetto», «Attività». */
const tipo = () => pagina().querySelector('.testa-livello .etichetta-tipo')?.textContent;
/** Il titolo della testata, senza l'etichetta del livello. */
const titolo = () => {
  const h1 = within(pagina()).getByRole('heading', { level: 1 });
  return h1.textContent!.slice(h1.querySelector('.etichetta-tipo')?.textContent?.length ?? 0).trim();
};
const sotto = () => pagina().querySelector('.testa-livello .vista-testa .sotto')?.textContent;
/** Il percorso in testa alla pagina, o quello di una finestra. */
const briciole = (dove: HTMLElement = pagina().querySelector('.testa-livello') as HTMLElement) => within(dove).getByRole('navigation', { name: 'Percorso' });
/** I pezzi cliccabili di un percorso, con il loro indirizzo. */
const link = (el: Element) => [...el.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')]);
/** Il riquadro di un progetto nella pagina dell'Area, trovato dal suo nome. */
const card = (dove: HTMLElement, nome: string) => within(dove).getByRole('link', { name: nome }).closest('.card-progetto') as HTMLElement;
const ultima = (api: Api) => api.scritture().at(-1);

/**
 * Alfa (Lavoro) con la cartella GAIA, che contiene il progetto «Dispatching automatico», la cartella
 * vuota «Esercizio», il progetto «Listino 2027» fuori dalle cartelle e il progetto chiuso
 * «Migrazione server». Fuori dai progetti ci sono un'attività e un task. Poi l'Area Formazione, vuota.
 */
function dati() {
  const api = nuovaApi();
  const alfa = api.area('Alfa');
  const formazione = api.area('Formazione');
  const gaia = api.cartella({ nome: 'GAIA', areaId: alfa.id });
  const esercizio = api.cartella({ nome: 'Esercizio', areaId: alfa.id });
  const dispatching = api.progetto({ nome: 'Dispatching automatico', areaId: alfa.id, cartellaId: gaia.id, creatoAt: '2026-11-03T08:00:00Z', scadenza: '2026-12-18' });
  const listino = api.progetto({ nome: 'Listino 2027', areaId: alfa.id });
  const migrazione = api.progetto({ nome: 'Migrazione server', areaId: alfa.id, stato: 'chiuso', chiusoAt: '2026-11-05T10:00:00Z' });

  // Dentro il progetto: due attività, due task fuori dalle attività e due riunioni.
  const specifiche = api.scheda({ titolo: 'Specifiche', areaId: alfa.id, progettoId: dispatching.id, stato: 'in_corso', colore: '#15803d' });
  api.att({ titolo: 'Scrivere i requisiti', schedaId: specifiche.id, ordine: 0, stato: 'fatta', fattaAt: '2026-11-12T10:00:00Z' });
  const rivedere = api.att({ titolo: 'Rivedere con Marco', schedaId: specifiche.id, ordine: 1, pianificataIl: OGGI });
  const pianoTest = api.scheda({ titolo: 'Piano di test', areaId: alfa.id, progettoId: dispatching.id });
  api.att({ titolo: 'Preparare i casi', schedaId: pianoTest.id, ordine: 0 });
  const chiedere = api.att({ titolo: 'Chiedere i dati', areaId: alfa.id, progettoId: dispatching.id, pianificataIl: OGGI, creataAt: '2026-11-09T08:00:00Z' });
  api.att({ titolo: 'Verificare i log', areaId: alfa.id, progettoId: dispatching.id, pianificataIl: '2026-11-20' });
  api.riunione({ titolo: 'Avvio del dispatching', areaId: alfa.id, progettoId: dispatching.id, data: '2026-11-12' });
  api.riunione({ titolo: 'Stato del dispatching', areaId: alfa.id, progettoId: dispatching.id, data: '2026-11-16' });

  // Fuori dai progetti.
  const offerta = api.scheda({ titolo: 'Offerta SAE', areaId: alfa.id, stato: 'in_corso' });
  api.att({ titolo: 'Mandare l\'offerta', schedaId: offerta.id, ordine: 0 });
  const fattura = api.att({ titolo: 'Fattura di novembre', areaId: alfa.id, pianificataIl: OGGI });
  return { api, alfa, formazione, gaia, esercizio, dispatching, listino, migrazione, specifiche, rivedere, pianoTest, chiedere, offerta, fattura };
}

describe('pagina dell\'Area', () => {
  it('testata, legenda, cartelle con i loro progetti, attività e task fuori dai progetti', async () => {
    const { alfa, dispatching } = dati();
    await montaApp(`/area/${alfa.id}`);
    expect(tipo()).toBe('Area');
    expect(titolo()).toBe('Alfa');
    expect(briciole().textContent).toBe('Lavoro');
    expect(sotto()).toBe('2 cartelle · 2 progetti attivi · 1 attività e 1 task fuori dai progetti');
    for (const comando of ['Nuovo task in Alfa', 'Nuova attività in Alfa', 'Nuovo progetto in Alfa', 'Nuova cartella in Alfa', 'Modifica Alfa']) {
      expect(within(pagina()).getByRole('button', { name: comando })).toBeTruthy();
    }
    // I vecchi comandi della pagina non ci sono più: stanno in «Modifica…».
    expect(within(pagina()).queryByRole('button', { name: /^Rinomina Alfa/ })).toBeNull();
    expect(within(pagina()).queryByRole('button', { name: 'Colore' })).toBeNull();

    const legenda = pagina().querySelector('.legenda-livelli')!;
    expect([...legenda.querySelectorAll('span')].map((s) => s.textContent)).toEqual([
      'Cartella: raggruppa progetti, non finisce',
      'Progetto: ha un fine, si chiude a mano',
      'Attività: si chiude quando i suoi task sono fatti',
      'Task: azione singola',
    ]);

    // Le sezioni nell'ordine della bozza; le vuote non ci sono.
    const sezioni = within(pagina()).getAllByRole('region').map((r) => r.getAttribute('aria-label'));
    expect(sezioni.filter((n) => n !== 'In corso')).toEqual(['Progetti', 'Attività fuori dai progetti', 'Task fuori dai progetti', 'Riunioni']);

    // La cartella GAIA con il suo progetto, e la cartella vuota.
    const gaia = cartella('GAIA');
    expect(gaia.querySelector('.conteggio-sezione')!.textContent).toBe('1 progetto');
    const riquadro = card(gaia, 'Dispatching automatico');
    expect(riquadro.querySelector('a')!.getAttribute('href')).toBe(`/progetti/${dispatching.id}`);
    expect(riquadro.querySelector('.card-prossima')!.textContent).toBe('Prossimo: Rivedere con Marco');
    expect(within(riquadro).getByText('1 in corso')).toBeTruthy();
    const avanzamento = riquadro.querySelector('.card-avanzamento')!;
    expect(avanzamento.textContent).toBe('2 attività · 2 task · 2 riunioni');
    expect(avanzamento.getAttribute('aria-label')).toBe('1 task fatti su 5');
    const vuota = cartella('Esercizio');
    expect(vuota.querySelector('.conteggio-sezione')!.textContent).toBe('vuota');
    expect(within(vuota).getByText('Nessun progetto. Lo metti qui da «Modifica…» nella pagina del progetto.')).toBeTruthy();

    // Il progetto fuori dalle cartelle, ancora vuoto, senza conteggi.
    const listino = card(sezione('Progetti'), 'Listino 2027');
    expect(listino.closest('[role="group"]')).toBeNull();
    expect(listino.querySelector('.card-prossima')!.textContent).toBe('Ancora vuoto.');
    expect(listino.querySelector('.card-avanzamento')).toBeNull();

    // Le attività fuori dai progetti, con stato, avanzamento, prossimo task e «Trasforma in progetto…».
    const attivita = sezione('Attività fuori dai progetti');
    expect(within(attivita).getByRole('link', { name: 'Offerta SAE' })).toBeTruthy();
    expect(attivita.querySelector('.meta')!.textContent).toBe('In corso0 di 1 task · prossimo: Mandare l\'offerta');
    expect(within(attivita).getByRole('button', { name: 'Trasforma in progetto: Offerta SAE' })).toBeTruthy();

    // I task fuori dai progetti: solo quello dell'Area, non quelli del progetto.
    const task = sezione('Task fuori dai progetti');
    expect([...task.querySelectorAll('.riga-titolo')].map((b) => b.textContent)).toEqual(['Fattura di novembre']);
  });

  it('«Progetti chiusi (n)» mostra i chiusi con «Riapri», e riaprendo il progetto torna fra gli attivi', async () => {
    const { api, alfa, migrazione } = dati();
    await montaApp(`/area/${alfa.id}`);
    const chiusi = within(sezione('Progetti')).getByRole('button', { name: 'Progetti chiusi (1)' });
    expect(chiusi.getAttribute('aria-expanded')).toBe('false');
    expect(within(pagina()).queryByRole('link', { name: 'Migrazione server' })).toBeNull();

    fireEvent.click(chiusi);
    expect(chiusi.getAttribute('aria-expanded')).toBe('true');
    const riga = within(sezione('Progetti')).getByRole('link', { name: 'Migrazione server' }).closest('.riga') as HTMLElement;
    expect(within(riga).getByText('chiuso il 5 nov')).toBeTruthy();
    fireEvent.click(within(riga).getByRole('button', { name: 'Riapri Migrazione server' }));
    await attendi();
    expect(ultima(api)).toMatchObject({ metodo: 'POST', percorso: `/progetti/${migrazione.id}/riapri` });
    expect(within(pagina()).queryByRole('button', { name: /^Progetti chiusi/ })).toBeNull();
    expect(card(sezione('Progetti'), 'Migrazione server')).toBeTruthy();
    expect(sotto()).toBe('2 cartelle · 3 progetti attivi · 1 attività e 1 task fuori dai progetti');
  });
});

describe('cartelle', () => {
  it('«+ Nuova cartella» chiede il nome e i progetti da metterci dentro, poi il riquadro c\'è', async () => {
    const { api, alfa, listino } = dati();
    await montaApp(`/area/${alfa.id}`);
    fireEvent.click(within(pagina()).getByRole('button', { name: 'Nuova cartella in Alfa' }));
    const finestra = screen.getByRole('dialog', { name: 'Nuova cartella in Alfa' });
    // Senza nome non si crea: l'errore sta accanto al campo.
    fireEvent.click(within(finestra).getByRole('button', { name: 'Crea' }));
    expect(within(finestra).getByRole('alert').textContent).toBe('Scrivi il nome della cartella.');

    // Un progetto che sta già in una cartella lo dice.
    expect(within(finestra).getByRole('checkbox', { name: /^Dispatching automatico/ }).closest('label')!.textContent).toBe('Dispatching automatico (ora in GAIA)');
    fireEvent.change(within(finestra).getByLabelText('Nome'), { target: { value: 'Clienti' } });
    fireEvent.click(within(finestra).getByRole('checkbox', { name: 'Listino 2027' }));
    fireEvent.click(within(finestra).getByRole('button', { name: 'Crea' }));
    await attendi();
    expect(ultima(api)).toEqual({ metodo: 'POST', percorso: '/cartelle', corpo: { contesto: 'lavoro', areaId: alfa.id, nome: 'Clienti', progetti: [listino.id] } });
    expect(screen.queryByRole('dialog')).toBeNull();

    const clienti = cartella('Clienti');
    expect(clienti.querySelector('.conteggio-sezione')!.textContent).toBe('1 progetto');
    expect(card(clienti, 'Listino 2027')).toBeTruthy();
    expect(sotto()).toBe('3 cartelle · 2 progetti attivi · 1 attività e 1 task fuori dai progetti');
  });

  it('«Elimina…» di una cartella dice che i progetti tornano nell\'Area; confermando la cartella sparisce e i progetti restano', async () => {
    const { api, alfa, gaia, listino, dispatching } = dati();
    listino.cartellaId = gaia.id;
    await montaApp(`/area/${alfa.id}`);
    fireEvent.click(within(cartella('GAIA')).getByRole('button', { name: 'Elimina la cartella GAIA' }));
    const finestra = screen.getByRole('dialog', { name: 'Elimina la cartella' });
    expect(finestra.querySelector('.modale-sub')!.textContent).toBe('GAIA');
    expect(within(finestra).getByText('I 2 progetti che contiene tornano direttamente in Alfa, con tutto quello che hanno dentro. Si perde solo la cartella.')).toBeTruthy();

    fireEvent.click(within(finestra).getByRole('button', { name: 'Elimina la cartella' }));
    await attendi();
    expect(ultima(api)).toMatchObject({ metodo: 'DELETE', percorso: `/cartelle/${gaia.id}` });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(within(pagina()).queryByRole('group', { name: 'Cartella GAIA' })).toBeNull();
    // I due progetti ora stanno direttamente nell'Area, fuori dalle cartelle.
    for (const nome of ['Dispatching automatico', 'Listino 2027']) expect(card(sezione('Progetti'), nome).closest('[role="group"]')).toBeNull();
    expect(dispatching.cartellaId).toBeNull();
    expect(sotto()).toBe('1 cartella · 2 progetti attivi · 1 attività e 1 task fuori dai progetti');
  });

  it('una cartella con un solo progetto lo dice al singolare', async () => {
    const { alfa } = dati();
    await montaApp(`/area/${alfa.id}`);
    fireEvent.click(within(cartella('GAIA')).getByRole('button', { name: 'Elimina la cartella GAIA' }));
    const finestra = screen.getByRole('dialog', { name: 'Elimina la cartella' });
    expect(within(finestra).getByText('Il progetto che contiene torna direttamente in Alfa, con tutto quello che ha dentro. Si perde solo la cartella.')).toBeTruthy();
  });
});

describe('«Modifica…» dell\'Area', () => {
  it('cambia il nome e il colore, con l\'errore accanto al campo se il nome è vuoto', async () => {
    const { api, alfa } = dati();
    await montaApp(`/area/${alfa.id}`);
    fireEvent.click(within(pagina()).getByRole('button', { name: 'Modifica Alfa' }));
    const finestra = screen.getByRole('dialog', { name: 'Modifica l\'Area' });
    const nome = within(finestra).getByLabelText('Nome') as HTMLInputElement;
    expect(nome.value).toBe('Alfa');
    // Il colore attuale dell'Area è segnato nella tavolozza.
    expect(within(finestra).getByRole('button', { name: 'blu' }).getAttribute('aria-pressed')).toBe('true');

    fireEvent.change(nome, { target: { value: ' ' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Salva' }));
    expect(within(finestra).getByRole('alert').textContent).toBe('Il nome dell\'Area non può restare vuoto.');

    fireEvent.change(nome, { target: { value: 'Alfa Servizi' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'viola' }));
    expect(within(finestra).getByRole('button', { name: 'viola' }).getAttribute('aria-pressed')).toBe('true');
    const prima = api.scritture().length;
    fireEvent.click(within(finestra).getByRole('button', { name: 'Salva' }));
    await attendi();
    expect(api.scritture().slice(prima)).toEqual([
      { metodo: 'PATCH', percorso: `/aree/${alfa.id}`, corpo: { nome: 'Alfa Servizi' } },
      { metodo: 'PATCH', percorso: `/aree/${alfa.id}`, corpo: { colore: '#7c3aed' } },
    ]);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(titolo()).toBe('Alfa Servizi');
    expect(alfa.colore).toBe('#7c3aed');
  });

  it('«Trasforma in progetto di…» chiede l\'Area di arrivo e manda la scelta', async () => {
    const { api, alfa, formazione } = dati();
    await montaApp(`/area/${alfa.id}`);
    fireEvent.click(within(pagina()).getByRole('button', { name: 'Modifica Alfa' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Modifica l\'Area' })).getByRole('button', { name: 'Trasforma in progetto di…' }));
    const finestra = screen.getByRole('dialog', { name: 'Trasformare «Alfa» in progetto' });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Trasforma' }));
    expect(within(finestra).getByRole('alert').textContent).toBe('Scegli l\'Area in cui nasce il progetto.');

    fireEvent.change(within(finestra).getByLabelText('Area'), { target: { value: formazione.id } });
    // I progetti dell'Area, anche il chiuso, passano con lei.
    expect(finestra.querySelector('.largo')!.textContent).toContain('I suoi 3 progetti passano a Formazione con tutto il contenuto, e le cartelle con loro. L\'Area Alfa sparisce.');
    fireEvent.click(within(finestra).getByRole('button', { name: 'Trasforma' }));
    await attendi();
    // L'API finta non ha la rotta: qui si controlla solo la chiamata.
    expect(api.chiamate.at(-1)).toEqual({ metodo: 'POST', percorso: `/aree/${alfa.id}/trasforma-in-progetto`, corpo: { areaId: formazione.id, cartellaId: null } });
  });
});

describe('«Elimina l\'Area…»', () => {
  it('un\'Area vuota si elimina dalla finestra «Modifica…», poi si apre la vista Aree', async () => {
    const { api, formazione } = dati();
    await montaApp(`/area/${formazione.id}`);
    fireEvent.click(within(pagina()).getByRole('button', { name: 'Modifica Formazione' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Modifica l\'Area' })).getByRole('button', { name: 'Elimina l\'Area…' }));
    await attendi();
    const finestra = screen.getByRole('dialog', { name: 'Elimina l\'Area' });
    expect(finestra.querySelector('.modale-corpo, p')?.textContent).toBe('L\'Area è vuota. Si perdono il nome e il colore dell\'Area.');
    fireEvent.click(within(finestra).getByRole('button', { name: 'Elimina l\'Area' }));
    await attendi();
    expect(ultima(api)).toEqual({ metodo: 'DELETE', percorso: `/aree/${formazione.id}`, corpo: undefined });
    expect(api.aree.map((a) => a.nome)).toEqual(['Alfa']);
    expect(window.location.pathname).toBe('/aree');
  });

  it('un\'Area con qualcosa dentro non si elimina: la finestra dice che cosa contiene', async () => {
    const { api, alfa } = dati();
    await montaApp(`/area/${alfa.id}`);
    fireEvent.click(within(pagina()).getByRole('button', { name: 'Modifica Alfa' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Modifica l\'Area' })).getByRole('button', { name: 'Elimina l\'Area…' }));
    await attendi();
    const finestra = screen.getByRole('dialog', { name: 'Elimina l\'Area' });
    expect(finestra.textContent).toContain('L\'Area «Alfa» non è vuota: contiene 2 cartelle, 3 progetti');
    expect(within(finestra).queryByRole('button', { name: 'Elimina l\'Area' })).toBeNull();
    const prima = api.scritture().length;
    // «Chiudi» in fondo, accanto alla ✕ della testata, che ha lo stesso nome.
    fireEvent.click(within(finestra).getAllByRole('button', { name: 'Chiudi' }).at(-1)!);
    expect(api.scritture().length).toBe(prima);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('pagina del progetto', () => {
  it('percorso con i link, etichetta «Progetto», riga con apertura, scadenza e conteggi', async () => {
    const { alfa, gaia, dispatching } = dati();
    await montaApp(`/progetti/${dispatching.id}`);
    expect(tipo()).toBe('Progetto');
    expect(titolo()).toBe('Dispatching automatico');
    const percorso = briciole();
    expect(percorso.textContent).toBe('Lavoro›Alfa›GAIA');
    // Dal 1° dicembre 2026 la cartella ha la sua pagina (docs/modifica-riunioni-cartella.md).
    expect(link(percorso)).toEqual([['Alfa', `/area/${alfa.id}`], ['GAIA', `/cartelle/${gaia.id}`]]);
    expect(sotto()).toBe('Aperto il 3 novembre 2026 · scadenza 18 dicembre 2026 · 2 attività, 2 task, 2 riunioni');
    expect(within(pagina()).queryByRole('button', { name: /^Rinomina/ })).toBeNull();

    const attivita = sezione('Attività');
    const specifiche = within(attivita).getByRole('link', { name: 'Specifiche' }).closest('.card-progetto') as HTMLElement;
    expect(specifiche.querySelector('.card-prossima')!.textContent).toBe('Prossimo: Rivedere con Marco');
    expect(specifiche.querySelector('.card-avanzamento')!.textContent).toBe('1 di 2 · sequenziale');
    expect([...sezione('Task del progetto').querySelectorAll('.riga-titolo')].map((b) => b.textContent)).toEqual(['Chiedere i dati', 'Verificare i log']);
    expect(within(sezione('Riunioni')).getByText('Tutte (2)')).toBeTruthy();

    fireEvent.click(within(percorso).getByRole('link', { name: 'Alfa' }));
    await attendi();
    expect(window.location.pathname).toBe(`/area/${alfa.id}`);
    expect(tipo()).toBe('Area');
  });

  it('«Modifica…» cambia cartella e scadenza, e il campo Area manda l\'Area nuova', async () => {
    const { api, alfa, formazione, gaia, esercizio, dispatching } = dati();
    await montaApp(`/progetti/${dispatching.id}`);
    fireEvent.click(within(pagina()).getByRole('button', { name: 'Modifica Dispatching automatico' }));
    let finestra = screen.getByRole('dialog', { name: 'Modifica il progetto' });
    expect((within(finestra).getByLabelText('Nome') as HTMLInputElement).value).toBe('Dispatching automatico');
    expect((within(finestra).getByLabelText('Area') as HTMLSelectElement).value).toBe(alfa.id);
    const cartellaScelta = within(finestra).getByLabelText('Cartella') as HTMLSelectElement;
    expect(cartellaScelta.value).toBe(gaia.id);
    expect([...cartellaScelta.options].map((o) => o.textContent)).toEqual(['Nessuna (direttamente nell\'Area)', 'GAIA', 'Esercizio']);
    expect((within(finestra).getByLabelText('Scadenza (facoltativa)') as HTMLInputElement).value).toBe('2026-12-18');

    fireEvent.change(cartellaScelta, { target: { value: esercizio.id } });
    fireEvent.change(within(finestra).getByLabelText('Scadenza (facoltativa)'), { target: { value: '2026-12-23' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Salva' }));
    await attendi();
    expect(ultima(api)).toEqual({ metodo: 'PATCH', percorso: `/progetti/${dispatching.id}`, corpo: { cartellaId: esercizio.id, scadenza: '2026-12-23' } });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(link(briciole())).toEqual([['Alfa', `/area/${alfa.id}`], ['Esercizio', `/cartelle/${esercizio.id}`]]);
    expect(sotto()).toBe('Aperto il 3 novembre 2026 · scadenza 23 dicembre 2026 · 2 attività, 2 task, 2 riunioni');

    // Cambiando l'Area la cartella riparte da capo; Formazione non ne ha, quindi il campo sparisce.
    fireEvent.click(within(pagina()).getByRole('button', { name: 'Modifica Dispatching automatico' }));
    finestra = screen.getByRole('dialog', { name: 'Modifica il progetto' });
    fireEvent.change(within(finestra).getByLabelText('Area'), { target: { value: formazione.id } });
    expect(within(finestra).queryByLabelText('Cartella')).toBeNull();
    expect(within(finestra).getByText('Il progetto passa in Formazione con tutto quello che contiene: attività, task, ricorrenti e riunioni.')).toBeTruthy();
    fireEvent.click(within(finestra).getByRole('button', { name: 'Salva' }));
    await attendi();
    expect(ultima(api)).toEqual({ metodo: 'PATCH', percorso: `/progetti/${dispatching.id}`, corpo: { areaId: formazione.id, cartellaId: null } });
  });

  it('«+ Nuovo task» apre «Nuovo task» con «Dove» sul progetto, e il task nasce nel progetto', async () => {
    const { api, alfa, dispatching } = dati();
    await montaApp(`/progetti/${dispatching.id}`);
    fireEvent.click(within(pagina()).getByRole('button', { name: 'Nuovo task in Dispatching automatico' }));
    await attendi();
    const finestra = screen.getByRole('dialog', { name: 'Nuovo task' });
    const dove = within(finestra).getByLabelText('Dove') as HTMLSelectElement;
    expect(dove.value).toBe(`progetto:${dispatching.id}`);
    // Le cartelle stanno nell'albero ma non si scelgono.
    expect((dove.querySelector('option[value^="testa-cartella:"]') as HTMLOptionElement).disabled).toBe(true);

    fireEvent.change(within(finestra).getByLabelText('Titolo'), { target: { value: 'Chiamare il fornitore' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Aggiungi' }));
    await attendi();
    expect(ultima(api)).toMatchObject({
      metodo: 'POST', percorso: '/attivita',
      corpo: { titolo: 'Chiamare il fornitore', schedaId: null, areaId: alfa.id, progettoId: dispatching.id, pianificataIl: OGGI },
    });
    expect(api.attivita.at(-1)).toMatchObject({ titolo: 'Chiamare il fornitore', schedaId: null, areaId: alfa.id, progettoId: dispatching.id });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('«Chiamare il fornitore» aggiunto per oggi nel progetto «Dispatching automatico».')).toBeTruthy();
    expect([...sezione('Task del progetto').querySelectorAll('.riga-titolo')].map((b) => b.textContent)).toContain('Chiamare il fornitore');
  });
});

describe('pagina dell\'attività', () => {
  it('percorso fino al progetto, etichetta «Attività», riga con stato e modalità', async () => {
    const { alfa, gaia, dispatching, specifiche } = dati();
    await montaApp(`/scheda/${specifiche.id}`);
    expect(tipo()).toBe('Attività');
    expect(titolo()).toBe('Specifiche');
    const percorso = briciole();
    expect(percorso.textContent).toBe('Lavoro›Alfa›GAIA›Dispatching automatico');
    expect(link(percorso)).toEqual([['Alfa', `/area/${alfa.id}`], ['GAIA', `/cartelle/${gaia.id}`], ['Dispatching automatico', `/progetti/${dispatching.id}`]]);
    expect(sotto()).toBe('In corso · sequenziale');
    expect(within(pagina()).getByText('1 di 2 task fatti')).toBeTruthy();
    expect(sezione('Task')).toBeTruthy();
    expect(within(pagina()).queryByRole('region', { name: 'Riunioni' })).toBeNull();

    fireEvent.click(within(percorso).getByRole('link', { name: 'Dispatching automatico' }));
    await attendi();
    expect(window.location.pathname).toBe(`/progetti/${dispatching.id}`);
    expect(tipo()).toBe('Progetto');
  });

  it('il colore si cambia da «Modifica…»: la tavolozza segna quello attuale e manda quello scelto', async () => {
    const { api, specifiche } = dati();
    await montaApp(`/scheda/${specifiche.id}`);
    // Il colore non ha più un comando suo nella pagina.
    expect(within(pagina()).queryByRole('button', { name: 'Colore' })).toBeNull();
    fireEvent.click(within(pagina()).getByRole('button', { name: 'Modifica…' }));
    const finestra = screen.getByRole('dialog', { name: 'Modifica l\'attività' });
    expect(within(finestra).getByRole('button', { name: 'verde' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(within(finestra).getByRole('button', { name: 'viola' }));
    fireEvent.click(within(finestra).getByRole('button', { name: 'Salva' }));
    await attendi();
    expect(ultima(api)).toMatchObject({ metodo: 'PATCH', percorso: `/schede/${specifiche.id}`, corpo: { titolo: 'Specifiche', colore: '#7c3aed' } });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('«Trasforma in progetto…» apre la finestra con le due scelte e manda cartella e modo', async () => {
    const { api, gaia, specifiche } = dati();
    await montaApp(`/scheda/${specifiche.id}`);
    fireEvent.click(within(pagina()).getByRole('button', { name: 'Trasforma in progetto…' }));
    const finestra = screen.getByRole('dialog', { name: 'Trasformare «Specifiche» in progetto' });
    expect(finestra.querySelector('p.largo')!.textContent).toBe('Nasce il progetto Specifiche in Alfa. L\'attività esce dal progetto «Dispatching automatico».');
    // L'attività ha già un'Area: la finestra non la chiede.
    expect(within(finestra).queryByLabelText('Area')).toBeNull();
    expect(within(finestra).getByRole('group', { name: 'I 2 task dell\'attività' })).toBeTruthy();
    const restano = within(finestra).getByRole('radio', { name: /^Restano in un'attività dentro il progetto/ }) as HTMLInputElement;
    const diventano = within(finestra).getByRole('radio', { name: /^Diventano task del progetto/ }) as HTMLInputElement;
    expect(restano.checked).toBe(true);
    expect(diventano.checked).toBe(false);

    fireEvent.change(within(finestra).getByLabelText('Cartella'), { target: { value: gaia.id } });
    fireEvent.click(diventano);
    expect(diventano.checked).toBe(true);
    fireEvent.click(within(finestra).getByRole('button', { name: 'Trasforma' }));
    await attendi();
    // L'API finta non ha la rotta: qui si controlla solo la chiamata.
    expect(api.chiamate.at(-1)).toEqual({ metodo: 'POST', percorso: `/schede/${specifiche.id}/trasforma-in-progetto`, corpo: { cartellaId: gaia.id, modo: 'task' } });
  });

  it('un\'attività senza Area chiede l\'Area del progetto, e senza sceglierla non parte', async () => {
    const { api, alfa } = dati();
    const sciolta = api.scheda({ titolo: 'Riordinare il NAS' });
    await montaApp(`/scheda/${sciolta.id}`);
    fireEvent.click(within(pagina()).getByRole('button', { name: 'Trasforma in progetto…' }));
    const finestra = screen.getByRole('dialog', { name: 'Trasformare «Riordinare il NAS» in progetto' });
    expect(within(finestra).getByRole('group', { name: 'I 0 task dell\'attività' })).toBeTruthy();
    const prima = api.chiamate.length;
    fireEvent.click(within(finestra).getByRole('button', { name: 'Trasforma' }));
    expect(within(finestra).getByRole('alert').textContent).toBe('Scegli l\'Area del progetto.');
    expect(api.chiamate.length).toBe(prima);

    fireEvent.change(within(finestra).getByLabelText('Area'), { target: { value: alfa.id } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Trasforma' }));
    await attendi();
    expect(api.chiamate.at(-1)).toEqual({ metodo: 'POST', percorso: `/schede/${sciolta.id}/trasforma-in-progetto`, corpo: { areaId: alfa.id, cartellaId: null, modo: 'attivita' } });
  });
});

describe('dettaglio di un task fuori dalle attività', () => {
  it('«Dove» mostra il percorso; «Sposta…» apre l\'albero, e scegliendo un\'attività il task ci finisce', async () => {
    const { api, alfa, dispatching, pianoTest, chiedere } = dati();
    await montaApp();
    fireEvent.click(within(sezione('Da fare oggi')).getByRole('button', { name: 'Chiedere i dati' }));
    await attendi();
    const dettaglio = screen.getByRole('dialog', { name: 'Chiedere i dati' });
    expect(dettaglio.querySelector('.modale-sub')!.textContent).toBe('Alfa › GAIA › Dispatching automatico');
    expect(dettaglio.querySelector('.campo-dove .etichetta')!.textContent).toBe('Dove');
    // I campi di prima non ci sono più: c'è solo «Dove».
    for (const vecchio of ['Scheda', 'Area', 'Progetto']) expect(within(dettaglio).queryByLabelText(vecchio)).toBeNull();
    expect(link(briciole(dettaglio))).toEqual([['Alfa', `/area/${alfa.id}`], ['GAIA', `/cartelle/${dispatching.cartellaId}`], ['Dispatching automatico', `/progetti/${dispatching.id}`]]);

    expect(dettaglio.querySelector(`#dettaglio-${chiedere.id}-sposta`)).toBeNull();
    fireEvent.click(within(dettaglio).getByRole('button', { name: 'Sposta…' }));
    const menu = dettaglio.querySelector(`#dettaglio-${chiedere.id}-sposta`) as HTMLSelectElement;
    expect(menu.value).toBe(`progetto:${dispatching.id}`);
    expect([...menu.querySelectorAll('optgroup')].map((g) => g.label)).toEqual(['Alfa', 'Formazione', 'Senza area']);
    expect((menu.querySelector(`option[value="testa-cartella:${dispatching.cartellaId}"]`) as HTMLOptionElement).disabled).toBe(true);
    expect(within(dettaglio).queryByRole('button', { name: 'Sposta…' })).toBeNull();

    fireEvent.change(menu, { target: { value: `attivita:${pianoTest.id}` } });
    await attendi();
    expect(ultima(api)).toEqual({ metodo: 'PATCH', percorso: `/attivita/${chiedere.id}`, corpo: { areaId: alfa.id, progettoId: dispatching.id, schedaId: pianoTest.id } });
    expect(chiedere.schedaId).toBe(pianoTest.id);
    expect(dettaglio.querySelector(`#dettaglio-${chiedere.id}-sposta`)).toBeNull();
    expect(link(briciole(dettaglio)).map(([nome]) => nome)).toEqual(['Alfa', 'GAIA', 'Dispatching automatico', 'Piano di test']);
    // Dentro un'attività il task non si trasforma più.
    expect(within(dettaglio).queryByRole('button', { name: 'Trasforma in attività…' })).toBeNull();
  });

  it('«Annulla» chiude il menu di «Sposta…» senza spostare niente', async () => {
    const { api, chiedere } = dati();
    await montaApp();
    fireEvent.click(within(sezione('Da fare oggi')).getByRole('button', { name: 'Chiedere i dati' }));
    await attendi();
    const dettaglio = screen.getByRole('dialog', { name: 'Chiedere i dati' });
    fireEvent.click(within(dettaglio).getByRole('button', { name: 'Sposta…' }));
    const prima = api.scritture().length;
    fireEvent.click(within(dettaglio).getByRole('button', { name: 'Annulla' }));
    expect(dettaglio.querySelector(`#dettaglio-${chiedere.id}-sposta`)).toBeNull();
    expect(within(dettaglio).getByRole('button', { name: 'Sposta…' })).toBeTruthy();
    expect(api.scritture().length).toBe(prima);
  });

  it('«Trasforma in attività…» manda colore e ordine dei task, poi apre l\'attività nuova', async () => {
    const { api, alfa, fattura } = dati();
    await montaApp();
    fireEvent.click(within(sezione('Da fare oggi')).getByRole('button', { name: 'Fattura di novembre' }));
    await attendi();
    const dettaglio = screen.getByRole('dialog', { name: 'Fattura di novembre' });
    expect(dettaglio.querySelector('.modale-sub')!.textContent).toBe('Alfa');
    fireEvent.click(within(dettaglio).getByRole('button', { name: 'Trasforma in attività…' }));
    await attendi();
    const finestra = screen.getByRole('dialog', { name: 'Trasformare «Fattura di novembre» in attività' });
    expect(finestra.querySelector('p.largo')!.textContent).toBe('Nasce l\'attività Fattura di novembre nello stesso posto (Alfa). Il task diventa il suo primo task, con data e note.');
    const ordine = within(finestra).getByLabelText('Ordine dei task') as HTMLSelectElement;
    expect(ordine.value).toBe('sequenziale');
    fireEvent.change(ordine, { target: { value: 'parallela' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'viola' }));
    fireEvent.click(within(finestra).getByRole('button', { name: 'Trasforma' }));
    await attendi();
    expect(ultima(api)).toEqual({ metodo: 'POST', percorso: `/attivita/${fattura.id}/trasforma-in-scheda`, corpo: { colore: '#7c3aed', modalita: 'parallela' } });
    expect(screen.queryByRole('dialog')).toBeNull();
    const nuova = api.schede.at(-1)!;
    expect(nuova).toMatchObject({ titolo: 'Fattura di novembre', areaId: alfa.id, colore: '#7c3aed', modalita: 'parallela' });
    expect(window.location.pathname).toBe(`/scheda/${nuova.id}`);
    expect(new URLSearchParams(window.location.search).get('attivita')).toBe(fattura.id);
    expect(tipo()).toBe('Attività');
    expect(titolo()).toBe('Fattura di novembre');
    expect(fattura).toMatchObject({ schedaId: nuova.id, areaId: null, ordine: 0 });
  });
});

describe('etichetta compatta nelle righe di Oggi', () => {
  it('Area › Progetto › Attività senza la cartella, e il clic su un pezzo apre la sua pagina', async () => {
    const { alfa, dispatching, specifiche } = dati();
    await montaApp();
    const oggi = sezione('Da fare oggi');
    const etichetta = (titoloTask: string) => within(oggi).getByRole('button', { name: titoloTask }).closest('.riga')!.querySelector('.etichetta-percorso') as HTMLElement;

    const nelProgetto = etichetta('Rivedere con Marco');
    expect(nelProgetto.textContent).toBe('Alfa›Dispatching automatico›Specifiche');
    expect(link(nelProgetto)).toEqual([
      ['Alfa', `/area/${alfa.id}`], ['Dispatching automatico', `/progetti/${dispatching.id}`], ['Specifiche', `/scheda/${specifiche.id}`],
    ]);
    expect(etichetta('Chiedere i dati').textContent).toBe('Alfa›Dispatching automatico');
    expect(etichetta('Fattura di novembre').textContent).toBe('Alfa');

    // Il clic su un pezzo apre la sua pagina, non il dettaglio del task.
    fireEvent.click(within(nelProgetto).getByRole('link', { name: 'Dispatching automatico' }));
    await attendi();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(window.location.pathname).toBe(`/progetti/${dispatching.id}`);
    expect(tipo()).toBe('Progetto');
    expect(titolo()).toBe('Dispatching automatico');
  });

  it('il pezzo dell\'Area e quello dell\'attività aprono le loro pagine', async () => {
    const { alfa, specifiche } = dati();
    await montaApp();
    const etichetta = () => within(sezione('Da fare oggi')).getByRole('button', { name: 'Rivedere con Marco' }).closest('.riga')!.querySelector('.etichetta-percorso') as HTMLElement;
    fireEvent.click(within(etichetta()).getByRole('link', { name: 'Specifiche' }));
    await attendi();
    expect(window.location.pathname).toBe(`/scheda/${specifiche.id}`);
    expect(tipo()).toBe('Attività');

    window.history.back();
    await attendi();
    expect(window.location.pathname).toBe('/');
    fireEvent.click(within(etichetta()).getByRole('link', { name: 'Alfa' }));
    await attendi();
    expect(window.location.pathname).toBe(`/area/${alfa.id}`);
    expect(tipo()).toBe('Area');
  });
});
