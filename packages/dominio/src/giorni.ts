// I giorni «utili» di un contesto (analisi funzionale, «Weekend e festivi nel Lavoro»).
//
// Nel Lavoro weekend, festivi e ferie si saltano: «Domani» porta al prossimo giorno lavorativo, le
// scorciatoie di «Scegli giorno…» sono giorni lavorativi, e il rinvio notturno porta le attività al
// primo giorno lavorativo. Nel Personale tutto resta a giorni di calendario.

import { aggiungiGiorni, primoLavorativoDa, type Data } from './calendario';
import type { Contesto } from './contesto';

/** La data stessa se è utile per il contesto, altrimenti il primo giorno utile dopo. */
export function primoGiornoUtile(data: Data, contesto: Contesto, ferie: readonly Data[] = []): Data {
  return contesto === 'lavoro' ? primoLavorativoDa(data, ferie) : data;
}

/** Dove porta «Domani». */
export function domani(oggi: Data, contesto: Contesto, ferie: readonly Data[] = []): Data {
  return primoGiornoUtile(aggiungiGiorni(oggi, 1), contesto, ferie);
}

/**
 * Le scorciatoie di «Scegli giorno…»: i giorni utili dopo quello di «Domani», che ha già il suo
 * pulsante. Nella bozza, martedì 17: giovedì 19, venerdì 20, lunedì 23.
 */
export function scorciatoieGiorni(oggi: Data, contesto: Contesto, ferie: readonly Data[] = [], quante = 3): Data[] {
  const out: Data[] = [];
  let d = domani(oggi, contesto, ferie);
  while (out.length < quante) {
    d = primoGiornoUtile(aggiungiGiorni(d, 1), contesto, ferie);
    out.push(d);
  }
  return out;
}
