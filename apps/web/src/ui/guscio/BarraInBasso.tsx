// La barra in basso dell'iPhone (bozza: .ph .tabbar). Le icone sono quelle della bozza.

import type { ReactNode } from 'react';
import { VISTE, VOCI_BARRA_IN_BASSO, type IdVista, type Rotta } from '../../navigazione';
import { Collegamento } from './Collegamento';

const TRATTO = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const ICONE: Partial<Record<IdVista, ReactNode>> = {
  oggi: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  'in-corso': (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4" />
    </>
  ),
  inbox: (
    <>
      <path d="M3 13h5l2 3h4l2-3h5" />
      <path d="M5 5h14l2 8v6H3v-6z" />
    </>
  ),
  'in-attesa': (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  altro: (
    <>
      <circle cx="5" cy="12" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
    </>
  ),
};

export function BarraInBasso({ vista }: { vista: Rotta['vista'] }) {
  return (
    <nav className="barra-in-basso" aria-label="Sezioni">
      {VOCI_BARRA_IN_BASSO.map((id) => (
        <Collegamento key={id} vista={id} attivo={id === vista}>
          <svg viewBox="0 0 24 24" aria-hidden="true" {...TRATTO}>{ICONE[id]}</svg>
          {VISTE[id].titolo}
        </Collegamento>
      ))}
    </nav>
  );
}
