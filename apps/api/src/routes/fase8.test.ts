// Domani, Settimana, il pannello di Oggi, il pulsante + e la rimozione dei corsi (0.9.0) sul
// database vero (`varde_test`). Giovedì 26 novembre 2026, le 10 a Roma.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { CARTELLA_MIGRAZIONI } from '../db/client';
import { eseguiGiroNotturno } from '../job/giroNotturno';
import { provaSulDb, titoli } from '../test/prova';

const t = provaSulDb('2026-11-26T09:00:00Z');

const nuova = async (dati: Record<string, unknown>) => (await t.chiama('POST', '/attivita', { contesto: 'lavoro', ...dati })).id as string;
const nuovaScheda = async (titolo: string, dati: Record<string, unknown> = {}) =>
  (await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo, colore: '#2f68c4', ...dati })).id as string;
const ogniVenerdi = async (titolo = 'Aggiornare piano di lavoro settimanale') =>
  (await t.chiama('POST', '/ricorrenze', { contesto: 'lavoro', titolo, regola: 'fissa', giorniSettimana: [5] })).id as string;

describe('Domani e Settimana', () => {
  it('ogni attività nel giorno in cui sarà in Oggi, con le ricorrenti previste', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    await nuova({ titolo: 'Organizzare riunione di follow up', pianificataIl: '2026-11-26' });
    await nuova({ titolo: 'Inviare PO firmato al fornitore', scadenza: '2026-11-27' });
    await nuova({ titolo: 'Rivedere il lavoro di Gianni', pianificataIl: '2026-11-27' });
    const stima = await nuova({ titolo: 'Stima CR Cleaning' });
    await t.chiama('POST', `/attivita/${stima}/delega`, { persona: 'Gianni Fabbri', canale: 'teams', sollecitoIl: '2026-11-27' });
    await nuova({ titolo: 'R: Nuove ricerche area GAIA', pianificataIl: '2026-11-30' });
    await ogniVenerdi();

    const domani = await t.chiama('GET', '/viste/domani?contesto=lavoro');
    expect(domani.il).toBe('2026-11-27');
    expect(titoli(domani.inScadenza)).toEqual(['Inviare PO firmato al fornitore']);
    expect(titoli(domani.solleciti)).toEqual(['Stima CR Cleaning']);
    expect(titoli(domani.pianificate)).toEqual(['Rivedere il lavoro di Gianni', 'Aggiornare piano di lavoro settimanale']);
    expect(domani.pianificate[1]).toMatchObject({ prevista: { il: '2026-11-27', spostabile: true }, ricorrenza: { regola: 'ogni venerdì' } });
    expect((await t.chiama('GET', '/viste/barra?contesto=lavoro')).conteggi).toMatchObject({ oggi: 1, domani: 4 });

    const settimana = await t.chiama('GET', '/viste/settimana?contesto=lavoro');
    expect(settimana.giorni.map((g: { data: string; stretto: boolean; attivita: unknown[] }) => [g.data, g.stretto, g.attivita.length])).toEqual([
      ['2026-11-26', false, 1], ['2026-11-27', false, 4], ['2026-11-28', true, 0], ['2026-11-29', true, 0],
      ['2026-11-30', false, 1], ['2026-12-01', false, 0], ['2026-12-02', false, 0],
    ]);
    expect(settimana.giorni[1].attivita.map((a: { titolo: string; tipo: string }) => a.tipo))
      .toEqual(['in-scadenza', 'sollecito', 'pianificata', 'pianificata']);
  });

  it('di venerdì, nel Lavoro, Domani è lunedì', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    t.vaiA('2026-11-27T09:00:00Z');
    await nuova({ titolo: 'Lunedì', pianificataIl: '2026-11-30' });
    const domani = await t.chiama('GET', '/viste/domani?contesto=lavoro');
    expect(domani.il).toBe('2026-11-30');
    expect(titoli(domani.pianificate)).toEqual(['Lunedì']);
  });

  it('spostare una card: in avanti conta un rinvio, indietro no; una delega sposta il sollecito', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const id = await nuova({ titolo: 'Preparare SAL mensile', pianificataIl: '2026-11-27' });
    await t.chiama('POST', `/attivita/${id}/rinvia`, { data: '2026-12-01' });
    expect((await t.chiama('GET', `/attivita/${id}`)).attivita).toMatchObject({ pianificataIl: '2026-12-01', rinvii: 1 });
    await t.chiama('POST', `/attivita/${id}/rinvia`, { data: '2026-11-26' });
    expect((await t.chiama('GET', `/attivita/${id}`)).attivita).toMatchObject({ pianificataIl: '2026-11-26', rinvii: 1 });

    const delega = await nuova({ titolo: 'Report test Go Live' });
    await t.chiama('POST', `/attivita/${delega}/delega`, { persona: 'Lorenzo Carli', canale: 'voce' });
    await t.chiama('POST', `/attivita/${delega}/rinvia`, { data: '2026-12-02' });
    expect((await t.chiama('GET', `/attivita/${delega}`)).attivita).toMatchObject({ sollecitoIl: '2026-12-02', rinvii: 0, pianificataIl: null });
  });
});

