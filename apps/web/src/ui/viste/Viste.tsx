// Quale vista mostrare per la rotta di adesso. Le viste che arrivano con le fasi successive mostrano
// per ora solo la loro testata.

import { etichettaContesto } from '@todo/dominio';
import type { VistaBarra } from '../../api';
import { useDati } from '../../dati';
import { VISTE, VOCI_ALTRO, type Rotta } from '../../navigazione';
import { useContesto } from '../contesto';
import { useFinestre } from '../finestre';
import { Collegamento } from '../guscio/Collegamento';
import { ElencoSchede } from '../guscio/ElencoSchede';
import { FinestraNuovaScheda } from '../schede/FinestreScheda';
import { Area } from './Area';
import { Cartella } from '../cartelle/Cartella';
import { Progetto } from '../progetti/Progetto';
import { Riunioni } from '../riunioni/Riunioni';
import { Aree } from './Aree';
import { InAttesa } from './InAttesa';
import { Inbox } from './Inbox';
import { Impostazioni } from './Impostazioni';
import { InCorso } from './InCorso';
import { Revisione } from './Revisione';
import { UnGiorno } from './UnGiorno';
import { Oggi } from './Oggi';
import { Domani } from './Domani';
import { Settimana } from './Settimana';
import { SchedaVista } from './SchedaVista';
import { Tutte } from './Tutte';
import { Vista } from './Vista';

export { Vista } from './Vista';

/** Altro, sull'iPhone: le viste fuori dalla barra in basso, le schede e il numero di versione. */
function Altro({ versione, onApriVersioni }: { versione: string; onApriVersioni: () => void }) {
  const { contesto } = useContesto();
  const barra = useDati<VistaBarra>(`/viste/barra?contesto=${contesto}`).dati;
  const { apri, chiudi } = useFinestre();
  return (
    <>
      <nav className="sezione elenco-voci" aria-label="Altre viste">
        {VOCI_ALTRO.map((id) => (
          <Collegamento key={id} vista={id}>{VISTE[id].titolo}</Collegamento>
        ))}
      </nav>
      <section className="sezione schede-in-altro" aria-label="Attività">
        <ElencoSchede barra={barra} />
        <button type="button" className="nuova-scheda" onClick={() => apri(<FinestraNuovaScheda onChiudi={chiudi} />)}>+ Nuova attività</button>
      </section>
      <div className="piede-versione">
        <button type="button" className="versione" onClick={onApriVersioni} title="Novità di questa versione e storico">
          Varde versione {versione}
        </button>
      </div>
    </>
  );
}

export function ContenutoVista({ rotta, adesso, versione, onApriVersioni }: {
  rotta: Rotta;
  adesso: Date;
  versione: string;
  onApriVersioni: () => void;
}) {
  const { contesto } = useContesto();
  if (rotta.vista === 'scheda') return <SchedaVista key={rotta.schedaId} schedaId={rotta.schedaId} attivitaId={rotta.attivitaId} />;
  if (rotta.vista === 'area') return <Area key={rotta.areaId} areaId={rotta.areaId} />;
  if (rotta.vista === 'cartella') return <Cartella key={rotta.cartellaId} cartellaId={rotta.cartellaId} />;
  if (rotta.vista === 'progetto') return <Progetto key={rotta.progettoId} progettoId={rotta.progettoId} />;
  // /riunioni e /riunioni/:id sono la stessa pagina: l'elenco, con la riunione aperta a destra.
  if (rotta.vista === 'riunione' || rotta.vista === 'riunioni') return <Riunioni />;
  if (rotta.vista === 'oggi') return <Oggi adesso={adesso} />;
  if (rotta.vista === 'domani') return <Domani />;
  if (rotta.vista === 'settimana') return <Settimana />;
  if (rotta.vista === 'tutte') return <Tutte />;
  if (rotta.vista === 'aree') return <Aree />;
  if (rotta.vista === 'in-attesa') return <InAttesa />;
  if (rotta.vista === 'inbox') return <Inbox />;
  if (rotta.vista === 'impostazioni') return <Impostazioni />;
  if (rotta.vista === 'un-giorno') return <UnGiorno />;
  if (rotta.vista === 'revisione') return <Revisione />;
  if (rotta.vista === 'in-corso') return <InCorso />;
  const titolo = VISTE[rotta.vista].titolo;
  if (rotta.vista === 'altro') {
    return (
      <Vista titolo={titolo} sotto={etichettaContesto(contesto)}>
        <Altro versione={versione} onApriVersioni={onApriVersioni} />
      </Vista>
    );
  }
  return (
    <Vista titolo={titolo} sotto={etichettaContesto(contesto)}>
      <p className="vuoto">Questa vista si riempie con le prossime versioni.</p>
    </Vista>
  );
}
