// Un'API finta, in memoria, per i test che montano le viste.
//
// Le viste le costruiscono le stesse funzioni del dominio che usa il server (risposte.ts: vistaOggi,
// vistaTutte, vistaScheda…), così una vista montata nei test vede dati realistici. Registra ogni
// chiamata, così un test può controllare che cosa l'interfaccia ha chiesto al server.

import {
  delega as delegaDominio, dettaglioAttivita, IMPOSTAZIONI_PREDEFINITE, ordineConNuovoPasso, proponiChiusura, rinviaA,
  inUnGiorno, ripresaInCarico, sollecitato, sollecitoPredefinito, vistaBarra, vistaInAttesa, vistaInCorso, vistaOggi, vistaRevisione,
  vistaScheda, vistaTutte, vistaUnGiorno, vistaAree, vistaArea, motivoNonTrasformabile, vistaDomani, vistaSettimana, vistaPannello, vistaNuovaAttivita,
  motivoNonSpostabile, occorrenzaAnticipata, cambiaOrario, giornoDellAttivita, vistaAgenda, SENZA_ORA, type VistaConAgenda,
  impegniDaFotografia, siPuoTogliere, type EventoCalendario, type Impegno, type StatoCalendario, conNomeBreve,
  type Area, type Attivita, type CanaleDelega, type TipoAttesa, type Contesto, type Data, type DatiContesto, type FiltroTutte, type Giornata,
  type Persona, type RaggruppamentoInAttesa, type Scheda, type Ricorrenza, type ModelloScheda,
  applicaSegnaposti, dopoCompletamento, occorrenzaDovuta, primaOccorrenza, titoloDellaVoce, vistaInbox,
  type VoceInbox, contaOggiDelContesto,
  motivoNonChiudibile, progettoDopoCambioArea, coloreARotazione, vistaRiunioniPerArea, type PeriodoRiunioni, testoSemplice, vistaProgetto, vistaRiunione, vistaRiunioni, collocazioneCoerente, vistaCartella,
  type Progetto, type RiunioneCompleta, type SerieRiunioni, type Cartella, motivoAreaNonEliminabile, type ContenutoArea,
} from '@todo/dominio';

export interface Chiamata {
  metodo: string;
  percorso: string;
  corpo: Record<string, unknown> | undefined;
}

let progressivo = 0;
/** Un id con la forma di un uuid: le rotte delle schede lo pretendono. */
export const nuovoId = () => `00000000-0000-4000-8000-${String(++progressivo).padStart(12, '0')}`;

/** Un errore con il suo codice HTTP, come lo manderebbe il server. */
const errore = (status: number, messaggio: string) => Object.assign(new Error(messaggio), { status });

