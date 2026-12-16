// Una voce di Inbox con i suoi comandi: Crea task, Aggiungi a un'attività…, Fuori dalle attività, Un giorno,
// Scarta (per le voci tornate da Un giorno: Riattiva, Lascia in Un giorno, Scarta). La usano l'Inbox
// e, dal 28 novembre 2026, le cose da fare della riunione, così una voce di una riunione si smista
// anche da lì senza passare dall'Inbox. Dopo la creazione la voce sparisce, e `EsitoCreata` dice dove
// è finito il task, con «Apri il task». Nel codice il task è ancora un'«attività» e l'attività una «scheda».
//
// Dal 3 dicembre 2026 «Aggiungi a un'attività…» ha anche «+ Nuova attività»: l'attività nasce con il
// task, nell'Area e nel progetto scelti. Un task fuori dalle attività va anche in un progetto.

import { useState } from 'react';
import { progettiDellaBarra, quanteSchedeDellaBarra, schedeDellaBarra, type AttivitaCreata, type Contesto, type Data } from '@todo/dominio';
import { scrivi, type RigaVoce, type VistaBarra } from '../../api';
import { useDati, useModifica } from '../../dati';
import { apriScheda } from '../../navigazione';
import { coloreNuovaScheda } from '../coloriDato';
import { Campo } from '../comuni/Campo';
import { Finestra } from '../comuni/Finestra';
import { EtichettaPercorso } from '../comuni/Percorso';
import { useFinestre } from '../finestre';
import { useApriDettaglio } from '../attivita/Dettaglio';
import { ComandiMail } from '../attivita/Mail';
import { dataBreve, giornoEOra, quando as quandoGiorno } from '../formatoData';
import { useOrologio } from '../orologio';

type Aree = Array<{ id: string; nome: string }>;

const FONTI = { outlook: 'Outlook', gmail: 'Gmail', appunto: 'Appunto', riguarda: 'Da riguardare', claude: 'Claude' } as const;

/**
 * Dove è finita l'attività appena creata: «Attività creata. «Titolo» è nella scheda «Offerta Nimbo»,
 * per oggi.»
 */
export function doveCreata(c: AttivitaCreata, oggi: Data, domani: Data): string {
  const luogo = c.progetto ? ` nel progetto «${c.progetto}»` : c.area ? ` nell'Area «${c.area}»` : '';
  const giorno = c.unGiorno ? 'in Un giorno' : c.pianificataIl === null ? 'senza data' : `per ${quandoGiorno(c.pianificataIl, oggi, domani)}`;
  if (c.schedaNuova) return `Attività «${c.scheda}» creata${luogo}, con il task «${c.titolo}» ${giorno}.`;
  if (c.unGiorno) return `Task creato. «${c.titolo}» è in Un giorno.`;
  const dove = c.scheda ? ` nell'attività «${c.scheda}»,` : luogo ? `${luogo},` : '';
  return `Task creato. «${c.titolo}» è${dove} ${giorno}.`;
}

type Scelta = Parameters<typeof scrivi.accettaVoce>[1];

/** Il valore di «+ Nuova attività» nel menu Attività. */
const NUOVA = 'nuova';

/** Il progetto della riunione da cui viene la voce: le cose decise al SAL restano nel suo progetto. */
export type ProgettoRiunione = { id: string; areaId: string } | null;

/**
 * «Aggiungi a un'attività…»: l'attività, il titolo, il giorno e la scadenza del task che nasce.
 * L'attività è una di quelle attive (anche dentro i progetti), «Nessuna» o «+ Nuova attività». Per
 * «Nessuna» e per un'attività nuova ci sono anche Area e Progetto: l'Area parte da quella proposta, il
 * progetto da quello della riunione, se sta nella stessa Area. Un'attività nuova ha anche il nome.
 */
