// Le finestre aperte da un punto qualunque dell'app: il dettaglio di un'attività, la proposta di
// chiusura di una scheda, «+ Nuova scheda». Una alla volta al primo livello; le finestre annidate le
// apre la finestra madre (vedi comuni/Finestra.tsx).

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

interface ValoreFinestre {
  apri: (finestra: ReactNode) => void;
  chiudi: () => void;
}

const Ctx = createContext<ValoreFinestre | null>(null);

export function FornitoreFinestre({ children }: { children: ReactNode }) {
  const [finestra, setFinestra] = useState<ReactNode>(null);
  const apri = useCallback((f: ReactNode) => setFinestra(f), []);
  const chiudi = useCallback(() => setFinestra(null), []);
  const valore = useMemo(() => ({ apri, chiudi }), [apri, chiudi]);
  return (
    <Ctx.Provider value={valore}>
      {children}
      {finestra}
    </Ctx.Provider>
  );
}

export function useFinestre(): ValoreFinestre {
  const v = useContext(Ctx);
  if (!v) throw new Error('useFinestre va usato dentro FornitoreFinestre.');
  return v;
}
