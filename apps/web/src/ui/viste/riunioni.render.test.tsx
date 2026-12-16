// Montaggio della pagina Riunioni con le viste Elenco e Per Area (0.10.1, specifica del 27 novembre
// 2026, docs/specifica-riunioni-viste.md), con l'API finta. Dal 1° dicembre 2026 (gerarchia) la
// vecchia «scheda» si chiama attività e la vecchia «attività» si chiama task, e le riunioni non stanno
// più nelle attività. Martedì 17 novembre 2026.

import { describe, it, expect, vi } from 'vitest';
import { act, screen, fireEvent, within } from '@testing-library/react';
import { attendi, montaApp, nuovaApi } from '../../test/monta';

const barra = () => screen.getByRole('navigation', { name: 'Navigazione' });
const righe = () => [...document.querySelectorAll('.voce-elenco')] as HTMLAnchorElement[];
const titoli = () => righe().map((r) => r.querySelector('.voce-elenco-titolo')?.textContent);

/** Alfa (con il Progetto Gaia) e AVT; riunioni di oggi, ieri, giovedì 12 e di ottobre, una senza Area. */
function dati() {
  const api = nuovaApi();
  const alfa = api.area('Alfa');
  const avt = api.area('AVT');
  const gaia = api.progetto({ nome: 'Progetto Gaia', areaId: alfa.id });
  const onb = api.scheda({ titolo: 'Onboarding Cleaning', areaId: alfa.id, progettoId: gaia.id });
  const lorenzo = api.persona('Lorenzo Carli');
  // Valentina scrive da un indirizzo di Alfa: è esterna, e il suo nome breve è il cognome.
  const valentina = api.persona('Valentina Candela', ['v.candela@alfa.example']);
  const sur = api.unaSerie({ nome: 'Status Update Review', areaId: alfa.id });
  const oggi = api.riunione({
    titolo: 'Dispatching automatico con Alfa (percorsi sulle planimetrie, supporto a chiamata, riquadro nel SAL)', data: '2026-11-17', ora: '10:30',
    areaId: alfa.id, progettoId: gaia.id, minuta: '<p>Minuta.</p>', partecipanti: [lorenzo.id, valentina.id],
    resoconto: '<h2>Percorsi sulle planimetrie</h2><p>Bastano i DWG.</p>',
  });
  const sur2 = api.riunione({ titolo: 'Status Update Review', data: '2026-11-16', ora: '17:00', areaId: alfa.id, serieId: sur.id, apertaAt: '2026-11-16T18:00:00Z' });
  const sur1 = api.riunione({ titolo: 'Status Update Review', data: '2026-11-12', ora: '17:00', areaId: alfa.id, serieId: sur.id, apertaAt: '2026-11-12T18:00:00Z' });
  const orbis = api.riunione({ titolo: 'Kick-off Orbis con Avialink Servizi', data: '2026-11-12', ora: '11:00', areaId: avt.id, apertaAt: '2026-11-12T18:00:00Z' });
  const listino = api.riunione({ titolo: 'Listino GAIA con l\'AD', data: '2026-10-30', fonte: 'importata', apertaAt: '2026-11-01T08:00:00Z' });
  return { api, alfa, avt, gaia, onb, lorenzo, sur, oggi, sur2, sur1, orbis, listino };
}

