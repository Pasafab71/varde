// Le ricorrenti (analisi funzionale, «Ricorrenti»).
//
// Una ricorrenza genera occorrenze: attività con origine `ricorrenza`. Due regole:
// - a data fissa (ogni lunedì, il primo del mese): la prossima occorrenza arriva alla sua data, che
//   la precedente sia stata fatta o no. Se la precedente è ancora aperta non se ne crea una
//   seconda: resta quella, marcata «da N giorni»;
// - dal completamento (4 giorni dopo l'ultima): la prossima data si calcola da quando l'occorrenza
//   precedente viene segnata fatta.
//
// Una ricorrente si attacca a un'Area o resta sciolta, mai a una scheda. Le occorrenze non passano
// dal rinvio notturno: tengono la loro data, così «da N giorni» dice da quanto aspettano.

import { aggiungiGiorni, giornoDellaSettimana, type Data } from './calendario';
import type { Contesto } from './contesto';

export const REGOLE_RICORRENZA = ['fissa', 'dal_completamento'] as const;
export type RegolaRicorrenza = (typeof REGOLE_RICORRENZA)[number];

export interface Ricorrenza {
  id: string;
  contesto: Contesto;
  areaId: string | null;
  /** Il progetto della ricorrente, della stessa Area. */
  progettoId: string | null;
  titolo: string;
  regola: RegolaRicorrenza;
  /** A data fissa, ogni settimana: i giorni, 1 lunedì … 7 domenica. */
  giorniSettimana: number[] | null;
  /** A data fissa, ogni mese: il giorno (oltre la fine del mese vale l'ultimo giorno). */
  giornoMese: number | null;
  /** Dal completamento: quanti giorni dopo l'ultima. */
  intervalloGiorni: number | null;
  /** Quando arriva la prossima occorrenza. */
  prossimaIl: Data;
  /** Il giorno in cui l'ultima occorrenza è stata fatta. */
  ultimaFattaIl: Data | null;
  attiva: boolean;
}

/** 1 lunedì … 7 domenica, come si leggono i giorni in Italia. */
export function giornoIso(data: Data): number {
  return ((giornoDellaSettimana(data) + 6) % 7) + 1;
}

function ultimoDelMese(anno: number, mese: number): number {
  return new Date(Date.UTC(anno, mese, 0)).getUTCDate();
}

/** Vero se la data è una di quelle della regola a data fissa. */
export function cadeIl(r: Pick<Ricorrenza, 'giorniSettimana' | 'giornoMese'>, data: Data): boolean {
  if (r.giorniSettimana?.length) return r.giorniSettimana.includes(giornoIso(data));
  if (r.giornoMese) {
    const [anno, mese, giorno] = data.split('-').map(Number);
    return giorno === Math.min(r.giornoMese, ultimoDelMese(anno, mese));
  }
  return false;
}

/** La prima data della regola a data fissa da `da` in poi (compreso). */
export function primaDataFissa(r: Pick<Ricorrenza, 'giorniSettimana' | 'giornoMese'>, da: Data): Data {
  let d = da;
  // Al più un mese e qualche giorno: il limite evita un ciclo senza fine con una regola vuota.
  for (let i = 0; i < 400 && !cadeIl(r, d); i++) d = aggiungiGiorni(d, 1);
  return d;
}

/** La prima data della regola dopo `dopo` (escluso). */
export function prossimaDataFissa(r: Pick<Ricorrenza, 'giorniSettimana' | 'giornoMese'>, dopo: Data): Data {
  return primaDataFissa(r, aggiungiGiorni(dopo, 1));
}

/** La prima occorrenza di una ricorrenza nuova: per le fisse la prima data da oggi, per le altre oggi. */
export function primaOccorrenza(r: Pick<Ricorrenza, 'regola' | 'giorniSettimana' | 'giornoMese'>, oggi: Data): Data {
  return r.regola === 'fissa' ? primaDataFissa(r, oggi) : oggi;
}

