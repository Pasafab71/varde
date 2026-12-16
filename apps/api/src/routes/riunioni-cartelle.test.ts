// Le riunioni e le serie nelle cartelle sul database vero (`varde_test`), martedì 1° dicembre 2026, le
// 11:25 a Roma (docs/modifica-riunioni-cartella.md). Nell'Area Alfa la cartella «Progetto Gaia»
// contiene il progetto Fase 3; la cartella «Manutenzione» e il progetto «Listino 2027», fuori dalle
// cartelle, servono agli spostamenti. I cinque criteri di accettazione, gli avvisi dell'ingresso,
// «Modifica…», `POST /ingresso/collocazione`, la migrazione e le trasformazioni.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { etichettaCompatta, type PezzoPercorso } from '@todo/dominio';
import { CARTELLA_MIGRAZIONI } from '../db/client';
import { TOKEN_GIRO } from '../test/accesso';
import { provaSulDb, titoli } from '../test/prova';

const t = provaSulDb('2026-12-01T10:25:00Z');
const CLAUDE = { 'x-servizio-client-id': TOKEN_GIRO };

const area = async (nome: string) => (await t.chiama('POST', '/aree', { contesto: 'lavoro', nome })).id as string;
const cartella = async (areaId: string, nome: string) => (await t.chiama('POST', '/cartelle', { contesto: 'lavoro', areaId, nome })).id as string;
const progetto = async (areaId: string, nome: string, cartellaId: string | null = null) =>
  (await t.chiama('POST', '/progetti', { contesto: 'lavoro', areaId, nome, ...(cartellaId ? { cartellaId } : {}) })).id as string;

async function alfa() {
  const id = await area('Alfa');
  const gaia = await cartella(id, 'Progetto Gaia');
  const manutenzione = await cartella(id, 'Manutenzione');
  const fase3 = await progetto(id, 'Fase 3', gaia);
  const listino = await progetto(id, 'Listino 2027');
  return { alfa: id, gaia, manutenzione, fase3, listino };
}

/** Una riunione come la manda Claude. */
const riunione = (chiave: string, dati: Record<string, unknown> = {}) => t.chiama('POST', '/ingresso/riunione', {
  contesto: 'lavoro', chiave, titolo: 'SAL con Alfa', data: '2026-11-30', ora: '10:00', resoconto: '<p>Resoconto.</p>', ...dati,
}, 200, CLAUDE);

/** La riga della riunione nella sezione Riunioni di una pagina. */
const righe = (v: { riunioni: { riunioni: Array<{ titolo: string; percorso: PezzoPercorso[] }> } }) => v.riunioni.riunioni;
const nomi = (pezzi: readonly PezzoPercorso[]) => pezzi.map((p) => p.nome);
const colonne = async (chiave: string) =>
  (await t.pg.pool.query('select area_id, cartella_id, progetto_id, aggiornata_at from riunioni where chiave = $1', [chiave])).rows[0];

