// Montaggio della Fase 3, con l'API finta: la striscia In corso, il punto di ripresa, Un giorno e la
// revisione settimanale. L'orologio è fermo a martedì 17 novembre 2026, 10:30 a Roma.

import { describe, it, expect } from 'vitest';
import { screen, fireEvent, within } from '@testing-library/react';
import { attendi, montaApp, nuovaApi, OGGI } from '../../test/monta';

function dati() {
  const api = nuovaApi();
  const clienti = api.area('Clienti');
  const offerta = api.scheda({ titolo: 'Offerta Nimbo', areaId: clienti.id, stato: 'in_corso', toccataAt: '2026-11-17T07:00:00Z',
    ripresaTesto: 'Bozza completa fino al capitolo 4.', ripresaAutore: 'claude', ripresaAt: '2026-11-17T07:30:00Z' });
  const cr = api.scheda({ titolo: 'Analisi funzionale CR', colore: '#c2410c', stato: 'in_corso', toccataAt: '2026-11-11T09:00:00Z' });
  const altra = api.scheda({ titolo: 'Release 3.2', colore: '#15803d', areaId: clienti.id });
  const sito = api.scheda({ titolo: 'Sito nuovo', stato: 'un_giorno', riguardaIl: '2027-01-01' });
  const visionare = api.att({ titolo: 'Far visionare la bozza a Giulia Verdi', schedaId: offerta.id, pianificataIl: OGGI, ordine: 0 });
  api.att({ titolo: 'Preparare la versione in inglese', schedaId: offerta.id, stato: 'un_giorno', riguardaIl: '2027-01-01', ordine: 1 });
  api.att({ titolo: 'Scrivere i casi d\'uso', schedaId: cr.id });
  const verbale = api.att({ titolo: 'Inviare il verbale', pianificataIl: OGGI, rinvii: 6 });
  const tedesco = api.att({ titolo: 'Corso di tedesco', stato: 'un_giorno' });
  return { api, offerta, cr, altra, sito, visionare, verbale, tedesco };
}

