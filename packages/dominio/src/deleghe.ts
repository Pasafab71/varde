// Le deleghe (analisi funzionale, «Delega» e «In attesa»).
//
// Nell'app la delega si registra soltanto: persona, data, canale e data di sollecito. Alla data di
// sollecito l'attività compare in Oggi fra i Solleciti. Quando nel thread collegato arriva la
// risposta della persona, la data di sollecito diventa oggi (se era più avanti), così l'attività
// compare subito, con il badge «risposta arrivata».
//
// Regole decise il 17 novembre 2026, oltre a quelle dell'analisi:
// - una delegata non ha data pianificata: per lei conta il sollecito. Il rinvio notturno non la
//   tocca, e «Domani» o «Scegli giorno…» spostano il sollecito senza contare un rinvio;
// - «Ripresa in carico» toglie la delega e pianifica l'attività per oggi;
// - nel Lavoro il sollecito predefinito si conta in giorni lavorativi, nel Personale in giorni di
//   calendario, come «Domani».
//
// «Metti in attesa…» (24 novembre 2026) usa le stesse regole per un'altra situazione: Fabrizio ha
// fatto la sua parte, per esempio ha scritto la mail, e aspetta la risposta per andare avanti. Il
// task resta aperto e, in una scheda sequenziale, resta la prossima azione: il task dopo non parte
// finché la risposta non arriva. Cambiano solo le parole, con `tipoAttesa` a «risposta».

import { aggiungiGiorni, aggiungiGiorniLavorativi, giorniFra, type Data } from './calendario';
import type { Contesto } from './contesto';
import { SENZA_ORA, type Attivita, type CanaleDelega, type TipoAttesa } from './attivita';
import { FUSO, giornoDi } from './tempo';

export interface Persona {
  id: string;
  nome: string;
  /** Gli indirizzi con cui la persona scrive: servono a riconoscerla nei thread di posta. */
  email: string[];
  /**
   * Il nome breve scritto a mano (riunioni, 1° dicembre 2026). Senza, vale quello proposto: il nome di
   * battesimo, o il cognome per un esterno (persone.ts).
   */
  nomeBreve?: string | null;
  /** Esterna o interna, segnato a mano. Senza, lo si ricava dagli indirizzi (persone.ts). */
  esterno?: boolean | null;
}

export const ETICHETTE_CANALE: Record<CanaleDelega, string> = { mail: 'Mail', teams: 'Teams', voce: 'A voce', altro: 'Altro' };

export function eDelegata(a: Pick<Attivita, 'personaId'>): boolean {
  return a.personaId !== null;
}

/** La data di sollecito proposta: 3 giorni lavorativi dopo la delega (nel Personale, di calendario). */
export function sollecitoPredefinito(delegataIl: Data, contesto: Contesto, giorni: number, ferie: readonly Data[] = []): Data {
  return contesto === 'lavoro' ? aggiungiGiorniLavorativi(delegataIl, giorni, ferie) : aggiungiGiorni(delegataIl, giorni);
}

/** Vero quando una delega va sollecitata oggi: aperta, delegata, con il sollecito a oggi o prima. */
export function sollecitoDovuto(a: Pick<Attivita, 'stato' | 'personaId' | 'sollecitoIl'>, oggi: Data): boolean {
  return a.stato === 'aperta' && a.personaId !== null && a.sollecitoIl !== null && a.sollecitoIl <= oggi;
}

/**
 * Lo stato di una delega, come lo mostra In attesa:
 * - `risposta`: la risposta è arrivata (il giorno);
 * - `nessuna-risposta`: il sollecito è oggi o passato, e da N giorni la persona non risponde;
 * - `in-attesa`: il sollecito è più avanti, si aspetta da N giorni.
 * N si conta dal giorno della delega.
 */
export type StatoDelega =
  | { tipo: 'risposta'; il: Data }
  | { tipo: 'nessuna-risposta'; giorni: number }
  | { tipo: 'in-attesa'; giorni: number };

export function statoDelega(
  a: Pick<Attivita, 'delegataIl' | 'sollecitoIl' | 'rispostaArrivataAt'>,
  oggi: Data,
  fuso: string = FUSO,
): StatoDelega {
  if (a.rispostaArrivataAt) return { tipo: 'risposta', il: giornoDi(a.rispostaArrivataAt, fuso) };
  const giorni = a.delegataIl ? Math.max(0, giorniFra(a.delegataIl, oggi)) : 0;
  if (a.sollecitoIl !== null && a.sollecitoIl <= oggi) return { tipo: 'nessuna-risposta', giorni };
  return { tipo: 'in-attesa', giorni };
}

