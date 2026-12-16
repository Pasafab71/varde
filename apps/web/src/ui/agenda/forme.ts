// Quanto è alto un blocco della griglia, e quindi come si legge. Vale per le attività e per gli
// impegni di Outlook: fino a 20 minuti una riga sola («9:15 Stand up»), fino a 40 ora e titolo di
// seguito sulle righe che ci stanno, oltre l'orario sopra e il titolo sotto.

export type Forma = 'corto' | 'breve' | 'pieno';

/** L'altezza di una riga di testo nei blocchi, in pixel. */
export const RIGA = 15;

export function formaBlocco(alto: number): Forma {
  return alto < 30 ? 'corto' : alto < 52 ? 'breve' : 'pieno';
}

/** Quante righe di seguito ci stanno in un blocco breve. */
export function righeBrevi(alto: number): number {
  return Math.max(1, Math.floor((alto - 10) / RIGA));
}
