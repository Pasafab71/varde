// Le finestre delle schede: proposta di chiusura, conferma dell'eliminazione, nuova scheda (anche da
// modello), modifica, colore, salva come modello, trasforma un'attività in scheda, rinomina un'Area.
//
// Le attività di una scheda nell'interfaccia si chiamano «task» (decisione di Fabrizio del 24/11/2026,
// al posto di «passo»). Nel codice e nell'API restano i «passi».

import { useState } from 'react';
import { applicaSegnaposti, etichettaSegnaposto, progettiDellaBarra, quanteSchedeDellaBarra, segnapostiDi, type Data } from '@todo/dominio';
import { percorsoModelli, scrivi, type ElencoModelli, type VistaBarra } from '../../api';
import { comeErroreApi, useAggiorna, useDati, useModifica } from '../../dati';
import { apriArea, apriScheda, naviga } from '../../navigazione';
import { COLORI, coloreNuovaScheda } from '../coloriDato';
import { Campo } from '../comuni/Campo';
import { Finestra } from '../comuni/Finestra';
import { useContesto } from '../contesto';

/**
 * La proposta di chiusura, all'ultima attività fatta. L'app propone e non chiude da sola, perché
 * spesso si aggiunge un task all'ultimo momento.
 */
export function FinestraChiusura({ scheda, onChiudi }: { scheda: { id: string; titolo: string }; onChiudi: () => void }) {
  const modifica = useModifica();
  return (
    <Finestra titolo="Chiudere l'attività?" formato="S" onChiudi={onChiudi}
      azioni={
        <>
          <button type="button" onClick={onChiudi}>Lascia aperta</button>
          <button type="button" className="primario" onClick={async () => { onChiudi(); await modifica(() => scrivi.chiudiScheda(scheda.id)); }}>
            Chiudi l'attività
          </button>
        </>
      }>
      <p>Tutti i task di «{scheda.titolo}» sono fatti. Chiudendola, l'attività passa fra le chiuse, in fondo alla barra laterale, e si può riaprire.</p>
    </Finestra>
  );
}

/** Cosa si perde eliminando una scheda, con i numeri: «… e i suoi 6 task. Fra questi, 2 sono ancora da fare. …». */
function testoElimina(titolo: string, task: number, daFare: number): string {
  if (task === 0) return `L'attività «${titolo}» non ha task. Eliminandola, sparisce da Varde. Non si può annullare.`;
  const frasi = [`Si cancellano l'attività «${titolo}» e ${task === 1 ? 'il suo task' : `i suoi ${task} task`}.`];
  if (daFare === 1) frasi.push(task === 1 ? 'È ancora da fare.' : 'Fra questi, uno è ancora da fare.');
  else if (daFare > 1) frasi.push(`Fra questi, ${daFare} sono ancora da fare.`);
  frasi.push('Con i task si cancellano anche le loro date, le note e le deleghe. Non si può annullare.');
  return frasi.join(' ');
}

/**
 * «Elimina…» della scheda: cancella davvero la scheda e tutti i suoi task, con le loro date, note e
 * deleghe. La finestra dice cosa si perde, con i numeri (design.md §9). Dopo, Varde apre l'Area della
 * scheda, o Oggi se la scheda non ha un'Area, al posto della pagina che non esiste più.
 */
export function FinestraEliminaScheda({ scheda, task, daFare, areaId, onChiudi }: {
  scheda: { id: string; titolo: string };
  /** Tutti i task della scheda, anche fatti e scartati. */
  task: number;
  /** Quelli ancora aperti o in un giorno. */
  daFare: number;
  areaId: string | null;
  onChiudi: () => void;
}) {
  const modifica = useModifica();
  async function elimina() {
    onChiudi();
    await modifica(async () => {
      const esito = await scrivi.eliminaScheda(scheda.id);
      // Si lascia la pagina prima che i dati si ricarichino: la scheda non c'è più.
      if (areaId) apriArea(areaId, true);
      else naviga('oggi', true);
      return esito;
    });
  }
  return (
    <Finestra titolo="Elimina l'attività" sotto={scheda.titolo} formato="S" onChiudi={onChiudi}
      azioni={
        <>
          <button type="button" onClick={onChiudi}>Annulla</button>
          <button type="button" className="distruttivo" onClick={elimina}>Elimina l'attività</button>
        </>
      }>
      <p>{testoElimina(scheda.titolo, task, daFare)}</p>
    </Finestra>
  );
}

