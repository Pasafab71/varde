// Progetti, riunioni e posta ridotta sul database vero (`varde_test`). Venerdì 27 novembre 2026, le 10
// a Roma. I criteri di accettazione della specifica (docs/specifica-progetti-riunioni.md) che passano
// dall'API: progetti nella barra, chiusura, cambio d'Area, ingresso delle riunioni, riunioni nuove,
// minuta modificata, serie, ricerca, importazione, esiti della posta.
import { describe, it, expect } from 'vitest';
import { TOKEN_GIRO } from '../test/accesso';
import { provaSulDb, titoli } from '../test/prova';

const t = provaSulDb('2026-11-27T09:00:00Z');
const CLAUDE = { 'x-servizio-client-id': TOKEN_GIRO };

/** Alfa con il Progetto Gaia e la scheda «Onboarding Cleaning» in corso dentro. */
async function alfaConGaia() {
  const alfa = (await t.chiama('POST', '/aree', { contesto: 'lavoro', nome: 'Alfa' })).id as string;
  const gaia = (await t.chiama('POST', '/progetti', { contesto: 'lavoro', areaId: alfa, nome: 'Progetto Gaia' })).id as string;
  const onb = (await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Onboarding Cleaning', area: 'Alfa', progettoId: gaia, colore: '#0ea5e9' })).id as string;
  await t.chiama('POST', `/schede/${onb}/stato`, { stato: 'in_corso' });
  return { alfa, gaia, onb };
}

/** Una riunione come la manda Claude. */
const salGaia = (modifiche: Record<string, unknown> = {}) => ({
  contesto: 'lavoro', chiave: 'dixit/2026-11-25 SAL Progetto Gaia', titolo: 'SAL Progetto Gaia',
  data: '2026-11-25', ora: '10:00', durataMin: 55, fonte: 'dixit',
  area: 'Alfa', progetto: 'Progetto Gaia', scheda: null, serie: 'SAL Progetto Gaia',
  partecipanti: ['Lorenzo Carli', 'Gianni Fabbri', 'Donata Gatti'],
  resoconto: '<h2>Stato generale</h2><p>La fase 3 procede; i dati dei turni di pulizia sono arrivati il 23.</p><script>alert(1)</script>',
  minuta: '<h3>Decisioni</h3><ol><li>Le regole si congelano il 4 dicembre.</li></ol>',
  riferimento: '~/Documents/Dixit/2026-11-25 SAL Progetto Gaia/Trascrizione.md',
  cose: [
    { chiave: 'sal-25-1', richiesta: 'La data del prototipo ad Alfa la comunichi tu?', da: 'Gianni Fabbri', proposta: { scheda: 'Onboarding Cleaning', titolo: 'Comunicare ad Alfa la data del prototipo', scadenza: '2026-11-27' } },
    { chiave: 'sal-25-2', richiesta: 'Valutiamo se anticipare i test di carico.', da: 'Donata Gatti', proposta: { area: 'Alfa', titolo: 'Valutare se anticipare i test di carico' } },
    { chiave: 'sal-25-3', richiesta: 'Mi mandi il piano ferie?', da: 'Donata Gatti', proposta: { titolo: 'Piano ferie' } },
  ],
  ...modifiche,
});

describe('progetti', () => {
  it('Alfa › Progetto Gaia › Onboarding Cleaning nella barra; il progetto parte aperto (criterio 1)', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { gaia, onb } = await alfaConGaia();
    await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Valutazione CR', area: 'Alfa', colore: '#f43f5e' });
    const alfa = (await t.chiama('GET', '/viste/barra?contesto=lavoro')).gruppi[0];
    expect(alfa.area.nome).toBe('Alfa');
    expect(alfa.progetti).toEqual([{ id: gaia, nome: 'Progetto Gaia', aperto: true, conteggio: 1, schede: [expect.objectContaining({ id: onb, titolo: 'Onboarding Cleaning', inCorso: true })] }]);
    expect(titoli(alfa.schede)).toEqual(['Valutazione CR']);
    expect(alfa).toMatchObject({ totale: 2, aperto: true });
    // La testata della scheda porta il progetto.
    expect((await t.chiama('GET', `/schede/${onb}`)).progetto).toEqual({ id: gaia, nome: 'Progetto Gaia' });
  });

  it('il nome è unico nell\'Area; un progetto è di un\'Area del suo contesto', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { alfa } = await alfaConGaia();
    await t.chiama('POST', '/progetti', { contesto: 'lavoro', areaId: alfa, nome: 'progetto gaia' }, 409);
    await t.chiama('POST', '/progetti', { contesto: 'personale', areaId: alfa, nome: 'Altro' }, 400);
    const nimbo = (await t.chiama('POST', '/aree', { contesto: 'lavoro', nome: 'nimbo' })).id;
    // Lo stesso nome in un'altra Area va bene.
    await t.chiama('POST', '/progetti', { contesto: 'lavoro', areaId: nimbo, nome: 'Progetto Gaia' });
  });

  it('con una scheda attiva non si chiude, e il motivo lo dice; chiusa la scheda, si chiude e va fra i Progetti chiusi (criterio 2)', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { alfa, gaia, onb } = await alfaConGaia();
    const r = await t.app.inject({ method: 'POST', url: `/progetti/${gaia}/chiudi` });
    expect(r.statusCode).toBe(409);
    expect(r.json().errore).toBe('Il progetto non si può chiudere: dentro ci sono ancora 1 attività aperta. Chiudi o sposta tutto, poi chiudi il progetto.');
    expect((await t.chiama('GET', `/viste/progetti/${gaia}`)).aperto).toEqual({ schede: 1, attivita: 0, ricorrenti: 0 });
    await t.chiama('POST', `/schede/${onb}/chiudi`);
    await t.chiama('POST', `/progetti/${gaia}/chiudi`);
    const area = await t.chiama('GET', `/viste/aree/${alfa}`);
    expect(area.progetti).toEqual([]);
    expect(area.progettiChiusi).toEqual([{ id: gaia, nome: 'Progetto Gaia', chiusoAt: '2026-11-27T09:00:00.000Z' }]);
    expect((await t.chiama('GET', '/viste/barra?contesto=lavoro')).gruppi[0].progetti).toEqual([]);
    // Un progetto chiuso non riceve schede nuove; riaperto, sì.
    await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Nuova', area: 'Alfa', progettoId: gaia, colore: '#0ea5e9' }, 409);
    await t.chiama('POST', `/progetti/${gaia}/riapri`);
    expect((await t.chiama('GET', `/viste/aree/${alfa}`)).progetti.map((p: { nome: string }) => p.nome)).toEqual(['Progetto Gaia']);
  });

  it('cambiando l\'Area di una scheda il progetto si svuota (criterio 3); un progetto di un\'altra Area è un errore', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { gaia, onb } = await alfaConGaia();
    await t.chiama('PATCH', `/schede/${onb}`, { area: 'nimbo' });
    expect((await t.chiama('GET', `/schede/${onb}`)).scheda.progettoId).toBeNull();
    await t.chiama('PATCH', `/schede/${onb}`, { progettoId: gaia }, 400);
    // Tornata in Alfa, il progetto si rimette.
    await t.chiama('PATCH', `/schede/${onb}`, { area: 'Alfa', progettoId: gaia });
    expect((await t.chiama('GET', `/schede/${onb}`)).scheda.progettoId).toBe(gaia);
  });

  it('attività fuori dalle schede, ricorrenti e «Trasforma in scheda…» stanno nel progetto della loro Area', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { alfa, gaia } = await alfaConGaia();
    const att = (await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Rispondere ad Alfa sul calendario', areaId: alfa, progettoId: gaia, pianificataIl: '2026-11-27' })).id;
    await t.chiama('POST', '/ricorrenze', { contesto: 'lavoro', titolo: 'Preparare il SAL', areaId: alfa, progettoId: gaia, regola: 'fissa', giorniSettimana: [2] });
    let p = await t.chiama('GET', `/viste/progetti/${gaia}`);
    expect(p.sciolte.flatMap((g: { attivita: Array<{ id: string }> }) => g.attivita.map((a) => a.id))).toEqual([att]);
    expect(titoli(p.ricorrenti)).toEqual(['Preparare il SAL']);
    expect(p.aperto).toEqual({ schede: 1, attivita: 1, ricorrenti: 1 });
    // Il dettaglio dice il progetto.
    expect((await t.chiama('GET', `/attivita/${att}`)).attivita.progetto).toEqual({ id: gaia, nome: 'Progetto Gaia' });
    // Trasformata in scheda, la scheda nuova eredita il progetto.
    const nuova = (await t.chiama('POST', `/attivita/${att}/trasforma-in-scheda`, { titolo: 'Calendario dei rilasci', area: 'Alfa', colore: '#14b8a6', passi: ['Rispondere ad Alfa'] })).id;
    expect((await t.chiama('GET', `/schede/${nuova}`)).scheda.progettoId).toBe(gaia);
    expect((await t.chiama('GET', `/attivita/${att}`)).attivita).toMatchObject({ schedaId: nuova, progettoId: null });
    // Cambiando l'Area di un'attività fuori dalle schede, il progetto si svuota.
    const altra = (await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Altra', areaId: alfa, progettoId: gaia, pianificataIl: '2026-11-27' })).id;
    await t.chiama('PATCH', `/attivita/${altra}`, { areaId: null });
    expect((await t.chiama('GET', `/attivita/${altra}`)).attivita.progettoId).toBeNull();
    // Riordino dei progetti dell'Area.
    const manut = (await t.chiama('POST', '/progetti', { contesto: 'lavoro', areaId: alfa, nome: 'Manutenzione' })).id;
    await t.chiama('POST', `/aree/${alfa}/progetti/riordina`, { ids: [manut, gaia] });
    expect((await t.chiama('GET', '/viste/aree?contesto=lavoro')).gruppi[0].progetti.map((x: { nome: string }) => x.nome)).toEqual(['Manutenzione', 'Progetto Gaia']);
    p = await t.chiama('GET', `/viste/progetti/${gaia}`);
    expect(p.schede.length).toBe(2);
  });
});

