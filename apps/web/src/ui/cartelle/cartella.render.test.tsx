// Montaggio delle riunioni nelle cartelle (1° dicembre 2026, docs/modifica-riunioni-cartella.md), con
// l'API finta: la pagina della cartella con i progetti e le riunioni, il nome della cartella nella barra
// laterale e nella pagina dell'Area che apre la pagina, il percorso, il menu ad albero «Dove» in
// «Modifica…» della riunione e il filtro della cartella nella vista Riunioni. Martedì 17 novembre 2026.

import { describe, it, expect } from 'vitest';
import { screen, fireEvent, within } from '@testing-library/react';
import { attendi, montaApp, nuovaApi } from '../../test/monta';

const pagina = () => screen.getByRole('main');
const barra = () => screen.getByRole('navigation', { name: 'Navigazione' });
const sezione = (nome: string) => within(pagina()).getByRole('region', { name: nome });
const tipo = () => pagina().querySelector('.testa-livello .etichetta-tipo')?.textContent;
const titolo = () => {
  const h1 = within(pagina()).getByRole('heading', { level: 1 });
  return h1.textContent!.slice(h1.querySelector('.etichetta-tipo')?.textContent?.length ?? 0).trim();
};
const sotto = () => pagina().querySelector('.testa-livello .vista-testa .sotto')?.textContent;
const briciole = (dove: HTMLElement = pagina().querySelector('.testa-livello') as HTMLElement) => within(dove).getByRole('navigation', { name: 'Percorso' });
const link = (el: Element) => [...el.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')]);
const ultima = (api: ReturnType<typeof nuovaApi>) => api.scritture().at(-1);

/**
 * Alfa con la cartella «Progetto Gaia» (Fase 3 e Dispatching attivi, Gara 2025 chiuso) e la cartella
 * «Manutenzione», vuota; il progetto «Listino 2027» fuori dalle cartelle. Riunioni: il SAL della
 * cartella, una della Fase 3, una di Gara 2025, una del Listino e una diretta dell'Area.
 */
function dati() {
  const api = nuovaApi();
  const alfa = api.area('Alfa');
  api.area('AVT');
  const gaia = api.cartella({ nome: 'Progetto Gaia', areaId: alfa.id });
  const manutenzione = api.cartella({ nome: 'Manutenzione', areaId: alfa.id });
  const fase3 = api.progetto({ nome: 'Fase 3', areaId: alfa.id, cartellaId: gaia.id });
  const dispatching = api.progetto({ nome: 'Dispatching automatico', areaId: alfa.id, cartellaId: gaia.id });
  const gara = api.progetto({ nome: 'Gara 2025', areaId: alfa.id, cartellaId: gaia.id, stato: 'chiuso', chiusoAt: '2026-10-30T10:00:00Z' });
  const listino = api.progetto({ nome: 'Listino 2027', areaId: alfa.id });
  api.scheda({ titolo: 'Regole di assegnazione', areaId: alfa.id, progettoId: fase3.id, stato: 'in_corso' });
  const sal = api.riunione({ titolo: 'SAL con Alfa', data: '2026-11-16', ora: '10:00', areaId: alfa.id, cartellaId: gaia.id, apertaAt: '2026-11-16T12:00:00Z' });
  const regole = api.riunione({ titolo: 'Regole della fase 3', data: '2026-11-13', areaId: alfa.id, progettoId: fase3.id, apertaAt: '2026-11-13T12:00:00Z' });
  api.riunione({ titolo: 'Chiusura della gara', data: '2026-10-28', areaId: alfa.id, progettoId: gara.id, apertaAt: '2026-10-28T12:00:00Z' });
  api.riunione({ titolo: 'Listino con l\'AD', data: '2026-11-12', areaId: alfa.id, progettoId: listino.id, apertaAt: '2026-11-12T12:00:00Z' });
  api.riunione({ titolo: 'Riunione di Area', data: '2026-11-11', areaId: alfa.id, apertaAt: '2026-11-11T12:00:00Z' });
  return { api, alfa, gaia, manutenzione, fase3, dispatching, gara, listino, sal, regole };
}

describe('pagina della cartella', () => {
  it('testata, progetti attivi e chiusi, riunioni della cartella e dei suoi progetti dalla più recente', async () => {
    const { alfa, gaia, fase3, gara } = dati();
    await montaApp(`/cartelle/${gaia.id}`);
    expect(document.title).toBe('Cartella · Varde');
    expect(tipo()).toBe('Cartella');
    expect(titolo()).toBe('Progetto Gaia');
    expect(briciole().textContent).toBe('Lavoro›Alfa');
    expect(link(briciole())).toEqual([['Alfa', `/area/${alfa.id}`]]);
    expect(sotto()).toBe('2 progetti attivi · 3 riunioni');
    for (const comando of ['Nuovo progetto in Progetto Gaia', 'Rinomina la cartella Progetto Gaia', 'Elimina la cartella Progetto Gaia']) {
      expect(within(pagina()).getByRole('button', { name: comando })).toBeTruthy();
    }

    // A sinistra i riquadri dei progetti attivi, come nella pagina dell'Area.
    const progetti = sezione('Progetti');
    const card = within(progetti).getByRole('link', { name: 'Fase 3' }).closest('.card-progetto') as HTMLElement;
    expect(card.querySelector('a')!.getAttribute('href')).toBe(`/progetti/${fase3.id}`);
    expect(within(card).getByText('1 in corso')).toBeTruthy();
    expect(card.querySelector('.card-avanzamento')!.textContent).toBe('1 attività · 1 riunione');
    expect([...progetti.querySelectorAll('.card-progetto .card-nome a')].map((a) => a.textContent)).toEqual(['Fase 3', 'Dispatching automatico']);
    // Sotto, «Progetti chiusi (1)» apre l'elenco con «Riapri».
    const chiusi = sezione('Progetti chiusi');
    const apriChiusi = within(chiusi).getByRole('button', { name: 'Progetti chiusi (1)' });
    expect(apriChiusi.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(apriChiusi);
    expect(within(chiusi).getByRole('link', { name: 'Gara 2025' }).getAttribute('href')).toBe(`/progetti/${gara.id}`);
    expect(within(chiusi).getByRole('button', { name: 'Riapri Gara 2025' })).toBeTruthy();

    // A destra le riunioni: quella della cartella senza etichetta, quelle dei progetti con il progetto.
    const riunioni = sezione('Riunioni');
    expect(pagina().querySelector('.colonna-destra')!.contains(riunioni)).toBe(true);
    expect([...riunioni.querySelectorAll('.riunione-titolo a')].map((a) => a.textContent)).toEqual(['SAL con Alfa', 'Regole della fase 3', 'Chiusura della gara']);
    const etichette = [...riunioni.querySelectorAll('.riga-riunione')].map((r) => r.querySelector('.etichetta-percorso')?.textContent ?? null);
    expect(etichette).toEqual([null, 'Fase 3', 'Gara 2025']);
    expect(within(riunioni).getByRole('link', { name: 'Tutte (3)' }).getAttribute('href')).toBe(`/riunioni?cartella=${gaia.id}`);
  });

  it('«Tutte (n)» apre la vista Riunioni con il filtro della cartella, scritto nel pulsante della sua Area', async () => {
    const { gaia } = dati();
    await montaApp(`/cartelle/${gaia.id}`);
    fireEvent.click(within(sezione('Riunioni')).getByRole('link', { name: 'Tutte (3)' }));
    await attendi();
    expect(window.location.search).toContain(`cartella=${gaia.id}`);
    expect([...document.querySelectorAll('.voce-elenco-titolo')].map((t) => t.textContent)).toEqual(['SAL con Alfa', 'Regole della fase 3', 'Chiusura della gara']);
    const aree = screen.getByRole('group', { name: 'Aree' });
    const alfa = within(aree).getByRole('button', { name: /^Alfa/ });
    expect(alfa.getAttribute('aria-pressed')).toBe('true');
    expect(alfa.textContent).toContain('Alfa › Progetto Gaia');
    // «Tutte» toglie il filtro.
    fireEvent.click(within(aree).getByRole('button', { name: 'Tutte' }));
    await attendi();
    expect(window.location.search).not.toContain('cartella=');
    expect(document.querySelectorAll('.voce-elenco-titolo')).toHaveLength(5);
  });

  it('il pulsante + propone il task direttamente nell\'Area della cartella', async () => {
    const { alfa, gaia } = dati();
    await montaApp(`/cartelle/${gaia.id}`);
    fireEvent.click(screen.getByRole('button', { name: 'Nuovo task' }));
    await attendi();
    const finestra = screen.getByRole('dialog', { name: 'Nuovo task' });
    expect((within(finestra).getByLabelText('Dove') as HTMLSelectElement).value).toBe(`area:${alfa.id}`);
  });

  it('«+ Nuovo progetto» nasce nella cartella, poi si apre il progetto', async () => {
    const { api, alfa, gaia } = dati();
    await montaApp(`/cartelle/${gaia.id}`);
    fireEvent.click(within(pagina()).getByRole('button', { name: 'Nuovo progetto in Progetto Gaia' }));
    const finestra = screen.getByRole('dialog', { name: 'Nuovo progetto' });
    expect((within(finestra).getByLabelText('Area') as HTMLSelectElement).value).toBe(alfa.id);
    expect((within(finestra).getByLabelText('Cartella') as HTMLSelectElement).value).toBe(gaia.id);
    fireEvent.change(within(finestra).getByLabelText('Nome'), { target: { value: 'Ottimizzatori' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Crea il progetto' }));
    await attendi();
    expect(ultima(api)).toEqual({ metodo: 'POST', percorso: '/progetti', corpo: { contesto: 'lavoro', areaId: alfa.id, nome: 'Ottimizzatori', cartellaId: gaia.id } });
    expect(api.progetti.at(-1)!.cartellaId).toBe(gaia.id);
    expect(window.location.pathname).toBe(`/progetti/${api.progetti.at(-1)!.id}`);
    expect(link(briciole())).toEqual([['Alfa', `/area/${alfa.id}`], ['Progetto Gaia', `/cartelle/${gaia.id}`]]);
  });

  it('«Elimina…» dice che i progetti e le riunioni restano nell\'Area, poi apre l\'Area', async () => {
    const { api, alfa, gaia } = dati();
    await montaApp(`/cartelle/${gaia.id}`);
    fireEvent.click(within(pagina()).getByRole('button', { name: 'Elimina la cartella Progetto Gaia' }));
    const finestra = screen.getByRole('dialog', { name: 'Elimina la cartella' });
    expect(finestra.querySelector('.modale-sub')!.textContent).toBe('Progetto Gaia');
    expect(within(finestra).getByText('I 3 progetti che contiene tornano direttamente in Alfa, con tutto quello che hanno dentro. La riunione legata alla cartella resta in Alfa. Si perde solo la cartella.')).toBeTruthy();
    fireEvent.click(within(finestra).getByRole('button', { name: 'Elimina la cartella' }));
    await attendi();
    expect(ultima(api)).toMatchObject({ metodo: 'DELETE', percorso: `/cartelle/${gaia.id}` });
    expect(window.location.pathname).toBe(`/area/${alfa.id}`);
    // La riunione della cartella resta nell'Area.
    expect(within(sezione('Riunioni')).getByRole('link', { name: 'SAL con Alfa' })).toBeTruthy();
  });

  it('una cartella che non c\'è lo dice', async () => {
    dati();
    await montaApp('/cartelle/00000000-0000-4000-8000-999999999999');
    expect(within(pagina()).getByText('Cartella non trovata.')).toBeTruthy();
  });
});

describe('navigazione verso la cartella', () => {
  it('nella barra laterale il nome della cartella apre la sua pagina, e la freccia apre e chiude i progetti', async () => {
    const { gaia, manutenzione } = dati();
    await montaApp();
    const nav = barra();
    const freccia = within(nav).getByRole('button', { name: 'Progetti di Progetto Gaia' });
    // Parte aperta: la Fase 3 ha un'attività in corso.
    expect(freccia.getAttribute('aria-expanded')).toBe('true');
    expect(within(nav).getByRole('link', { name: /^Fase 3/ })).toBeTruthy();
    fireEvent.click(freccia);
    expect(within(nav).queryByRole('link', { name: /^Fase 3/ })).toBeNull();
    // La riga tiene il suo livello e il posto della freccia; la cartella vuota non ha la freccia.
    const riga = freccia.closest('.gruppo-titolo') as HTMLElement;
    expect(riga.className).toContain('gruppo-cartella');
    expect(riga.className).toContain('liv-1');
    expect(within(nav).queryByRole('button', { name: 'Progetti di Manutenzione' })).toBeNull();
    expect(within(nav).getByRole('link', { name: /^Manutenzione/ }).closest('.gruppo-titolo')!.querySelector('.posto-freccia')).toBeTruthy();

    const nome = within(nav).getByRole('link', { name: /^Progetto Gaia/ });
    expect(nome.getAttribute('href')).toBe(`/cartelle/${gaia.id}`);
    fireEvent.click(nome);
    await attendi();
    expect(window.location.pathname).toBe(`/cartelle/${gaia.id}`);
    expect(titolo()).toBe('Progetto Gaia');
    expect(within(barra()).getByRole('link', { name: /^Progetto Gaia/ }).getAttribute('aria-current')).toBe('page');
    expect(within(barra()).getByRole('link', { name: /^Manutenzione/ }).getAttribute('href')).toBe(`/cartelle/${manutenzione.id}`);
  });

  it('nella pagina dell\'Area il nome della cartella apre la sua pagina; la riunione della cartella ha l\'etichetta col nome della cartella', async () => {
    const { alfa, gaia } = dati();
    await montaApp(`/area/${alfa.id}`);
    const riquadro = within(pagina()).getByRole('group', { name: 'Cartella Progetto Gaia' });
    const nome = within(riquadro).getByRole('link', { name: 'Progetto Gaia' });
    expect(nome.getAttribute('href')).toBe(`/cartelle/${gaia.id}`);
    // Nella pagina dell'Area la riunione della cartella dice la cartella, quella di un progetto il progetto.
    const riunioni = sezione('Riunioni');
    const riga = within(riunioni).getByRole('link', { name: 'SAL con Alfa' }).closest('.riga-riunione')!;
    expect(riga.querySelector('.etichetta-percorso')!.textContent).toBe('Progetto Gaia');
    expect(riga.querySelector('.etichetta-percorso a')!.getAttribute('href')).toBe(`/cartelle/${gaia.id}`);
    fireEvent.click(nome);
    await attendi();
    expect(window.location.pathname).toBe(`/cartelle/${gaia.id}`);
    expect(tipo()).toBe('Cartella');
  });
});

describe('riunione in una cartella', () => {
  it('il percorso in testa è Lavoro › Alfa › Progetto Gaia, e la cartella porta alla sua pagina', async () => {
    const { sal, gaia } = dati();
    await montaApp(`/riunioni/${sal.id}`);
    const percorso = briciole(document.querySelector('.testa-riunione') as HTMLElement);
    expect(percorso.textContent).toBe('Lavoro›Alfa›Progetto Gaia');
    expect(within(percorso).getByRole('link', { name: 'Progetto Gaia' }).getAttribute('href')).toBe(`/cartelle/${gaia.id}`);
  });

  it('«Modifica…» ha un solo menu ad albero: Aree, cartelle con i loro progetti, progetti fuori; scelta una cartella manda Area e cartella', async () => {
    const { api, alfa, gaia, manutenzione, fase3, regole } = dati();
    await montaApp(`/riunioni/${regole.id}`);
    fireEvent.click(screen.getByRole('button', { name: 'Modifica…' }));
    const finestra = screen.getByRole('dialog', { name: 'Modifica la riunione' });
    const dove = within(finestra).getByLabelText('Dove') as HTMLSelectElement;
    expect(dove.tagName).toBe('SELECT');
    expect(dove.value).toBe(`progetto:${fase3.id}`);
    expect([...dove.querySelectorAll('optgroup')].map((g) => g.label)).toEqual(['Alfa', 'AVT', 'Senza area']);
    const alfaGruppo = dove.querySelector('optgroup[label="Alfa"]')!;
    expect([...alfaGruppo.querySelectorAll('option')].map((o) => o.textContent!.trim())).toEqual([
      'Direttamente in Alfa', '▸ Progetto Gaia', 'Fase 3', 'Dispatching automatico', '▸ Manutenzione', 'Listino 2027',
    ]);
    // Le cartelle si scelgono; i progetti delle cartelle sono rientrati di un passo.
    const cartella = alfaGruppo.querySelector(`option[value="cartella:${gaia.id}"]`) as HTMLOptionElement;
    expect(cartella.disabled).toBe(false);
    expect(cartella.textContent).toBe('▸ Progetto Gaia');
    expect(alfaGruppo.querySelector(`option[value="progetto:${fase3.id}"]`)!.textContent).toMatch(/^\s+Fase 3$/);
    expect([...dove.querySelectorAll('optgroup[label="Senza area"] option')].map((o) => o.textContent!.trim())).toEqual(['Da nessuna parte']);
    // I campi di prima non ci sono più.
    expect(within(finestra).queryByLabelText('Area')).toBeNull();
    expect(within(finestra).queryByLabelText('Progetto')).toBeNull();

    fireEvent.change(dove, { target: { value: `cartella:${manutenzione.id}` } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Salva' }));
    await attendi();
    expect(ultima(api)).toMatchObject({ metodo: 'PATCH', percorso: `/riunioni/${regole.id}`, corpo: { areaId: alfa.id, cartellaId: manutenzione.id, progettoId: null } });
    expect(regole).toMatchObject({ areaId: alfa.id, cartellaId: manutenzione.id, progettoId: null });
    const percorso = briciole(document.querySelector('.testa-riunione') as HTMLElement);
    expect(percorso.textContent).toBe('Lavoro›Alfa›Manutenzione');
  });
});
