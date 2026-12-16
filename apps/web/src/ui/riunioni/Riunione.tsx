// Il dettaglio di una riunione (specifica del 27 novembre 2026, bozza progetti-riunioni.html, schermata 3;
// dalla 0.10.1 sta a destra dell'elenco della pagina Riunioni, bozza riunioni-v2.html).
//
// In testata il percorso: contesto › Area › cartella › progetto (cliccabili, gerarchia del 1° dicembre 2026), il titolo corto (senza i temi fra parentesi, che
// diventano chip sotto la data), data, ora, durata e fonte, i comandi «Modifica…» ed «Elimina…»; poi la
// serie, con ‹ precedente e successiva ›, e i partecipanti. Sotto tre schede: Minuta (si apre qui),
// Resoconto, Cose da fare. Dal 1° dicembre 2026 «Copia il percorso della trascrizione» non c'è più: il
// percorso resta nei dati e nell'API, non si mostra.
//
// - Resoconto: l'HTML del resoconto, già pulito dal server, largo al massimo 760 px.
// - Minuta: «Copia per la mail» (HTML e testo semplice negli appunti, così si incolla in Outlook già
//   impaginata), «Segna come inviata» (poi «Inviata il … · Annulla») e «Modifica», che la rende
//   modificabile sul posto con grassetto, elenchi e titoli.
// - Cose da fare: nate da questa riunione, ancora da smistare in Inbox, ancora aperte dalla precedente
//   della serie. Le sezioni vuote non si vedono. Dal 28 novembre 2026 le voci ancora da smistare sono
//   quelle dell'Inbox, con gli stessi comandi: creata l'attività, la voce passa fra le nate e una riga
//   in cima dice dove è finita, con «Apri l'attività». «Vai all'Inbox» resta in fondo alla sezione.
//
// La prima lettura della pagina segna la riunione aperta: esce da «Riunioni nuove».

import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { giornoDi, testoSemplice, type AttivitaCreata, type FonteRiunione } from '@todo/dominio';
import { scrivi, type RigaAttivita, type VistaRiunione } from '../../api';
import { useDati, useModifica } from '../../dati';
import { apriRiunione, naviga, percorsoRiunione, VISTE } from '../../navigazione';
import { useAzioniAttivita } from '../attivita/azioni';
import { useApriDettaglio } from '../attivita/Dettaglio';
import { ChipScheda, MetaDelega, Rinvii, ScadenzaInRiga } from '../attivita/Meta';
import { Briciole } from '../comuni/Percorso';
import { useContesto } from '../contesto';
import { useFinestre } from '../finestre';
import { giornoLungoAnno, giornoMese, quando } from '../formatoData';
import { EsitoCreata, Voce } from '../inbox/Voce';
import { FinestraEliminaRiunione, FinestraMinutaInviata, FinestraModificaRiunione } from './FinestreRiunione';
import { ChipSerie } from './RigaRiunione';

const FONTI: Record<FonteRiunione, string> = { dixit: 'Dixit', nota_vocale: 'Nota vocale', importata: 'Importata da WorkHub', teams: 'Trascrizione di Teams' };

type Scheda = 'resoconto' | 'minuta' | 'cose';

/** Un collegamento interno: il clic normale cambia pagina senza ricaricare. */
function Vai({ href, vai, classe, children }: { href: string; vai: () => void; classe?: string; children: ReactNode }) {
  const clic = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    vai();
  };
  return <a href={href} className={classe} onClick={clic}>{children}</a>;
}

/** Copia negli appunti un testo, con un'etichetta che dice per un momento che è fatto. */
function useCopiato(): [boolean, () => void] {
  const [copiato, setCopiato] = useState(false);
  useEffect(() => {
    if (!copiato) return;
    const t = setTimeout(() => setCopiato(false), 4000);
    return () => clearTimeout(t);
  }, [copiato]);
  return [copiato, () => setCopiato(true)];
}

/**
 * Copia la minuta per la mail: l'HTML (così Outlook la incolla con titoli ed elenchi) e il testo
 * semplice, per i programmi che non leggono l'HTML. Dove `ClipboardItem` non c'è, solo il testo.
 */
async function copiaMinuta(html: string): Promise<void> {
  const testo = testoSemplice(html);
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    await navigator.clipboard.write([new ClipboardItem({
      'text/html': new Blob([html], { type: 'text/html' }),
      'text/plain': new Blob([testo], { type: 'text/plain' }),
    })]);
    return;
  }
  await navigator.clipboard.writeText(testo);
}

