// La pagina di una cartella (1° dicembre 2026, docs/modifica-riunioni-cartella.md), all'indirizzo
// /cartelle/:id. La bozza non la disegna (design.md, riga 93): è costruita come la pagina del progetto.
//
// In testata il percorso (contesto › Area), il tipo «Cartella» e il nome, la riga «N progetti attivi ·
// M riunioni» e i comandi «+ Nuovo progetto» (nasce in questa cartella), «Rinomina…» ed «Elimina…».
// Sotto, a sinistra, i riquadri dei progetti attivi, gli stessi della pagina dell'Area, e «Progetti
// chiusi (n)»; a destra le riunioni della cartella e dei suoi progetti, dalla più recente.

import { useEffect, useState } from 'react';
import type { VistaCartella } from '../../api';
import { useDati } from '../../dati';
import { apriArea, apriProgetto } from '../../navigazione';
import { FinestraEliminaCartella, FinestraRinominaCartella } from '../aree/FinestreArea';
import { TestaLivello } from '../comuni/Percorso';
import { useContesto } from '../contesto';
import { useFinestre } from '../finestre';
import { FinestraNuovoProgetto } from '../progetti/FinestreProgetto';
import { SezioneRiunioni } from '../riunioni/RigaRiunione';
import { ProgettiChiusi, quante, RiquadroProgetto } from '../viste/Area';
import { Vista } from '../viste/Vista';

export function Cartella({ cartellaId }: { cartellaId: string }) {
  const { contesto, scegli } = useContesto();
  const { apri, chiudi } = useFinestre();
  const [chiusiAperti, setChiusiAperti] = useState(false);
  const { dati: v, errore } = useDati<VistaCartella>(`/viste/cartelle/${cartellaId}`);

  // Una cartella appartiene a un contesto: aperta da un indirizzo, il contesto la segue.
  const suo = v?.cartella.contesto;
  useEffect(() => {
    if (suo && suo !== contesto) scegli(suo);
  }, [suo, contesto, scegli]);

  if (!v) {
    return <Vista sotto="" titolo="Cartella">{errore ? <p className="vuoto">{errore.message}</p> : <p className="vuoto">Caricamento…</p>}</Vista>;
  }
  const c = v.cartella;
  const sotto = [quante(v.conteggi.progetti, 'progetto attivo', 'progetti attivi'), quante(v.conteggi.riunioni, 'riunione', 'riunioni')].join(' · ');
  const comandi = (
    <div className="riga-comandi comandi-area">
      <button type="button" className="primario" aria-label={`Nuovo progetto in ${c.nome}`} onClick={() => apri(
        <FinestraNuovoProgetto contesto={c.contesto} aree={[c.area]} areaIniziale={c.area.id} cartelle={v.cartelle} cartellaIniziale={c.id}
          onChiudi={chiudi} onCreato={(id) => apriProgetto(id)} />,
      )}>+ Nuovo progetto</button>
      <button type="button" aria-label={`Rinomina la cartella ${c.nome}`} onClick={() => apri(<FinestraRinominaCartella cartella={c} onChiudi={chiudi} />)}>Rinomina…</button>
      <button type="button" aria-label={`Elimina la cartella ${c.nome}`} onClick={() => apri(
        <FinestraEliminaCartella cartella={c} area={c.area} progetti={v.conteggi.progetti + v.progettiChiusi.length} riunioni={v.conteggi.legate}
          onChiudi={chiudi} onEliminata={() => apriArea(c.area.id, true)} />,
      )}>Elimina…</button>
    </div>
  );
  const testa = <TestaLivello percorso={v.percorso} contesto={c.contesto} tipo="Cartella" titolo={c.nome} sotto={sotto} comandi={comandi} />;

  return (
    <Vista sotto="" titolo={c.nome} testa={testa} classe="vista-livello">
      <div className="due-colonne-livello">
        <div className="colonna-sinistra">
          {v.progetti.length > 0 ? (
            <section className="sezione" aria-label="Progetti">
              <div className="sezione-testa"><h2>Progetti</h2><span className="conteggio-sezione">{v.progetti.length}</span></div>
              <div className="griglia-progetti">{v.progetti.map((p) => <RiquadroProgetto key={p.id} p={p} v={v} />)}</div>
            </section>
          ) : (
            <p className="vuoto">Nessun progetto attivo nella cartella. Comincia con «+ Nuovo progetto».</p>
          )}
          {v.progettiChiusi.length > 0 && (
            <section className="sezione" aria-label="Progetti chiusi">
              <div className="sezione-testa">
                <button type="button" className="collegamento-testa" aria-expanded={chiusiAperti} onClick={() => setChiusiAperti(!chiusiAperti)}>
                  Progetti chiusi ({v.progettiChiusi.length})
                </button>
              </div>
              {chiusiAperti && <ProgettiChiusi progetti={v.progettiChiusi} />}
            </section>
          )}
        </div>
        <div className="colonna-destra">
          <SezioneRiunioni riunioni={v.riunioni} nome={c.nome} filtro={{ cartella: c.id }} gia={[c.area.id, c.id]} stretta />
        </div>
      </div>
    </Vista>
  );
}