function FinestraAltraScheda({ v, contesto, oggi, aree, progettoRiunione, onCrea, onChiudi }: {
  v: RigaVoce; contesto: Contesto; oggi: string; aree: Aree; progettoRiunione: ProgettoRiunione; onCrea: (scelta: Scelta) => void; onChiudi: () => void;
}) {
  const barra = useDati<VistaBarra>(`/viste/barra?contesto=${contesto}`).dati;
  const areaProposta = v.proposta.area?.id ?? '';
  const [schedaId, setSchedaId] = useState(v.proposta.scheda?.id ?? '');
  const [nome, setNome] = useState(v.oggetto ?? '');
  const [areaId, setAreaId] = useState(areaProposta);
  const [progettoId, setProgettoId] = useState(progettoRiunione && progettoRiunione.areaId === areaProposta ? progettoRiunione.id : '');
  const [titolo, setTitolo] = useState(v.propostaTitolo ?? v.oggetto ?? v.richiesta);
  const [pianificata, setPianificata] = useState(v.propostaPianificata ?? oggi);
  const [scadenza, setScadenza] = useState(v.propostaScadenza ?? '');
  const [errore, setErrore] = useState<string | null>(null);
  const nuova = schedaId === NUOVA;
  const conDove = nuova || !schedaId;
  const progetti = progettiDellaBarra(barra).filter((p) => p.areaId === areaId);
  // Il progetto vale solo se è dell'Area scelta: cambiando l'Area si perde.
  const progetto = !barra ? progettoId : progetti.some((p) => p.id === progettoId) ? progettoId : '';
  function crea() {
    if (nuova && !nome.trim()) {
      setErrore('Scrivi il nome dell\'attività.');
      document.getElementById(`voce-${v.id}-nome`)?.focus();
      return;
    }
    onChiudi();
    const dove = { areaId: areaId || null, progettoId: (areaId && progetto) || null };
    const attivita: Scelta = nuova
      ? { nuovaScheda: { titolo: nome.trim(), colore: coloreNuovaScheda(quanteSchedeDellaBarra(barra)) }, ...dove }
      : schedaId ? { schedaId } : { schedaId: null, ...dove };
    onCrea({ ...attivita, titolo, pianificataIl: pianificata || null, scadenza: scadenza || null });
  }
  const inCorso = barra?.inCorso ?? [];
  return (
    <Finestra titolo="Aggiungi a un'attività" sotto={v.oggetto ?? FONTI[v.fonte]} formato="S" onChiudi={onChiudi}
      azioni={<><button type="button" onClick={onChiudi}>Annulla</button><button type="button" className="primario" onClick={crea}>{nuova ? 'Crea attività e task' : 'Crea task'}</button></>}>
      <div className="campi-attivita">
        <Campo id={`voce-${v.id}-scheda`} etichetta="Attività">
          <select id={`voce-${v.id}-scheda`} value={schedaId} onChange={(e) => { setSchedaId(e.target.value); setErrore(null); }}>
            <option value="">Nessuna</option>
            <option value={NUOVA}>+ Nuova attività</option>
            {inCorso.length > 0 && (
              <optgroup label="In corso">
                {inCorso.map((s) => <option key={s.id} value={s.id}>{s.titolo}</option>)}
              </optgroup>
            )}
            {schedeDellaBarra(barra).map((g) => {
              const altre = g.schede.filter((s) => !s.inCorso);
              return altre.length === 0 ? null : (
                <optgroup key={g.area?.id ?? 'senza-area'} label={g.area?.nome ?? 'Senza Area'}>
                  {altre.map((s) => <option key={s.id} value={s.id}>{s.progetto ? `${s.progetto} › ${s.titolo}` : s.titolo}</option>)}
                </optgroup>
              );
            })}
          </select>
        </Campo>
        {nuova && (
          <Campo id={`voce-${v.id}-nome`} etichetta="Nome dell'attività" errore={errore}>
            <input id={`voce-${v.id}-nome`} value={nome} onChange={(e) => { setNome(e.target.value); setErrore(null); }} />
          </Campo>
        )}
        {conDove && (
          <Campo id={`voce-${v.id}-area`} etichetta="Area">
            <select id={`voce-${v.id}-area`} value={areaId} onChange={(e) => setAreaId(e.target.value)}>
              <option value="">Nessuna</option>
              {aree.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
            </select>
          </Campo>
        )}
        {conDove && progetti.length > 0 && (
          <Campo id={`voce-${v.id}-progetto`} etichetta="Progetto">
            <select id={`voce-${v.id}-progetto`} value={progetto} onChange={(e) => setProgettoId(e.target.value)}>
              <option value="">Nessuno</option>
              {progetti.map((p) => <option key={p.id} value={p.id}>{p.cartella ? `${p.cartella} › ${p.nome}` : p.nome}</option>)}
            </select>
          </Campo>
        )}
        <Campo id={`voce-${v.id}-titolo`} etichetta="Task">
          <input id={`voce-${v.id}-titolo`} value={titolo} onChange={(e) => setTitolo(e.target.value)} />
        </Campo>
        <Campo id={`voce-${v.id}-pianificata`} etichetta="Pianificato">
          <input id={`voce-${v.id}-pianificata`} type="date" value={pianificata} onChange={(e) => setPianificata(e.target.value)} />
        </Campo>
        <Campo id={`voce-${v.id}-scadenza`} etichetta="Scadenza">
          <input id={`voce-${v.id}-scadenza`} type="date" value={scadenza} onChange={(e) => setScadenza(e.target.value)} />
        </Campo>
      </div>
    </Finestra>
  );
}

export function Voce({ v, contesto, oggi, aree, onCreata, nelGruppo, progettoRiunione = null }: {
  v: RigaVoce; contesto: Contesto; oggi: string; aree: Aree; onCreata: (c: AttivitaCreata | null) => void;
  /** Dentro il gruppo di una riunione: senza il riquadro, che è quello del gruppo. */
  nelGruppo?: boolean;
  /** Il progetto della riunione da cui viene la voce, con la sua Area. */
  progettoRiunione?: ProgettoRiunione;
}) {
  const modifica = useModifica();
  const adesso = useOrologio()();
  const { apri, chiudi } = useFinestre();
  const accetta = async (scelta?: Scelta) => {
    const r = await modifica(() => scrivi.accettaVoce(v.id, scelta));
    if (r) onCreata(r.creata);
  };
  const scarta = () => modifica(() => scrivi.scartaVoce(v.id));
  const quando = v.dataMail ?? v.creataAt;
  // Per una voce di Claude «Da:» è chi ha chiesto la cosa; se Claude non lo sa, Claude stesso.
  const mittente = [v.mittenteNome, v.mittenteEmail ? `<${v.mittenteEmail}>` : null].filter(Boolean).join(' ');
  const da = v.fonte === 'appunto'
    ? `tu${v.dispositivo ? `, da ${v.dispositivo}` : ''}`
    : v.fonte === 'riguarda'
      ? 'Un giorno'
      : v.fonte === 'claude' ? (mittente || 'Claude') : mittente;
  const titoloProposto = v.propostaTitolo && v.propostaTitolo !== v.oggetto ? v.propostaTitolo : null;

  return (
    <article className={nelGruppo ? 'voce-inbox nel-gruppo' : 'sezione voce-inbox'} aria-label={v.oggetto || v.richiesta}>
      <div className="voce-corpo">
        <div className="voce-testa">
          <div className="meta">
            <span className="b info">{FONTI[v.fonte]}</span>
            {v.tipo === 'da_rispondere' && <span className="b info">da rispondere</span>}
            {v.tipo === 'da_fare' && <span className="b acc">da fare</span>}
            <span>{giornoEOra(quando, adesso)}</span>
            {v.motivo && <span className="motivo">{v.motivo}</span>}
          </div>
          <ComandiMail riferimento={v.riferimento} casella={v.casella} compatto cosa={v.fonte === 'claude' ? 'documento' : 'mail'} />
        </div>
        <div className="voce-intestazione">
          <div><b>Da:</b> {da}</div>
          {/* Una voce di Claude senza oggetto (per esempio di una riunione, che ha la sua testata) non ha la riga. */}
          {v.fonte !== 'riguarda' && (v.oggetto || v.fonte !== 'claude') && <div><b>Oggetto:</b> {v.oggetto ?? ''}</div>}
        </div>
        <div className="citazione">«{v.richiesta}»</div>
        <div className="voce-piede">
          <div className="meta">
            {v.rientro ? <span>Proposta: torna fra {v.rientro.tipo === 'scheda' ? 'le attività attive' : 'i task aperti'}</span> : (
              <>
                {(v.proposta.scheda || v.proposta.area || titoloProposto || v.propostaScadenza || v.propostaPianificata) && 'Proposta:'}
                <EtichettaPercorso pezzi={v.proposta.percorso ?? []} />
                {titoloProposto && <span>nuovo task: «{titoloProposto}»</span>}
                {v.propostaScadenza && <span className="b avv">scadenza proposta {dataBreve(v.propostaScadenza)}</span>}
                {v.propostaPianificata && <span>pianificato {v.propostaPianificata === oggi ? 'oggi' : dataBreve(v.propostaPianificata)}</span>}
              </>
            )}
          </div>
          <div className="riga-comandi voce-comandi">
            {v.rientro ? (
              <>
                <button type="button" className="primario" onClick={() => accetta()}>Riattiva</button>
                <button type="button" onClick={() => accetta({ unGiorno: true })}>Lascia in Un giorno</button>
                <button type="button" onClick={scarta}>Scarta</button>
              </>
            ) : (
              <>
                <button type="button" className="primario" onClick={() => accetta()}>Crea task</button>
                <button type="button" onClick={() => apri(<FinestraAltraScheda v={v} contesto={contesto} oggi={oggi} aree={aree} progettoRiunione={progettoRiunione} onCrea={(s) => void accetta(s)} onChiudi={chiudi} />)}>Aggiungi a un'attività…</button>
                <button type="button" onClick={() => accetta({ schedaId: null })}>Fuori dalle attività</button>
                <button type="button" onClick={() => accetta({ unGiorno: true })}>Un giorno</button>
                <button type="button" onClick={scarta}>Scarta</button>
              </>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

/** Dove è finita l'attività appena creata, con «Apri l'attività» e la ✕ che chiude la riga. */
export function EsitoCreata({ c, oggi, domani, onChiudi }: { c: AttivitaCreata; oggi: Data; domani: Data; onChiudi: () => void }) {
  const apriDettaglio = useApriDettaglio();
  return (
    <div className="esito-inbox" role="status">
      <span>{doveCreata(c, oggi, domani)}</span>
      {c.schedaNuova && c.schedaId && <button type="button" onClick={() => apriScheda(c.schedaId!)}>Apri l'attività</button>}
      <button type="button" onClick={() => apriDettaglio(c.id)}>Apri il task</button>
      <button type="button" className="modale-chiudi" onClick={onChiudi} aria-label="Chiudi l'avviso">✕</button>
    </div>
  );
}
