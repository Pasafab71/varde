// La vista Domani (specifica del 26 novembre 2026, mockup domani.png): l'Oggi di domani. Dal 1°
// dicembre 2026 anche in Agenda (ui/agenda/Agenda.tsx), con il selettore Elenco | Agenda.
//
// In cima la striscia In corso compatta. Poi le sezioni, solo se non vuote: In scadenza domani,
// Solleciti, Pianificate (con le occorrenze delle ricorrenti, anche quelle che nasceranno stanotte).
// Ogni riga ha la casella, «Anticipa a oggi» e «Scegli giorno…». Niente Prima di tutto. A destra lo
// stesso pannello di Oggi, con «Domani» al posto di «Oggi» e senza trascinamento.
//
// Nel Lavoro domani è il prossimo giorno lavorativo, come il pulsante «Domani»: di venerdì la vista
// mostra lunedì, con quello che cade nel fine settimana (deciso con Fabrizio il 26 novembre 2026).

import { contaDomani, etichettaContesto, type Contesto } from '@todo/dominio';
import type { RigaAttivita as Riga, VistaDomani, VistaPannello } from '../../api';
import { useDati } from '../../dati';
import { RigaAttivita } from '../attivita/RigaAttivita';
import { useContesto } from '../contesto';
import { giornoLungoDi } from '../formatoData';
import { Pannello } from '../pannello/Pannello';
import { ConPannello, Sezione } from './Oggi';
import { AgendaGiorno } from '../agenda/Agenda';
import { etichettaFiltro, useFiltroAgenda, useModo } from '../agenda/preferenze';
import { ComandiTestata } from '../agenda/Selettori';
import { Vista } from './Vista';

export function Domani() {
  const { contesto } = useContesto();
  const [modo, setModo] = useModo('domani');
  const [filtro, setFiltro] = useFiltroAgenda(contesto);
  const agenda = modo === 'agenda';
  // Il giorno di Domani lo dice la vista a elenco anche in Agenda: serve al sottotitolo.
  const v = useDati<VistaDomani>(`/viste/domani?contesto=${contesto}`).dati;
  const pannello = useDati<VistaPannello>(`/viste/pannello?contesto=${contesto}`).dati;
  const perimetro = agenda ? etichettaFiltro(filtro) : etichettaContesto(contesto);
  return (
    <Vista titolo="Domani" sotto={v ? <>{giornoLungoDi(v.il)}<span className="solo-mac"> · {perimetro}</span></> : perimetro}
      destra={<ComandiTestata vista="domani" modo={modo} onModo={setModo} filtro={filtro} onFiltro={setFiltro} />}>
      {agenda ? <AgendaGiorno vista="domani" contesto={contesto} filtro={filtro} pannello={pannello} />
        : v ? <CorpoDomani v={v} pannello={pannello} contesto={contesto} /> : <p className="vuoto">Caricamento…</p>}
    </Vista>
  );
}

function CorpoDomani({ v, pannello, contesto }: { v: VistaDomani; pannello: VistaPannello | null; contesto: Contesto }) {
  const sezione = (titolo: string, righe: Riga[]) => righe.length > 0 && (
    <Sezione titolo={titolo} conteggio={righe.length}>
      {righe.map((r) => <RigaAttivita key={r.id} riga={r} giorni={v} contesto={contesto} comandi="domani" />)}
    </Sezione>
  );
  return (
    <ConPannello pannello={pannello && <Pannello v={pannello} contesto={contesto} variante="domani" classe="solo-mac" />}>
      {sezione('In scadenza domani', v.inScadenza)}
      {sezione('Solleciti', v.solleciti)}
      {sezione('Pianificati', v.pianificate)}
      {contaDomani(v) === 0 && <p className="vuoto">Niente per domani.</p>}
      {pannello && <Pannello v={pannello} contesto={contesto} variante="domani" compresso classe="solo-telefono" />}
      <p className="nota nota-scorrimento solo-telefono">Scorri un task verso sinistra per anticiparlo a oggi o spostarlo a un altro giorno</p>
    </ConPannello>
  );
}