describe('riunioni dall\'ingresso', () => {
  it('una riunione con tre cose da fare: Riunioni nuove e un gruppo in Inbox; rimandata non crea niente (criterio 4)', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { alfa, gaia, onb } = await alfaConGaia();
    const primo = await t.chiama('POST', '/ingresso/riunione', salGaia(), 200, CLAUDE);
    expect(primo).toMatchObject({ esito: 'creata', avvisi: [] });
    expect(primo.voci.map((v: { esito: string }) => v.esito)).toEqual(['creata', 'creata', 'creata']);

    const pannello = await t.chiama('GET', '/viste/pannello?contesto=lavoro');
    expect(pannello.riunioniNuove).toEqual([expect.objectContaining({
      // I partecipanti sono colleghi: dal 1° dicembre 2026 la minuta non è da inviare (manca un esterno).
      id: primo.id, titolo: 'SAL Progetto Gaia', data: '2026-11-25', ora: '10:00', durataMin: 55, nuova: true, statoMinuta: 'interna',
      area: { id: alfa, nome: 'Alfa' }, progetto: { id: gaia, nome: 'Progetto Gaia' }, serie: expect.objectContaining({ nome: 'SAL Progetto Gaia' }),
    })]);
    expect(pannello.riunioniNuove[0].partecipanti.map((p: { nome: string }) => p.nome)).toEqual(['Lorenzo Carli', 'Gianni Fabbri', 'Donata Gatti']);

    const inbox = await t.chiama('GET', '/viste/inbox?contesto=lavoro');
    expect(inbox.gruppi).toHaveLength(1);
    expect(inbox.gruppi[0].riunione).toMatchObject({ id: primo.id, titolo: 'SAL Progetto Gaia', data: '2026-11-25', area: { id: alfa, nome: 'Alfa' }, progetto: { id: gaia, nome: 'Progetto Gaia' } });
    expect(inbox.gruppi[0].riunione.percorso.map((p: { nome: string }) => p.nome)).toEqual(['Alfa', 'Progetto Gaia']);
    expect(inbox.gruppi[0].voci.map((v: { propostaTitolo: string }) => v.propostaTitolo)).toEqual([
      'Comunicare ad Alfa la data del prototipo', 'Valutare se anticipare i test di carico', 'Piano ferie',
    ]);
    expect(inbox.gruppi[0].voci[0].proposta.scheda.id).toBe(onb);

    const secondo = await t.chiama('POST', '/ingresso/riunione', salGaia(), 200, CLAUDE);
    expect(secondo).toMatchObject({ esito: 'aggiornata', id: primo.id });
    expect(secondo.voci.map((v: { esito: string }) => v.esito)).toEqual(['doppione', 'doppione', 'doppione']);
    expect((await t.chiama('GET', '/viste/inbox?contesto=lavoro')).totale).toBe(3);
    expect((await t.chiama('GET', '/viste/riunioni?contesto=lavoro')).totale).toBe(1);
  });

  it('il resoconto si pulisce; un\'Area o un progetto che non ci sono non si creano, e gli avvisi lo dicono', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const r = await t.chiama('POST', '/ingresso/riunione', salGaia({ cose: [] }), 200, CLAUDE);
    expect(r.avvisi).toEqual([
      'L\'Area «Alfa» non c\'è: non si crea, e la riunione resta senza Area.',
      'Il progetto «Progetto Gaia» non c\'è: non si crea, e la riunione resta senza progetto.',
    ]);
    const v = await t.chiama('GET', `/viste/riunioni/${r.id}`);
    expect(v.riunione.resoconto).toBe('<h2>Stato generale</h2><p>La fase 3 procede; i dati dei turni di pulizia sono arrivati il 23.</p>');
    expect(v.riunione).toMatchObject({ area: null, progetto: null, riferimento: '~/Documents/Dixit/2026-11-25 SAL Progetto Gaia/Trascrizione.md' });
    expect((await t.chiama('GET', '/aree?contesto=lavoro'))).toEqual([]);
    // I dati si controllano.
    await t.chiama('POST', '/ingresso/riunione', salGaia({ chiave: '' }), 400, CLAUDE);
    await t.chiama('POST', '/ingresso/riunione', salGaia({ data: '25/11/2026' }), 400, CLAUDE);
    await t.chiama('POST', '/ingresso/riunione', salGaia({ ora: '10' }), 400, CLAUDE);
    await t.chiama('POST', '/ingresso/riunione', salGaia({ fonte: 'zoom' }), 400, CLAUDE);
    await t.chiama('POST', '/ingresso/riunione', salGaia({ resoconto: '<script>x</script>' }), 400, CLAUDE);
    // Un service token non legge le viste dell'app.
    await t.chiama('GET', '/viste/riunioni?contesto=lavoro', undefined, 403, CLAUDE);
  });

  it('aperta, la riunione esce da Riunioni nuove e perde il segno «nuova» (criterio 5)', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await alfaConGaia();
    const { id } = await t.chiama('POST', '/ingresso/riunione', salGaia(), 200, CLAUDE);
    t.vaiA('2026-11-27T10:30:00Z');
    const v = await t.chiama('GET', `/viste/riunioni/${id}`);
    expect(v.riunione.nuova).toBe(false);
    expect((await t.chiama('GET', '/viste/pannello?contesto=lavoro')).riunioniNuove).toEqual([]);
    expect((await t.chiama('GET', '/viste/riunioni?contesto=lavoro')).giorni[0].riunioni[0].nuova).toBe(false);
    // Rimandata da Claude, resta aperta; senza partecipanti, tiene quelli che aveva.
    await t.chiama('POST', '/ingresso/riunione', { ...salGaia(), partecipanti: undefined }, 200, CLAUDE);
    expect((await t.chiama('GET', '/viste/pannello?contesto=lavoro')).riunioniNuove).toEqual([]);
    expect((await t.chiama('GET', `/viste/riunioni/${id}`)).riunione.partecipanti).toHaveLength(3);
  });

  it('una minuta modificata a mano non si riscrive dall\'ingresso (criterio 7); «Segna come inviata» e «Annulla»', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { id } = await t.chiama('POST', '/ingresso/riunione', salGaia({ cose: [] }), 200, CLAUDE);
    const { minuta } = await t.chiama('PUT', `/riunioni/${id}/minuta`, { html: '<h3>Decisioni</h3><ol><li>Regole congelate il <b>4 dicembre</b>.</li></ol><p onclick="x()" style="color:red">Fine</p>' });
    expect(minuta).toBe('<h3>Decisioni</h3><ol><li>Regole congelate il <b>4 dicembre</b>.</li></ol><p>Fine</p>');
    const r = await t.chiama('POST', '/ingresso/riunione', salGaia({ cose: [], minuta: '<p>Minuta nuova di Claude</p>', titolo: 'SAL Gaia' }), 200, CLAUDE);
    expect(r.avvisi).toContain('La minuta è stata modificata a mano nell\'app: non si riscrive.');
    let v = await t.chiama('GET', `/viste/riunioni/${id}`);
    expect(v.riunione).toMatchObject({ titolo: 'SAL Gaia', minuta, minutaModificata: true });
    await t.chiama('POST', `/riunioni/${id}/minuta-inviata`, { il: '2026-11-27' });
    v = await t.chiama('GET', `/viste/riunioni/${id}`);
    expect(v.riunione).toMatchObject({ statoMinuta: 'inviata', minutaInviataIl: '2026-11-27' });
    await t.chiama('POST', `/riunioni/${id}/minuta-inviata`, { il: null });
    expect((await t.chiama('GET', `/viste/riunioni/${id}`)).riunione.statoMinuta).toBe('interna');
  });

  it('nella seconda riunione della serie: le cose ancora aperte dalla prima, e ‹ precedente porta alla prima (criterio 8)', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await alfaConGaia();
    const prima = await t.chiama('POST', '/ingresso/riunione', salGaia({
      chiave: 'dixit/2026-11-18 SAL', data: '2026-11-18',
      cose: [{ chiave: 'sal-18-1', richiesta: 'Manda ad Alfa il piano dei test', proposta: { titolo: 'Mandare ad Alfa il piano dei test di integrazione' } }],
    }), 200, CLAUDE);
    const seconda = await t.chiama('POST', '/ingresso/riunione', salGaia({ cose: [] }), 200, CLAUDE);
    const voce = (await t.chiama('GET', '/viste/inbox?contesto=lavoro')).voci[0];
    const { attivitaId } = await t.chiama('POST', `/inbox/${voce.id}/accetta`);
    const v = await t.chiama('GET', `/viste/riunioni/${seconda.id}`);
    expect(v.precedente).toEqual({ id: prima.id, titolo: 'SAL Progetto Gaia', data: '2026-11-18' });
    expect(v.dallaPrecedente.riunione.id).toBe(prima.id);
    expect(v.dallaPrecedente.attivita.map((a: { id: string }) => a.id)).toEqual([attivitaId]);
    expect((await t.chiama('GET', `/viste/riunioni/${prima.id}`)).successiva.id).toBe(seconda.id);
    // Fatta, non è più aperta.
    await t.chiama('POST', `/attivita/${attivitaId}/fatta`);
    expect((await t.chiama('GET', `/viste/riunioni/${seconda.id}`)).dallaPrecedente).toBeNull();
  });

  it('la ricerca trova una parola presente solo nel resoconto (criterio 9), anche a metà', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await t.chiama('POST', '/ingresso/riunione', salGaia({ cose: [] }), 200, CLAUDE);
    await t.chiama('POST', '/ingresso/riunione', salGaia({ chiave: 'altra', titolo: 'Offerta di gruppo', resoconto: '<p>Si parla di prezzi.</p>', minuta: null, cose: [], serie: null }), 200, CLAUDE);
    const cerca = async (q: string) => (await t.chiama('GET', `/viste/riunioni?contesto=lavoro&q=${encodeURIComponent(q)}`)).giorni
      .flatMap((m: { riunioni: Array<{ titolo: string }> }) => titoli(m.riunioni));
    expect(await cerca('turni')).toEqual(['SAL Progetto Gaia']);
    expect(await cerca('pulizi')).toEqual(['SAL Progetto Gaia']);
    expect(await cerca('congelano')).toEqual(['SAL Progetto Gaia']);
    expect(await cerca('prezzo')).toEqual(['Offerta di gruppo']);
    expect(await cerca('assente')).toEqual([]);
    expect((await cerca('  '))).toHaveLength(2);
  });

  it('un\'importazione non è nuova e non crea voci (criterio 10)', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const r = await t.chiama('POST', '/ingresso/riunione', salGaia({ importata: true }), 200, CLAUDE);
    expect(r.voci).toEqual([]);
    expect(r.avvisi).toContain('Una riunione importata non porta cose da fare: le cose si ignorano.');
    expect((await t.chiama('GET', '/viste/pannello?contesto=lavoro')).riunioniNuove).toEqual([]);
    expect((await t.chiama('GET', '/viste/inbox?contesto=lavoro')).totale).toBe(0);
    expect((await t.chiama('GET', '/viste/riunioni?contesto=lavoro')).giorni[0].riunioni[0]).toMatchObject({ fonte: 'importata', nuova: false });
  });

  it('le cose accettate portano la riunione e il suo progetto; eliminata la riunione, restano senza collegamento', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { gaia } = await alfaConGaia();
    const { id } = await t.chiama('POST', '/ingresso/riunione', salGaia(), 200, CLAUDE);
    const voci = (await t.chiama('GET', '/viste/inbox?contesto=lavoro')).voci;
    // Quella con l'Area Alfa e senza scheda nasce nel progetto della riunione.
    const { attivitaId } = await t.chiama('POST', `/inbox/${voci[1].id}/accetta`);
    const d = await t.chiama('GET', `/attivita/${attivitaId}`);
    expect(d.riunione).toEqual({ id, titolo: 'SAL Progetto Gaia', data: '2026-11-25' });
    expect(d.attivita).toMatchObject({ riunioneId: id, progettoId: gaia });
    expect(d.mail).toMatchObject({ fonte: 'claude', mittenteNome: 'Donata Gatti', richiesta: 'Valutiamo se anticipare i test di carico.' });
    const v = await t.chiama('GET', `/viste/riunioni/${id}`);
    expect(titoli(v.nate)).toEqual(['Valutare se anticipare i test di carico']);
    expect(v.daSmistare.map((x: { propostaTitolo: string | null; richiesta: string }) => x.propostaTitolo ?? x.richiesta)).toEqual(['Comunicare ad Alfa la data del prototipo', 'Piano ferie']);
    expect((await t.chiama('GET', '/viste/riunioni?contesto=lavoro')).giorni[0].riunioni[0].aperte).toBe(1);

    await t.chiama('DELETE', `/riunioni/${id}`);
    expect((await t.chiama('GET', `/attivita/${attivitaId}`)).riunione).toBeNull();
    const inbox = await t.chiama('GET', '/viste/inbox?contesto=lavoro');
    expect(inbox.totale).toBe(2);
    expect(inbox.gruppi.map((g: { riunione: unknown }) => g.riunione)).toEqual([null, null]);
    await t.chiama('GET', `/viste/riunioni/${id}`, undefined, 404);
  });

  it('«Modifica…»: collocazione coerente, serie nuova per nome, partecipanti per nome', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { alfa, gaia, onb } = await alfaConGaia();
    const { id } = await t.chiama('POST', '/ingresso/riunione', salGaia({ cose: [], area: null, progetto: null, serie: null }), 200, CLAUDE);
    // La scheda porta con sé Area e progetto; dal 1° dicembre 2026 la riunione non resta nella scheda (l'attività).
    await t.chiama('PATCH', `/riunioni/${id}`, { schedaId: onb, serie: 'Riunione di avanzamento', partecipanti: ['Lorenzo Carli', 'Marta Nuova'], ora: '11:30' });
    let v = await t.chiama('GET', `/viste/riunioni/${id}`);
    expect(v.riunione).toMatchObject({ areaId: alfa, progettoId: gaia, schedaId: null, ora: '11:30', serie: { nome: 'Riunione di avanzamento' } });
    expect(v.riunione.partecipanti.map((p: { nome: string }) => p.nome)).toEqual(['Lorenzo Carli', 'Marta Nuova']);
    expect((await t.chiama('GET', '/serie?contesto=lavoro')).map((s: { nome: string }) => s.nome)).toEqual(['Riunione di avanzamento']);
    // Un progetto di un'altra Area è un errore.
    const nimbo = (await t.chiama('POST', '/aree', { contesto: 'lavoro', nome: 'nimbo' })).id;
    await t.chiama('PATCH', `/riunioni/${id}`, { areaId: nimbo }, 400);
    await t.chiama('PATCH', `/riunioni/${id}`, { areaId: nimbo, progettoId: null, schedaId: null, serie: null });
    v = await t.chiama('GET', `/viste/riunioni/${id}`);
    expect(v.riunione).toMatchObject({ areaId: nimbo, progettoId: null, schedaId: null, serie: null });
    // Dal 1° dicembre 2026 la riunione va nel progetto della scheda, non nella scheda: la pagina della
    // scheda (l'attività) non ha riunioni, quella del progetto sì.
    await t.chiama('PATCH', `/riunioni/${id}`, { areaId: alfa, schedaId: onb });
    expect((await t.chiama('GET', `/schede/${onb}`)).riunioni).toBeUndefined();
    expect((await t.chiama('GET', `/viste/progetti/${gaia}`)).riunioni.totale).toBe(1);
  });

  it('una voce di /ingresso/claude con la chiave della riunione sta nel suo gruppo; senza riunione, un avviso', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { id } = await t.chiama('POST', '/ingresso/riunione', salGaia({ cose: [] }), 200, CLAUDE);
    const r = await t.chiama('POST', '/ingresso/claude', [
      { contesto: 'lavoro', chiave: 'dopo-1', richiesta: 'Una cosa in più', riunione: 'dixit/2026-11-25 SAL Progetto Gaia' },
      { contesto: 'lavoro', chiave: 'dopo-2', richiesta: 'Un\'altra', riunione: 'non-esiste' },
    ], 200, CLAUDE);
    expect(r.avvisi).toEqual(['Voce 2: la riunione «non-esiste» non c\'è, la voce entra senza riunione.']);
    const inbox = await t.chiama('GET', '/viste/inbox?contesto=lavoro');
    expect(inbox.gruppi.map((g: { riunione: { id: string } | null; voci: unknown[] }) => [g.riunione?.id ?? null, g.voci.length])).toEqual([[id, 1], [null, 1]]);
  });

  it('GET /ingresso/schede ha progetti e serie; GET /ingresso/riunioni le riunioni mandate', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await alfaConGaia();
    await t.chiama('POST', '/ingresso/riunione', salGaia({ cose: [] }), 200, CLAUDE);
    const s = await t.chiama('GET', '/ingresso/schede', undefined, 200, CLAUDE);
    expect(s.schede[0]).toMatchObject({ titolo: 'Onboarding Cleaning', area: 'Alfa', progetto: 'Progetto Gaia' });
    expect(s.progetti).toEqual([expect.objectContaining({ nome: 'Progetto Gaia', area: 'Alfa', contesto: 'lavoro', stato: 'attivo' })]);
    expect(s.serie).toEqual([expect.objectContaining({ nome: 'SAL Progetto Gaia', contesto: 'lavoro', area: 'Alfa', cartella: null, progetto: 'Progetto Gaia' })]);
    const r = await t.chiama('GET', '/ingresso/riunioni?contesto=lavoro&dal=2026-11-01', undefined, 200, CLAUDE);
    expect(r).toEqual([{
      chiave: 'dixit/2026-11-25 SAL Progetto Gaia', titolo: 'SAL Progetto Gaia', data: '2026-11-25', ora: '10:00', contesto: 'lavoro', serie: 'SAL Progetto Gaia',
      modificata: expect.any(String),
      // Dal 1° dicembre 2026 anche Area, cartella e progetto (docs/modifica-riunioni-cartella.md).
      area: 'Alfa', cartella: null, progetto: 'Progetto Gaia',
    }]);
    expect(await t.chiama('GET', '/ingresso/riunioni?dal=2026-11-26', undefined, 200, CLAUDE)).toEqual([]);
  });
});

