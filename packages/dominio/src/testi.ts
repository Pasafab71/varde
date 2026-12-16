// Le date come si leggono nell'interfaccia, quando il testo lo prepara il dominio (per esempio i
// titoli dei gruppi di In attesa). Le date di calendario si formattano a mezzogiorno UTC, così
// nessun fuso le sposta.

import type { Data } from './calendario';

const BREVE = new Intl.DateTimeFormat('it-IT', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

/** «ven 20 nov», senza i punti delle abbreviazioni. */
export function dataBreveTesto(data: Data): string {
  const [a, m, g] = data.split('-').map(Number);
  return BREVE.format(new Date(Date.UTC(a, m - 1, g, 12))).replace(/\./g, '').replace(/,/g, '');
}
