// Montaggio delle aggiunte della 0.8.1 e della 0.8.2, con l'API finta: «Trasforma in attività…» dal
// dettaglio di un task, la vista Aree, l'elenco delle Aree nella barra laterale e la pagina di
// un'Area. Il task nuovo per un altro giorno ora si crea dalla finestra del pulsante +
// (fase8.render.test.tsx). Dal 1° dicembre 2026 (gerarchia) la vecchia «scheda» si chiama attività e
// la vecchia «attività» si chiama task. Martedì 17 novembre 2026.

import { describe, it, expect } from 'vitest';
import { screen, fireEvent, within } from '@testing-library/react';
import { attendi, montaApp, nuovaApi, OGGI } from '../../test/monta';

const sezione = (nome: string) => screen.getByRole('region', { name: nome });
const barra = () => screen.getByRole('navigation', { name: 'Navigazione' });
const sotto = () => document.querySelector('.vista-testa .sotto')?.textContent;
const righeTabella = (el: HTMLElement) => [...el.querySelectorAll('tbody tr:not(.gruppo)')].map((tr) => [...tr.querySelectorAll('td')].map((td) => td.textContent));
const titoliIn = (el: HTMLElement) => [...el.querySelectorAll('.riga-titolo')].map((b) => b.textContent);
const ultima = (api: ReturnType<typeof nuovaApi>) => api.scritture().at(-1);

/** La testata di una pagina di livello: il tipo («Area», «Attività») e il titolo, che stanno nello stesso h1. */
function testata() {
  const h1 = screen.getByRole('heading', { level: 1 });
  const tipo = h1.querySelector('.etichetta-tipo')?.textContent ?? '';
  return { tipo, titolo: h1.textContent!.slice(tipo.length).trim() };
}

