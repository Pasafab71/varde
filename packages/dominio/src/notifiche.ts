// Le notifiche (analisi funzionale, «Notifiche»): per ora il riepilogo dei solleciti delle 9:00.
//
// I corsi, con le loro notifiche, sono stati tolti nella 0.9.0 (specifica del 26 novembre 2026).

import { eLavorativo, type Data } from './calendario';
import { FUSO, giornoDi, oraDi } from './tempo';

export interface NotificaDaInviare {
  /** Una chiave per notifica: la stessa chiave non si invia due volte (anche dopo un riavvio). */
  chiave: string;
  titolo: string;
  testo: string;
  /** Dove porta toccandola. */
  url: string;
}

/** Il riepilogo dei solleciti delle 9:00: una notifica per contesto, se ce ne sono. */
export function riepilogoSolleciti(
  contesto: 'lavoro' | 'personale',
  persone: readonly string[],
  adesso: Date,
  ora: string,
  ferie: readonly Data[],
  fuso: string = FUSO,
): NotificaDaInviare | null {
  const oggi = giornoDi(adesso, fuso);
  if (!persone.length || oraDi(adesso, fuso) < ora) return null;
  if (contesto === 'lavoro' && !eLavorativo(oggi, ferie)) return null;
  const n = persone.length;
  const nomi = [...new Set(persone)];
  const elenco = nomi.length <= 3 ? nomi.join(', ') : `${nomi.slice(0, 3).join(', ')} e altri`;
  return {
    chiave: `solleciti:${contesto}:${oggi}`,
    titolo: contesto === 'lavoro' ? 'Solleciti di oggi' : 'Solleciti di oggi, Personale',
    // Deleghe e attese di una risposta insieme: per tutte c'è una persona da sollecitare.
    testo: `${n === 1 ? 'Una persona da sollecitare' : `${n} solleciti`}: ${elenco}`,
    url: '/',
  };
}
