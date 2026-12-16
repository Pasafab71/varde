// La struttura comune delle viste (bozza: .main, .head): in cima la striscia In corso compatta, sopra
// il titolo la riga del perimetro, a destra della testata i filtri o una nota, sotto il corpo. Sull'iPhone la testata resta ferma e
// scorre solo il corpo.

import type { ReactNode } from 'react';
import { StrisciaCompatta } from '../inCorso/Striscia';

export function Vista({ sotto, titolo, destra, testa, striscia = true, classe, children }: {
  sotto: ReactNode;
  titolo: ReactNode;
  destra?: ReactNode;
  /** Una testata tutta diversa (la vista Scheda), al posto di sotto, titolo e destra. */
  testa?: ReactNode;
  /** La striscia In corso compatta, in cima (bozza: .fstrip). Oggi ha la sua, completa. */
  striscia?: boolean;
  /** Una classe in più, per le regole di una vista sola (la riunione sull'iPhone scorre tutta). */
  classe?: string;
  children: ReactNode;
}) {
  return (
    <main className={classe ? `vista ${classe}` : 'vista'}>
      {striscia && <StrisciaCompatta />}
      {testa ?? (
        <div className="vista-testa">
          <div>
            <div className="sotto">{sotto}</div>
            <h1>{titolo}</h1>
          </div>
          {destra}
        </div>
      )}
      <div className="vista-corpo">{children}</div>
    </main>
  );
}
