// Montaggio della vista Agenda (docs/specifica-calendario-outlook.md, 1° dicembre 2026), con l'API finta.
// L'orologio è fermo a martedì 17 novembre 2026, alle 10:30 di Roma: la Settimana va da martedì 17 a
// lunedì 23, sabato 21 e domenica 22 sono il fine settimana.

import { describe, it, expect } from 'vitest';
import { screen, fireEvent, within } from '@testing-library/react';
import { attendi, montaApp, nuovaApi, OGGI } from '../../test/monta';
import type { BloccoAgenda, CardAgenda, RigaAttivita } from '../../api';
import { decidiRilascioAgenda, minutoDiRilascio } from './rilascio';
import { conProvvisori } from './Agenda';

const regione = (nome: string | RegExp) => screen.getByRole('region', { name: nome });
const blocchi = (el: HTMLElement) => [...el.querySelectorAll('.blocco')].map((b) => b.getAttribute('aria-label'));
const sotto = () => document.querySelector('.vista-testa .sotto')!.textContent;
const ultima = (api: ReturnType<typeof nuovaApi>) => api.scritture().at(-1);
const liberi = () => [...document.querySelectorAll('.libero-chip')].map((c) => c.textContent);

/** La giornata del mockup: due task di lavoro con l'ora, uno senza, uno personale con l'ora. */
function giornata() {
  const api = nuovaApi();
  const testing = api.area('Attività straordinarie di Testing');
  const s = api.scheda({ titolo: 'Fornitori', areaId: testing.id, modalita: 'parallela' });
  const po = api.att({ titolo: 'Inviare PO firmato', schedaId: s.id, pianificataIl: OGGI, ora: '14:00', durataMin: 45 });
  const gl = api.att({ titolo: 'Rivedere il lavoro di Gianni', pianificataIl: OGGI, ora: '16:30', durataMin: 60 });
  const crono = api.att({ titolo: 'Aggiornare il cronoprogramma', pianificataIl: OGGI, rinvii: 3 });
  const bollo = api.att({ titolo: 'Pagare il bollo auto', contesto: 'personale', pianificataIl: OGGI, ora: '13:00', durataMin: 30 });
  const legal = api.persona('Legal');
  api.att({ titolo: 'Mail a Legal', personaId: legal.id, tipoAttesa: 'risposta', delegataIl: '2026-11-12', sollecitoIl: '2026-11-20' });
  return { api, po, gl, crono, bollo };
}

