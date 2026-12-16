// Date come si leggono nell'interfaccia. Il fuso è sempre quello di Roma, non quello del dispositivo.
//
// Le date di calendario ("YYYY-MM-DD") non hanno fuso: si formattano in UTC, a mezzogiorno, così
// nessun fuso le sposta al giorno prima o dopo.

import { aggiungiGiorni, giorniFra, giornoDi, type Data } from '@todo/dominio';

const FUSO = 'Europe/Rome';

const GIORNO_LUNGO = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: FUSO });
const BREVE = new Intl.DateTimeFormat('it-IT', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const GIORNO_MESE = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const SETTIMANA = new Intl.DateTimeFormat('it-IT', { weekday: 'short', timeZone: 'UTC' });
const MESE_ANNO = new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const GIORNO_MESE_LUNGO = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const MESE_BREVE = new Intl.DateTimeFormat('it-IT', { month: 'short', timeZone: 'UTC' });
const LUNGA = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const maiuscola = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** «ven.» → «ven»: nell'interfaccia le abbreviazioni non hanno il punto, come nella bozza. */
const senzaPunti = (t: string) => t.replace(/\./g, '');

export function aMezzogiorno(data: Data): Date {
  const [a, m, g] = data.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, g, 12));
}

/** «Martedì 17 novembre»: la data in testa a Oggi. */
export function giornoLungo(istante: Date): string {
  return maiuscola(GIORNO_LUNGO.format(istante));
}

/** «ven 20 nov». */
export function dataBreve(data: Data): string {
  return senzaPunti(BREVE.format(aMezzogiorno(data)));
}

/** «13 nov». */
export function giornoMese(data: Data): string {
  return senzaPunti(GIORNO_MESE.format(aMezzogiorno(data)));
}

/** «Venerdì 27 novembre»: il giorno in testa a Domani. */
export function giornoLungoDi(data: Data): string {
  return giornoLungo(aMezzogiorno(data));
}

/** «26 novembre – 2 dicembre»: i giorni della Settimana. */
export function intervalloGiorni(dal: Data, al: Data): string {
  return `${GIORNO_MESE_LUNGO.format(aMezzogiorno(dal))} – ${GIORNO_MESE_LUNGO.format(aMezzogiorno(al))}`;
}

/** «Gio 26», e «Mar 1 dic» al cambio di mese: l'intestazione di una colonna della Settimana. */
export function giornoColonna(data: Data, precedente: Data | null): string {
  const cambiaMese = precedente !== null && precedente.slice(5, 7) !== data.slice(5, 7);
  return cambiaMese ? `${giornoTasto(data)} ${senzaPunti(MESE_BREVE.format(aMezzogiorno(data)))}` : giornoTasto(data);
}

/** «Gio 19»: le scorciatoie di «Scegli giorno…». */
export function giornoTasto(data: Data): string {
  return `${maiuscola(senzaPunti(SETTIMANA.format(aMezzogiorno(data))))} ${Number(data.slice(8, 10))}`;
}

/** «oggi», «domani», oppure «gio 19 nov». */
export function quando(data: Data, oggi: Data, domani?: Data): string {
  if (data === oggi) return 'oggi';
  if (domani && data === domani) return 'domani';
  return dataBreve(data);
}

/** «Novembre 2026»: il titolo del calendario. */
export function meseAnno(anno: number, mese: number): string {
  return maiuscola(MESE_ANNO.format(new Date(Date.UTC(anno, mese - 1, 15))));
}

/** «17 novembre 2026»: la data di una versione. */
export function dataDiCalendario(data: Data): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(data) ? LUNGA.format(aMezzogiorno(data)) : data;
}

const ORA = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: FUSO });
const MESE = new Intl.DateTimeFormat('it-IT', { month: 'long', timeZone: 'UTC' });

/** «10:05», a Roma. */
export function oraDi(istante: string | Date): string {
  return ORA.format(typeof istante === 'string' ? new Date(istante) : istante);
}

/**
 * Quando è stato scritto qualcosa, come nella bozza: «40 minuti fa», «2 ore fa», «stamattina 10:05»,
 * «oggi 15:20», «ieri 18:20», «3 giorni fa».
 */
export function quandoIstante(istante: string, adesso: Date): string {
  const t = new Date(istante);
  const minuti = Math.floor((adesso.getTime() - t.getTime()) / 60_000);
  if (minuti < 1) return 'adesso';
  if (minuti < 60) return minuti === 1 ? '1 minuto fa' : `${minuti} minuti fa`;
  const oggi = giornoDi(adesso);
  const giorno = giornoDi(t);
  if (giorno === oggi) {
    if (minuti < 180) return minuti < 120 ? '1 ora fa' : '2 ore fa';
    return Number(oraDi(t).slice(0, 2)) < 13 ? `stamattina ${oraDi(t)}` : `oggi ${oraDi(t)}`;
  }
  if (giorno === aggiungiGiorni(oggi, -1)) return `ieri ${oraDi(t)}`;
  return `${giorniFra(giorno, oggi)} giorni fa`;
}

/** «riguarda a gennaio» per il primo del mese, altrimenti «riguarda il 12 gen». */
export function riguardaTesto(data: Data): string {
  if (data.endsWith('-01')) return `riguarda a ${MESE.format(aMezzogiorno(data))}`;
  return `riguarda il ${giornoMese(data)}`;
}

/** «oggi 09:15», «ieri 18:42», oppure «ven 13 nov 10:05»: quando è arrivata una mail. */
export function giornoEOra(istante: string, adesso: Date): string {
  const giorno = giornoDi(istante);
  const oggi = giornoDi(adesso);
  if (giorno === oggi) return `oggi ${oraDi(istante)}`;
  if (giorno === aggiungiGiorni(oggi, -1)) return `ieri ${oraDi(istante)}`;
  return `${dataBreve(giorno)} ${oraDi(istante)}`;
}

/** «lun 16 nov, 17:05»: la data della risposta nel thread. */
export function dataEOra(istante: string): string {
  return `${dataBreve(giornoDi(istante))}, ${oraDi(istante)}`;
}

const GIORNO_LUNGO_ANNO = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** «Mercoledì 25 novembre 2026»: la data in testa alla pagina di una riunione. */
export function giornoLungoAnno(data: Data): string {
  return maiuscola(GIORNO_LUNGO_ANNO.format(aMezzogiorno(data)));
}

const DATA_LUNGA = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** «3 novembre 2026»: l'apertura e la scadenza di un progetto. */
export function dataLunga(data: Data): string {
  return DATA_LUNGA.format(aMezzogiorno(data));
}

/** «Mer 25 nov»: la data di una riga della vista Riunioni. */
export function dataBreveMaiuscola(data: Data): string {
  return maiuscola(dataBreve(data));
}
