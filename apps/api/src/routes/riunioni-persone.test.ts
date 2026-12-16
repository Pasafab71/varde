// Le modifiche alla vista Riunioni del 1° dicembre 2026 (docs/modifiche-riunioni.md) sul database vero
// (`varde_test`): nome breve ed esterna delle persone, riga dei partecipanti, minuta da inviare solo con
// un esterno, e le riunioni modificate per la copia sul Mac. Martedì 1° dicembre 2026, le 11:25 a Roma.
import { describe, it, expect } from 'vitest';
import { TOKEN_GIRO } from '../test/accesso';
import { provaSulDb } from '../test/prova';

const t = provaSulDb('2026-12-01T10:25:00Z');
const CLAUDE = { 'x-servizio-client-id': TOKEN_GIRO };

const riunione = (chiave: string, dati: Record<string, unknown> = {}) => t.chiama('POST', '/ingresso/riunione', {
  contesto: 'lavoro', chiave, titolo: 'Manutenzione, Kubernetes, Avialink Servizi', data: '2026-11-30', ora: '10:00',
  resoconto: '<p>Resoconto.</p>', minuta: '<p>Minuta.</p>', ...dati,
}, 200, CLAUDE);
const persona = async (nome: string) => ((await t.chiama('GET', '/persone')) as Array<{ id: string; nome: string }>).find((p) => p.nome === nome)!;
const elenco = async () => (await t.chiama('GET', '/viste/riunioni?contesto=lavoro')).giorni.flatMap((g: { riunioni: unknown[] }) => g.riunioni);

describe('persone e partecipanti', () => {
  it('la riga dei partecipanti usa i nomi brevi, toglie Fabrizio e dice i parlanti da riconoscere', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await riunione('dixit/1', { partecipanti: ['Fabrizio', 'Lorenzo Carli', 'Gianni Fabbri'] });
    await riunione('dixit/2', { partecipanti: ['Fabrizio', 'Parlante A', 'Parlante B'] });
    await riunione('dixit/3', { partecipanti: ['Fabrizio'] });
    await riunione('dixit/4', { partecipanti: ['Lorenzo Carli', 'Mario Bisi', 'Gianni Fabbri', 'Luigi Neri', 'Valentina Candela'] });
    const testi = (await elenco()).map((r: { rigaPartecipanti: string | null }) => r.rigaPartecipanti);
    expect(testi).toHaveLength(4);
    expect(testi).toEqual(expect.arrayContaining(['con Lorenzo e Gianni', 'partecipanti da riconoscere', null, 'con Lorenzo, Mario e altri 3']));
  });

  it('nome breve ed esterna si correggono dalla persona e valgono per tutte le riunioni', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await riunione('dixit/5', { partecipanti: ['Lorenzo Carli', 'Mario Bisi'] });
    const bisi = await persona('Mario Bisi');
    // Senza esterni la minuta non è da inviare.
    expect((await elenco())[0]).toMatchObject({ rigaPartecipanti: 'con Lorenzo e Mario', statoMinuta: 'interna' });
    await t.chiama('PATCH', `/persone/${bisi.id}`, { esterno: true });
    expect((await elenco())[0]).toMatchObject({ rigaPartecipanti: 'con Lorenzo e Bisi', statoMinuta: 'da_inviare' });
    await t.chiama('PATCH', `/persone/${bisi.id}`, { nomeBreve: 'Ing. Bisi' });
    expect((await elenco())[0].rigaPartecipanti).toBe('con Lorenzo e Ing. Bisi');
    expect((await t.chiama('GET', '/persone')).find((p: { id: string }) => p.id === bisi.id)).toMatchObject({ nomeBreve: 'Ing. Bisi', esterno: true });
    // Vuoto torna a quello proposto; esterno null torna a quello ricavato dagli indirizzi.
    await t.chiama('PATCH', `/persone/${bisi.id}`, { nomeBreve: '', esterno: null });
    expect((await elenco())[0]).toMatchObject({ rigaPartecipanti: 'con Lorenzo e Mario', statoMinuta: 'interna' });
    await t.chiama('PATCH', `/persone/${bisi.id}`, { esterno: 'sì' }, 400);
  });
});

describe('riunioni modificate, per la copia sul Mac', () => {
  it('con modificate_dal: le riunioni create o modificate da allora, con tutti i campi', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await riunione('dixit/a', { partecipanti: ['Lorenzo Carli'], area: 'Alfa', serie: 'SAL Progetto Gaia' });
    t.vaiA('2026-12-01T11:00:00Z');
    await riunione('dixit/b', { titolo: 'Stima Atlante', partecipanti: ['Fabrizio', 'Mario Bisi'] });
    const tutte = await t.chiama('GET', '/ingresso/riunioni', undefined, 200, CLAUDE);
    expect(tutte.map((r: { chiave: string; modificata: string }) => [r.chiave, r.modificata])).toEqual([
      ['dixit/a', '2026-12-01T10:25:00.000Z'], ['dixit/b', '2026-12-01T11:00:00.000Z'],
    ]);
    const dopo = await t.chiama('GET', '/ingresso/riunioni?modificate_dal=2026-12-01T10:30:00Z', undefined, 200, CLAUDE);
    expect(dopo).toHaveLength(1);
    expect(dopo[0]).toMatchObject({
      chiave: 'dixit/b', titolo: 'Stima Atlante', data: '2026-11-30', ora: '10:00', area: null, minuta: '<p>Minuta.</p>', resoconto: '<p>Resoconto.</p>',
      partecipanti: [{ nome: 'Fabrizio', nomeBreve: 'Fabrizio', esterno: false }, { nome: 'Mario Bisi', nomeBreve: 'Mario', esterno: false }],
      rigaPartecipanti: 'con Mario', creata: '2026-12-01T11:00:00.000Z', modificata: '2026-12-01T11:00:00.000Z',
    });

    // Cambiare solo i partecipanti, o il nome breve di uno di loro, conta come modifica.
    t.vaiA('2026-12-01T12:00:00Z');
    const a = (await t.chiama('GET', '/viste/riunioni?contesto=lavoro')).giorni.flatMap((g: { riunioni: Array<{ id: string; titolo: string }> }) => g.riunioni)
      .find((r: { titolo: string }) => r.titolo !== 'Stima Atlante');
    await t.chiama('PATCH', `/riunioni/${a.id}`, { partecipanti: ['Lorenzo Carli', 'Gianni Fabbri'] });
    t.vaiA('2026-12-01T13:00:00Z');
    await t.chiama('PATCH', `/persone/${(await persona('Mario Bisi')).id}`, { nomeBreve: 'Bisi' });
    const ancora = await t.chiama('GET', '/ingresso/riunioni?modificate_dal=2026-12-01T11:30:00Z', undefined, 200, CLAUDE);
    expect(ancora.map((r: { chiave: string; modificata: string; rigaPartecipanti: string }) => [r.chiave, r.modificata, r.rigaPartecipanti])).toEqual([
      ['dixit/a', '2026-12-01T12:00:00.000Z', 'con Lorenzo e Gianni'], ['dixit/b', '2026-12-01T13:00:00.000Z', 'con Bisi'],
    ]);
    expect((await t.chiama('GET', '/ingresso/riunioni?modificate_dal=ieri', undefined, 400, CLAUDE)).errore).toMatch(/modificate_dal/);
  });
});
