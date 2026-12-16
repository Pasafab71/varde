// I colori che appartengono ai DATI, non al tema (design.md §4).
//
// Ogni scheda ha un colore scelto da Fabrizio dalla tavolozza: compare nel pallino della barra
// laterale, nella barra a sinistra della card In corso e nel chip della scheda sulle righe. Dal 27
// novembre 2026 anche ogni Area ha il suo colore, dalla stessa tavolozza: la barra a sinistra delle
// righe della vista Riunioni e i pallini dei suoi filtri. La tavolozza sta nel dominio
// (`packages/dominio/src/colori.ts`), perché la usa anche l'API: la web app la prende da qui.

import { COLORE_RIPIEGO, COLORI, coloreARotazione, TAVOLOZZA } from '@todo/dominio';

export { COLORI, TAVOLOZZA };

/** Il colore di una scheda che non ne ha uno. */
export const COLORE_SCHEDA_RIPIEGO = COLORE_RIPIEGO;

/** Il colore proposto per una scheda nuova: a rotazione, così due schede vicine sono diverse. */
export function coloreNuovaScheda(quanteEsistono: number): string {
  return coloreARotazione(quanteEsistono);
}
