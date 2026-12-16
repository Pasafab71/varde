// L'orologio dell'interfaccia: l'ora di adesso, iniettata dall'App. I test di montaggio lo fissano,
// così «2 ore fa» e i conti alla rovescia non dipendono dall'ora reale.

import { createContext, useContext, type ReactNode } from 'react';

const Ctx = createContext<() => Date>(() => new Date());

export function FornitoreOrologio({ orologio, children }: { orologio: () => Date; children: ReactNode }) {
  return <Ctx.Provider value={orologio}>{children}</Ctx.Provider>;
}

/** La funzione che dice l'ora di adesso. */
export function useOrologio(): () => Date {
  return useContext(Ctx);
}
