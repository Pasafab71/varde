// Le scelte dell'Agenda che Varde ricorda su questo dispositivo, come il contesto (specifica del 30
// novembre 2026):
// - Elenco o Agenda, per ciascuna delle tre viste Oggi, Domani e Settimana;
// - Lavoro, Personale o Entrambi. La scelta si ricorda per il contesto della barra: all'inizio
//   l'Agenda mostra il contesto in cui si è, e da Lavoro si può passare a Entrambi senza che il
//   Personale ne risenta.

import { useCallback, useState } from 'react';
import type { Contesto, VistaConAgenda } from '@todo/dominio';

export type Modo = 'elenco' | 'agenda';
export type FiltroAgenda = Contesto | 'entrambi';

export const FILTRI_AGENDA: readonly FiltroAgenda[] = ['lavoro', 'personale', 'entrambi'];

function leggi(chiave: string): string | null {
  try {
    return window.localStorage.getItem(chiave);
  } catch {
    return null;
  }
}

function scrivi(chiave: string, valore: string): void {
  try {
    window.localStorage.setItem(chiave, valore);
  } catch {
    // Memoria non disponibile (navigazione privata): la scelta vale finché la pagina resta aperta.
  }
}

export const chiaveModo = (vista: VistaConAgenda) => `varde-modo-${vista}`;
export const chiaveFiltro = (contesto: Contesto) => `varde-agenda-${contesto}`;

/** Elenco o Agenda per una vista: parte da Elenco, la vista di sempre. */
export function useModo(vista: VistaConAgenda): [Modo, (m: Modo) => void] {
  const chiave = chiaveModo(vista);
  const [modo, setModo] = useState<Modo>(() => (leggi(chiave) === 'agenda' ? 'agenda' : 'elenco'));
  const scegli = useCallback((m: Modo) => {
    scrivi(chiave, m);
    setModo(m);
  }, [chiave]);
  return [modo, scegli];
}

/** Lavoro, Personale o Entrambi, per il contesto della barra: parte dal contesto stesso. */
export function useFiltroAgenda(contesto: Contesto): [FiltroAgenda, (f: FiltroAgenda) => void] {
  const [scelte, setScelte] = useState<Partial<Record<Contesto, FiltroAgenda>>>({});
  const salvato = leggi(chiaveFiltro(contesto));
  const filtro = scelte[contesto] ?? (FILTRI_AGENDA.includes(salvato as FiltroAgenda) ? (salvato as FiltroAgenda) : contesto);
  const scegli = useCallback((f: FiltroAgenda) => {
    scrivi(chiaveFiltro(contesto), f);
    setScelte((s) => ({ ...s, [contesto]: f }));
  }, [contesto]);
  return [filtro, scegli];
}

/** Un'attività che il filtro lascia vedere. */
export const visibile = (filtro: FiltroAgenda) => (x: { contesto: Contesto }) => filtro === 'entrambi' || x.contesto === filtro;

/** «Lavoro», «Personale», «Lavoro e Personale»: nel sottotitolo della pagina. */
export function etichettaFiltro(filtro: FiltroAgenda): string {
  return filtro === 'entrambi' ? 'Lavoro e Personale' : filtro === 'lavoro' ? 'Lavoro' : 'Personale';
}
