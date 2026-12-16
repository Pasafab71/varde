// Montaggio della 0.10.0 (specifica del 27 novembre 2026, progetti e riunioni) con l'API finta: la
// barra laterale ad albero, la pagina del progetto, le finestre con il campo Progetto, la vista
// Riunioni, la pagina della riunione, le riunioni nuove di Oggi e l'Inbox raggruppata. Dal 1° dicembre
// 2026 (gerarchia) la vecchia «scheda» si chiama attività e la vecchia «attività» si chiama task.
// Martedì 17 novembre 2026, il giorno dell'API finta.

import { describe, it, expect, vi } from 'vitest';
import { screen, fireEvent, within } from '@testing-library/react';
import { attendi, montaApp, nuovaApi, OGGI } from '../../test/monta';

const barra = () => screen.getByRole('navigation', { name: 'Navigazione' });
const sezione = (nome: string) => screen.getByRole('region', { name: nome });
const ultima = (api: ReturnType<typeof nuovaApi>) => api.scritture().at(-1);
/** Il percorso in testa alla pagina (nella pagina di un'attività anche il dettaglio del task ha il suo). */
const percorso = () => within(document.querySelector('.testa-livello') as HTMLElement).getByRole('navigation', { name: 'Percorso' }).textContent;

/** La testata di una pagina di livello: il tipo («Progetto», «Attività») e il titolo, che stanno nello stesso h1. */
function testata() {
  const h1 = screen.getByRole('heading', { level: 1 });
  const tipo = h1.querySelector('.etichetta-tipo')?.textContent ?? '';
  return { tipo, titolo: h1.textContent!.slice(tipo.length).trim() };
}

/** Alfa con il Progetto Gaia (un'attività in corso, un task fuori dalle attività) e un'attività fuori dai progetti. */
function dati() {
  const api = nuovaApi();
  const alfa = api.area('Alfa');
  const nimbo = api.area('nimbo');
  const gaia = api.progetto({ nome: 'Progetto Gaia', areaId: alfa.id });
  const manut = api.progetto({ nome: 'Manutenzione', areaId: alfa.id });
  const onb = api.scheda({ titolo: 'Onboarding Cleaning', areaId: alfa.id, progettoId: gaia.id, stato: 'in_corso', colore: '#0369a1' });
  api.att({ titolo: 'Analisi dei turni', schedaId: onb.id, ordine: 0 });
  const cr = api.scheda({ titolo: 'Valutazione CR', areaId: alfa.id });
  const calendario = api.att({ titolo: 'Rispondere sul calendario', areaId: alfa.id, progettoId: gaia.id, pianificataIl: OGGI });
  const lorenzo = api.persona('Lorenzo Carli');
  // Gianni scrive da un indirizzo di Alfa: è esterno, quindi la minuta di una riunione con lui è da inviare.
  const gianni = api.persona('Gianni Fabbri', ['g.fabbri@alfa.example']);
  const serie = api.unaSerie({ nome: 'SAL Progetto Gaia', areaId: alfa.id, progettoId: gaia.id });
  const sal1 = api.riunione({
    titolo: 'SAL Progetto Gaia', data: '2026-11-10', ora: '10:00', areaId: alfa.id, progettoId: gaia.id, serieId: serie.id, apertaAt: '2026-11-10T12:00:00Z',
    partecipanti: [lorenzo.id, gianni.id], minuta: '<p>Minuta del 10.</p>', minutaInviataIl: '2026-11-10',
  });
  const sal2 = api.riunione({
    titolo: 'SAL Progetto Gaia', data: '2026-11-16', ora: '10:00', durataMin: 55, areaId: alfa.id, progettoId: gaia.id, serieId: serie.id,
    partecipanti: [lorenzo.id, gianni.id], resoconto: '<h2>Stato generale</h2><p>I turni di pulizia sono arrivati.</p>',
    minuta: '<h3>Decisioni</h3><ol><li>Regole congelate il 4 dicembre.</li></ol>', riferimento: '~/Documents/Dixit/SAL/Trascrizione.md',
  });
  const piano = api.att({ titolo: 'Mandare ad Alfa il piano dei test', schedaId: onb.id, ordine: 1, riunioneId: sal1.id });
  return { api, alfa, nimbo, gaia, manut, onb, cr, calendario, sal1, sal2, piano, serie, lorenzo };
}

