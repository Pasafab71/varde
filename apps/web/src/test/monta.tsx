// Montare l'app intera con l'API finta, per i test di montaggio.

import { act, render } from '@testing-library/react';
import { vi } from 'vitest';
import App from '../app';
import { creaApiFinta, type ApiFinta } from './apiFinta';

/** Martedì 17 novembre 2026, a metà mattina a Roma: il giorno della bozza. */
export const OGGI = '2026-11-17';
export const orologio = () => new Date('2026-11-17T09:30:00Z');

/** Lascia arrivare le risposte (finte) dell'API e i ricaricamenti che seguono. */
export async function attendi() {
  for (let i = 0; i < 4; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
}

export function nuovaApi(): ApiFinta {
  const api = creaApiFinta(OGGI, orologio);
  vi.stubGlobal('fetch', api.fetch);
  return api;
}

export async function montaApp(percorso = '/') {
  window.history.replaceState(null, '', percorso);
  const esito = render(<App orologio={orologio} />);
  await attendi();
  return esito;
}