describe('criteri di accettazione', () => {
  it('1. con area e cartella la riunione sta nella pagina della cartella e in quella dell\'Area, con l\'etichetta Alfa › Progetto Gaia', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { alfa: a, gaia } = await alfa();
    const esito = await riunione('dixit/sal', { area: 'Alfa', cartella: 'Progetto Gaia' });
    expect(esito).toMatchObject({ esito: 'creata', avvisi: [] });
    expect(await colonne('dixit/sal')).toMatchObject({ area_id: a, cartella_id: gaia, progetto_id: null });

    const pagina = await t.chiama('GET', `/viste/cartelle/${gaia}`);
    expect(pagina.cartella).toMatchObject({ id: gaia, nome: 'Progetto Gaia', area: { id: a, nome: 'Alfa' } });
    expect(titoli(righe(pagina))).toEqual(['SAL con Alfa']);
    const area = await t.chiama('GET', `/viste/aree/${a}`);
    expect(titoli(righe(area))).toEqual(['SAL con Alfa']);
    const percorso = righe(area)[0].percorso;
    expect(nomi(etichettaCompatta(percorso))).toEqual(['Alfa', 'Progetto Gaia']);
    // Nella vista Riunioni sta nell'Area Alfa, anche con il filtro dell'Area.
    const elenco = await t.chiama('GET', `/viste/riunioni?contesto=lavoro&area=${a}`);
    expect(elenco.totale).toBe(1);
    expect(elenco.giorni[0].riunioni[0]).toMatchObject({ cartella: { id: gaia, nome: 'Progetto Gaia' }, area: { id: a } });
    const perArea = await t.chiama('GET', '/viste/riunioni/per-area?contesto=lavoro');
    expect(perArea.riquadri.map((r: { area: { nome: string } | null }) => r.area?.nome)).toEqual(['Alfa']);
    expect(perArea.riquadri[0].voci[0].posto).toBe('Progetto Gaia');
    // L'ingresso la dà con la cartella.
    expect((await t.chiama('GET', '/ingresso/riunioni', undefined, 200, CLAUDE))[0]).toMatchObject({ area: 'Alfa', cartella: 'Progetto Gaia', progetto: null });
  });

  it('2. una riunione del progetto Fase 3 sta nella pagina del progetto, della cartella e dell\'Area', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { alfa: a, gaia, manutenzione, fase3 } = await alfa();
    // Con cartella e progetto della cartella vale il progetto: la cartella si ricava da lui.
    expect((await riunione('dixit/f3', { titolo: 'Avvio della fase 3', area: 'Alfa', cartella: 'Progetto Gaia', progetto: 'Fase 3' })).avvisi).toEqual([]);
    expect(await colonne('dixit/f3')).toMatchObject({ area_id: a, cartella_id: null, progetto_id: fase3 });
    for (const url of [`/viste/progetti/${fase3}`, `/viste/cartelle/${gaia}`, `/viste/aree/${a}`]) {
      expect(titoli(righe(await t.chiama('GET', url))), url).toEqual(['Avvio della fase 3']);
    }
    const riga = righe(await t.chiama('GET', `/viste/cartelle/${gaia}`))[0];
    expect(nomi(riga.percorso)).toEqual(['Alfa', 'Progetto Gaia', 'Fase 3']);
    expect(nomi(etichettaCompatta(riga.percorso))).toEqual(['Alfa', 'Fase 3']);
    expect((await t.chiama('GET', '/ingresso/riunioni', undefined, 200, CLAUDE))[0]).toMatchObject({ cartella: 'Progetto Gaia', progetto: 'Fase 3' });
    // Il progetto passa nell'altra cartella e le sue riunioni lo seguono, senza riscriverle.
    t.vaiA('2026-12-01T11:00:00Z');
    await t.chiama('PATCH', `/progetti/${fase3}`, { cartellaId: manutenzione });
    expect(righe(await t.chiama('GET', `/viste/cartelle/${gaia}`))).toEqual([]);
    expect(titoli(righe(await t.chiama('GET', `/viste/cartelle/${manutenzione}`)))).toEqual(['Avvio della fase 3']);
    // Risulta modificata: la copia sul Mac la riscrive.
    expect((await colonne('dixit/f3')).aggiornata_at.toISOString()).toBe('2026-12-01T11:00:00.000Z');
  });

  it('3. rimandata con la stessa chiave e un\'altra cartella, la riunione si sposta', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { gaia, manutenzione } = await alfa();
    await riunione('dixit/sal', { area: 'Alfa', cartella: 'Progetto Gaia' });
    t.vaiA('2026-12-01T11:00:00Z');
    expect(await riunione('dixit/sal', { area: 'Alfa', cartella: 'manutenzione' })).toMatchObject({ esito: 'aggiornata', avvisi: [] });
    expect(righe(await t.chiama('GET', `/viste/cartelle/${gaia}`))).toEqual([]);
    expect(titoli(righe(await t.chiama('GET', `/viste/cartelle/${manutenzione}`)))).toEqual(['SAL con Alfa']);
    // Anche per id.
    await riunione('dixit/sal', { area: 'Alfa', cartella: gaia });
    expect((await colonne('dixit/sal')).cartella_id).toBe(gaia);
  });

  it('4. eliminata la cartella, la riunione resta nell\'Area', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { alfa: a, gaia } = await alfa();
    await riunione('dixit/sal', { area: 'Alfa', cartella: 'Progetto Gaia', serie: 'SAL con Alfa' });
    t.vaiA('2026-12-01T11:00:00Z');
    expect(await t.chiama('DELETE', `/cartelle/${gaia}`)).toEqual({ ok: true, progetti: 1 });
    expect(await colonne('dixit/sal')).toMatchObject({ area_id: a, cartella_id: null, progetto_id: null });
    expect((await colonne('dixit/sal')).aggiornata_at.toISOString()).toBe('2026-12-01T11:00:00.000Z');
    expect(titoli(righe(await t.chiama('GET', `/viste/aree/${a}`)))).toEqual(['SAL con Alfa']);
    const { rows } = await t.pg.pool.query('select area_id, cartella_id from serie_riunioni');
    expect(rows).toEqual([{ area_id: a, cartella_id: null }]);
    await t.chiama('GET', `/viste/cartelle/${gaia}`, undefined, 404);
  });
});