/** Una regola sensata: a data fissa con giorni o giorno del mese, dal completamento con un intervallo. */
export function regolaValida(r: Pick<Ricorrenza, 'regola' | 'giorniSettimana' | 'giornoMese' | 'intervalloGiorni'>): string | null {
  if (r.regola === 'fissa') {
    const settimana = r.giorniSettimana?.length ? r.giorniSettimana : null;
    if (!settimana && !r.giornoMese) return 'Scegli i giorni della settimana o il giorno del mese.';
    if (settimana && settimana.some((g) => !Number.isInteger(g) || g < 1 || g > 7)) return 'I giorni della settimana vanno da 1 a 7.';
    if (r.giornoMese && (r.giornoMese < 1 || r.giornoMese > 31)) return 'Il giorno del mese va da 1 a 31.';
    return null;
  }
  if (!r.intervalloGiorni || r.intervalloGiorni < 1 || r.intervalloGiorni > 365) return 'L\'intervallo va da 1 a 365 giorni.';
  return null;
}

/**
 * Che cosa fare oggi per una ricorrenza attiva, sapendo se ha un'occorrenza ancora aperta.
 *
 * - `crea`: crea un'occorrenza con quella data pianificata (per le fisse l'ultima data dovuta, se
 *   l'API era ferma da giorni);
 * - `prossimaIl`: la nuova data della prossima occorrenza, se cambia.
 */
export function occorrenzaDovuta(
  r: Pick<Ricorrenza, 'regola' | 'giorniSettimana' | 'giornoMese' | 'prossimaIl' | 'attiva'>,
  apertaEsiste: boolean,
  oggi: Data,
): { crea: Data | null; prossimaIl: Data | null } {
  if (!r.attiva || r.prossimaIl > oggi) return { crea: null, prossimaIl: null };
  if (r.regola === 'dal_completamento') {
    // La data successiva si decide quando questa viene fatta.
    return { crea: apertaEsiste ? null : r.prossimaIl, prossimaIl: null };
  }
  // A data fissa: l'ultima data dovuta fino a oggi, e la prossima dopo oggi.
  let dovuta = r.prossimaIl;
  for (let d = prossimaDataFissa(r, dovuta), i = 0; d <= oggi && i < 400; d = prossimaDataFissa(r, d), i++) dovuta = d;
  return { crea: apertaEsiste ? null : dovuta, prossimaIl: prossimaDataFissa(r, oggi) };
}

/** Un'occorrenza fatta (o scartata) il giorno dato: la data dell'ultima, e per le altre la prossima. */
export function dopoCompletamento(
  r: Pick<Ricorrenza, 'regola' | 'intervalloGiorni' | 'prossimaIl'>,
  fattaIl: Data,
): Pick<Ricorrenza, 'ultimaFattaIl' | 'prossimaIl'> {
  if (r.regola === 'dal_completamento') return { ultimaFattaIl: fattaIl, prossimaIl: aggiungiGiorni(fattaIl, r.intervalloGiorni ?? 1) };
  return { ultimaFattaIl: fattaIl, prossimaIl: r.prossimaIl };
}

const NOMI_GIORNI = ['', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'];

/** «ogni lunedì», «ogni lunedì e giovedì», «il 1 di ogni mese», «4 giorni dopo l'ultima». */
export function testoRegola(r: Pick<Ricorrenza, 'regola' | 'giorniSettimana' | 'giornoMese' | 'intervalloGiorni'>): string {
  if (r.regola === 'dal_completamento') {
    const n = r.intervalloGiorni ?? 1;
    return n === 1 ? 'il giorno dopo l\'ultima' : `${n} giorni dopo l'ultima`;
  }
  const giorni = [...(r.giorniSettimana ?? [])].sort((a, b) => a - b);
  if (giorni.length === 7) return 'ogni giorno';
  if (giorni.join() === '1,2,3,4,5') return 'ogni giorno lavorativo';
  if (giorni.length) {
    const nomi = giorni.map((g) => NOMI_GIORNI[g]);
    return `ogni ${nomi.length === 1 ? nomi[0] : `${nomi.slice(0, -1).join(', ')} e ${nomi.at(-1)}`}`;
  }
  return `il ${r.giornoMese} di ogni mese`;
}
