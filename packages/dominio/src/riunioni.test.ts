// Le riunioni: minuta, riunioni nuove, serie, aperte dalla precedente, mesi, Inbox raggruppata, viste.
// Venerdì 27 novembre 2026.

import { describe, it, expect } from 'vitest';
import { IMPOSTAZIONI_PREDEFINITE } from './impostazioni';
import { gruppiInbox, type VoceInbox } from './inbox';
import { vistaInbox, vistaPannello, vistaRiunione, vistaRiunioni, vistaRiunioniPerArea, type DatiContesto } from './risposte';
import {
  ancoraAperteDallaPrecedente, cartellaDellaRiunione, collocazioneCoerente, dividiTitolo, giornoBreve, inizioPeriodo, intestazioneGiorno, raggruppaPerMese, vociRiquadro, riunioneIn, riunioniNuove, statoMinuta, testoPartecipanti, testoSemplice, titoloMese, vicineNellaSerie,
  type RiunioneCompleta,
} from './riunioni';
import { attivita, progetto, riunione, scheda } from './test/fixture';

const OGGI = '2026-11-27';
const g = { oggi: OGGI, imp: IMPOSTAZIONI_PREDEFINITE, fuso: 'Europe/Rome' };

const voce = (dati: Partial<VoceInbox>): VoceInbox => ({
  id: 'v', contesto: 'lavoro', fonte: 'claude', messageId: null, threadId: null, mittenteNome: null, mittenteEmail: null, dataMail: null,
  oggetto: null, richiesta: 'Comunichi tu la data ad Alfa?', tipo: 'da_fare', propostaSchedaId: null, propostaAreaId: null,
  propostaTitolo: null, propostaScadenza: null, propostaPianificata: null, riferimento: null, casella: null, stato: 'da_smistare', rientro: null,
  dispositivo: null, riunioneId: null, motivo: null, creataAt: '2026-11-27T08:00:00Z', ...dati,
});

const vuoti = (): DatiContesto => ({
  contesto: 'lavoro', aree: [], schede: [], attivita: [], persone: [], ricorrenze: [], voci: [], progetti: [], riunioni: [], serie: [],
});

describe('minuta', () => {
  it('assente, da inviare, inviata', () => {
    expect(statoMinuta({ haMinuta: false, minutaInviataIl: null })).toBe('assente');
    expect(statoMinuta({ haMinuta: true, minutaInviataIl: null })).toBe('da_inviare');
    expect(statoMinuta({ haMinuta: true, minutaInviataIl: '2026-11-25' })).toBe('inviata');
  });
});

describe('riunioni nuove', () => {
  it('quelle non ancora aperte, dalla più recente (criterio 5: aperta, esce)', () => {
    const vecchia = riunione({ id: 'a', data: '2026-11-25', ora: '10:00' });
    const recente = riunione({ id: 'b', data: '2026-11-26', ora: '11:00' });
    const aperta = riunione({ id: 'c', data: '2026-11-26', ora: '15:00', apertaAt: '2026-11-26T16:00:00Z' });
    expect(riunioniNuove([vecchia, aperta, recente]).map((r) => r.id)).toEqual(['b', 'a']);
  });
});

describe('serie', () => {
  const sal1 = riunione({ id: 'sal1', serieId: 's', data: '2026-11-18', ora: '10:00' });
  const sal2 = riunione({ id: 'sal2', serieId: 's', data: '2026-11-25', ora: '10:00' });
  const sal3 = riunione({ id: 'sal3', serieId: 's', data: '2026-12-02', ora: '10:00' });
  const altra = riunione({ id: 'altra', serieId: null, data: '2026-11-20' });

  it('precedente e successiva per data e ora, solo nella stessa serie', () => {
    expect(vicineNellaSerie(sal2, [sal3, altra, sal1, sal2])).toEqual({ precedente: sal1, successiva: sal3 });
    expect(vicineNellaSerie(sal1, [sal1, sal2]).precedente).toBeNull();
    expect(vicineNellaSerie(altra, [sal1, altra]).precedente).toBeNull();
  });

  it('nella seconda riunione: le attività nate dalla prima ancora aperte (criterio 8)', () => {
    const aperta = attivita({ titolo: 'Mandare ad Alfa il piano dei test', riunioneId: 'sal1' });
    const delegata = attivita({ titolo: 'Regole di assegnazione', riunioneId: 'sal1', personaId: 'p1' });
    const fatta = attivita({ titolo: 'Piano ferie', riunioneId: 'sal1', stato: 'fatta' });
    const diQuesta = attivita({ titolo: 'Data del prototipo', riunioneId: 'sal2' });
    const r = ancoraAperteDallaPrecedente(sal2, [sal1, sal2], [aperta, delegata, fatta, diQuesta]);
    expect(r.precedente?.id).toBe('sal1');
    expect(r.attivita.map((a) => a.titolo)).toEqual(['Mandare ad Alfa il piano dei test', 'Regole di assegnazione']);
    expect(ancoraAperteDallaPrecedente(sal1, [sal1, sal2], [aperta]).attivita).toEqual([]);
  });
});