describe('occorrenza prevista', () => {
  it('nasce al giorno scelto, conta il rinvio, e alla sua data non nasce una seconda volta', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const r = await ogniVenerdi();
    const { id } = await t.chiama('POST', `/ricorrenze/${r}/occorrenza`, { il: '2026-11-27', data: '2026-11-30' });
    expect((await t.chiama('GET', `/attivita/${id}`)).attivita).toMatchObject({ pianificataIl: '2026-11-30', rinvii: 1, origine: 'ricorrenza', ricorrenzaId: r });
    expect((await t.chiama('GET', '/ricorrenze?contesto=lavoro'))[0].prossimaIl).toBe('2026-12-04');
    // Ce n'è già una aperta: non se ne sposta un'altra, e non se ne prevedono.
    await t.chiama('POST', `/ricorrenze/${r}/occorrenza`, { il: '2026-12-04', data: '2026-12-04' }, 409);
    const settimana = await t.chiama('GET', '/viste/settimana?contesto=lavoro');
    expect(settimana.giorni.flatMap((g: { data: string; attivita: Array<{ titolo: string }> }) => g.attivita.map(() => g.data))).toEqual(['2026-11-30']);

    // Il giro notturno di venerdì non crea l'occorrenza del 27: è già nata.
    await eseguiGiroNotturno(t.pg.db, new Date('2026-11-26T23:30:00Z'), 'Europe/Rome');
    const { rows } = await t.pg.pool.query('select count(*)::int as n from attivita where ricorrenza_id = $1', [r]);
    expect(rows[0].n).toBe(1);
  });

  it('dalla spunta di Domani nasce già fatta; si sposta solo la prossima, e non nel passato', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const r = (await t.chiama('POST', '/ricorrenze', { contesto: 'lavoro', titolo: 'Verificare il lavoro di Gianni', regola: 'dal_completamento', intervalloGiorni: 4, prossimaIl: '2026-11-27' })).id;
    await t.chiama('POST', `/ricorrenze/${r}/occorrenza`, { il: '2026-11-28', data: '2026-11-28' }, 409);
    await t.chiama('POST', `/ricorrenze/${r}/occorrenza`, { il: '2026-11-27', data: '2026-11-25' }, 400);
    const { id } = await t.chiama('POST', `/ricorrenze/${r}/occorrenza`, { il: '2026-11-27', data: '2026-11-27', fatta: true });
    expect((await t.chiama('GET', `/attivita/${id}`)).attivita).toMatchObject({ stato: 'fatta', pianificataIl: '2026-11-27' });
    // Dal completamento: la prossima si conta da oggi, il giorno in cui è stata fatta.
    expect((await t.chiama('GET', '/ricorrenze?contesto=lavoro'))[0]).toMatchObject({ prossimaIl: '2026-11-30', ultimaFattaIl: '2026-11-26' });
  });
});

