// Il dettaglio di un'attività: si apre cliccandone il titolo. Nella vista Scheda è la colonna di
// destra; altrove è una finestra (analisi funzionale, «Attività»). Se l'attività è nata da una mail,
// sotto il titolo c'è il riquadro «Dalla mail», con la richiesta e «Apri la mail». Qui si cambiano titolo, note,
// data, ora e durata (dal 1° dicembre 2026, per l'Agenda), scadenza e «Dove» (il percorso Area ›
// cartella › progetto › attività, con «Sposta…»), si mette in «Prima di tutto», si delega, si segna
// fatto o si scarta, oppure lo si trasforma in un'attività. Nel codice i task sono ancora «attività»
// e le attività «schede» (gerarchia del 1° dicembre 2026: cambiano solo le parole dell'interfaccia).
// Per una delegata, al posto della data pianificata ci sono persona, canale e sollecito. Lo stesso per
// un'attività messa in attesa di una risposta («Metti in attesa…»), con parole sue.
//
// I campi si salvano da soli, quando si esce dal campo (o con Invio nel titolo): sono pochi e si
// cambiano uno alla volta, e un «Salva» in più sarebbe solo un gesto da ricordare.

import { useEffect, useState } from 'react';
import { DURATA_PREDEFINITA, POSTI_PRIMA_DI_TUTTO, chiaveDove, giornoDellAttivita, statoScadenza, type TipoAttesa } from '@todo/dominio';
import type { DettaglioAttivita } from '../../api';
import { useDati } from '../../dati';
import { apriScheda } from '../../navigazione';
import { Campo } from '../comuni/Campo';
import { Finestra } from '../comuni/Finestra';
import { Briciole, SceltaDove } from '../comuni/Percorso';
import { useFinestre } from '../finestre';
import { useAzioniAttivita } from './azioni';
import { BloccoDelega, FinestraDelega } from './Delega';
import { PAROLE_ATTESA } from './Meta';
import { BloccoMail } from './Mail';
import { PulsanteSceltaGiorno } from './SceltaGiorno';
import { FinestraTrasformaInAttivita } from '../aree/FinestreTrasforma';

export function useDettaglio(id: string | null) {
  return useDati<DettaglioAttivita>(id ? `/attivita/${id}` : null).dati;
}

/** Un campo di testo che si salva uscendo. Vuoto, se è obbligatorio, mostra l'errore accanto. */
function TestoCheSiSalva({ id, etichetta, valore, obbligatorio, multiriga, onSalva }: {
  id: string;
  etichetta: string;
  valore: string;
  obbligatorio?: boolean;
  multiriga?: boolean;
  onSalva: (v: string) => void;
}) {
  const [testo, setTesto] = useState(valore);
  const [errore, setErrore] = useState<string | null>(null);
  useEffect(() => setTesto(valore), [valore]);
  const salva = () => {
    const t = testo.trim();
    if (obbligatorio && !t) {
      setErrore(`${etichetta}: non può restare vuoto.`);
      return;
    }
    setErrore(null);
    if (t !== valore.trim()) onSalva(t);
  };
  return (
    <Campo id={id} etichetta={etichetta} errore={errore} largo>
      {multiriga ? (
        <textarea id={id} rows={3} value={testo} onChange={(e) => setTesto(e.target.value)} onBlur={salva} />
      ) : (
        <input id={id} value={testo} onChange={(e) => setTesto(e.target.value)} onBlur={salva}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
      )}
    </Campo>
  );
}

/** «30 minuti», «1 ora», «1 ora e 15 minuti»: una durata come si legge. */
export function testoDurata(minuti: number): string {
  const ore = Math.floor(minuti / 60);
  const resto = minuti % 60;
  if (ore === 0) return `${resto} minuti`;
  const parteOre = ore === 1 ? '1 ora' : `${ore} ore`;
  return resto ? `${parteOre} e ${resto} minuti` : parteOre;
}

