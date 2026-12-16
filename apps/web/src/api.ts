// Il client HTTP verso l'API.
//
// In produzione web e API stanno sullo stesso indirizzo (varde.example.com e varde.example.com/api),
// quindi le chiamate viaggiano con il cookie di Cloudflare Access senza altro. In sviluppo il dev
// server di Vite fa da proxy verso l'API locale e toglie /api, come fa Coolify in produzione.

import type { AttivitaCreata, CanaleDelega, Contesto, Data, Impostazioni, ModalitaScheda, ModelloScheda, Ricorrenza, TipoAttesa } from '@todo/dominio';
import { accoda, inviaCoda, type VoceCoda } from './coda';

export type { Impostazioni, ModelloScheda, Persona, PersonaConNomeBreve, Ricorrenza } from '@todo/dominio';

const BASE = '/api';

/**
 * Perché una chiamata non è andata.
 *
 * - `sessione`: la sessione di Cloudflare Access è scaduta. Access risponde con un rinvio alla
 *   pagina di login, che una chiamata fetch non può seguire: serve ricaricare la pagina.
 * - `negato`: l'account non è autorizzato.
 * - `rete`: il server non risponde (offline, o API ferma).
 * - `server`: il server ha risposto con un errore;
 * - `in-coda`: la rete non c'era, e la modifica è in coda: partirà al ritorno della rete.
 */
export type TipoErrore = 'sessione' | 'negato' | 'rete' | 'server' | 'in-coda';

export class ErroreApi extends Error {
  constructor(
    public tipo: TipoErrore,
    messaggio: string,
  ) {
    super(messaggio);
  }
}

async function messaggioDi(res: Response): Promise<string | null> {
  try {
    const corpo = await res.json();
    return typeof corpo?.errore === 'string' ? corpo.errore : null;
  } catch {
    return null;
  }
}

export async function chiama<T>(percorso: string, init: RequestInit = {}, opzioni: { senzaCoda?: boolean } = {}): Promise<T> {
  let res: Response;
  const metodo = (init.method ?? 'GET').toUpperCase();
  try {
    // `redirect: 'manual'`: il rinvio di Access al login diventa una risposta riconoscibile
    // (`opaqueredirect`) invece di un errore di rete senza spiegazione.
    res = await fetch(`${BASE}${percorso}`, {
      ...init,
      redirect: 'manual',
      headers: { accept: 'application/json', ...init.headers },
    });
  } catch {
    // Una modifica senza rete va in coda e parte al ritorno della rete (coda.ts).
    if (metodo !== 'GET' && !opzioni.senzaCoda) {
      accoda({ percorso, metodo, corpo: typeof init.body === 'string' ? init.body : null });
      throw new ErroreApi('in-coda', 'Sei senza rete: la modifica è in coda e parte appena torna la connessione.');
    }
    throw new ErroreApi('rete', 'Il server non risponde. Controlla la connessione.');
  }
  if (res.type === 'opaqueredirect' || res.status === 401) {
    throw new ErroreApi('sessione', 'La sessione di accesso è scaduta.');
  }
  if (res.status === 403) {
    throw new ErroreApi('negato', (await messaggioDi(res)) ?? 'Questo account non è autorizzato a usare Varde.');
  }
  if (!res.ok) {
    throw new ErroreApi('server', (await messaggioDi(res)) ?? `Il server ha risposto con un errore (${res.status}).`);
  }
  return (await res.json()) as T;
}

export interface Utente {
  tipo: 'persona';
  email: string;
}

/** Chi sta usando l'app. Il guscio lo chiede all'avvio per controllare che l'API risponda. */
export const apiUtente = () => chiama<Utente>('/utente');

// ---------------------------------------------------------------------------------------------
// Le viste e le modifiche. I tipi rispecchiano le risposte dell'API (apps/api/src/routes).

