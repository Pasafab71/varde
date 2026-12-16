// L'interruttore Lavoro / Personale. Sul Mac sta in cima alla barra laterale (variante scura), sull'iPhone
// in cima allo schermo (variante chiara, alta 44px per il tocco).
//
// Sul pulsante dell'altro contesto un numeretto rosso dice quante cose ci sono da fare oggi lì, come i
// numeretti delle app sull'iPhone (Fabrizio, 23 novembre 2026). È il numero di «Oggi» di quel contesto.
// Sul contesto in cui si è non serve: quel numero è già accanto a «Oggi».

import { CONTESTI, etichettaContesto, type ContiContesti, type Contesto } from '@todo/dominio';
import { useDati } from '../../dati';
import { naviga } from '../../navigazione';
import { useContesto } from '../contesto';

export function InterruttoreContesto({ variante }: { variante: 'scura' | 'chiara' }) {
  const { contesto, scegli } = useContesto();
  const conti = useDati<ContiContesti>('/viste/contesti', true).dati;
  const cambia = (c: Contesto) => {
    if (c === contesto) return;
    scegli(c);
    // Una scheda e un'Area appartengono a un contesto: cambiando contesto non restano aperte. Da
    // un'Area si passa alla vista Aree dell'altro contesto.
    if (window.location.pathname.startsWith('/scheda/')) naviga('oggi');
    if (window.location.pathname.startsWith('/area/')) naviga('aree');
  };
  return (
    <div className={`contesto ${variante}`} role="group" aria-label="Contesto">
      {CONTESTI.map((c) => (
        <PulsanteContesto key={c} c={c} acceso={c === contesto} daFare={c === contesto ? 0 : (conti?.oggi[c] ?? 0)} onClick={() => cambia(c)} />
      ))}
    </div>
  );
}

/** Un contesto. `daFare` > 0 mette il numeretto; il numero si legge anche nel titolo del pulsante. */
function PulsanteContesto({ c, acceso, daFare, onClick }: { c: Contesto; acceso: boolean; daFare: number; onClick: () => void }) {
  const nota = daFare > 0 ? `${daFare} da fare oggi in ${etichettaContesto(c)}` : undefined;
  return (
    <button type="button" aria-pressed={acceso} onClick={onClick} title={nota}>
      {etichettaContesto(c)}
      {daFare > 0 && <span className="numeretto" aria-hidden="true">{daFare > 99 ? '99+' : daFare}</span>}
    </button>
  );
}