describe('ingresso e «Modifica…»', () => {
  it('una cartella che non c\'è non si crea; un progetto fuori dalla cartella lascia la cartella; una cartella di un\'altra Area cade', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { alfa: a, gaia } = await alfa();
    const avt = await area('AVT');
    await cartella(avt, 'Clienti');
    expect((await riunione('dixit/1', { area: 'Alfa', cartella: 'Gara 2027' })).avvisi)
      .toEqual(['La cartella «Gara 2027» non c\'è nell\'Area «Alfa»: non si crea, e la riunione resta fuori dalle cartelle.']);
    expect(await colonne('dixit/1')).toMatchObject({ area_id: a, cartella_id: null });
    expect((await riunione('dixit/2', { area: 'Alfa', cartella: 'Progetto Gaia', progetto: 'Listino 2027' })).avvisi)
      .toEqual(['Il progetto «Listino 2027» non sta nella cartella «Progetto Gaia». Resta fuori.']);
    expect(await colonne('dixit/2')).toMatchObject({ area_id: a, cartella_id: gaia, progetto_id: null });
    expect((await riunione('dixit/3', { area: 'Alfa', cartella: 'Clienti' })).avvisi)
      .toEqual(['La cartella «Clienti» non c\'è nell\'Area «Alfa»: non si crea, e la riunione resta fuori dalle cartelle.']);
    // Senza Area la cartella si cerca in tutte, e porta la sua Area.
    expect((await riunione('dixit/4', { cartella: 'Clienti' })).avvisi).toEqual([]);
    expect((await colonne('dixit/4')).area_id).toBe(avt);
    // Una serie nuova nasce nella cartella della riunione, e l'ingresso la dà con la cartella.
    await riunione('dixit/5', { area: 'Alfa', cartella: 'Progetto Gaia', serie: 'Steering Committee' });
    const posti = await t.chiama('GET', '/ingresso/attivita', undefined, 200, CLAUDE);
    expect(posti.serie).toEqual([expect.objectContaining({ nome: 'Steering Committee', area: 'Alfa', cartella: 'Progetto Gaia', progetto: null })]);
  });

  it('«Modifica…» lega la riunione a una cartella; un progetto fuori dalla cartella e una cartella di un\'altra Area sono errori', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { alfa: a, gaia, fase3, listino } = await alfa();
    const avt = await area('AVT');
    const clienti = await cartella(avt, 'Clienti');
    const { id } = await riunione('dixit/1', { area: 'Alfa' });
    t.vaiA('2026-12-01T11:00:00Z');
    await t.chiama('PATCH', `/riunioni/${id}`, { areaId: a, cartellaId: gaia, progettoId: null });
    expect(await colonne('dixit/1')).toMatchObject({ area_id: a, cartella_id: gaia, progetto_id: null });
    expect((await colonne('dixit/1')).aggiornata_at.toISOString()).toBe('2026-12-01T11:00:00.000Z');
    const v = await t.chiama('GET', `/viste/riunioni/${id}`);
    expect(v.riunione).toMatchObject({ cartellaId: gaia, cartella: { id: gaia } });
    expect(v.scelte.chiave).toBe(`cartella:${gaia}`);
    expect(v.scelte.dove.filter((x: { posto: unknown }) => x.posto).map((x: { nome: string }) => x.nome))
      .toEqual(['Direttamente in Alfa', 'Progetto Gaia', 'Fase 3', 'Manutenzione', 'Listino 2027', 'Direttamente in AVT', 'Clienti', 'Da nessuna parte']);
    expect(nomi(v.riunione.percorso)).toEqual(['Alfa', 'Progetto Gaia']);

    await t.chiama('PATCH', `/riunioni/${id}`, { areaId: a, cartellaId: gaia, progettoId: listino }, 400);
    await t.chiama('PATCH', `/riunioni/${id}`, { areaId: a, cartellaId: clienti, progettoId: null }, 400);
    // Il progetto della cartella: la cartella si ricava da lui.
    await t.chiama('PATCH', `/riunioni/${id}`, { areaId: a, cartellaId: gaia, progettoId: fase3 });
    expect(await colonne('dixit/1')).toMatchObject({ cartella_id: null, progetto_id: fase3 });
    // Cambiando solo il progetto, senza dire la cartella, la cartella si toglie.
    await t.chiama('PATCH', `/riunioni/${id}`, { areaId: a, cartellaId: gaia, progettoId: null });
    await t.chiama('PATCH', `/riunioni/${id}`, { progettoId: listino });
    expect(await colonne('dixit/1')).toMatchObject({ cartella_id: null, progetto_id: listino });
    // Il filtro della vista Riunioni per cartella.
    await riunione('dixit/2', { titolo: 'Steering Committee', area: 'Alfa', cartella: 'Progetto Gaia' });
    const filtrata = await t.chiama('GET', `/viste/riunioni?contesto=lavoro&cartella=${gaia}`);
    expect(filtrata.giorni.flatMap((g: { riunioni: Array<{ titolo: string }> }) => titoli(g.riunioni))).toEqual(['Steering Committee']);
    expect(filtrata.cartella).toEqual({ id: gaia, nome: 'Progetto Gaia', areaId: a });
  });
});

