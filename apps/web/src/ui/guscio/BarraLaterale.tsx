// La barra laterale del Mac (bozza: .side). Scura in entrambi i temi.
//
// Marchio, interruttore del contesto, voci di navigazione con i conteggi, l'albero delle Aree con
// cartelle, progetti e attività (quelle in corso in cima), «+ Nuova attività» e il numero di versione.

import type { VistaBarra } from '../../api';
import { useDati } from '../../dati';
import { VISTE, VOCI_BARRA_LATERALE, type IdVista, type Rotta } from '../../navigazione';
import { useContesto } from '../contesto';
import { useFinestre } from '../finestre';
import { FinestraNuovaScheda } from '../schede/FinestreScheda';
import { Collegamento } from './Collegamento';
import { ElencoSchede } from './ElencoSchede';
import { InterruttoreContesto } from './InterruttoreContesto';
import { Marchio } from './Marchio';

export function BarraLaterale({ rotta, versione, onApriVersioni }: { rotta: Rotta; versione: string; onApriVersioni: () => void }) {
  const { contesto } = useContesto();
  const barra = useDati<VistaBarra>(`/viste/barra?contesto=${contesto}`).dati;
  const { apri, chiudi } = useFinestre();
  const conteggi: Partial<Record<IdVista, number>> = barra
    ? {
      inbox: barra.conteggi.inbox, oggi: barra.conteggi.oggi, domani: barra.conteggi.domani, tutte: barra.conteggi.tutte,
      'in-attesa': barra.conteggi.inAttesa, 'un-giorno': barra.conteggi.unGiorno,
    }
    : {};

  return (
    <nav className="barra-laterale" aria-label="Navigazione">
      <div className="marchio"><Marchio />Varde</div>
      <InterruttoreContesto variante="scura" />
      <div className="nav">
        {VOCI_BARRA_LATERALE.map((id) => (
          // Con una riunione aperta (/riunioni/:id) si è ancora nella pagina Riunioni.
          <Collegamento key={id} vista={id} attivo={id === rotta.vista || (id === 'riunioni' && rotta.vista === 'riunione')}>
            <span>{VISTE[id].titolo}</span>
            {conteggi[id] !== undefined && (
              // L'Inbox piena è l'unico conteggio in rosso, come nella bozza: c'è da smistare.
              <span className={id === 'inbox' && conteggi[id]! > 0 ? 'conteggio urgente' : 'conteggio'}>{conteggi[id]}</span>
            )}
          </Collegamento>
        ))}
      </div>
      <ElencoSchede barra={barra} rotta={rotta} />
      <div className="barra-piede">
        <button type="button" className="nuova-scheda" onClick={() => apri(<FinestraNuovaScheda onChiudi={chiudi} />)}>+ Nuova attività</button>
        <button type="button" className="versione" onClick={onApriVersioni} title="Novità di questa versione e storico">
          Varde versione {versione}
        </button>
      </div>
    </nav>
  );
}
