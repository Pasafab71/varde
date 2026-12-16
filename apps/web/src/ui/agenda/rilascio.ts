// Che cosa fa un rilascio nell'Agenda (specifica del 30 novembre 2026, «Spostare, collocare,
// allungare»). Funzioni pure: le prova agenda.render.test.tsx, e anche da sole.
//
// - Da «Da collocare» (o dalla fascia «Senza orario») nella griglia: l'ora del punto in cui cade, a
//   passi di 15 minuti, e 30 minuti di durata;
// - un blocco trascinato: un altro orario a passi di 15 minuti, con la stessa durata; nella Settimana,
//   di lato, un altro giorno con la stessa ora;
// - un blocco su «Da collocare» (o sulla fascia «Senza orario» del suo giorno): perde l'ora, tiene il
//   giorno;
// - fra i giorni della fascia «Senza orario» e sul riquadro delle prossime azioni, come la Settimana a
//   elenco (`decidiRilascio`).

import { alPasso, DURATA_PREDEFINITA, oraDaMinuti, type Data } from '@todo/dominio';
import type { CardAgenda, RigaAttivita } from '../../api';
import { dataBreve } from '../formatoData';
import { decidiRilascio, type Destinazione, type Rilascio } from '../viste/Settimana';

/** Quanti pixel è alto un minuto nella griglia: un'ora è alta 72 pixel, un quarto d'ora 18. */
export const PX_MINUTO = 1.2;

/** Quello che si trascina: un'attività del giorno (un blocco, se ha già l'ora) o una prossima azione senza data. */
export type TrascinatoAgenda =
  | { tipo: 'card'; riga: CardAgenda; giorno: Data; blocco?: { dalle: number; alle: number } }
  | { tipo: 'chip'; riga: RigaAttivita };

/** Dove cade: una colonna della griglia, le attività senza ora di un giorno, il riquadro delle prossime azioni. */
export type DestinazioneAgenda = { colonna: Data } | Destinazione;

export type ChiamataAgenda =
  | Rilascio['chiamata']
  | { tipo: 'orario'; id: string; data: Data; ora: string; durataMin: number }
  | { tipo: 'togli-ora'; id: string }
  | { tipo: 'nasce-con-orario'; ricorrenzaId: string; il: Data; data: Data; ora: string; durataMin: number };

export interface RilascioAgenda {
  chiamata: ChiamataAgenda;
  /** Dove va, per mostrarlo subito: un orario in un giorno, o fra le attività senza ora di un giorno. */
  verso: { data: Data; dalle: number; alle: number } | { data: Data; senzaOra: true } | 'senza-data';
  avviso: string | null;
}

/** Il minuto in cui comincia un'attività rilasciata in una colonna, al passo di 15 minuti e dentro la griglia. */
export function minutoDiRilascio(minuto: number, durata: number, griglia: { dalle: number; alle: number }): number {
  return Math.min(Math.max(alPasso(minuto), griglia.dalle * 60), griglia.alle * 60 - durata);
}

/** Il minuto sotto il puntatore in una colonna: `y` del puntatore, `alto` del bordo superiore della colonna. */
export function minutoSotto(y: number, alto: number, griglia: { dalle: number }): number {
  return griglia.dalle * 60 + (y - alto) / PX_MINUTO;
}

const oltreLaScadenza = (r: RigaAttivita, data: Data) =>
  !r.personaId && r.scadenza !== null && data > r.scadenza ? `«${r.titolo}» ora è oltre la scadenza del ${dataBreve(r.scadenza)}.` : null;

/**
 * Il rilascio di un'attività. `inizio` è il minuto in cui comincerebbe nella colonna (già al passo):
 * conta solo se la destinazione è una colonna. `null` se non cambia niente.
 */
export function decidiRilascioAgenda(t: TrascinatoAgenda, dest: DestinazioneAgenda, inizio: number | null): RilascioAgenda | null {
  const r = t.riga;
  if ('colonna' in dest) {
    if (inizio === null) return null;
    const data = dest.colonna;
    const durata = t.tipo === 'card' && t.blocco ? t.blocco.alle - t.blocco.dalle : DURATA_PREDEFINITA;
    const ora = oraDaMinuti(inizio);
    const verso = { data, dalle: inizio, alle: inizio + durata };
    if (t.tipo === 'card' && t.blocco && t.giorno === data && t.blocco.dalle === inizio) return null;
    if (r.prevista) {
      if (!r.prevista.spostabile) return null;
      return { chiamata: { tipo: 'nasce-con-orario', ricorrenzaId: r.ricorrenzaId!, il: r.prevista.il, data, ora, durataMin: durata }, verso, avviso: null };
    }
    return { chiamata: { tipo: 'orario', id: r.id, data, ora, durataMin: durata }, verso, avviso: oltreLaScadenza(r, data) };
  }
  if (t.tipo === 'card' && t.blocco && 'giorno' in dest && dest.giorno === t.giorno) {
    return { chiamata: { tipo: 'togli-ora', id: r.id }, verso: { data: t.giorno, senzaOra: true }, avviso: null };
  }
  const esito = decidiRilascio(t, dest);
  if (!esito) return null;
  return { chiamata: esito.chiamata, verso: esito.verso === 'senza-data' ? 'senza-data' : { data: esito.verso, senzaOra: true }, avviso: esito.avviso };
}
