// La pagina di un progetto (gerarchia del 1° dicembre 2026, docs/specifica-gerarchia.md, bozza
// gestione-livelli.html, schermata 2).
//
// In testata il percorso (contesto › Area › cartella), il tipo «Progetto» e il nome, la riga con
// apertura, scadenza e conteggi, e i comandi «+ Nuovo task», «+ Nuova attività», «Modifica…» (nome,
// cartella, scadenza) e «Chiudi il progetto…». Sotto, a sinistra, le attività del progetto in riquadri
// (in corso, attive, in un giorno), i task del progetto fuori dalle attività, le ricorrenti e le
// attività chiuse; a destra le riunioni. Le sezioni vuote non si vedono.
//
// Un progetto chiuso ha la sua pagina, con «Riapri» al posto dei comandi.

import { useEffect } from 'react';
import { giornoDi, statoScadenza } from '@todo/dominio';
import { scrivi, type SchedaInArea, type VistaProgetto } from '../../api';
import { useDati, useModifica } from '../../dati';
import { apriScheda, percorsoScheda } from '../../navigazione';
import { ScadenzaInRiga } from '../attivita/Meta';
import { TestaLivello } from '../comuni/Percorso';
import { useContesto } from '../contesto';
import { useFinestre } from '../finestre';
import { dataBreve, dataLunga, giornoMese } from '../formatoData';
import { apriNuovoTask } from '../nuova/NuovaAttivita';
import { FinestraRicorrenzaDaId } from '../ricorrenze/FinestraRicorrenza';
import { SezioneRiunioni } from '../riunioni/RigaRiunione';
import { FinestraNuovaScheda } from '../schede/FinestreScheda';
import { Barretta, quante, SezioneChiuse, STATO_ATTIVITA, vaiA } from '../viste/Area';
import { TabellaAttivita } from '../viste/Tutte';
import { Vista } from '../viste/Vista';
import { FinestraChiudiProgetto, FinestraModificaProgetto } from './FinestreProgetto';

const MODALITA = { sequenziale: 'sequenziale', parallela: 'parallela' } as const;

/** Il riquadro di un'attività del progetto (bozza: .card con la striscia del colore). */
export function RiquadroAttivita({ s, v }: { s: SchedaInArea; v: Pick<VistaProgetto, 'oggi' | 'sogliaScadenza'> }) {
  return (
    <div className="card-progetto card-attivita">
      <span className="striscia-colore" style={{ background: s.colore }} aria-hidden="true" />
      <div className="card-nome">
        <a href={percorsoScheda(s.id)} onClick={vaiA(() => apriScheda(s.id))}>{s.titolo}</a>
        <span className="card-segni">
          <span className={STATO_ATTIVITA[s.stato].classe}>{STATO_ATTIVITA[s.stato].testo}</span>
          {statoScadenza(s.scadenza, v.oggi, v.sogliaScadenza) !== 'lontana' && <ScadenzaInRiga scadenza={s.scadenza} oggi={v.oggi} soglia={v.sogliaScadenza} femminile />}
        </span>
      </div>
      {s.prossima
        ? <div className="card-prossima">Prossimo: <b>{s.prossima}</b></div>
        : <div className="card-prossima vuota">{s.totale > 0 ? 'Tutti i task sono fatti.' : 'Nessun task.'}</div>}
      <div className="card-avanzamento" aria-label={`${s.fatte} task fatti su ${s.totale}`}>
        <Barretta fatte={s.fatte} totale={s.totale} />
        {s.fatte} di {s.totale} · {MODALITA[s.modalita]}
      </div>
    </div>
  );
}