describe('posta ridotta', () => {
  it('il motivo si vede in Inbox; GET /ingresso/esiti restituisce stato e motivo (criterio 11)', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const rete = { fonte: 'outlook', messageId: '<listino@nordlab.example>', richiesta: 'Mi mandi entro venerdì il listino?', motivo: 'Ti chiede una risposta da due giorni lavorativi' };
    await t.chiama('POST', '/ingresso/posta', { fonte: 'outlook', voci: [rete, { fonte: 'outlook', messageId: '<altra@x.it>', richiesta: 'Altro' }] }, 200, CLAUDE);
    const inbox = await t.chiama('GET', '/viste/inbox?contesto=lavoro');
    expect(inbox.voci.map((v: { motivo: string | null }) => v.motivo)).toEqual(['Ti chiede una risposta da due giorni lavorativi', null]);
    await t.chiama('POST', `/inbox/${inbox.voci[0].id}/accetta`);
    await t.chiama('POST', `/inbox/${inbox.voci[1].id}/scarta`);
    const esiti = await t.chiama('GET', '/ingresso/esiti?fonte=outlook&dal=2026-11-27', undefined, 200, CLAUDE);
    expect(esiti).toEqual({
      // Per ora d'arrivo; arrivate insieme, per Message-ID.
      voci: [
        { messageId: '<altra@x.it>', arrivata: '2026-11-27T09:00:00.000Z', stato: 'scartata', motivo: null },
        { messageId: '<listino@nordlab.example>', arrivata: '2026-11-27T09:00:00.000Z', stato: 'smistata', motivo: 'Ti chiede una risposta da due giorni lavorativi' },
      ],
    });
    expect(await t.chiama('GET', '/ingresso/esiti?fonte=outlook&dal=2026-11-28', undefined, 200, CLAUDE)).toEqual({ voci: [] });
    await t.chiama('GET', '/ingresso/esiti?fonte=yahoo&dal=2026-11-27', undefined, 400, CLAUDE);
    await t.chiama('GET', '/ingresso/esiti?fonte=outlook', undefined, 400, CLAUDE);
  });
});