describe('POST /ingresso/collocazione', () => {
  it('sposta riunioni e serie già in Varde, con gli esiti per voce e gli avvisi', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const vecchia = await area('Alfa Progetto Gaia');
    const { alfa: a, gaia, fase3 } = await alfa();
    await riunione('dixit/sal', { area: 'Alfa Progetto Gaia', serie: 'SAL con Alfa' });
    await riunione('dixit/f3', { titolo: 'Fase 3, regole', area: 'Alfa Progetto Gaia' });
    t.vaiA('2026-12-01T11:00:00Z');
    const esito = await t.chiama('POST', '/ingresso/collocazione', {
      riunioni: [
        { chiave: 'dixit/sal', area: 'Alfa', cartella: 'Progetto Gaia' },
        { chiave: 'dixit/f3', area: 'Alfa', cartella: 'Progetto Gaia', progetto: 'Fase 3' },
        { chiave: 'dixit/sparita', area: 'Alfa' },
      ],
      serie: [
        { nome: 'sal con alfa', area: 'Alfa', cartella: 'Progetto Gai' },
        { nome: 'Status Update Review', area: 'Alfa' },
      ],
    }, 200, CLAUDE);
    expect(esito).toEqual({
      riunioni: [
        { chiave: 'dixit/sal', esito: 'spostata', area: 'Alfa', cartella: 'Progetto Gaia', progetto: null },
        { chiave: 'dixit/f3', esito: 'spostata', area: 'Alfa', cartella: 'Progetto Gaia', progetto: 'Fase 3' },
        { chiave: 'dixit/sparita', esito: 'non_trovata' },
      ],
      serie: [
        { nome: 'sal con alfa', esito: 'spostata', area: 'Alfa', cartella: null, progetto: null },
        { nome: 'Status Update Review', esito: 'non_trovata' },
      ],
      avvisi: ['Serie «sal con alfa»: La cartella «Progetto Gai» non c\'è nell\'Area «Alfa»: non si crea, e la serie resta fuori dalle cartelle.'],
    });
    expect(await colonne('dixit/sal')).toMatchObject({ area_id: a, cartella_id: gaia, progetto_id: null });
    expect(await colonne('dixit/f3')).toMatchObject({ area_id: a, cartella_id: null, progetto_id: fase3 });
    // Le riunioni spostate risultano modificate: la copia sul Mac le riscrive, con la cartella.
    const copiate = await t.chiama('GET', '/ingresso/riunioni?modificate_dal=2026-12-01T10:30:00Z', undefined, 200, CLAUDE);
    expect(copiate.map((r: { chiave: string; cartella: string | null }) => [r.chiave, r.cartella])).toEqual([['dixit/sal', 'Progetto Gaia'], ['dixit/f3', 'Progetto Gaia']]);
    expect(titoli(righe(await t.chiama('GET', `/viste/aree/${vecchia}`)))).toEqual([]);

    // Rimandata, la serie va nella cartella giusta.
    expect((await t.chiama('POST', '/ingresso/collocazione', { serie: [{ nome: 'SAL con Alfa', area: 'Alfa', cartella: 'Progetto Gaia' }] }, 200, CLAUDE)).avvisi).toEqual([]);
    expect((await t.pg.pool.query('select cartella_id from serie_riunioni')).rows).toEqual([{ cartella_id: gaia }]);
  });

  it('un dato che manca risponde 400 e non sposta niente', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await alfa();
    await riunione('dixit/sal', { area: 'Alfa' });
    await t.chiama('POST', '/ingresso/collocazione', { riunioni: [{ chiave: 'dixit/sal', area: 'Alfa', cartella: 'Progetto Gaia' }, { chiave: 'dixit/2' }] }, 400, CLAUDE);
    expect((await colonne('dixit/sal')).cartella_id).toBeNull();
    await t.chiama('POST', '/ingresso/collocazione', {}, 400, CLAUDE);
    await t.chiama('POST', '/ingresso/collocazione', { riunioni: 'tutte' }, 400, CLAUDE);
  });
});