/** I comandi di formato della minuta, sul posto: solo grassetto, elenchi e titoli. */
const FORMATI = [
  { etichetta: 'Grassetto', comando: 'bold' },
  { etichetta: 'Elenco puntato', comando: 'insertUnorderedList' },
  { etichetta: 'Elenco numerato', comando: 'insertOrderedList' },
  { etichetta: 'Titolo', comando: 'formatBlock', valore: 'h3' },
  { etichetta: 'Testo', comando: 'formatBlock', valore: 'p' },
] as const;

function SchedaMinuta({ v }: { v: VistaRiunione }) {
  const r = v.riunione;
  const modifica = useModifica();
  const { apri, chiudi } = useFinestre();
  const [copiato, segnaCopiato] = useCopiato();
  const [errore, setErrore] = useState<string | null>(null);
  const [inModifica, setInModifica] = useState(false);
  const editor = useRef<HTMLDivElement>(null);

  if (!r.minuta) return <p className="vuoto">Questa riunione non ha la minuta.</p>;
  const minuta = r.minuta;

  const copia = async () => {
    try {
      await copiaMinuta(minuta);
      setErrore(null);
      segnaCopiato();
    } catch {
      setErrore('Gli appunti non sono disponibili: seleziona la minuta e copiala a mano.');
    }
  };
  const formato = (comando: string, valore?: string) => (e: MouseEvent) => {
    // Il pulsante non prende il fuoco: la selezione resta nella minuta.
    e.preventDefault();
    document.execCommand(comando, false, valore);
  };
  const salva = async () => {
    const html = editor.current?.innerHTML ?? minuta;
    const esito = await modifica(() => scrivi.minuta(r.id, html));
    if (esito) setInModifica(false);
  };

  return (
    <div className="scheda-minuta">
      {inModifica ? (
        <div className="barra-minuta" role="toolbar" aria-label="Formato della minuta">
          {FORMATI.map((f) => (
            <button key={f.etichetta} type="button" onMouseDown={formato(f.comando, 'valore' in f ? f.valore : undefined)}>{f.etichetta}</button>
          ))}
          <span className="spinta" />
          <button type="button" onClick={() => setInModifica(false)}>Annulla</button>
          <button type="button" className="primario" onClick={() => void salva()}>Salva</button>
        </div>
      ) : (
        <div className="barra-minuta">
          <button type="button" className="primario" onClick={() => void copia()}>Copia per la mail</button>
          {copiato && <span className="esito-copia" role="status">✓ Minuta copiata</span>}
          {r.minutaInviataIl ? (
            <span className="minuta-inviata">
              Inviata il {giornoMese(r.minutaInviataIl)} ·{' '}
              <button type="button" className="come-link" onClick={() => modifica(() => scrivi.minutaInviata(r.id, null))}>Annulla</button>
            </span>
          ) : (
            <button type="button" onClick={() => apri(<FinestraMinutaInviata v={v} onChiudi={chiudi} />)}>Segna come inviata</button>
          )}
          <button type="button" onClick={() => setInModifica(true)}>Modifica</button>
        </div>
      )}
      {errore && <p className="campo-errore" role="alert">{errore}</p>}
      {inModifica ? (
        // eslint-disable-next-line jsx-a11y/no-static-element-interactions
        <div ref={editor} className="foglio documento in-modifica" contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true"
          aria-label="Minuta" dangerouslySetInnerHTML={{ __html: minuta }}
          onKeyDown={(e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setInModifica(false); } }} />
      ) : (
        <div className="foglio documento" dangerouslySetInnerHTML={{ __html: minuta }} />
      )}
      {r.minutaModificata && !inModifica && <p className="nota">Modificata a mano: un nuovo invio di Claude non la riscrive.</p>}
    </div>
  );
}

