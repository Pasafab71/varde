// Montaggio della Fase 2, con l'API finta: i Solleciti in Oggi, la vista In attesa, la delega nel
// dettaglio e i filtri di Tutti i task.

import { describe, it, expect } from 'vitest';
import { screen, fireEvent, within } from '@testing-library/react';
import { attendi, montaApp, nuovaApi, OGGI } from '../../test/monta';

const sezione = (nome: string) => screen.getByRole('region', { name: nome });
const titoliIn = (contenitore: HTMLElement) => [...contenitore.querySelectorAll('.riga-titolo')].map((b) => b.textContent);

function datiConDeleghe() {
  const api = nuovaApi();
  const offerta = api.scheda({ titolo: 'Offerta Nimbo', modalita: 'parallela' });
  const beta = api.scheda({ titolo: 'Rinnovo Cliente Beta', colore: '#c2410c', modalita: 'parallela' });
  const marco = api.persona('Marco Bianchi');
  const giulia = api.persona('Giulia Verdi');
  const luca = api.persona('Luca Ferro');
  const consumi = api.att({ titolo: 'Dati di consumo per l\'offerta', schedaId: offerta.id, personaId: marco.id, delegataIl: '2026-11-12', canale: 'mail', sollecitoIl: OGGI, rispostaArrivataAt: '2026-11-16T16:05:00Z' });
  const capitolato = api.att({ titolo: 'Revisione del capitolato tecnico', schedaId: beta.id, personaId: giulia.id, delegataIl: '2026-11-11', canale: 'teams', sollecitoIl: OGGI });
  const licenze = api.att({ titolo: 'Verifica delle licenze', schedaId: beta.id, personaId: marco.id, delegataIl: '2026-11-16', canale: 'voce', sollecitoIl: '2026-11-19' });
  api.att({ titolo: 'Test di regressione', personaId: luca.id, delegataIl: '2026-11-13', canale: 'mail', sollecitoIl: '2026-11-23' });
  const agenda = api.att({ titolo: 'Preparare l\'agenda', pianificataIl: OGGI });
  return { api, consumi, capitolato, licenze, agenda };
}

describe('Solleciti in Oggi', () => {
  it('le deleghe da sollecitare, con chi, quando, il canale e lo stato', async () => {
    datiConDeleghe();
    await montaApp();
    const solleciti = sezione('Solleciti');
    expect(titoliIn(solleciti)).toEqual(['Dati di consumo per l\'offerta', 'Revisione del capitolato tecnico']);
    expect(solleciti.textContent).toContain('delegato a Marco Bianchi il 12 nov · mail');
    expect(within(solleciti).getAllByText('risposta arrivata').length).toBeGreaterThan(0);
    expect(within(solleciti).getAllByText('nessuna risposta da 6 giorni').length).toBeGreaterThan(0);
    // Le deleghe con il sollecito più avanti non sono in Oggi.
    expect(titoliIn(sezione('Da fare oggi'))).toEqual(['Preparare l\'agenda']);
  });

  it('Domani su un sollecito sposta il sollecito', async () => {
    const { api, capitolato } = datiConDeleghe();
    await montaApp();
    const riga = within(sezione('Solleciti')).getByRole('button', { name: 'Revisione del capitolato tecnico' }).closest('.riga') as HTMLElement;
    fireEvent.click(within(riga).getByRole('button', { name: 'Domani' }));
    await attendi();
    expect(api.scritture().at(-1)).toEqual({ metodo: 'POST', percorso: `/attivita/${capitolato.id}/rinvia`, corpo: { data: '2026-11-18' } });
    expect(capitolato.sollecitoIl).toBe('2026-11-18');
    expect(capitolato.rinvii).toBe(0);
  });

  it('la barra laterale conta le deleghe in attesa', async () => {
    datiConDeleghe();
    await montaApp();
    const voce = screen.getByRole('navigation', { name: 'Navigazione' }).querySelector('a[href="/in-attesa"]') as HTMLElement;
    expect(voce.textContent).toBe('In attesa4');
  });
});