// I tipi delle viste li definisce il dominio, che le costruisce (packages/dominio/src/risposte.ts).
export type {
  CardInCorso, CollegamentoPosta, DettaglioAttivita, Giorni, RigaVoce, VistaInbox, RigaAttivita, SchedaInBarra, SchedaInUnGiorno, VistaBarra, VistaInAttesa, VistaInCorso,
  VistaOggi, VistaRevisione, VistaScheda, VistaTutte, VistaUnGiorno, VistaAree, SchedaInArea, VistaArea, SchedaNellaBarra,
  VistaDomani, VistaSettimana, GiornoSettimana, CardSettimana, VistaPannello, VistaNuovaAttivita,
  VistaProgetto, VistaCartella, ProgettoInArea, ProgettoInAree, ProgettoNellaBarra, GruppoBarra, RiunioniRecenti, RigaRiunione, VistaRiunioni, VistaRiunione,
  RiunioneDelGruppo, FiltriRiunioni, RigaElencoRiunioni, VistaRiunioniPerArea, RiquadroArea, VoceRiquadroArea,
  VistaAgenda, GiornoAgenda, BloccoAgenda, CardAgenda, VistaConAgenda, ImpegnoAgenda,
  CartellaNellaBarra, PezzoPercorso, VoceDove, Cartella,
} from '@todo/dominio';

/** Il codice personale del componente per Outlook: quando è stato generato (mai il codice). */
export interface StatoCodiceOutlook {
  generatoAt: string | null;
}

/** Un impegno provvisorio tolto dall'Agenda (`GET /impegni/tolti`), per Impostazioni › Impegni tolti dall'Agenda. */
export interface ImpegnoTolto {
  id: string;
  oggetto: string | null;
  /** Istanti ISO. */
  inizio: string;
  fine: string;
  tuttoIlGiorno: boolean;
  contesto: 'lavoro' | 'personale';
  tolto: string;
}

export interface EsitoChiusura {
  proponiChiusura: boolean;
  scheda: { id: string; titolo: string } | null;
}

const json = (metodo: string, corpo?: unknown): RequestInit => ({
  method: metodo,
  headers: corpo === undefined ? {} : { 'content-type': 'application/json' },
  body: corpo === undefined ? undefined : JSON.stringify(corpo),
});