describe('striscia In corso', () => {
  it('in Oggi: una card per attività in corso, con prossima azione, ripresa, autore e ferma', async () => {
    dati();
    await montaApp();
    const striscia = screen.getByRole('region', { name: 'In corso' });
    expect(within(striscia).getByText('In corso · 2')).toBeTruthy();
    const offerta = within(striscia).getByRole('article', { name: 'Offerta Nimbo' });
    expect(within(offerta).getByText('Far visionare la bozza a Giulia Verdi')).toBeTruthy();
    expect(within(offerta).getByText('Bozza completa fino al capitolo 4.')).toBeTruthy();
    expect(within(offerta).getByText('Claude · 2 ore fa')).toBeTruthy();
    const cr = within(striscia).getByRole('article', { name: 'Analisi funzionale CR' });
    expect(within(cr).getByText('ferma da 4 giorni')).toBeTruthy();
  });

  it('Aggiorna scrive il punto di ripresa', async () => {
    const { api, cr } = dati();
    await montaApp();
    const card = screen.getByRole('article', { name: 'Analisi funzionale CR' });
    fireEvent.click(within(card).getByRole('button', { name: 'Aggiorna' }));
    const finestra = screen.getByRole('dialog', { name: 'Dove eri rimasto' });
    fireEvent.change(within(finestra).getByRole('textbox'), { target: { value: 'Mancano le regole di validazione.' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Salva' }));
    await attendi();
    expect(api.scritture().at(-1)).toEqual({ metodo: 'POST', percorso: `/schede/${cr.id}/ripresa`, corpo: { testo: 'Mancano le regole di validazione.' } });
    const aggiornata = screen.getByRole('article', { name: 'Analisi funzionale CR' });
    expect(within(aggiornata).getByText('tu · adesso')).toBeTruthy();
    expect(within(aggiornata).queryByText(/ferma da/)).toBeNull();
  });

  it('Riduci mostra i chip; nelle altre viste la striscia è compatta', async () => {
    dati();
    await montaApp();
    fireEvent.click(screen.getByRole('button', { name: 'Riduci' }));
    expect(screen.getByRole('navigation', { name: 'Attività in corso' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Espandi' }));
    await montaApp('/tutte');
    const chip = screen.getAllByRole('navigation', { name: 'Attività in corso' })[0];
    expect(within(chip).getByRole('link', { name: /Offerta Nimbo/ })).toBeTruthy();
  });

  it('la barra laterale: le attività in corso in cima alla loro Area, in evidenza, e l\'Area aperta', async () => {
    dati();
    await montaApp();
    const barra = screen.getByRole('navigation', { name: 'Navigazione' });
    expect(within(barra).getByRole('button', { name: 'Contenuto di Clienti' }).getAttribute('aria-expanded')).toBe('true');
    expect(within(barra).getByRole('button', { name: /Senza area/ }).getAttribute('aria-expanded')).toBe('true');
    const voci = [...barra.querySelectorAll('.voce-scheda')].map((a) => [a.querySelector('.t')!.textContent, a.classList.contains('in-corso')]);
    expect(voci).toEqual([
      ['Offerta Nimbo (in corso)', true], ['Release 3.2', false],
      ['Analisi funzionale CR (in corso)', true],
    ]);
    expect((barra.querySelector('a[href="/un-giorno"]') as HTMLElement).textContent).toBe('Un giorno3');
  });
});

describe('attività', () => {
  it('Dove eri rimasto, Togli da In corso, e la sezione Un giorno', async () => {
    const { api, offerta } = dati();
    await montaApp(`/scheda/${offerta.id}`);
    const ripresa = screen.getByRole('region', { name: 'Dove eri rimasto' });
    expect(within(ripresa).getByText('Bozza completa fino al capitolo 4.')).toBeTruthy();
    expect(within(ripresa).getByText('Claude · 2 ore fa')).toBeTruthy();
    const unGiorno = screen.getByRole('region', { name: 'Un giorno' });
    expect(within(unGiorno).getByText('riguarda a gennaio')).toBeTruthy();
    // I task in un giorno non stanno fra i Task.
    expect(within(screen.getByRole('region', { name: 'Task' })).queryByText('Preparare la versione in inglese')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Togli da In corso' }));
    await attendi();
    expect(api.scritture().at(-1)).toEqual({ metodo: 'POST', percorso: `/schede/${offerta.id}/stato`, corpo: { stato: 'attiva', riguardaIl: null } });
    expect(screen.getByRole('button', { name: 'Metti in corso' })).toBeTruthy();
  });

  it('Un giorno… sposta l\'attività in Un giorno, con la data facoltativa', async () => {
    const { api, altra } = dati();
    await montaApp(`/scheda/${altra.id}`);
    fireEvent.click(screen.getByRole('button', { name: 'Un giorno…' }));
    const finestra = screen.getByRole('dialog', { name: 'Un giorno' });
    fireEvent.change(within(finestra).getByLabelText('Riguardala il (facoltativo)'), { target: { value: '2027-03-01' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Sposta in Un giorno' }));
    await attendi();
    expect(api.scritture().at(-1)).toEqual({ metodo: 'POST', percorso: `/schede/${altra.id}/stato`, corpo: { stato: 'un_giorno', riguardaIl: '2027-03-01' } });
    expect(screen.getByRole('button', { name: 'Riattiva' })).toBeTruthy();
  });
});

describe('Un giorno e revisione', () => {
  it('Scegli giorno… ha «Un giorno»', async () => {
    const { api, verbale } = dati();
    await montaApp();
    const riga = within(screen.getByRole('region', { name: 'Da fare oggi' })).getByRole('button', { name: 'Inviare il verbale' }).closest('.riga') as HTMLElement;
    fireEvent.click(within(riga).getByRole('button', { name: 'Scegli giorno…' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Scegli giorno' })).getByRole('button', { name: 'Un giorno' }));
    await attendi();
    expect(api.scritture().at(-1)).toEqual({ metodo: 'POST', percorso: `/attivita/${verbale.id}/un-giorno`, corpo: { riguardaIl: null } });
  });

  it('la vista Un giorno: attività e task, con Attiva ed Elimina', async () => {
    const { api, sito, tedesco } = dati();
    await montaApp('/un-giorno');
    const tabella = screen.getByRole('table');
    expect(within(tabella).getByRole('link', { name: /Sito nuovo/ })).toBeTruthy();
    expect(within(tabella).getByRole('button', { name: 'Corso di tedesco' })).toBeTruthy();
    const riga = within(tabella).getByRole('button', { name: 'Corso di tedesco' }).closest('tr') as HTMLElement;
    fireEvent.click(within(riga).getByRole('button', { name: 'Attiva' }));
    await attendi();
    expect(api.scritture().at(-1)?.percorso).toBe(`/attivita/${tedesco.id}/riapri`);
    const rigaSito = within(screen.getByRole('table')).getByRole('link', { name: /Sito nuovo/ }).closest('tr') as HTMLElement;
    fireEvent.click(within(rigaSito).getByRole('button', { name: 'Elimina' }));
    await attendi();
    expect(api.scritture().at(-1)?.percorso).toBe(`/schede/${sito.id}/scarta`);
  });

  it('la revisione: attività ferme, rinviati 5 volte, Un giorno; Lascia toglie una voce', async () => {
    const { api, verbale } = dati();
    await montaApp('/revisione');
    expect(within(screen.getByRole('region', { name: 'Attività in corso ferme' })).getByRole('article', { name: 'Analisi funzionale CR' })).toBeTruthy();
    const rinviate = screen.getByRole('region', { name: 'Rinviati 5 volte o più' });
    expect(within(rinviate).getByText('rinviato 6 volte')).toBeTruthy();
    fireEvent.click(within(rinviate).getByRole('button', { name: 'Fallo oggi' }));
    await attendi();
    expect(api.scritture().at(-1)).toEqual({ metodo: 'PATCH', percorso: `/attivita/${verbale.id}`, corpo: { pianificataIl: OGGI } });
    const ug = screen.getByRole('region', { name: 'Un giorno' });
    const riga = within(ug).getByRole('button', { name: 'Corso di tedesco' }).closest('tr') as HTMLElement;
    fireEvent.click(within(riga).getByRole('button', { name: 'Lascia' }));
    expect(within(screen.getByRole('region', { name: 'Un giorno' })).queryByRole('button', { name: 'Corso di tedesco' })).toBeNull();
  });
});
