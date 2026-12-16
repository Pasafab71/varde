// La pagina di un'Area: si apre dal nome dell'Area nella barra laterale e nella vista Aree.
//
// Gerarchia del 1° dicembre 2026 (docs/specifica-gerarchia.md, bozza gestione-livelli.html, schermata 1).
// In testata il percorso (il contesto), il tipo «Area» e il nome, la riga con i conteggi e i comandi
// «+ Nuovo task», «+ Nuova attività», «+ Nuovo progetto», «+ Nuova cartella» e «Modifica…». Sotto la
// legenda dei livelli, poi in quest'ordine: i progetti (prima le cartelle, ognuna con i suoi
// progetti, poi i progetti fuori dalle cartelle, con «Progetti chiusi (n)» nella testata), le attività
// fuori dai progetti, i task fuori dai progetti nei gruppi di urgenza di Tutte, le riunioni e le
// attività chiuse. Le sezioni vuote non si mostrano. Il nome di una cartella apre la sua pagina (1°
// dicembre 2026, docs/modifica-riunioni-cartella.md).

import { useEffect, useState, type MouseEvent } from 'react';
import { giornoDi, statoScadenza, type StatoScheda } from '@todo/dominio';
import { scrivi, type ProgettoInArea, type SchedaInArea, type VistaArea } from '../../api';
import { useDati, useModifica } from '../../dati';
import { apriCartella, apriProgetto, apriScheda, percorsoCartella, percorsoProgetto, percorsoScheda } from '../../navigazione';
import { ScadenzaInRiga } from '../attivita/Meta';
import { TestaLivello } from '../comuni/Percorso';
import { useContesto } from '../contesto';
import { useFinestre } from '../finestre';
import { giornoMese } from '../formatoData';
import { apriNuovoTask } from '../nuova/NuovaAttivita';
import { FinestraNuovoProgetto } from '../progetti/FinestreProgetto';
import { SezioneRiunioni } from '../riunioni/RigaRiunione';
import { FinestraNuovaScheda } from '../schede/FinestreScheda';
import { FinestraEliminaArea, FinestraEliminaCartella, FinestraModificaArea, FinestraNuovaCartella, FinestraRinominaCartella } from '../aree/FinestreArea';
import { FinestraAreaInProgetto, FinestraTrasformaInProgetto } from '../aree/FinestreTrasforma';
import { TabellaAttivita } from './Tutte';
import { Vista } from './Vista';

export function quante(n: number, una: string, tante: string): string {
  return `${n} ${n === 1 ? una : tante}`;
}

/** Il clic normale apre la pagina senza ricaricare; Cmd+clic la apre in un'altra scheda del browser. */
export function vaiA(apri: () => void) {
  return (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    apri();
  };
}

export const STATO_ATTIVITA: Record<StatoScheda, { testo: string; classe: string }> = {
  in_corso: { testo: 'In corso', classe: 'b acc' },
  attiva: { testo: 'Attiva', classe: 'b info' },
  un_giorno: { testo: 'Un giorno', classe: 'b neutro' },
  chiusa: { testo: 'Chiusa', classe: 'b neutro' },
};

/** La barretta dell'avanzamento: fatti su tutti. */
export function Barretta({ fatte, totale }: { fatte: number; totale: number }) {
  const percentuale = totale ? Math.round((fatte / totale) * 100) : 0;
  return <span className="barretta" aria-hidden="true"><span style={{ width: `${percentuale}%` }} /></span>;
}

/**
 * Il riquadro di un progetto (bozza: .card): nome, in corso o scadenza, prossimo task, avanzamento e
 * conteggi. Lo usa anche la pagina della cartella.
 */
