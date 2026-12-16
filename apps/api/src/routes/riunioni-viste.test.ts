// La pagina Riunioni con le viste Elenco e Per Area, sul database vero (`varde_test`). Venerdì 27
// novembre 2026, le 10 a Roma. Specifica: docs/specifica-riunioni-viste.md.
import { describe, it, expect } from 'vitest';
import { TOKEN_GIRO } from '../test/accesso';
import { provaSulDb } from '../test/prova';

const t = provaSulDb('2026-11-27T09:00:00Z');
const CLAUDE = { 'x-servizio-client-id': TOKEN_GIRO };

const riunione = (chiave: string, titolo: string, data: string, altro: Record<string, unknown> = {}) => t.chiama('POST', '/ingresso/riunione', {
  contesto: 'lavoro', chiave, titolo, data, resoconto: `<p>${titolo}: si parla di turni.</p>`, ...altro,
}, 200, CLAUDE);

describe('colore delle Aree', () => {
  it('un\'Area nuova prende il colore successivo della tavolozza; il colore si cambia', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const alfa = (await t.chiama('POST', '/aree', { contesto: 'lavoro', nome: 'Alfa' })).id;
    await t.chiama('POST', '/aree', { contesto: 'lavoro', nome: 'AVT' });
    await t.chiama('POST', '/aree', { contesto: 'personale', nome: 'Casa' });
    const aree = await t.chiama('GET', '/aree?contesto=lavoro');
    expect(aree.map((a: { nome: string; colore: string }) => [a.nome, a.colore])).toEqual([['Alfa', '#2f68c4'], ['AVT', '#15803d']]);
    expect((await t.chiama('GET', '/aree?contesto=personale'))[0].colore).toBe('#2f68c4');
    await t.chiama('PATCH', `/aree/${alfa}`, { colore: '#0E7490' });
    expect((await t.chiama('GET', '/aree?contesto=lavoro'))[0]).toMatchObject({ nome: 'Alfa', colore: '#0e7490' });
    await t.chiama('PATCH', `/aree/${alfa}`, { colore: 'teal' }, 400);
    await t.chiama('PATCH', `/aree/${alfa}`, {}, 400);
  });
});

describe('vista Elenco', () => {
  it('righe con titolo corto, temi, colore e giorno; pulsanti delle Aree con i numeri anche con la ricerca (criteri 1 e 3)', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const alfa = (await t.chiama('POST', '/aree', { contesto: 'lavoro', nome: 'Alfa' })).id;
    await t.chiama('POST', '/aree', { contesto: 'lavoro', nome: 'Senza riunioni' });
    await riunione('a', 'Status Update Review del 25 novembre (proposte di Claude, pilota OpenSpec, stop and go)', '2026-11-25', { area: 'Alfa', ora: '17:00' });
    await riunione('b', 'Dispatching automatico con Alfa', '2026-11-27', { area: 'Alfa', ora: '10:30', resoconto: '<p>Planimetrie e percorsi.</p>' });
    await riunione('c', 'Listino GAIA', '2026-10-30', { importata: true });
    const v = await t.chiama('GET', '/viste/riunioni?contesto=lavoro');
    expect(v.giorni.map((x: { titolo: string; sotto: string | null }) => [x.titolo, x.sotto])).toEqual([
      ['Oggi', 'venerdì 27 novembre'], ['Mercoledì 25', null], ['Venerdì 30 ottobre', null],
    ]);
    expect(v.giorni[1].riunioni[0]).toMatchObject({
      titoloCorto: 'Status Update Review del 25 novembre', temi: ['proposte di Claude', 'pilota OpenSpec', 'stop and go'],
      colore: '#2f68c4', giorno: 'Mercoledì 25', ora: '17:00',
    });
    expect(v.giorni[2].riunioni[0].colore).toBeNull();
    expect(v.aree.map((a: { id: string | null; nome: string; conteggio: number }) => [a.nome, a.conteggio])).toEqual([['Alfa', 2], ['Senza area', 1]]);
    // Con la ricerca e il filtro dell'Area, i numeri dei pulsanti contano la ricerca, non l'Area.
    const cercata = await t.chiama('GET', `/viste/riunioni?contesto=lavoro&area=${alfa}&q=turni`);
    expect(cercata.totale).toBe(1);
    expect(cercata.contiPerArea).toEqual({ [alfa]: 1, senza: 1 });
    // «Senza area».
    const senza = await t.chiama('GET', '/viste/riunioni?contesto=lavoro&area=senza');
    expect(senza.giorni.flatMap((x: { riunioni: Array<{ titolo: string }> }) => x.riunioni.map((r) => r.titolo))).toEqual(['Listino GAIA']);
  });
});