describe('il pannello di Oggi', () => {
  it('In attesa con tutte le deleghe; le prossime azioni senza data, che «Oggi» porta in Da fare oggi', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const seq = await nuovaScheda('Analisi Tecnica Cleaning');
    const par = await nuovaScheda('Recruiting');
    await t.chiama('PATCH', `/schede/${par}`, { modalita: 'parallela' });
    await t.chiama('POST', `/schede/${seq}/stato`, { stato: 'in_corso' });
    const monitorare = await nuova({ titolo: 'Monitorare Sviluppo CR Cleaning', schedaId: seq });
    await nuova({ titolo: 'Secondo task', schedaId: seq });
    await nuova({ titolo: 'Fissare secondo colloquio', schedaId: par });
    await nuova({ titolo: 'Definire il profilo', schedaId: par });
    const report = await nuova({ titolo: 'Report test Go Live' });
    await t.chiama('POST', `/attivita/${report}/delega`, { persona: 'Lorenzo Carli', sollecitoIl: '2026-12-02' });
    const mail = await nuova({ titolo: 'Mail a Legal' });
    await t.chiama('POST', `/attivita/${mail}/delega`, { persona: 'Legal', tipo: 'risposta', sollecitoIl: '2026-11-30' });

    const p = await t.chiama('GET', '/viste/pannello?contesto=lavoro');
    expect(titoli(p.inAttesa)).toEqual(['Mail a Legal', 'Report test Go Live']);
    expect(titoli(p.prossimeAzioni)).toEqual(['Monitorare Sviluppo CR Cleaning', 'Fissare secondo colloquio', 'Definire il profilo']);

    await t.chiama('POST', `/attivita/${monitorare}/rinvia`, { data: '2026-11-26' });
    expect(titoli((await t.chiama('GET', '/viste/oggi?contesto=lavoro')).daFareOggi)).toEqual(['Monitorare Sviluppo CR Cleaning']);
    expect(titoli((await t.chiama('GET', '/viste/pannello?contesto=lavoro')).prossimeAzioni)).toEqual(['Fissare secondo colloquio', 'Definire il profilo']);
    expect((await t.chiama('GET', `/attivita/${monitorare}`)).attivita.rinvii).toBe(0);

    // Trascinata sul riquadro in basso della Settimana: la data si toglie, e torna fra le prossime azioni.
    await t.chiama('PATCH', `/attivita/${monitorare}`, { pianificataIl: null });
    expect(titoli((await t.chiama('GET', '/viste/pannello?contesto=lavoro')).prossimeAzioni)[0]).toBe('Monitorare Sviluppo CR Cleaning');
  });
});

describe('Nuova attività dal pulsante +', () => {
  it('i dati della finestra, e l\'attività con Area, Un giorno o delega', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const area = (await t.chiama('POST', '/aree', { contesto: 'lavoro', nome: 'Alfa Progetto Gaia' })).id;
    const scheda = await nuovaScheda('Ottimizzatori', { area: 'Alfa Progetto Gaia' });
    await nuovaScheda('Senza area');
    const v = await t.chiama('GET', '/viste/nuova-attivita?contesto=lavoro');
    expect(v.aree).toEqual([{ id: area, nome: 'Alfa Progetto Gaia' }]);
    expect(v.schede.map((s: { titolo: string; areaId: string | null }) => [s.titolo, s.areaId])).toEqual([['Ottimizzatori', area], ['Senza area', null]]);
    expect(v.sollecitoPredefinito).toBe('2026-12-01');
    expect(v).toMatchObject({ oggi: '2026-11-26', domani: '2026-11-27' });

    const sciolta = await nuova({ titolo: 'Chiamare Pirozzi per la demo', areaId: area, pianificataIl: '2026-11-26', scadenza: '2026-12-04' });
    expect((await t.chiama('GET', `/attivita/${sciolta}`)).attivita).toMatchObject({ areaId: area, schedaId: null, scadenza: '2026-12-04' });

    const unGiorno = await nuova({ titolo: 'Idea per il prossimo anno', schedaId: scheda, unGiorno: true, pianificataIl: '2026-11-26' });
    expect((await t.chiama('GET', `/attivita/${unGiorno}`)).attivita).toMatchObject({ stato: 'un_giorno', pianificataIl: null });

    const delegata = await nuova({ titolo: 'Stima CR Cleaning', schedaId: scheda, persona: 'Gianni Fabbri', pianificataIl: '2026-11-26' });
    expect((await t.chiama('GET', `/attivita/${delegata}`)).attivita).toMatchObject({
      delegataIl: '2026-11-26', sollecitoIl: '2026-12-01', pianificataIl: null, tipoAttesa: 'delega', persona: { nome: 'Gianni Fabbri' },
    });
    expect(titoli((await t.chiama('GET', '/viste/pannello?contesto=lavoro')).inAttesa)).toEqual(['Stima CR Cleaning']);

    await t.chiama('POST', '/attivita', { contesto: 'lavoro', titolo: 'No', unGiorno: true, persona: 'Legal' }, 400);
  });
});