export function RiquadroProgetto({ p, v }: { p: ProgettoInArea; v: Pick<VistaArea, 'oggi' | 'sogliaScadenza'> }) {
  const conteggi = [
    p.aperte > 0 && quante(p.aperte, 'attività', 'attività'),
    p.task > 0 && quante(p.task, 'task', 'task'),
    p.riunioni > 0 && quante(p.riunioni, 'riunione', 'riunioni'),
  ].filter(Boolean).join(' · ');
  return (
    <div className="card-progetto">
      <div className="card-nome">
        <a href={percorsoProgetto(p.id)} onClick={vaiA(() => apriProgetto(p.id))}>
          <span className="icona-progetto" aria-hidden="true" />{p.nome}
        </a>
        <span className="card-segni">
          {p.inCorso > 0 && <span className="b acc">{p.inCorso} in corso</span>}
          {/* Nella card la scadenza si vede quando conta: vicina o passata. Le altre nella pagina del progetto. */}
          {statoScadenza(p.scadenza, v.oggi, v.sogliaScadenza) !== 'lontana' && <ScadenzaInRiga scadenza={p.scadenza} oggi={v.oggi} soglia={v.sogliaScadenza} />}
        </span>
      </div>
      {p.prossima
        ? <div className="card-prossima">Prossimo: <b>{p.prossima.titolo}</b></div>
        : <div className="card-prossima vuota">{p.aperte > 0 ? 'Nessuna attività in corso.' : 'Ancora vuoto.'}</div>}
      {conteggi && (
        <div className="card-avanzamento" aria-label={`${p.avanzamento.fatte} task fatti su ${p.avanzamento.totale}`}>
          <Barretta fatte={p.avanzamento.fatte} totale={p.avanzamento.totale} />
          {conteggi}
        </div>
      )}
    </div>
  );
}

/** Un'attività in un elenco (bozza: .row con il pallino): stato, avanzamento, prossimo task, scadenza. */
export function RigaAttivitaInElenco({ s, v, trasforma }: { s: SchedaInArea; v: Pick<VistaArea, 'oggi' | 'sogliaScadenza'>; trasforma?: () => void }) {
  return (
    <div className="riga riga-attivita-elenco">
      <i className="segno-attivita grande" style={{ background: s.colore }} aria-hidden="true" />
      <div className="riga-corpo">
        <a className={s.stato === 'in_corso' ? 'titolo-scheda-riga in-corso' : 'titolo-scheda-riga'} href={percorsoScheda(s.id)} onClick={vaiA(() => apriScheda(s.id))}>{s.titolo}</a>
        <div className="meta">
          <span className={STATO_ATTIVITA[s.stato].classe}>{STATO_ATTIVITA[s.stato].testo}</span>
          <span>{s.fatte} di {s.totale} task{s.prossima ? <> · prossimo: {s.prossima}</> : null}</span>
          <ScadenzaInRiga scadenza={s.scadenza} oggi={v.oggi} soglia={v.sogliaScadenza} femminile />
        </div>
      </div>
      {trasforma && <button type="button" className="solo-mac" onClick={trasforma} aria-label={`Trasforma in progetto: ${s.titolo}`}>Trasforma in progetto…</button>}
    </div>
  );
}

/** Le attività chiuse di un'Area o di un progetto, le più recenti in cima. */
export function SezioneChiuse({ chiuse }: { chiuse: VistaArea['chiuse'] }) {
  if (chiuse.length === 0) return null;
  return (
    <section className="sezione" aria-label="Attività chiuse">
      <div className="sezione-testa"><h2>Attività chiuse</h2><span className="conteggio-sezione">{chiuse.length}</span></div>
      {chiuse.map((s) => (
        <div key={s.id} className="riga riga-chiusa">
          <a className="chip" href={percorsoScheda(s.id)} onClick={vaiA(() => apriScheda(s.id))}>
            <i style={{ background: s.colore }} aria-hidden="true" />{s.titolo}
          </a>
          {s.chiusaAt && <span className="conteggio-sezione">chiusa il {giornoMese(giornoDi(s.chiusaAt))}</span>}
        </div>
      ))}
    </section>
  );
}

/** La legenda dei livelli (bozza: .legend). */
function Legenda({ colore }: { colore: string }) {
  return (
    <div className="legenda-livelli">
      <span><i className="icona-cartella scura" aria-hidden="true" />Cartella: raggruppa progetti, non finisce</span>
      <span><i className="icona-progetto" aria-hidden="true" />Progetto: ha un fine, si chiude a mano</span>
      <span><i className="segno-attivita" style={{ background: colore }} aria-hidden="true" />Attività: si chiude quando i suoi task sono fatti</span>
      <span><i className="casella-finta" aria-hidden="true" />Task: azione singola</span>
    </div>
  );
}