describe('elenchi', () => {
  it('per mese, nell\'ordine dato', () => {
    const m = raggruppaPerMese([riunione({ data: '2026-11-26' }), riunione({ data: '2026-11-03' }), riunione({ data: '2026-10-30' })]);
    expect(m.map((x) => [x.titolo, x.riunioni.length])).toEqual([['Novembre 2026', 2], ['Ottobre 2026', 1]]);
    expect(titoloMese('2027-01')).toBe('Gennaio 2027');
  });

  it('al massimo tre partecipanti, poi «+N»', () => {
    expect(testoPartecipanti(['Lorenzo', 'Gianni'])).toBe('Lorenzo, Gianni');
    expect(testoPartecipanti(['Donata', 'Lorenzo', 'Andrea', 'Davide', 'Giovanni', 'Marta', 'Ugo'])).toBe('Donata, Lorenzo, Andrea +4');
  });

  it('una riunione di una scheda sta anche nel progetto e nell\'Area della scheda', () => {
    const schede = new Map([['onb', { areaId: 'alfa', progettoId: 'gaia' }]]);
    const progetti = new Map([['gaia', { areaId: 'alfa' }]]);
    const r = riunione({ schedaId: 'onb' });
    expect(riunioneIn(r, { area: 'alfa' }, schede, progetti)).toBe(true);
    expect(riunioneIn(r, { progetto: 'gaia' }, schede, progetti)).toBe(true);
    expect(riunioneIn(r, { scheda: 'onb' }, schede, progetti)).toBe(true);
    expect(riunioneIn(r, { area: 'nimbo' }, schede, progetti)).toBe(false);
    expect(riunioneIn(riunione({ progettoId: 'gaia' }), { area: 'alfa' }, schede, progetti)).toBe(true);
    expect(riunioneIn(riunione({ areaId: 'alfa' }), { progetto: 'gaia' }, schede, progetti)).toBe(false);
  });

  it('il testo semplice di un HTML: blocchi a capo, elenchi col trattino, entità', () => {
    expect(testoSemplice('<h2>Decisioni</h2><ul><li>Regole &amp; turni</li><li>Prototipo il 18</li></ul><p>Fine&nbsp;riunione</p>'))
      .toBe('Decisioni\n\n- Regole & turni\n- Prototipo il 18\nFine riunione');
    expect(testoSemplice('<script>alert(1)</script><p>ok &#233; &#x2014;</p>')).toBe('ok é —');
  });
});

