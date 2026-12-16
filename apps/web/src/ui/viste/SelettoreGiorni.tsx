// Il selettore Oggi | Domani | Settimana, a destra del titolo delle tre viste (specifica del 26
// novembre 2026). Il segmento acceso è chiaro su fondo grigio. Sono collegamenti veri: si aprono anche
// in una scheda nuova del browser.

import { VISTE, VISTE_GIORNI } from '../../navigazione';
import { Collegamento } from '../guscio/Collegamento';

export function SelettoreGiorni({ attiva }: { attiva: (typeof VISTE_GIORNI)[number] }) {
  return (
    <nav className="selettore-giorni" aria-label="Oggi, Domani o Settimana">
      {VISTE_GIORNI.map((id) => (
        <Collegamento key={id} vista={id} attivo={id === attiva}>{VISTE[id].titolo}</Collegamento>
      ))}
    </nav>
  );
}