describe('Oggi in Agenda', () => {
  it('Elenco | Agenda: l\'elenco mette l\'ora prima del titolo; l\'Agenda ha la griglia, Da collocare e In attesa, e si ricorda', async () => {
    const { api } = giornata();
    await montaApp();
    // In Elenco i task con l'ora vengono prima, con l'ora davanti al titolo.
    expect([...regione('Da fare oggi').querySelectorAll('.riga-titolo')].map((b) => b.textContent))
      .toEqual(['14:00 · Inviare PO firmato', '16:30 · Rivedere il lavoro di Gianni', 'Aggiornare il cronoprogramma']);
    expect(screen.queryByRole('group', { name: 'Lavoro, Personale o Entrambi' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Agenda' }));
    await attendi();
    expect(window.localStorage.getItem('varde-modo-oggi')).toBe('agenda');
    expect(api.chiamate.some((c) => c.percorso === '/viste/agenda?vista=oggi&contesto=lavoro')).toBe(true);
    const griglia = regione(/^Agenda di /);
    expect(blocchi(griglia)).toEqual(['14:00–14:45 Inviare PO firmato', '16:30–17:30 Rivedere il lavoro di Gianni']);
    // L'attività si vede nel blocco abbastanza alto (45 minuti sono 54 pixel: no), l'orario sempre.
    expect(griglia.querySelector('.blocco')!.textContent).toBe('14:00–14:45Inviare PO firmato');
    // Le fasce libere partono da adesso (10:30) e contano anche il bollo, che è personale.
    expect(liberi()).toEqual(['10:30–13:00', '13:30–14:00', '14:45–16:30', '17:30–18:00']);
    expect([...griglia.querySelectorAll('.fascia-libera')].map((f) => f.textContent)).toEqual([
      'libero 10:30–13:00', 'libero 13:30–14:00', 'libero 14:45–16:30', 'libero 17:30–18:00',
    ]);
    expect(griglia.querySelector('.linea-adesso')!.getAttribute('aria-label')).toBe('Adesso, 10:30');
    const daCollocare = regione('Da collocare');
    expect(within(daCollocare).getByText('Aggiornare il cronoprogramma')).toBeTruthy();
    expect(within(daCollocare).getByText('rinviato 3 volte')).toBeTruthy();
    expect(regione('In attesa').textContent).toContain('Mail a Legal');
    expect(screen.queryByRole('region', { name: 'Prossime azioni senza data' })).toBeNull();
    expect(sotto()).toContain('Lavoro');

    // Un'altra visita di Oggi riparte dall'Agenda.
    const giorni = () => screen.getByRole('navigation', { name: 'Oggi, Domani o Settimana' });
    fireEvent.click(within(giorni()).getByRole('link', { name: 'Domani' }));
    await attendi();
    expect(screen.getByRole('button', { name: 'Elenco', pressed: true })).toBeTruthy();
    fireEvent.click(within(giorni()).getByRole('link', { name: 'Oggi' }));
    await attendi();
    expect(screen.getByRole('button', { name: 'Agenda', pressed: true })).toBeTruthy();
  });

  it('Lavoro | Personale | Entrambi filtra i task, non le fasce libere; con Entrambi i personali hanno la P', async () => {
    giornata();
    window.localStorage.setItem('varde-modo-oggi', 'agenda');
    await montaApp();
    const filtro = screen.getByRole('group', { name: 'Lavoro, Personale o Entrambi' });
    expect(within(filtro).getByRole('button', { name: 'Lavoro', pressed: true })).toBeTruthy();
    const prima = liberi();

    fireEvent.click(within(filtro).getByRole('button', { name: 'Entrambi' }));
    await attendi();
    expect(window.localStorage.getItem('varde-agenda-lavoro')).toBe('entrambi');
    const griglia = regione(/^Agenda di /);
    expect(blocchi(griglia)).toEqual(['13:00–13:30 Pagare il bollo auto', '14:00–14:45 Inviare PO firmato', '16:30–17:30 Rivedere il lavoro di Gianni']);
    expect(griglia.querySelectorAll('.sigla-personale')).toHaveLength(1);
    expect(sotto()).toContain('Lavoro e Personale');
    expect(liberi()).toEqual(prima);

    fireEvent.click(within(filtro).getByRole('button', { name: 'Personale' }));
    await attendi();
    expect(blocchi(regione(/^Agenda di /))).toEqual(['13:00–13:30 Pagare il bollo auto']);
    expect(regione('Da collocare').textContent).toContain('Nessun task senza orario.');
    expect(liberi()).toEqual(prima);
  });

  it('dal blocco: la casella segna fatto il task, un clic apre il dettaglio con ora e durata', async () => {
    const { api, po, gl } = giornata();
    window.localStorage.setItem('varde-modo-oggi', 'agenda');
    await montaApp();
    const griglia = regione(/^Agenda di /);
    fireEvent.click(within(griglia).getByRole('checkbox', { name: 'Segna fatto: Rivedere il lavoro di Gianni' }));
    await attendi();
    expect(ultima(api)).toEqual({ metodo: 'POST', percorso: `/attivita/${gl.id}/fatta`, corpo: undefined });
    expect(blocchi(regione(/^Agenda di /))).toEqual(['14:00–14:45 Inviare PO firmato']);

    fireEvent.click(regione(/^Agenda di /).querySelector('.blocco')!);
    await attendi();
    const dettaglio = screen.getByRole('dialog', { name: 'Inviare PO firmato' });
    const ora = within(dettaglio).getByLabelText('Ora (facoltativa)') as HTMLInputElement;
    expect(ora.value).toBe('14:00');
    expect((within(dettaglio).getByLabelText('Durata') as HTMLSelectElement).value).toBe('45');
    fireEvent.change(ora, { target: { value: '15:00' } });
    fireEvent.blur(ora);
    await attendi();
    expect(ultima(api)).toEqual({ metodo: 'PATCH', percorso: `/attivita/${po.id}`, corpo: { ora: '15:00' } });
    fireEvent.change(within(dettaglio).getByLabelText('Durata'), { target: { value: '90' } });
    await attendi();
    expect(ultima(api)).toEqual({ metodo: 'PATCH', percorso: `/attivita/${po.id}`, corpo: { durataMin: 90 } });
    // Cambiare la data dal dettaglio tiene l'ora.
    fireEvent.change(within(dettaglio).getByLabelText('Pianificato'), { target: { value: '2026-11-18' } });
    await attendi();
    expect(ultima(api)!.corpo).toEqual({ pianificataIl: '2026-11-18', ora: '15:00', durataMin: 90 });
    expect(api.attivita.find((a) => a.id === po.id)).toMatchObject({ pianificataIl: '2026-11-18', ora: '15:00', durataMin: 90 });
  });

  it('il bordo in basso allunga il blocco a passi di 15 minuti', async () => {
    const { api, po } = giornata();
    window.localStorage.setItem('varde-modo-oggi', 'agenda');
    await montaApp();
    const blocco = regione(/^Agenda di /).querySelector<HTMLElement>('.blocco')!;
    const maniglia = blocco.querySelector('.blocco-maniglia')!;
    fireEvent.pointerDown(maniglia, { clientY: 100, pointerId: 1 });
    // 40 pixel sono 33 minuti: al passo, 30 in più.
    fireEvent.pointerMove(maniglia, { clientY: 140, pointerId: 1 });
    expect(blocco.getAttribute('aria-label')).toBe('14:00–15:15 Inviare PO firmato');
    fireEvent.pointerUp(maniglia, { clientY: 140, pointerId: 1 });
    await attendi();
    expect(ultima(api)).toEqual({ metodo: 'PATCH', percorso: `/attivita/${po.id}`, corpo: { durataMin: 75 } });
  });
});

describe('Domani e Settimana in Agenda', () => {
  it('Domani: il giorno della vista, con la sua griglia', async () => {
    const api = nuovaApi();
    api.att({ titolo: 'Preparare SAL mensile', pianificataIl: '2026-11-18', ora: '09:00', durataMin: 30 });
    api.att({ titolo: 'Stima CR Cleaning', pianificataIl: '2026-11-18' });
    window.localStorage.setItem('varde-modo-domani', 'agenda');
    await montaApp('/domani');
    expect(blocchi(regione(/^Agenda di /))).toEqual(['9:00–9:30 Preparare SAL mensile']);
    expect(regione('Da collocare').textContent).toContain('Stima CR Cleaning');
    expect(liberi()).toEqual(['9:30–18:00']);
    expect(regione(/^Agenda di /).querySelector('.linea-adesso')).toBeNull();
  });

  it('Settimana: sette giorni, la fascia Senza orario, il fine settimana stretto solo nel Lavoro', async () => {
    const api = nuovaApi();
    api.att({ titolo: 'Preparare SAL mensile', pianificataIl: '2026-11-18', ora: '14:00', durataMin: 60 });
    api.att({ titolo: 'Stima CR Cleaning', pianificataIl: '2026-11-19' });
    api.att({ titolo: 'Cambio gomme', contesto: 'personale', pianificataIl: '2026-11-21', ora: '10:00', durataMin: 60 });
    const s = api.scheda({ titolo: 'Recruiting', modalita: 'parallela' });
    api.att({ titolo: 'Fissare secondo colloquio', schedaId: s.id });
    window.localStorage.setItem('varde-modo-settimana', 'agenda');
    await montaApp('/settimana');
    const settimana = regione('Agenda della settimana');
    expect([...settimana.querySelectorAll('.agenda-testa-giorno b')].map((b) => b.textContent))
      .toEqual(['Mar 17', 'Mer 18', 'Gio 19', 'Ven 20', 'Sab 21', 'Dom 22', 'Lun 23']);
    const griglia = settimana.querySelector<HTMLElement>('.agenda-settimana-griglia')!;
    expect(griglia.style.gridTemplateColumns.match(/72px/g)).toHaveLength(2);
    const colonna = (data: string) => settimana.querySelector<HTMLElement>(`[data-colonna="${data}"]`)!;
    expect(blocchi(colonna('2026-11-18'))).toEqual(['14:00–15:00 Preparare SAL mensile']);
    expect(blocchi(colonna('2026-11-21'))).toEqual([]);
    expect(within(screen.getByRole('group', { name: 'Senza orario, Giovedì 19 novembre' })).getByText('Stima CR Cleaning')).toBeTruthy();
    // Nel fine settimana niente fasce libere.
    expect(colonna('2026-11-21').querySelectorAll('.fascia-libera')).toHaveLength(0);
    expect(colonna('2026-11-19').querySelectorAll('.fascia-libera')).toHaveLength(1);
    // Il riquadro delle prossime azioni resta sotto la griglia.
    expect(regione('Prossime azioni senza data').textContent).toContain('Fissare secondo colloquio');

    fireEvent.click(screen.getByRole('button', { name: 'Entrambi' }));
    await attendi();
    expect(griglia.style.gridTemplateColumns).not.toContain('72px');
    expect(blocchi(colonna('2026-11-21'))).toEqual(['10:00–11:00 Cambio gomme']);
  });
});

describe('ora nella finestra Nuovo task e nelle Impostazioni', () => {
  it('l\'ora accanto al giorno, la durata quando c\'è l\'ora; delegato, niente ora', async () => {
    const api = nuovaApi();
    await montaApp();
    fireEvent.click(screen.getByRole('button', { name: 'Nuovo task' }));
    await attendi();
    const finestra = screen.getByRole('dialog', { name: 'Nuovo task' });
    fireEvent.change(within(finestra).getByLabelText('Titolo'), { target: { value: 'Chiamare il fornitore' } });
    expect(within(finestra).queryByLabelText('Durata')).toBeNull();
    fireEvent.change(within(finestra).getByLabelText('Ora (facoltativa)'), { target: { value: '09:30' } });
    fireEvent.change(within(finestra).getByLabelText('Durata'), { target: { value: '60' } });
    fireEvent.change(within(finestra).getByLabelText('Delega a (facoltativa)'), { target: { value: 'Marco' } });
    expect(within(finestra).queryByLabelText('Ora (facoltativa)')).toBeNull();
    fireEvent.change(within(finestra).getByLabelText('Delega a (facoltativa)'), { target: { value: '' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Aggiungi' }));
    await attendi();
    expect(ultima(api)!.corpo).toMatchObject({ titolo: 'Chiamare il fornitore', pianificataIl: OGGI, ora: '09:30', durataMin: 60 });
    expect(screen.getByRole('status').textContent).toContain('aggiunto per oggi alle 9:30');
  });

  it('l\'orario di lavoro si imposta nelle Impostazioni', async () => {
    const api = nuovaApi();
    await montaApp('/impostazioni');
    const dalle = regione('Agenda').querySelector<HTMLInputElement>('#impostazione-lavoroDalle')!;
    expect(dalle.value).toBe('09:00');
    fireEvent.change(dalle, { target: { value: '08:30' } });
    fireEvent.blur(dalle);
    await attendi();
    expect(ultima(api)).toEqual({ metodo: 'PATCH', percorso: '/impostazioni', corpo: { lavoroDalle: '08:30' } });
  });
});

describe('che cosa fa un rilascio nell\'Agenda', () => {
  const card = (dati: Partial<CardAgenda> = {}) => ({
    id: 'a1', titolo: 'Inviare PO', personaId: null, scadenza: null, schedaId: null, pianificataIl: OGGI, prevista: undefined, ricorrenzaId: null,
    tipo: 'pianificata', colore: '#2f68c4', ora: null, durataMin: null, ...dati,
  }) as unknown as CardAgenda;
  const griglia = { dalle: 8, alle: 19 };

  it('da Da collocare nella griglia: l\'ora del punto, 30 minuti', () => {
    expect(decidiRilascioAgenda({ tipo: 'card', riga: card(), giorno: OGGI }, { colonna: OGGI }, 14 * 60 + 15)).toMatchObject({
      chiamata: { tipo: 'orario', id: 'a1', data: OGGI, ora: '14:15', durataMin: 30 }, verso: { data: OGGI, dalle: 855, alle: 885 },
    });
  });

  it('un blocco spostato tiene la durata; nella stessa posizione non cambia niente; di lato cambia giorno', () => {
    const blocco = { tipo: 'card' as const, riga: card({ ora: '10:00', durataMin: 45 }), giorno: OGGI, blocco: { dalle: 600, alle: 645 } };
    expect(decidiRilascioAgenda(blocco, { colonna: OGGI }, 600)).toBeNull();
    expect(decidiRilascioAgenda(blocco, { colonna: OGGI }, 660)!.chiamata).toEqual({ tipo: 'orario', id: 'a1', data: OGGI, ora: '11:00', durataMin: 45 });
    expect(decidiRilascioAgenda(blocco, { colonna: '2026-11-18' }, 600)!.chiamata).toEqual({ tipo: 'orario', id: 'a1', data: '2026-11-18', ora: '10:00', durataMin: 45 });
  });

  it('un blocco su Da collocare del suo giorno perde l\'ora; su un altro giorno senza ora si rinvia', () => {
    const blocco = { tipo: 'card' as const, riga: card({ ora: '10:00', durataMin: 45 }), giorno: OGGI, blocco: { dalle: 600, alle: 645 } };
    expect(decidiRilascioAgenda(blocco, { giorno: OGGI }, null)).toEqual({ chiamata: { tipo: 'togli-ora', id: 'a1' }, verso: { data: OGGI, senzaOra: true }, avviso: null });
    expect(decidiRilascioAgenda(blocco, { giorno: '2026-11-19' }, null)!.chiamata).toEqual({ tipo: 'rinvia', id: 'a1', data: '2026-11-19' });
  });

  it('una prossima azione nella griglia prende giorno e ora; una prevista prima nasce', () => {
    const chip = { tipo: 'chip' as const, riga: { ...card({ pianificataIl: null }), schedaId: 's1' } as unknown as RigaAttivita };
    expect(decidiRilascioAgenda(chip, { colonna: '2026-11-19' }, 9 * 60)!.chiamata).toEqual({ tipo: 'orario', id: 'a1', data: '2026-11-19', ora: '09:00', durataMin: 30 });
    const prevista = card({ id: 'prevista-r1-2026-11-20', ricorrenzaId: 'r1', prevista: { il: '2026-11-20', spostabile: true } });
    expect(decidiRilascioAgenda({ tipo: 'card', riga: prevista, giorno: '2026-11-20' }, { colonna: '2026-11-20' }, 9 * 60)!.chiamata)
      .toEqual({ tipo: 'nasce-con-orario', ricorrenzaId: 'r1', il: '2026-11-20', data: '2026-11-20', ora: '09:00', durataMin: 30 });
    const bloccata = card({ prevista: { il: '2026-11-20', spostabile: false }, ricorrenzaId: 'r1' });
    expect(decidiRilascioAgenda({ tipo: 'card', riga: bloccata, giorno: '2026-11-20' }, { colonna: '2026-11-20' }, 9 * 60)).toBeNull();
  });

  it('oltre la scadenza lo dice; il minuto resta dentro la griglia, al passo', () => {
    expect(decidiRilascioAgenda({ tipo: 'card', riga: card({ scadenza: OGGI }), giorno: OGGI }, { colonna: '2026-11-18' }, 600)!.avviso)
      .toBe('«Inviare PO» ora è oltre la scadenza del mar 17 nov.');
    expect(minutoDiRilascio(7 * 60, 30, griglia)).toBe(8 * 60);
    expect(minutoDiRilascio(18 * 60 + 50, 30, griglia)).toBe(18 * 60 + 30);
    expect(minutoDiRilascio(10 * 60 + 8, 30, griglia)).toBe(10 * 60 + 15);
  });

  it('lo spostamento si vede subito: il blocco lascia il suo posto e compare dove cade', () => {
    const b = { ...card({ ora: '10:00', durataMin: 30 }), dalle: 600, alle: 630, corsia: 0, corsie: 1 } as BloccoAgenda;
    const giorni = [
      { data: OGGI, festa: null, ferie: false, weekend: false, lavorativo: true, liberi: [], blocchi: [b], senzaOra: [], impegni: [], tuttoIlGiorno: [] },
      { data: '2026-11-18', festa: null, ferie: false, weekend: false, lavorativo: true, liberi: [], blocchi: [], senzaOra: [], impegni: [], tuttoIlGiorno: [] },
    ];
    const dopo = conProvvisori(giorni, { a1: { card: b, verso: { data: '2026-11-18', dalle: 660, alle: 690 } } });
    expect(dopo[0].blocchi).toEqual([]);
    expect(dopo[1].blocchi).toMatchObject([{ id: 'a1', ora: '11:00', durataMin: 30, dalle: 660, alle: 690 }]);
    expect(conProvvisori(giorni, { a1: { card: b, verso: { data: OGGI, senzaOra: true } } })[0].senzaOra).toMatchObject([{ id: 'a1', ora: null }]);
  });
});

describe('impegni di Outlook nell\'Agenda', () => {
  const ora = (o: string, giorno = OGGI) => `${giorno}T${o}:00+01:00`;
  /** La mattina del mockup, il 17 novembre: impegni veri e due attività, una sopra lo Status Update Review. */
  function conImpegni() {
    const api = nuovaApi();
    api.persona('Donata Gatti', ['donata.gatti@nord.example']);
    api.impegno({ id: 'stand', inizio: ora('09:00'), fine: ora('09:15'), oggetto: 'Stand up meeting - Sprint 1A', stato: 'provvisorio' });
    api.impegno({ id: 'corso', inizio: ora('10:00'), fine: ora('13:00'), oggetto: 'Corso NIS2', luogo: 'Google Meet', organizzatore: 'francesco@formazione.example' });
    api.impegno({ id: 'spec', inizio: ora('15:30'), fine: ora('16:30'), oggetto: 'Spec - nuova metodologia', organizzatore: 'Donata.gatti@nord.example' });
    api.impegno({ id: 'avt', inizio: ora('15:30'), fine: ora('16:30'), oggetto: 'AVT', stato: 'provvisorio', luogo: 'Riunione Microsoft Teams' });
    api.impegno({ id: 'status', inizio: ora('17:15'), fine: ora('18:00'), oggetto: 'Status Update Review', organizzatore: 'fabrizio@prova.it' });
    api.impegno({ id: 'vet', inizio: ora('14:00'), fine: ora('14:30'), oggetto: 'Veterinario', categorie: ['Personale'] });
    api.impegno({ id: 'annullato', inizio: ora('11:00'), fine: ora('12:00'), oggetto: 'Annullato', annullato: true });
    api.att({ titolo: 'Rivedere il lavoro di Gianni', pianificataIl: OGGI, ora: '16:30', durataMin: 60 });
    api.att({ titolo: 'Inviare PO firmato', pianificataIl: OGGI, ora: '13:00', durataMin: 30 });
    window.localStorage.setItem('varde-modo-oggi', 'agenda');
    return api;
  }
  const impegniIn = (el: HTMLElement) => [...el.querySelectorAll('.agenda-colonna > .impegno')].map((i) => i.getAttribute('aria-label'));

  it('grigi e in sola lettura; i provvisori tratteggiati; l\'attività che copre un impegno lo dice; i personali solo col filtro', async () => {
    conImpegni();
    await montaApp();
    const griglia = regione(/^Agenda di /);
    expect(impegniIn(griglia)).toEqual([
      'Impegno di Outlook: 9:00–9:15 Stand up meeting - Sprint 1A', 'Impegno di Outlook: 10:00–13:00 Corso NIS2',
      'Impegno di Outlook: 15:30–16:30 AVT', 'Impegno di Outlook: 15:30–16:30 Spec - nuova metodologia', 'Impegno di Outlook: 17:15–18:00 Status Update Review',
    ]);
    expect(griglia.querySelector('.impegno')!.className).toBe('impegno provvisorio corto');
    expect(griglia.querySelector('.impegno.corto')!.textContent).toBe('9:00 Stand up meeting - Sprint 1A');
    // Le attività stanno sopra: quella delle 16:30 copre lo Status Update Review e lo dice.
    const gl = [...griglia.querySelectorAll<HTMLElement>('.blocco')].find((b) => b.textContent!.includes('Gianni'))!;
    expect(gl.className).toContain('sopra-impegno');
    expect(gl.textContent).toContain('si sovrappone a «Status Update Review»');
    expect(gl.style.left).toBe('calc(30% + 3px)');
    const po = [...griglia.querySelectorAll<HTMLElement>('.blocco')].find((b) => b.textContent!.includes('Inviare PO'))!;
    expect(po.className).not.toContain('sopra-impegno');
    // Il veterinario è personale: non si vede nel Lavoro, ma occupa le fasce.
    const prima = liberi();
    expect(prima).toEqual(['13:30–14:00', '14:30–15:30']);
    fireEvent.click(screen.getByRole('button', { name: 'Entrambi' }));
    await attendi();
    expect(impegniIn(regione(/^Agenda di /))).toContain('Impegno di Outlook: 14:00–14:30 Veterinario');
    expect(regione(/^Agenda di /).querySelector('.impegno.personale')).toBeTruthy();
    expect(liberi()).toEqual(prima);
  });

  it('un clic apre il riquadro: quando, dove, chi organizza, stato, gli altri nello stesso orario, sola lettura', async () => {
    conImpegni();
    await montaApp();
    fireEvent.click(screen.getByRole('button', { name: 'Impegno di Outlook: 15:30–16:30 AVT' }));
    const riquadro = screen.getByRole('dialog', { name: 'Impegno di Outlook: AVT' });
    const righe = [...riquadro.querySelectorAll('dt')].map((dt) => `${dt.textContent}: ${dt.nextElementSibling!.textContent}`);
    expect(righe).toEqual([
      'Quando: martedì 17 novembre, 15:30–16:30', 'Dove: Riunione Microsoft Teams', 'Organizza: non indicato',
      'Stato: provvisorio · in forse, o non hai ancora risposto',
    ]);
    expect(riquadro.textContent).toContain('Nello stesso orario: Spec - nuova metodologia');
    expect(riquadro.textContent).toContain('In sola lettura. Si accetta, si sposta o si cancella in Outlook; Varde lo vede al giro successivo, entro 15 minuti.');
    // L'unico comando, oltre alla ✕, è «Togli dall'Agenda…», e solo perché l'impegno è provvisorio.
    const comandi = (el: HTMLElement) => within(el).queryAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent);
    expect(comandi(riquadro)).toEqual(['Chiudi', 'Togli dall\'Agenda…']);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();

    // Chi organizza: una persona nota per nome, Fabrizio come «tu».
    fireEvent.click(screen.getByRole('button', { name: 'Impegno di Outlook: 15:30–16:30 Spec - nuova metodologia' }));
    expect(screen.getByRole('dialog').textContent).toContain('OrganizzaDonata Gatti');
    expect(comandi(screen.getByRole('dialog'))).toEqual(['Chiudi']);
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Chiudi' }));
    fireEvent.click(screen.getByRole('button', { name: 'Impegno di Outlook: 17:15–18:00 Status Update Review' }));
    expect(screen.getByRole('dialog').textContent).toContain('Organizzatu');
  });

  it('un impegno provvisorio si toglie dall\'Agenda dopo la conferma, e torna con «Rimetti» dalle Impostazioni', async () => {
    const api = conImpegni();
    await montaApp();
    const prima = liberi();
    fireEvent.click(screen.getByRole('button', { name: 'Impegno di Outlook: 15:30–16:30 AVT' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Impegno di Outlook: AVT' })).getByRole('button', { name: 'Togli dall\'Agenda…' }));
    // Il riquadro lascia il posto alla finestra, che dice che cosa cambia e che in Outlook non cambia niente.
    expect(screen.queryByRole('dialog', { name: 'Impegno di Outlook: AVT' })).toBeNull();
    const finestra = screen.getByRole('dialog', { name: 'Togli l\'impegno dall\'Agenda' });
    expect(finestra.textContent).toContain('L\'impegno di martedì 17 novembre, 15:30–16:30 sparisce dall\'Agenda e non occupa più le fasce libere.');
    expect(finestra.textContent).toContain('In Outlook l\'impegno resta com\'è. Se lo accetti in Outlook, torna da solo nell\'Agenda.');
    // Annulla non cambia niente.
    fireEvent.click(within(finestra).getByRole('button', { name: 'Annulla' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(api.scritture()).toEqual([]);

    fireEvent.click(screen.getByRole('button', { name: 'Impegno di Outlook: 15:30–16:30 AVT' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Togli dall\'Agenda…' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Togli l\'impegno dall\'Agenda' })).getByRole('button', { name: 'Togli dall\'Agenda' }));
    await attendi();
    expect(ultima(api)).toEqual({ metodo: 'POST', percorso: '/impegni/togli', corpo: { id: 'avt' } });
    expect(impegniIn(regione(/^Agenda di /))).not.toContain('Impegno di Outlook: 15:30–16:30 AVT');
    // Lo Spec delle 15:30 resta: la fascia non si libera.
    expect(liberi()).toEqual(prima);

    // In Impostazioni l'impegno tolto ha «Rimetti».
    await montaApp('/impostazioni');
    const tolti = regione('Impegni tolti dall\'Agenda');
    expect(tolti.querySelector('li')!.textContent).toBe('AVT martedì 17 novembre, 15:30–16:30Rimetti');
    fireEvent.click(within(tolti).getByRole('button', { name: 'Rimetti' }));
    await attendi();
    expect(ultima(api)).toEqual({ metodo: 'POST', percorso: '/impegni/rimetti', corpo: { id: 'avt' } });
    expect(screen.queryByRole('region', { name: 'Impegni tolti dall\'Agenda' })).toBeNull();
  });

  it('senza impegni tolti, Impostazioni non ha la sezione', async () => {
    conImpegni();
    await montaApp('/impostazioni');
    expect(regione('Agenda')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Impegni tolti dall\'Agenda' })).toBeNull();
  });

  it('lo stato del calendario: non collegato, aggiornato, o l\'avviso se è vecchio', async () => {
    const api = conImpegni();
    await montaApp();
    expect(document.querySelector('.stato-outlook')!.textContent).toBe('Calendario di Outlook non collegato');
    api.calendario.stato = { generato: '2026-11-17T09:15:00Z', ricevuto: '2026-11-17T09:16:00Z' };
    fireEvent.click(screen.getByRole('button', { name: 'Elenco' }));
    await attendi();
    fireEvent.click(screen.getByRole('button', { name: 'Agenda' }));
    await attendi();
    expect(document.querySelector('.stato-outlook')!.textContent).toBe('Outlook · aggiornato alle 10:15');
    api.calendario.stato = { generato: '2026-11-16T17:40:00Z', ricevuto: '2026-11-16T17:41:00Z' };
    fireEvent.click(screen.getByRole('button', { name: 'Elenco' }));
    await attendi();
    fireEvent.click(screen.getByRole('button', { name: 'Agenda' }));
    await attendi();
    const avviso = document.querySelector('.stato-outlook')!;
    expect(avviso.getAttribute('role')).toBe('status');
    expect(avviso.textContent).toBe('Calendario di Outlook aggiornato alle 18:40 di ieri. Gli impegni potrebbero essere cambiati.');
    expect(avviso.className).toBe('stato-outlook vecchio');
    // Gli impegni restano visibili.
    expect(impegniIn(regione(/^Agenda di /))).toHaveLength(5);
  });

  it('Settimana: gli impegni nei loro giorni, quelli di tutto il giorno nella fascia sopra', async () => {
    const api = nuovaApi();
    api.impegno({ id: 'sede', inizio: ora('09:00', '2026-11-18'), fine: ora('13:00', '2026-11-18'), oggetto: 'Sede - Ritirare Tesserino' });
    api.impegno({ id: 'ferie', inizio: ora('00:00', '2026-11-19'), fine: ora('00:00', '2026-11-20'), tuttoIlGiorno: true, oggetto: 'Fiera', stato: 'fuori_sede' });
    window.localStorage.setItem('varde-modo-settimana', 'agenda');
    await montaApp('/settimana');
    const settimana = regione('Agenda della settimana');
    expect(impegniIn(settimana.querySelector<HTMLElement>('[data-colonna="2026-11-18"]')!)).toEqual(['Impegno di Outlook: 9:00–13:00 Sede - Ritirare Tesserino']);
    const tutto = screen.getByRole('group', { name: 'Tutto il giorno, Giovedì 19 novembre' });
    expect(within(tutto).getByRole('button', { name: 'Impegno di Outlook, tutto il giorno: Fiera' })).toBeTruthy();
    // Un impegno di tutto il giorno fuori sede occupa la giornata: niente fasce libere.
    expect(settimana.querySelector('[data-colonna="2026-11-19"]')!.querySelectorAll('.fascia-libera')).toHaveLength(0);
    fireEvent.click(within(tutto).getByRole('button'));
    expect(screen.getByRole('dialog').textContent).toContain('Quandogiovedì 19 novembre, tutto il giorno');
    expect(screen.getByRole('dialog').textContent).toContain('Statofuori sede');
  });
});
