// Un collegamento a una vista: un `<a>` vero (si apre in una scheda nuova con Cmd+clic), che con il
// clic normale cambia vista senza ricaricare la pagina.

import type { MouseEvent, ReactNode } from 'react';
import { VISTE, naviga, type IdVista } from '../../navigazione';

export function Collegamento({ vista, attivo, children }: { vista: IdVista; attivo?: boolean; children: ReactNode }) {
  function onClick(e: MouseEvent<HTMLAnchorElement>) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    naviga(vista);
  }
  return (
    <a href={VISTE[vista].percorso} aria-current={attivo ? 'page' : undefined} onClick={onClick}>
      {children}
    </a>
  );
}
