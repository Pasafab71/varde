// Montaggio della 0.9.0 (docs/specifica-viste-oggi-domani-settimana.md), con l'API finta: il pannello
// di Oggi, le viste Domani e Settimana, il pulsante + con la finestra «Nuovo task». L'orologio è
// fermo a martedì 17 novembre 2026: domani è mercoledì 18, la Settimana va da martedì 17 a lunedì 23.

import { describe, it, expect } from 'vitest';
import { screen, fireEvent, within } from '@testing-library/react';
import { attendi, montaApp, nuovaApi, OGGI } from '../../test/monta';
import type { CardSettimana, RigaAttivita } from '../../api';
import { decidiRilascio } from './Settimana';

const regione = (nome: string) => screen.getByRole('region', { name: nome });
const titoliIn = (el: HTMLElement) => [...el.querySelectorAll('.riga-titolo')].map((b) => b.textContent);
const ultima = (api: ReturnType<typeof nuovaApi>) => api.scritture().at(-1);
const titoloVista = () => screen.getByRole('heading', { level: 1 }).textContent;

/** Un dataTransfer finto per il trascinamento nativo (jsdom non lo ha). */
function datiTrascinati() {
  const dati = new Map<string, string>();
  return {
    setData: (tipo: string, valore: string) => { dati.set(tipo, valore); },
    getData: (tipo: string) => dati.get(tipo) ?? '',
    get types() { return [...dati.keys()]; },
    effectAllowed: '',
    dropEffect: '',
  };
}

describe('il pannello di Oggi', () => {
  it('In attesa: tutte le deleghe e le attese aperte, per sollecito; il sollecito scaduto in arancione', async () => {
    const api = nuovaApi();
    const legal = api.persona('Legal');
    const gl = api.persona('Gianni Fabbri');
    const nimbo = api.scheda({ titolo: 'Offerta rinnovo per Nimbo', colore: '#7c3aed' });
    api.att({ titolo: 'Stima CR Cleaning', personaId: gl.id, delegataIl: '2026-11-13', canale: 'teams', sollecitoIl: '2026-11-20' });
    api.att({ titolo: 'Mail a Legal', schedaId: nimbo.id, personaId: legal.id, tipoAttesa: 'risposta', delegataIl: '2026-11-12', canale: 'mail', sollecitoIl: '2026-11-16' });
    await montaApp();
    const inAttesa = regione('In attesa');
    expect([...inAttesa.querySelectorAll('.voce-pannello')].map((v) => v.textContent)).toEqual([
      'Mail a Legalsollecito scadutoda Legal · dal 12 nov · mailOfferta rinnovo per Nimbo',
      'Stima CR Cleaningven 20 novda Gianni Fabbri · dal 13 nov · Teams',
    ]);
    expect(within(inAttesa).getByText('sollecito scaduto').className).toBe('b avv');
    // Fra i Solleciti di oggi resta solo quella da sollecitare oggi o prima.
    expect(titoliIn(regione('Solleciti'))).toEqual(['Mail a Legal']);
    fireEvent.click(within(inAttesa).getByRole('button', { name: /Stima CR Cleaning/ }));
    await attendi();
    expect(screen.getByRole('dialog', { name: 'Stima CR Cleaning' })).toBeTruthy();
  });

  it('Prossime azioni senza data: «Oggi» porta il task in Da fare oggi', async () => {
    const api = nuovaApi();
    const s = api.scheda({ titolo: 'Analisi Tecnica Cleaning', stato: 'in_corso' });
    const monitorare = api.att({ titolo: 'Monitorare Sviluppo CR Cleaning', schedaId: s.id, ordine: 0 });
    api.att({ titolo: 'Secondo task', schedaId: s.id, ordine: 1 });
    await montaApp();
    const prossime = regione('Prossime azioni senza data');
    expect([...prossime.querySelectorAll('.voce-titolo')].map((b) => b.textContent)).toEqual(['Monitorare Sviluppo CR Cleaning']);
    expect(titoliIn(regione('Da fare oggi'))).toEqual([]);
    fireEvent.click(within(prossime).getByRole('button', { name: 'Oggi: Monitorare Sviluppo CR Cleaning' }));
    await attendi();
    expect(ultima(api)).toEqual({ metodo: 'POST', percorso: `/attivita/${monitorare.id}/rinvia`, corpo: { data: OGGI } });
    expect(titoliIn(regione('Da fare oggi'))).toEqual(['Monitorare Sviluppo CR Cleaning']);
    expect(regione('Prossime azioni senza data').textContent).toContain('Nessuna prossima azione senza data.');
  });

  it('trascinata in Prima di tutto: diventa di oggi e prende il primo posto libero', async () => {
    const api = nuovaApi();
    const s = api.scheda({ titolo: 'Recruiting', modalita: 'parallela' });
    const fissare = api.att({ titolo: 'Fissare secondo colloquio', schedaId: s.id });
    await montaApp();
    const dt = datiTrascinati();
    const voce = within(regione('Prossime azioni senza data')).getByText('Fissare secondo colloquio').closest('.voce-pannello')!;
    fireEvent.dragStart(voce, { dataTransfer: dt });
    fireEvent.dragOver(regione('Prima di tutto'), { dataTransfer: dt });
    fireEvent.drop(regione('Prima di tutto'), { dataTransfer: dt });
    await attendi();
    expect(api.scritture().slice(-2)).toEqual([
      { metodo: 'POST', percorso: `/attivita/${fissare.id}/rinvia`, corpo: { data: OGGI } },
      { metodo: 'POST', percorso: '/viste/oggi/prima-di-tutto', corpo: { contesto: 'lavoro', ids: [fissare.id] } },
    ]);
    expect(titoliIn(regione('Prima di tutto'))).toEqual(['Fissare secondo colloquio']);
  });

  it('il selettore porta a Domani e a Settimana; la barra laterale conta i task di domani', async () => {
    const api = nuovaApi();
    api.att({ titolo: 'Per domani', pianificataIl: '2026-11-18' });
    await montaApp();
    const selettore = screen.getByRole('navigation', { name: 'Oggi, Domani o Settimana' });
    expect(within(selettore).getAllByRole('link').map((a) => [a.textContent, a.getAttribute('aria-current')])).toEqual([
      ['Oggi', 'page'], ['Domani', null], ['Settimana', null],
    ]);
    const barra = screen.getByRole('navigation', { name: 'Navigazione' });
    expect(within(barra).getByRole('link', { name: /^Domani/ }).textContent).toBe('Domani1');
    expect(within(barra).getByRole('link', { name: /^Settimana/ }).textContent).toBe('Settimana');
    fireEvent.click(within(selettore).getByRole('link', { name: 'Domani' }));
    await attendi();
    expect(titoloVista()).toBe('Domani');
    expect(window.location.pathname).toBe('/domani');
  });
});

