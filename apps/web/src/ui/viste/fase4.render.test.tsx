// Montaggio della Fase 4, con l'API finta: le Ricorrenti in Oggi e nella barra, la finestra della
// ricorrente, «Salva come modello» e «+ Nuova attività» da modello. Dal 1° dicembre 2026 (gerarchia)
// la vecchia «scheda» si chiama attività e la vecchia «attività» si chiama task.

import { describe, it, expect } from 'vitest';
import { screen, fireEvent, within } from '@testing-library/react';
import { attendi, montaApp, nuovaApi, OGGI } from '../../test/monta';

const sezione = (nome: string) => screen.getByRole('region', { name: nome });

function dati() {
  const api = nuovaApi();
  const team = api.area('Team');
  const piano = api.ricorrenza({ titolo: 'Aggiornare il piano settimanale', areaId: team.id, giorniSettimana: [1], prossimaIl: '2026-11-23' });
  api.att({ titolo: 'Aggiornare il piano settimanale', areaId: team.id, pianificataIl: '2026-11-16', origine: 'ricorrenza', ricorrenzaId: piano.id });
  const verifica = api.ricorrenza({ titolo: 'Verificare il lavoro di Gianni', areaId: team.id, regola: 'dal_completamento', giorniSettimana: null, intervalloGiorni: 4, prossimaIl: OGGI, ultimaFattaIl: '2026-11-13' });
  const occorrenza = api.att({ titolo: 'Verificare il lavoro di Gianni', areaId: team.id, pianificataIl: OGGI, origine: 'ricorrenza', ricorrenzaId: verifica.id });
  const offerta = api.scheda({ titolo: 'Offerta Nimbo' });
  api.att({ titolo: 'Preparare la bozza', schedaId: offerta.id, ordine: 0 });
  api.att({ titolo: 'Inviare a Nimbo', schedaId: offerta.id, ordine: 1 });
  return { api, piano, verifica, occorrenza, offerta };
}

describe('Ricorrenti', () => {
  it('in Oggi: regola, «da ieri» e l\'ultima fatta, come nella bozza', async () => {
    dati();
    await montaApp();
    const ricorrenti = sezione('Ricorrenti');
    expect(within(ricorrenti).getByText('ogni lunedì')).toBeTruthy();
    expect(within(ricorrenti).getByText('da ieri')).toBeTruthy();
    expect(within(ricorrenti).getByText('4 giorni dopo l\'ultima')).toBeTruthy();
    expect(within(ricorrenti).getByText('ultima: ven 13 nov')).toBeTruthy();
    expect(within(ricorrenti).getAllByText('Team').length).toBe(2);
  });

  it('fatta un\'occorrenza dal completamento, la ricorrenza conta la prossima da oggi', async () => {
    const { api, verifica, occorrenza } = dati();
    await montaApp();
    fireEvent.click(within(sezione('Ricorrenti')).getByRole('checkbox', { name: 'Segna fatto: Verificare il lavoro di Gianni' }));
    await attendi();
    expect(api.scritture().at(-1)?.percorso).toBe(`/attivita/${occorrenza.id}/fatta`);
    expect(verifica).toMatchObject({ ultimaFattaIl: OGGI, prossimaIl: '2026-11-21' });
  });

  it('nella barra laterale il gruppo Ricorrenti; «+ Nuova ricorrente» crea una ricorrente a data fissa', async () => {
    const { api } = dati();
    await montaApp();
    const barra = screen.getByRole('navigation', { name: 'Navigazione' });
    fireEvent.click(within(barra).getByRole('button', { name: /^Ricorrenti/ }));
    expect(within(barra).getByRole('button', { name: /Aggiornare il piano settimanale/ })).toBeTruthy();
    fireEvent.click(within(barra).getByRole('button', { name: '+ Nuova ricorrente' }));
    const finestra = screen.getByRole('dialog', { name: 'Nuova ricorrente' });
    fireEvent.change(within(finestra).getByLabelText('Che cosa'), { target: { value: 'Controllare le ferie' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'lunedì' }));
    fireEvent.click(within(finestra).getByRole('button', { name: 'giovedì' }));
    expect(within(finestra).getByText(/Si ripete ogni giovedì\./)).toBeTruthy();
    expect((within(finestra).getByLabelText('Prima volta') as HTMLInputElement).value).toBe('2026-11-19');
    fireEvent.click(within(finestra).getByRole('button', { name: 'Crea' }));
    await attendi();
    expect(api.scritture().at(-1)).toMatchObject({ metodo: 'POST', percorso: '/ricorrenze', corpo: { titolo: 'Controllare le ferie', regola: 'fissa', giorniSettimana: [4], giornoMese: null } });
  });

  it('la finestra di una ricorrente esistente: cambia e la elimina', async () => {
    const { api, piano } = dati();
    await montaApp();
    const barra = screen.getByRole('navigation', { name: 'Navigazione' });
    fireEvent.click(within(barra).getByRole('button', { name: /^Ricorrenti/ }));
    fireEvent.click(within(barra).getByRole('button', { name: /Aggiornare il piano settimanale/ }));
    await attendi();
    const finestra = screen.getByRole('dialog', { name: 'Ricorrente' });
    expect((within(finestra).getByLabelText('Prossima volta') as HTMLInputElement).value).toBe('2026-11-23');
    fireEvent.click(within(finestra).getByRole('button', { name: 'Elimina' }));
    await attendi();
    expect(api.scritture().at(-1)).toEqual({ metodo: 'PATCH', percorso: `/ricorrenze/${piano.id}`, corpo: { attiva: false } });
  });
});

