// Montaggio del guscio: quello che typecheck e build non vedono. Che la barra laterale e la barra in
// basso abbiano le voci della bozza nell'ordine giusto, che il contesto si ricordi sul dispositivo,
// che la navigazione cambi vista, che la versione si veda e apra lo storico, e che un problema di
// accesso compaia nella banda in cima.

import { describe, it, expect } from 'vitest';
import { screen, fireEvent, within, act } from '@testing-library/react';
import { version as versioneApp } from '../package.json';
import { CHIAVE_CONTESTO } from './ui/contesto';
import { attendi, montaApp, nuovaApi, OGGI } from './test/monta';

const barraLaterale = () => screen.getByRole('navigation', { name: 'Navigazione' });
const barraInBasso = () => screen.getByRole('navigation', { name: 'Sezioni' });
const interruttori = () => screen.getAllByRole('group', { name: 'Contesto' });
const vociNav = () => [...barraLaterale().querySelectorAll('.nav a')].map((a) => a.firstChild?.textContent);
const titoloVista = () => screen.getByRole('heading', { level: 1 }).textContent;

describe('guscio', () => {
  it('la barra laterale ha marchio, interruttore e le voci della bozza, nell\'ordine', async () => {
    nuovaApi();
    await montaApp();
    expect(within(barraLaterale()).getByText('Varde')).toBeTruthy();
    // Riunioni, senza numero, fra In attesa e Un giorno (0.10.0).
    expect(vociNav()).toEqual(['Inbox', 'Oggi', 'Domani', 'Settimana', 'Tutti i task', 'In attesa', 'Riunioni', 'Un giorno', 'Revisione settimanale', 'Impostazioni']);
  });

  it('la barra in basso dell\'iPhone segue l\'ordine dell\'analisi funzionale', async () => {
    nuovaApi();
    await montaApp();
    expect(within(barraInBasso()).getAllByRole('link').map((a) => a.textContent)).toEqual(['Oggi', 'In corso', 'Inbox', 'In attesa', 'Altro']);
  });

  it('si apre su Oggi, con la data di Roma e il contesto', async () => {
    nuovaApi();
    await montaApp();
    expect(titoloVista()).toBe('Oggi');
    expect(screen.getByText(/Martedì 17 novembre/).textContent).toBe('Martedì 17 novembre · Lavoro');
    expect(within(barraLaterale()).getByRole('link', { name: /^Oggi/ }).getAttribute('aria-current')).toBe('page');
  });

  it('il clic su una voce cambia vista e indirizzo, e il tasto indietro torna', async () => {
    nuovaApi();
    await montaApp();
    fireEvent.click(within(barraLaterale()).getByRole('link', { name: /^Tutti i task/ }));
    await attendi();
    expect(titoloVista()).toBe('Tutti i task');
    expect(window.location.pathname).toBe('/tutte');
    // In jsdom il tasto indietro è asincrono: si aspetta l'evento, non un giro del ciclo.
    await act(async () => {
      await new Promise<void>((fatto) => {
        window.addEventListener('popstate', () => fatto(), { once: true });
        window.history.back();
      });
    });
    await attendi();
    expect(titoloVista()).toBe('Oggi');
  });

  it('un indirizzo aperto direttamente mostra la sua vista', async () => {
    nuovaApi();
    await montaApp('/in-attesa');
    expect(titoloVista()).toBe('In attesa');
  });

  it('il numero di versione è in fondo alla barra laterale e apre lo storico', async () => {
    nuovaApi();
    await montaApp();
    fireEvent.click(within(barraLaterale()).getByRole('button', { name: `Varde versione ${versioneApp}` }));
    expect(screen.getByRole('dialog', { name: 'Novità' })).toBeTruthy();
  });

  it('Altro, sull\'iPhone, porta alle altre viste, alle attività e mostra la versione', async () => {
    const api = nuovaApi();
    api.scheda({ titolo: 'Offerta Nimbo' });
    await montaApp();
    fireEvent.click(within(barraInBasso()).getByRole('link', { name: 'Altro' }));
    await attendi();
    const altre = screen.getByRole('navigation', { name: 'Altre viste' });
    expect(within(altre).getAllByRole('link').map((a) => a.textContent)).toEqual(['Tutti i task', 'Riunioni', 'Un giorno', 'Revisione settimanale', 'Impostazioni']);
    // La vista Aree si apre dal titolo dell'elenco, come sul Mac.
    const attivita = screen.getByRole('region', { name: 'Attività' });
    expect(within(attivita).getByRole('link', { name: 'Aree · 0' }).getAttribute('href')).toBe('/aree');
    fireEvent.click(within(attivita).getByRole('button', { name: /Senza area/ }));
    expect(within(attivita).getByRole('link', { name: /Offerta Nimbo/ })).toBeTruthy();
    expect(within(screen.getByRole('main')).getByRole('button', { name: `Varde versione ${versioneApp}` })).toBeTruthy();
  });
});