describe('vista Domani', () => {
  it('In scadenza, Solleciti e Pianificati di domani; «Anticipa a oggi» e la ricorrente prevista', async () => {
    const api = nuovaApi();
    const p = api.persona('Gianni Fabbri');
    const po = api.att({ titolo: 'Inviare PO firmato al fornitore', scadenza: '2026-11-18' });
    api.att({ titolo: 'Stima CR Cleaning', personaId: p.id, delegataIl: '2026-11-13', sollecitoIl: '2026-11-18' });
    api.att({ titolo: 'Rivedere il lavoro di Gianni', pianificataIl: '2026-11-18' });
    api.att({ titolo: 'Dopodomani', pianificataIl: '2026-11-19' });
    const r = api.ricorrenza({ titolo: 'Aggiornare piano di lavoro', giorniSettimana: [3], prossimaIl: '2026-11-18' });
    await montaApp('/domani');
    expect(titoloVista()).toBe('Domani');
    expect(document.querySelector('.vista-testa .sotto')?.textContent).toBe('Mercoledì 18 novembre · Lavoro');
    expect(titoliIn(regione('In scadenza domani'))).toEqual(['Inviare PO firmato al fornitore']);
    expect(titoliIn(regione('Solleciti'))).toEqual(['Stima CR Cleaning']);
    expect(titoliIn(regione('Pianificati'))).toEqual(['Rivedere il lavoro di Gianni', 'Aggiornare piano di lavoro']);
    expect(regione('Pianificati').textContent).toContain('ogni mercoledì');

    fireEvent.click(within(regione('In scadenza domani')).getByRole('button', { name: 'Anticipa a oggi' }));
    await attendi();
    expect(ultima(api)).toEqual({ metodo: 'POST', percorso: `/attivita/${po.id}/rinvia`, corpo: { data: OGGI } });
    expect(screen.queryByRole('region', { name: 'In scadenza domani' })).toBeNull();

    // La ricorrente non è ancora nata: anticiparla la fa nascere oggi.
    const riga = within(regione('Pianificati')).getByText('Aggiornare piano di lavoro').closest('.riga') as HTMLElement;
    fireEvent.click(within(riga).getByRole('button', { name: 'Anticipa a oggi' }));
    await attendi();
    expect(ultima(api)).toEqual({ metodo: 'POST', percorso: `/ricorrenze/${r.id}/occorrenza`, corpo: { il: '2026-11-18', data: OGGI } });
    expect(titoliIn(regione('Pianificati'))).toEqual(['Rivedere il lavoro di Gianni']);
  });

  it('il pannello ha «Domani» al posto di «Oggi», e senza maniglia', async () => {
    const api = nuovaApi();
    const s = api.scheda({ titolo: 'Go Live Sicurezza' });
    const verificare = api.att({ titolo: 'Verificare checklist di go live', schedaId: s.id });
    await montaApp('/domani');
    const prossime = regione('Prossime azioni senza data');
    expect(prossime.textContent).toContain('Dalle attività attive · pianificale con un clic');
    expect(prossime.querySelector('.maniglia')).toBeNull();
    fireEvent.click(within(prossime).getByRole('button', { name: 'Domani: Verificare checklist di go live' }));
    await attendi();
    expect(ultima(api)).toEqual({ metodo: 'POST', percorso: `/attivita/${verificare.id}/rinvia`, corpo: { data: '2026-11-18' } });
    expect(titoliIn(regione('Pianificati'))).toEqual(['Verificare checklist di go live']);
  });
});

