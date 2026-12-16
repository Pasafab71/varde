// Montaggio della Fase 6, con l'API finta: le impostazioni e le notifiche. I corsi sono stati tolti
// nella 0.9.0: si controlla che non ne resti traccia. L'orologio è fermo a martedì 17 novembre, 10:30.

import { describe, it, expect } from 'vitest';
import { screen, fireEvent, within } from '@testing-library/react';
import { attendi, montaApp, nuovaApi, OGGI } from '../../test/monta';

describe('corsi tolti (0.9.0)', () => {
  it('«+ Nuova attività» non offre più l\'attività dei corsi, e le impostazioni non hanno la sezione Corsi', async () => {
    nuovaApi();
    await montaApp();
    fireEvent.click(screen.getByRole('button', { name: '+ Nuova attività' }));
    const finestra = screen.getByRole('dialog', { name: 'Nuova attività' });
    expect(within(finestra).queryByLabelText('Tipo')).toBeNull();
    expect(finestra.textContent).not.toMatch(/corsi/i);
  });

  it('le impostazioni non parlano di corsi', async () => {
    nuovaApi();
    await montaApp('/impostazioni');
    expect(screen.queryByRole('region', { name: 'Corsi' })).toBeNull();
    expect(document.body.textContent).not.toMatch(/corsi|lezion/i);
  });
});

describe('impostazioni', () => {
  it('un valore si salva uscendo dal campo; l\'errore del server compare accanto', async () => {
    const api = nuovaApi();
    api.persona('Marco Bianchi');
    await montaApp('/impostazioni');
    const campo = screen.getByLabelText('Sollecito di una delega o di un\'attesa, dopo quanti giorni lavorativi') as HTMLInputElement;
    expect(campo.value).toBe('3');
    fireEvent.change(campo, { target: { value: '5' } });
    fireEvent.blur(campo);
    await attendi();
    expect(api.scritture().at(-1)).toEqual({ metodo: 'PATCH', percorso: '/impostazioni', corpo: { giorniSollecito: 5 } });
    fireEvent.change(campo, { target: { value: '0' } });
    fireEvent.blur(campo);
    await attendi();
    expect(screen.getByText('Giorni al sollecito: un numero da 1 a 30.')).toBeTruthy();
    expect((screen.getByLabelText('Nome') as HTMLInputElement).value).toBe('Marco Bianchi');
  });

  it('le ferie: un periodo si aggiunge giorno per giorno, e un giorno si toglie', async () => {
    const api = nuovaApi();
    await montaApp('/impostazioni');
    fireEvent.change(screen.getByLabelText('Dal'), { target: { value: '2026-12-23' } });
    fireEvent.change(screen.getByLabelText('Al (facoltativo)'), { target: { value: '2026-12-24' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aggiungi le ferie' }));
    await attendi();
    expect(api.scritture().at(-1)?.corpo).toEqual({ ferie: ['2026-12-23', '2026-12-24'] });
    fireEvent.click(screen.getByRole('button', { name: 'Togli mer 23 dic' }));
    await attendi();
    expect(api.scritture().at(-1)?.corpo).toEqual({ ferie: ['2026-12-24'] });
    expect(OGGI).toBe('2026-11-17');
  });

  it('le notifiche: in jsdom non ci sono, e la vista lo dice', async () => {
    nuovaApi();
    await montaApp('/impostazioni');
    expect(screen.getByRole('region', { name: 'Notifiche su questo dispositivo' }).textContent).toContain('Questo browser non riceve notifiche');
  });
});
