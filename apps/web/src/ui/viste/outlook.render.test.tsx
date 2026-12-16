// Montaggio della sezione «Outlook» delle Impostazioni, con l'API finta: il codice personale del
// componente «Invia a Varde» si genera, si vede una volta sola, si copia, e se ne genera uno nuovo
// dopo una conferma che dice cosa si perde.

import { describe, it, expect, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { attendi, montaApp, nuovaApi } from '../../test/monta';

const sezione = () => within(screen.getByRole('region', { name: 'Outlook' }));

describe('impostazioni, sezione Outlook', () => {
  it('genera il codice, lo mostra una volta e lo copia', async () => {
    const api = nuovaApi();
    const scrivi = vi.fn(async () => {});
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: scrivi } });
    await montaApp('/impostazioni');
    expect(sezione().getByText('Nessun codice generato.')).toBeTruthy();
    expect(sezione().getByRole('link', { name: 'Scarica il manifest' }).getAttribute('href')).toBe('/outlook/manifest.xml');

    fireEvent.click(sezione().getByRole('button', { name: 'Genera codice' }));
    await attendi();
    expect(api.scritture().at(-1)).toMatchObject({ metodo: 'POST', percorso: '/impostazioni/outlook/codice' });
    const codice = sezione().getByLabelText('Codice personale, da copiare adesso') as HTMLInputElement;
    expect(codice.value).toBe('varde_codice-di-prova-1');
    expect(codice.readOnly).toBe(true);
    expect(sezione().getByText(/^Codice attivo, generato /)).toBeTruthy();

    fireEvent.click(sezione().getByRole('button', { name: 'Copia' }));
    await attendi();
    expect(scrivi).toHaveBeenCalledWith('varde_codice-di-prova-1');
    expect(sezione().getByRole('button', { name: 'Copiato' })).toBeTruthy();
  });

  it('un codice nuovo si genera solo dopo la conferma, che dice cosa smette di funzionare', async () => {
    const api = nuovaApi();
    await montaApp('/impostazioni');
    fireEvent.click(sezione().getByRole('button', { name: 'Genera codice' }));
    await attendi();
    const prima = api.scritture().length;

    fireEvent.click(sezione().getByRole('button', { name: 'Genera un codice nuovo…' }));
    const finestra = within(screen.getByRole('dialog', { name: 'Codice nuovo per Outlook' }));
    expect(finestra.getByText(/Il codice di adesso smette di funzionare/)).toBeTruthy();
    fireEvent.click(finestra.getByRole('button', { name: 'Annulla' }));
    expect(api.scritture().length).toBe(prima);

    fireEvent.click(sezione().getByRole('button', { name: 'Genera un codice nuovo…' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Codice nuovo per Outlook' })).getByRole('button', { name: 'Genera il codice nuovo' }));
    await attendi();
    expect((sezione().getByLabelText(/^Codice personale/) as HTMLInputElement).value).toBe('varde_codice-di-prova-2');
  });
});