describe('vista Settimana', () => {
  it('sette colonne da oggi, sabato e domenica stretti, ogni task nel suo giorno, i chip in basso', async () => {
    const api = nuovaApi();
    const p = api.persona('Legal');
    api.att({ titolo: 'Organizzare riunione', pianificataIl: OGGI, rinvii: 5 });
    api.att({ titolo: 'Mail a Legal', personaId: p.id, delegataIl: '2026-11-12', sollecitoIl: '2026-11-16' });
    api.att({ titolo: 'Inviare PO', scadenza: '2026-11-18' });
    api.att({ titolo: 'Preparare SAL', pianificataIl: '2026-11-23' });
    const s = api.scheda({ titolo: 'Recruiting' });
    api.att({ titolo: 'Fissare secondo colloquio', schedaId: s.id });
    await montaApp('/settimana');
    expect(titoloVista()).toBe('Settimana');
    expect(document.querySelector('.vista-testa .sotto')?.textContent).toBe('17 novembre – 23 novembre · Lavoro');
    const colonne = [...document.querySelectorAll('.colonna')] as HTMLElement[];
    expect(colonne.map((c) => [c.querySelector('h2')?.textContent, c.querySelector('.colonna-testa span')?.textContent ?? '', c.classList.contains('stretta')])).toEqual([
      ['Mar 17', 'Oggi', false], ['Mer 18', 'Domani', false], ['Gio 19', '', false], ['Ven 20', '', false],
      ['Sab 21', '', true], ['Dom 22', '', true], ['Lun 23', '1', false],
    ]);
    const card = (c: HTMLElement) => [...c.querySelectorAll('.card-giorno')].map((x) => x.textContent);
    expect(card(colonne[0])).toEqual(['Mail a Legalsollecito · Legal', 'Organizzare riunionerinviato 5 volte']);
    expect(card(colonne[1])).toEqual(['Inviare POscade domani']);
    expect(colonne[0].querySelector('.card-giorno')?.classList.contains('sollecito')).toBe(true);
    expect([...regione('Prossime azioni senza data').querySelectorAll('.chip-senza-data')].map((c) => c.textContent))
      .toEqual(['Fissare secondo colloquio· Recruiting']);
    // Un clic su una card apre il dettaglio.
    fireEvent.click(colonne[6].querySelector('.card-giorno')!);
    await attendi();
    expect(screen.getByRole('dialog', { name: 'Preparare SAL' })).toBeTruthy();
  });

  it('il rilascio: un altro giorno cambia la data, il riquadro in basso la toglie solo ai task di un\'attività', () => {
    const base = {
      id: 'a1', titolo: 'Preparare SAL', schedaId: 's1', personaId: null, pianificataIl: '2026-11-19', scadenza: '2026-11-20', ricorrenzaId: null,
    } as unknown as CardSettimana;
    expect(decidiRilascio({ tipo: 'card', riga: base, giorno: '2026-11-19' }, { giorno: '2026-11-19' })).toBeNull();
    expect(decidiRilascio({ tipo: 'card', riga: base, giorno: '2026-11-19' }, { giorno: '2026-11-23' })).toEqual({
      verso: '2026-11-23', chiamata: { tipo: 'rinvia', id: 'a1', data: '2026-11-23' }, avviso: '«Preparare SAL» ora è oltre la scadenza del ven 20 nov.',
    });
    expect(decidiRilascio({ tipo: 'card', riga: base, giorno: '2026-11-19' }, { senzaData: true }))
      .toEqual({ verso: 'senza-data', chiamata: { tipo: 'togli-data', id: 'a1' }, avviso: null });
    const sciolta = { ...base, schedaId: null };
    expect(decidiRilascio({ tipo: 'card', riga: sciolta, giorno: '2026-11-19' }, { senzaData: true })).toBeNull();
    const delega = { ...base, personaId: 'p', pianificataIl: null, sollecitoIl: '2026-11-19' } as unknown as CardSettimana;
    expect(decidiRilascio({ tipo: 'card', riga: delega, giorno: '2026-11-19' }, { giorno: '2026-11-24' })?.chiamata)
      .toEqual({ tipo: 'rinvia', id: 'a1', data: '2026-11-24' });
    const prevista = { ...base, schedaId: null, ricorrenzaId: 'r1', prevista: { il: '2026-11-19', spostabile: true } } as unknown as CardSettimana;
    expect(decidiRilascio({ tipo: 'card', riga: prevista, giorno: '2026-11-19' }, { giorno: '2026-11-20' })?.chiamata)
      .toEqual({ tipo: 'occorrenza', ricorrenzaId: 'r1', il: '2026-11-19', data: '2026-11-20' });
    const chip = { ...base, pianificataIl: null, scadenza: null } as unknown as RigaAttivita;
    expect(decidiRilascio({ tipo: 'chip', riga: chip }, { giorno: '2026-11-18' })?.chiamata).toEqual({ tipo: 'rinvia', id: 'a1', data: '2026-11-18' });
    expect(decidiRilascio({ tipo: 'chip', riga: chip }, { senzaData: true })).toBeNull();
  });
});

