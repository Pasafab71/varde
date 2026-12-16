// L'eliminazione di un'Area vuota sul database vero (`varde_test`), martedì 1° dicembre 2026. Nel codice
// l'attività è una «scheda» e il task un'«attività».
import { describe, it, expect } from 'vitest';
import { TOKEN_GIRO } from '../test/accesso';
import { provaSulDb } from '../test/prova';

const t = provaSulDb('2026-12-01T09:00:00Z');
const CLAUDE = { 'x-servizio-client-id': TOKEN_GIRO };
const colore = '#0ea5e9';
const area = async (nome: string) => (await t.chiama('POST', '/aree', { contesto: 'lavoro', nome })).id as string;
const nomiAree = async () => (await t.chiama('GET', '/aree?contesto=lavoro')).map((a: { nome: string }) => a.nome);

describe('eliminazione di un\'Area', () => {
  it('con un task aperto, un progetto o una riunione dentro risponde 409 e dice che cosa contiene', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const id = await area('Alfa Progetto Gaia');
    await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Aggiornare il budget', areaId: id });
    await t.chiama('POST', '/progetti', { contesto: 'lavoro', areaId: id, nome: 'Fase 3' });
    await t.chiama('POST', '/ingresso/riunione', { contesto: 'lavoro', chiave: 'r/1', titolo: 'SAL', data: '2026-11-10', area: 'Alfa Progetto Gaia', resoconto: '<p>x</p>' }, 200, CLAUDE);
    expect(await t.chiama('GET', `/aree/${id}/contenuto`)).toEqual({
      cartelle: 0, progetti: 1, attivita: 0, task: 1, ricorrenti: 0, riunioni: 1, serie: 0, attivitaChiuse: 0, taskChiusi: 0,
    });
    const r = await t.chiama('DELETE', `/aree/${id}`, undefined, 409);
    expect(r.errore).toBe('L\'Area «Alfa Progetto Gaia» non è vuota: contiene 1 progetto, 1 task aperto e 1 riunione. Sposta o elimina quello che contiene, poi elimina l\'Area.');
    expect(await nomiAree()).toContain('Alfa Progetto Gaia');
  });

  it('vuota si elimina: le attività chiuse e i task fatti restano, senza Area', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const id = await area('Vecchia');
    await area('Alfa');
    const scheda = (await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Offerta chiusa', area: 'Vecchia', colore })).id as string;
    const passo = (await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Mandare l\'offerta', schedaId: scheda })).id as string;
    await t.chiama('POST', `/attivita/${passo}/fatta`);
    await t.chiama('POST', `/schede/${scheda}/chiudi`);
    const task = (await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'Chiamare Ferro', areaId: id })).id as string;
    await t.chiama('POST', `/attivita/${task}/fatta`);

    expect(await t.chiama('GET', `/aree/${id}/contenuto`)).toMatchObject({ attivita: 0, task: 0, attivitaChiuse: 1, taskChiusi: 1 });
    expect(await t.chiama('DELETE', `/aree/${id}`)).toEqual({ ok: true, attivitaChiuse: 1, taskChiusi: 1 });
    expect(await nomiAree()).toEqual(['Alfa']);
    expect((await t.chiama('GET', `/schede/${scheda}`)).scheda).toMatchObject({ titolo: 'Offerta chiusa', areaId: null, stato: 'chiusa' });
    expect((await t.chiama('GET', `/attivita/${task}`)).attivita).toMatchObject({ titolo: 'Chiamare Ferro', areaId: null });
    await t.chiama('GET', `/aree/${id}/contenuto`, undefined, 404);
    await t.chiama('DELETE', `/aree/${id}`, undefined, 404);
  });
});