describe('progetti nella barra laterale e nelle Aree', () => {
  it('l\'albero Alfa › Progetto Gaia › Onboarding Cleaning; il progetto parte aperto e il nome apre la sua pagina (criterio 1)', async () => {
    const { gaia } = dati();
    await montaApp();
    const nav = barra();
    // Il numero accanto all'Area conta le attività aperte, anche dei progetti, e i task aperti fuori dalle attività.
    expect(within(nav).getByRole('link', { name: /^Alfa/ }).querySelector('.p')?.textContent).toBe('3');
    const progetto = within(nav).getByRole('link', { name: /^Progetto Gaia/ });
    // Parte aperto, perché ha un'attività in corso; Manutenzione, senza attività, non ha la freccia.
    expect(within(nav).getByRole('button', { name: 'Attività di Progetto Gaia' }).getAttribute('aria-expanded')).toBe('true');
    expect(within(nav).queryByRole('button', { name: 'Attività di Manutenzione' })).toBeNull();
    const scheda = within(nav).getByRole('link', { name: /Onboarding Cleaning/ });
    // L'attività del progetto sta due passi dentro l'Area, quella fuori dai progetti uno.
    expect(scheda.className).toContain('liv-2');
    // Le attività fuori dai progetti vengono dopo i progetti, un passo dentro l'Area.
    const titoli = [...nav.querySelectorAll('.gruppo-schede')][0].textContent;
    expect(titoli!.indexOf('Manutenzione')).toBeLessThan(titoli!.indexOf('Valutazione CR'));
    expect(within(nav).getByRole('link', { name: /Valutazione CR/ }).className).toContain('liv-1');
    fireEvent.click(progetto);
    await attendi();
    expect(window.location.pathname).toBe(`/progetti/${gaia.id}`);
    expect(testata()).toEqual({ tipo: 'Progetto', titolo: 'Progetto Gaia' });
  });

  it('vista Aree: i progetti con le attività aperte, «Su» e «Giù», e «+ Nuovo progetto…»', async () => {
    const { api, alfa, gaia, manut } = dati();
    await montaApp('/aree');
    const area = sezione('Alfa');
    const progetti = within(area).getByRole('list', { name: 'Progetti di Alfa' });
    expect(within(progetti).getAllByRole('listitem').map((r) => r.textContent)).toEqual([
      expect.stringContaining('Progetto Gaia1 attività aperta'), expect.stringContaining('Manutenzione0 attività aperte'),
    ]);
    fireEvent.click(within(area).getByRole('button', { name: 'Sposta Manutenzione su' }));
    await attendi();
    expect(ultima(api)).toMatchObject({ percorso: `/aree/${alfa.id}/progetti/riordina`, corpo: { ids: [manut.id, gaia.id] } });

    fireEvent.click(within(sezione('Alfa')).getByRole('button', { name: 'Nuovo progetto in Alfa' }));
    const finestra = screen.getByRole('dialog', { name: 'Nuovo progetto' });
    expect((within(finestra).getByLabelText('Area') as HTMLSelectElement).value).toBe(alfa.id);
    // Il nome doppio si dice accanto al campo.
    fireEvent.change(within(finestra).getByLabelText('Nome'), { target: { value: 'progetto gaia' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Crea il progetto' }));
    await attendi();
    expect(within(finestra).getByRole('alert').textContent).toBe('C\'è già un progetto «progetto gaia» in quest\'Area.');
    fireEvent.change(within(finestra).getByLabelText('Nome'), { target: { value: 'Stanze & Uffici' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Crea il progetto' }));
    await attendi();
    expect(ultima(api)).toMatchObject({ percorso: '/progetti', corpo: { contesto: 'lavoro', areaId: alfa.id, nome: 'Stanze & Uffici' } });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('pagina dell\'Area: riquadri dei progetti, riunioni, progetti chiusi con «Riapri»', async () => {
    const { api, alfa } = dati();
    const vecchio = api.progetto({ nome: 'Migrazione server', areaId: alfa.id, stato: 'chiuso', chiusoAt: '2026-11-06T10:00:00Z' });
    await montaApp(`/area/${alfa.id}`);
    const progetti = sezione('Progetti');
    // Un riquadro per progetto: in corso, prossimo task e conteggi; il progetto vuoto lo dice.
    const riquadri = [...progetti.querySelectorAll('.card-progetto')].map((c) => c.textContent);
    expect(riquadri).toEqual(['Progetto Gaia1 in corsoProssimo: Analisi dei turni1 attività · 1 task · 2 riunioni', 'ManutenzioneAncora vuoto.']);
    expect(within(progetti).getByRole('link', { name: 'Progetto Gaia' }).getAttribute('href')).toBe(`/progetti/${api.progetti[0].id}`);
    // Le attività fuori dai progetti, le riunioni anche dei progetti.
    expect(within(sezione('Attività fuori dai progetti')).getByRole('link', { name: 'Valutazione CR' })).toBeTruthy();
    expect(within(sezione('Riunioni')).getAllByRole('link', { name: 'SAL Progetto Gaia' })).toHaveLength(2);
    expect(within(sezione('Riunioni')).getByRole('link', { name: 'Tutte le riunioni di Alfa →' }).getAttribute('href')).toBe(`/riunioni?area=${alfa.id}`);
    // I progetti chiusi si vedono dal pulsante nella testata della sezione.
    expect(progetti.textContent).not.toContain('Migrazione server');
    const mostraChiusi = within(progetti).getByRole('button', { name: 'Progetti chiusi (1)' });
    expect(mostraChiusi.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(mostraChiusi);
    expect(mostraChiusi.getAttribute('aria-expanded')).toBe('true');
    expect(progetti.textContent).toContain('chiuso il 6 nov');
    fireEvent.click(within(progetti).getByRole('button', { name: 'Riapri Migrazione server' }));
    await attendi();
    expect(ultima(api)?.percorso).toBe(`/progetti/${vecchio.id}/riapri`);
    expect(within(sezione('Progetti')).queryByRole('button', { name: /^Progetti chiusi/ })).toBeNull();
    expect(within(sezione('Progetti')).getByRole('link', { name: 'Migrazione server' })).toBeTruthy();
  });
});

describe('pagina del progetto', () => {
  it('attività, task del progetto, ricorrenti e riunioni; «Chiudi il progetto…» dice cosa resta, con i numeri (criterio 2)', async () => {
    const { api, gaia, alfa } = dati();
    api.ricorrenza({ titolo: 'Preparare il SAL', areaId: alfa.id, progettoId: gaia.id, giorniSettimana: [2], prossimaIl: '2026-11-24' });
    await montaApp(`/progetti/${gaia.id}`);
    expect(percorso()).toBe('Lavoro›Alfa');
    expect(testata()).toEqual({ tipo: 'Progetto', titolo: 'Progetto Gaia' });
    expect(document.querySelector('.vista-testa .sotto')?.textContent).toBe('1 attività, 1 task, 2 riunioni');
    const attivita = sezione('Attività');
    expect(within(attivita).getByRole('link', { name: 'Onboarding Cleaning' })).toBeTruthy();
    expect(attivita.querySelector('.card-attivita')?.textContent).toBe('Onboarding CleaningIn corsoProssimo: Analisi dei turni0 di 2 · sequenziale');
    expect(within(sezione('Task del progetto')).getByRole('button', { name: 'Rispondere sul calendario' })).toBeTruthy();
    expect(sezione('Ricorrenti').textContent).toContain('ogni martedì · prossima mar 24 nov');
    const riunioni = sezione('Riunioni');
    expect(within(riunioni).getAllByRole('link', { name: 'SAL Progetto Gaia' })).toHaveLength(2);
    expect(within(riunioni).getByRole('link', { name: 'Tutte (2)' }).getAttribute('href')).toBe(`/riunioni?progetto=${gaia.id}`);
    // Nella pagina del progetto le righe delle riunioni non ripetono né l'Area né il progetto.
    expect(within(riunioni).queryByRole('link', { name: 'Alfa' })).toBeNull();
    expect(within(riunioni).queryByRole('link', { name: 'Progetto Gaia' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Chiudi il progetto…' }));
    const finestra = screen.getByRole('dialog', { name: 'Chiudere Progetto Gaia?' });
    expect(finestra.textContent).toContain('Il progetto non si può chiudere: dentro ci sono ancora 1 attività aperta, 1 task e 1 ricorrente attiva. Chiudi o sposta tutto, poi chiudi il progetto.');
    fireEvent.click(within(finestra).getByRole('button', { name: 'Va bene' }));
    expect(api.scritture()).toEqual([]);
  });

  it('un progetto vuoto si chiude dopo la conferma, e la pagina offre «Riapri»', async () => {
    const { api, manut } = dati();
    await montaApp(`/progetti/${manut.id}`);
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi il progetto…' }));
    const finestra = screen.getByRole('dialog', { name: 'Chiudere Manutenzione?' });
    expect(finestra.textContent).toContain('si ritrova nella pagina di Alfa, fra i «Progetti chiusi»');
    fireEvent.click(within(finestra).getByRole('button', { name: 'Chiudi il progetto' }));
    await attendi();
    expect(ultima(api)?.percorso).toBe(`/progetti/${manut.id}/chiudi`);
    expect(screen.getByRole('button', { name: 'Riapri' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Chiudi il progetto…' })).toBeNull();
    expect(within(barra()).queryByRole('link', { name: /^Manutenzione/ })).toBeNull();
  });

  it('«+ Nuova attività» parte con Area e progetto già scelti', async () => {
    const { api, gaia } = dati();
    await montaApp(`/progetti/${gaia.id}`);
    fireEvent.click(screen.getByRole('button', { name: 'Nuova attività in Progetto Gaia' }));
    await attendi();
    const finestra = screen.getByRole('dialog', { name: 'Nuova attività' });
    expect((within(finestra).getByLabelText('Area') as HTMLInputElement).value).toBe('Alfa');
    expect((within(finestra).getByLabelText('Progetto') as HTMLSelectElement).value).toBe(gaia.id);
    fireEvent.change(within(finestra).getByLabelText('Titolo'), { target: { value: 'Forecasting volumi' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Crea l\'attività' }));
    await attendi();
    expect(ultima(api)).toMatchObject({ percorso: '/schede', corpo: { titolo: 'Forecasting volumi', area: 'Alfa', progettoId: gaia.id } });
  });

  it('«Modifica…» cambia nome e scadenza del progetto', async () => {
    const { api, gaia } = dati();
    await montaApp(`/progetti/${gaia.id}`);
    fireEvent.click(screen.getByRole('button', { name: 'Modifica Progetto Gaia' }));
    const finestra = screen.getByRole('dialog', { name: 'Modifica il progetto' });
    expect((within(finestra).getByLabelText('Nome') as HTMLInputElement).value).toBe('Progetto Gaia');
    expect((within(finestra).getByLabelText('Area') as HTMLSelectElement).value).toBe(api.aree[0].id);
    // Senza cartelle nell'Area il campo Cartella non c'è.
    expect(within(finestra).queryByLabelText('Cartella')).toBeNull();
    fireEvent.change(within(finestra).getByLabelText('Nome'), { target: { value: 'GAIA' } });
    fireEvent.change(within(finestra).getByLabelText('Scadenza (facoltativa)'), { target: { value: '2026-12-18' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Salva' }));
    await attendi();
    expect(ultima(api)).toMatchObject({ metodo: 'PATCH', percorso: `/progetti/${gaia.id}`, corpo: { nome: 'GAIA', scadenza: '2026-12-18' } });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(testata()).toEqual({ tipo: 'Progetto', titolo: 'GAIA' });
  });
});

describe('il campo Progetto nelle finestre', () => {
  it('Nuova attività: il campo c\'è solo se l\'Area ha progetti', async () => {
    dati();
    await montaApp();
    fireEvent.click(within(barra()).getByRole('button', { name: '+ Nuova attività' }));
    await attendi();
    const finestra = screen.getByRole('dialog', { name: 'Nuova attività' });
    expect(within(finestra).queryByLabelText('Progetto')).toBeNull();
    fireEvent.change(within(finestra).getByLabelText('Area'), { target: { value: 'alfa' } });
    const menu = within(finestra).getByLabelText('Progetto') as HTMLSelectElement;
    expect([...menu.options].map((o) => o.textContent)).toEqual(['Nessuno', 'Progetto Gaia', 'Manutenzione']);
    fireEvent.change(within(finestra).getByLabelText('Area'), { target: { value: 'nimbo' } });
    expect(within(finestra).queryByLabelText('Progetto')).toBeNull();
  });

  it('Modifica l\'attività: cambiando l\'Area il progetto si svuota, e la riga lo dice (criterio 3)', async () => {
    const { api, onb } = dati();
    await montaApp(`/scheda/${onb.id}`);
    // In alto il percorso, sotto il titolo lo stato e la modalità.
    expect(percorso()).toBe('Lavoro›Alfa›Progetto Gaia');
    expect(testata()).toEqual({ tipo: 'Attività', titolo: 'Onboarding Cleaning' });
    expect(document.querySelector('.vista-testa .sotto')?.textContent).toBe('In corso · sequenziale');
    fireEvent.click(screen.getByRole('button', { name: 'Modifica…' }));
    const finestra = screen.getByRole('dialog', { name: 'Modifica l\'attività' });
    expect((within(finestra).getByLabelText('Progetto') as HTMLSelectElement).value).toBe(api.progetti[0].id);
    fireEvent.change(within(finestra).getByLabelText('Area'), { target: { value: 'nimbo' } });
    expect(within(finestra).getByRole('status').textContent).toBe('«Progetto Gaia» non è di «nimbo»: l\'attività esce dal progetto.');
    fireEvent.click(within(finestra).getByRole('button', { name: 'Salva' }));
    await attendi();
    expect(ultima(api)).toMatchObject({ percorso: `/schede/${onb.id}`, corpo: { area: 'nimbo', progettoId: null } });
    expect(onb.progettoId).toBeNull();
    expect(percorso()).toBe('Lavoro›nimbo');
  });

  it('Nuovo task: il campo «Dove» è l\'albero Area › progetto › attività; dalla pagina del progetto il task nasce nel progetto', async () => {
    const { api, gaia, alfa } = dati();
    await montaApp(`/progetti/${gaia.id}`);
    fireEvent.click(screen.getByRole('button', { name: 'Nuovo task in Progetto Gaia' }));
    await attendi();
    const finestra = screen.getByRole('dialog', { name: 'Nuovo task' });
    const dove = within(finestra).getByLabelText('Dove') as HTMLSelectElement;
    // Si parte dal progetto della pagina.
    expect(dove.value).toBe(`progetto:${gaia.id}`);
    // Un gruppo per Area: «Direttamente in …», i progetti con le loro attività, poi le attività fuori dai progetti.
    expect([...dove.querySelectorAll('optgroup')].map((g) => [g.label, [...g.querySelectorAll('option')].map((o) => o.textContent!.trim())])).toEqual([
      ['Alfa', ['Direttamente in Alfa', 'Progetto Gaia', '● Onboarding Cleaning', 'Manutenzione', '● Valutazione CR']],
      ['nimbo', ['Direttamente in nimbo']],
      ['Senza area', ['Da nessuna parte']],
    ]);
    fireEvent.change(within(finestra).getByLabelText('Titolo'), { target: { value: 'Chiamare Alfa' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Aggiungi' }));
    await attendi();
    expect(ultima(api)).toMatchObject({ percorso: '/attivita', corpo: { titolo: 'Chiamare Alfa', areaId: alfa.id, progettoId: gaia.id, schedaId: null } });
    expect(screen.getByRole('status').textContent).toContain('«Chiamare Alfa» aggiunto per oggi nel progetto «Progetto Gaia».');
  });

  it('dettaglio di un task fuori dalle attività: il campo «Dove» con il percorso, e «Sposta…» lo sposta subito', async () => {
    const { api, calendario, gaia, alfa } = dati();
    await montaApp('/');
    fireEvent.click(within(sezione('Da fare oggi')).getByRole('button', { name: 'Rispondere sul calendario' }));
    await attendi();
    const dettaglio = screen.getByRole('dialog', { name: 'Rispondere sul calendario' });
    // Il percorso è anche il sottotitolo della finestra; i campi Area e Progetto non ci sono più.
    expect(dettaglio.textContent).toContain('Alfa › Progetto Gaia');
    expect(within(dettaglio).queryByLabelText('Progetto')).toBeNull();
    expect(within(dettaglio).queryByLabelText('Area')).toBeNull();
    expect(within(dettaglio).getByText('Dove')).toBeTruthy();
    const briciole = within(dettaglio).getByRole('navigation', { name: 'Percorso' });
    expect(briciole.textContent).toBe('Alfa›Progetto Gaia');
    expect(within(briciole).getByRole('link', { name: 'Progetto Gaia' }).getAttribute('href')).toBe(`/progetti/${gaia.id}`);
    fireEvent.click(within(dettaglio).getByRole('button', { name: 'Sposta…' }));
    const menu = dettaglio.querySelector(`#dettaglio-${calendario.id}-sposta`) as HTMLSelectElement;
    expect(menu.value).toBe(`progetto:${gaia.id}`);
    fireEvent.change(menu, { target: { value: `area:${alfa.id}` } });
    await attendi();
    expect(ultima(api)).toMatchObject({ metodo: 'PATCH', percorso: `/attivita/${calendario.id}`, corpo: { areaId: alfa.id, progettoId: null, schedaId: null } });
    expect(calendario).toMatchObject({ areaId: alfa.id, progettoId: null, schedaId: null });
    expect(within(dettaglio).getByRole('navigation', { name: 'Percorso' }).textContent).toBe('Alfa');
  });

  it('ricorrente: campo Progetto, solo per un\'Area con progetti', async () => {
    const { api, alfa, gaia } = dati();
    await montaApp();
    fireEvent.click(within(barra()).getByRole('button', { name: /Ricorrenti/ }));
    fireEvent.click(within(barra()).getByRole('button', { name: '+ Nuova ricorrente' }));
    await attendi();
    const finestra = screen.getByRole('dialog', { name: 'Nuova ricorrente' });
    expect(within(finestra).queryByLabelText('Progetto')).toBeNull();
    fireEvent.change(within(finestra).getByLabelText('Area'), { target: { value: alfa.id } });
    fireEvent.change(within(finestra).getByLabelText('Progetto'), { target: { value: gaia.id } });
    fireEvent.change(within(finestra).getByLabelText('Che cosa'), { target: { value: 'Preparare il SAL' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Crea' }));
    await attendi();
    expect(ultima(api)).toMatchObject({ percorso: '/ricorrenze', corpo: { areaId: alfa.id, progettoId: gaia.id } });
  });

  it('Tutti i task: il menu «Area o progetto» ha i progetti rientrati sotto la loro Area', async () => {
    const { api, gaia } = dati();
    await montaApp('/tutte');
    const menu = screen.getByRole('combobox', { name: 'Area o progetto:' }) as HTMLSelectElement;
    expect([...menu.options].map((o) => o.textContent)).toEqual(['tutte', 'Alfa', '   Progetto Gaia', '   Manutenzione', 'nimbo']);
    fireEvent.change(menu, { target: { value: `p:${gaia.id}` } });
    await attendi();
    expect(api.chiamate.at(-1)?.percorso).toBe(`/viste/tutte?contesto=lavoro&progetto=${gaia.id}`);
    expect([...document.querySelectorAll('.tabella .riga-titolo')].map((b) => b.textContent).sort()).toEqual(['Analisi dei turni', 'Rispondere sul calendario']);
  });
});

describe('riunioni', () => {
  // La vista Riunioni (Elenco e Per Area, 0.10.1) ha i suoi test in riunioni.render.test.tsx.

  it('pagina della riunione: testata con il percorso, serie, tre schede; aperta esce dalle riunioni nuove (criterio 5)', async () => {
    const { sal1, sal2, gaia } = dati();
    await montaApp('/');
    const nuove = sezione('Riunioni nuove');
    expect(nuove.textContent).toContain('SAL Progetto Gaia');
    expect(nuove.textContent).toContain('minuta da inviare');
    fireEvent.click(within(nuove).getByRole('link', { name: /SAL Progetto Gaia/ }));
    await attendi();
    expect(window.location.pathname).toBe(`/riunioni/${sal2.id}`);
    // In testata il percorso, con il contesto davanti; ogni pezzo porta alla sua pagina.
    const briciole = within(document.querySelector('.testa-riunione') as HTMLElement).getByRole('navigation', { name: 'Percorso' });
    expect(briciole.textContent).toBe('Lavoro›Alfa›Progetto Gaia');
    expect(within(briciole).getByRole('link', { name: 'Progetto Gaia' }).getAttribute('href')).toBe(`/progetti/${gaia.id}`);
    expect(screen.getByText('Lunedì 16 novembre 2026 · 10:00 · 55 min · Dixit')).toBeTruthy();
    expect(screen.getByRole('link', { name: '‹ 10 nov' }).getAttribute('href')).toBe(`/riunioni/${sal1.id}`);
    expect(screen.getByText('successiva ›')).toBeTruthy();
    expect(screen.getByText('Partecipanti: Lorenzo Carli, Gianni Fabbri')).toBeTruthy();
    // Si apre sulla minuta (1° dicembre 2026), la prima delle tre schede; il resoconto è la seconda.
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Minutada inviare', 'Resoconto', 'Cose da fare']);
    expect(screen.getByRole('tab', { name: /Minuta/ }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel').querySelector('h3')?.textContent).toBe('Decisioni');
    // Il percorso della trascrizione non si mostra più.
    expect(screen.queryByRole('button', { name: /Copia il percorso/ })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Resoconto' }));
    expect(screen.getByRole('tabpanel').querySelector('h2')?.textContent).toBe('Stato generale');
    // Aperta, non è più nuova.
    expect(sal2.apertaAt).not.toBeNull();
    fireEvent.click(within(barra()).getByRole('link', { name: /^Oggi/ }));
    await attendi();
    expect(screen.queryByRole('region', { name: 'Riunioni nuove' })).toBeNull();
  });

  it('minuta: «Copia per la mail» copia HTML e testo semplice; «Segna come inviata» e «Annulla»; «Modifica» salva sul posto', async () => {
    const { api, sal2 } = dati();
    const scritti: Array<Record<string, Blob>> = [];
    class ClipboardItemFinto { constructor(public dati: Record<string, Blob>) { scritti.push(dati); } }
    vi.stubGlobal('ClipboardItem', ClipboardItemFinto);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { write: vi.fn(async () => {}), writeText: vi.fn(async () => {}) } });
    await montaApp(`/riunioni/${sal2.id}`);
    fireEvent.click(screen.getByRole('tab', { name: /Minuta/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Copia per la mail' }));
    await attendi();
    expect(Object.keys(scritti[0])).toEqual(['text/html', 'text/plain']);
    expect(await scritti[0]['text/html'].text()).toBe('<h3>Decisioni</h3><ol><li>Regole congelate il 4 dicembre.</li></ol>');
    expect(await scritti[0]['text/plain'].text()).toBe('Decisioni\n\n- Regole congelate il 4 dicembre.');
    expect(screen.getByRole('status').textContent).toBe('✓ Minuta copiata');

    fireEvent.click(screen.getByRole('button', { name: 'Segna come inviata' }));
    const finestra = screen.getByRole('dialog', { name: 'Minuta inviata' });
    expect((within(finestra).getByLabelText('Inviata il') as HTMLInputElement).value).toBe(OGGI);
    fireEvent.click(within(finestra).getByRole('button', { name: 'Segna come inviata' }));
    await attendi();
    expect(ultima(api)).toMatchObject({ percorso: `/riunioni/${sal2.id}/minuta-inviata`, corpo: { il: OGGI } });
    expect(document.querySelector('.minuta-inviata')?.textContent).toBe('Inviata il 17 nov · Annulla');
    fireEvent.click(screen.getByRole('button', { name: 'Annulla' }));
    await attendi();
    expect(ultima(api)).toMatchObject({ corpo: { il: null } });

    fireEvent.click(screen.getByRole('button', { name: 'Modifica' }));
    expect(screen.getByRole('toolbar', { name: 'Formato della minuta' })).toBeTruthy();
    const editor = screen.getByRole('textbox', { name: 'Minuta' });
    editor.innerHTML = '<h3>Decisioni</h3><ol><li>Regole congelate il <b>4 dicembre</b>.</li></ol>';
    fireEvent.click(screen.getByRole('button', { name: 'Salva' }));
    await attendi();
    expect(ultima(api)).toMatchObject({ metodo: 'PUT', percorso: `/riunioni/${sal2.id}/minuta` });
    expect(screen.getByText('Modificata a mano: un nuovo invio di Claude non la riscrive.')).toBeTruthy();
  });

  it('una riunione senza minuta lo dice', async () => {
    const { api } = dati();
    const r = api.riunione({ titolo: 'Riunione di area' });
    await montaApp(`/riunioni/${r.id}`);
    fireEvent.click(screen.getByRole('tab', { name: 'Minuta' }));
    expect(screen.getByText('Questa riunione non ha la minuta.')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Cose da fare' }));
    expect(screen.getByText('Nessuna cosa da fare da questa riunione.')).toBeTruthy();
  });

  it('cose da fare: nate da questa riunione, ancora da smistare, ancora aperte dalla precedente (criterio 8)', async () => {
    const { api, sal2, onb } = dati();
    api.att({ titolo: 'Comunicare la data del prototipo', schedaId: onb.id, ordine: 2, riunioneId: sal2.id, pianificataIl: OGGI });
    api.voce({ fonte: 'claude', richiesta: 'Anticipiamo i test di carico?', propostaTitolo: 'Valutare se anticipare i test di carico', propostaSchedaId: onb.id, riunioneId: sal2.id });
    await montaApp(`/riunioni/${sal2.id}`);
    fireEvent.click(screen.getByRole('tab', { name: /Cose da fare/ }));
    expect(within(sezione('Nate da questa riunione')).getByRole('button', { name: 'Comunicare la data del prototipo' })).toBeTruthy();
    const smistare = sezione('Ancora da smistare');
    // Dal 28 novembre 2026 la voce è come in Inbox: la richiesta, la proposta e i comandi.
    expect(smistare.textContent).toContain('«Anticipiamo i test di carico?»');
    // La proposta dice il percorso dell'attività proposta, Area › Progetto › Attività.
    expect(smistare.textContent).toContain('Proposta:Alfa›Progetto Gaia›Onboarding Cleaningnuovo task: «Valutare se anticipare i test di carico»');
    expect(within(smistare).getByRole('link', { name: 'Vai all\'Inbox →' })).toBeTruthy();
    const precedente = sezione('Ancora aperte dalla precedente');
    expect(precedente.textContent).toContain('Ancora aperte dalla precedente · 10 nov');
    expect(within(precedente).getByRole('button', { name: 'Mandare ad Alfa il piano dei test' })).toBeTruthy();
  });

  it('«Modifica…» manda collocazione, serie e partecipanti; «Elimina…» dice cosa si perde e torna a Riunioni', async () => {
    const { api, sal2, alfa, gaia } = dati();
    api.att({ titolo: 'Nata dal SAL', riunioneId: sal2.id, pianificataIl: OGGI });
    await montaApp(`/riunioni/${sal2.id}`);
    fireEvent.click(screen.getByRole('button', { name: 'Modifica…' }));
    let finestra = screen.getByRole('dialog', { name: 'Modifica la riunione' });
    // Dal 1° dicembre 2026 Area, cartella e progetto stanno in un solo menu ad albero, «Dove».
    expect((within(finestra).getByLabelText('Dove') as HTMLSelectElement).value).toBe(`progetto:${gaia.id}`);
    expect(within(finestra).queryByLabelText('Area')).toBeNull();
    expect(within(finestra).queryByLabelText('Progetto')).toBeNull();
    // Le riunioni non stanno nelle attività: il campo Scheda non c'è più.
    expect(within(finestra).queryByLabelText('Scheda')).toBeNull();
    expect(within(finestra).queryByLabelText('Attività')).toBeNull();
    // I partecipanti: si toglie Gianni, si aggiunge una persona nuova; un nome che c'è già non si ripete.
    fireEvent.click(within(finestra).getByRole('button', { name: 'Togli Gianni Fabbri' }));
    const aggiungi = within(finestra).getByLabelText('Partecipanti, in ordine di importanza');
    fireEvent.change(aggiungi, { target: { value: 'Marta Nuova' } });
    expect(finestra.textContent).toContain('«Marta Nuova» non c\'è ancora');
    fireEvent.keyDown(aggiungi, { key: 'Enter' });
    fireEvent.change(aggiungi, { target: { value: 'lorenzo carli' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Aggiungi' }));
    expect([...finestra.querySelectorAll('.nome-partecipante')].map((n) => n.textContent)).toEqual(['Lorenzo Carli', 'Marta Nuova']);
    // Le frecce riordinano: chi sta in cima è il principale.
    fireEvent.click(within(finestra).getByRole('button', { name: 'Su: Marta Nuova' }));
    expect([...finestra.querySelectorAll('.nome-partecipante')].map((n) => n.textContent)).toEqual(['Marta Nuova', 'Lorenzo Carli']);
    fireEvent.click(within(finestra).getByRole('button', { name: 'Giù: Marta Nuova' }));
    fireEvent.change(within(finestra).getByLabelText('Serie (facoltativa)'), { target: { value: 'SAL settimanale' } });
    fireEvent.click(within(finestra).getByRole('button', { name: 'Salva' }));
    await attendi();
    expect(ultima(api)).toMatchObject({
      metodo: 'PATCH', percorso: `/riunioni/${sal2.id}`,
      corpo: { areaId: alfa.id, cartellaId: null, progettoId: gaia.id, serie: 'SAL settimanale', partecipanti: ['Lorenzo Carli', 'Marta Nuova'] },
    });
    expect(ultima(api)?.corpo).not.toHaveProperty('schedaId');
    expect(screen.getByText('Partecipanti: Lorenzo Carli, Marta Nuova')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Elimina…' }));
    finestra = screen.getByRole('dialog', { name: 'Elimina la riunione' });
    expect(finestra.textContent).toContain('Il task nato dalla riunione resta, senza il collegamento alla riunione.');
    fireEvent.click(within(finestra).getByRole('button', { name: 'Elimina la riunione' }));
    await attendi();
    expect(ultima(api)).toMatchObject({ metodo: 'DELETE', percorso: `/riunioni/${sal2.id}` });
    expect(window.location.pathname).toBe('/riunioni');
  });

  it('dettaglio di un task nato da una riunione: il riquadro «Dalla riunione», cliccabile', async () => {
    const { api, sal2 } = dati();
    const v = api.voce({ fonte: 'claude', richiesta: 'La data ad Alfa la comunichi tu?', mittenteNome: 'Gianni Fabbri', propostaTitolo: 'Comunicare la data', riunioneId: sal2.id });
    await montaApp('/inbox');
    const gruppo = screen.getByRole('region', { name: 'Dalla riunione SAL Progetto Gaia' });
    expect(gruppo.textContent).toContain('SAL Progetto Gaia · lun 16 nov');
    expect(within(gruppo).getByText('Progetto Gaia')).toBeTruthy();
    fireEvent.click(within(gruppo).getByRole('button', { name: 'Crea task' }));
    await attendi();
    expect(api.attivita.at(-1)?.riunioneId).toBe(sal2.id);
    expect(screen.queryByRole('region', { name: 'Dalla riunione SAL Progetto Gaia' })).toBeNull();
    expect(v.stato).toBe('smistata');
    fireEvent.click(screen.getByRole('button', { name: 'Apri il task' }));
    await attendi();
    const blocco = screen.getByRole('region', { name: 'Dalla riunione' });
    expect(blocco.textContent).toContain('Da: Gianni Fabbri');
    expect(blocco.textContent).toContain('«La data ad Alfa la comunichi tu?»');
    fireEvent.click(within(blocco).getByRole('link', { name: 'SAL Progetto Gaia · lun 16 nov' }));
    await attendi();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(window.location.pathname).toBe(`/riunioni/${sal2.id}`);
  });
});

describe('Inbox raggruppata e posta ridotta', () => {
  it('le voci della stessa riunione insieme, nella posizione della più vecchia; «Apri il resoconto»; il motivo in grigio', async () => {
    const { api, sal2 } = dati();
    api.voce({ richiesta: 'Prima mail', oggetto: 'Prima', creataAt: `${OGGI}T07:00:00Z` });
    api.voce({ fonte: 'claude', richiesta: 'Prima cosa del SAL', riunioneId: sal2.id, creataAt: `${OGGI}T07:10:00Z` });
    api.voce({ richiesta: 'Mi mandi il listino?', oggetto: 'Listino', motivo: 'Ti chiede una risposta da due giorni lavorativi', creataAt: `${OGGI}T07:20:00Z` });
    api.voce({ fonte: 'claude', richiesta: 'Seconda cosa del SAL', riunioneId: sal2.id, creataAt: `${OGGI}T07:30:00Z` });
    await montaApp('/inbox');
    const ordine = [...document.querySelectorAll('.vista-corpo > article, .vista-corpo > .gruppo-riunione')].map((el) => el.getAttribute('aria-label'));
    expect(ordine).toEqual(['Prima', 'Dalla riunione SAL Progetto Gaia', 'Listino']);
    const gruppo = screen.getByRole('region', { name: 'Dalla riunione SAL Progetto Gaia' });
    expect(within(gruppo).getAllByRole('article').map((a) => a.querySelector('.citazione')?.textContent)).toEqual(['«Prima cosa del SAL»', '«Seconda cosa del SAL»']);
    // Le voci di Claude senza oggetto non hanno la riga «Oggetto:».
    expect(gruppo.textContent).not.toContain('Oggetto:');
    expect(screen.getByText('Ti chiede una risposta da due giorni lavorativi').className).toBe('motivo');
    fireEvent.click(within(gruppo).getByRole('button', { name: 'Apri il resoconto' }));
    await attendi();
    expect(window.location.pathname).toBe(`/riunioni/${sal2.id}`);
  });
});