describe('pulsante + e Nuovo task', () => {
  it('c\'è in ogni schermata, e N apre la finestra quando il fuoco non è in un campo', async () => {
    nuovaApi();
    for (const percorso of ['/', '/domani', '/settimana', '/inbox', '/tutte', '/in-attesa', '/un-giorno', '/revisione', '/aree', '/impostazioni']) {
      const { unmount } = await montaApp(percorso);
      expect(screen.getByRole('button', { name: 'Nuovo task' }).getAttribute('title')).toBe('Nuovo task (N)');
      unmount();
    }
    await montaApp();
    fireEvent.keyDown(document.body, { key: 'n' });
    const finestra = screen.getByRole('dialog', { name: 'Nuovo task' });
    expect(finestra.textContent).toContain('Lavoro');
    expect(document.activeElement).toBe(within(finestra).getByLabelText('Titolo'));
    // Dentro un campo, N è una lettera.
    fireEvent.keyDown(within(finestra).getByLabelText('Titolo'), { key: 'n' });
    expect(screen.getAllByRole('dialog', { name: 'Nuovo task' })).toHaveLength(1);
  });

  it('crea con Dove, giorno, scadenza; la conferma dice dove è finito, e «Apri» lo apre', async () => {
    const api = nuovaApi();
    const gaia = api.area('Alfa Progetto Gaia');
    const ottimizzatori = api.scheda({ titolo: 'Ottimizzatori', areaId: gaia.id });
    const licenze = api.scheda({ titolo: 'Rinnovo licenze' });
    await montaApp();
    fireEvent.click(screen.getByRole('button', { name: 'Nuovo task' }));
    await attendi();
    const finestra = screen.getByRole('dialog', { name: 'Nuovo task' });
    const dove = within(finestra).getByLabelText('Dove') as HTMLSelectElement;
    // L'albero è diviso per Area: in ogni Area «Direttamente in …» e le sue attività, in fondo «Senza area».
    expect([...dove.querySelectorAll('optgroup')].map((g) => g.label)).toEqual(['Alfa Progetto Gaia', 'Senza area']);
    expect([...dove.options].map((o) => o.value)).toEqual([`area:${gaia.id}`, `attivita:${ottimizzatori.id}`, 'nessuno', `attivita:${licenze.id}`]);
    expect(dove.options[0].textContent).toBe('Direttamente in Alfa Progetto Gaia');
    expect(dove.options[2].textContent).toBe('Da nessuna parte');
    expect(dove.value).toBe('nessuno');
    // «Senza data» vale solo con un'attività scelta.
    expect(within(finestra).getByRole('button', { name: 'Senza data' })).toHaveProperty('disabled', true);
    fireEvent.change(dove, { target: { value: `attivita:${ottimizzatori.id}` } });
    expect(within(finestra).getByRole('button', { name: 'Senza data' })).toHaveProperty('disabled', false);
    fireEvent.change(within(finestra).getByLabelText('Titolo'), { target: { value: 'Chiamare Pirozzi per la demo' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Domani' }));
    fireEvent.change(within(finestra).getByLabelText('Scadenza (facoltativa)'), { target: { value: '2026-11-27' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Aggiungi' }));
    await attendi();
    expect(ultima(api)?.corpo).toEqual({
      contesto: 'lavoro', titolo: 'Chiamare Pirozzi per la demo', schedaId: ottimizzatori.id, areaId: null, pianificataIl: '2026-11-18',
      scadenza: '2026-11-27', note: null, unGiorno: false, persona: null, posizione: 'in-coda',
    });
    expect(screen.queryByRole('dialog', { name: 'Nuovo task' })).toBeNull();
    const conferma = screen.getByRole('status');
    expect(conferma.textContent).toBe('«Chiamare Pirozzi per la demo» aggiunto per domani nell\'attività «Ottimizzatori».Apri');
    fireEvent.click(within(conferma).getByRole('button', { name: 'Apri' }));
    await attendi();
    expect(screen.getByRole('dialog', { name: 'Chiamare Pirozzi per la demo' })).toBeTruthy();
  });

  it('Dove su un progetto o direttamente in un\'Area: il task nasce lì, e la conferma lo dice', async () => {
    const api = nuovaApi();
    const gaia = api.area('Alfa Progetto Gaia');
    const dispatching = api.progetto({ nome: 'Dispatching automatico', areaId: gaia.id });
    await montaApp();
    fireEvent.click(screen.getByRole('button', { name: 'Nuovo task' }));
    await attendi();
    let finestra = screen.getByRole('dialog', { name: 'Nuovo task' });
    fireEvent.change(within(finestra).getByLabelText('Dove'), { target: { value: `progetto:${dispatching.id}` } });
    fireEvent.change(within(finestra).getByLabelText('Titolo'), { target: { value: 'Fissare la demo' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Aggiungi' }));
    await attendi();
    expect(ultima(api)?.corpo).toMatchObject({ titolo: 'Fissare la demo', schedaId: null, areaId: gaia.id, progettoId: dispatching.id, pianificataIl: OGGI });
    expect(api.attivita.at(-1)).toMatchObject({ schedaId: null, areaId: gaia.id, progettoId: dispatching.id });
    expect(screen.getByRole('status').textContent).toBe('«Fissare la demo» aggiunto per oggi nel progetto «Dispatching automatico».Apri');

    fireEvent.click(screen.getByRole('button', { name: 'Nuovo task' }));
    await attendi();
    finestra = screen.getByRole('dialog', { name: 'Nuovo task' });
    fireEvent.change(within(finestra).getByLabelText('Dove'), { target: { value: `area:${gaia.id}` } });
    fireEvent.change(within(finestra).getByLabelText('Titolo'), { target: { value: 'Rinnovare il badge' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Aggiungi' }));
    await attendi();
    expect(ultima(api)?.corpo).toMatchObject({ titolo: 'Rinnovare il badge', schedaId: null, areaId: gaia.id });
    expect(ultima(api)?.corpo).not.toHaveProperty('progettoId');
    expect(screen.getByRole('status').textContent).toBe('«Rinnovare il badge» aggiunto per oggi in Alfa Progetto Gaia.Apri');
  });

  it('per oggi, fuori dalle attività: entra in Da fare oggi; con Invio dal titolo', async () => {
    const api = nuovaApi();
    await montaApp();
    fireEvent.click(screen.getByRole('button', { name: 'Nuovo task' }));
    await attendi();
    const titolo = within(screen.getByRole('dialog', { name: 'Nuovo task' })).getByLabelText('Titolo');
    fireEvent.change(titolo, { target: { value: 'Telefonare a Sara' } });
    fireEvent.submit(titolo.closest('form')!);
    await attendi();
    expect(ultima(api)?.corpo).toMatchObject({ titolo: 'Telefonare a Sara', schedaId: null, areaId: null, pianificataIl: OGGI, posizione: 'prossima' });
    expect(titoliIn(regione('Da fare oggi'))).toEqual(['Telefonare a Sara']);
  });

  it('delegato: il giorno non conta, nasce con il sollecito predefinito', async () => {
    const api = nuovaApi();
    api.persona('Gianni Fabbri');
    await montaApp();
    fireEvent.click(screen.getByRole('button', { name: 'Nuovo task' }));
    await attendi();
    const finestra = screen.getByRole('dialog', { name: 'Nuovo task' });
    fireEvent.change(within(finestra).getByLabelText('Titolo'), { target: { value: 'Stima CR Cleaning' } });
    fireEvent.change(within(finestra).getByLabelText('Delega a (facoltativa)'), { target: { value: 'Gianni Fabbri' } });
    expect(within(finestra).getByRole('button', { name: 'Oggi' })).toHaveProperty('disabled', true);
    expect(finestra.textContent).toContain('Nasce delegato a Gianni Fabbri: torna in Oggi al sollecito, ven 20 nov.');
    fireEvent.click(within(finestra).getByRole('button', { name: 'Aggiungi' }));
    await attendi();
    expect(ultima(api)?.corpo).toMatchObject({ titolo: 'Stima CR Cleaning', pianificataIl: null, persona: 'Gianni Fabbri', unGiorno: false });
    expect([...regione('In attesa').querySelectorAll('.voce-titolo')].map((v) => v.textContent)).toEqual(['Stima CR Cleaning']);
  });

  it('dalla pagina di un\'attività, di un progetto o di un\'Area il Dove parte da lì; dalla vista Domani: Domani', async () => {
    const api = nuovaApi();
    const gaia = api.area('Alfa Progetto Gaia');
    const s = api.scheda({ titolo: 'Ottimizzatori', areaId: gaia.id });
    const dispatching = api.progetto({ nome: 'Dispatching automatico', areaId: gaia.id });
    await montaApp(`/scheda/${s.id}`);
    fireEvent.click(screen.getByRole('button', { name: 'Nuovo task' }));
    await attendi();
    let finestra = screen.getByRole('dialog', { name: 'Nuovo task' });
    expect((within(finestra).getByLabelText('Dove') as HTMLSelectElement).value).toBe(`attivita:${s.id}`);
    expect(within(finestra).getByRole('button', { name: 'Oggi' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(within(finestra).getByRole('button', { name: 'Annulla' }));

    await montaApp(`/progetti/${dispatching.id}`);
    fireEvent.click(screen.getAllByRole('button', { name: 'Nuovo task' }).at(-1)!);
    await attendi();
    finestra = screen.getAllByRole('dialog', { name: 'Nuovo task' }).at(-1)!;
    expect((within(finestra).getByLabelText('Dove') as HTMLSelectElement).value).toBe(`progetto:${dispatching.id}`);
    fireEvent.click(within(finestra).getByRole('button', { name: 'Annulla' }));

    await montaApp(`/area/${gaia.id}`);
    fireEvent.click(screen.getAllByRole('button', { name: 'Nuovo task' }).at(-1)!);
    await attendi();
    finestra = screen.getAllByRole('dialog', { name: 'Nuovo task' }).at(-1)!;
    expect((within(finestra).getByLabelText('Dove') as HTMLSelectElement).value).toBe(`area:${gaia.id}`);
    fireEvent.click(within(finestra).getByRole('button', { name: 'Annulla' }));

    await montaApp('/domani');
    fireEvent.click(screen.getAllByRole('button', { name: 'Nuovo task' }).at(-1)!);
    await attendi();
    finestra = screen.getAllByRole('dialog', { name: 'Nuovo task' }).at(-1)!;
    expect(within(finestra).getByRole('button', { name: 'Domani' }).getAttribute('aria-pressed')).toBe('true');
    expect(api.scritture()).toEqual([]);
  });

  it('con le note: Invio nelle note va a capo, ⌘Invio aggiunge, e il dettaglio le mostra', async () => {
    const api = nuovaApi();
    await montaApp();
    fireEvent.click(screen.getByRole('button', { name: 'Nuovo task' }));
    await attendi();
    const finestra = screen.getByRole('dialog', { name: 'Nuovo task' });
    const campi = [...finestra.querySelectorAll('input, textarea, select')].map((c) => c.id);
    expect(campi.slice(0, 3)).toEqual(['nuova-titolo', 'nuova-note', 'nuova-dove']);
    fireEvent.change(within(finestra).getByLabelText('Titolo'), { target: { value: 'Preparare la demo per Impulso' } });
    const note = within(finestra).getByLabelText('Note (facoltative)');
    fireEvent.change(note, { target: { value: '  Portare i dati di ottobre.\nChiedere a Piero lo sede pilota.  ' } });
    fireEvent.keyDown(note, { key: 'Enter' });
    expect(api.scritture()).toEqual([]);
    fireEvent.keyDown(note, { key: 'Enter', metaKey: true });
    await attendi();
    expect(ultima(api)?.corpo).toMatchObject({ titolo: 'Preparare la demo per Impulso', note: 'Portare i dati di ottobre.\nChiedere a Piero lo sede pilota.' });
    fireEvent.click(within(screen.getByRole('status')).getByRole('button', { name: 'Apri' }));
    await attendi();
    const dettaglio = screen.getByRole('dialog', { name: 'Preparare la demo per Impulso' });
    expect((within(dettaglio).getByLabelText('Note') as HTMLTextAreaElement).value).toBe('Portare i dati di ottobre.\nChiedere a Piero lo sede pilota.');
  });

  it('chiudendo con Esc e le note scritte, la conferma dice che vanno perse', async () => {
    nuovaApi();
    await montaApp();
    fireEvent.click(screen.getByRole('button', { name: 'Nuovo task' }));
    await attendi();
    const finestra = screen.getByRole('dialog', { name: 'Nuovo task' });
    fireEvent.change(within(finestra).getByLabelText('Note (facoltative)'), { target: { value: 'Un appunto' } });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(document.body.textContent).toContain('Le note scritte vanno perse.');
  });

  it('senza titolo l\'errore sta accanto al campo; Un giorno lo mette in Un giorno', async () => {
    const api = nuovaApi();
    await montaApp();
    fireEvent.click(screen.getByRole('button', { name: 'Nuovo task' }));
    await attendi();
    const finestra = screen.getByRole('dialog', { name: 'Nuovo task' });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Aggiungi' }));
    expect(within(finestra).getByText('Scrivi che cosa c\'è da fare.')).toBeTruthy();
    fireEvent.change(within(finestra).getByLabelText('Titolo'), { target: { value: 'Idea per l\'anno prossimo' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Un giorno' }));
    fireEvent.click(within(finestra).getByRole('button', { name: 'Aggiungi' }));
    await attendi();
    expect(ultima(api)?.corpo).toMatchObject({ titolo: 'Idea per l\'anno prossimo', pianificataIl: null, unGiorno: true });
    expect(screen.getByRole('status').textContent).toContain('aggiunto in Un giorno');
  });
});