describe('rimozione dei corsi', () => {
  it('la migrazione 0011 cancella le schede dei corsi, i loro task e le Aree con solo i corsi', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const q = (sql: string, valori: unknown[] = []) => t.pg.pool.query(sql, valori);
    const corsoIa = (await q("insert into aree (contesto, nome) values ('lavoro', 'Corso IA') returning id")).rows[0].id;
    const clienti = (await q("insert into aree (contesto, nome) values ('lavoro', 'Clienti') returning id")).rows[0].id;
    const corsi = (await q("insert into schede (contesto, titolo, colore, tipo, area_id, stato) values ('lavoro', 'Corsi', '#a16207', 'corso', $1, 'in_corso') returning id", [corsoIa])).rows[0].id;
    const corsi2 = (await q("insert into schede (contesto, titolo, colore, tipo, area_id) values ('lavoro', 'Corsi clienti', '#a16207', 'corso', $1) returning id", [clienti])).rows[0].id;
    const normale = (await q("insert into schede (contesto, titolo, colore, area_id) values ('lavoro', 'Offerta Nimbo', '#2f68c4', $1) returning id", [clienti])).rows[0].id;
    const lezione = (await q("insert into attivita (contesto, titolo, scheda_id) values ('lavoro', 'Corso B', $1) returning id", [corsi])).rows[0].id;
    await q("insert into attivita (contesto, titolo, scheda_id) values ('lavoro', 'Corso C', $1)", [corsi2]);
    await q("insert into attivita (contesto, titolo, scheda_id) values ('lavoro', 'Mail a Legal', $1)", [normale]);
    await q("insert into lezioni (scheda_id, corso_id, corso, avviata_at, controllo_at) values ($1, $2, 'Corso B', now(), now())", [corsi, lezione]);
    await q("insert into corsi_stato (scheda_id, pausa_fino) values ($1, now())", [corsi]);
    await q("insert into notifiche_inviate (chiave, tipo) values ('avvio:x:2026-11-26', 'avvio'), ('solleciti:lavoro:2026-11-26', 'solleciti')");
    await q("insert into inbox_voci (contesto, fonte, richiesta_testuale, attivita_id) values ('lavoro', 'appunto', 'Iscriversi al corso', $1)", [lezione]);

    // Le copie si ricreano a ogni prova: la migrazione le ha già create, vuote, sul database dei test.
    const copie = ['aree', 'schede', 'attivita', 'collegamenti_posta', 'inbox_voci', 'lezioni', 'stato', 'notifiche_inviate'].map((t) => `copia_corsi_${t}`);
    await q(`drop table if exists ${copie.join(', ')}`);
    const sql = readFileSync(join(CARTELLA_MIGRAZIONI, '0011_rimozione_corsi.sql'), 'utf8');
    for (const istruzione of sql.split('--> statement-breakpoint')) await q(istruzione);

    const conta = async (tabella: string) => (await q(`select count(*)::int as n from ${tabella}`)).rows[0].n;
    expect((await q('select nome from aree order by nome')).rows.map((r) => r.nome)).toEqual(['Clienti']);
    expect((await q('select titolo from schede')).rows.map((r) => r.titolo)).toEqual(['Offerta Nimbo']);
    expect((await q('select titolo from attivita')).rows.map((r) => r.titolo)).toEqual(['Mail a Legal']);
    expect([await conta('lezioni'), await conta('corsi_stato')]).toEqual([0, 0]);
    expect((await q('select chiave from notifiche_inviate')).rows.map((r) => r.chiave)).toEqual(['solleciti:lavoro:2026-11-26']);
    expect((await q('select attivita_id from inbox_voci')).rows).toEqual([{ attivita_id: null }]);
    // Il backup della migrazione: ogni riga cancellata o cambiata, com'era prima.
    expect((await q('select nome from copia_corsi_aree')).rows.map((r) => r.nome)).toEqual(['Corso IA']);
    expect((await q('select titolo from copia_corsi_schede order by titolo')).rows.map((r) => r.titolo)).toEqual(['Corsi', 'Corsi clienti']);
    expect((await q('select titolo from copia_corsi_attivita order by titolo')).rows.map((r) => r.titolo)).toEqual(['Corso B', 'Corso C']);
    expect([await conta('copia_corsi_lezioni'), await conta('copia_corsi_stato'), await conta('copia_corsi_notifiche_inviate')]).toEqual([1, 1, 1]);
    expect((await q('select attivita_id from copia_corsi_inbox_voci')).rows).toEqual([{ attivita_id: lezione }]);
    expect(normale).toBeTruthy();
    expect(clienti).toBeTruthy();
  });

  it('le rotte dei corsi non ci sono più', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const s = await nuovaScheda('Qualsiasi');
    await t.chiama('POST', `/corsi/${s}/avviata`, undefined, 404);
  });
});