/** Vero quando l'attività aspetta la risposta di qualcuno, messa in attesa con «Metti in attesa…». */
export function aspettaRisposta(a: Pick<Attivita, 'personaId' | 'tipoAttesa'>): boolean {
  return a.personaId !== null && a.tipoAttesa === 'risposta';
}

/**
 * I campi di un'attività appena delegata, o messa in attesa di una risposta (`tipo`). Lascia Prima
 * di tutto e la data pianificata.
 */
export function delega(
  a: Pick<Attivita, 'personaId' | 'delegataIl' | 'tipoAttesa'> & Partial<Pick<Attivita, 'pianificataIl' | 'sollecitoIl' | 'ora' | 'durataMin'>>,
  dati: { personaId: string; canale: CanaleDelega | null; sollecitoIl: Data; tipo?: TipoAttesa },
  oggi: Data,
): Pick<Attivita, 'personaId' | 'tipoAttesa' | 'delegataIl' | 'canale' | 'sollecitoIl' | 'pianificataIl' | 'primaDiTutto' | 'primaDiTuttoIl' | 'ora' | 'durataMin'> {
  // Cambiare solo canale o sollecito non sposta la data della delega; cambiare persona o tipo sì.
  const tipo = dati.tipo ?? (a.personaId !== null ? a.tipoAttesa : 'delega');
  const stessaPersona = a.personaId === dati.personaId && a.delegataIl !== null && a.tipoAttesa === tipo;
  // L'ora resta se il giorno dell'attività non cambia (vista Agenda, 1° dicembre 2026).
  const giornoPrima = a.personaId !== null ? a.sollecitoIl : a.pianificataIl;
  const tieneOra = a.ora != null && giornoPrima === dati.sollecitoIl;
  return {
    ...(tieneOra ? { ora: a.ora!, durataMin: a.durataMin ?? null } : SENZA_ORA),
    personaId: dati.personaId,
    tipoAttesa: tipo,
    delegataIl: stessaPersona ? a.delegataIl : oggi,
    canale: dati.canale,
    sollecitoIl: dati.sollecitoIl,
    pianificataIl: null,
    primaDiTutto: null,
    primaDiTuttoIl: null,
  };
}

/** «Sollecitato»: il sollecito va avanti dei giorni predefiniti da oggi, e la risposta vecchia non vale più. */
export function sollecitato(
  contesto: Contesto,
  oggi: Data,
  giorni: number,
  ferie: readonly Data[] = [],
): Pick<Attivita, 'sollecitoIl' | 'rispostaArrivataAt' | 'ora' | 'durataMin'> {
  return { sollecitoIl: sollecitoPredefinito(oggi, contesto, giorni, ferie), rispostaArrivataAt: null, ...SENZA_ORA };
}

/**
 * «Ripresa in carico» (o «Togli dall'attesa»): la delega o l'attesa si toglie e l'attività torna a
 * Fabrizio, per oggi.
 */
export function ripresaInCarico(oggi: Data): Pick<Attivita, 'personaId' | 'tipoAttesa' | 'delegataIl' | 'canale' | 'sollecitoIl' | 'rispostaArrivataAt' | 'pianificataIl' | 'ora' | 'durataMin'> {
  return { personaId: null, tipoAttesa: 'delega', delegataIl: null, canale: null, sollecitoIl: null, rispostaArrivataAt: null, pianificataIl: oggi, ...SENZA_ORA };
}

/** La risposta della persona è arrivata: l'attività compare subito fra i Solleciti. */
export function rispostaArrivata(
  a: Pick<Attivita, 'sollecitoIl'>,
  istante: string,
  oggi: Data,
): Pick<Attivita, 'rispostaArrivataAt' | 'sollecitoIl'> & Partial<Pick<Attivita, 'ora' | 'durataMin'>> {
  const sollecitoIl = a.sollecitoIl !== null && a.sollecitoIl < oggi ? a.sollecitoIl : oggi;
  // Il sollecito che arriva a oggi cambia giorno: l'ora di quel giorno non vale più.
  return { rispostaArrivataAt: istante, sollecitoIl, ...(sollecitoIl !== a.sollecitoIl ? SENZA_ORA : {}) };
}

export const RAGGRUPPAMENTI_IN_ATTESA = ['persona', 'scheda', 'sollecito'] as const;
export type RaggruppamentoInAttesa = (typeof RAGGRUPPAMENTI_IN_ATTESA)[number];

/** Le deleghe aperte, ordinate per data di sollecito. */
export function deleghePerSollecito<T extends Attivita>(attivita: readonly T[]): T[] {
  return attivita
    .filter((a) => a.stato === 'aperta' && a.personaId !== null)
    .sort((a, b) => (a.sollecitoIl ?? '').localeCompare(b.sollecitoIl ?? '') || a.creataAt.localeCompare(b.creataAt));
}
