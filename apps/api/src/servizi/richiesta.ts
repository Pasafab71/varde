// Validazione degli input e errori con un messaggio leggibile.
//
// Ogni errore di una richiesta è un `ErroreRichiesta`: il gestore degli errori di server.ts lo
// trasforma in una risposta { errore } con il suo codice. Gli altri errori diventano un 500.

import { eContesto, eData, type Contesto, type Data } from '@todo/dominio';

export class ErroreRichiesta extends Error {
  constructor(
    public codice: number,
    messaggio: string,
  ) {
    super(messaggio);
  }
}

/** I nomi maschili fra quelli passati a `nonTrovato`: gli altri sono femminili (Area, Attività, Voce…). */
const MASCHILI = new Set(['Task', 'Progetto', 'Modello', 'Impegno']);

export const nonTrovato = (cosa: string) => new ErroreRichiesta(404, `${cosa} non ${MASCHILI.has(cosa) ? 'trovato' : 'trovata'}.`);
export const nonValido = (messaggio: string) => new ErroreRichiesta(400, messaggio);
export const conflitto = (messaggio: string) => new ErroreRichiesta(409, messaggio);

/** Il corpo della richiesta come oggetto (vuoto se manca). */
export function corpo(valore: unknown): Record<string, unknown> {
  return valore && typeof valore === 'object' && !Array.isArray(valore) ? (valore as Record<string, unknown>) : {};
}

export function contestoDa(valore: unknown): Contesto {
  if (!eContesto(valore)) throw nonValido('Il contesto deve essere «lavoro» o «personale».');
  return valore;
}

export function testoObbligatorio(valore: unknown, campo: string, massimo = 500): string {
  if (typeof valore !== 'string' || !valore.trim()) throw nonValido(`${campo}: il testo è obbligatorio.`);
  const t = valore.trim();
  if (t.length > massimo) throw nonValido(`${campo}: al massimo ${massimo} caratteri.`);
  return t;
}

/** Testo facoltativo: `undefined` se il campo non c'è, `null` se è vuoto. */
export function testoFacoltativo(valore: unknown, campo: string, massimo = 5000): string | null | undefined {
  if (valore === undefined) return undefined;
  if (valore === null) return null;
  if (typeof valore !== 'string') throw nonValido(`${campo}: deve essere un testo.`);
  const t = valore.trim();
  if (t.length > massimo) throw nonValido(`${campo}: al massimo ${massimo} caratteri.`);
  return t || null;
}

/** Data facoltativa: `undefined` se il campo non c'è, `null` per toglierla. */
export function dataFacoltativa(valore: unknown, campo: string): Data | null | undefined {
  if (valore === undefined) return undefined;
  if (valore === null || valore === '') return null;
  if (!eData(valore)) throw nonValido(`${campo}: la data non è valida.`);
  return valore;
}

export function dataObbligatoria(valore: unknown, campo: string): Data {
  if (!eData(valore)) throw nonValido(`${campo}: la data non è valida.`);
  return valore;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function idDa(valore: unknown, cosa: string): string {
  if (typeof valore !== 'string' || !UUID.test(valore)) throw nonTrovato(cosa);
  return valore;
}

export function idFacoltativo(valore: unknown, cosa: string): string | null | undefined {
  if (valore === undefined) return undefined;
  if (valore === null || valore === '') return null;
  return idDa(valore, cosa);
}

export function elencoId(valore: unknown, campo: string): string[] {
  if (!Array.isArray(valore) || valore.some((v) => typeof v !== 'string' || !UUID.test(v))) {
    throw nonValido(`${campo}: serve un elenco di identificativi.`);
  }
  if (new Set(valore).size !== valore.length) throw nonValido(`${campo}: ci sono doppioni.`);
  return valore as string[];
}

const COLORE = /^#[0-9a-f]{6}$/i;

export function coloreDa(valore: unknown): string {
  if (typeof valore !== 'string' || !COLORE.test(valore)) throw nonValido('Il colore deve essere nella forma #rrggbb.');
  return valore.toLowerCase();
}
