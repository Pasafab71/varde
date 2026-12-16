// Attività per un altro giorno, «Trasforma in scheda…», vista Aree e pagina di un'Area, sul database vero
// (`varde_test`). Venerdì 20 novembre 2026, le 10 a Roma.
import { describe, it, expect } from 'vitest';
import { provaSulDb, titoli } from '../test/prova';

const t = provaSulDb('2026-11-20T09:00:00Z');

const colore = '#2f68c4';

describe('attività nuova per un altro giorno', () => {
  it('sciolta: non compare in Oggi, compare in Tutte le attività con la sua data', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Chiamare il fornitore', pianificataIl: '2026-11-24', posizione: 'in-coda' });
    expect((await t.chiama('GET', '/viste/oggi?contesto=lavoro')).daFareOggi).toEqual([]);
    const tutte = await t.chiama('GET', '/viste/tutte?contesto=lavoro');
    const pianificate = tutte.gruppi.find((g: { chiave: string }) => g.chiave === 'pianificate');
    expect(pianificate.attivita[0]).toMatchObject({ titolo: 'Chiamare il fornitore', pianificataIl: '2026-11-24', rinvii: 0 });
  });

  it('in una scheda sequenziale va in coda e lascia in Oggi il passo di adesso', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { id } = await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Offerta Nimbo', colore });
    await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Preparare la bozza', schedaId: id, pianificataIl: '2026-11-20', posizione: 'prossima' });
    await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Inviare a Nimbo', schedaId: id, pianificataIl: '2026-11-25', posizione: 'in-coda' });
    expect(titoli((await t.chiama('GET', '/viste/oggi?contesto=lavoro')).daFareOggi)).toEqual(['Preparare la bozza']);
    expect(titoli((await t.chiama('GET', `/schede/${id}`)).attivita)).toEqual(['Preparare la bozza', 'Inviare a Nimbo']);
  });
});

describe('trasforma in scheda', () => {
  it('l\'attività diventa il primo passo, con le sue date; gli altri passi entrano dopo, senza data', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const area = (await t.chiama('POST', '/aree', { contesto: 'personale', nome: 'Casa' })).id;
    const { id: attivitaId } = await t.chiama('POST', '/attivita', { contesto: 'personale', titolo: 'Organizzare la festa', pianificataIl: '2026-11-20', scadenza: '2026-12-05', note: 'Sentire anche Luca' });
    await t.chiama('PATCH', `/attivita/${attivitaId}`, { areaId: area });

    const { id } = await t.chiama('POST', `/attivita/${attivitaId}/trasforma-in-scheda`, {
      titolo: 'Organizzare la festa', area: 'Casa', scadenza: '2026-12-05', colore, passi: ['Scegliere la data', '', '  Mandare gli inviti  '],
    });

    const scheda = await t.chiama('GET', `/schede/${id}`);
    expect(scheda.scheda).toMatchObject({ titolo: 'Organizzare la festa', areaId: area, scadenza: '2026-12-05', stato: 'attiva', modalita: 'sequenziale' });
    expect(titoli(scheda.attivita)).toEqual(['Scegliere la data', 'Mandare gli inviti']);
    expect(scheda.attivita[0]).toMatchObject({ id: attivitaId, pianificataIl: '2026-11-20', scadenza: '2026-12-05', note: 'Sentire anche Luca', areaId: null });
    expect(scheda.attivita[1]).toMatchObject({ pianificataIl: null, scadenza: null });
    // La prima, ancora per oggi, è la prossima azione: resta in Oggi, ora con la sua scheda.
    const oggi = await t.chiama('GET', '/viste/oggi?contesto=personale');
    expect(oggi.daFareOggi.map((r: { titolo: string; scheda: { titolo: string } }) => [r.titolo, r.scheda.titolo])).toEqual([['Scegliere la data', 'Organizzare la festa']]);
  });

  it('da un\'altra scheda no (gerarchia, 1° dicembre 2026); un task sciolto diventa un\'attività nello stesso posto, con ordine e colore', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { id: vecchia } = await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Rinnovo Alfa', colore });
    const { id: passo } = await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Migrazione dei dati', schedaId: vecchia });
    await t.chiama('POST', `/attivita/${passo}/trasforma-in-scheda`, { colore, modalita: 'parallela' }, 409);
    expect((await t.chiama('GET', `/attivita/${passo}`)).trasformabile).toBe(false);

    const { id: area } = await t.chiama('POST', '/aree', { contesto: 'lavoro', nome: 'Clienti' });
    const { id: progetto } = await t.chiama('POST', '/progetti', { contesto: 'lavoro', areaId: area, nome: 'Migrazione' });
    const { id: sciolto } = await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Preparare la demo', areaId: area, progettoId: progetto, pianificataIl: '2026-11-20' });
    const { id } = await t.chiama('POST', `/attivita/${sciolto}/trasforma-in-scheda`, { colore, modalita: 'parallela' });
    const nuova = await t.chiama('GET', `/schede/${id}`);
    expect(nuova.scheda).toMatchObject({ titolo: 'Preparare la demo', areaId: area, progettoId: progetto, modalita: 'parallela', colore });
    expect(nuova.attivita.map((a: { id: string; pianificataIl: string }) => [a.id, a.pianificataIl])).toEqual([[sciolto, '2026-11-20']]);
  });

  it('rifiuta le attività fatte e le ricorrenti, e chiede almeno il primo passo', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { id } = await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Scrivere il verbale' });
    await t.chiama('POST', `/attivita/${id}/trasforma-in-scheda`, { titolo: 'Verbale', colore, passi: ['  ', ''] }, 400);
    await t.chiama('POST', `/attivita/${id}/fatta`);
    await t.chiama('POST', `/attivita/${id}/trasforma-in-scheda`, { titolo: 'Verbale', colore, passi: ['Scrivere il verbale'] }, 409);

    await t.chiama('POST', '/ricorrenze', { contesto: 'lavoro', titolo: 'Controllare le ferie', regola: 'dal_completamento', intervalloGiorni: 7 });
    const [occorrenza] = (await t.chiama('GET', '/viste/oggi?contesto=lavoro')).ricorrenti;
    expect((await t.chiama('GET', `/attivita/${occorrenza.id}`)).trasformabile).toBe(false);
    await t.chiama('POST', `/attivita/${occorrenza.id}/trasforma-in-scheda`, { titolo: 'Ferie', colore, passi: ['Controllare le ferie'] }, 409);
  });
});