describe('vista Elenco', () => {
  it('righe per giorno: barra dell\'Area, titolo corto e ora, partecipanti e stati; niente temi, «importata» né chip dell\'Area (criterio 1)', async () => {
    dati();
    await montaApp();
    fireEvent.click(within(barra()).getByRole('link', { name: 'Riunioni' }));
    await attendi();
    expect(screen.getByRole('navigation', { name: 'Vista delle riunioni' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Elenco' }).getAttribute('aria-current')).toBe('page');
    expect([...document.querySelectorAll('.testa-giorno')].map((h) => h.textContent)).toEqual([
      'Oggi martedì 17 novembre', 'Ieri lunedì 16 novembre', 'Giovedì 12', 'Venerdì 30 ottobre',
    ]);
    expect(titoli()).toEqual(['Dispatching automatico con Alfa', 'Status Update Review', 'Status Update Review', 'Kick-off Orbis con Avialink Servizi', 'Listino GAIA con l\'AD']);
    const prima = righe()[0];
    expect(prima.querySelector('.voce-elenco-ora')?.textContent).toBe('10:30');
    // Dal 1° dicembre 2026: niente riga dei temi; sotto il titolo i partecipanti, poi gli stati.
    expect(prima.querySelector('.voce-elenco-temi')).toBeNull();
    expect(prima.querySelector('.voce-elenco-segni')?.textContent).toBe('con Lorenzo e Candela·nuova·minuta da inviare');
    expect((prima.querySelector('.barra-area') as HTMLElement).style.background).not.toBe('');
    // Senza partecipanti, già aperta e senza minuta, la seconda riga non c'è.
    expect(righe()[1].querySelector('.voce-elenco-segni')).toBeNull();
    // La riunione senza Area ha la barra grigia; l'importata non porta il segno, né ora.
    const ultima = righe()[4];
    expect(ultima.querySelector('.barra-area')?.className).toBe('barra-area senza');
    expect(ultima.querySelector('.voce-elenco-ora')).toBeNull();
    expect(document.querySelector('.elenco-riunioni')?.textContent).not.toContain('importata');
    expect(document.querySelector('.elenco-riunioni .chip')).toBeNull();
  });

  it('un clic apre la riunione a destra senza ricaricare; ↑ e ↓ cambiano riunione; indietro torna alla precedente (criterio 2)', async () => {
    const { oggi, sur2, sur1 } = dati();
    await montaApp('/riunioni');
    const elenco = document.querySelector('.elenco-riunioni');
    fireEvent.click(righe()[1]);
    await attendi();
    expect(window.location.pathname).toBe(`/riunioni/${sur2.id}`);
    expect(document.querySelector('.elenco-riunioni')).toBe(elenco);
    const dettaglio = screen.getByRole('article', { name: 'Status Update Review' });
    expect(within(dettaglio).getByRole('heading', { level: 1, name: 'Status Update Review' })).toBeTruthy();
    expect(righe()[1].getAttribute('aria-current')).toBe('true');
    // Con il fuoco nell'elenco le frecce cambiano riunione.
    fireEvent.keyDown(righe()[1], { key: 'ArrowDown' });
    await attendi();
    expect(window.location.pathname).toBe(`/riunioni/${sur1.id}`);
    expect(document.activeElement).toBe(righe()[2]);
    fireEvent.keyDown(righe()[2], { key: 'ArrowUp' });
    fireEvent.keyDown(righe()[1], { key: 'ArrowUp' });
    await attendi();
    expect(window.location.pathname).toBe(`/riunioni/${oggi.id}`);
    // Il titolo corto nel dettaglio, i temi come chip; aperta, la riunione nuova perde il segno.
    const aperta = screen.getByRole('article', { name: 'Dispatching automatico con Alfa' });
    expect(within(aperta).getByRole('heading', { level: 1 }).textContent).toBe('Dispatching automatico con Alfa');
    expect([...aperta.querySelectorAll('.tema')].map((t) => t.textContent)).toEqual(['percorsi sulle planimetrie', 'supporto a chiamata', 'riquadro nel SAL']);
    await attendi();
    expect(righe()[0].querySelector('.segno-nuova')).toBeNull();
    // Il tasto indietro torna alla riunione aperta con il clic (le frecce sostituiscono l'indirizzo).
    act(() => { window.history.back(); });
    await new Promise((r) => setTimeout(r, 20));
    await attendi();
    expect(window.location.pathname).toBe('/riunioni');
  });

  it('i pulsanti delle Aree filtrano con un clic e contano con la ricerca; il secondo clic sceglie un progetto (criterio 3)', async () => {
    const { api, alfa, gaia } = dati();
    await montaApp('/riunioni');
    const aree = screen.getByRole('group', { name: 'Aree' });
    expect(within(aree).getAllByRole('button').map((b) => b.textContent)).toEqual(['Tutte', 'Alfa3', 'AVT1', 'Senza area1']);
    fireEvent.click(within(aree).getByRole('button', { name: /^Alfa/ }));
    await attendi();
    expect(window.location.search).toBe(`?area=${alfa.id}`);
    expect(api.chiamate.filter((c) => c.percorso.startsWith('/viste/riunioni?')).at(-1)?.percorso).toBe(`/viste/riunioni?contesto=lavoro&area=${alfa.id}`);
    expect(titoli()).toEqual(['Dispatching automatico con Alfa', 'Status Update Review', 'Status Update Review']);
    // La ricerca: i numeri dicono dove guardare, anche fuori dall'Area scelta.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fireEvent.change(screen.getByRole('searchbox', { name: 'Cerca nelle riunioni' }), { target: { value: 'orbis' } });
    await vi.advanceTimersByTimeAsync(300);
    vi.useRealTimers();
    await attendi();
    expect(window.location.search).toBe(`?area=${alfa.id}&q=orbis`);
    expect(within(screen.getByRole('group', { name: 'Aree' })).getAllByRole('button').map((b) => b.textContent)).toEqual(['Tutte', 'Alfa0▾', 'AVT1', 'Senza area0']);
    expect(titoli()).toEqual([]);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Cerca nelle riunioni' }), { target: { value: '' } });
    await new Promise((r) => setTimeout(r, 300));
    await attendi();
    // Secondo clic sull'Area attiva: il menu dei progetti.
    fireEvent.click(within(screen.getByRole('group', { name: 'Aree' })).getByRole('button', { name: /^Alfa/ }));
    const menu = screen.getByRole('menu', { name: 'Progetti di Alfa' });
    fireEvent.click(within(menu).getByRole('menuitemradio', { name: 'Progetto Gaia' }));
    await attendi();
    expect(window.location.search).toBe(`?progetto=${gaia.id}`);
    expect(within(screen.getByRole('group', { name: 'Aree' })).getByRole('button', { name: /Alfa › Progetto Gaia/ }).getAttribute('aria-pressed')).toBe('true');
    expect(titoli()).toEqual(['Dispatching automatico con Alfa']);
    // «Senza area».
    fireEvent.click(within(screen.getByRole('group', { name: 'Aree' })).getByRole('button', { name: /^Senza area/ }));
    await attendi();
    expect(window.location.search).toBe('?area=senza');
    expect(titoli()).toEqual(['Listino GAIA con l\'AD']);
  });

  it('il dettaglio ha la freccia che riporta all\'elenco, nello stesso elenco (criterio 4)', async () => {
    const { sur2 } = dati();
    await montaApp(`/riunioni/${sur2.id}`);
    const elenco = document.querySelector('.elenco-riunioni');
    fireEvent.click(screen.getByRole('button', { name: '‹ Riunioni' }));
    await attendi();
    expect(window.location.pathname).toBe('/riunioni');
    expect(document.querySelector('.dettaglio-riunione')).toBeNull();
    // L'elenco non si è rifatto: resta nella posizione di scorrimento.
    expect(document.querySelector('.elenco-riunioni')).toBe(elenco);
  });

  it('da «Tutte (n)» della pagina del progetto l\'elenco è filtrato sul progetto, e «Tutte» toglie il filtro', async () => {
    const { gaia } = dati();
    await montaApp(`/progetti/${gaia.id}`);
    fireEvent.click(within(screen.getByRole('region', { name: 'Riunioni' })).getByRole('link', { name: 'Tutte (1)' }));
    await attendi();
    expect(window.location.pathname).toBe('/riunioni');
    expect(window.location.search).toBe(`?progetto=${gaia.id}`);
    expect(titoli()).toEqual(['Dispatching automatico con Alfa']);
    const aree = screen.getByRole('group', { name: 'Aree' });
    expect(within(aree).getByRole('button', { name: /Alfa › Progetto Gaia/ }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(within(aree).getByRole('button', { name: 'Tutte' }));
    await attendi();
    expect(titoli()).toHaveLength(5);
  });


  it('Serie e Persona restano menu, e si combinano con le Aree', async () => {
    const { api, sur, lorenzo } = dati();
    await montaApp('/riunioni');
    fireEvent.change(screen.getByRole('combobox', { name: 'Serie' }), { target: { value: sur.id } });
    await attendi();
    expect(titoli()).toEqual(['Status Update Review', 'Status Update Review']);
    fireEvent.change(screen.getByRole('combobox', { name: 'Persona' }), { target: { value: lorenzo.id } });
    await attendi();
    expect(api.chiamate.filter((c) => c.percorso.startsWith('/viste/riunioni?')).at(-1)?.percorso).toBe(`/viste/riunioni?contesto=lavoro&serie=${sur.id}&persona=${lorenzo.id}`);
    expect(screen.getByText('Nessuna riunione con questi filtri.')).toBeTruthy();
  });
});

describe('vista Per Area', () => {
  it('un riquadro per Area con le ultime riunioni, le serie raccolte; «Tutte le N →» e un clic portano all\'Elenco filtrato (criterio 5)', async () => {
    const { api, alfa, avt, orbis } = dati();
    // Una quarta riunione di Alfa, per avere «Tutte le N →».
    api.riunione({ titolo: 'Steering Committee GAIA', data: '2026-11-10', areaId: alfa.id, apertaAt: '2026-11-10T18:00:00Z' });
    await montaApp('/riunioni');
    fireEvent.click(screen.getByRole('link', { name: 'Per Area' }));
    await attendi();
    expect(window.location.search).toBe('?vista=area');
    expect(api.chiamate.at(-1)?.percorso).toBe('/viste/riunioni/per-area?contesto=lavoro&periodo=30');
    const riquadri = [...document.querySelectorAll('.riquadro-area')] as HTMLElement[];
    expect(riquadri.map((r) => r.getAttribute('aria-label'))).toEqual(['Alfa', 'AVT', 'Senza area']);
    const alfaR = riquadri[0];
    expect(alfaR.querySelector('.riquadro-area-testa .conteggio-sezione')?.textContent).toBe('ultima: oggi');
    expect([...alfaR.querySelectorAll('.voce-riquadro')].map((v) => v.textContent)).toEqual([
      'Dispatching automatico con Alfaoggi · Progetto Gaia · nuova · minuta da inviare',
      'Status Update Reviewlun 16 · ↻ Status Update Review, 2 nel periodo',
      'Steering Committee GAIAmar 10',
    ]);
    fireEvent.click(within(alfaR).getByRole('link', { name: 'Tutte le 4 →' }));
    await attendi();
    expect(window.location.search).toBe(`?area=${alfa.id}`);
    expect(screen.getByRole('link', { name: 'Elenco' }).getAttribute('aria-current')).toBe('page');
    // Indietro, e un clic su una riunione: l'Elenco con quella riunione aperta e il filtro dell'Area.
    fireEvent.click(screen.getByRole('link', { name: 'Per Area' }));
    await attendi();
    fireEvent.click(within(screen.getByRole('region', { name: 'AVT' })).getByRole('link', { name: /Kick-off Orbis/ }));
    await attendi();
    expect(window.location.pathname).toBe(`/riunioni/${orbis.id}`);
    expect(window.location.search).toBe(`?area=${avt.id}`);
    expect(screen.getByRole('article', { name: 'Kick-off Orbis con Avialink Servizi' })).toBeTruthy();
  });

  it('il periodo: senza riunioni negli ultimi 30 giorni la pagina lo dice e propone gli ultimi 90', async () => {
    const api = nuovaApi();
    const alfa = api.area('Alfa');
    api.riunione({ titolo: 'Vecchia', data: '2026-09-01', areaId: alfa.id, apertaAt: '2026-09-01T10:00:00Z' });
    await montaApp('/riunioni?vista=area');
    expect(screen.getByText('Nessuna riunione negli ultimi 30 giorni.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ultimi 90 giorni' }));
    await attendi();
    expect(window.location.search).toBe('?vista=area&periodo=90');
    expect((screen.getByRole('combobox', { name: 'Periodo' }) as HTMLSelectElement).value).toBe('90');
    expect(document.querySelectorAll('.riquadro-area')).toHaveLength(1);
  });

  it('la vista scelta si ricorda sul dispositivo (criterio 6)', async () => {
    dati();
    await montaApp('/riunioni');
    fireEvent.click(screen.getByRole('link', { name: 'Per Area' }));
    await attendi();
    expect(window.localStorage.getItem('varde-vista-riunioni')).toBe('area');
    fireEvent.click(within(barra()).getByRole('link', { name: /^Oggi/ }));
    await attendi();
    fireEvent.click(within(barra()).getByRole('link', { name: 'Riunioni' }));
    await attendi();
    expect(screen.getByRole('link', { name: 'Per Area' }).getAttribute('aria-current')).toBe('page');
    expect(document.querySelectorAll('.riquadro-area').length).toBeGreaterThan(0);
  });
});

describe('colore dell\'Area', () => {
  it('«Modifica…» nella pagina dell\'Area cambia il colore con la tavolozza', async () => {
    const { api, alfa } = dati();
    await montaApp(`/area/${alfa.id}`);
    fireEvent.click(screen.getByRole('button', { name: 'Modifica Alfa' }));
    const finestra = screen.getByRole('dialog', { name: 'Modifica l\'Area' });
    fireEvent.click(within(finestra).getByRole('button', { name: 'ottanio' }));
    expect(within(finestra).getByRole('button', { name: 'ottanio' }).getAttribute('aria-pressed')).toBe('true');
    // Il colore si salva con «Salva», insieme al nome.
    expect(api.scritture()).toEqual([]);
    fireEvent.click(within(finestra).getByRole('button', { name: 'Salva' }));
    await attendi();
    expect(api.scritture()).toEqual([{ metodo: 'PATCH', percorso: `/aree/${alfa.id}`, corpo: { colore: '#0e7490' } }]);
    expect(alfa.colore).toBe('#0e7490');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('cose da fare della riunione', () => {
  it('«+ Nuova attività» da una voce della riunione parte dal progetto della riunione, se l\'Area è la sua', async () => {
    const { api, oggi, alfa, gaia } = dati();
    const voce = api.voce({ fonte: 'claude', mittenteNome: 'Valentina Candela', richiesta: 'Serve un piano dei test.', propostaAreaId: alfa.id, riunioneId: oggi.id });
    await montaApp(`/riunioni/${oggi.id}`);
    await attendi();
    fireEvent.click(screen.getByRole('tab', { name: /Cose da fare/ }));
    fireEvent.click(within(screen.getByRole('region', { name: 'Ancora da smistare' })).getByRole('button', { name: 'Aggiungi a un\'attività…' }));
    await attendi();
    const finestra = screen.getByRole('dialog', { name: 'Aggiungi a un\'attività' });
    fireEvent.change(within(finestra).getByLabelText('Attività'), { target: { value: 'nuova' } });
    expect((within(finestra).getByLabelText('Progetto') as HTMLSelectElement).value).toBe(gaia.id);
    fireEvent.change(within(finestra).getByLabelText('Nome dell\'attività'), { target: { value: 'Piano dei test' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Crea attività e task' }));
    await attendi();
    expect(api.scritture().at(-1)).toMatchObject({ percorso: `/inbox/${voce.id}/accetta`, corpo: { nuovaScheda: { titolo: 'Piano dei test' }, areaId: alfa.id, progettoId: gaia.id } });
  });

  it('la voce si smista dalla riunione: «Crea task» la porta fra le nate e la toglie dall\'Inbox', async () => {
    const { api, oggi, onb } = dati();
    api.voce({
      fonte: 'claude', mittenteNome: 'Valentina Candela', richiesta: 'Ci mandi il cronoprogramma aggiornato?',
      propostaTitolo: 'Aggiornare il cronoprogramma del dispatching', propostaSchedaId: onb.id, propostaScadenza: '2026-11-24', riunioneId: oggi.id,
    });
    await montaApp(`/riunioni/${oggi.id}`);
    await attendi();
    fireEvent.click(screen.getByRole('tab', { name: /Cose da fare/ }));
    const smistare = screen.getByRole('region', { name: 'Ancora da smistare' });
    expect(smistare.textContent).toContain('Da: Valentina Candela');
    expect(smistare.textContent).toContain('«Ci mandi il cronoprogramma aggiornato?»');
    expect(smistare.textContent).toContain('nuovo task: «Aggiornare il cronoprogramma del dispatching»');
    expect(smistare.textContent).toContain('scadenza proposta');
    expect(within(smistare).getAllByRole('button').map((b) => b.textContent)).toEqual(['Crea task', 'Aggiungi a un\'attività…', 'Fuori dalle attività', 'Un giorno', 'Scarta']);
    // «Vai all'Inbox» resta, in fondo alla sezione.
    expect(smistare.lastElementChild?.textContent).toBe('Vai all\'Inbox →');
    // «Aggiungi a un'attività…» apre la sua finestra anche da qui.
    fireEvent.click(within(smistare).getByRole('button', { name: 'Aggiungi a un\'attività…' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Aggiungi a un\'attività' })).getByRole('button', { name: 'Annulla' }));

    fireEvent.click(within(smistare).getByRole('button', { name: 'Crea task' }));
    await attendi();
    expect(api.scritture().at(-1)).toMatchObject({ metodo: 'POST', percorso: expect.stringMatching(/^\/inbox\/.+\/accetta$/) });
    expect(screen.queryByRole('region', { name: 'Ancora da smistare' })).toBeNull();
    expect(within(screen.getByRole('region', { name: 'Nate da questa riunione' })).getByRole('button', { name: 'Aggiornare il cronoprogramma del dispatching' })).toBeTruthy();
    const esito = document.querySelector('.esito-inbox') as HTMLElement;
    expect(esito.textContent).toContain('Task creato. «Aggiornare il cronoprogramma del dispatching» è nell\'attività «Onboarding Cleaning», per oggi.');
    fireEvent.click(within(esito).getByRole('button', { name: 'Apri il task' }));
    await attendi();
    expect(screen.getByRole('dialog', { name: 'Aggiornare il cronoprogramma del dispatching' })).toBeTruthy();

    await montaApp('/inbox');
    expect(screen.getAllByText('Niente da smistare. Le mail arrivano col giro della posta, gli appunti dal campo qui sopra.').length).toBeGreaterThan(0);
  });

  it('una riunione da una trascrizione di Teams lo dice', async () => {
    const { api } = dati();
    const r = api.riunione({ titolo: 'Demo della Security Suite con Impulso', data: '2026-10-12', fonte: 'teams' });
    await montaApp(`/riunioni/${r.id}`);
    await attendi();
    expect(document.querySelector('.contenuto-riunione')?.textContent).toContain('Trascrizione di Teams');
  });
});