describe('vista Per Area', () => {
  it('un riquadro per Area con riunioni nel periodo, le serie raccolte (criterio 5)', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await t.chiama('POST', '/aree', { contesto: 'lavoro', nome: 'Alfa' });
    await t.chiama('POST', '/aree', { contesto: 'lavoro', nome: 'AVT' });
    await riunione('sur1', 'Status Update Review', '2026-11-24', { area: 'Alfa', serie: 'Status Update Review' });
    await riunione('sur2', 'Status Update Review', '2026-11-25', { area: 'Alfa', serie: 'Status Update Review' });
    await riunione('disp', 'Dispatching automatico (percorsi, supporto)', '2026-11-27', { area: 'Alfa', minuta: '<p>Minuta.</p>' });
    await riunione('vecchia', 'Valutazione infrastruttura', '2026-09-19', { area: 'AVT' });
    const v = await t.chiama('GET', '/viste/riunioni/per-area?contesto=lavoro');
    expect(v.periodo).toBe('30');
    expect(v.riquadri).toHaveLength(1);
    expect(v.riquadri[0]).toMatchObject({ area: { nome: 'Alfa', colore: '#2f68c4' }, ultima: 'oggi', totale: 3 });
    expect(v.riquadri[0].voci).toEqual([
      // Senza partecipanti esterni la minuta non è da inviare (1° dicembre 2026).
      { id: expect.any(String), titoloCorto: 'Dispatching automatico', giorno: 'oggi', posto: null, nuova: true, statoMinuta: 'interna', serie: null },
      { id: expect.any(String), titoloCorto: 'Status Update Review', giorno: 'mer 25', posto: null, nuova: true, statoMinuta: 'assente', serie: { nome: 'Status Update Review', quante: 2 } },
    ]);
    const tutto = await t.chiama('GET', '/viste/riunioni/per-area?contesto=lavoro&periodo=tutto');
    expect(tutto.riquadri.map((r: { area: { nome: string } }) => r.area.nome)).toEqual(['Alfa', 'AVT']);
    expect((await t.chiama('GET', '/viste/riunioni/per-area?contesto=lavoro&periodo=tutto&q=infrastruttura')).riquadri).toHaveLength(1);
    await t.chiama('GET', '/viste/riunioni/per-area?contesto=lavoro&periodo=7', undefined, 400);
  });
});

describe('cose da fare della riunione', () => {
  it('le voci da smistare sono quelle dell\'Inbox; creata l\'attività, la voce passa fra le nate e lascia l\'Inbox', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await t.chiama('POST', '/aree', { contesto: 'lavoro', nome: 'Alfa' });
    const scheda = (await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Dispatching Automatico', area: 'Alfa', colore: '#0e7490' })).id;
    const { id } = await riunione('disp', 'Dispatching automatico con Alfa', '2026-11-27', {
      area: 'Alfa', scheda: 'Dispatching Automatico',
      cose: [{ chiave: 'crono', richiesta: 'Ci mandi il cronoprogramma aggiornato?', da: 'Valentina Candela',
        proposta: { scheda: 'Dispatching Automatico', titolo: 'Aggiornare il cronoprogramma del dispatching', scadenza: '2026-12-04' } }],
    });
    const prima = await t.chiama('GET', `/viste/riunioni/${id}`);
    expect(prima.daSmistare).toHaveLength(1);
    expect(prima.daSmistare[0]).toMatchObject({
      fonte: 'claude', mittenteNome: 'Valentina Candela', richiesta: 'Ci mandi il cronoprogramma aggiornato?',
      propostaTitolo: 'Aggiornare il cronoprogramma del dispatching', propostaScadenza: '2026-12-04',
      proposta: { scheda: { id: scheda, titolo: 'Dispatching Automatico' }, area: null },
    });
    expect(prima.scelte.aree.map((a: { nome: string }) => a.nome)).toEqual(['Alfa']);
    const { creata } = await t.chiama('POST', `/inbox/${prima.daSmistare[0].id}/accetta`);
    expect(creata).toMatchObject({ titolo: 'Aggiornare il cronoprogramma del dispatching', scheda: 'Dispatching Automatico' });
    const dopo = await t.chiama('GET', `/viste/riunioni/${id}`);
    expect(dopo.daSmistare).toEqual([]);
    expect(dopo.nate.map((a: { titolo: string }) => a.titolo)).toEqual(['Aggiornare il cronoprogramma del dispatching']);
    expect((await t.chiama('GET', '/viste/inbox?contesto=lavoro')).totale).toBe(0);
  });
});

describe('fonte Teams', () => {
  it('una riunione arriva da Teams; rimandata con la stessa chiave la fonte si corregge, senza fonte resta', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const fonte = async (id: string) => (await t.chiama('GET', `/viste/riunioni/${id}`)).riunione.fonte;
    const { id } = await riunione('demo', 'Demo della Security Suite con Impulso', '2026-10-12', { fonte: 'nota_vocale' });
    expect(await fonte(id)).toBe('nota_vocale');
    expect(await riunione('demo', 'Demo della Security Suite con Impulso', '2026-10-12', { fonte: 'teams' })).toMatchObject({ esito: 'aggiornata', id });
    expect(await fonte(id)).toBe('teams');
    await riunione('demo', 'Demo della Security Suite con Impulso', '2026-10-12');
    expect(await fonte(id)).toBe('teams');
    const { id: nuova } = await riunione('altra', 'Riunione senza fonte', '2026-11-26');
    expect(await fonte(nuova)).toBe('dixit');
    const errore = await t.chiama('POST', '/ingresso/riunione', { contesto: 'lavoro', chiave: 'x', titolo: 'x', data: '2026-11-26', resoconto: '<p>x</p>', fonte: 'zoom' }, 400, CLAUDE);
    expect(JSON.stringify(errore)).toContain('«teams»');
  });
});
