// Il contesto attivo (Lavoro o Personale), ricordato per dispositivo.
//
// Sta nella memoria del browser e non sul server: il Mac e l'iPhone possono stare su contesti
// diversi (analisi funzionale, «Contesto»). Un dispositivo nuovo parte da Lavoro.

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { CONTESTO_INIZIALE, eContesto, type Contesto } from '@todo/dominio';

export const CHIAVE_CONTESTO = 'varde-contesto';

/** Il contesto salvato su questo dispositivo. Se la memoria non c'è o contiene altro, quello iniziale. */
export function contestoSalvato(): Contesto {
  try {
    const valore = window.localStorage.getItem(CHIAVE_CONTESTO);
    return eContesto(valore) ? valore : CONTESTO_INIZIALE;
  } catch {
    return CONTESTO_INIZIALE;
  }
}

function salva(contesto: Contesto): void {
  try {
    window.localStorage.setItem(CHIAVE_CONTESTO, contesto);
  } catch {
    // Memoria non disponibile (navigazione privata): il contesto vale finché la pagina resta aperta.
  }
}

interface ValoreContesto {
  contesto: Contesto;
  scegli: (contesto: Contesto) => void;
}

const Ctx = createContext<ValoreContesto | null>(null);

export function FornitoreContesto({ children }: { children: ReactNode }) {
  const [contesto, setContesto] = useState<Contesto>(contestoSalvato);
  const scegli = useCallback((nuovo: Contesto) => {
    salva(nuovo);
    setContesto(nuovo);
  }, []);
  return <Ctx.Provider value={{ contesto, scegli }}>{children}</Ctx.Provider>;
}

export function useContesto(): ValoreContesto {
  const valore = useContext(Ctx);
  if (!valore) throw new Error('useContesto va usato dentro FornitoreContesto.');
  return valore;
}