describe('In attesa', () => {
  it('per persona: gruppi, colonne e stati della bozza', async () => {
    datiConDeleghe();
    await montaApp('/in-attesa');
    expect(screen.getByText('Lavoro · 4 task in attesa')).toBeTruthy();
    const gruppi = [...document.querySelectorAll('tr.gruppo')].map((r) => r.textContent);
    expect(gruppi).toEqual(['Giulia Verdi · 1', 'Luca Ferro · 1', 'Marco Bianchi · 2']);
    const tabella = screen.getByRole('table');
    expect(within(tabella).getByText('risposta arrivata ieri')).toBeTruthy();
    expect(within(tabella).getByText('in attesa da 1 giorno')).toBeTruthy();
    expect(within(tabella).getByText('nessuna risposta da 6 giorni')).toBeTruthy();
    expect(within(tabella).getByText('A voce')).toBeTruthy();
  });

  it('per attività e per data di sollecito', async () => {
    const { api } = datiConDeleghe();
    await montaApp('/in-attesa');
    fireEvent.click(screen.getByRole('button', { name: 'Per attività' }));
    await attendi();
    expect(api.chiamate.at(-1)?.percorso).toContain('raggruppa=scheda');
    expect([...document.querySelectorAll('tr.gruppo')].map((r) => r.textContent)).toEqual(['Offerta Nimbo · 1', 'Rinnovo Cliente Beta · 2', 'Fuori dalle attività · 1']);
    fireEvent.click(screen.getByRole('button', { name: 'Per data di sollecito' }));
    await attendi();
    expect([...document.querySelectorAll('tr.gruppo')].map((r) => r.textContent)).toEqual(['Oggi · 2', 'gio 19 nov · 1', 'lun 23 nov · 1']);
  });

  it('Sollecitato e Ripresa in carico', async () => {
    const { api, capitolato, licenze } = datiConDeleghe();
    await montaApp('/in-attesa');
    const riga = (titolo: string) => screen.getByRole('button', { name: titolo }).closest('tr') as HTMLElement;
    fireEvent.click(within(riga('Revisione del capitolato tecnico')).getByRole('button', { name: 'Sollecitato' }));
    await attendi();
    expect(api.scritture().at(-1)?.percorso).toBe(`/attivita/${capitolato.id}/sollecitato`);
    expect(capitolato.sollecitoIl).toBe('2026-11-20');
    fireEvent.click(within(riga('Verifica delle licenze')).getByRole('button', { name: 'Ripresa in carico' }));
    await attendi();
    expect(api.scritture().at(-1)?.percorso).toBe(`/attivita/${licenze.id}/ripresa-in-carico`);
    expect(licenze.personaId).toBeNull();
    expect(screen.queryByRole('button', { name: 'Verifica delle licenze' })).toBeNull();
  });
});