describe('Inbox raggruppata per riunione', () => {
  it('le voci della stessa riunione insieme, nella posizione della più vecchia; le altre da sole', () => {
    const voci = [
      voce({ id: '1', riunioneId: null }),
      voce({ id: '2', riunioneId: 'sal' }),
      voce({ id: '3', riunioneId: null }),
      voce({ id: '4', riunioneId: 'sal' }),
      voce({ id: '5', riunioneId: 'altra' }),
    ];
    expect(gruppiInbox(voci).map((x) => [x.riunioneId, x.voci.map((v) => v.id)])).toEqual([
      [null, ['1']], ['sal', ['2', '4']], [null, ['3']], ['altra', ['5']],
    ]);
  });

  it('la vista Inbox mette la testata della riunione al gruppo (criterio 4)', () => {
    const d = vuoti();
    d.aree = [{ id: 'alfa', contesto: 'lavoro', nome: 'Alfa', ordine: 0, archiviata: false, colore: '#0e7490' }];
    d.progetti = [progetto({ id: 'gaia', areaId: 'alfa', nome: 'Progetto Gaia' })];
    d.riunioni = [riunione({ id: 'sal', titolo: 'SAL Progetto Gaia', data: '2026-11-25', areaId: 'alfa', progettoId: 'gaia' })];
    d.voci = [
      voce({ id: 'a', riunioneId: 'sal', creataAt: '2026-11-27T08:00:00Z' }),
      voce({ id: 'b', fonte: 'outlook', creataAt: '2026-11-27T08:30:00Z', motivo: 'Ti chiede una risposta da due giorni lavorativi' }),
      voce({ id: 'c', riunioneId: 'sal', creataAt: '2026-11-27T09:00:00Z' }),
      voce({ id: 'd', riunioneId: 'cancellata', creataAt: '2026-11-27T09:30:00Z' }),
      voce({ id: 'e', riunioneId: 'cancellata', creataAt: '2026-11-27T09:40:00Z' }),
    ];
    const v = vistaInbox(d, g, null, 'outlook');
    expect(v.gruppi.map((x) => [x.riunione?.titolo ?? null, x.voci.map((y) => y.id)])).toEqual([
      ['SAL Progetto Gaia', ['a', 'c']], [null, ['b']], [null, ['d']], [null, ['e']],
    ]);
    expect(v.gruppi[0].riunione).toEqual({
      id: 'sal', titolo: 'SAL Progetto Gaia', data: '2026-11-25', area: { id: 'alfa', nome: 'Alfa' }, progetto: { id: 'gaia', nome: 'Progetto Gaia' },
      percorso: [{ livello: 'area', id: 'alfa', nome: 'Alfa', colore: expect.any(String) }, { livello: 'progetto', id: 'gaia', nome: 'Progetto Gaia', colore: null }],
    });
    expect(v.gruppi[1].voci[0].motivo).toBe('Ti chiede una risposta da due giorni lavorativi');
    expect(v.totale).toBe(5);
  });
});