describe('contesto per dispositivo', () => {
  it('un dispositivo nuovo parte da Lavoro', async () => {
    nuovaApi();
    await montaApp();
    for (const gruppo of interruttori()) {
      expect(within(gruppo).getByRole('button', { name: 'Lavoro' }).getAttribute('aria-pressed')).toBe('true');
    }
  });

  it('la scelta vale per tutta l\'app, si salva sul dispositivo e c\'è ancora alla riapertura', async () => {
    const api = nuovaApi();
    const { unmount } = await montaApp();
    fireEvent.click(within(interruttori()[0]).getByRole('button', { name: 'Personale' }));
    await attendi();
    for (const gruppo of interruttori()) {
      expect(within(gruppo).getByRole('button', { name: 'Personale' }).getAttribute('aria-pressed')).toBe('true');
    }
    expect(screen.getByText(/Martedì 17 novembre/).textContent).toBe('Martedì 17 novembre · Personale');
    expect(window.localStorage.getItem(CHIAVE_CONTESTO)).toBe('personale');
    expect(api.chiamate.some((c) => c.percorso === '/viste/oggi?contesto=personale')).toBe(true);

    unmount();
    await montaApp();
    expect(within(interruttori()[0]).getByRole('button', { name: 'Personale' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('sull\'altro contesto un numeretto dice quante cose ci sono da fare oggi lì', async () => {
    const api = nuovaApi();
    api.att({ titolo: 'Inviare il verbale', pianificataIl: OGGI });
    api.att({ contesto: 'personale', titolo: 'Bolletta della luce', pianificataIl: OGGI });
    api.att({ contesto: 'personale', titolo: 'Prenotare il dentista', pianificataIl: OGGI });
    api.att({ contesto: 'personale', titolo: 'Rinnovare la patente', pianificataIl: '2026-12-01' });
    await montaApp();
    const numeretto = (nome: string) => within(interruttori()[0]).getByRole('button', { name: nome }).querySelector('.numeretto')?.textContent ?? null;
    expect(numeretto('Personale')).toBe('2');
    expect(within(interruttori()[0]).getByRole('button', { name: 'Personale' }).getAttribute('title')).toBe('2 da fare oggi in Personale');
    // Sul contesto in cui si è, niente: il numero è già accanto a «Oggi».
    expect(numeretto('Lavoro')).toBeNull();

    fireEvent.click(within(interruttori()[0]).getByRole('button', { name: 'Personale' }));
    await attendi();
    expect(numeretto('Lavoro')).toBe('1');
    expect(numeretto('Personale')).toBeNull();

    // Fatta l'ultima cosa di oggi nel Lavoro, il numeretto sparisce.
    fireEvent.click(within(interruttori()[0]).getByRole('button', { name: 'Lavoro' }));
    await attendi();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Segna fatto: Inviare il verbale' }));
    await attendi();
    expect(numeretto('Personale')).toBe('2');
    fireEvent.click(within(interruttori()[0]).getByRole('button', { name: 'Personale' }));
    await attendi();
    expect(numeretto('Lavoro')).toBeNull();
    expect(api.attivita.find((a) => a.titolo === 'Inviare il verbale')?.stato).toBe('fatta');
  });

  it('un valore estraneo nella memoria del browser non diventa un contesto', async () => {
    nuovaApi();
    window.localStorage.setItem(CHIAVE_CONTESTO, 'ufficio');
    await montaApp();
    expect(within(interruttori()[0]).getByRole('button', { name: 'Lavoro' }).getAttribute('aria-pressed')).toBe('true');
  });
});

describe('accesso', () => {
  it('se l\'API risponde, nessuna banda', async () => {
    const api = nuovaApi();
    await montaApp();
    expect(api.chiamate.some((c) => c.percorso === '/utente')).toBe(true);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('il rinvio di Access al login vuol dire sessione scaduta: si offre di accedere di nuovo', async () => {
    const api = nuovaApi();
    api.guasti.set('/utente', 'rinvio');
    await montaApp();
    const banda = screen.getByRole('alert');
    expect(banda.textContent).toContain('La sessione di Cloudflare Access è scaduta.');
    expect(within(banda).getByRole('button', { name: 'Accedi di nuovo' })).toBeTruthy();
  });

  it('un 401 dell\'API vuol dire la stessa cosa', async () => {
    const api = nuovaApi();
    api.guasti.set('/utente', { status: 401, errore: 'Accesso richiesto.' });
    await montaApp();
    expect(screen.getByRole('alert').textContent).toContain('La sessione di Cloudflare Access è scaduta.');
  });

  it('un account non autorizzato legge il motivo, senza comandi', async () => {
    const api = nuovaApi();
    api.guasti.set('/utente', { status: 403, errore: 'Questo account non è autorizzato a usare Varde.' });
    await montaApp();
    const banda = screen.getByRole('alert');
    expect(banda.textContent).toBe('Questo account non è autorizzato a usare Varde.');
    expect(within(banda).queryByRole('button')).toBeNull();
  });

  it('senza rete si può riprovare, e quando la rete torna la banda sparisce', async () => {
    const api = nuovaApi();
    api.guasti.set('/utente', 'rete');
    await montaApp();
    const banda = screen.getByRole('alert');
    expect(banda.textContent).toContain('Il server non risponde.');
    api.guasti.delete('/utente');
    fireEvent.click(within(banda).getByRole('button', { name: 'Riprova' }));
    await attendi();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