describe('vista Aree', () => {
  it('tutte le Aree, anche vuote, con le schede in corso, attive e in un giorno; le chiuse no', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await t.chiama('POST', '/aree', { contesto: 'lavoro', nome: 'Formazione' });
    const { id: alfa } = await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Rinnovo Alfa', area: 'Clienti', colore });
    const { id: idea } = await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Portale fornitori', area: 'Clienti', colore });
    const { id: vecchia } = await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Offerta SAE', area: 'Clienti', colore });
    await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Offerta Nimbo', area: 'Clienti', colore, scadenza: '2026-11-27' });
    await t.chiama('POST', `/schede/${alfa}/stato`, { stato: 'in_corso' });
    await t.chiama('POST', `/schede/${idea}/stato`, { stato: 'un_giorno' });
    await t.chiama('POST', `/schede/${vecchia}/chiudi`);

    const v = await t.chiama('GET', '/viste/aree?contesto=lavoro');
    expect(v.gruppi.map((g: { area: { nome: string } }) => g.area.nome)).toEqual(['Formazione', 'Clienti']);
    expect(v.gruppi[0].schede).toEqual([]);
    expect(v.gruppi[1].schede.map((s: { titolo: string; stato: string }) => [s.titolo, s.stato])).toEqual([
      ['Rinnovo Alfa', 'in_corso'], ['Offerta Nimbo', 'attiva'], ['Portale fornitori', 'un_giorno'],
    ]);
    expect(v.gruppi[1].schede[1]).toMatchObject({ scadenza: '2026-11-27', fatte: 0, totale: 0, prossima: null });
    expect((await t.chiama('GET', '/viste/aree?contesto=personale')).gruppi).toEqual([]);
  });
});

describe('pagina di un\'Area', () => {
  it('le schede dell\'Area, le sue attività fuori dalle schede e le chiuse', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { id: area } = await t.chiama('POST', '/aree', { contesto: 'lavoro', nome: 'Clienti' });
    const { id: alfa } = await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Rinnovo Alfa', area: 'Clienti', colore });
    const { id: sae } = await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Offerta SAE', area: 'Clienti', colore });
    await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'App mobile', area: 'Prodotto', colore });
    await t.chiama('POST', `/schede/${alfa}/stato`, { stato: 'in_corso' });
    await t.chiama('POST', `/schede/${sae}/chiudi`);
    await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Fattura Alfa', areaId: area, scadenza: '2026-11-18' });
    await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Comprare il toner' });
    await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Passo Alfa', schedaId: alfa });

    const v = await t.chiama('GET', `/viste/aree/${area}`);
    expect(v.area).toEqual({ id: area, nome: 'Clienti', contesto: 'lavoro', colore: '#2f68c4' });
    expect(titoli(v.schede)).toEqual(['Rinnovo Alfa']);
    expect(v.sciolte.map((g: { titolo: string; attivita: { titolo: string }[] }) => [g.titolo, titoli(g.attivita)])).toEqual([['Scaduti', ['Fattura Alfa']]]);
    expect(titoli(v.chiuse)).toEqual(['Offerta SAE']);
  });

  it('un\'Area che non c\'è non ha pagina', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await t.chiama('GET', '/viste/aree/00000000-0000-4000-8000-000000000000', undefined, 404);
    await t.chiama('GET', '/viste/aree/nonunid', undefined, 404);
  });
});