describe('trasforma in attività', () => {
  it('dal dettaglio: il task diventa il primo task dell\'attività nuova, nello stesso posto, che si apre', async () => {
    const api = nuovaApi();
    const casa = api.area('Casa');
    const festa = api.att({ titolo: 'Organizzare la festa', areaId: casa.id, pianificataIl: OGGI, scadenza: '2026-12-05' });
    await montaApp();
    fireEvent.click(within(sezione('Da fare oggi')).getByRole('button', { name: 'Organizzare la festa' }));
    await attendi();
    const dettaglio = screen.getByRole('dialog', { name: 'Organizzare la festa' });
    fireEvent.click(within(dettaglio).getByRole('button', { name: 'Trasforma in attività…' }));
    const finestra = screen.getByRole('dialog', { name: 'Trasformare «Organizzare la festa» in attività' });
    expect(finestra.textContent).toContain('Nasce l\'attività Organizzare la festa nello stesso posto (Casa).');
    // Si sceglie l'ordine dei task e il colore; il titolo e il posto sono quelli del task.
    const ordine = within(finestra).getByLabelText('Ordine dei task') as HTMLSelectElement;
    expect(ordine.value).toBe('sequenziale');
    fireEvent.change(ordine, { target: { value: 'parallela' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'verde' }));
    expect(within(finestra).getByRole('button', { name: 'verde' }).getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(within(finestra).getByRole('button', { name: 'Trasforma' }));
    await attendi();
    const scrittura = ultima(api)!;
    expect(scrittura.percorso).toBe(`/attivita/${festa.id}/trasforma-in-scheda`);
    expect(scrittura.corpo).toEqual({ colore: '#15803d', modalita: 'parallela' });
    expect(screen.queryByRole('dialog')).toBeNull();
    const nuova = api.schede.at(-1)!;
    expect(nuova).toMatchObject({ titolo: 'Organizzare la festa', areaId: casa.id, modalita: 'parallela', colore: '#15803d' });
    expect(window.location.pathname).toBe(`/scheda/${nuova.id}`);
    expect(testata()).toEqual({ tipo: 'Attività', titolo: 'Organizzare la festa' });
    expect(festa).toMatchObject({ schedaId: nuova.id, titolo: 'Organizzare la festa', pianificataIl: OGGI });
  });

  it('non c\'è per le ricorrenti e per i task che stanno già in un\'attività', async () => {
    const api = nuovaApi();
    const r = api.ricorrenza({ titolo: 'Controllare le ferie' });
    api.att({ titolo: 'Controllare le ferie', pianificataIl: OGGI, origine: 'ricorrenza', ricorrenzaId: r.id });
    const nas = api.scheda({ titolo: 'Riordinare il NAS' });
    api.att({ titolo: 'Comprare i dischi', schedaId: nas.id, pianificataIl: OGGI });
    await montaApp();
    fireEvent.click(within(sezione('Ricorrenti')).getByRole('button', { name: 'Controllare le ferie' }));
    await attendi();
    let dettaglio = screen.getByRole('dialog', { name: 'Controllare le ferie' });
    expect(within(dettaglio).getByText('Dove')).toBeTruthy();
    expect(within(dettaglio).queryByRole('button', { name: 'Trasforma in attività…' })).toBeNull();
    // «Chiudi» nel piede (la ✕ in alto ha lo stesso nome).
    fireEvent.click(within(dettaglio).getAllByRole('button', { name: 'Chiudi' }).at(-1)!);

    fireEvent.click(within(sezione('Da fare oggi')).getByRole('button', { name: 'Comprare i dischi' }));
    await attendi();
    dettaglio = screen.getByRole('dialog', { name: 'Comprare i dischi' });
    expect(within(dettaglio).getByText('Dove')).toBeTruthy();
    expect(within(dettaglio).queryByRole('button', { name: 'Trasforma in attività…' })).toBeNull();
  });
});

describe('vista Aree', () => {
  function dati() {
    const api = nuovaApi();
    const clienti = api.area('Clienti');
    api.area('Formazione');
    const nimbo = api.scheda({ titolo: 'Offerta Nimbo', areaId: clienti.id, scadenza: '2026-11-19' });
    api.att({ titolo: 'Preparare la bozza', schedaId: nimbo.id, ordine: 0, stato: 'fatta' });
    api.att({ titolo: 'Inviare a Nimbo', schedaId: nimbo.id, ordine: 1 });
    api.scheda({ titolo: 'Rinnovo Alfa', areaId: clienti.id, stato: 'in_corso' });
    api.scheda({ titolo: 'Riordinare il NAS' });
    return { api, clienti };
  }

  it('dal titolo «Aree» della barra laterale: ogni Area con le sue attività, anche le Aree vuote', async () => {
    dati();
    await montaApp();
    fireEvent.click(within(barra()).getByRole('link', { name: 'Aree · 2' }));
    await attendi();
    expect(window.location.pathname).toBe('/aree');
    expect(within(barra()).getByRole('link', { name: 'Aree · 2' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('heading', { level: 1, name: 'Aree' })).toBeTruthy();
    const clienti = sezione('Clienti');
    const righe = righeTabella(clienti);
    expect(righe).toEqual([
      ['Rinnovo Alfa', 'In corso', '', '0/0', ''],
      ['Offerta Nimbo', 'Attiva', 'Inviare a Nimbo', '1/2', 'gio 19 nov'],
    ]);
    expect(within(sezione('Formazione')).getByText('Nessuna attività in quest\'Area.')).toBeTruthy();
    expect(within(sezione('Senza area')).getByRole('link', { name: 'Riordinare il NAS' })).toBeTruthy();
  });

  it('si crea un\'Area, si sposta, si rinomina con l\'errore accanto al campo', async () => {
    const { api, clienti } = dati();
    await montaApp('/aree');
    const campo = screen.getByRole('textbox', { name: 'Nuova Area' });
    fireEvent.change(campo, { target: { value: 'Prodotto' } });
    fireEvent.submit(campo.closest('form')!);
    await attendi();
    expect(ultima(api)).toMatchObject({ metodo: 'POST', percorso: '/aree', corpo: { contesto: 'lavoro', nome: 'Prodotto' } });
    expect(sezione('Prodotto')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Sposta Formazione su' }));
    await attendi();
    expect(ultima(api)?.corpo).toMatchObject({ contesto: 'lavoro', ids: [api.aree[1].id, clienti.id, api.aree[2].id] });
    expect(screen.getAllByRole('region').map((r) => r.getAttribute('aria-label')).filter((n) => n !== 'In corso'))
      .toEqual(['Formazione', 'Clienti', 'Prodotto', 'Senza area']);

    fireEvent.click(screen.getByRole('button', { name: 'Rinomina Clienti' }));
    const finestra = screen.getByRole('dialog', { name: 'Rinomina l\'Area' });
    fireEvent.change(within(finestra).getByLabelText('Nome'), { target: { value: 'formazione' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Salva' }));
    await attendi();
    expect(within(finestra).getByRole('alert').textContent).toBe('C\'è già un\'Area «formazione».');
    fireEvent.change(within(finestra).getByLabelText('Nome'), { target: { value: 'Clienti esteri' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Salva' }));
    await attendi();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(sezione('Clienti esteri')).toBeTruthy();
  });

  it('«+ Nuova attività» di un\'Area apre la finestra con l\'Area già scritta', async () => {
    dati();
    await montaApp('/aree');
    fireEvent.click(screen.getByRole('button', { name: 'Nuova attività in Formazione' }));
    const finestra = screen.getByRole('dialog', { name: 'Nuova attività' });
    expect((within(finestra).getByLabelText('Area') as HTMLInputElement).value).toBe('Formazione');
  });

  it('il nome di un\'Area apre la sua pagina', async () => {
    const { clienti } = dati();
    await montaApp('/aree');
    fireEvent.click(within(sezione('Clienti')).getByRole('link', { name: 'Clienti' }));
    await attendi();
    expect(window.location.pathname).toBe(`/area/${clienti.id}`);
    expect(testata()).toEqual({ tipo: 'Area', titolo: 'Clienti' });
  });
});

describe('Aree nella barra laterale', () => {
  function dati() {
    const api = nuovaApi();
    const clienti = api.area('Clienti');
    api.area('Formazione');
    const nimbo = api.scheda({ titolo: 'Offerta Nimbo', areaId: clienti.id, scadenza: '2026-11-19' });
    api.att({ titolo: 'Preparare la bozza', schedaId: nimbo.id, ordine: 0, stato: 'fatta' });
    api.att({ titolo: 'Inviare a Nimbo', schedaId: nimbo.id, ordine: 1 });
    api.scheda({ titolo: 'Rinnovo Alfa', areaId: clienti.id, stato: 'in_corso' });
    api.scheda({ titolo: 'Offerta SAE', areaId: clienti.id, stato: 'chiusa', chiusaAt: '2026-11-10T10:00:00Z' });
    api.scheda({ titolo: 'Riordinare il NAS' });
    api.att({ titolo: 'Fattura Alfa', areaId: clienti.id, scadenza: '2026-11-16' });
    api.att({ titolo: 'Comprare il toner' });
    return { api, clienti };
  }

  it('le Aree nel loro ordine, anche vuote; l\'attività in corso in cima alla sua Area, che parte aperta', async () => {
    dati();
    await montaApp();
    const vaiArea = [...barra().querySelectorAll('.vai-area')].map((a) => a.textContent);
    // Il numero dell'Area conta le attività aperte (Rinnovo Alfa, Offerta Nimbo) e i task aperti fuori dalle attività (Fattura Alfa).
    expect(vaiArea).toEqual(['Clienti3', 'Formazione0']);
    expect(within(barra()).getByRole('button', { name: 'Contenuto di Clienti' }).getAttribute('aria-expanded')).toBe('true');
    // Un'Area senza attività non ha niente da aprire.
    expect(within(barra()).queryByRole('button', { name: 'Contenuto di Formazione' })).toBeNull();
    const voci = [...barra().querySelectorAll('.voce-scheda')].map((a) => a.querySelector('.t')!.textContent);
    expect(voci).toEqual(['Rinnovo Alfa (in corso)', 'Offerta Nimbo']);
    expect(within(barra()).getByRole('button', { name: /Senza area/ }).getAttribute('aria-expanded')).toBe('false');
  });

  it('la freccia di «Aree» chiude e riapre l\'elenco; ricorrenti e chiuse restano', async () => {
    dati();
    await montaApp();
    const freccia = within(barra()).getByRole('button', { name: 'Elenco delle Aree' });
    expect(freccia.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(freccia);
    expect(freccia.getAttribute('aria-expanded')).toBe('false');
    expect(within(barra()).queryByRole('link', { name: /^Clienti/ })).toBeNull();
    expect(within(barra()).getByRole('button', { name: /Ricorrenti/ })).toBeTruthy();
    expect(within(barra()).getByRole('button', { name: /Chiuse/ })).toBeTruthy();
    fireEvent.click(freccia);
    expect(within(barra()).getByRole('link', { name: /^Clienti/ })).toBeTruthy();
  });

  it('il nome di un\'Area apre la sua pagina: attività e task fuori dai progetti, attività chiuse', async () => {
    const { clienti } = dati();
    await montaApp();
    fireEvent.click(within(barra()).getByRole('link', { name: /^Clienti/ }));
    await attendi();
    expect(window.location.pathname).toBe(`/area/${clienti.id}`);
    expect(screen.getByRole('navigation', { name: 'Percorso' }).textContent).toBe('Lavoro');
    expect(testata()).toEqual({ tipo: 'Area', titolo: 'Clienti' });
    expect(sotto()).toBe('0 progetti attivi · 2 attività e 1 task fuori dai progetti');
    expect(within(barra()).getByRole('link', { name: /^Clienti/ }).getAttribute('aria-current')).toBe('page');

    // Senza progetti la sezione Progetti non si mostra.
    expect(screen.queryByRole('region', { name: 'Progetti' })).toBeNull();
    const attivita = sezione('Attività fuori dai progetti');
    // Le righe: prima l'attività in corso, poi l'attiva; lo stato, l'avanzamento, il prossimo task e la scadenza.
    const righe = [...attivita.querySelectorAll('.riga-attivita-elenco')];
    expect(righe.map((r) => r.querySelector('a')!.textContent)).toEqual(['Rinnovo Alfa', 'Offerta Nimbo']);
    expect(righe[0].querySelector('.meta')!.textContent).toBe('In corso0 di 0 task');
    expect(righe[1].querySelector('.meta')!.textContent).toContain('Attiva1 di 2 task · prossimo: Inviare a Nimbo');
    expect(righe[1].querySelector('.meta .solo-mac')!.textContent).toBe('scade gio 19 nov');
    expect(within(attivita).getAllByRole('button', { name: /^Trasforma in progetto/ })).toHaveLength(2);
    const sciolte = sezione('Task fuori dai progetti');
    expect(within(sciolte).getByText('Scaduti · 1')).toBeTruthy();
    expect(titoliIn(sciolte)).toEqual(['Fattura Alfa']);
    // Qui i task stanno tutti fuori dalle attività: la colonna Attività non serve.
    expect(within(sciolte).queryByRole('columnheader', { name: 'Attività' })).toBeNull();
    const chiuse = sezione('Attività chiuse');
    expect(within(chiuse).getByRole('link', { name: 'Offerta SAE' })).toBeTruthy();
    expect(within(chiuse).getByText('chiusa il 10 nov')).toBeTruthy();
  });

  it('dalla pagina di un\'Area «Modifica…» rinomina l\'Area, e «+ Nuova attività» parte con l\'Area già scritta', async () => {
    const { api, clienti } = dati();
    await montaApp(`/area/${clienti.id}`);
    fireEvent.click(screen.getByRole('button', { name: 'Modifica Clienti' }));
    const modifica = screen.getByRole('dialog', { name: 'Modifica l\'Area' });
    expect((within(modifica).getByLabelText('Nome') as HTMLInputElement).value).toBe('Clienti');
    fireEvent.change(within(modifica).getByLabelText('Nome'), { target: { value: 'Clienti esteri' } });
    fireEvent.click(within(modifica).getByRole('button', { name: 'Salva' }));
    await attendi();
    expect(ultima(api)).toMatchObject({ metodo: 'PATCH', percorso: `/aree/${clienti.id}`, corpo: { nome: 'Clienti esteri' } });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(testata()).toEqual({ tipo: 'Area', titolo: 'Clienti esteri' });

    fireEvent.click(screen.getByRole('button', { name: 'Nuova attività in Clienti esteri' }));
    const nuova = screen.getByRole('dialog', { name: 'Nuova attività' });
    expect((within(nuova).getByLabelText('Area') as HTMLInputElement).value).toBe('Clienti esteri');
  });

  it('cambiando contesto dalla pagina di un\'Area si passa alla vista Aree dell\'altro contesto', async () => {
    const { clienti } = dati();
    await montaApp(`/area/${clienti.id}`);
    fireEvent.click(within(screen.getAllByRole('group', { name: 'Contesto' })[0]).getByRole('button', { name: 'Personale' }));
    await attendi();
    expect(window.location.pathname).toBe('/aree');
    expect(sotto()).toBe('Personale · 0 Aree');
  });

  it('aperta da un indirizzo, un\'Area dell\'altro contesto porta con sé il suo contesto', async () => {
    const api = nuovaApi();
    const casa = api.area('Casa', 'personale');
    await montaApp(`/area/${casa.id}`);
    await attendi();
    expect(testata()).toEqual({ tipo: 'Area', titolo: 'Casa' });
    expect(within(screen.getAllByRole('group', { name: 'Contesto' })[0]).getByRole('button', { name: 'Personale' }).getAttribute('aria-pressed')).toBe('true');
    expect(within(barra()).getByRole('link', { name: /^Casa/ }).getAttribute('aria-current')).toBe('page');
  });

  it('un\'Area che non c\'è lo dice', async () => {
    nuovaApi();
    await montaApp('/area/00000000-0000-4000-8000-000000000000');
    expect(screen.getByText('Area non trovata.')).toBeTruthy();
  });
});
