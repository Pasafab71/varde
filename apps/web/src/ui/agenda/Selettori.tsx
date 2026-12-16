// I selettori della testata di Oggi, Domani e Settimana (mockup agenda-calendario.html): da destra
// Oggi | Domani | Settimana, poi Elenco | Agenda, e in Agenda anche Lavoro | Personale | Entrambi.
// Sull'iPhone la Settimana non ha l'Agenda: lì Elenco | Agenda non c'è.

import type { ReactNode } from 'react';
import type { VistaConAgenda } from '@todo/dominio';
import { SelettoreGiorni } from '../viste/SelettoreGiorni';
import { etichettaFiltro, FILTRI_AGENDA, type FiltroAgenda, type Modo } from './preferenze';

function Segmenti<T extends string>({ valori, attivo, etichetta, testo, onScegli, classe }: {
  valori: readonly T[];
  attivo: T;
  etichetta: string;
  testo: (v: T) => string;
  onScegli: (v: T) => void;
  classe?: string;
}) {
  return (
    <div className={['segmenti', classe].filter(Boolean).join(' ')} role="group" aria-label={etichetta}>
      {valori.map((v) => (
        <button key={v} type="button" aria-pressed={v === attivo} onClick={() => onScegli(v)}>{testo(v)}</button>
      ))}
    </div>
  );
}

const TESTO_MODO: Record<Modo, string> = { elenco: 'Elenco', agenda: 'Agenda' };
const TESTO_FILTRO = (f: FiltroAgenda) => (f === 'entrambi' ? 'Entrambi' : etichettaFiltro(f));

export function ComandiTestata({ vista, modo, onModo, filtro, onFiltro, conAgenda = true }: {
  vista: VistaConAgenda;
  modo: Modo;
  onModo: (m: Modo) => void;
  filtro: FiltroAgenda;
  onFiltro: (f: FiltroAgenda) => void;
  /** Falso sull'iPhone nella Settimana: lì c'è solo l'Elenco. */
  conAgenda?: boolean;
}): ReactNode {
  const agenda = conAgenda && modo === 'agenda';
  return (
    <div className="comandi-testata">
      {agenda && (
        <Segmenti valori={FILTRI_AGENDA} attivo={filtro} etichetta="Lavoro, Personale o Entrambi" testo={TESTO_FILTRO} onScegli={onFiltro} classe="piccoli" />
      )}
      {conAgenda && (
        <Segmenti valori={['elenco', 'agenda'] as const} attivo={modo} etichetta="Elenco o Agenda" testo={(m) => TESTO_MODO[m]} onScegli={onModo} classe="piccoli" />
      )}
      <SelettoreGiorni attiva={vista} />
    </div>
  );
}