describe('trasformazioni e spostamenti', () => {
  it('un\'Area che diventa progetto: le riunioni di una cartella la seguono, anche quando si unisce a quella con lo stesso nome; nel progetto entrano solo le dirette', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const vecchia = await area('Manutenzione Alfa');
    const { alfa: a, gaia } = await alfa();
    const suaGaia = await cartella(vecchia, 'progetto gaia');
    const contratti = await cartella(vecchia, 'Contratti');
    await riunione('dixit/unita', { titolo: 'SAL manutenzione', area: 'Manutenzione Alfa', cartella: 'progetto gaia', serie: 'SAL manutenzione' });
    await riunione('dixit/contratti', { titolo: 'Rinnovo dei contratti', area: 'Manutenzione Alfa', cartella: 'Contratti' });
    await riunione('dixit/diretta', { titolo: 'Riunione di area', area: 'Manutenzione Alfa', serie: 'Riunione di area' });

    const { id } = await t.chiama('POST', `/aree/${vecchia}/trasforma-in-progetto`, { areaId: a });
    expect(await colonne('dixit/unita')).toMatchObject({ area_id: a, cartella_id: gaia, progetto_id: null });
    expect(await colonne('dixit/contratti')).toMatchObject({ area_id: a, cartella_id: contratti, progetto_id: null });
    expect(await colonne('dixit/diretta')).toMatchObject({ area_id: a, cartella_id: null, progetto_id: id });
    const { rows } = await t.pg.pool.query('select nome, area_id, cartella_id, progetto_id from serie_riunioni order by nome');
    expect(rows).toEqual([
      { nome: 'Riunione di area', area_id: a, cartella_id: null, progetto_id: id },
      { nome: 'SAL manutenzione', area_id: a, cartella_id: gaia, progetto_id: null },
    ]);
    expect(titoli(righe(await t.chiama('GET', `/viste/cartelle/${gaia}`)))).toEqual(['SAL manutenzione']);
    expect(titoli(righe(await t.chiama('GET', `/viste/cartelle/${contratti}`)))).toEqual(['Rinnovo dei contratti']);
    expect(titoli(righe(await t.chiama('GET', `/viste/progetti/${id}`)))).toEqual(['Riunione di area']);
    await t.chiama('GET', `/viste/cartelle/${suaGaia}`, undefined, 404);
  });

  it('un progetto in un\'altra Area porta con sé le sue riunioni; quelle della cartella restano', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const { alfa: a, gaia, fase3 } = await alfa();
    const avt = await area('AVT');
    await riunione('dixit/f3', { area: 'Alfa', progetto: 'Fase 3' });
    await riunione('dixit/sal', { area: 'Alfa', cartella: 'Progetto Gaia' });
    await t.chiama('PATCH', `/progetti/${fase3}`, { areaId: avt, cartellaId: null });
    expect(await colonne('dixit/f3')).toMatchObject({ area_id: avt, cartella_id: null, progetto_id: fase3 });
    expect(await colonne('dixit/sal')).toMatchObject({ area_id: a, cartella_id: gaia });
    expect(titoli(righe(await t.chiama('GET', `/viste/cartelle/${gaia}`)))).toEqual(['SAL con Alfa']);
  });
});

describe('migrazione 0019_riunioni_cartelle', () => {
  it('è solo additiva: due colonne e due chiavi esterne che si svuotano eliminando la cartella', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const sql = readFileSync(join(CARTELLA_MIGRAZIONI, '0019_riunioni_cartelle.sql'), 'utf8');
    const istruzioni = sql.split('--> statement-breakpoint').map((x) => x.replace(/^--.*$/gm, '').trim()).filter(Boolean);
    expect(istruzioni).toHaveLength(4);
    for (const i of istruzioni) expect(i).toMatch(/^ALTER TABLE "(riunioni|serie_riunioni)" ADD (COLUMN "cartella_id" uuid|CONSTRAINT .* ON DELETE set null ON UPDATE no action);$/);
    const { rows } = await t.pg.pool.query(`
      select c.conrelid::regclass::text as tabella, c.confdeltype as cancella
      from pg_constraint c where c.contype = 'f' and c.confrelid = 'cartelle'::regclass and c.conrelid::regclass::text in ('riunioni', 'serie_riunioni')
      order by 1`);
    expect(rows).toEqual([{ tabella: 'riunioni', cancella: 'n' }, { tabella: 'serie_riunioni', cancella: 'n' }]);
  });
});