/** Una cosa da fare della riunione: casella, titolo (apre il dettaglio), scheda, stato e data. */
function RigaCosa({ a, v }: { a: RigaAttivita; v: VistaRiunione }) {
  const azioni = useAzioniAttivita();
  const apriDettaglio = useApriDettaglio();
  const fatta = a.stato === 'fatta';
  return (
    <div className="riga">
      <input type="checkbox" checked={fatta} disabled={a.stato === 'scartata'} aria-label={`${fatta ? 'Riapri' : 'Segna fatto'}: ${a.titolo}`}
        onChange={() => void (fatta ? azioni.riapri(a.id) : azioni.fatta(a.id))} />
      <div className="riga-corpo">
        <button type="button" className={fatta ? 'riga-titolo fatta' : 'riga-titolo'} onClick={() => apriDettaglio(a.id)}>{a.titolo}</button>
        <div className="meta">
          <ChipScheda riga={a} />
          {fatta && a.fattaAt && <span>fatto {quando(giornoDi(a.fattaAt), v.oggi)}</span>}
          {a.stato === 'un_giorno' && <span>in Un giorno</span>}
          {a.stato === 'aperta' && (
            <>
              <MetaDelega riga={a} oggi={v.oggi} />
              {!a.personaId && a.pianificataIl && <span>pianificato {quando(a.pianificataIl, v.oggi, v.domani)}</span>}
              <ScadenzaInRiga scadenza={a.scadenza} oggi={v.oggi} soglia={v.sogliaScadenza} />
              <Rinvii rinvii={a.rinvii} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function SchedaCose({ v }: { v: VistaRiunione }) {
  const [creata, setCreata] = useState<AttivitaCreata | null>(null);
  const vuota = v.nate.length === 0 && v.daSmistare.length === 0 && !v.dallaPrecedente;
  if (vuota) return <p className="vuoto">Nessuna cosa da fare da questa riunione.</p>;
  return (
    <div className="colonna-principale">
      {creata && <EsitoCreata c={creata} oggi={v.oggi} domani={v.domani} onChiudi={() => setCreata(null)} />}
      {v.nate.length > 0 && (
        <section className="sezione" aria-label="Nate da questa riunione">
          <div className="sezione-testa"><h2>Nate da questa riunione</h2><span className="conteggio-sezione">{v.nate.length}</span></div>
          {v.nate.map((a) => <RigaCosa key={a.id} a={a} v={v} />)}
        </section>
      )}
      {v.daSmistare.length > 0 && (
        <section className="sezione" aria-label="Ancora da smistare">
          <div className="sezione-testa"><h2>Ancora da smistare</h2><span className="conteggio-sezione">{v.daSmistare.length}</span></div>
          {v.daSmistare.map((x) => (
            <Voce key={x.id} v={x} contesto={v.riunione.contesto} oggi={v.oggi} aree={v.scelte.aree} onCreata={setCreata} nelGruppo
              progettoRiunione={v.riunione.progettoId && v.riunione.areaId ? { id: v.riunione.progettoId, areaId: v.riunione.areaId } : null} />
          ))}
          <div className="piede-sezione">
            <Vai href={VISTE.inbox.percorso} vai={() => naviga('inbox')} classe="collegamento-testa">Vai all'Inbox →</Vai>
          </div>
        </section>
      )}
      {v.dallaPrecedente && (
        <section className="sezione" aria-label="Ancora aperte dalla precedente">
          <div className="sezione-testa">
            <h2>Ancora aperte dalla precedente · {giornoMese(v.dallaPrecedente.riunione.data)}</h2>
            <span className="conteggio-sezione">{v.dallaPrecedente.attivita.length}</span>
          </div>
          {v.dallaPrecedente.attivita.map((a) => <RigaCosa key={a.id} a={a} v={v} />)}
        </section>
      )}
    </div>
  );
}

/** Come si apre un'altra riunione dal dettaglio (‹ precedente e successiva ›): la pagina Riunioni tiene i suoi filtri. */
export interface ApriRiunione {
  percorso: (id: string) => string;
  apri: (id: string) => void;
}

const apriSemplice: ApriRiunione = { percorso: percorsoRiunione, apri: (id) => apriRiunione(id) };

function Testata({ v, vai, onIndietro }: { v: VistaRiunione; vai: ApriRiunione; onIndietro?: () => void }) {
  const r = v.riunione;
  const { apri, chiudi } = useFinestre();
  const quandoTesto = [giornoLungoAnno(r.data), r.ora, r.durataMin ? `${r.durataMin} min` : null, FONTI[r.fonte]].filter(Boolean).join(' · ');
  return (
    <div className="testa-riunione">
      {onIndietro && (
        // Sotto i 1100 px il dettaglio copre l'elenco: la freccia lo riporta, nella stessa posizione.
        <button type="button" className="indietro-riunioni" onClick={onIndietro}>‹ Riunioni</button>
      )}
      <Briciole pezzi={r.percorso} contesto={r.contesto} />
      <div className="vista-testa">
        <div>
          <h1 title={r.titolo !== r.titoloCorto ? r.titolo : undefined}>{r.titoloCorto}</h1>
          <div className="sotto">{quandoTesto}</div>
        </div>
        <div className="riga-comandi comandi-riunione">
          <button type="button" onClick={() => apri(<FinestraModificaRiunione v={v} onChiudi={chiudi} />)}>Modifica…</button>
          <button type="button" className="pericolo" onClick={() => apri(<FinestraEliminaRiunione v={v} onChiudi={chiudi} />)}>Elimina…</button>
        </div>
      </div>
      {r.temi.length > 0 && (
        <div className="temi-riunione" aria-label="Temi">
          {r.temi.map((t) => <span key={t} className="tema">{t}</span>)}
        </div>
      )}
      <div className="serie-riunione">
        {r.serie && (
          <span className="vicine">
            {v.precedente
              ? <Vai href={vai.percorso(v.precedente.id)} vai={() => vai.apri(v.precedente!.id)}>‹ {giornoMese(v.precedente.data)}</Vai>
              : <span className="spenta">‹ precedente</span>}
            <ChipSerie nome={r.serie.nome} />
            {v.successiva
              ? <Vai href={vai.percorso(v.successiva.id)} vai={() => vai.apri(v.successiva!.id)}>{giornoMese(v.successiva.data)} ›</Vai>
              : <span className="spenta">successiva ›</span>}
          </span>
        )}
        {/* Fabrizio non compare mai fra i partecipanti (1° dicembre 2026). */}
        {r.partecipanti.some((p) => !p.tu) && <span className="partecipanti">Partecipanti: {r.partecipanti.filter((p) => !p.tu).map((p) => p.nome).join(', ')}</span>}
      </div>
    </div>
  );
}

/**
 * Il dettaglio di una riunione: la testata e le tre schede. Sta a destra dell'elenco della pagina
 * Riunioni e, sotto i 1100 px, la copre a tutto schermo. `onCaricata` dice quando sono arrivati i dati:
 * la prima lettura segna la riunione aperta, e l'elenco toglie il segno «nuova».
 */
export function DettaglioRiunione({ riunioneId, vai = apriSemplice, onIndietro, onCaricata }: {
  riunioneId: string;
  vai?: ApriRiunione;
  onIndietro?: () => void;
  onCaricata?: () => void;
}) {
  const { contesto, scegli } = useContesto();
  const { dati: v, errore } = useDati<VistaRiunione>(`/viste/riunioni/${riunioneId}`);
  // Si apre sulla Minuta: è il colpo d'occhio sulla riunione (1° dicembre 2026).
  const [scheda, setScheda] = useState<Scheda>('minuta');

  // Una riunione appartiene a un contesto: aperta da un indirizzo, il contesto la segue.
  const suo = v?.riunione.contesto;
  useEffect(() => {
    if (suo && suo !== contesto) scegli(suo);
  }, [suo, contesto, scegli]);
  // Una volta per riunione, quando arrivano i suoi dati.
  const avvisata = useRef(false);
  useEffect(() => {
    if (!v || avvisata.current) return;
    avvisata.current = true;
    onCaricata?.();
  }, [v, onCaricata]);

  if (!v) {
    return (
      <div className="dettaglio-vuoto">
        {onIndietro && <button type="button" className="indietro-riunioni" onClick={onIndietro}>‹ Riunioni</button>}
        <p className="vuoto">{errore ? errore.message : 'Caricamento…'}</p>
      </div>
    );
  }
  const r = v.riunione;
  const schede: Array<{ id: Scheda; etichetta: ReactNode }> = [
    { id: 'minuta', etichetta: <>Minuta{r.statoMinuta === 'da_inviare' && <span className="b avv">da inviare</span>}</> },
    { id: 'resoconto', etichetta: 'Resoconto' },
    { id: 'cose', etichetta: <>Cose da fare{r.aperte > 0 && <span className="conteggio-sezione"> · {r.aperte === 1 ? '1 aperta' : `${r.aperte} aperte`}</span>}</> },
  ];
  // Le frecce spostano fra le schede, come nelle schede dei sistemi operativi.
  const frecce = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = schede.findIndex((s) => s.id === scheda);
    const j = (i + (e.key === 'ArrowRight' ? 1 : schede.length - 1)) % schede.length;
    setScheda(schede[j].id);
    document.getElementById(`riunione-scheda-${schede[j].id}`)?.focus();
  };

  return (
    <article className="contenuto-riunione" aria-label={r.titoloCorto}>
      <Testata v={v} vai={vai} onIndietro={onIndietro} />
      <div className="schede-riunione" role="tablist" aria-label="Riunione" onKeyDown={frecce}>
        {schede.map((s) => (
          <button key={s.id} id={`riunione-scheda-${s.id}`} type="button" role="tab" aria-selected={scheda === s.id} aria-controls={`riunione-pannello-${s.id}`}
            tabIndex={scheda === s.id ? 0 : -1} onClick={() => setScheda(s.id)}>
            {s.etichetta}
          </button>
        ))}
      </div>
      <div id={`riunione-pannello-${scheda}`} role="tabpanel" aria-labelledby={`riunione-scheda-${scheda}`} className="pannello-riunione">
        {scheda === 'resoconto' && <div className="foglio documento" dangerouslySetInnerHTML={{ __html: r.resoconto }} />}
        {scheda === 'minuta' && <SchedaMinuta v={v} />}
        {scheda === 'cose' && <SchedaCose v={v} />}
      </div>
    </article>
  );
}
