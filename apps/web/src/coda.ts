// La coda delle modifiche fatte senza rete (Fase 7).
//
// Una modifica che non trova la rete (il server non risponde: offline, o il telefono in galleria)
// non va persa: si mette in coda, nella memoria del browser, e parte da sola appena torna la rete,
// nello stesso ordine. Se al ritorno il server la rifiuta (per esempio perché nel frattempo
// l'attività è cambiata dall'altro dispositivo), si scarta e lo si dice nella banda.
//
// La coda è per dispositivo, come la memoria del browser. Le letture invece non si accodano: le
// viste mostrano i dati dell'ultima volta (vedi dati.tsx).

const CHIAVE = 'varde-coda';
const EVENTO = 'varde:coda';

export interface VoceCoda {
  id: string;
  percorso: string;
  metodo: string;
  corpo: string | null;
  creataAt: string;
}

export function leggiCoda(): VoceCoda[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(CHIAVE) ?? '[]') as unknown;
    return Array.isArray(v) ? (v as VoceCoda[]) : [];
  } catch {
    return [];
  }
}

function scriviCoda(voci: VoceCoda[]): void {
  try {
    window.localStorage.setItem(CHIAVE, JSON.stringify(voci));
  } catch {
    // Memoria piena o non disponibile: la modifica non si può conservare.
  }
  window.dispatchEvent(new Event(EVENTO));
}

export function accoda(v: Omit<VoceCoda, 'id' | 'creataAt'>): void {
  const voce: VoceCoda = { ...v, id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, creataAt: new Date().toISOString() };
  scriviCoda([...leggiCoda(), voce]);
}

/** Ascolta i cambi della coda (anche da un'altra finestra dell'app). */
export function ascoltaCoda(avvisa: () => void): () => void {
  const suStorage = (e: StorageEvent) => { if (e.key === CHIAVE) avvisa(); };
  window.addEventListener(EVENTO, avvisa);
  window.addEventListener('storage', suStorage);
  return () => {
    window.removeEventListener(EVENTO, avvisa);
    window.removeEventListener('storage', suStorage);
  };
}

export type EsitoInvio = 'inviata' | 'rete' | 'rifiutata';

let inCorso = false;

/**
 * Manda le modifiche in coda, in ordine. Si ferma alla prima che non trova la rete. Restituisce
 * quante sono partite e i messaggi di quelle rifiutate dal server.
 */
export async function inviaCoda(invia: (v: VoceCoda) => Promise<{ esito: EsitoInvio; messaggio?: string }>): Promise<{ inviate: number; rifiutate: string[] }> {
  if (inCorso) return { inviate: 0, rifiutate: [] };
  inCorso = true;
  let inviate = 0;
  const rifiutate: string[] = [];
  try {
    for (const voce of leggiCoda()) {
      const { esito, messaggio } = await invia(voce);
      if (esito === 'rete') break;
      scriviCoda(leggiCoda().filter((x) => x.id !== voce.id));
      if (esito === 'inviata') inviate++;
      else rifiutate.push(messaggio ?? 'Una modifica fatta senza rete non è stata accettata dal server.');
    }
  } finally {
    inCorso = false;
  }
  return { inviate, rifiutate };
}