describe('viste delle riunioni', () => {
  function dati(): DatiContesto {
    const d = vuoti();
    d.aree = [{ id: 'alfa', contesto: 'lavoro', nome: 'Alfa', ordine: 0, archiviata: false, colore: '#0e7490' }];
    d.progetti = [progetto({ id: 'gaia', areaId: 'alfa', nome: 'Progetto Gaia' })];
    d.schede = [scheda({ id: 'onb', titolo: 'Onboarding Cleaning', areaId: 'alfa', progettoId: 'gaia', colore: '#0ea5e9' })];
    // Gianni è esterno (segnato a mano): la minuta di una riunione con lui è da inviare.
    d.persone = [{ id: 'lor', nome: 'Lorenzo Carli', email: [] }, { id: 'gl', nome: 'Gianni Fabbri', email: [], esterno: true }, { id: 'mar', nome: 'Marco', email: [] }];
    d.serie = [{ id: 's', contesto: 'lavoro', nome: 'SAL Progetto Gaia', areaId: 'alfa', cartellaId: null, progettoId: 'gaia' }];
    d.riunioni = [
      riunione({ id: 'sal1', titolo: 'SAL Progetto Gaia', data: '2026-11-18', ora: '10:00', serieId: 's', areaId: 'alfa', progettoId: 'gaia', haMinuta: true, minutaInviataIl: '2026-11-18', apertaAt: '2026-11-18T12:00:00Z', partecipanti: ['lor', 'gl'] }),
      riunione({ id: 'sal2', titolo: 'SAL Progetto Gaia', data: '2026-11-25', ora: '10:00', durataMin: 55, serieId: 's', areaId: 'alfa', progettoId: 'gaia', haMinuta: true, partecipanti: ['lor', 'gl'] }),
      riunione({ id: 'listino', titolo: 'Listino GAIA con l\'AD', data: '2026-10-30', fonte: 'importata', apertaAt: '2026-11-27T08:00:00Z', partecipanti: ['lor'] }),
    ];
    d.attivita = [
      attivita({ id: 'piano', titolo: 'Mandare ad Alfa il piano dei test', riunioneId: 'sal1', schedaId: 'onb' }),
      attivita({ id: 'data', titolo: 'Comunicare ad Alfa la data del prototipo', riunioneId: 'sal2', schedaId: 'onb', pianificataIl: OGGI }),
    ];
    return d;
  }

  it('Riunioni: dalla più recente, per giorno, con i segni e i filtri che si combinano', () => {
    const v = vistaRiunioni(dati(), g);
    expect(v.totale).toBe(3);
    expect(v.giorni.map((x) => [x.titolo, x.riunioni.map((r) => r.id)])).toEqual([
      ['Mercoledì 25', ['sal2']], ['Mercoledì 18 novembre', ['sal1']], ['Venerdì 30 ottobre', ['listino']],
    ]);
    const sal2 = v.giorni[0].riunioni[0];
    expect(sal2).toMatchObject({ giorno: 'Mercoledì 25', titoloCorto: 'SAL Progetto Gaia', temi: [], colore: '#0e7490' });
    expect(sal2).toMatchObject({
      nuova: true, statoMinuta: 'da_inviare', aperte: 1, durataMin: 55,
      area: { nome: 'Alfa' }, progetto: { nome: 'Progetto Gaia' }, serie: { nome: 'SAL Progetto Gaia' },
      partecipanti: [{ id: 'lor', nome: 'Lorenzo Carli' }, { id: 'gl', nome: 'Gianni Fabbri' }],
    });
    expect(v.giorni[1].riunioni[0]).toMatchObject({ nuova: false, statoMinuta: 'inviata', minutaInviataIl: '2026-11-18', aperte: 1 });
    // La riunione senza Area non ha colore.
    expect(v.giorni[2].riunioni[0]).toMatchObject({ statoMinuta: 'assente', fonte: 'importata', colore: null });
    // Le scelte dei filtri: solo chi ha partecipato; le Aree con riunioni, poi «Senza area», con i numeri.
    expect(v.persone.map((p) => p.nome)).toEqual(['Gianni Fabbri', 'Lorenzo Carli']);
    expect(v.aree).toEqual([
      { id: 'alfa', nome: 'Alfa', colore: '#0e7490', conteggio: 2, progetti: [{ id: 'gaia', nome: 'Progetto Gaia', chiuso: false }] },
      { id: null, nome: 'Senza area', colore: null, conteggio: 1, progetti: [] },
    ]);
    expect(v.contiPerArea).toEqual({ alfa: 2, senza: 1 });
    // I numeri contano gli altri filtri, non l'Area (criterio 3).
    const filtrata = vistaRiunioni(dati(), g, { area: 'alfa' }, new Set(['sal1', 'listino']));
    expect(filtrata.totale).toBe(1);
    expect(filtrata.contiPerArea).toEqual({ alfa: 1, senza: 1 });
    expect(vistaRiunioni(dati(), g, { senzaArea: true }).giorni.flatMap((x) => x.riunioni.map((r) => r.id))).toEqual(['listino']);
    // I filtri si combinano.
    expect(vistaRiunioni(dati(), g, { progetto: 'gaia', persona: 'lor' }).totale).toBe(2);
    expect(vistaRiunioni(dati(), g, { serie: 's', persona: 'gl' }).totale).toBe(2);
    expect(vistaRiunioni(dati(), g, { area: 'alfa', persona: 'lor' }).totale).toBe(2);
    expect(vistaRiunioni(dati(), g, { scheda: 'onb' })).toMatchObject({ totale: 0, scheda: { id: 'onb', titolo: 'Onboarding Cleaning' } });
    // La ricerca la fa il database: qui arrivano gli id trovati (criterio 9).
    expect(vistaRiunioni(dati(), g, {}, new Set(['listino'])).giorni.flatMap((m) => m.riunioni.map((r) => r.id))).toEqual(['listino']);
  });

  it('il pannello di Oggi ha le riunioni nuove', () => {
    const v = vistaPannello(dati(), g);
    expect(v.riunioniNuove.map((r) => [r.id, r.statoMinuta])).toEqual([['sal2', 'da_inviare']]);
  });

  it('la pagina della riunione: serie, cose nate, da smistare, aperte dalla precedente', () => {
    const d = dati();
    const r: RiunioneCompleta = { ...d.riunioni[1], resoconto: '<h2>Stato</h2>', minuta: '<h3>Decisioni</h3>', minutaModificata: false };
    const nate = [
      attivita({ id: 'ferie', titolo: 'Chiedere a Donata il piano ferie', riunioneId: 'sal2', stato: 'fatta', fattaAt: '2026-11-26T10:00:00Z', creataAt: '2026-11-25T12:00:00Z' }),
      d.attivita[1],
    ];
    const voci = [voce({ id: 'carico', riunioneId: 'sal2', propostaTitolo: 'Valutare se anticipare i test di carico', propostaSchedaId: 'onb' })];
    const v = vistaRiunione(d, g, r, nate, voci);
    expect(v.precedente).toEqual({ id: 'sal1', titolo: 'SAL Progetto Gaia', data: '2026-11-18' });
    expect(v.successiva).toBeNull();
    expect(v.nate.map((a) => [a.titolo, a.stato])).toEqual([['Comunicare ad Alfa la data del prototipo', 'aperta'], ['Chiedere a Donata il piano ferie', 'fatta']]);
    // Le voci da smistare sono quelle dell'Inbox, con la proposta, per smistarle dalla riunione.
    expect(v.daSmistare).toEqual([{ ...voci[0], proposta: { scheda: { id: 'onb', titolo: 'Onboarding Cleaning', colore: expect.any(String) }, area: null, percorso: expect.any(Array) } }]);
    // La proposta porta il percorso fino all'attività proposta (gerarchia, 1° dicembre 2026).
    expect(v.daSmistare[0].proposta.percorso.map((p) => p.livello)).toContain('attivita');
    expect(v.dallaPrecedente?.riunione.data).toBe('2026-11-18');
    expect(v.dallaPrecedente?.attivita.map((a) => a.id)).toEqual(['piano']);
    expect(v.riunione).toMatchObject({ resoconto: '<h2>Stato</h2>', minuta: '<h3>Decisioni</h3>', statoMinuta: 'da_inviare', serieId: 's' });
    expect(v.scelte.serie).toEqual([{ id: 's', nome: 'SAL Progetto Gaia' }]);
  });
});

