// Deleghe e In attesa sul database vero (`varde_test`). Martedì 17 novembre 2026, le 10 a Roma.
import { describe, it, expect } from 'vitest';
import { eseguiGiroNotturno } from '../job/giroNotturno';
import { provaSulDb, titoli } from '../test/prova';

const t = provaSulDb('2026-11-17T09:00:00Z');

const nuovaAttivita = async (dati: Record<string, unknown>) =>
  (await t.chiama('POST', '/attivita', { contesto: 'lavoro', ...dati })).id as string;

describe('delega', () => {
  it('delegare crea la persona, propone il sollecito a 3 giorni lavorativi e toglie l\'attività da Oggi', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const id = await nuovaAttivita({ titolo: 'Dati di consumo', pianificataIl: '2026-11-17' });
    const prima = await t.chiama('GET', `/attivita/${id}`);
    expect(prima.sollecitoPredefinito).toBe('2026-11-20');

    await t.chiama('POST', `/attivita/${id}/delega`, { persona: '  Marco   Bianchi ', canale: 'mail' });
    const d = await t.chiama('GET', `/attivita/${id}`);
    expect(d.attivita).toMatchObject({ delegataIl: '2026-11-17', canale: 'mail', sollecitoIl: '2026-11-20', pianificataIl: null });
    expect(d.attivita.persona.nome).toBe('Marco Bianchi');
    expect(d.persone.map((p: { nome: string }) => p.nome)).toEqual(['Marco Bianchi']);

    const oggi = await t.chiama('GET', '/viste/oggi?contesto=lavoro');
    expect(oggi.daFareOggi).toEqual([]);
    expect(oggi.solleciti).toEqual([]);

    // La stessa persona scritta diversa non si duplica.
    const altra = await nuovaAttivita({ titolo: 'Capitolato' });
    await t.chiama('POST', `/attivita/${altra}/delega`, { persona: 'marco bianchi', sollecitoIl: '2026-11-17' });
    expect((await t.chiama('GET', '/persone')).length).toBe(1);

    const barra = await t.chiama('GET', '/viste/barra?contesto=lavoro');
    expect(barra.conteggi).toEqual({ inbox: 0, oggi: 1, domani: 0, tutte: 2, inAttesa: 2, unGiorno: 0 });
  });

  it('Metti in attesa: il task della scheda resta la prossima azione, esce da Oggi e torna al sollecito', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const scheda = (await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Offerta rinnovo', colore: '#7c3aed' })).id;
    await t.chiama('POST', `/schede/${scheda}/stato`, { stato: 'in_corso' });
    const mail = await nuovaAttivita({ titolo: 'Mail a Legal', schedaId: scheda, pianificataIl: '2026-11-17' });
    await nuovaAttivita({ titolo: 'Preparare l\'offerta', schedaId: scheda });
    expect(titoli((await t.chiama('GET', '/viste/oggi?contesto=lavoro')).daFareOggi)).toEqual(['Mail a Legal']);

    await t.chiama('POST', `/attivita/${mail}/delega`, { persona: 'Legal', canale: 'mail', tipo: 'risposta' });
    const d = (await t.chiama('GET', `/attivita/${mail}`)).attivita;
    expect(d).toMatchObject({ tipoAttesa: 'risposta', delegataIl: '2026-11-17', sollecitoIl: '2026-11-20', pianificataIl: null });
    expect(d.persona.nome).toBe('Legal');

    // Non è più da fare oggi, e il task dopo non parte: la scheda aspetta la risposta.
    const oggi = await t.chiama('GET', '/viste/oggi?contesto=lavoro');
    expect(oggi.daFareOggi).toEqual([]);
    expect(oggi.solleciti).toEqual([]);
    const v = await t.chiama('GET', `/schede/${scheda}`);
    expect(v.prossimaAzioneId).toBe(mail);
    const card = (await t.chiama('GET', '/viste/in-corso?contesto=lavoro')).schede[0];
    expect(card.prossimaAzione).toMatchObject({ titolo: 'Mail a Legal', attesa: 'risposta', risposta: false });

    // In attesa la mostra, con il suo tipo. Modificarla senza tipo la lascia un'attesa.
    const attesa = await t.chiama('GET', '/viste/in-attesa?contesto=lavoro&raggruppa=persona');
    expect(attesa.gruppi[0].attivita[0]).toMatchObject({ titolo: 'Mail a Legal', tipoAttesa: 'risposta' });
    await t.chiama('POST', `/attivita/${mail}/delega`, { persona: 'Legal', sollecitoIl: '2026-11-17' });
    expect((await t.chiama('GET', `/attivita/${mail}`)).attivita).toMatchObject({ tipoAttesa: 'risposta', canale: null });
    expect(titoli((await t.chiama('GET', '/viste/oggi?contesto=lavoro')).solleciti)).toEqual(['Mail a Legal']);

    // Arrivata la risposta, «Segna come fatta» fa partire il task dopo.
    await t.chiama('POST', `/attivita/${mail}/fatta`);
    expect((await t.chiama('GET', `/schede/${scheda}`)).prossimaAzioneId).not.toBe(mail);
    expect((await t.chiama('GET', '/viste/in-corso?contesto=lavoro')).schede[0].prossimaAzione)
      .toMatchObject({ titolo: 'Preparare l\'offerta', attesa: null });

    await t.chiama('POST', `/attivita/${mail}/delega`, { persona: 'Legal', tipo: 'risposta' }, 409);
  });

  it('Togli dall\'attesa riporta il task a Fabrizio per oggi, e la prossima volta è di nuovo una delega', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const id = await nuovaAttivita({ titolo: 'Mail a Matteo' });
    await t.chiama('POST', `/attivita/${id}/delega`, { persona: 'Matteo', tipo: 'risposta' });
    await t.chiama('POST', `/attivita/${id}/delega`, { persona: 'Matteo', tipo: 'boh' }, 400);
    await t.chiama('POST', `/attivita/${id}/ripresa-in-carico`);
    expect((await t.chiama('GET', `/attivita/${id}`)).attivita).toMatchObject({ personaId: null, tipoAttesa: 'delega', pianificataIl: '2026-11-17' });
    await t.chiama('POST', `/attivita/${id}/delega`, { persona: 'Matteo' });
    expect((await t.chiama('GET', `/attivita/${id}`)).attivita.tipoAttesa).toBe('delega');
  });

  it('i dati della delega si controllano', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const id = await nuovaAttivita({ titolo: 'Dati' });
    await t.chiama('POST', `/attivita/${id}/delega`, { persona: '' }, 400);
    await t.chiama('POST', `/attivita/${id}/delega`, { persona: 'Marco', canale: 'piccione' }, 400);
    await t.chiama('POST', `/attivita/${id}/sollecitato`, undefined, 409);
  });

  it('alla data di sollecito compare fra i Solleciti; Domani sposta il sollecito senza contare un rinvio', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const id = await nuovaAttivita({ titolo: 'Capitolato' });
    await t.chiama('POST', `/attivita/${id}/delega`, { persona: 'Giulia Verdi', canale: 'teams', sollecitoIl: '2026-11-16' });
    let oggi = await t.chiama('GET', '/viste/oggi?contesto=lavoro');
    expect(titoli(oggi.solleciti)).toEqual(['Capitolato']);
    expect(oggi.solleciti[0].persona.nome).toBe('Giulia Verdi');

    await t.chiama('POST', `/attivita/${id}/rinvia`, { data: '2026-11-18' });
    const d = (await t.chiama('GET', `/attivita/${id}`)).attivita;
    expect(d).toMatchObject({ sollecitoIl: '2026-11-18', rinvii: 0, pianificataIl: null });
    oggi = await t.chiama('GET', '/viste/oggi?contesto=lavoro');
    expect(oggi.solleciti).toEqual([]);
  });

  it('Sollecitato sposta il sollecito di 3 giorni lavorativi da oggi; Ripresa in carico la riporta in Da fare oggi', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const id = await nuovaAttivita({ titolo: 'Capitolato' });
    await t.chiama('POST', `/attivita/${id}/delega`, { persona: 'Giulia Verdi', sollecitoIl: '2026-11-16' });
    expect((await t.chiama('POST', `/attivita/${id}/sollecitato`)).sollecitoIl).toBe('2026-11-20');

    await t.chiama('POST', `/attivita/${id}/ripresa-in-carico`);
    const d = (await t.chiama('GET', `/attivita/${id}`)).attivita;
    expect(d).toMatchObject({ personaId: null, delegataIl: null, sollecitoIl: null, pianificataIl: '2026-11-17' });
    expect(titoli((await t.chiama('GET', '/viste/oggi?contesto=lavoro')).daFareOggi)).toEqual(['Capitolato']);
  });

  it('In attesa raggruppa per persona, per scheda e per data di sollecito; Tutte filtra mie e delegate', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const scheda = (await t.chiama('POST', '/schede', { contesto: 'lavoro', titolo: 'Release 3.2', colore: '#15803d' })).id;
    await t.chiama('PATCH', `/schede/${scheda}`, { modalita: 'parallela' });
    const a = await nuovaAttivita({ titolo: 'Test di regressione', schedaId: scheda });
    const b = await nuovaAttivita({ titolo: 'Capitolato' });
    await nuovaAttivita({ titolo: 'Mia', pianificataIl: '2026-11-17' });
    await t.chiama('POST', `/attivita/${a}/delega`, { persona: 'Luca Ferro', sollecitoIl: '2026-11-23' });
    await t.chiama('POST', `/attivita/${b}/delega`, { persona: 'Giulia Verdi', sollecitoIl: '2026-11-17' });

    const perPersona = await t.chiama('GET', '/viste/in-attesa?contesto=lavoro');
    expect(perPersona.gruppi.map((g: { titolo: string }) => g.titolo)).toEqual(['Giulia Verdi', 'Luca Ferro']);
    const perScheda = await t.chiama('GET', '/viste/in-attesa?contesto=lavoro&raggruppa=scheda');
    expect(perScheda.gruppi.map((g: { titolo: string }) => g.titolo)).toEqual(['Release 3.2', 'Fuori dalle attività']);
    const perData = await t.chiama('GET', '/viste/in-attesa?contesto=lavoro&raggruppa=sollecito');
    expect(perData.gruppi.map((g: { titolo: string }) => g.titolo)).toEqual(['Oggi', 'lun 23 nov']);
    await t.chiama('GET', '/viste/in-attesa?contesto=lavoro&raggruppa=colore', undefined, 400);

    const mie = await t.chiama('GET', '/viste/tutte?contesto=lavoro&filtro=mie');
    expect(mie.totale).toBe(1);
    const delegate = await t.chiama('GET', '/viste/tutte?contesto=lavoro&filtro=delegate');
    expect(delegate.gruppi.find((g: { chiave: string }) => g.chiave === 'solleciti').attivita.map((x: { titolo: string }) => x.titolo)).toEqual(['Capitolato']);
    expect(delegate.gruppi.find((g: { chiave: string }) => g.chiave === 'pianificate').attivita.map((x: { titolo: string }) => x.titolo)).toEqual(['Test di regressione']);
  });

  it('il giro notturno non rinvia le delegate', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const id = await nuovaAttivita({ titolo: 'Capitolato', pianificataIl: '2026-11-16' });
    await t.chiama('POST', `/attivita/${id}/delega`, { persona: 'Giulia Verdi' });
    await t.pg.pool.query('update attivita set pianificata_il = $1 where id = $2', ['2026-11-16', id]);
    await eseguiGiroNotturno(t.pg.db, new Date('2026-11-17T23:30:00Z'), 'Europe/Rome');
    const d = (await t.chiama('GET', `/attivita/${id}`)).attivita;
    expect(d).toMatchObject({ pianificataIl: '2026-11-16', rinvii: 0 });
  });

  it('il nome e gli indirizzi di una persona si correggono; due persone non possono avere lo stesso nome', async (ctx) => {
    if (!t.attivo()) return ctx.skip();
    const a = await nuovaAttivita({ titolo: 'A' });
    const b = await nuovaAttivita({ titolo: 'B' });
    const { personaId: marco } = await t.chiama('POST', `/attivita/${a}/delega`, { persona: 'Marco' });
    await t.chiama('POST', `/attivita/${b}/delega`, { persona: 'Giulia' });
    await t.chiama('PATCH', `/persone/${marco}`, { nome: 'Marco Bianchi', email: [' M.Bianchi@Nordlab.example '] });
    expect(await t.chiama('GET', '/persone')).toMatchObject([{ nome: 'Giulia' }, { nome: 'Marco Bianchi', email: ['m.bianchi@nordlab.example'] }]);
    await t.chiama('PATCH', `/persone/${marco}`, { nome: 'giulia' }, 409);
    await t.chiama('PATCH', `/persone/${marco}`, { email: ['non è una mail'] }, 400);
  });
});