/** I progetti attivi dell'Area scritta nel campo Area (per nome, senza badare alle maiuscole). */
function progettiDellArea(nomeArea: string, aree: Array<{ id: string; nome: string }>, progetti: Array<{ id: string; nome: string; areaId: string }>) {
  const area = aree.find((a) => a.nome.toLowerCase() === nomeArea.trim().toLowerCase());
  return area ? progetti.filter((p) => p.areaId === area.id) : [];
}

/**
 * Il campo Progetto, dopo l'Area: i progetti attivi di quell'Area e «Nessuno». Si vede solo se l'Area
 * ha almeno un progetto. `avviso` è la riga sotto il campo quando il cambio d'Area ha tolto il progetto.
 */
function CampoProgetto({ id, valore, onChange, progetti, avviso }: {
  id: string; valore: string; onChange: (v: string) => void; progetti: Array<{ id: string; nome: string }>; avviso?: string | null;
}) {
  if (progetti.length === 0 && !avviso) return null;
  return (
    <Campo id={id} etichetta="Progetto">
      {progetti.length > 0 ? (
        <select id={id} value={valore} onChange={(e) => onChange(e.target.value)}>
          <option value="">Nessuno</option>
          {progetti.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>
      ) : <select id={id} value="" disabled><option value="">Nessuno</option></select>}
      {avviso && <p className="nota avviso-campo" role="status">{avviso}</p>}
    </Campo>
  );
}

/** Il campo Area: si sceglie fra quelle che ci sono, o si scrive un nome nuovo per crearla. */
function CampoArea({ id, valore, onChange, aree }: { id: string; valore: string; onChange: (v: string) => void; aree: Array<{ id: string; nome: string }> }) {
  return (
    <Campo id={id} etichetta="Area">
      <input id={id} list={`${id}-elenco`} value={valore} placeholder="Nessuna, oppure scrivi un nome nuovo" onChange={(e) => onChange(e.target.value)} />
      <datalist id={`${id}-elenco`}>
        {aree.map((a) => <option key={a.id} value={a.nome} />)}
      </datalist>
    </Campo>
  );
}

/**
 * «+ Nuova scheda»: titolo, Area e scadenza facoltativa. Se il contesto ha dei modelli si può partire
 * da uno: allora si chiedono solo i valori dei segnaposto, l'Area e la scadenza.
 */
export function FinestraNuovaScheda({ areaIniziale = '', progettoIniziale = '', onChiudi }: { areaIniziale?: string; progettoIniziale?: string; onChiudi: () => void }) {
  const { contesto } = useContesto();
  const modifica = useModifica();
  const barra = useDati<VistaBarra>(`/viste/barra?contesto=${contesto}`).dati;
  const modelli = useDati<ElencoModelli>(percorsoModelli(contesto)).dati ?? [];
  const [modelloId, setModelloId] = useState('');
  const [valori, setValori] = useState<Record<string, string>>({});
  const [titolo, setTitolo] = useState('');
  const [area, setArea] = useState(areaIniziale);
  const [progettoId, setProgettoId] = useState(progettoIniziale);
  const [scadenza, setScadenza] = useState('');
  const [errore, setErrore] = useState<string | null>(null);
  const quante = quanteSchedeDellaBarra(barra);
  const progetti = progettiDellArea(area, barra?.aree ?? [], progettiDellaBarra(barra));
  // Il progetto vale solo se è dell'Area scritta: cambiando l'Area si perde.
  const progetto = progetti.some((p) => p.id === progettoId) ? progettoId : '';
  const modello = modelli.find((m) => m.id === modelloId) ?? null;
  const segnaposti = modello ? segnapostiDi([modello.titoloModello, ...modello.passi.map((p) => p.titolo)]) : [];

  async function crea() {
    const colore = coloreNuovaScheda(quante);
    if (modello) {
      const mancante = segnaposti.find((n) => !valori[n]?.trim());
      if (mancante) {
        setErrore(`Scrivi il valore di «${etichettaSegnaposto(mancante)}».`);
        return;
      }
      const esito = await modifica(() => scrivi.daModello({ modelloId: modello.id, valori, area: area.trim() || null, progettoId: progetto || null, scadenza: (scadenza || null) as Data | null, colore }));
      if (esito) { onChiudi(); apriScheda(esito.id); }
      return;
    }
    if (!titolo.trim()) {
      setErrore('Il titolo è obbligatorio.');
      document.getElementById('nuova-scheda-titolo')?.focus();
      return;
    }
    const esito = await modifica(() => scrivi.nuovaScheda({
      contesto, titolo: titolo.trim(), area: area.trim() || null, progettoId: progetto || null, scadenza: (scadenza || null) as Data | null, colore,
    }));
    if (esito) {
      onChiudi();
      apriScheda(esito.id);
    }
  }

  return (
    <Finestra titolo="Nuova attività" sotto={contesto === 'lavoro' ? 'Lavoro' : 'Personale'} formato="S" onChiudi={onChiudi}
      modificato={Boolean(titolo || area !== areaIniziale || scadenza || modelloId)} perdita="L'attività non ancora creata va persa."
      distruttiva={modello ? <button type="button" className="pericolo" onClick={async () => { await modifica(() => scrivi.eliminaModello(modello.id)); setModelloId(''); }}>Elimina il modello</button> : undefined}
      azioni={<><button type="button" onClick={onChiudi}>Annulla</button><button type="button" className="primario" onClick={crea}>Crea l'attività</button></>}>
      <form className="campi-attivita" onSubmit={(e) => { e.preventDefault(); void crea(); }}>
        {modelli.length > 0 && (
          <Campo id="nuova-scheda-modello" etichetta="Parti da">
            <select id="nuova-scheda-modello" value={modelloId} onChange={(e) => { setModelloId(e.target.value); setErrore(null); }}>
              <option value="">Un'attività vuota</option>
              {modelli.map((m) => <option key={m.id} value={m.id}>Il modello «{m.nome}»</option>)}
            </select>
          </Campo>
        )}
        {modello ? (
          <>
            {segnaposti.map((n, i) => (
              <Campo key={n} id={`nuova-scheda-segnaposto-${i}`} etichetta={etichettaSegnaposto(n)} errore={i === 0 ? errore : null}>
                {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
                <input id={`nuova-scheda-segnaposto-${i}`} autoFocus={i === 0} value={valori[n] ?? ''}
                  onChange={(e) => { setValori({ ...valori, [n]: e.target.value }); setErrore(null); }} />
              </Campo>
            ))}
            <p className="nota">
              L'attività si chiamerà «{applicaSegnaposti(modello.titoloModello, valori)}», con {modello.passi.length} task.
            </p>
          </>
        ) : (
          <>
            <Campo id="nuova-scheda-titolo" etichetta="Titolo" errore={errore}>
              {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
              <input id="nuova-scheda-titolo" autoFocus value={titolo} onChange={(e) => { setTitolo(e.target.value); setErrore(null); }} />
            </Campo>
          </>
        )}
        <CampoArea id="nuova-scheda-area" valore={area} onChange={setArea} aree={barra?.aree ?? []} />
        <CampoProgetto id="nuova-scheda-progetto" valore={progetto} onChange={setProgettoId} progetti={progetti} />
        <Campo id="nuova-scheda-scadenza" etichetta="Scadenza (facoltativa)">
          <input id="nuova-scheda-scadenza" type="date" value={scadenza} onChange={(e) => setScadenza(e.target.value)} />
        </Campo>
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Finestra>
  );
}

/**
 * «Salva come modello»: il nome, il titolo con i segnaposto e i task, uno per riga. Si propongono
 * il titolo e i task della scheda: basta sostituire, per esempio, il nome del cliente con {cliente}.
 */
export function FinestraSalvaModello({ scheda, passi, onChiudi }: { scheda: { id: string; titolo: string }; passi: string[]; onChiudi: () => void }) {
  const modifica = useModifica();
  const [nome, setNome] = useState(scheda.titolo);
  const [titoloModello, setTitoloModello] = useState(scheda.titolo);
  const [testoPassi, setTestoPassi] = useState(passi.join('\n'));
  const [errore, setErrore] = useState<string | null>(null);
  async function salva() {
    if (!nome.trim() || !titoloModello.trim()) {
      setErrore('Il nome e il titolo sono obbligatori.');
      return;
    }
    const esito = await modifica(() => scrivi.salvaModello(scheda.id, { nome: nome.trim(), titoloModello: titoloModello.trim(), passi: testoPassi.split('\n') }));
    if (esito) onChiudi();
  }
  return (
    <Finestra titolo="Salva come modello" sotto={scheda.titolo} formato="S" onChiudi={onChiudi}
      azioni={<><button type="button" onClick={onChiudi}>Annulla</button><button type="button" className="primario" onClick={salva}>Salva il modello</button></>}>
      <div className="campi-attivita">
        <Campo id="modello-nome" etichetta="Nome del modello" errore={errore}>
          {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
          <input id="modello-nome" autoFocus value={nome} onChange={(e) => { setNome(e.target.value); setErrore(null); }} />
        </Campo>
        <Campo id="modello-titolo" etichetta="Titolo delle attività nuove">
          <input id="modello-titolo" value={titoloModello} onChange={(e) => setTitoloModello(e.target.value)} />
        </Campo>
        <Campo id="modello-passi" etichetta="Task, uno per riga" largo>
          <textarea id="modello-passi" rows={Math.min(12, Math.max(4, passi.length + 1))} value={testoPassi} onChange={(e) => setTestoPassi(e.target.value)} />
        </Campo>
        <p className="nota">Scrivi fra graffe le parti che cambiano, per esempio «Offerta {'{cliente}'}». Creando un'attività da questo modello, Varde chiede solo quei valori.</p>
      </div>
    </Finestra>
  );
}

/**
 * «Modifica…» della scheda: titolo, Area, progetto e scadenza. Cambiando l'Area, se il progetto non è
 * di quell'Area il campo Progetto si svuota, e una riga sotto il campo lo dice.
 */
export function FinestraModificaScheda({ scheda, area, aree, progetto, progetti = [], onChiudi }: {
  scheda: { id: string; titolo: string; scadenza: Data | null; colore: string };
  area: { nome: string } | null;
  aree: Array<{ id: string; nome: string }>;
  progetto?: { id: string; nome: string } | null;
  progetti?: Array<{ id: string; nome: string; areaId: string }>;
  onChiudi: () => void;
}) {
  const modifica = useModifica();
  const [titolo, setTitolo] = useState(scheda.titolo);
  const [nomeArea, setNomeArea] = useState(area?.nome ?? '');
  const [progettoId, setProgettoId] = useState(progetto?.id ?? '');
  const [scadenza, setScadenza] = useState(scheda.scadenza ?? '');
  const [colore, setColore] = useState(scheda.colore);
  const [errore, setErrore] = useState<string | null>(null);
  const progettiArea = progettiDellArea(nomeArea, aree, progetti);
  const valido = progettiArea.some((p) => p.id === progettoId) ? progettoId : '';
  // Il progetto di prima non è dell'Area nuova: il campo si svuota, e la riga lo dice.
  const tolto = progetto && progettoId === progetto.id && !valido
    ? `«${progetto.nome}» non è di ${nomeArea.trim() ? `«${nomeArea.trim()}»` : 'nessuna Area'}: l'attività esce dal progetto.`
    : null;
  const cambiato = titolo !== scheda.titolo || nomeArea !== (area?.nome ?? '') || scadenza !== (scheda.scadenza ?? '') || valido !== (progetto?.id ?? '') || colore !== scheda.colore;

  async function salva() {
    if (!titolo.trim()) {
      setErrore('Il titolo è obbligatorio.');
      return;
    }
    const esito = await modifica(() => scrivi.modificaScheda(scheda.id, {
      titolo: titolo.trim(), area: nomeArea.trim() || null, progettoId: valido || null, scadenza: scadenza || null,
      ...(colore !== scheda.colore ? { colore } : {}),
    }));
    if (esito) onChiudi();
  }

  return (
    <Finestra titolo="Modifica l'attività" sotto={scheda.titolo} formato="S" onChiudi={onChiudi} modificato={cambiato}
      azioni={<><button type="button" onClick={onChiudi}>Annulla</button><button type="button" className="primario" onClick={salva}>Salva</button></>}>
      <form className="campi-attivita" onSubmit={(e) => { e.preventDefault(); void salva(); }}>
        <Campo id="modifica-scheda-titolo" etichetta="Titolo" errore={errore}>
          <input id="modifica-scheda-titolo" value={titolo} onChange={(e) => { setTitolo(e.target.value); setErrore(null); }} />
        </Campo>
        <CampoArea id="modifica-scheda-area" valore={nomeArea} onChange={setNomeArea} aree={aree} />
        <CampoProgetto id="modifica-scheda-progetto" valore={valido} onChange={setProgettoId} progetti={progettiArea} avviso={tolto} />
        <Campo id="modifica-scheda-scadenza" etichetta="Scadenza">
          <input id="modifica-scheda-scadenza" type="date" value={scadenza} onChange={(e) => setScadenza(e.target.value)} />
        </Campo>
        <div className="campo largo">
          <span className="etichetta">Colore</span>
          <Tavolozza attuale={colore} onScegli={setColore} />
          <p className="nota">Si vede nel pallino della barra laterale, nella striscia In corso e nelle etichette dei task.</p>
        </div>
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Finestra>
  );
}

/** La tavolozza: un tassello per colore, quello attuale segnato. Il nome compare anche al passaggio. */
export function Tavolozza({ attuale, onScegli }: { attuale: string; onScegli: (colore: string) => void }) {
  return (
    <div className="tavolozza" role="group" aria-label="Colori">
      {COLORI.map(({ colore: c, nome }) => (
        <button key={c} type="button" className="tassello" style={{ background: c }} aria-label={nome} title={nome}
          aria-pressed={c === attuale.toLowerCase()} onClick={() => onScegli(c)} />
      ))}
    </div>
  );
}

/**
 * «Colore» di un'Area (dal 27 novembre 2026): la stessa tavolozza delle schede. Il colore dell'Area si
 * vede nella pagina Riunioni, nella barra delle righe e nei pallini dei filtri.
 */
export function FinestraColoreArea({ area, onChiudi }: { area: { id: string; nome: string; colore: string }; onChiudi: () => void }) {
  const modifica = useModifica();
  return (
    <Finestra titolo="Colore dell'Area" sotto={area.nome} formato="S" onChiudi={onChiudi}>
      <Tavolozza attuale={area.colore} onScegli={async (c) => { onChiudi(); await modifica(() => scrivi.coloreArea(area.id, c)); }} />
      <p className="nota">Il colore dell'Area si vede nella pagina Riunioni: la barra a sinistra delle righe e il pallino del suo pulsante.</p>
    </Finestra>
  );
}

/** «Rinomina…» di un'Area, dalla vista Aree. Il nome non può essere vuoto né uguale a quello di un'altra Area. */
export function FinestraRinominaArea({ area, onChiudi }: { area: { id: string; nome: string }; onChiudi: () => void }) {
  const [nome, setNome] = useState(area.nome);
  const [errore, setErrore] = useState<string | null>(null);
  const { aggiorna } = useAggiorna();
  async function salva() {
    const pulito = nome.trim();
    if (!pulito) {
      setErrore('Il nome dell\'Area non può restare vuoto.');
      return;
    }
    if (pulito === area.nome) { onChiudi(); return; }
    try {
      await scrivi.rinominaArea(area.id, pulito);
      aggiorna();
      onChiudi();
    } catch (e) {
      const err = comeErroreApi(e);
      // Senza rete la modifica è in coda e partirà da sola: la banda in cima lo dice.
      if (err.tipo === 'in-coda') { onChiudi(); return; }
      // Il conflitto (un'altra Area con lo stesso nome) si mostra accanto al campo.
      setErrore(err.message);
    }
  }
  return (
    <Finestra titolo="Rinomina l'Area" sotto={area.nome} formato="S" onChiudi={onChiudi} modificato={nome !== area.nome}
      azioni={<><button type="button" onClick={onChiudi}>Annulla</button><button type="button" className="primario" onClick={salva}>Salva</button></>}>
      <form className="campi-attivita" onSubmit={(e) => { e.preventDefault(); void salva(); }}>
        <Campo id="rinomina-area" etichetta="Nome" errore={errore}>
          {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
          <input id="rinomina-area" autoFocus value={nome} onChange={(e) => { setNome(e.target.value); setErrore(null); }} />
        </Campo>
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Finestra>
  );
}
