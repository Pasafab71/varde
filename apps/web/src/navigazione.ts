// Le viste e i loro indirizzi. Un router minimo sulla History API: nessuna libreria.
//
// Gli indirizzi sono veri (/inbox, /tutte, /scheda/…): si possono aprire in una scheda nuova, e il
// tasto indietro del browser funziona. nginx e il service worker rimandano ogni indirizzo a index.html.

import { useSyncExternalStore } from 'react';

export type IdVista = 'oggi' | 'domani' | 'settimana' | 'inbox' | 'tutte' | 'aree' | 'in-attesa' | 'riunioni' | 'un-giorno' | 'revisione' | 'in-corso' | 'altro' | 'impostazioni';

export const VISTE: Record<IdVista, { percorso: string; titolo: string }> = {
  oggi: { percorso: '/', titolo: 'Oggi' },
  domani: { percorso: '/domani', titolo: 'Domani' },
  settimana: { percorso: '/settimana', titolo: 'Settimana' },
  inbox: { percorso: '/inbox', titolo: 'Inbox' },
  tutte: { percorso: '/tutte', titolo: 'Tutti i task' },
  aree: { percorso: '/aree', titolo: 'Aree' },
  'in-attesa': { percorso: '/in-attesa', titolo: 'In attesa' },
  riunioni: { percorso: '/riunioni', titolo: 'Riunioni' },
  'un-giorno': { percorso: '/un-giorno', titolo: 'Un giorno' },
  revisione: { percorso: '/revisione', titolo: 'Revisione settimanale' },
  'in-corso': { percorso: '/in-corso', titolo: 'In corso' },
  altro: { percorso: '/altro', titolo: 'Altro' },
  impostazioni: { percorso: '/impostazioni', titolo: 'Impostazioni' },
};

/**
 * Le voci della barra laterale del Mac, nell'ordine della bozza. Impostazioni non è nella bozza
 * (design.md §14). Domani e Settimana stanno sotto Oggi dalla 0.9.0. Riunioni, senza numero, sta fra In
 * attesa e Un giorno dalla 0.10.0. La vista Aree si apre dal titolo dell'elenco delle Aree, sotto le voci.
 */
export const VOCI_BARRA_LATERALE: IdVista[] = ['inbox', 'oggi', 'domani', 'settimana', 'tutte', 'in-attesa', 'riunioni', 'un-giorno', 'revisione', 'impostazioni'];

/** Le tre viste del selettore Oggi | Domani | Settimana, a destra del loro titolo. */
export const VISTE_GIORNI = ['oggi', 'domani', 'settimana'] as const satisfies readonly IdVista[];

/** Le voci della barra in basso dell'iPhone, nell'ordine dell'analisi funzionale. */
export const VOCI_BARRA_IN_BASSO: IdVista[] = ['oggi', 'in-corso', 'inbox', 'in-attesa', 'altro'];

/**
 * Le voci della schermata Altro dell'iPhone: le viste che non stanno nella barra in basso. La vista
 * Aree si apre dal titolo dell'elenco delle Aree, sotto le voci.
 */
export const VOCI_ALTRO: IdVista[] = ['tutte', 'riunioni', 'un-giorno', 'revisione', 'impostazioni'];

/**
 * Dove si è: una vista, una scheda (con l'attività selezionata nel dettaglio), la pagina di un'Area,
 * di una cartella (dal 1° dicembre 2026), di un progetto o di una riunione.
 */
export type Rotta =
  | { vista: IdVista }
  | { vista: 'scheda'; schedaId: string; attivitaId: string | null }
  | { vista: 'area'; areaId: string }
  | { vista: 'cartella'; cartellaId: string }
  | { vista: 'progetto'; progettoId: string }
  | { vista: 'riunione'; riunioneId: string };

/** La rotta di un indirizzo. Un indirizzo sconosciuto apre Oggi. */
export function rottaDa(percorso: string, ricerca = ''): Rotta {
  const pulito = percorso.replace(/\/+$/, '') || '/';
  const scheda = /^\/scheda\/([0-9a-f-]{36})$/i.exec(pulito);
  if (scheda) return { vista: 'scheda', schedaId: scheda[1], attivitaId: new URLSearchParams(ricerca).get('attivita') };
  const area = /^\/area\/([0-9a-f-]{36})$/i.exec(pulito);
  if (area) return { vista: 'area', areaId: area[1] };
  const cartella = /^\/cartelle\/([0-9a-f-]{36})$/i.exec(pulito);
  if (cartella) return { vista: 'cartella', cartellaId: cartella[1] };
  const progetto = /^\/progetti\/([0-9a-f-]{36})$/i.exec(pulito);
  if (progetto) return { vista: 'progetto', progettoId: progetto[1] };
  const riunione = /^\/riunioni\/([0-9a-f-]{36})$/i.exec(pulito);
  if (riunione) return { vista: 'riunione', riunioneId: riunione[1] };
  const trovata = (Object.keys(VISTE) as IdVista[]).find((id) => VISTE[id].percorso === pulito);
  return { vista: trovata ?? 'oggi' };
}