/** I progetti chiusi, con il giorno della chiusura e «Riapri»: nella pagina dell'Area e in quella della cartella. */
export function ProgettiChiusi({ progetti }: { progetti: VistaArea['progettiChiusi'] }) {
  const modifica = useModifica();
  return (
    <>
      {progetti.map((p) => (
        <div key={p.id} className="riga riga-chiusa">
          <a className="chip chip-progetto" href={percorsoProgetto(p.id)} onClick={vaiA(() => apriProgetto(p.id))}>
            <i aria-hidden="true" />{p.nome}
          </a>
          <span className="riga-comandi">
            {p.chiusoAt && <span className="conteggio-sezione">chiuso il {giornoMese(giornoDi(p.chiusoAt))}</span>}
            <button type="button" onClick={() => modifica(() => scrivi.riapriProgetto(p.id))} aria-label={`Riapri ${p.nome}`}>Riapri</button>
          </span>
        </div>
      ))}
    </>
  );
}

function SezioneProgetti({ v }: { v: VistaArea }) {
  const { apri, chiudi } = useFinestre();
  const [chiusiAperti, setChiusiAperti] = useState(false);
  const quanti = v.progetti.length + v.cartelle.reduce((n, c) => n + c.progetti.length, 0);
  if (quanti === 0 && v.cartelle.length === 0 && v.progettiChiusi.length === 0) return null;
  return (
    <section className="sezione" aria-label="Progetti">
      <div className="sezione-testa">
        <h2>Progetti</h2>
        {v.progettiChiusi.length > 0 && (
          <button type="button" className="collegamento-testa" aria-expanded={chiusiAperti} onClick={() => setChiusiAperti(!chiusiAperti)}>
            Progetti chiusi ({v.progettiChiusi.length})
          </button>
        )}
      </div>
      {v.cartelle.map((c) => (
        <div key={c.id} className="riquadro-cartella" role="group" aria-label={`Cartella ${c.nome}`}>
          <div className="testa-cartella">
            <i className="icona-cartella scura" aria-hidden="true" />
            <a className="nome-cartella" href={percorsoCartella(c.id)} onClick={vaiA(() => apriCartella(c.id))}>{c.nome}</a>
            <span className="conteggio-sezione">{c.progetti.length ? quante(c.progetti.length, 'progetto', 'progetti') : 'vuota'}</span>
            <span className="riga-comandi">
              <button type="button" onClick={() => apri(<FinestraRinominaCartella cartella={c} onChiudi={chiudi} />)} aria-label={`Rinomina la cartella ${c.nome}`}>Rinomina…</button>
              <button type="button" onClick={() => apri(<FinestraEliminaCartella cartella={c} area={v.area} progetti={c.progetti.length} riunioni={c.riunioni} onChiudi={chiudi} />)}
                aria-label={`Elimina la cartella ${c.nome}`}>Elimina…</button>
            </span>
          </div>
          {c.progetti.length > 0
            ? <div className="griglia-progetti">{c.progetti.map((p) => <RiquadroProgetto key={p.id} p={p} v={v} />)}</div>
            : <p className="vuoto riga">Nessun progetto. Lo metti qui da «Modifica…» nella pagina del progetto.</p>}
        </div>
      ))}
      {v.progetti.length > 0 && <div className="griglia-progetti">{v.progetti.map((p) => <RiquadroProgetto key={p.id} p={p} v={v} />)}</div>}
      {quanti === 0 && v.cartelle.length === 0 && <p className="vuoto riga">Nessun progetto attivo.</p>}
      {chiusiAperti && <ProgettiChiusi progetti={v.progettiChiusi} />}
    </section>
  );
}

