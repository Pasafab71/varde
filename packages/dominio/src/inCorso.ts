// Le schede in corso, la scheda ferma e Un giorno (analisi funzionale, «Scheda», «Un giorno»).
//
// «In corso» lo sceglie sempre Fabrizio, a mano. Oltre 6 l'app mostra un avviso discreto.
// Una scheda in corso non toccata da 3 giorni lavorativi (nel Personale, di calendario) è «ferma da
// N giorni». Toccata: un'attività creata, modificata o chiusa, o il punto di ripresa aggiornato.

import { giorniFra, giorniLavorativiFra, type Data } from './calendario';
import type { Contesto } from './contesto';
import { SENZA_ORA, type Attivita, type TipoAttesa } from './attivita';
import type { PezzoPercorso } from './percorso';
import { prossimaAzione, type Scheda } from './schede';
import { FUSO, giornoDi } from './tempo';

/** Oltre questo numero di schede in corso l'app avvisa. Non è un limite. */
export const AVVISO_IN_CORSO = 6;

/** Da quanti giorni una scheda non si tocca: lavorativi nel Lavoro, di calendario nel Personale. */
export function giorniSenzaModifiche(
  s: Pick<Scheda, 'toccataAt' | 'contesto'>,
  oggi: Data,
  ferie: readonly Data[] = [],
  fuso: string = FUSO,
): number {
  const toccata = giornoDi(s.toccataAt, fuso);
  return s.contesto === 'lavoro' ? giorniLavorativiFra(toccata, oggi, ferie) : Math.max(0, giorniFra(toccata, oggi));
}

/** «ferma da N giorni»: N se la scheda in corso è ferma, altrimenti null. */
export function schedaFerma(
  s: Pick<Scheda, 'stato' | 'toccataAt' | 'contesto'>,
  oggi: Data,
  soglia: number,
  ferie: readonly Data[] = [],
  fuso: string = FUSO,
): number | null {
  if (s.stato !== 'in_corso') return null;
  const n = giorniSenzaModifiche(s, oggi, ferie, fuso);
  return n >= soglia ? n : null;
}

/** I campi di un'attività messa in Un giorno: esce da ogni vista e da Prima di tutto. */
export function inUnGiorno(riguardaIl: Data | null): Pick<Attivita, 'stato' | 'riguardaIl' | 'pianificataIl' | 'primaDiTutto' | 'primaDiTuttoIl' | 'ora' | 'durataMin'> {
  return { stato: 'un_giorno', riguardaIl, pianificataIl: null, primaDiTutto: null, primaDiTuttoIl: null, ...SENZA_ORA };
}

/** Il contesto di un elemento, per le regole che cambiano fra Lavoro e Personale. */
export type ConContesto = { contesto: Contesto };

/** La card di una scheda in corso, nella striscia (bozza: oggi.html, .fc). */
export interface CardInCorso {
  id: string;
  titolo: string;
  colore: string;
  /**
   * La prossima azione. `attesa` dice se aspetta qualcuno (delegata, o in attesa di una risposta) e
   * `risposta` se la risposta è arrivata: la card lo scrive accanto al titolo.
   */
  prossimaAzione: { id: string; titolo: string; attesa: TipoAttesa | null; risposta: boolean } | null;
  ripresa: { testo: string; autore: NonNullable<Scheda['ripresaAutore']>; at: string } | null;
  fermaDa: number | null;
  fatte: number;
  totale: number;
  /** Area, cartella e progetto dell'attività (gerarchia, 1° dicembre 2026): l'etichetta della card. */
  percorso?: PezzoPercorso[];
}

/** Le schede in corso del contesto, nell'ordine in cui sono state messe in corso (per creazione). */
export function schedeInCorso(schede: readonly Scheda[]): Scheda[] {
  return schede.filter((s) => s.stato === 'in_corso');
}

export function cardInCorso(
  s: Scheda,
  attivita: readonly Attivita[],
  oggi: Data,
  soglia: number,
  ferie: readonly Data[] = [],
  fuso: string = FUSO,
): CardInCorso {
  const passi = attivita.filter((a) => a.schedaId === s.id);
  const contate = passi.filter((a) => a.stato === 'aperta' || a.stato === 'fatta');
  const prossima = prossimaAzione(passi);
  return {
    id: s.id,
    titolo: s.titolo,
    colore: s.colore,
    prossimaAzione: prossima
      ? { id: prossima.id, titolo: prossima.titolo, attesa: prossima.personaId ? prossima.tipoAttesa : null, risposta: prossima.personaId !== null && prossima.rispostaArrivataAt !== null }
      : null,
    ripresa: s.ripresaTesto && s.ripresaAutore && s.ripresaAt ? { testo: s.ripresaTesto, autore: s.ripresaAutore, at: s.ripresaAt } : null,
    fermaDa: schedaFerma(s, oggi, soglia, ferie, fuso),
    fatte: contate.filter((a) => a.stato === 'fatta').length,
    totale: contate.length,
  };
}
