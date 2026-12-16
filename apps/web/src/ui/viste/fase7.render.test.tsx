// Montaggio della Fase 7, con l'API finta: lo scorrimento delle righe dell'iPhone, la coda delle
// modifiche fatte senza rete, le viste che senza rete mostrano i dati dell'ultima volta.

import { describe, it, expect, beforeEach } from 'vitest';
import { act, screen, fireEvent, within } from '@testing-library/react';
import { attendi, montaApp, nuovaApi, OGGI } from '../../test/monta';
import { leggiCoda } from '../../coda';

beforeEach(() => window.localStorage.clear());

function dati() {
  const api = nuovaApi();
  const note = api.att({ titolo: 'Rivedere le note di versione', pianificataIl: OGGI });
  const agenda = api.att({ titolo: 'Preparare l\'agenda', pianificataIl: OGGI });
  return { api, note, agenda };
}
const riga = (titolo: string) => screen.getByRole('button', { name: titolo }).closest('.riga') as HTMLElement;

describe('scorrimento verso sinistra', () => {
  it('scorrendo una riga compaiono Domani e Scegli giorno; Domani la rinvia', async () => {
    const { api, note } = dati();
    await montaApp();
    const r = riga('Rivedere le note di versione');
    fireEvent.touchStart(r, { touches: [{ clientX: 300, clientY: 100 }] });
    fireEvent.touchMove(r, { touches: [{ clientX: 150, clientY: 104 }] });
    fireEvent.touchEnd(r);
    const azioni = r.closest('.riga-cornice')!.querySelector('.azioni-scorrimento') as HTMLElement;
    expect(azioni.getAttribute('aria-hidden')).toBe('false');
    expect(r.style.transform).toBe('translateX(-200px)');
    fireEvent.click(within(azioni).getByRole('button', { name: 'Domani' }));
    await attendi();
    expect(api.scritture().at(-1)).toEqual({ metodo: 'POST', percorso: `/attivita/${note.id}/rinvia`, corpo: { data: '2026-11-18' } });
  });

  it('un movimento verticale è lo scorrimento della vista e non apre la riga', async () => {
    dati();
    await montaApp();
    const r = riga('Rivedere le note di versione');
    fireEvent.touchStart(r, { touches: [{ clientX: 300, clientY: 100 }] });
    fireEvent.touchMove(r, { touches: [{ clientX: 290, clientY: 180 }] });
    fireEvent.touchEnd(r);
    expect(r.closest('.riga-cornice')!.querySelector('.azioni-scorrimento')).toBeNull();
    expect(r.style.transform).toBe('');
  });

  it('uno scorrimento corto torna indietro', async () => {
    dati();
    await montaApp();
    const r = riga('Rivedere le note di versione');
    fireEvent.touchStart(r, { touches: [{ clientX: 300, clientY: 100 }] });
    fireEvent.touchMove(r, { touches: [{ clientX: 250, clientY: 100 }] });
    fireEvent.touchEnd(r);
    expect(r.style.transform).toBe('');
  });
});

describe('senza rete', () => {
  it('una modifica senza rete va in coda e parte al ritorno della rete', async () => {
    const { api, note } = dati();
    await montaApp();
    api.guasti.set(`/attivita/${note.id}/fatta`, 'rete');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Segna fatto: Rivedere le note di versione' }));
    await attendi();
    expect(screen.getByText('Sei senza rete: la modifica è in coda e parte appena torna la connessione.')).toBeTruthy();
    expect(leggiCoda()).toMatchObject([{ percorso: `/attivita/${note.id}/fatta`, metodo: 'POST' }]);

    api.guasti.delete(`/attivita/${note.id}/fatta`);
    await act(async () => { window.dispatchEvent(new Event('online')); });
    await attendi();
    expect(leggiCoda()).toEqual([]);
    expect(api.attivita.find((a) => a.id === note.id)?.stato).toBe('fatta');
    expect(within(screen.getByRole('region', { name: 'Fatti oggi' })).getByText('Rivedere le note di versione')).toBeTruthy();
  });

  it('la banda dice quante modifiche aspettano la rete', async () => {
    const { api, note, agenda } = dati();
    await montaApp();
    api.guasti.set(`/attivita/${note.id}/fatta`, 'rete');
    api.guasti.set(`/attivita/${agenda.id}/fatta`, 'rete');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Segna fatto: Rivedere le note di versione' }));
    await attendi();
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi l\'avviso' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Segna fatto: Preparare l\'agenda' }));
    await attendi();
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi l\'avviso' }));
    expect(screen.getByRole('status').textContent).toBe('2 modifiche fatte senza rete sono in coda: partono appena torna la connessione.');
  });

  it('senza rete Oggi mostra i dati dell\'ultima volta', async () => {
    const { api } = dati();
    await montaApp();
    expect(screen.getByRole('button', { name: 'Rivedere le note di versione' })).toBeTruthy();
    api.guasti.set('/viste/oggi', 'rete');
    api.guasti.set('/utente', 'rete');
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
    await attendi();
    expect(screen.getByRole('button', { name: 'Rivedere le note di versione' })).toBeTruthy();
    expect(screen.getByText('Il server non risponde. Controlla la connessione.')).toBeTruthy();
  });
});