export function creaApiFinta(oggi: Data, adesso: () => Date = () => new Date(`${oggi}T09:30:00Z`)) {
  const aree: Area[] = [];
  const schede: Scheda[] = [];
  const attivita: Attivita[] = [];
  const persone: Persona[] = [];
  const ricorrenze: Ricorrenza[] = [];
  const modelli: ModelloScheda[] = [];
  const voci: VoceInbox[] = [];
  const progetti: Progetto[] = [];
  const cartelle: Cartella[] = [];
  /** Le riunioni con i loro testi: le viste le ricevono senza, come dal server. */
  const riunioni: RiunioneCompleta[] = [];
  const serie: SerieRiunioni[] = [];
  /** Gli impegni del calendario di Outlook e lo stato dell'ultima fotografia. */
  const impegni: Impegno[] = [];
  /** Gli impegni provvisori tolti dall'Agenda, con l'istante in cui sono stati tolti. */
  const tolti = new Map<string, string>();
  const calendario = { stato: null as StatoCalendario | null };
  const stato = { ultimoGiro: null as string | null };
  /** Le mail collegate alle attività, per «Apri la mail». */
  const collegamenti = new Map<string, { fonte: 'outlook' | 'gmail'; threadId: string | null; riferimento: string | null }>();
  /** L'attività nata da ogni voce: il dettaglio ne mostra la mail (riquadro «Dalla mail»). */
  const attivitaDellaVoce = new Map<string, string>();
  const chiamate: Chiamata[] = [];
  const imp = { ...IMPOSTAZIONI_PREDEFINITE };
  const outlook = { generatoAt: null as string | null, codici: 0 };
  /** Un percorso che deve fallire, con il suo codice e messaggio. */
  const guasti = new Map<string, { status: number; errore: string } | 'rete' | 'rinvio'>();

  /** Che cosa c'è in un'Area: le stesse conte del server (`contenutoArea` nelle rotte delle Aree). */
  const contenutoDellArea = (id: string): ContenutoArea => ({
    cartelle: cartelle.filter((c) => c.areaId === id).length,
    progetti: progetti.filter((p) => p.areaId === id).length,
    attivita: schede.filter((x) => x.areaId === id && x.stato !== 'chiusa').length,
    task: attivita.filter((x) => x.areaId === id && (x.stato === 'aperta' || x.stato === 'un_giorno')).length,
    ricorrenti: ricorrenze.filter((r) => r.areaId === id).length,
    riunioni: riunioni.filter((r) => r.areaId === id).length,
    serie: serie.filter((x) => x.areaId === id).length,
    attivitaChiuse: schede.filter((x) => x.areaId === id && x.stato === 'chiusa').length,
    taskChiusi: attivita.filter((x) => x.areaId === id && (x.stato === 'fatta' || x.stato === 'scartata')).length,
  });

  const area = (nome: string, contesto: Contesto = 'lavoro'): Area => {
    const a: Area = { id: nuovoId(), contesto, nome, ordine: aree.length, archiviata: false, colore: coloreARotazione(aree.filter((x) => x.contesto === contesto).length) };
    aree.push(a);
    return a;
  };
  const scheda = (dati: Partial<Scheda> & { titolo: string }): Scheda => {
    const s: Scheda = {
      id: nuovoId(), contesto: 'lavoro', areaId: null, progettoId: null, colore: '#2f68c4', stato: 'attiva', modalita: 'sequenziale',
      scadenza: null, riguardaIl: null, ripresaTesto: null, ripresaAutore: null, ripresaAt: null, toccataAt: `${oggi}T08:00:00Z`,
      chiusaAt: null, creataAt: '2026-11-01T08:00:00Z', ...dati,
    };
    schede.push(s);
    return s;
  };
  const att = (dati: Partial<Attivita> & { titolo: string }): Attivita => {
    const a: Attivita = {
      id: nuovoId(), contesto: 'lavoro', schedaId: null, areaId: null, progettoId: null, riunioneId: null, note: null, ordine: attivita.length, stato: 'aperta',
      pianificataIl: null, scadenza: null, rinvii: 0, primaDiTutto: null, primaDiTuttoIl: null, origine: 'manuale',
      personaId: null, tipoAttesa: 'delega', delegataIl: null, canale: null, sollecitoIl: null, rispostaArrivataAt: null, riguardaIl: null, ricorrenzaId: null,
      tipoPosta: null, postaRicevutaAt: null, rispostaDa: null, rispostaOggetto: null, rispostaTesto: null,
      fattaAt: null, creataAt: '2026-11-10T08:00:00Z', ora: null, durataMin: null, ...dati,
    };
    attivita.push(a);
    return a;
  };
  const persona = (nome: string, email: string[] = []): Persona => {
    const p: Persona = { id: nuovoId(), nome, email };
    persone.push(p);
    return p;
  };
  const ricorrenza = (dati: Partial<Ricorrenza> & { titolo: string }): Ricorrenza => {
    const r: Ricorrenza = {
      id: nuovoId(), contesto: 'lavoro', areaId: null, progettoId: null, regola: 'fissa', giorniSettimana: [1], giornoMese: null, intervalloGiorni: null,
      prossimaIl: oggi, ultimaFattaIl: null, attiva: true, ...dati,
    };
    ricorrenze.push(r);
    return r;
  };
  /** Le occorrenze dovute, come le crea il server. */
  const genera = (r: Ricorrenza) => {
    const { crea, prossimaIl } = occorrenzaDovuta(r, attivita.some((a) => a.ricorrenzaId === r.id && a.stato === 'aperta'), oggi);
    if (crea) att({ contesto: r.contesto, titolo: r.titolo, areaId: r.areaId, progettoId: r.progettoId, pianificataIl: crea, origine: 'ricorrenza', ricorrenzaId: r.id });
    if (prossimaIl) r.prossimaIl = prossimaIl;
  };
  const modello = (dati: Partial<ModelloScheda> & { nome: string }): ModelloScheda => {
    const m: ModelloScheda = { id: nuovoId(), contesto: 'lavoro', titoloModello: dati.nome, modalita: 'sequenziale', passi: [], ...dati };
    modelli.push(m);
    return m;
  };
  const voce = (dati: Partial<VoceInbox> & { richiesta: string }): VoceInbox => {
    const v: VoceInbox = {
      id: nuovoId(), contesto: 'lavoro', fonte: 'outlook', messageId: null, threadId: null, mittenteNome: null, mittenteEmail: null, dataMail: null,
      oggetto: null, tipo: null, propostaSchedaId: null, propostaAreaId: null, propostaTitolo: null, propostaScadenza: null,
      propostaPianificata: null, riferimento: null, casella: null, stato: 'da_smistare', rientro: null, dispositivo: null, riunioneId: null, motivo: null,
      creataAt: `${oggi}T07:00:00Z`, ...dati,
    };
    voci.push(v);
    return v;
  };
  const progetto = (dati: Partial<Progetto> & { nome: string; areaId: string }): Progetto => {
    const p: Progetto = { id: nuovoId(), contesto: 'lavoro', ordine: progetti.filter((x) => x.areaId === dati.areaId).length, stato: 'attivo', chiusoAt: null, ...dati };
    progetti.push(p);
    return p;
  };
  const cartella = (dati: Partial<Cartella> & { nome: string; areaId: string }): Cartella => {
    const c: Cartella = { id: nuovoId(), contesto: 'lavoro', ordine: cartelle.filter((x) => x.areaId === dati.areaId).length, ...dati };
    cartelle.push(c);
    return c;
  };
  const unaSerie = (dati: Partial<SerieRiunioni> & { nome: string }): SerieRiunioni => {
    const s: SerieRiunioni = { id: nuovoId(), contesto: 'lavoro', areaId: null, cartellaId: null, progettoId: null, ...dati };
    serie.push(s);
    return s;
  };
  const riunione = (dati: Partial<RiunioneCompleta> & { titolo: string }): RiunioneCompleta => {
    const id = nuovoId();
    const r: RiunioneCompleta = {
      id, contesto: 'lavoro', chiave: `dixit/${id}`, data: oggi, ora: null, durataMin: null, areaId: null, cartellaId: null, progettoId: null, schedaId: null, serieId: null,
      fonte: 'dixit', haMinuta: false, minutaInviataIl: null, riferimento: null, apertaAt: null, partecipanti: [], creataAt: `${oggi}T08:00:00Z`,
      resoconto: '<p>Resoconto.</p>', minuta: null, minutaModificata: false, ...dati,
    };
    r.haMinuta = r.minuta !== null;
    riunioni.push(r);
    return r;
  };
  /** Un impegno di Outlook, come lo fa entrare la fotografia (gli annullati e i liberi non entrano). */
  const impegno = (dati: Partial<EventoCalendario> & { id: string; inizio: string; fine: string }): Impegno | undefined => {
    const [i] = impegniDaFotografia([{ tuttoIlGiorno: false, oggetto: null, luogo: null, stato: 'occupato', annullato: false, organizzatore: null, categorie: [], ...dati }]);
    if (i) impegni.push(i);
    return i;
  };
  const personaPerNome = (nome: string) => persone.find((p) => p.nome.toLowerCase() === nome.trim().toLowerCase()) ?? persona(nome.trim());

  const giornata = (): Giornata => ({ oggi, imp, fuso: 'Europe/Rome', adesso: adesso().toISOString() });
  const delContesto = (contesto: Contesto): DatiContesto => ({
    contesto,
    aree: aree.filter((a) => a.contesto === contesto),
    schede: schede.filter((s) => s.contesto === contesto),
    attivita: attivita.filter((a) => a.contesto === contesto),
    persone,
    ricorrenze: ricorrenze.filter((r) => r.contesto === contesto && r.attiva),
    voci: voci.filter((v) => v.contesto === contesto && v.stato === 'da_smistare'),
    progetti: progetti.filter((p) => p.contesto === contesto),
    cartelle: cartelle.filter((c) => c.contesto === contesto),
    // Le viste ricevono le riunioni senza i testi, come dal server.
    riunioni: riunioni.filter((r) => r.contesto === contesto).map(({ resoconto: _r, minuta: _m, minutaModificata: _mm, ...breve }) => ({ ...breve, haMinuta: _m !== null })),
    serie: serie.filter((s) => s.contesto === contesto),
    io: ['fabrizio@prova.it'],
  });
  const trovaRiunione = (id: string) => {
    const r = riunioni.find((x) => x.id === id);
    if (!r) throw errore(404, 'Riunione non trovata.');
    return r;
  };
  const trovaProgetto = (id: string) => {
    const p = progetti.find((x) => x.id === id);
    if (!p) throw errore(404, 'Progetto non trovato.');
    return p;
  };
  const trova = (id: string) => {
    const a = attivita.find((x) => x.id === id);
    if (!a) throw errore(404, 'Task non trovato.');
    return a;
  };
  const trovaScheda = (id: string) => {
    const s = schede.find((x) => x.id === id);
    if (!s) throw errore(404, 'Attività non trovata.');
    return s;
  };
  const esitoChiusura = (a: Attivita) => {
    if (!a.schedaId) return { proponiChiusura: false, scheda: null };
    const s = trovaScheda(a.schedaId);
    return { proponiChiusura: proponiChiusura(s, attivita.filter((x) => x.schedaId === s.id)), scheda: { id: s.id, titolo: s.titolo } };
  };
  const passi = (schedaId: string) => attivita.filter((x) => x.schedaId === schedaId).sort((a, b) => a.ordine - b.ordine);

  function rispondi(metodo: string, percorso: string, q: URLSearchParams, b: Record<string, unknown>): unknown {
    const contesto = (q.get('contesto') ?? b.contesto ?? 'lavoro') as Contesto;
    let m: RegExpExecArray | null;
    if (metodo === 'GET' && percorso === '/utente') return { tipo: 'persona', email: 'fabrizio@prova.it' };

    // Progetti (27 novembre 2026).
    if ((m = /^\/viste\/progetti\/([^/]+)$/.exec(percorso)) && metodo === 'GET') {
      const p = trovaProgetto(m[1]);
      const v = vistaProgetto(delContesto(p.contesto), giornata(), p.id);
      if (!v) throw errore(404, 'Progetto non trovato.');
      return v;
    }
    if (metodo === 'POST' && percorso === '/progetti') {
      const nome = String(b.nome).trim();
      if (progetti.some((p) => p.areaId === b.areaId && p.nome.toLowerCase() === nome.toLowerCase())) throw errore(409, `C'è già un progetto «${nome}» in quest'Area.`);
      return { id: progetto({ contesto, areaId: String(b.areaId), nome, cartellaId: (b.cartellaId as string) ?? null, scadenza: (b.scadenza as Data) ?? null, creatoAt: adesso().toISOString() }).id };
    }
    if ((m = /^\/progetti\/([^/]+)$/.exec(percorso)) && metodo === 'PATCH') {
      const p = trovaProgetto(m[1]);
      if (b.nome !== undefined) {
        const nome = String(b.nome).trim();
        if (progetti.some((x) => x.id !== p.id && x.areaId === p.areaId && x.nome.toLowerCase() === nome.toLowerCase())) throw errore(409, `C'è già un progetto «${nome}» in quest'Area.`);
        p.nome = nome;
      }
      if (b.cartellaId !== undefined) p.cartellaId = b.cartellaId as string | null;
      if (b.scadenza !== undefined) p.scadenza = b.scadenza as Data | null;
      return { ok: true };
    }
    // Cartelle (gerarchia, 1° dicembre 2026), con la loro pagina (docs/modifica-riunioni-cartella.md).
    if ((m = /^\/viste\/cartelle\/([^/]+)$/.exec(percorso)) && metodo === 'GET') {
      const c = cartelle.find((x) => x.id === m![1]);
      const v = c ? vistaCartella(delContesto(c.contesto), giornata(), c.id) : null;
      if (!v) throw errore(404, 'Cartella non trovata.');
      return v;
    }
    if (metodo === 'POST' && percorso === '/cartelle') {
      const nome = String(b.nome).trim();
      if (cartelle.some((c) => c.areaId === b.areaId && c.nome.toLowerCase() === nome.toLowerCase())) throw errore(409, `C'è già una cartella «${nome}» in quest'Area.`);
      const c = cartella({ contesto, areaId: String(b.areaId), nome });
      for (const id of (b.progetti as string[] | undefined) ?? []) trovaProgetto(id).cartellaId = c.id;
      return { id: c.id };
    }
    if ((m = /^\/cartelle\/([^/]+)$/.exec(percorso))) {
      const c = cartelle.find((x) => x.id === m![1]);
      if (!c) throw errore(404, 'Cartella non trovata.');
      if (metodo === 'PATCH') {
        c.nome = String(b.nome).trim();
        return { ok: true };
      }
      const dentro = progetti.filter((p) => p.cartellaId === c.id);
      for (const p of dentro) p.cartellaId = null;
      // Le riunioni e le serie della cartella restano nell'Area, come con `on delete set null`.
      for (const x of [...riunioni, ...serie]) if (x.cartellaId === c.id) x.cartellaId = null;
      cartelle.splice(cartelle.indexOf(c), 1);
      return { ok: true, progetti: dentro.length };
    }
    if ((m = /^\/progetti\/([^/]+)\/(chiudi|riapri)$/.exec(percorso))) {
      const p = trovaProgetto(m[1]);
      if (m[2] === 'riapri') Object.assign(p, { stato: 'attivo', chiusoAt: null });
      else {
        const motivo = motivoNonChiudibile(p, schede, attivita, ricorrenze);
        if (motivo) throw errore(409, motivo);
        Object.assign(p, { stato: 'chiuso', chiusoAt: adesso().toISOString() });
      }
      return { ok: true };
    }
    if ((m = /^\/aree\/([^/]+)\/progetti\/riordina$/.exec(percorso))) {
      (b.ids as string[]).forEach((id, i) => { trovaProgetto(id).ordine = i; });
      return { ok: true };
    }

    // Riunioni (27 novembre 2026). La ricerca cerca le parole nel testo, come l'indice del server.
    if (metodo === 'GET' && percorso === '/viste/riunioni') {
      const testo = (q.get('q') ?? '').trim().toLowerCase();
      const trovate = testo
        ? new Set(riunioni.filter((r) => [r.titolo, testoSemplice(r.resoconto), testoSemplice(r.minuta ?? '')].join(' ').toLowerCase().includes(testo)).map((r) => r.id))
        : null;
      const senzaArea = q.get('area') === 'senza';
      return vistaRiunioni(delContesto(contesto), giornata(), {
        senzaArea, area: senzaArea ? null : q.get('area'), cartella: q.get('cartella'), progetto: q.get('progetto'), scheda: q.get('scheda'), persona: q.get('persona'),
        serie: q.get('serie'),
      }, trovate);
    }
    if (metodo === 'GET' && percorso === '/viste/riunioni/per-area') {
      const testo = (q.get('q') ?? '').trim().toLowerCase();
      const trovate = testo
        ? new Set(riunioni.filter((r) => [r.titolo, testoSemplice(r.resoconto), testoSemplice(r.minuta ?? '')].join(' ').toLowerCase().includes(testo)).map((r) => r.id))
        : null;
      return vistaRiunioniPerArea(delContesto(contesto), giornata(), (q.get('periodo') ?? '30') as PeriodoRiunioni, trovate);
    }
    if ((m = /^\/viste\/riunioni\/([^/]+)$/.exec(percorso)) && metodo === 'GET') {
      const r = trovaRiunione(m[1]);
      if (!r.apertaAt) r.apertaAt = adesso().toISOString();
      return vistaRiunione(delContesto(r.contesto), giornata(), r, attivita.filter((a) => a.riunioneId === r.id && a.stato !== 'scartata'),
        voci.filter((v) => v.riunioneId === r.id && v.stato === 'da_smistare'));
    }
    if ((m = /^\/riunioni\/([^/]+)$/.exec(percorso)) && metodo === 'PATCH') {
      const r = trovaRiunione(m[1]);
      for (const campo of ['titolo', 'data', 'ora', 'durataMin'] as const) if (campo in b) Object.assign(r, { [campo]: b[campo] });
      if ('areaId' in b || 'cartellaId' in b || 'progettoId' in b || 'schedaId' in b) {
        const cartellaTenuta = 'areaId' in b || 'progettoId' in b ? null : r.cartellaId;
        const c = collocazioneCoerente(
          {
            areaId: ('areaId' in b ? b.areaId : r.areaId) as string | null, cartellaId: ('cartellaId' in b ? b.cartellaId : cartellaTenuta) as string | null,
            progettoId: ('progettoId' in b ? b.progettoId : r.progettoId) as string | null, schedaId: ('schedaId' in b ? b.schedaId : r.schedaId) as string | null,
          },
          new Map(progetti.map((p) => [p.id, p])), new Map(schede.map((s) => [s.id, s])), new Map(cartelle.map((x) => [x.id, x])),
        );
        if (c.problemi.length) throw errore(400, c.problemi[0]);
        // Dal 1° dicembre 2026 una riunione non sta in un'attività: la scheda dà solo Area e progetto.
        Object.assign(r, { areaId: c.areaId, cartellaId: c.cartellaId, progettoId: c.progettoId, schedaId: null });
      }
      if ('serie' in b) {
        const nome = b.serie as string | null;
        r.serieId = !nome ? null : (serie.find((s) => s.id === nome || s.nome.toLowerCase() === nome.toLowerCase())
          ?? unaSerie({ contesto: r.contesto, nome, areaId: r.areaId, cartellaId: r.cartellaId, progettoId: r.progettoId })).id;
      }
      if (Array.isArray(b.partecipanti)) r.partecipanti = [...new Set((b.partecipanti as string[]).map((n) => personaPerNome(n).id))];
      return { ok: true };
    }
    if ((m = /^\/riunioni\/([^/]+)\/minuta$/.exec(percorso)) && metodo === 'PUT') {
      const r = trovaRiunione(m[1]);
      const html = String(b.html ?? '').trim();
      Object.assign(r, { minuta: testoSemplice(html) ? html : null, minutaModificata: true });
      r.haMinuta = r.minuta !== null;
      return { ok: true, minuta: r.minuta };
    }
    if ((m = /^\/riunioni\/([^/]+)\/minuta-inviata$/.exec(percorso))) {
      trovaRiunione(m[1]).minutaInviataIl = (b.il as Data | null) ?? null;
      return { ok: true };
    }
    if ((m = /^\/riunioni\/([^/]+)$/.exec(percorso)) && metodo === 'DELETE') {
      const r = trovaRiunione(m[1]);
      riunioni.splice(riunioni.indexOf(r), 1);
      for (const a of attivita) if (a.riunioneId === r.id) a.riunioneId = null;
      for (const v of voci) if (v.riunioneId === r.id) v.riunioneId = null;
      return { ok: true };
    }
    if (metodo === 'GET' && percorso === '/impostazioni') return imp;
    if (metodo === 'GET' && percorso === '/persone') return conNomeBreve(persone, ['fabrizio@prova.it']);
    if (metodo === 'GET' && percorso === '/impostazioni/outlook') return { generatoAt: outlook.generatoAt };
    if (metodo === 'POST' && percorso === '/impostazioni/outlook/codice') {
      outlook.generatoAt = adesso().toISOString();
      outlook.codici++;
      return { codice: `varde_codice-di-prova-${outlook.codici}`, generatoAt: outlook.generatoAt };
    }
    if (metodo === 'PATCH' && percorso === '/impostazioni') {
      if (b.giorniSollecito !== undefined && (b.giorniSollecito as number) < 1) throw errore(400, 'Giorni al sollecito: un numero da 1 a 30.');
      Object.assign(imp, b);
      return imp;
    }
    if ((m = /^\/persone\/([^/]+)$/.exec(percorso)) && metodo === 'PATCH') {
      Object.assign(persone.find((p) => p.id === m![1])!, b);
      return { ok: true };
    }
    if (metodo === 'GET' && percorso === '/push/chiave') return { chiave: 'BOrQ1ChiavePubblicaFinta' };
    if (metodo === 'POST' && percorso === '/push/prova') return { arrivate: 1 };
    if (metodo === 'GET' && percorso === '/viste/contesti') {
      return { oggi: { lavoro: contaOggiDelContesto(delContesto('lavoro'), giornata()), personale: contaOggiDelContesto(delContesto('personale'), giornata()) } };
    }
    if (metodo === 'GET' && percorso === '/viste/inbox') {
      return vistaInbox(delContesto(contesto), giornata(), stato.ultimoGiro, contesto === 'lavoro' ? 'outlook' : 'gmail');
    }
    if (metodo === 'POST' && percorso === '/inbox/appunto') {
      return { id: voce({ contesto, fonte: 'appunto', richiesta: String(b.testo), dispositivo: (b.dispositivo as string) ?? null, dataMail: adesso().toISOString() }).id };
    }
    if ((m = /^\/inbox\/([^/]+)\/(accetta|scarta)$/.exec(percorso))) {
      const v = voci.find((x) => x.id === m![1]);
      if (!v) throw errore(404, 'Voce non trovata.');
      if (m[2] === 'scarta') { v.stato = 'scartata'; return { ok: true }; }
      v.stato = 'smistata';
      // «+ Nuova attività» (3 dicembre 2026): la scheda nasce nell'Area e nel progetto scelti.
      const nuovaScheda = b.nuovaScheda as { titolo: string; colore: string } | undefined;
      const dove = b.areaId === undefined ? v.propostaAreaId : (b.areaId as string | null);
      const progettoScelto = (b.progettoId as string | null | undefined) ?? null;
      const nata = nuovaScheda ? scheda({ contesto: v.contesto, titolo: nuovaScheda.titolo, colore: nuovaScheda.colore, areaId: dove, progettoId: progettoScelto }) : null;
      const schedaId = nata ? nata.id : b.schedaId === undefined ? v.propostaSchedaId : (b.schedaId as string | null);
      const areaId = schedaId ? null : dove;
      const a = att({
        contesto: v.contesto, titolo: (b.titolo as string) || titoloDellaVoce(v), schedaId, areaId, progettoId: schedaId ? null : progettoScelto,
        pianificataIl: b.pianificataIl === undefined ? (v.propostaPianificata ?? oggi) : (b.pianificataIl as Data | null),
        scadenza: b.scadenza === undefined ? v.propostaScadenza : (b.scadenza as Data | null), tipoPosta: v.tipo,
        stato: b.unGiorno ? 'un_giorno' : 'aperta', origine: v.fonte === 'riguarda' ? 'manuale' : v.fonte, riunioneId: v.riunioneId,
      });
      const r = v.riunioneId ? riunioni.find((x) => x.id === v.riunioneId) : undefined;
      if (r && !schedaId && areaId && r.areaId === areaId && r.progettoId) a.progettoId = r.progettoId;
      attivitaDellaVoce.set(v.id, a.id);
      if (v.fonte === 'outlook' || v.fonte === 'gmail') collegamenti.set(a.id, { fonte: v.fonte, threadId: v.threadId, riferimento: v.riferimento });
      const luogo = nata ? { areaId: nata.areaId, progettoId: nata.progettoId } : { areaId, progettoId: a.progettoId };
      const creata = {
        id: a.id, titolo: a.titolo, scheda: schedaId ? trovaScheda(schedaId).titolo : null, schedaId, schedaNuova: nata !== null,
        area: aree.find((x) => x.id === luogo.areaId)?.nome ?? null, progetto: progetti.find((x) => x.id === luogo.progettoId)?.nome ?? null,
        pianificataIl: b.unGiorno ? null : a.pianificataIl, unGiorno: b.unGiorno === true,
      };
      return { ok: true, attivitaId: a.id, creata };
    }
    if (metodo === 'GET' && percorso === '/ricorrenze') return ricorrenze.filter((r) => r.contesto === contesto && r.attiva);
    if (metodo === 'GET' && percorso === '/modelli') return modelli.filter((x) => x.contesto === contesto);
    if (metodo === 'POST' && percorso === '/ricorrenze') {
      const r = ricorrenza({ contesto, titolo: String(b.titolo), areaId: (b.areaId as string) ?? null, regola: b.regola as Ricorrenza['regola'],
        giorniSettimana: (b.giorniSettimana as number[]) ?? null, giornoMese: (b.giornoMese as number) ?? null, intervalloGiorni: (b.intervalloGiorni as number) ?? null, prossimaIl: oggi });
      r.prossimaIl = (b.prossimaIl as Data) ?? primaOccorrenza(r, oggi);
      genera(r);
      return { id: r.id };
    }
    if ((m = /^\/ricorrenze\/([^/]+)$/.exec(percorso)) && metodo === 'PATCH') {
      const r = ricorrenze.find((x) => x.id === m![1]);
      if (!r) throw errore(404, 'Ricorrenza non trovata.');
      Object.assign(r, b);
      genera(r);
      return { ok: true };
    }
    if ((m = /^\/schede\/([^/]+)\/salva-modello$/.exec(percorso))) {
      const s = trovaScheda(m[1]);
      return { id: modello({ contesto: s.contesto, nome: String(b.nome), titoloModello: String(b.titoloModello), modalita: s.modalita, passi: (b.passi as string[]).map((titolo) => ({ titolo })) }).id };
    }
    if (metodo === 'POST' && percorso === '/schede/da-modello') {
      const md = modelli.find((x) => x.id === b.modelloId)!;
      const valori = b.valori as Record<string, string>;
      let areaId: string | null = null;
      if (b.area) areaId = (aree.find((a) => a.nome.toLowerCase() === String(b.area).toLowerCase()) ?? area(String(b.area), md.contesto)).id;
      const s = scheda({ contesto: md.contesto, titolo: applicaSegnaposti(md.titoloModello, valori), colore: String(b.colore), scadenza: (b.scadenza as Data) ?? null, areaId, progettoId: (b.progettoId as string) ?? null, modalita: md.modalita });
      md.passi.forEach((p, i) => att({ contesto: md.contesto, schedaId: s.id, titolo: applicaSegnaposti(p.titolo, valori), ordine: i }));
      return { id: s.id };
    }
    if ((m = /^\/modelli\/([^/]+)$/.exec(percorso)) && metodo === 'DELETE') {
      modelli.splice(modelli.findIndex((x) => x.id === m![1]), 1);
      return { ok: true };
    }
    if (metodo === 'GET' && percorso === '/viste/oggi') return vistaOggi(delContesto(contesto), giornata());
    if (metodo === 'GET' && percorso === '/viste/domani') return vistaDomani(delContesto(contesto), giornata());
    if (metodo === 'GET' && percorso === '/viste/settimana') return vistaSettimana(delContesto(contesto), giornata());
    if (metodo === 'GET' && percorso === '/viste/agenda') {
      return vistaAgenda([delContesto('lavoro'), delContesto('personale')], giornata(), (q.get('vista') ?? 'oggi') as VistaConAgenda, contesto, {
        impegni: impegni.filter((i) => !tolti.has(i.id)), stato: calendario.stato, io: ['fabrizio@prova.it'],
      });
    }
    // Gli impegni provvisori tolti dall'Agenda (2 dicembre 2026).
    if (metodo === 'GET' && percorso === '/impegni/tolti') {
      return impegni.filter((i) => tolti.has(i.id) && new Date(i.fine) > adesso())
        .map((i) => ({ id: i.id, oggetto: i.oggetto, inizio: i.inizio, fine: i.fine, tuttoIlGiorno: i.tuttoIlGiorno, contesto: i.contesto, tolto: tolti.get(i.id)! }));
    }
    if (metodo === 'POST' && (percorso === '/impegni/togli' || percorso === '/impegni/rimetti')) {
      const i = impegni.find((x) => x.id === b.id);
      if (!i) throw errore(404, 'Impegno non trovato.');
      if (percorso === '/impegni/rimetti') tolti.delete(i.id);
      else if (!siPuoTogliere(i)) throw errore(409, 'Si tolgono dall\'Agenda solo gli impegni provvisori. Gli altri si cancellano in Outlook.');
      else if (!tolti.has(i.id)) tolti.set(i.id, adesso().toISOString());
      return { ok: true };
    }
    if (metodo === 'GET' && percorso === '/viste/pannello') return vistaPannello(delContesto(contesto), giornata());
    if (metodo === 'GET' && percorso === '/viste/nuova-attivita') return vistaNuovaAttivita(delContesto(contesto), giornata());
    if ((m = /^\/ricorrenze\/([^/]+)\/occorrenza$/.exec(percorso))) {
      const r = ricorrenze.find((x) => x.id === m![1]);
      if (!r) throw errore(404, 'Ricorrenza non trovata.');
      const motivo = motivoNonSpostabile(r, b.il as Data, oggi, attivita.some((a) => a.ricorrenzaId === r.id && a.stato === 'aperta'));
      if (motivo) throw errore(409, motivo);
      const { pianificataIl, rinvii, prossimaIl } = occorrenzaAnticipata(r, b.il as Data, b.data as Data);
      const nuova = att({ contesto: r.contesto, titolo: r.titolo, areaId: r.areaId, pianificataIl, rinvii, origine: 'ricorrenza', ricorrenzaId: r.id });
      r.prossimaIl = prossimaIl;
      if (b.fatta) {
        Object.assign(nuova, { stato: 'fatta', fattaAt: `${oggi}T10:00:00Z` });
        Object.assign(r, dopoCompletamento(r, oggi));
      }
      return { ok: true, id: nuova.id };
    }
    if (metodo === 'GET' && percorso === '/viste/tutte') {
      return vistaTutte(delContesto(contesto), giornata(), { area: q.get('area'), progetto: q.get('progetto'), filtro: q.get('filtro') as FiltroTutte | null });
    }
    if (metodo === 'GET' && percorso === '/viste/in-attesa') {
      return vistaInAttesa(delContesto(contesto), giornata(), (q.get('raggruppa') ?? 'persona') as RaggruppamentoInAttesa);
    }
    if (metodo === 'GET' && percorso === '/viste/barra') return vistaBarra(delContesto(contesto), giornata());
    if (metodo === 'GET' && percorso === '/viste/aree') return vistaAree(delContesto(contesto), giornata());
    if ((m = /^\/viste\/aree\/([^/]+)$/.exec(percorso)) && metodo === 'GET') {
      const a = aree.find((x) => x.id === m![1]);
      const v = a ? vistaArea(delContesto(a.contesto), giornata(), a.id) : null;
      if (!v) throw errore(404, 'Area non trovata.');
      return v;
    }
    if (metodo === 'POST' && percorso === '/aree') {
      const esistente = aree.find((a) => a.contesto === contesto && a.nome.toLowerCase() === String(b.nome).trim().toLowerCase());
      return { id: (esistente ?? area(String(b.nome).trim(), contesto)).id };
    }
    if (metodo === 'POST' && percorso === '/aree/riordina') {
      (b.ids as string[]).forEach((id, i) => { aree.find((a) => a.id === id)!.ordine = i; });
      return { ok: true };
    }
    // Che cosa c'è in un'Area, ed eliminazione di un'Area vuota (1° dicembre 2026), come il server.
    if ((m = /^\/aree\/([^/]+)\/contenuto$/.exec(percorso)) && metodo === 'GET') {
      if (!aree.some((x) => x.id === m![1])) throw errore(404, 'Area non trovata.');
      return contenutoDellArea(m[1]);
    }
    if ((m = /^\/aree\/([^/]+)$/.exec(percorso)) && metodo === 'DELETE') {
      const a = aree.find((x) => x.id === m![1]);
      if (!a) throw errore(404, 'Area non trovata.');
      const c = contenutoDellArea(a.id);
      const motivo = motivoAreaNonEliminabile(a.nome, c);
      if (motivo) throw errore(409, motivo);
      for (const x of [...schede, ...attivita]) if (x.areaId === a.id) x.areaId = null;
      aree.splice(aree.indexOf(a), 1);
      return { ok: true, attivitaChiuse: c.attivitaChiuse, taskChiusi: c.taskChiusi };
    }
    if ((m = /^\/aree\/([^/]+)$/.exec(percorso)) && metodo === 'PATCH') {
      const a = aree.find((x) => x.id === m![1])!;
      if (b.colore) a.colore = String(b.colore);
      if (b.nome === undefined) return { ok: true };
      if (aree.some((x) => x.id !== a.id && x.contesto === a.contesto && x.nome.toLowerCase() === String(b.nome).toLowerCase())) throw errore(409, `C'è già un'Area «${String(b.nome)}».`);
      a.nome = String(b.nome);
      return { ok: true };
    }
    if ((m = /^\/attivita\/([^/]+)\/trasforma-in-scheda$/.exec(percorso))) {
      const a = trova(m[1]);
      const motivo = motivoNonTrasformabile(a);
      if (motivo) throw errore(409, motivo);
      // Come l'API dal 1° dicembre 2026: senza titolo e passi, l'attività prende il nome e il posto del task.
      const titoli = b.passi === undefined ? [a.titolo] : (b.passi as string[]).map((p) => p.trim()).filter(Boolean);
      let areaId: string | null = a.areaId;
      if (b.area !== undefined) areaId = b.area ? (aree.find((x) => x.nome.toLowerCase() === String(b.area).toLowerCase()) ?? area(String(b.area), a.contesto)).id : null;
      const s = scheda({
        contesto: a.contesto, titolo: b.titolo === undefined ? a.titolo : String(b.titolo), colore: String(b.colore), scadenza: (b.scadenza as Data) ?? null, areaId,
        progettoId: progettoDopoCambioArea(a.progettoId, progetti, areaId), modalita: (b.modalita as Scheda['modalita']) ?? 'sequenziale',
      });
      Object.assign(a, { schedaId: s.id, areaId: null, progettoId: null, ordine: 0, titolo: titoli[0] });
      titoli.slice(1).forEach((titolo, i) => att({ contesto: a.contesto, schedaId: s.id, titolo, ordine: i + 1 }));
      return { id: s.id };
    }
    if (metodo === 'GET' && percorso === '/viste/in-corso') return vistaInCorso(delContesto(contesto), giornata());
    if (metodo === 'GET' && percorso === '/viste/un-giorno') return vistaUnGiorno(delContesto(contesto), giornata());
    if (metodo === 'GET' && percorso === '/viste/revisione') return vistaRevisione(delContesto(contesto), giornata());
    if ((m = /^\/schede\/([^/]+)$/.exec(percorso)) && metodo === 'GET') {
      const s = trovaScheda(m[1]);
      return vistaScheda(delContesto(s.contesto), giornata(), s, passi(s.id));
    }
    if ((m = /^\/attivita\/([^/]+)$/.exec(percorso)) && metodo === 'GET') {
      const a = trova(m[1]);
      const v = voci.find((x) => attivitaDellaVoce.get(x.id) === a.id && (x.fonte === 'outlook' || x.fonte === 'gmail' || x.fonte === 'claude'));
      const mail = v && (v.fonte === 'outlook' || v.fonte === 'gmail' || v.fonte === 'claude') ? {
        fonte: v.fonte, mittenteNome: v.mittenteNome, mittenteEmail: v.mittenteEmail, data: v.dataMail, oggetto: v.oggetto,
        richiesta: v.richiesta, riferimento: v.riferimento, casella: v.casella,
      } : null;
      return dettaglioAttivita(delContesto(a.contesto), giornata(), a, collegamenti.get(a.id) ?? null, mail);
    }
    if (metodo === 'POST' && percorso === '/attivita') {
      const schedaId = (b.schedaId as string) ?? null;
      const nuova = att({
        contesto, titolo: String(b.titolo), schedaId, areaId: schedaId ? null : ((b.areaId as string) ?? null), progettoId: schedaId ? null : ((b.progettoId as string) ?? null),
        pianificataIl: (b.pianificataIl as Data) ?? null,
        scadenza: (b.scadenza as Data) ?? null, note: (b.note as string) ?? null, creataAt: new Date().toISOString(),
      });
      if (b.ora) {
        const esito = cambiaOrario(nuova, { ora: String(b.ora), durataMin: (b.durataMin as number | null | undefined) ?? undefined }, oggi);
        if ('errore' in esito) {
          attivita.splice(attivita.indexOf(nuova), 1);
          throw errore(400, esito.errore);
        }
        Object.assign(nuova, esito.modifiche);
      }
      if (b.unGiorno) Object.assign(nuova, inUnGiorno(null));
      else if (b.persona) {
        const sollecitoIl = sollecitoPredefinito(oggi, contesto, imp.giorniSollecito, imp.ferie);
        Object.assign(nuova, delegaDominio(nuova, { personaId: personaPerNome(String(b.persona)).id, canale: null, sollecitoIl, tipo: 'delega' }, oggi));
      }
      if (nuova.schedaId) {
        const ids = ordineConNuovoPasso(passi(nuova.schedaId).filter((x) => x.id !== nuova.id), nuova.id, b.posizione === 'prossima' ? 'prossima' : 'in-coda');
        ids.forEach((id, i) => { trova(id).ordine = i; });
      }
      return { id: nuova.id };
    }
    if ((m = /^\/attivita\/([^/]+)\/(fatta|scarta|riapri|rinvia|delega|sollecitato|ripresa-in-carico|un-giorno)$/.exec(percorso))) {
      const a = trova(m[1]);
      switch (m[2]) {
        case 'fatta':
        case 'scarta': {
          const r = ricorrenze.find((x) => x.id === a.ricorrenzaId);
          if (r && a.stato === 'aperta') Object.assign(r, dopoCompletamento(r, oggi));
          Object.assign(a, m[2] === 'fatta'
            ? { stato: 'fatta', fattaAt: `${oggi}T10:00:00Z`, primaDiTutto: null, primaDiTuttoIl: null }
            : { stato: 'scartata', primaDiTutto: null, primaDiTuttoIl: null });
          return esitoChiusura(a);
        }
        case 'riapri': Object.assign(a, { stato: 'aperta', fattaAt: null, riguardaIl: null }); break;
        case 'un-giorno': Object.assign(a, inUnGiorno((b.riguardaIl as Data | null) ?? null)); break;
        case 'rinvia': {
          const senzaOra = b.data !== giornoDellAttivita(a) ? SENZA_ORA : {};
          Object.assign(a, a.personaId ? { sollecitoIl: b.data } : rinviaA(a, b.data as Data, oggi), senzaOra);
          break;
        }
        case 'delega': {
          const p = personaPerNome(String(b.persona));
          const sollecitoIl = (b.sollecitoIl as Data | null) ?? sollecitoPredefinito(oggi, a.contesto, imp.giorniSollecito, imp.ferie);
          Object.assign(a, delegaDominio(a, { personaId: p.id, canale: (b.canale as CanaleDelega | null) ?? null, sollecitoIl, tipo: b.tipo as TipoAttesa | undefined }, oggi));
          break;
        }
        case 'sollecitato': Object.assign(a, sollecitato(a.contesto, oggi, imp.giorniSollecito, imp.ferie)); break;
        case 'ripresa-in-carico': Object.assign(a, ripresaInCarico(oggi)); break;
      }
      return { ok: true };
    }
    if ((m = /^\/attivita\/([^/]+)$/.exec(percorso)) && metodo === 'PATCH') {
      const a = trova(m[1]);
      const areaPrima = a.areaId;
      for (const campo of ['titolo', 'note', 'scadenza', 'schedaId', 'areaId', 'riguardaIl', 'progettoId'] as const) if (campo in b) Object.assign(a, { [campo]: b[campo] });
      if (a.schedaId) Object.assign(a, { areaId: null, progettoId: null });
      else if (!('progettoId' in b) && a.areaId !== areaPrima) a.progettoId = progettoDopoCambioArea(a.progettoId, progetti, a.areaId);
      if (['data', 'pianificataIl', 'ora', 'durataMin'].some((k) => k in b)) {
        const esito = cambiaOrario(a, {
          data: b.data as Data | null | undefined, pianificataIl: b.pianificataIl as Data | null | undefined,
          ora: b.ora as string | null | undefined, durataMin: b.durataMin as number | null | undefined,
        }, oggi);
        if ('errore' in esito) throw errore(400, esito.errore);
        Object.assign(a, esito.modifiche);
      }
      return { ok: true };
    }
    if (metodo === 'POST' && percorso === '/viste/oggi/prima-di-tutto') {
      for (const a of attivita) if (a.contesto === contesto) Object.assign(a, { primaDiTutto: null, primaDiTuttoIl: null });
      (b.ids as string[]).forEach((id, i) => Object.assign(trova(id), { primaDiTutto: i + 1, primaDiTuttoIl: oggi }));
      return { ok: true };
    }
    if (metodo === 'POST' && percorso === '/schede') {
      let areaId: string | null = null;
      if (b.area) areaId = (aree.find((a) => a.nome.toLowerCase() === String(b.area).toLowerCase()) ?? area(String(b.area), contesto)).id;
      return { id: scheda({ contesto, titolo: String(b.titolo), colore: String(b.colore), scadenza: (b.scadenza as Data) ?? null, areaId, progettoId: (b.progettoId as string) ?? null }).id };
    }
    if ((m = /^\/schede\/([^/]+)$/.exec(percorso)) && metodo === 'DELETE') {
      const s = trovaScheda(m[1]);
      const ids = new Set(passi(s.id).map((a) => a.id));
      for (let i = attivita.length - 1; i >= 0; i--) if (ids.has(attivita[i].id)) attivita.splice(i, 1);
      schede.splice(schede.indexOf(s), 1);
      return { ok: true, attivita: ids.size };
    }
    if ((m = /^\/schede\/([^/]+)(?:\/(chiudi|riapri|riordina|stato|ripresa|scarta))?$/.exec(percorso))) {
      const s = trovaScheda(m[1]);
      if (m[2] === 'chiudi') Object.assign(s, { stato: 'chiusa', chiusaAt: `${oggi}T11:00:00Z` });
      else if (m[2] === 'riapri') Object.assign(s, { stato: 'attiva', chiusaAt: null, riguardaIl: null });
      else if (m[2] === 'stato') Object.assign(s, { stato: b.stato, riguardaIl: b.stato === 'un_giorno' ? (b.riguardaIl ?? null) : null, toccataAt: adesso().toISOString() });
      else if (m[2] === 'ripresa') Object.assign(s, { ripresaTesto: b.testo ?? null, ripresaAutore: b.testo ? 'tu' : null, ripresaAt: b.testo ? adesso().toISOString() : null, toccataAt: adesso().toISOString() });
      else if (m[2] === 'scarta') {
        for (const a of passi(s.id)) if (a.stato === 'aperta' || a.stato === 'un_giorno') a.stato = 'scartata';
        Object.assign(s, { stato: 'chiusa', chiusaAt: `${oggi}T11:00:00Z`, riguardaIl: null });
      }
      else if (m[2] === 'riordina') (b.ids as string[]).forEach((id, i) => { trova(id).ordine = i; });
      else {
        Object.assign(s, Object.fromEntries(Object.entries(b).filter(([k]) => ['titolo', 'colore', 'modalita', 'scadenza', 'riguardaIl', 'progettoId'].includes(k))));
        if ('area' in b) {
          const areaPrima = s.areaId;
          s.areaId = b.area ? (aree.find((a) => a.contesto === s.contesto && a.nome.toLowerCase() === String(b.area).toLowerCase()) ?? area(String(b.area), s.contesto)).id : null;
          if (s.areaId !== areaPrima) s.progettoId = progettoDopoCambioArea(s.progettoId, progetti, s.areaId);
        }
      }
      return { ok: true };
    }
    throw errore(500, `rotta finta mancante: ${metodo} ${percorso}`);
  }

  async function fetchFinto(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, 'http://localhost');
    const percorso = url.pathname.replace(/^\/api/, '');
    const metodo = (init.method ?? 'GET').toUpperCase();
    const corpo = init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined;
    chiamate.push({ metodo, percorso: percorso + url.search, corpo });
    const guasto = guasti.get(percorso);
    if (guasto === 'rete') throw new TypeError('Failed to fetch');
    if (guasto === 'rinvio') return { type: 'opaqueredirect', status: 0, ok: false, json: async () => ({}) } as unknown as Response;
    if (guasto) return new Response(JSON.stringify({ errore: guasto.errore }), { status: guasto.status });
    try {
      return new Response(JSON.stringify(rispondi(metodo, percorso, url.searchParams, corpo ?? {})), { status: 200, headers: { 'content-type': 'application/json' } });
    } catch (e) {
      const status = (e as { status?: number }).status ?? 500;
      return new Response(JSON.stringify({ errore: (e as Error).message }), { status });
    }
  }

  /** Le chiamate di scrittura, senza le letture: quello che i test controllano. */
  const scritture = () => chiamate.filter((c) => c.metodo !== 'GET');

  return {
    aree, schede, attivita, persone, ricorrenze, modelli, voci, collegamenti, stato, imp, chiamate, scritture, guasti, progetti, riunioni, serie, cartelle, cartella,
    impegni, calendario,
    area, scheda, att, persona, ricorrenza, modello, voce, progetto, riunione, unaSerie, impegno, fetch: fetchFinto,
  };
}

export type ApiFinta = ReturnType<typeof creaApiFinta>;
