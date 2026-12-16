// I progetti: un livello facoltativo fra Area e scheda (specifica del 27 novembre 2026,
// docs/specifica-progetti-riunioni.md, «Progetti»).
//
// Un progetto sta sempre in un'Area e raggruppa schede, attività fuori dalle schede e ricorrenti
// della stessa Area. Non ha colore, scadenza, punto di ripresa o stato «in corso»: quelle restano della
// scheda. Si chiude a mano, e solo se dentro non resta niente di aperto.

import type { Data } from './calendario';
import type { Contesto } from './contesto';
import type { Attivita } from './attivita';
import type { Ricorrenza } from './ricorrenze';
import type { Scheda } from './schede';

export const STATI_PROGETTO = ['attivo', 'chiuso'] as const;
export type StatoProgetto = (typeof STATI_PROGETTO)[number];

export interface Progetto {
  id: string;
  contesto: Contesto;
  areaId: string;
  nome: string;
  /** La posizione fra i progetti della sua Area. */
  ordine: number;
  stato: StatoProgetto;
  /** Istante ISO. */
  chiusoAt: string | null;
  /**
   * La cartella dell'Area in cui sta (gerarchia, 1° dicembre 2026), o niente: sta direttamente
   * nell'Area. Una cartella di un'altra Area non conta.
   */
  cartellaId?: string | null;
  /** La scadenza facoltativa del progetto (gerarchia, 1° dicembre 2026). */
  scadenza?: Data | null;
  /** Istante ISO: quando è nato. «Aperto il 3 novembre 2026». */
  creatoAt?: string;
}

/**
 * Una cartella (gerarchia, 1° dicembre 2026): facoltativa, sta in un'Area grande e raggruppa progetti.
 * Non contiene attività o task propri e non si chiude. Eliminandola, i suoi progetti tornano
 * direttamente nell'Area.
 */
export interface Cartella {
  id: string;
  contesto: Contesto;
  areaId: string;
  nome: string;
  /** La posizione fra le cartelle della sua Area. */
  ordine: number;
}

/** Le cartelle di un'Area, nel loro ordine. */
export function cartelleDi(cartelle: readonly Cartella[], areaId: string): Cartella[] {
  return cartelle.filter((c) => c.areaId === areaId).sort((a, b) => a.ordine - b.ordine || a.nome.localeCompare(b.nome, 'it'));
}

/**
 * La cartella in cui sta davvero un progetto: solo se è della sua stessa Area. Vale anche per una
 * riunione o una serie legate alla sola cartella (`areaId` e `cartellaId` loro).
 */
export function cartellaDi<C extends Pick<Cartella, 'areaId'>>(p: { areaId: string | null; cartellaId?: string | null }, cartelle: ReadonlyMap<string, C>): C | null {
  const c = p.cartellaId ? cartelle.get(p.cartellaId) : undefined;
  return c && c.areaId === p.areaId ? c : null;
}

/**
 * Il progetto può contenere una cosa che sta nell'Area `areaId`? Solo se è della stessa Area (e
 * quindi dello stesso contesto). Una cosa senza Area non sta in nessun progetto.
 */
export function progettoCompatibile(progetto: Pick<Progetto, 'areaId'>, areaId: string | null): boolean {
  return areaId !== null && progetto.areaId === areaId;
}

/**
 * Il progetto che resta a una scheda, a un'attività o a una ricorrente quando cambia la sua Area:
 * lo stesso se è della nuova Area, altrimenti nessuno. È la regola della specifica: «se il progetto
 * non è di quell'Area il campo Progetto si svuota».
 */
export function progettoDopoCambioArea(
  progettoId: string | null, progetti: readonly Pick<Progetto, 'id' | 'areaId'>[], areaId: string | null,
): string | null {
  if (!progettoId) return null;
  const p = progetti.find((x) => x.id === progettoId);
  return p && progettoCompatibile(p, areaId) ? p.id : null;
}

/** Quello che resta aperto dentro un progetto: lo dice la finestra «Chiudere …?». */
export interface ContenutoAperto {
  /** Schede in corso, attive o in un giorno. */
  schede: number;
  /** Attività del progetto fuori dalle schede, aperte o in un giorno. */
  attivita: number;
  /** Ricorrenti attive. */
  ricorrenti: number;
}

export function contenutoAperto(
  progettoId: string,
  schede: readonly Pick<Scheda, 'progettoId' | 'stato'>[],
  attivita: readonly Pick<Attivita, 'progettoId' | 'schedaId' | 'stato'>[],
  ricorrenze: readonly Pick<Ricorrenza, 'progettoId' | 'attiva'>[],
): ContenutoAperto {
  return {
    schede: schede.filter((s) => s.progettoId === progettoId && s.stato !== 'chiusa').length,
    attivita: attivita.filter((a) => a.progettoId === progettoId && !a.schedaId && (a.stato === 'aperta' || a.stato === 'un_giorno')).length,
    ricorrenti: ricorrenze.filter((r) => r.progettoId === progettoId && r.attiva).length,
  };
}

/** Le parti di quello che resta aperto, con i numeri: «3 attività aperte», «1 task», «1 ricorrente attiva». */
export function partiAperte(c: ContenutoAperto): string[] {
  const parti: string[] = [];
  if (c.schede) parti.push(c.schede === 1 ? '1 attività aperta' : `${c.schede} attività aperte`);
  if (c.attivita) parti.push(`${c.attivita} task`);
  if (c.ricorrenti) parti.push(c.ricorrenti === 1 ? '1 ricorrente attiva' : `${c.ricorrenti} ricorrenti attive`);
  return parti;
}

/** «a, b e c». */
export function elencoConE(parti: readonly string[]): string {
  if (parti.length <= 1) return parti.join('');
  return `${parti.slice(0, -1).join(', ')} e ${parti[parti.length - 1]}`;
}

/**
 * Perché un progetto non si può chiudere: `null` se si può. Un progetto si chiude solo se non ha
 * schede aperte (in corso, attive o in un giorno), attività aperte o ricorrenti attive.
 */
export function motivoNonChiudibile(
  progetto: Pick<Progetto, 'id' | 'stato'>,
  schede: readonly Pick<Scheda, 'progettoId' | 'stato'>[],
  attivita: readonly Pick<Attivita, 'progettoId' | 'schedaId' | 'stato'>[],
  ricorrenze: readonly Pick<Ricorrenza, 'progettoId' | 'attiva'>[],
): string | null {
  if (progetto.stato === 'chiuso') return null;
  const parti = partiAperte(contenutoAperto(progetto.id, schede, attivita, ricorrenze));
  if (parti.length === 0) return null;
  return `Il progetto non si può chiudere: dentro ci sono ancora ${elencoConE(parti)}. Chiudi o sposta tutto, poi chiudi il progetto.`;
}

/** I progetti attivi di un'Area, nel loro ordine. */
export function progettiAttiviDi<T extends Pick<Progetto, 'areaId' | 'stato' | 'ordine' | 'nome'>>(progetti: readonly T[], areaId: string): T[] {
  return progetti
    .filter((p) => p.areaId === areaId && p.stato === 'attivo')
    .sort((a, b) => a.ordine - b.ordine || a.nome.localeCompare(b.nome, 'it'));
}

/**
 * Se un gruppo della barra laterale parte aperto: un'Area o un progetto partono aperti se dentro c'è
 * una scheda in corso, così le schede su cui si lavora si vedono subito. Gli altri partono chiusi.
 */
export function apertoDiPartenza(schede: readonly { inCorso: boolean }[]): boolean {
  return schede.some((s) => s.inCorso);
}
