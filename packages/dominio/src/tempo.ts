// Il tempo: da un istante alla data di calendario di Roma.
//
// Tutte le regole usano il fuso Europe/Rome, indipendente da quello del server e del dispositivo.
// Nessuna funzione legge l'ora reale: l'istante si passa sempre da fuori.

import type { Data } from './calendario';

export const FUSO = 'Europe/Rome';

const formati = new Map<string, Intl.DateTimeFormat>();

function formato(fuso: string): Intl.DateTimeFormat {
  let f = formati.get(fuso);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit' });
    formati.set(fuso, f);
  }
  return f;
}

/** La data di calendario di un istante nel fuso dato (predefinito: Roma). */
export function giornoDi(istante: Date | string, fuso: string = FUSO): Data {
  const parti = formato(fuso).formatToParts(typeof istante === 'string' ? new Date(istante) : istante);
  const v = (tipo: string) => parti.find((p) => p.type === tipo)?.value ?? '';
  return `${v('year')}-${v('month')}-${v('day')}`;
}

/** La data di oggi a Roma. */
export function oggi(adesso: Date, fuso: string = FUSO): Data {
  return giornoDi(adesso, fuso);
}

const formatiOra = new Map<string, Intl.DateTimeFormat>();

/** «08:30»: l'ora di un istante nel fuso dato (predefinito: Roma). */
export function oraDi(istante: Date | string, fuso: string = FUSO): string {
  let f = formatiOra.get(fuso);
  if (!f) {
    f = new Intl.DateTimeFormat('en-GB', { timeZone: fuso, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    formatiOra.set(fuso, f);
  }
  return f.format(typeof istante === 'string' ? new Date(istante) : istante);
}

/** Lo scarto del fuso dall'UTC, in minuti, in un certo istante (Roma: +60 d'inverno, +120 d'estate). */
function scartoMinuti(istante: Date, fuso: string): number {
  const parti = new Intl.DateTimeFormat('en-US', {
    timeZone: fuso, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(istante);
  const v = (t: string) => Number(parti.find((p) => p.type === t)?.value);
  const comeUtc = Date.UTC(v('year'), v('month') - 1, v('day'), v('hour'), v('minute'), v('second'));
  return Math.round((comeUtc - istante.getTime()) / 60_000);
}

/**
 * Un istante scritto con l'ora del fuso e il suo scarto: «2026-12-01T17:15:00+01:00» (d'estate
 * «+02:00»). Serve a chi legge gli orari, come Claude, senza fare conti con l'UTC.
 */
export function istanteConFuso(istante: Date | string, fuso: string = FUSO): string {
  const d = typeof istante === 'string' ? new Date(istante) : istante;
  const scarto = scartoMinuti(d, fuso);
  const locale = new Date(d.getTime() + scarto * 60_000).toISOString().slice(0, 19);
  const segno = scarto < 0 ? '-' : '+';
  const a = Math.abs(scarto);
  return `${locale}${segno}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`;
}

/** L'istante di un giorno e di un'ora del fuso: «2026-11-17» alle «08:30» di Roma. */
export function istanteDi(data: Data, ora: string, fuso: string = FUSO): Date {
  const [a, m, g] = data.split('-').map(Number);
  const [h, mi] = ora.split(':').map(Number);
  const comeUtc = Date.UTC(a, m - 1, g, h, mi);
  // Due passi: lo scarto dipende dall'istante, che dipende dallo scarto (cambio dell'ora).
  let t = comeUtc - scartoMinuti(new Date(comeUtc), fuso) * 60_000;
  t = comeUtc - scartoMinuti(new Date(t), fuso) * 60_000;
  return new Date(t);
}