export function Progetto({ progettoId }: { progettoId: string }) {
  const { contesto, scegli } = useContesto();
  const { apri, chiudi } = useFinestre();
  const modifica = useModifica();
  const { dati: v, errore } = useDati<VistaProgetto>(`/viste/progetti/${progettoId}`);

  // Un progetto appartiene a un contesto: aperto da un indirizzo, il contesto lo segue.
  const suo = v?.progetto.contesto;
  useEffect(() => {
    if (suo && suo !== contesto) scegli(suo);
  }, [suo, contesto, scegli]);

  if (!v) {
    return <Vista sotto="" titolo="Progetto">{errore ? <p className="vuoto">{errore.message}</p> : <p className="vuoto">Caricamento…</p>}</Vista>;
  }
  const p = v.progetto;
  const chiuso = p.stato === 'chiuso';
  const task = v.sciolte.reduce((n, g) => n + g.attivita.length, 0);
  const contenuto = [
    quante(v.conteggi.attivita, 'attività', 'attività'),
    quante(v.conteggi.task, 'task', 'task'),
    quante(v.conteggi.riunioni, 'riunione', 'riunioni'),
  ].join(', ');
  const sotto = [
    p.creatoAt && `Aperto il ${dataLunga(giornoDi(p.creatoAt))}`,
    chiuso && `chiuso${p.chiusoAt ? ` il ${dataLunga(giornoDi(p.chiusoAt))}` : ''}`,
    p.scadenza && `scadenza ${dataLunga(p.scadenza)}`,
    contenuto,
  ].filter(Boolean).join(' · ');
  const comandi = (
    <div className="riga-comandi comandi-area">
      {chiuso ? (
        <button type="button" className="primario" onClick={() => modifica(() => scrivi.riapriProgetto(p.id))}>Riapri</button>
      ) : (
        <>
          <button type="button" className="primario" onClick={apriNuovoTask} aria-label={`Nuovo task in ${p.nome}`}>+ Nuovo task</button>
          <button type="button" onClick={() => apri(<FinestraNuovaScheda areaIniziale={p.area.nome} progettoIniziale={p.id} onChiudi={chiudi} />)}
            aria-label={`Nuova attività in ${p.nome}`}>+ Nuova attività</button>
          <button type="button" onClick={() => apri(<FinestraModificaProgetto progetto={p} aree={v.aree} cartelle={v.cartelle} onChiudi={chiudi} />)} aria-label={`Modifica ${p.nome}`}>Modifica…</button>
          <button type="button" onClick={() => apri(<FinestraChiudiProgetto progetto={p} area={p.area} aperto={v.aperto} onChiudi={chiudi} />)}>Chiudi il progetto…</button>
        </>
      )}
    </div>
  );
  const testa = <TestaLivello percorso={v.percorso} contesto={p.contesto} tipo="Progetto" titolo={p.nome} sotto={sotto} comandi={comandi} />;

  return (
    <Vista sotto="" titolo={p.nome} testa={testa} classe="vista-livello">
      <div className="due-colonne-livello">
        <div className="colonna-sinistra">
          {v.schede.length > 0 && (
            <section className="sezione" aria-label="Attività">
              <div className="sezione-testa"><h2>Attività</h2><span className="conteggio-sezione">{v.schede.length}</span></div>
              <div className="griglia-progetti dentro">{v.schede.map((s) => <RiquadroAttivita key={s.id} s={s} v={v} />)}</div>
            </section>
          )}
          {task > 0 && (
            <section className="sezione" aria-label="Task del progetto">
              <div className="sezione-testa"><h2>Task del progetto</h2><span className="conteggio-sezione">{task}</span></div>
              <div className="scorre-in-largo"><TabellaAttivita gruppi={v.sciolte} v={v} conScheda={false} /></div>
            </section>
          )}
          {v.schede.length === 0 && task === 0 && !chiuso && (
            <p className="vuoto">Il progetto è vuoto. Comincia con «+ Nuovo task» o «+ Nuova attività».</p>
          )}
          {v.ricorrenti.length > 0 && (
            <section className="sezione" aria-label="Ricorrenti">
              <div className="sezione-testa"><h2>Ricorrenti</h2><span className="conteggio-sezione">{v.ricorrenti.length}</span></div>
              {v.ricorrenti.map((r) => (
                <div key={r.id} className="riga">
                  <div className="riga-corpo">
                    <button type="button" className="riga-titolo" onClick={() => apri(<FinestraRicorrenzaDaId id={r.id} onChiudi={chiudi} />)}>{r.titolo}</button>
                    <div className="meta">{r.regola} · prossima {dataBreve(r.prossimaIl)}</div>
                  </div>
                </div>
              ))}
            </section>
          )}
          <SezioneChiuse chiuse={v.chiuse} />
          {chiuso && p.chiusoAt && <p className="nota">Progetto chiuso il {giornoMese(giornoDi(p.chiusoAt))}. Lo ritrovi nella pagina di {p.area.nome}, sotto «Progetti chiusi».</p>}
        </div>
        <div className="colonna-destra">
          <SezioneRiunioni riunioni={v.riunioni} nome={p.nome} filtro={{ progetto: p.id }} gia={[p.area.id, p.id]} stretta />
        </div>
      </div>
    </Vista>
  );
}