describe('collocazione di una riunione', () => {
  const progetti = new Map([
    ['gaia', { areaId: 'alfa', nome: 'Progetto Gaia', cartellaId: null }],
    ['fase3', { areaId: 'alfa', nome: 'Fase 3', cartellaId: 'cgaia' }],
    ['manut', { areaId: 'alfa', nome: 'Manutenzione 2026', cartellaId: null }],
  ]);
  const schede = new Map([
    ['onb', { areaId: 'alfa', progettoId: 'gaia', titolo: 'Onboarding Cleaning' }],
    ['dc', { areaId: 'nimbo', progettoId: null, titolo: 'Migrazione DC' }],
    ['piano', { areaId: 'alfa', progettoId: 'fase3', titolo: 'Piano della fase 3' }],
  ]);
  const cartelle = new Map([
    ['cgaia', { areaId: 'alfa', nome: 'Progetto Gaia' }],
    ['cmanut', { areaId: 'alfa', nome: 'Manutenzione' }],
    ['clienti', { areaId: 'nimbo', nome: 'Clienti' }],
  ]);
  it('senza Area prende quella del progetto o della scheda, senza progetto quello della scheda', () => {
    expect(collocazioneCoerente({ areaId: null, progettoId: 'gaia', schedaId: null }, progetti, schede))
      .toEqual({ areaId: 'alfa', cartellaId: null, progettoId: 'gaia', schedaId: null, problemi: [] });
    expect(collocazioneCoerente({ areaId: null, progettoId: null, schedaId: 'onb' }, progetti, schede))
      .toEqual({ areaId: 'alfa', cartellaId: null, progettoId: 'gaia', schedaId: 'onb', problemi: [] });
  });
  it('un progetto o una scheda di un\'altra Area si tolgono, e il problema lo dice', () => {
    expect(collocazioneCoerente({ areaId: 'nimbo', progettoId: 'gaia', schedaId: 'dc' }, progetti, schede))
      .toEqual({ areaId: 'nimbo', cartellaId: null, progettoId: null, schedaId: 'dc', problemi: ['Il progetto «Progetto Gaia» è di un\'altra Area.'] });
    expect(collocazioneCoerente({ areaId: 'alfa', progettoId: null, schedaId: 'dc' }, progetti, schede))
      .toEqual({ areaId: 'alfa', cartellaId: null, progettoId: null, schedaId: null, problemi: ['L\'attività «Migrazione DC» è di un\'altra Area.'] });
  });

  // docs/modifica-riunioni-cartella.md, 1° dicembre 2026.
  it('una cartella dell\'Area resta; senza Area la riunione prende quella della cartella', () => {
    expect(collocazioneCoerente({ areaId: 'alfa', cartellaId: 'cgaia', progettoId: null, schedaId: null }, progetti, schede, cartelle))
      .toEqual({ areaId: 'alfa', cartellaId: 'cgaia', progettoId: null, schedaId: null, problemi: [] });
    expect(collocazioneCoerente({ areaId: null, cartellaId: 'cgaia', progettoId: null, schedaId: null }, progetti, schede, cartelle))
      .toMatchObject({ areaId: 'alfa', cartellaId: 'cgaia', problemi: [] });
  });
  it('una cartella di un\'altra Area cade, e il problema lo dice', () => {
    expect(collocazioneCoerente({ areaId: 'alfa', cartellaId: 'clienti', progettoId: null, schedaId: null }, progetti, schede, cartelle))
      .toEqual({ areaId: 'alfa', cartellaId: null, progettoId: null, schedaId: null, problemi: ['La cartella «Clienti» è di un\'altra Area.'] });
    // Una cartella che non c'è cade senza dire niente, come un progetto che non c'è.
    expect(collocazioneCoerente({ areaId: 'alfa', cartellaId: 'sparita', progettoId: null, schedaId: null }, progetti, schede, cartelle))
      .toEqual({ areaId: 'alfa', cartellaId: null, progettoId: null, schedaId: null, problemi: [] });
  });
  it('con cartella e progetto vale il progetto, se sta nella cartella: la cartella si ricava da lui', () => {
    expect(collocazioneCoerente({ areaId: 'alfa', cartellaId: 'cgaia', progettoId: 'fase3', schedaId: null }, progetti, schede, cartelle))
      .toEqual({ areaId: 'alfa', cartellaId: null, progettoId: 'fase3', schedaId: null, problemi: [] });
  });
  it('con un progetto fuori dalla cartella vale la cartella, e il problema lo dice', () => {
    expect(collocazioneCoerente({ areaId: 'alfa', cartellaId: 'cgaia', progettoId: 'manut', schedaId: null }, progetti, schede, cartelle))
      .toEqual({
        areaId: 'alfa', cartellaId: 'cgaia', progettoId: null, schedaId: null,
        problemi: ['Il progetto «Manutenzione 2026» non sta nella cartella «Progetto Gaia».'],
      });
    // Il progetto di una scheda vale solo se sta nella cartella scelta.
    expect(collocazioneCoerente({ areaId: 'alfa', cartellaId: 'cmanut', progettoId: null, schedaId: 'piano' }, progetti, schede, cartelle))
      .toMatchObject({ cartellaId: 'cmanut', progettoId: null, problemi: [] });
    expect(collocazioneCoerente({ areaId: 'alfa', cartellaId: 'cgaia', progettoId: null, schedaId: 'piano' }, progetti, schede, cartelle))
      .toMatchObject({ cartellaId: null, progettoId: 'fase3', problemi: [] });
  });
});