/** Le durate del menu, più quella attuale se è un'altra (per esempio dopo un allungamento nell'Agenda). */
export function durateDelMenu(attuale: number | null): number[] {
  const durate = [15, 30, 45, 60, 90, 120, 180, 240];
  return attuale && !durate.includes(attuale) ? [...durate, attuale].sort((a, b) => a - b) : durate;
}

/**
 * L'ora e la durata (vista Agenda, 1° dicembre 2026): l'ora accanto al giorno, facoltativa, e la durata
 * solo quando c'è l'ora. Senza giorno l'ora non si dà.
 */
function CampiOrario({ a, pre }: { a: DettaglioAttivita['attivita']; pre: string }) {
  const azioni = useAzioniAttivita();
  const [ora, setOra] = useState(a.ora ?? '');
  useEffect(() => setOra(a.ora ?? ''), [a.ora]);
  const giorno = giornoDellAttivita(a);
  const salva = () => {
    const nuova = ora || null;
    if (nuova !== a.ora) void azioni.orario(a.id, { ora: nuova });
  };
  return (
    <>
      <Campo id={`${pre}-ora`} etichetta="Ora (facoltativa)">
        <input id={`${pre}-ora`} type="time" step={900} value={ora} disabled={!giorno}
          title={giorno ? undefined : 'L\'ora va con un giorno: scegli prima la data'}
          onChange={(e) => setOra(e.target.value)} onBlur={salva} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
      </Campo>
      {a.ora && (
        <Campo id={`${pre}-durata`} etichetta="Durata">
          <select id={`${pre}-durata`} value={a.durataMin ?? DURATA_PREDEFINITA} onChange={(e) => azioni.orario(a.id, { durataMin: Number(e.target.value) })}>
            {durateDelMenu(a.durataMin).map((d) => <option key={d} value={d}>{testoDurata(d)}</option>)}
          </select>
        </Campo>
      )}
    </>
  );
}

/** I campi del dettaglio. `dopo` chiude la finestra del dettaglio quando l'attività va altrove (Trasforma in scheda). */
export function CampiAttivita({ d, dopo }: { d: DettaglioAttivita; dopo?: () => void }) {
  const a = d.attivita;
  const azioni = useAzioniAttivita();
  const [trasforma, setTrasforma] = useState(false);
  const [sposta, setSposta] = useState(false);
  const aperta = a.stato === 'aperta';
  const pre = `dettaglio-${a.id}`;
  return (
    <div className="campi-attivita">
      <TestoCheSiSalva id={`${pre}-titolo`} etichetta="Titolo" valore={a.titolo} obbligatorio onSalva={(titolo) => azioni.modifica(a.id, { titolo })} />
      {(d.mail || d.collegamento?.riferimento || d.riunione) && <div className="campo largo"><BloccoMail d={d} dopo={dopo} /></div>}
      <TestoCheSiSalva id={`${pre}-note`} etichetta="Note" valore={a.note ?? ''} multiriga onSalva={(note) => azioni.modifica(a.id, { note: note || null })} />

      {a.stato === 'un_giorno' ? (
        <Campo id={`${pre}-riguarda`} etichetta="Riguardalo il">
          <input id={`${pre}-riguarda`} type="date" value={a.riguardaIl ?? ''}
            onChange={(e) => azioni.modifica(a.id, { riguardaIl: e.target.value || null })} />
        </Campo>
      ) : a.personaId ? <div className="campo largo"><BloccoDelega d={d} /></div> : (
      <Campo id={`${pre}-pianificata`} etichetta="Pianificato">
        <div className="campo-con-comandi">
          {/* Qui la data e l'ora si vedono insieme: cambiare la data tiene l'ora. */}
          <input id={`${pre}-pianificata`} type="date" value={a.pianificataIl ?? ''}
            onChange={(e) => azioni.modifica(a.id, { pianificataIl: e.target.value || null, ...(a.ora && e.target.value ? { ora: a.ora, durataMin: a.durataMin } : {}) })} />
          {aperta && (
            <>
              <button type="button" onClick={() => azioni.rinvia(a.id, d.domani)}>Domani</button>
              <PulsanteSceltaGiorno oggi={d.oggi} scorciatoie={d.scorciatoie} ferie={d.ferie} contesto={a.contesto}
                scadenza={a.scadenza} pianificataIl={a.pianificataIl} onScegli={(data) => azioni.rinvia(a.id, data)}
                onUnGiorno={() => azioni.unGiorno(a.id)} />
            </>
          )}
        </div>
      </Campo>
      )}
      {aperta && <CampiOrario a={a} pre={pre} />}
      <Campo id={`${pre}-scadenza`} etichetta="Scadenza">
        <input id={`${pre}-scadenza`} type="date" value={a.scadenza ?? ''}
          onChange={(e) => azioni.modifica(a.id, { scadenza: e.target.value || null })} />
      </Campo>

      {/* «Dove» (gerarchia, 1° dicembre 2026): il percorso completo e «Sposta…», che apre l'albero. */}
      <div className="campo largo campo-dove">
        <span className="etichetta" id={`${pre}-dove`}>Dove</span>
        <div className="campo-con-comandi">
          {a.percorso.length > 0 ? <Briciole pezzi={a.percorso} contesto={null} /> : <span className="nota">Da nessuna parte</span>}
          {!sposta && <button type="button" onClick={() => setSposta(true)} aria-describedby={`${pre}-dove`}>Sposta…</button>}
          {d.trasformabile && <button type="button" onClick={() => setTrasforma(true)}>Trasforma in attività…</button>}
        </div>
        {sposta && (
          <div className="campo-con-comandi">
            <SceltaDove id={`${pre}-sposta`} voci={d.dove} valore={chiaveDove(a)}
              onScegli={(v) => {
                setSposta(false);
                if (v.posto && v.chiave !== chiaveDove(a)) void azioni.modifica(a.id, v.posto);
              }} />
            <button type="button" onClick={() => setSposta(false)}>Annulla</button>
          </div>
        )}
      </div>
      {trasforma && <FinestraTrasformaInAttivita attivita={a} onChiudi={() => setTrasforma(false)} dopo={dopo} />}
    </div>
  );
}

