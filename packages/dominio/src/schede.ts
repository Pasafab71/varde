// Le schede: le macro attività (analisi funzionale, «Scheda»).

import type { Data } from './calendario';
import type { Contesto } from './contesto';
import type { Attivita } from './attivita';

export const STATI_SCHEDA = ['in_corso', 'attiva', 'un_giorno', 'chiusa'] as const;
export type StatoScheda = (typeof STATI_SCHEDA)[number];

export const MODALITA_SCHEDA = ['sequenziale', 'parallela'] as const;
export type ModalitaScheda = (typeof MODALITA_SCHEDA)[number];

/** Chi ha scritto il punto di ripresa: Fabrizio dall'app, o Claude dal Mac. */
export const AUTORI_RIPRESA = ['tu', 'claude'] as const;
export type AutoreRipresa = (typeof AUTORI_RIPRESA)[number];

export interface Scheda {
  id: string;
  contesto: Contesto;
  areaId: string | null;
  /** Il progetto della scheda, se l'Area ne ha: sempre della stessa Area. */
  progettoId: string | null;
  titolo: string;
  colore: string;
  stato: StatoScheda;
  modalita: ModalitaScheda;
  scadenza: Data | null;
  /** Per una scheda in un giorno: quando riguardarla. */
  riguardaIl: Data | null;
  /** «Dove eri rimasto»: il testo, chi l'ha scritto e quando (istante ISO). */
  ripresaTesto: string | null;
  ripresaAutore: AutoreRipresa | null;
  ripresaAt: string | null;
  /** Istante ISO: l'ultima volta che qualcosa è cambiato nella scheda. */
  toccataAt: string;
  /** Istante ISO. */
  chiusaAt: string | null;
  /** Istante ISO. */
  creataAt: string;
}

export interface Area {
  id: string;
  contesto: Contesto;
  nome: string;
  ordine: number;
  archiviata: boolean;
  /** Il colore dell'Area (dal 27 novembre 2026): la barra delle righe e i pallini della vista Riunioni. */
  colore: string;
}

/** Le schede che lavorano: in corso o attive. In un giorno e chiuse restano fuori dalle viste. */
export function schedaAttiva(scheda: Pick<Scheda, 'stato'>): boolean {
  return scheda.stato === 'attiva' || scheda.stato === 'in_corso';
}

/** Le attività che contano per avanzamento e chiusura: escluse quelle in un giorno e le scartate. */
export function contaNellaScheda(a: Pick<Attivita, 'stato'>): boolean {
  return a.stato === 'aperta' || a.stato === 'fatta';
}

/** I passi nell'ordine della scheda. */
export function passiInOrdine<T extends Pick<Attivita, 'ordine' | 'creataAt'>>(attivita: readonly T[]): T[] {
  return [...attivita].sort((a, b) => a.ordine - b.ordine || a.creataAt.localeCompare(b.creataAt));
}

/** «2/6»: fatte su totale, escluse quelle in un giorno e le scartate. */
export function avanzamento(attivita: readonly Pick<Attivita, 'stato'>[]): { fatte: number; totale: number } {
  const contate = attivita.filter(contaNellaScheda);
  return { fatte: contate.filter((a) => a.stato === 'fatta').length, totale: contate.length };
}

/** La prossima azione: la prima attività aperta nell'ordine dei passi. */
export function prossimaAzione<T extends Pick<Attivita, 'stato' | 'ordine' | 'creataAt'>>(attivita: readonly T[]): T | null {
  return passiInOrdine(attivita).find((a) => a.stato === 'aperta') ?? null;
}

/**
 * Vero quando l'app deve proporre di chiudere la scheda: c'è almeno un'attività che conta e sono
 * tutte fatte. L'app propone e non chiude da sola, perché spesso si aggiunge un passo all'ultimo.
 */
export function proponiChiusura(scheda: Pick<Scheda, 'stato'>, attivita: readonly Pick<Attivita, 'stato'>[]): boolean {
  if (scheda.stato === 'chiusa') return false;
  const { fatte, totale } = avanzamento(attivita);
  return totale > 0 && fatte === totale;
}

/** Una scheda si chiude solo se non ha attività aperte. */
export function puoChiudere(attivita: readonly Pick<Attivita, 'stato'>[]): boolean {
  return !attivita.some((a) => a.stato === 'aperta');
}

/**
 * Il nuovo ordine dei passi quando se ne aggiunge uno.
 *
 * - `in-coda`: in fondo («+ Aggiungi un passo»);
 * - `prossima`: prima del primo passo aperto, così diventa la prossima azione. È quello che succede
 *   a un'attività aggiunta per oggi a una scheda sequenziale: deve comparire in Oggi.
 */
export function ordineConNuovoPasso(
  attivita: readonly Pick<Attivita, 'id' | 'stato' | 'ordine' | 'creataAt'>[],
  nuovoId: string,
  posizione: 'in-coda' | 'prossima',
): string[] {
  const ids = passiInOrdine(attivita).map((a) => a.id);
  if (posizione === 'in-coda') return [...ids, nuovoId];
  const prossima = prossimaAzione(attivita);
  const i = prossima ? ids.indexOf(prossima.id) : ids.length;
  return [...ids.slice(0, i), nuovoId, ...ids.slice(i)];
}

/**
 * Dove entra un'attività nuova di una scheda, creata dall'aggiunta rapida o dal + dell'iPhone.
 *
 * Per oggi entra come prossima azione, così compare subito in Oggi. Per un altro giorno, o senza
 * data, va in coda come «+ Aggiungi un passo»: come prossima azione toglierebbe da Oggi il passo di
 * adesso.
 */
export function posizioneNuovaAttivita(pianificataIl: Data | null, oggi: Data): 'prossima' | 'in-coda' {
  return pianificataIl === oggi ? 'prossima' : 'in-coda';
}

/**
 * Perché un'attività non può diventare una scheda («Trasforma in scheda…»). `null` se può.
 *
 * Diventano schede solo le attività aperte. Un'occorrenza di una ricorrente no: la ricorrenza ne
 * creerebbe un'altra alla prossima data.
 */
export function motivoNonTrasformabile(a: Pick<Attivita, 'stato' | 'ricorrenzaId'> & Partial<Pick<Attivita, 'schedaId'>>): string | null {
  if (a.stato !== 'aperta') return 'Diventano attività solo i task aperti.';
  if (a.ricorrenzaId) return 'Un task ricorrente non diventa un\'attività: la ricorrenza ne creerebbe un altro.';
  // Gerarchia, 1° dicembre 2026: si trasforma l'attività, oppure si sposta prima il task fuori.
  if (a.schedaId) return 'Un task dentro un\'attività non si trasforma: si trasforma l\'attività, oppure si sposta prima il task fuori.';
  return null;
}

/** I passi scritti uno per riga: righe senza spazi ai lati, senza le righe vuote. */
export function passiDaTesto(testo: string): string[] {
  return testo.split('\n').map((r) => r.trim()).filter(Boolean);
}