export function Area({ areaId }: { areaId: string }) {
  const { contesto, scegli } = useContesto();
  const { apri, chiudi } = useFinestre();
  const { dati: v, errore } = useDati<VistaArea>(`/viste/aree/${areaId}`);

  // Un'Area appartiene a un contesto. Aperta da un indirizzo, o tornando indietro, il contesto la
  // segue: così la barra laterale e «+ Nuovo task» lavorano sul contesto giusto.
  const suo = v?.area.contesto;
  useEffect(() => {
    if (suo && suo !== contesto) scegli(suo);
  }, [suo, contesto, scegli]);

  if (!v) {
    return <Vista sotto="" titolo="Area">{errore ? <p className="vuoto">{errore.message}</p> : <p className="vuoto">Caricamento…</p>}</Vista>;
  }

  const task = v.sciolte.reduce((n, g) => n + g.attivita.length, 0);
  const progetti = v.progetti.length + v.cartelle.reduce((n, c) => n + c.progetti.length, 0);
  const fuori = [v.schede.length > 0 && quante(v.schede.length, 'attività', 'attività'), task > 0 && quante(task, 'task', 'task')].filter(Boolean).join(' e ');
  const sotto = [
    v.cartelle.length > 0 && quante(v.cartelle.length, 'cartella', 'cartelle'),
    quante(progetti, 'progetto attivo', 'progetti attivi'),
    fuori && `${fuori} fuori dai progetti`,
  ].filter(Boolean).join(' · ');
  const tuttiIProgetti = [...v.cartelle.flatMap((c) => c.progetti.map((p) => ({ id: p.id, nome: p.nome, cartella: c.nome }))), ...v.progetti.map((p) => ({ id: p.id, nome: p.nome, cartella: null }))];
  const comandi = (
    <div className="riga-comandi comandi-area">
      <button type="button" className="primario" onClick={apriNuovoTask} aria-label={`Nuovo task in ${v.area.nome}`}>+ Nuovo task</button>
      <button type="button" onClick={() => apri(<FinestraNuovaScheda areaIniziale={v.area.nome} onChiudi={chiudi} />)}
        aria-label={`Nuova attività in ${v.area.nome}`}>+ Nuova attività</button>
      <button type="button" onClick={() => apri(<FinestraNuovoProgetto contesto={v.area.contesto} aree={[v.area]} areaIniziale={v.area.id} cartelle={v.cartelle} onChiudi={chiudi} onCreato={(id) => apriProgetto(id)} />)}
        aria-label={`Nuovo progetto in ${v.area.nome}`}>+ Nuovo progetto</button>
      <button type="button" onClick={() => apri(<FinestraNuovaCartella contesto={v.area.contesto} area={v.area} progetti={tuttiIProgetti} onChiudi={chiudi} />)}
        aria-label={`Nuova cartella in ${v.area.nome}`}>+ Nuova cartella</button>
      <button type="button" onClick={() => apri(
        <FinestraModificaArea area={v.area} onChiudi={chiudi} onTrasforma={v.altreAree.length === 0 ? undefined : () => apri(
          <FinestraAreaInProgetto area={v.area} progetti={progetti + v.progettiChiusi.length} altreAree={v.altreAree} onChiudi={chiudi} />,
        )} onElimina={() => apri(<FinestraEliminaArea area={v.area} onChiudi={chiudi} />)} />,
      )} aria-label={`Modifica ${v.area.nome}`}>Modifica…</button>
    </div>
  );
  const testa = <TestaLivello percorso={[]} contesto={v.area.contesto} tipo="Area" titolo={v.area.nome} sotto={sotto} comandi={comandi} />;
  const vuota = progetti === 0 && v.cartelle.length === 0 && v.schede.length === 0 && task === 0;

  return (
    <Vista sotto="" titolo={v.area.nome} testa={testa} classe="vista-livello">
      <Legenda colore={v.area.colore} />
      <SezioneProgetti v={v} />

      {v.schede.length > 0 && (
        <section className="sezione" aria-label="Attività fuori dai progetti">
          <div className="sezione-testa"><h2>Attività fuori dai progetti</h2><span className="conteggio-sezione">{v.schede.length}</span></div>
          {v.schede.map((s) => (
            <RigaAttivitaInElenco key={s.id} s={s} v={v} trasforma={() => apri(
              <FinestraTrasformaInProgetto scheda={{ id: s.id, titolo: s.titolo, areaId: v.area.id, progetto: null }} aree={[v.area]}
                cartelle={v.cartelle.map((c) => ({ id: c.id, nome: c.nome, areaId: v.area.id }))} task={s.totale} onChiudi={chiudi} />,
            )} />
          ))}
        </section>
      )}

      {task > 0 && (
        <section className="sezione" aria-label="Task fuori dai progetti">
          <div className="sezione-testa"><h2>Task fuori dai progetti</h2><span className="conteggio-sezione">{task}</span></div>
          <div className="scorre-in-largo"><TabellaAttivita gruppi={v.sciolte} v={v} conScheda={false} /></div>
        </section>
      )}

      {vuota && <p className="vuoto">L'Area è vuota. Comincia con «+ Nuovo task», «+ Nuova attività» o «+ Nuovo progetto».</p>}

      <SezioneRiunioni riunioni={v.riunioni} nome={v.area.nome} filtro={{ area: v.area.id }} gia={[v.area.id]} />
      <SezioneChiuse chiuse={v.chiuse} />
    </Vista>
  );
}