export const scrivi = {
  /**
   * Un'attività nuova. Dalla finestra del pulsante + anche l'Area (senza scheda), la scadenza, Un giorno
   * o la persona a cui nasce delegata.
   */
  nuovaAttivita: (dati: {
    contesto: Contesto; titolo: string; schedaId?: string | null; areaId?: string | null; progettoId?: string | null; pianificataIl?: Data | null;
    scadenza?: Data | null; note?: string | null; unGiorno?: boolean; persona?: string | null; posizione?: 'prossima' | 'in-coda';
    ora?: string | null; durataMin?: number | null;
  }) => chiama<{ id: string }>('/attivita', json('POST', dati)),
  /**
   * Il giorno e l'ora di un'attività, dall'Agenda: `data` è il giorno (la data pianificata, o il
   * sollecito di una delega), `ora: null` toglie l'ora e lascia il giorno.
   */
  orario: (id: string, dati: { data?: Data; ora?: string | null; durataMin?: number | null }) => chiama<{ ok: true }>(`/attivita/${id}`, json('PATCH', dati)),
  modificaAttivita: (id: string, dati: Record<string, unknown>) => chiama<{ ok: true }>(`/attivita/${id}`, json('PATCH', dati)),
  fatta: (id: string) => chiama<EsitoChiusura>(`/attivita/${id}/fatta`, json('POST')),
  scarta: (id: string) => chiama<EsitoChiusura>(`/attivita/${id}/scarta`, json('POST')),
  riapri: (id: string) => chiama<{ ok: true }>(`/attivita/${id}/riapri`, json('POST')),
  rinvia: (id: string, data: Data) => chiama<{ ok: true }>(`/attivita/${id}/rinvia`, json('POST', { data })),
  /**
   * L'occorrenza prevista del giorno `il` nasce adesso, al giorno `data` (Settimana e Domani). Con
   * `fatta` nasce già fatta.
   */
  occorrenza: (ricorrenzaId: string, dati: { il: Data; data: Data; fatta?: boolean }) =>
    chiama<{ ok: true; id: string }>(`/ricorrenze/${ricorrenzaId}/occorrenza`, json('POST', dati)),
  /** La delega, o con `tipo: 'risposta'` l'attesa di una risposta («Metti in attesa…»). */
  delega: (id: string, dati: { persona: string; canale: CanaleDelega | null; sollecitoIl: Data | null; tipo?: TipoAttesa }) =>
    chiama<{ ok: true }>(`/attivita/${id}/delega`, json('POST', dati)),
  unGiorno: (id: string, riguardaIl: Data | null = null) => chiama<{ ok: true }>(`/attivita/${id}/un-giorno`, json('POST', { riguardaIl })),
  statoScheda: (id: string, stato: 'in_corso' | 'attiva' | 'un_giorno', riguardaIl: Data | null = null) =>
    chiama<{ ok: true }>(`/schede/${id}/stato`, json('POST', { stato, riguardaIl })),
  ripresa: (id: string, testo: string | null) => chiama<{ ok: true }>(`/schede/${id}/ripresa`, json('POST', { testo })),
  scartaScheda: (id: string) => chiama<{ ok: true }>(`/schede/${id}/scarta`, json('POST')),
  // Senza rete non va in coda: Varde lascerebbe la scheda subito, e la cancellazione partirebbe dopo.
  eliminaScheda: (id: string) => chiama<{ ok: true; attivita: number }>(`/schede/${id}`, json('DELETE'), { senzaCoda: true }),
  impostazioni: (dati: Partial<Impostazioni>) => chiama<Impostazioni>('/impostazioni', json('PATCH', dati)),
  persona: (id: string, dati: { nome?: string; email?: string[]; nomeBreve?: string | null; esterno?: boolean | null }) =>
    chiama<{ ok: true }>(`/persone/${id}`, json('PATCH', dati)),
  provaNotifica: () => chiama<{ arrivate: number }>('/push/prova', json('POST')),
  // Senza rete non va in coda: il codice serve adesso, e si vede solo in questa risposta.
  codiceOutlook: () => chiama<{ codice: string; generatoAt: string }>('/impostazioni/outlook/codice', json('POST'), { senzaCoda: true }),
  appunto: (contesto: Contesto, testo: string, dispositivo: string) => chiama<{ id: string }>('/inbox/appunto', json('POST', { contesto, testo, dispositivo })),
  accettaVoce: (id: string, scelta: {
    schedaId?: string | null; areaId?: string | null; progettoId?: string | null; nuovaScheda?: { titolo: string; colore: string };
    titolo?: string; pianificataIl?: Data | null; scadenza?: Data | null; unGiorno?: boolean;
  } = {}) =>
    chiama<{ ok: true; attivitaId: string | null; creata: AttivitaCreata | null }>(`/inbox/${id}/accetta`, json('POST', scelta)),
  scartaVoce: (id: string) => chiama<{ ok: true }>(`/inbox/${id}/scarta`, json('POST')),
  nuovaRicorrenza: (dati: Record<string, unknown>) => chiama<{ id: string }>('/ricorrenze', json('POST', dati)),
  modificaRicorrenza: (id: string, dati: Record<string, unknown>) => chiama<{ ok: true }>(`/ricorrenze/${id}`, json('PATCH', dati)),
  salvaModello: (schedaId: string, dati: { nome: string; titoloModello: string; passi: string[] }) =>
    chiama<{ id: string }>(`/schede/${schedaId}/salva-modello`, json('POST', dati)),
  daModello: (dati: { modelloId: string; valori: Record<string, string>; area: string | null; progettoId?: string | null; scadenza: Data | null; colore: string }) =>
    chiama<{ id: string }>('/schede/da-modello', json('POST', dati)),
  eliminaModello: (id: string) => chiama<{ ok: true }>(`/modelli/${id}`, json('DELETE')),
  sollecitato: (id: string) => chiama<{ ok: true }>(`/attivita/${id}/sollecitato`, json('POST')),
  ripresaInCarico: (id: string) => chiama<{ ok: true }>(`/attivita/${id}/ripresa-in-carico`, json('POST')),
  primaDiTutto: (contesto: Contesto, ids: string[]) => chiama<{ ok: true }>('/viste/oggi/prima-di-tutto', json('POST', { contesto, ids })),
  nuovaScheda: (dati: { contesto: Contesto; titolo: string; area: string | null; progettoId?: string | null; scadenza: Data | null; colore: string }) =>
    chiama<{ id: string }>('/schede', json('POST', dati)),
  modificaScheda: (id: string, dati: Record<string, unknown>) => chiama<{ ok: true }>(`/schede/${id}`, json('PATCH', dati)),
  riordinaPassi: (id: string, ids: string[]) => chiama<{ ok: true }>(`/schede/${id}/riordina`, json('POST', { ids })),
  chiudiScheda: (id: string) => chiama<{ ok: true }>(`/schede/${id}/chiudi`, json('POST')),
  riapriScheda: (id: string) => chiama<{ ok: true }>(`/schede/${id}/riapri`, json('POST')),
  /** «Trasforma in attività…» di un task: nasce un'attività nello stesso posto, con il task come primo task. */
  trasformaInScheda: (id: string, dati: { colore: string; modalita: ModalitaScheda }) =>
    chiama<{ id: string }>(`/attivita/${id}/trasforma-in-scheda`, json('POST', dati), { senzaCoda: true }),
  /** «Trasforma in progetto…» di un'attività (gerarchia, 1° dicembre 2026). */
  trasformaInProgetto: (schedaId: string, dati: { areaId?: string; cartellaId: string | null; modo: 'attivita' | 'task' }) =>
    chiama<{ id: string }>(`/schede/${schedaId}/trasforma-in-progetto`, json('POST', dati), { senzaCoda: true }),
  /** «Trasforma in progetto di…» di un'Area: tutto il contenuto passa nell'Area scelta. */
  areaInProgetto: (areaId: string, dati: { areaId: string; cartellaId: string | null }) =>
    chiama<{ id: string }>(`/aree/${areaId}/trasforma-in-progetto`, json('POST', dati), { senzaCoda: true }),
  nuovaArea: (contesto: Contesto, nome: string) => chiama<{ id: string }>('/aree', json('POST', { contesto, nome })),
  rinominaArea: (id: string, nome: string) => chiama<{ ok: true }>(`/aree/${id}`, json('PATCH', { nome })),
  coloreArea: (id: string, colore: string) => chiama<{ ok: true }>(`/aree/${id}`, json('PATCH', { colore })),
  riordinaAree: (contesto: Contesto, ids: string[]) => chiama<{ ok: true }>('/aree/riordina', json('POST', { contesto, ids })),
  // Progetti (27 novembre 2026). Senza rete creare e chiudere non vanno in coda: la risposta serve
  // subito (l'errore del nome doppio, il motivo per cui non si chiude).
  nuovoProgetto: (contesto: Contesto, areaId: string, nome: string, cartellaId: string | null = null) =>
    chiama<{ id: string }>('/progetti', json('POST', { contesto, areaId, nome, ...(cartellaId ? { cartellaId } : {}) }), { senzaCoda: true }),
  rinominaProgetto: (id: string, nome: string) => chiama<{ ok: true }>(`/progetti/${id}`, json('PATCH', { nome }), { senzaCoda: true }),
  /** «Modifica…» del progetto (gerarchia, 1° dicembre 2026): nome, cartella dell'Area, scadenza. */
  modificaProgetto: (id: string, dati: { nome?: string; areaId?: string; cartellaId?: string | null; scadenza?: Data | null }) =>
    chiama<{ ok: true }>(`/progetti/${id}`, json('PATCH', dati), { senzaCoda: true }),
  // Cartelle (gerarchia, 1° dicembre 2026). Senza rete non vanno in coda: il nome doppio si dice subito.
  nuovaCartella: (contesto: Contesto, areaId: string, nome: string, progetti: string[]) =>
    chiama<{ id: string }>('/cartelle', json('POST', { contesto, areaId, nome, progetti }), { senzaCoda: true }),
  rinominaCartella: (id: string, nome: string) => chiama<{ ok: true }>(`/cartelle/${id}`, json('PATCH', { nome }), { senzaCoda: true }),
  eliminaCartella: (id: string) => chiama<{ ok: true; progetti: number }>(`/cartelle/${id}`, json('DELETE'), { senzaCoda: true }),
  /** Toglie dall'Agenda un impegno provvisorio di Outlook (2 dicembre 2026). In Outlook resta com'è. */
  togliImpegno: (id: string) => chiama<{ ok: true }>('/impegni/togli', json('POST', { id })),
  /** Rimette nell'Agenda un impegno tolto. */
  rimettiImpegno: (id: string) => chiama<{ ok: true }>('/impegni/rimetti', json('POST', { id })),
  eliminaArea: (id: string) => chiama<{ ok: true; attivitaChiuse: number; taskChiusi: number }>(`/aree/${id}`, json('DELETE'), { senzaCoda: true }),
  chiudiProgetto: (id: string) => chiama<{ ok: true }>(`/progetti/${id}/chiudi`, json('POST'), { senzaCoda: true }),
  riapriProgetto: (id: string) => chiama<{ ok: true }>(`/progetti/${id}/riapri`, json('POST')),
  riordinaProgetti: (areaId: string, ids: string[]) => chiama<{ ok: true }>(`/aree/${areaId}/progetti/riordina`, json('POST', { ids })),
  // Riunioni.
  modificaRiunione: (id: string, dati: {
    titolo?: string; data?: Data; ora?: string | null; durataMin?: number | null; areaId?: string | null; cartellaId?: string | null; progettoId?: string | null;
    schedaId?: string | null; serie?: string | null; partecipanti?: string[];
  }) => chiama<{ ok: true }>(`/riunioni/${id}`, json('PATCH', dati), { senzaCoda: true }),
  minuta: (id: string, html: string) => chiama<{ ok: true; minuta: string | null }>(`/riunioni/${id}/minuta`, json('PUT', { html })),
  minutaInviata: (id: string, il: Data | null) => chiama<{ ok: true }>(`/riunioni/${id}/minuta-inviata`, json('POST', { il })),
  // Senza rete non va in coda, come l'eliminazione di una scheda: Varde lascerebbe la pagina subito.
  eliminaRiunione: (id: string) => chiama<{ ok: true }>(`/riunioni/${id}`, json('DELETE'), { senzaCoda: true }),
};

/** Le ricorrenti e i modelli si leggono con useDati: questi sono solo i loro percorsi. */
export const percorsoRicorrenze = (contesto: Contesto) => `/ricorrenze?contesto=${contesto}`;
export const percorsoModelli = (contesto: Contesto) => `/modelli?contesto=${contesto}`;
export type ElencoRicorrenze = Ricorrenza[];
export type ElencoModelli = ModelloScheda[];

/** Manda le modifiche fatte senza rete. Quelle rifiutate dal server si scartano, con il loro messaggio. */
export function mandaCoda(): ReturnType<typeof inviaCoda> {
  return inviaCoda(async (v: VoceCoda) => {
    try {
      await chiama(v.percorso, { method: v.metodo, headers: v.corpo ? { 'content-type': 'application/json' } : {}, body: v.corpo ?? undefined }, { senzaCoda: true });
      return { esito: 'inviata' };
    } catch (e) {
      const err = e as ErroreApi;
      if (err.tipo === 'rete' || err.tipo === 'sessione') return { esito: 'rete' };
      return { esito: 'rifiutata', messaggio: err.message };
    }
  });
}