/** «Metti in Prima di tutto» o «Togli da Prima di tutto», quando ha senso. */
function ComandoPrimaDiTutto({ d }: { d: DettaglioAttivita }) {
  const azioni = useAzioniAttivita();
  const a = d.attivita;
  if (a.stato !== 'aperta') return null;
  if (d.primaDiTutto.includes(a.id)) {
    return <button type="button" onClick={() => azioni.primaDiTutto(a.contesto, d.primaDiTutto.filter((x) => x !== a.id))}>Togli da Prima di tutto</button>;
  }
  // Si sceglie fra le attività di oggi: pianificate per oggi (o prima) o scadute.
  const diOggi = (a.pianificataIl !== null && a.pianificataIl <= d.oggi) || statoScadenza(a.scadenza, d.oggi) === 'scaduta';
  if (!diOggi || d.primaDiTutto.length >= POSTI_PRIMA_DI_TUTTO) return null;
  return <button type="button" onClick={() => azioni.primaDiTutto(a.contesto, [...d.primaDiTutto, a.id])}>Metti in Prima di tutto</button>;
}

/**
 * I comandi del dettaglio. `dopo` serve alla finestra, che si chiude dopo fatta o scartata. Nella
 * finestra «Segna come fatto» non è il pulsante primario: in basso a destra c'è «Chiudi» (`secondaria`).
 */