/** La vista di un indirizzo, senza i dettagli della scheda o dell'Area. */
export function vistaDaPercorso(percorso: string): Rotta['vista'] {
  return rottaDa(percorso).vista;
}

export function percorsoScheda(schedaId: string, attivitaId?: string | null): string {
  return attivitaId ? `/scheda/${schedaId}?attivita=${attivitaId}` : `/scheda/${schedaId}`;
}

export function percorsoArea(areaId: string): string {
  return `/area/${areaId}`;
}

export function percorsoCartella(cartellaId: string): string {
  return `/cartelle/${cartellaId}`;
}

export function percorsoProgetto(progettoId: string): string {
  return `/progetti/${progettoId}`;
}

export function percorsoRiunione(riunioneId: string): string {
  return `/riunioni/${riunioneId}`;
}

/**
 * Il posto da cui si guardano le riunioni: «Tutte le riunioni di …» apre la vista Elenco filtrata.
 * `area` è l'id di un'Area, oppure `senza` per le riunioni senza Area.
 */
export interface FiltroRiunioniIniziale {
  area?: string;
  cartella?: string;
  progetto?: string;
  scheda?: string;
}

export function percorsoRiunioni(filtro: FiltroRiunioniIniziale = {}): string {
  const q = new URLSearchParams(Object.entries(filtro).filter(([, v]) => v) as Array<[string, string]>).toString();
  return q ? `/riunioni?${q}` : '/riunioni';
}

const EVENTO = 'varde:navigazione';

function iscriviti(avvisa: () => void): () => void {
  window.addEventListener('popstate', avvisa);
  window.addEventListener(EVENTO, avvisa);
  return () => {
    window.removeEventListener('popstate', avvisa);
    window.removeEventListener(EVENTO, avvisa);
  };
}

function vaiA(percorso: string, sostituisci = false): void {
  const attuale = window.location.pathname + window.location.search;
  if (attuale !== percorso) {
    if (sostituisci) window.history.replaceState(null, '', percorso);
    else window.history.pushState(null, '', percorso);
  }
  window.dispatchEvent(new Event(EVENTO));
}

/**
 * Porta a una vista, aggiungendo un passo alla cronologia del browser. `sostituisci` prende il posto
 * della pagina di adesso: serve quando quella pagina non esiste più, come una scheda eliminata.
 */
export function naviga(id: IdVista, sostituisci = false): void {
  vaiA(VISTE[id].percorso, sostituisci);
}

/** Apre una scheda. Cambiare solo l'attività selezionata non aggiunge un passo alla cronologia. */
export function apriScheda(schedaId: string, attivitaId?: string | null, sostituisci = false): void {
  vaiA(percorsoScheda(schedaId, attivitaId), sostituisci);
}

/** Apre la pagina di un'Area. `sostituisci` come in `naviga`. */
export function apriArea(areaId: string, sostituisci = false): void {
  vaiA(percorsoArea(areaId), sostituisci);
}

/** Apre la pagina di una cartella. */
export function apriCartella(cartellaId: string, sostituisci = false): void {
  vaiA(percorsoCartella(cartellaId), sostituisci);
}

/** Apre la pagina di un progetto. */
export function apriProgetto(progettoId: string, sostituisci = false): void {
  vaiA(percorsoProgetto(progettoId), sostituisci);
}

/** Apre la pagina di una riunione. */
export function apriRiunione(riunioneId: string, sostituisci = false): void {
  vaiA(percorsoRiunione(riunioneId), sostituisci);
}

/** Apre la vista Riunioni, filtrata per un'Area, un progetto o una scheda. */
export function apriRiunioni(filtro: FiltroRiunioniIniziale = {}): void {
  vaiA(percorsoRiunioni(filtro));
}

/**
 * Porta a un indirizzo qualunque dell'app: serve alla pagina Riunioni, che tiene nell'indirizzo la
 * vista, i filtri e la riunione aperta. `sostituisci` non aggiunge un passo alla cronologia.
 */
export function vaiAPercorso(percorso: string, sostituisci = false): void {
  vaiA(percorso, sostituisci);
}

let ultimaChiave = '';
let ultimaRotta: Rotta = { vista: 'oggi' };

/** La rotta di adesso. Cambia con `naviga`, `apriScheda`, `apriArea` e i tasti avanti e indietro del browser. */
export function useRotta(): Rotta {
  return useSyncExternalStore(iscriviti, () => {
    // Lo stesso oggetto finché l'indirizzo non cambia: useSyncExternalStore lo pretende.
    const chiave = window.location.pathname + window.location.search;
    if (chiave !== ultimaChiave) {
      ultimaChiave = chiave;
      ultimaRotta = rottaDa(window.location.pathname, window.location.search);
    }
    return ultimaRotta;
  });
}
