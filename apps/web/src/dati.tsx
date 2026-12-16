// Il caricamento dei dati e l'aggiornamento dopo ogni modifica.
//
// Ogni vista carica i suoi dati con `useDati`. Dopo una modifica si chiama `aggiorna()`: tutte le
// viste montate (la vista aperta e la barra laterale) ricaricano. I dati vecchi restano a schermo
// finché arrivano i nuovi, così niente lampeggia.
//
// L'errore di una modifica (il server che rifiuta, la rete che manca) finisce nella banda in cima
// alla vista, non in un `alert`.
//
// Senza rete una vista mostra i dati dell'ultima volta, conservati nella memoria del browser
// (Fase 7): sull'iPhone in galleria si legge Oggi anche offline, e le modifiche vanno in coda.

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { chiama, ErroreApi } from './api';

interface ValoreDati {
  giro: number;
  aggiorna: () => void;
  errore: ErroreApi | null;
  segnalaErrore: (e: unknown) => void;
  chiudiErrore: () => void;
}

const Ctx = createContext<ValoreDati | null>(null);

export function comeErroreApi(e: unknown): ErroreApi {
  return e instanceof ErroreApi ? e : new ErroreApi('server', e instanceof Error ? e.message : String(e));
}

export function FornitoreDati({ children }: { children: ReactNode }) {
  const [giro, setGiro] = useState(0);
  const [errore, setErrore] = useState<ErroreApi | null>(null);
  const aggiorna = useCallback(() => setGiro((g) => g + 1), []);
  const segnalaErrore = useCallback((e: unknown) => setErrore(comeErroreApi(e)), []);
  const chiudiErrore = useCallback(() => setErrore(null), []);
  const valore = useMemo(() => ({ giro, aggiorna, errore, segnalaErrore, chiudiErrore }), [giro, aggiorna, errore, segnalaErrore, chiudiErrore]);
  return <Ctx.Provider value={valore}>{children}</Ctx.Provider>;
}

export function useAggiorna(): ValoreDati {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAggiorna va usato dentro FornitoreDati.');
  return v;
}

const PREFISSO = 'varde-dati:';

/** Conserva l'ultima risposta di una vista, per mostrarla senza rete. Solo le viste: i dettagli no. */
function conserva(percorso: string, dati: unknown): void {
  if (!percorso.startsWith('/viste/') && !percorso.startsWith('/schede/')) return;
  try {
    window.localStorage.setItem(PREFISSO + percorso, JSON.stringify(dati));
  } catch {
    // Memoria piena o non disponibile: senza rete la vista resterà vuota.
  }
}

function riprendi<T>(percorso: string): T | null {
  try {
    const v = window.localStorage.getItem(PREFISSO + percorso);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}

/**
 * Carica un percorso dell'API e lo ricarica dopo ogni modifica. Con `null` non carica niente.
 *
 * Cambiando percorso i dati vecchi spariscono (un'altra scheda non deve mostrare la precedente),
 * tranne con `mantieni`: un filtro che cambia tiene a schermo i dati di prima finché arrivano i nuovi,
 * così la riga dei filtri non lampeggia.
 */
export function useDati<T>(percorso: string | null, mantieni = false): { dati: T | null; errore: ErroreApi | null } {
  const { giro } = useAggiorna();
  const [stato, setStato] = useState<{ percorso: string | null; dati: T | null; errore: ErroreApi | null }>({ percorso: null, dati: null, errore: null });

  useEffect(() => {
    if (!percorso) return;
    let attivo = true;
    chiama<T>(percorso)
      .then((dati) => {
        conserva(percorso, dati);
        if (attivo) setStato({ percorso, dati, errore: null });
      })
      .catch((e: unknown) => {
        if (!attivo) return;
        const errore = comeErroreApi(e);
        // Senza rete: i dati dell'ultima volta, se ci sono.
        const salvati = errore.tipo === 'rete' ? riprendi<T>(percorso) : null;
        setStato((s) => (salvati !== null ? { percorso, dati: salvati, errore } : { ...s, percorso, errore }));
      });
    return () => { attivo = false; };
  }, [percorso, giro]);

  // Cambiando percorso (un'altra scheda, l'altro contesto) i dati vecchi non valgono più.
  const valgono = stato.percorso === percorso;
  return { dati: valgono || mantieni ? stato.dati : null, errore: valgono ? stato.errore : null };
}

/**
 * Esegue una modifica: se va, ricarica le viste; se non va, mostra l'errore nella banda.
 * Restituisce il risultato, o `undefined` se la modifica non è andata.
 */
export function useModifica() {
  const { aggiorna, segnalaErrore } = useAggiorna();
  return useCallback(async <R,>(azione: () => Promise<R>): Promise<R | undefined> => {
    try {
      const r = await azione();
      aggiorna();
      return r;
    } catch (e) {
      segnalaErrore(e);
      // Una modifica in coda non si ricarica: senza rete i dati nuovi non arriverebbero.
      if (comeErroreApi(e).tipo !== 'in-coda') aggiorna();
      return undefined;
    }
  }, [aggiorna, segnalaErrore]);
}