export function ComandiAttivita({ d, dopo, conScheda, secondaria }: { d: DettaglioAttivita; dopo?: () => void; conScheda?: boolean; secondaria?: boolean }) {
  const azioni = useAzioniAttivita();
  // La finestra aperta: «Delega…» o «Metti in attesa…», oppure nessuna.
  const [delega, setDelega] = useState<TipoAttesa | null>(null);
  const a = d.attivita;
  const primario = secondaria ? undefined : 'primario';
  if (a.stato === 'un_giorno') {
    return (
      <>
        <span className="piede-distruttiva">
          <button type="button" className="pericolo" onClick={async () => { dopo?.(); await azioni.scarta(a.id); }}>Scarta</button>
        </span>
        <span className="piede-info">In Un giorno</span>
        <button type="button" onClick={async () => { dopo?.(); await azioni.riapri(a.id); }}>Riattiva</button>
        <button type="button" className={primario} onClick={async () => { dopo?.(); await azioni.fatta(a.id); }}>Segna come fatto</button>
      </>
    );
  }
  if (a.stato !== 'aperta') {
    // In una scheda chiusa un'attività non si riapre: prima si riapre la scheda, dalla sua testata.
    const schedaChiusa = a.scheda?.stato === 'chiusa';
    return (
      <>
        <span className="piede-info">{a.stato === 'fatta' ? 'Fatto' : 'Scartato'}{schedaChiusa ? ', in un\'attività chiusa' : ''}</span>
        {!schedaChiusa && <button type="button" onClick={() => azioni.riapri(a.id)}>Riapri</button>}
      </>
    );
  }
  return (
    <>
      <span className="piede-distruttiva">
        <button type="button" className="pericolo" onClick={async () => { dopo?.(); await azioni.scarta(a.id); }}>Scarta</button>
      </span>
      {conScheda && a.scheda && <button type="button" onClick={() => { dopo?.(); apriScheda(a.scheda!.id, a.id); }}>Apri l'attività</button>}
      {a.personaId ? (
        <>
          <PulsanteSceltaGiorno etichetta="Sposta il sollecito" oggi={d.oggi} scorciatoie={d.scorciatoie} ferie={d.ferie} contesto={a.contesto}
            scadenza={a.scadenza} pianificataIl={a.sollecitoIl} onScegli={(data) => azioni.rinvia(a.id, data)} />
          <button type="button" onClick={() => setDelega(a.tipoAttesa)}>{PAROLE_ATTESA[a.tipoAttesa].modifica}</button>
          <button type="button" onClick={async () => { dopo?.(); await azioni.ripresaInCarico(a.id); }}>{PAROLE_ATTESA[a.tipoAttesa].togli}</button>
        </>
      ) : (
        <>
          <ComandoPrimaDiTutto d={d} />
          <button type="button" onClick={() => setDelega('risposta')}>{PAROLE_ATTESA.risposta.comando}</button>
          <button type="button" onClick={() => setDelega('delega')}>{PAROLE_ATTESA.delega.comando}</button>
        </>
      )}
      <button type="button" className={primario} onClick={async () => { dopo?.(); await azioni.fatta(a.id); }}>Segna come fatto</button>
      {delega && <FinestraDelega d={d} tipo={delega} onChiudi={() => setDelega(null)} />}
    </>
  );
}

/**
 * Il dettaglio in una finestra: da Oggi, da Tutte le attività, e sempre sull'iPhone. Accanto al
 * titolo la scheda e la sua Area, oppure l'Area, oppure niente. In basso a destra «Chiudi», il
 * pulsante primario: è il posto dell'«OK», e lì «Segna come fatto» veniva premuto per abitudine
 * (Fabrizio, 23 novembre 2026). I campi si salvano già uscendo dal campo, quindi «Chiudi» basta.
 */
export function FinestraDettaglio({ id, onChiudi }: { id: string; onChiudi: () => void }) {
  const d = useDettaglio(id);
  const sotto = d ? d.attivita.percorso.map((p) => p.nome).join(' › ') : '';
  return (
    <Finestra titolo={d?.attivita.titolo ?? 'Task'} sotto={sotto || undefined} onChiudi={onChiudi}
      azioni={d ? (
        <>
          <ComandiAttivita d={d} dopo={onChiudi} conScheda secondaria />
          <button type="button" className="primario" onClick={onChiudi}>Chiudi</button>
        </>
      ) : undefined}>
      {d ? <CampiAttivita d={d} dopo={onChiudi} /> : <p className="vuoto">Caricamento…</p>}
    </Finestra>
  );
}

/** Apre il dettaglio di un'attività in una finestra. */
export function useApriDettaglio() {
  const { apri, chiudi } = useFinestre();
  return (id: string) => apri(<FinestraDettaglio id={id} onChiudi={chiudi} />);
}