describe('delega dal dettaglio', () => {
  it('Delega… chiede persona, canale e sollecito, con il sollecito proposto', async () => {
    const { api, agenda } = datiConDeleghe();
    await montaApp();
    fireEvent.click(screen.getByRole('button', { name: 'Preparare l\'agenda' }));
    await attendi();
    fireEvent.click(screen.getByRole('button', { name: 'Delega…' }));
    const finestra = screen.getByRole('dialog', { name: 'Delega' });
    expect((within(finestra).getByLabelText('Sollecito') as HTMLInputElement).value).toBe('2026-11-20');
    fireEvent.click(within(finestra).getByRole('button', { name: 'Delega' }));
    expect(within(finestra).getByText('Scrivi a chi lo deleghi.')).toBeTruthy();
    fireEvent.change(within(finestra).getByLabelText('Persona'), { target: { value: 'Sara Conti' } });
    fireEvent.change(within(finestra).getByLabelText('Canale'), { target: { value: 'teams' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Delega' }));
    await attendi();
    expect(api.scritture().at(-1)).toEqual({ metodo: 'POST', percorso: `/attivita/${agenda.id}/delega`, corpo: { persona: 'Sara Conti', canale: 'teams', sollecitoIl: '2026-11-20', tipo: 'delega' } });
    expect(api.persone.map((p) => p.nome)).toContain('Sara Conti');
  });

  it('il dettaglio di un task delegato mostra persona, canale e sollecito, e i suoi comandi', async () => {
    const { api, consumi } = datiConDeleghe();
    await montaApp();
    fireEvent.click(screen.getByRole('button', { name: 'Dati di consumo per l\'offerta' }));
    await attendi();
    const finestra = screen.getByRole('dialog');
    expect(within(finestra).getByText('Delegato a')).toBeTruthy();
    expect(within(finestra).getByText('Marco Bianchi')).toBeTruthy();
    expect(within(finestra).getByText('mar 17 nov (oggi)')).toBeTruthy();
    expect(within(finestra).getByText('Mail')).toBeTruthy();
    expect(within(finestra).getByRole('button', { name: 'Sposta il sollecito' })).toBeTruthy();
    fireEvent.click(within(finestra).getByRole('button', { name: 'Ripresa in carico' }));
    await attendi();
    expect(api.scritture().at(-1)?.percorso).toBe(`/attivita/${consumi.id}/ripresa-in-carico`);
  });
});

describe('Tutti i task con le deleghe', () => {
  it('Solo in attesa chiede il filtro, e i solleciti hanno il loro gruppo', async () => {
    const { api } = datiConDeleghe();
    await montaApp('/tutte');
    fireEvent.click(screen.getByRole('button', { name: 'Solo in attesa' }));
    await attendi();
    expect(api.chiamate.filter((c) => c.percorso.startsWith('/viste/tutte')).at(-1)?.percorso).toBe('/viste/tutte?contesto=lavoro&filtro=delegate');
    const gruppi = [...document.querySelectorAll('tr.gruppo')].map((r) => r.textContent);
    expect(gruppi).toEqual(['Solleciti · 2', 'Pianificati · 2']);
    expect(screen.getAllByText('sollecito oggi').length).toBe(2);
    expect(screen.getByText('sollecito gio 19 nov')).toBeTruthy();
  });
});

describe('in attesa di una risposta', () => {
  function datiConAttesa(inAttesa: boolean) {
    const api = nuovaApi();
    const offerta = api.scheda({ titolo: 'Offerta rinnovo', stato: 'in_corso' });
    const attesa = inAttesa
      ? { personaId: api.persona('Legal').id, tipoAttesa: 'risposta' as const, delegataIl: '2026-11-16', canale: 'mail' as const, sollecitoIl: OGGI }
      : { pianificataIl: OGGI };
    const legal = api.att({ titolo: 'Mail a Legal', schedaId: offerta.id, ordine: 0, ...attesa });
    api.att({ titolo: 'Mail a Matteo', schedaId: offerta.id, ordine: 1 });
    return { api, offerta, legal };
  }

  it('Metti in attesa… dall\'attività: chi deve rispondere, la mail proposta, e il task resta fermo', async () => {
    const { api, offerta, legal } = datiConAttesa(false);
    await montaApp(`/scheda/${offerta.id}`);
    fireEvent.click(screen.getByRole('button', { name: 'Metti in attesa…' }));
    const finestra = screen.getByRole('dialog', { name: 'Metti in attesa' });
    expect((within(finestra).getByLabelText('Canale') as HTMLSelectElement).value).toBe('mail');
    expect((within(finestra).getByLabelText('Sollecito') as HTMLInputElement).value).toBe('2026-11-20');
    fireEvent.click(within(finestra).getByRole('button', { name: 'Metti in attesa' }));
    expect(within(finestra).getByText('Scrivi chi deve rispondere.')).toBeTruthy();
    fireEvent.change(within(finestra).getByLabelText('Chi deve rispondere'), { target: { value: 'Legal' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Metti in attesa' }));
    await attendi();
    expect(api.scritture().at(-1)).toEqual({
      metodo: 'POST', percorso: `/attivita/${legal.id}/delega`, corpo: { persona: 'Legal', canale: 'mail', sollecitoIl: '2026-11-20', tipo: 'risposta' },
    });

    // Nell'attività il task resta al suo posto, e il badge dice che aspetta.
    const attivita = sezione('Task');
    const riga = within(attivita).getByRole('button', { name: 'Mail a Legal' }).closest('.riga') as HTMLElement;
    expect(riga.textContent).toContain('aspetti la risposta di Legal dal 17 nov · mail · sollecito ven 20 nov');
    expect(within(riga).getByText('in attesa')).toBeTruthy();
    expect(within(attivita).queryByText('prossima azione')).toBeNull();

    // Il dettaglio dice chi deve rispondere, con i comandi dell'attesa.
    expect(screen.getByText('Chi deve rispondere')).toBeTruthy();
    expect(screen.getByText('In attesa dal')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Modifica l\'attesa…' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Delega…' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Togli dall\'attesa' }));
    await attendi();
    expect(api.scritture().at(-1)?.percorso).toBe(`/attivita/${legal.id}/ripresa-in-carico`);
    expect(legal.personaId).toBeNull();
  });

  it('in Oggi sta fra i Solleciti, e la card In corso dice che la prossima azione aspetta', async () => {
    datiConAttesa(true);
    await montaApp();
    const solleciti = sezione('Solleciti');
    expect(titoliIn(solleciti)).toEqual(['Mail a Legal']);
    expect(solleciti.textContent).toContain('aspetti la risposta di Legal dal 16 nov · mail');
    const card = screen.getByRole('article', { name: 'Offerta rinnovo' });
    expect(card.textContent).toContain('Prossima: Mail a Legal');
    expect(within(card).getByText('in attesa')).toBeTruthy();
  });

  it('In attesa la mostra con le sue parole, e «Togli dall\'attesa»', async () => {
    const { api, legal } = datiConAttesa(true);
    await montaApp('/in-attesa');
    expect(screen.getByText('Lavoro · 1 task in attesa')).toBeTruthy();
    const riga = screen.getByRole('button', { name: 'Mail a Legal' }).closest('tr') as HTMLElement;
    expect(within(riga).getByText('aspetti la risposta')).toBeTruthy();
    expect(within(riga).getByText('nessuna risposta da 1 giorno')).toBeTruthy();
    fireEvent.click(within(riga).getByRole('button', { name: 'Togli dall\'attesa' }));
    await attendi();
    expect(api.scritture().at(-1)?.percorso).toBe(`/attivita/${legal.id}/ripresa-in-carico`);
  });
});