describe('modelli', () => {
  it('Salva come modello propone titolo e task; Nuova attività da modello chiede solo i segnaposto', async () => {
    const { api, offerta } = dati();
    await montaApp(`/scheda/${offerta.id}`);
    fireEvent.click(screen.getByRole('button', { name: 'Salva come modello' }));
    const salva = screen.getByRole('dialog', { name: 'Salva come modello' });
    expect((within(salva).getByLabelText('Task, uno per riga') as HTMLTextAreaElement).value).toBe('Preparare la bozza\nInviare a Nimbo');
    fireEvent.change(within(salva).getByLabelText('Nome del modello'), { target: { value: 'Offerta' } });
    fireEvent.change(within(salva).getByLabelText('Titolo delle attività nuove'), { target: { value: 'Offerta {cliente}' } });
    fireEvent.change(within(salva).getByLabelText('Task, uno per riga'), { target: { value: 'Preparare la bozza\nInviare a {cliente}' } });
    fireEvent.click(within(salva).getByRole('button', { name: 'Salva il modello' }));
    await attendi();
    expect(api.modelli).toMatchObject([{ nome: 'Offerta', titoloModello: 'Offerta {cliente}', passi: [{ titolo: 'Preparare la bozza' }, { titolo: 'Inviare a {cliente}' }] }]);

    const barra = screen.getByRole('navigation', { name: 'Navigazione' });
    fireEvent.click(within(barra).getByRole('button', { name: '+ Nuova attività' }));
    await attendi();
    const nuova = screen.getByRole('dialog', { name: 'Nuova attività' });
    fireEvent.change(within(nuova).getByLabelText('Parti da'), { target: { value: api.modelli[0].id } });
    fireEvent.click(within(nuova).getByRole('button', { name: 'Crea l\'attività' }));
    expect(within(nuova).getByText('Scrivi il valore di «Cliente».')).toBeTruthy();
    fireEvent.change(within(nuova).getByLabelText('Cliente'), { target: { value: 'Cliente Beta' } });
    expect(within(nuova).getByText(/L'attività si chiamerà «Offerta Cliente Beta», con 2 task\./)).toBeTruthy();
    fireEvent.click(within(nuova).getByRole('button', { name: 'Crea l\'attività' }));
    await attendi();
    expect(api.scritture().at(-1)).toMatchObject({ percorso: '/schede/da-modello', corpo: { valori: { cliente: 'Cliente Beta' } } });
    // Si apre la pagina dell'attività nuova: nell'h1 il tipo «Attività» e il titolo.
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1.querySelector('.etichetta-tipo')?.textContent).toBe('Attività');
    expect(h1.textContent).toBe('Attività Offerta Cliente Beta');
    expect(screen.getByRole('button', { name: 'Inviare a Cliente Beta' })).toBeTruthy();
  });
});