describe('riunioni nelle cartelle', () => {
  const progetti = new Map([
    ['fase3', { areaId: 'alfa', cartellaId: 'cgaia' }],
    ['manut', { areaId: 'alfa', cartellaId: null }],
  ]);
  const cartelle = new Map([['cgaia', { areaId: 'alfa' }], ['clienti', { areaId: 'nimbo' }]]);
  const schede = new Map<string, { areaId: string | null; progettoId: string | null }>();
  it('la cartella di una riunione: la sua, o quella del suo progetto; una cartella di un\'altra Area non conta', () => {
    expect(cartellaDellaRiunione({ areaId: 'alfa', cartellaId: 'cgaia', progettoId: null }, progetti, cartelle)).toBe(cartelle.get('cgaia'));
    expect(cartellaDellaRiunione({ areaId: 'alfa', cartellaId: null, progettoId: 'fase3' }, progetti, cartelle)).toBe(cartelle.get('cgaia'));
    expect(cartellaDellaRiunione({ areaId: 'alfa', cartellaId: null, progettoId: 'manut' }, progetti, cartelle)).toBeNull();
    expect(cartellaDellaRiunione({ areaId: 'alfa', cartellaId: 'clienti', progettoId: null }, progetti, cartelle)).toBeNull();
  });
  it('una riunione della cartella sta nella cartella e nell\'Area; una del progetto sta nel progetto, nella cartella e nell\'Area', () => {
    const dellaCartella = riunione({ areaId: 'alfa', cartellaId: 'cgaia' });
    const delProgetto = riunione({ areaId: 'alfa', progettoId: 'fase3' });
    const fuori = riunione({ areaId: 'alfa', progettoId: 'manut' });
    expect(riunioneIn(dellaCartella, { cartella: 'cgaia' }, schede, progetti, cartelle)).toBe(true);
    expect(riunioneIn(dellaCartella, { area: 'alfa' }, schede, progetti, cartelle)).toBe(true);
    expect(riunioneIn(dellaCartella, { progetto: 'fase3' }, schede, progetti, cartelle)).toBe(false);
    expect(riunioneIn(delProgetto, { cartella: 'cgaia' }, schede, progetti, cartelle)).toBe(true);
    expect(riunioneIn(delProgetto, { progetto: 'fase3' }, schede, progetti, cartelle)).toBe(true);
    expect(riunioneIn(delProgetto, { area: 'alfa' }, schede, progetti, cartelle)).toBe(true);
    expect(riunioneIn(fuori, { cartella: 'cgaia' }, schede, progetti, cartelle)).toBe(false);
    expect(riunioneIn(dellaCartella, { cartella: 'sparita' }, schede, progetti, cartelle)).toBe(false);
  });
});

describe('pagina Riunioni: Elenco e Per Area (specifica del 27 novembre 2026)', () => {
  it('dividiTitolo: titolo corto e temi, con i casi veri', () => {
    expect(dividiTitolo('Status Update Review del 25 novembre (proposte di Claude accettate nello sprint 3, pilota OpenSpec nello sprint 4, stop and go automatico)')).toEqual({
      corto: 'Status Update Review del 25 novembre',
      temi: ['proposte di Claude accettate nello sprint 3', 'pilota OpenSpec nello sprint 4', 'stop and go automatico'],
    });
    expect(dividiTitolo('Riunione di area (Capuano, backlog fase 3, corsi FNC)')).toEqual({ corto: 'Riunione di area', temi: ['Capuano', 'backlog fase 3', 'corsi FNC'] });
    // Senza parentesi, e con una parentesi in mezzo: il titolo resta intero.
    expect(dividiTitolo('Kick-off Orbis con Avialink Servizi')).toEqual({ corto: 'Kick-off Orbis con Avialink Servizi', temi: [] });
    expect(dividiTitolo('Offerta (bozza) per Alfa')).toEqual({ corto: 'Offerta (bozza) per Alfa', temi: [] });
    // Le virgole dentro altre parentesi non dividono.
    expect(dividiTitolo('SAL (stato, rischi (tempi, costi), azioni)')).toEqual({ corto: 'SAL', temi: ['stato', 'rischi (tempi, costi)', 'azioni'] });
    // Solo parentesi: niente titolo corto, resta intero.
    expect(dividiTitolo('(solo temi)')).toEqual({ corto: '(solo temi)', temi: [] });
    expect(dividiTitolo('Titolo ( a ,  , b )')).toEqual({ corto: 'Titolo', temi: ['a', 'b'] });
  });

  it('intestazioneGiorno: Oggi, Ieri, i sette giorni prima, la data, l\'anno prima', () => {
    expect(intestazioneGiorno('2026-11-27', OGGI)).toEqual({ titolo: 'Oggi', sotto: 'venerdì 27 novembre' });
    expect(intestazioneGiorno('2026-11-26', OGGI)).toEqual({ titolo: 'Ieri', sotto: 'giovedì 26 novembre' });
    expect(intestazioneGiorno('2026-11-24', OGGI)).toEqual({ titolo: 'Martedì 24', sotto: null });
    expect(intestazioneGiorno('2026-11-20', OGGI)).toEqual({ titolo: 'Venerdì 20', sotto: null });
    expect(intestazioneGiorno('2026-11-16', OGGI)).toEqual({ titolo: 'Lunedì 16 novembre', sotto: null });
    expect(intestazioneGiorno('2025-12-12', OGGI)).toEqual({ titolo: '12 dicembre 2025', sotto: null });
  });

  it('giornoBreve e il periodo', () => {
    expect(giornoBreve('2026-11-27', OGGI)).toBe('oggi');
    expect(giornoBreve('2026-11-24', OGGI)).toBe('mar 24');
    expect(giornoBreve('2026-11-17', OGGI)).toBe('17 nov');
    expect(giornoBreve('2025-12-12', OGGI)).toBe('12 dic 2025');
    expect(inizioPeriodo('30', OGGI)).toBe('2026-10-29');
    expect(inizioPeriodo('90', OGGI)).toBe('2026-08-30');
    expect(inizioPeriodo('tutto', OGGI)).toBeNull();
  });

  it('vociRiquadro: le serie raccolte nella più recente, al massimo cinque voci', () => {
    const r = (id: string, data: string, serieId: string | null = null) => riunione({ id, data, serieId });
    const voci = vociRiquadro([r('a', '2026-11-20'), r('s1', '2026-11-18', 's'), r('s2', '2026-11-25', 's'), r('b', '2026-11-26'), r('c', '2026-11-10'),
      r('d', '2026-11-09'), r('e', '2026-11-08'), r('s3', '2026-11-11', 's')]);
    expect(voci.map((v) => [v.riunione.id, v.serie?.quante ?? null])).toEqual([['b', null], ['s2', 3], ['a', null], ['c', null], ['d', null]]);
  });

  it('Per Area: un riquadro per Area con riunioni nel periodo, nell\'ordine delle Aree, poi «Senza area» (criterio 5)', () => {
    const d = vuoti();
    d.aree = [
      { id: 'alfa', contesto: 'lavoro', nome: 'Alfa', ordine: 0, archiviata: false, colore: '#0e7490' },
      { id: 'avt', contesto: 'lavoro', nome: 'AVT', ordine: 1, archiviata: false, colore: '#a16207' },
      { id: 'vuota', contesto: 'lavoro', nome: 'Vuota', ordine: 2, archiviata: false, colore: '#2f68c4' },
    ];
    d.schede = [scheda({ id: 'sic', titolo: 'Go Live Sicurezza', areaId: 'alfa' })];
    d.serie = [{ id: 'sur', contesto: 'lavoro', nome: 'Status Update Review', areaId: 'alfa', cartellaId: null, progettoId: null }];
    d.persone = [{ id: 'valentina', nome: 'Valentina Candela', email: ['v.candela@alfa.example'] }];
    d.riunioni = [
      riunione({ id: 'disp', titolo: 'Dispatching automatico con Alfa (percorsi, supporto)', data: '2026-11-27', areaId: 'alfa', haMinuta: true, partecipanti: ['valentina'] }),
      riunione({ id: 'sur2', titolo: 'Status Update Review', data: '2026-11-25', areaId: 'alfa', serieId: 'sur', apertaAt: '2026-11-25T18:00:00Z' }),
      riunione({ id: 'sur1', titolo: 'Status Update Review', data: '2026-11-24', areaId: 'alfa', serieId: 'sur', apertaAt: '2026-11-24T18:00:00Z' }),
      riunione({ id: 'sicu', titolo: 'Avvio operativo di Sicurezza', data: '2026-11-25', schedaId: 'sic', apertaAt: '2026-11-25T18:00:00Z' }),
      riunione({ id: 'orbis', titolo: 'Kick-off Orbis', data: '2026-11-25', areaId: 'avt', apertaAt: '2026-11-25T18:00:00Z' }),
      riunione({ id: 'vecchia', titolo: 'Valutazione infrastruttura AVT', data: '2026-10-19', areaId: 'avt', apertaAt: '2026-10-19T18:00:00Z' }),
      riunione({ id: 'sola', titolo: 'Telefonata', data: '2026-11-02', apertaAt: '2026-11-02T18:00:00Z' }),
    ];
    const v = vistaRiunioniPerArea(d, g);
    expect(v.periodo).toBe('30');
    expect(v.riquadri.map((x) => [x.area?.nome ?? 'Senza area', x.ultima, x.totale])).toEqual([['Alfa', 'oggi', 4], ['AVT', 'mer 25', 1], ['Senza area', '2 nov', 1]]);
    expect(v.riquadri[0].voci).toEqual([
      { id: 'disp', titoloCorto: 'Dispatching automatico con Alfa', giorno: 'oggi', posto: null, nuova: true, statoMinuta: 'da_inviare', serie: null },
      { id: 'sur2', titoloCorto: 'Status Update Review', giorno: 'mer 25', posto: null, nuova: false, statoMinuta: 'assente', serie: { nome: 'Status Update Review', quante: 2 } },
      { id: 'sicu', titoloCorto: 'Avvio operativo di Sicurezza', giorno: 'mer 25', posto: 'Go Live Sicurezza', nuova: false, statoMinuta: 'assente', serie: null },
    ]);
    // Con 90 giorni entra anche la riunione di ottobre; con la ricerca solo quelle trovate.
    expect(vistaRiunioniPerArea(d, g, '90').riquadri[1].totale).toBe(2);
    expect(vistaRiunioniPerArea(d, g, 'tutto', new Set(['orbis'])).riquadri.map((x) => x.area?.nome)).toEqual(['AVT']);
  });
});
