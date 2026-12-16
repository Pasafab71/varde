// Il pulsante + e la finestra «Nuovo task» (specifica del 26 novembre 2026, mockup
// nuova-attivita.png; dal 1° dicembre 2026, gerarchia, «Nuovo task» con il campo «Dove»). Prende il
// posto dell'aggiunta rapida di Oggi e del + di Oggi sull'iPhone. Nel codice il task è un'«attività»
// e l'attività è una «scheda».
//
// - Il pulsante è tondo, verde, in basso a destra in ogni schermata. Si apre anche con il tasto N,
//   quando il fuoco non è in un campo e non c'è un'altra finestra aperta.
// - La finestra chiede titolo, note, dove (Area, progetto o attività), quando (Oggi, Domani, Scegli
//   giorno…, Senza data, Un giorno), scadenza e a chi si delega. Dalla pagina di un'Area, di un
//   progetto o di un'attività il posto è già scelto; dalla vista Domani il giorno parte da Domani.
// - «Senza data» vale solo dentro un'attività: un task fuori dalle attività senza data non starebbe
//   in nessuna vista. Con «Delega a» il task nasce delegato oggi, con il sollecito predefinito, e il
//   giorno non conta.
// - Dopo l'aggiunta la finestra si chiude, e una conferma breve dice dove è finito, con «Apri».
// - Dal 27 novembre 2026 un task fuori dalle attività nasce nel progetto solo se lo si sceglie nel
//   campo «Dove» (o si parte dalla pagina del progetto): altrimenti sparirebbe dalla pagina da cui lo
//   si crea.
// - Dal 30 novembre 2026 le note si scrivono già qui, sotto il titolo, come nel dettaglio. Nelle note
//   Invio va a capo, e ⌘Invio (Ctrl+Invio fuori dal Mac) aggiunge.
// - Dal 1° dicembre 2026 accanto al giorno c'è l'ora, facoltativa, per l'Agenda; la durata compare
//   quando c'è l'ora. Senza giorno (delegato, Un giorno, senza data) l'ora non c'è.
// - Dal 1° dicembre 2026 (gerarchia) Area e attività diventano un solo campo «Dove»: l'albero Area ›
//   cartella › progetto › attività (bozza gestione-livelli.html, schermata 7). Dalla pagina di
//   un'Area, di un progetto o di un'attività il posto è già quello della pagina.

import { useCallback, useEffect, useState, type FormEvent, type KeyboardEvent as KeyboardEventReact } from 'react';
import { DURATA_PREDEFINITA, etichettaContesto, oraCorta, posizioneNuovaAttivita, type Data } from '@todo/dominio';
import { scrivi, ErroreApi, type VistaNuovaAttivita, type VoceDove } from '../../api';
import { comeErroreApi, useAggiorna, useDati } from '../../dati';
import type { Rotta } from '../../navigazione';
import { durateDelMenu, testoDurata, useApriDettaglio } from '../attivita/Dettaglio';
import { PulsanteSceltaGiorno } from '../attivita/SceltaGiorno';
import { Campo } from '../comuni/Campo';
import { Finestra } from '../comuni/Finestra';
import { SceltaDove } from '../comuni/Percorso';
import { useContesto } from '../contesto';
import { useFinestre } from '../finestre';
import { dataBreve, giornoTasto, quando as quandoTesto } from '../formatoData';

type Quando = 'oggi' | 'domani' | 'giorno' | 'senza' | 'un-giorno';

interface Creata {
  id: string;
  testo: string;
}

/** Dove è finito il task nuovo, per la conferma: «per oggi», «in Un giorno», «delegato a Marco», e il posto. */
function testoConferma(titolo: string, dati: { pianificataIl: Data | null; ora: string | null; unGiorno: boolean; persona: string | null; voce: VoceDove | undefined }, v: VistaNuovaAttivita): string {
  const quando = dati.persona ? `delegato a ${dati.persona}`
    : dati.unGiorno ? 'in Un giorno'
      : dati.pianificataIl ? `per ${quandoTesto(dati.pianificataIl, v.oggi, v.domani)}${dati.ora ? ` alle ${oraCorta(dati.ora)}` : ''}`
        : 'senza data';
  const voce = dati.voce;
  const posto = !voce?.posto || voce.tipo === 'nessuno' ? ''
    : voce.tipo === 'attivita' ? ` nell'attività «${voce.nome}»`
      : voce.tipo === 'progetto' ? ` nel progetto «${voce.nome}»`
        : ` in ${voce.percorso}`;
  return `«${titolo}» aggiunto ${quando}${posto}.`;
}

/** Cosa si perde chiudendo la finestra senza aggiungere. */
function testoPerdita(titolo: string, note: string): string {
  if (!note.trim()) return 'Il titolo scritto va perso.';
  return titolo.trim() ? 'Il titolo e le note scritte vanno persi.' : 'Le note scritte vanno perse.';
}

function FinestraNuovaAttivita({ rotta, onChiudi, onCreata }: { rotta: Rotta; onChiudi: () => void; onCreata: (c: Creata) => void }) {
  const { contesto } = useContesto();
  const { aggiorna, segnalaErrore } = useAggiorna();
  const v = useDati<VistaNuovaAttivita>(`/viste/nuova-attivita?contesto=${contesto}`).dati;
  const [titolo, setTitolo] = useState('');
  const [note, setNote] = useState('');
  const [dove, setDove] = useState('nessuno');
  const [quando, setQuando] = useState<Quando>(rotta.vista === 'domani' ? 'domani' : 'oggi');
  const [giorno, setGiorno] = useState<Data | null>(null);
  const [scadenza, setScadenza] = useState('');
  const [ora, setOra] = useState('');
  const [durata, setDurata] = useState(DURATA_PREDEFINITA);
  const [persona, setPersona] = useState('');
  const [errore, setErrore] = useState<string | null>(null);
  const [erroreServer, setErroreServer] = useState<string | null>(null);
  const [inCompilazione, setInCompilazione] = useState(true);
  const [invio, setInvio] = useState(false);

  // Dalla pagina di un'attività, di un'Area o di un progetto il posto è già scelto: appena arriva l'albero.
  // Dalla pagina di una cartella il task nasce direttamente nella sua Area, perché un task non sta in
  // una cartella.
  useEffect(() => {
    if (!v || !inCompilazione) return;
    setInCompilazione(false);
    const chiave = rotta.vista === 'scheda' ? `attivita:${rotta.schedaId}`
      : rotta.vista === 'area' ? `area:${rotta.areaId}`
        : rotta.vista === 'progetto' ? `progetto:${rotta.progettoId}`
          : rotta.vista === 'cartella' ? areaDellaCartella(v.dove, rotta.cartellaId)
            : null;
    if (chiave && v.dove.some((x) => x.chiave === chiave && x.posto)) setDove(chiave);
  }, [v, inCompilazione, rotta]);

  const voce = v?.dove.find((x) => x.chiave === dove);
  const posto = voce?.posto ?? { areaId: null, progettoId: null, schedaId: null };
  const schedaId = posto.schedaId;
  const delegata = persona.trim() !== '';
  // Delegato, in Un giorno o senza data dentro un'attività: niente giorno, quindi niente ora.
  const senzaGiorno = delegata || quando === 'un-giorno' || (quando === 'senza' && schedaId !== null);

  const cambiaDove = (x: VoceDove) => {
    setDove(x.chiave);
    // Fuori dalle attività «Senza data» non vale: torna a oggi.
    if (!x.posto?.schedaId && quando === 'senza') setQuando('oggi');
  };

  async function aggiungi(e?: FormEvent) {
    e?.preventDefault();
    const t = titolo.trim();
    if (!t) { setErrore('Scrivi che cosa c\'è da fare.'); return; }
    if (!v || invio) return;
    const chi = persona.trim() || null;
    const q: Quando | null = chi ? null : quando;
    const pianificataIl = q === 'oggi' ? v.oggi
      : q === 'domani' ? v.domani
        : q === 'giorno' ? (giorno ?? v.oggi)
          : q === 'senza' && !schedaId ? v.oggi
            : null;
    const unGiorno = q === 'un-giorno';
    // L'ora vale solo con la data.
    const conOra = pianificataIl && ora ? ora : null;
    setInvio(true);
    try {
      const { id } = await scrivi.nuovaAttivita({
        contesto, titolo: t, schedaId, areaId: schedaId ? null : posto.areaId, pianificataIl,
        ...(!schedaId && posto.progettoId ? { progettoId: posto.progettoId } : {}),
        scadenza: (scadenza || null) as Data | null, note: note.trim() || null, unGiorno, persona: chi,
        posizione: posizioneNuovaAttivita(pianificataIl, v.oggi),
        ...(conOra ? { ora: conOra, durataMin: durata } : {}),
      });
      aggiorna();
      onCreata({ id, testo: testoConferma(t, { pianificataIl, ora: conOra, unGiorno, persona: chi, voce }, v) });
    } catch (err) {
      const errApi = comeErroreApi(err);
      // Senza rete l'aggiunta è in coda: la finestra si chiude, e la banda lo dice.
      if (errApi.tipo === 'in-coda') {
        segnalaErrore(errApi);
        onChiudi();
      } else {
        setErroreServer(errApi instanceof ErroreApi ? errApi.message : String(err));
      }
    } finally {
      setInvio(false);
    }
  }
  // Nelle note Invio va a capo: aggiunge ⌘Invio, o Ctrl+Invio.
  const invioSulleNote = (e: KeyboardEventReact<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      void aggiungi();
    }
  };
  // Invio aggiunge anche dai menu a tendina, dove il browser non manda il modulo da solo.
  const invioSulMenu = (e: KeyboardEventReact<HTMLSelectElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void aggiungi();
    }
  };

  return (
    <Finestra titolo="Nuovo task" destra={etichettaContesto(contesto)} classe="finestra-nuova" onChiudi={onChiudi}
      modificato={Boolean(titolo.trim() || note.trim())} perdita={testoPerdita(titolo, note)} errore={erroreServer}
      info={<span className="solo-mac">Invio per aggiungere (⌘Invio dalle note) · Esc per chiudere</span>}
      azioni={(
        <>
          <button type="button" onClick={onChiudi}>Annulla</button>
          <button type="button" className="aggiungi" disabled={!v || invio} onClick={() => void aggiungi()}>Aggiungi</button>
        </>
      )}>
      <form className="campi-nuova" onSubmit={aggiungi}>
        <Campo id="nuova-titolo" etichetta="Titolo" errore={errore} largo>
          {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
          <input id="nuova-titolo" autoFocus value={titolo} onChange={(e) => { setTitolo(e.target.value); setErrore(null); }} />
        </Campo>
        <Campo id="nuova-note" etichetta="Note (facoltative)" largo>
          <textarea id="nuova-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={invioSulleNote} />
        </Campo>
        <Campo id="nuova-dove" etichetta="Dove" largo>
          {v ? <SceltaDove id="nuova-dove" voci={v.dove} valore={dove} onScegli={cambiaDove} onKeyDown={invioSulMenu} /> : <select id="nuova-dove" disabled />}
        </Campo>
        <div className="campo largo">
          <span className="etichetta" id="nuova-quando">Quando</span>
          <div className="pillole" role="group" aria-labelledby="nuova-quando">
            <button type="button" aria-pressed={!delegata && quando === 'oggi'} disabled={delegata} onClick={() => setQuando('oggi')}>Oggi</button>
            <button type="button" aria-pressed={!delegata && quando === 'domani'} disabled={delegata} onClick={() => setQuando('domani')}>Domani</button>
            {v && !delegata ? (
              <PulsanteSceltaGiorno classe={quando === 'giorno' ? 'accesa' : undefined} titolo="Per il giorno"
                etichetta={quando === 'giorno' && giorno ? giornoTasto(giorno) : 'Scegli giorno…'}
                descrizione={quando === 'giorno' && giorno ? `Giorno scelto: ${dataBreve(giorno)}` : undefined}
                oggi={v.oggi} scorciatoie={v.scorciatoie} ferie={v.ferie} contesto={contesto} scadenza={(scadenza || null) as Data | null}
                pianificataIl={quando === 'giorno' ? giorno : null} onScegli={(d) => { setGiorno(d); setQuando('giorno'); }} />
            ) : <button type="button" disabled>Scegli giorno…</button>}
            <button type="button" aria-pressed={!delegata && quando === 'senza'} disabled={delegata || !schedaId}
              title={schedaId ? undefined : 'Senza data solo dentro un\'attività: un task fuori dalle attività senza data non starebbe in nessuna vista'}
              onClick={() => setQuando('senza')}>Senza data</button>
            <button type="button" aria-pressed={!delegata && quando === 'un-giorno'} disabled={delegata} onClick={() => setQuando('un-giorno')}>Un giorno</button>
          </div>
        </div>
        {/* L'ora accanto al giorno (vista Agenda, 1° dicembre 2026): solo se il task avrà una data. */}
        {senzaGiorno ? null : (
          <>
            <Campo id="nuova-ora" etichetta="Ora (facoltativa)">
              <input id="nuova-ora" type="time" step={900} value={ora} onChange={(e) => setOra(e.target.value)} />
            </Campo>
            {ora ? (
              <Campo id="nuova-durata" etichetta="Durata">
                <select id="nuova-durata" value={durata} onChange={(e) => setDurata(Number(e.target.value))} onKeyDown={invioSulMenu}>
                  {durateDelMenu(durata).map((d) => <option key={d} value={d}>{testoDurata(d)}</option>)}
                </select>
              </Campo>
            ) : <span className="campo" aria-hidden="true" />}
          </>
        )}
        <Campo id="nuova-scadenza" etichetta="Scadenza (facoltativa)">
          <input id="nuova-scadenza" type="date" value={scadenza} onChange={(e) => setScadenza(e.target.value)} />
        </Campo>
        <Campo id="nuova-persona" etichetta="Delega a (facoltativa)">
          <input id="nuova-persona" list="nuova-persone" placeholder="Persona" autoComplete="off" value={persona} onChange={(e) => setPersona(e.target.value)} />
        </Campo>
        <datalist id="nuova-persone">{v?.persone.map((p) => <option key={p.id} value={p.nome} />)}</datalist>
        {delegata && v && (
          <p className="nota largo">Nasce delegato a {persona.trim()}: torna in Oggi al sollecito, {dataBreve(v.sollecitoPredefinito)}. Il giorno non conta.</p>
        )}
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Finestra>
  );
}

/** La conferma dopo l'aggiunta: dove è finito il task, con «Apri». Sparisce da sola. */
function Conferma({ c, onChiudi }: { c: Creata; onChiudi: () => void }) {
  const apriDettaglio = useApriDettaglio();
  useEffect(() => {
    const t = setTimeout(onChiudi, 6000);
    return () => clearTimeout(t);
  }, [c, onChiudi]);
  return (
    <div className="conferma-nuova" role="status">
      <span>{c.testo}</span>
      <button type="button" onClick={() => { onChiudi(); apriDettaglio(c.id); }}>Apri</button>
    </div>
  );
}

/** L'evento con cui i comandi «+ Nuovo task» delle pagine aprono la finestra del pulsante +. */
const EVENTO_NUOVO_TASK = 'varde:nuovo-task';

/** «+ Nuovo task» nelle pagine di Area, progetto e attività: la finestra parte con il posto della pagina. */
/** La voce «Direttamente in …» dell'Area di una cartella: nell'albero viene prima delle cartelle. */
function areaDellaCartella(dove: ReadonlyArray<{ chiave: string }>, cartellaId: string): string | null {
  const i = dove.findIndex((x) => x.chiave === `testa-cartella:${cartellaId}`);
  for (let j = i; j >= 0; j--) if (dove[j].chiave.startsWith('area:')) return dove[j].chiave;
  return null;
}

export function apriNuovoTask() {
  window.dispatchEvent(new Event(EVENTO_NUOVO_TASK));
}

export function PulsanteNuovaAttivita({ rotta }: { rotta: Rotta }) {
  const { apri, chiudi } = useFinestre();
  const [conferma, setConferma] = useState<Creata | null>(null);
  const togliConferma = useCallback(() => setConferma(null), []);
  const apriFinestra = useCallback(() => {
    setConferma(null);
    apri(<FinestraNuovaAttivita rotta={rotta} onChiudi={chiudi} onCreata={(c) => { chiudi(); setConferma(c); }} />);
  }, [apri, chiudi, rotta]);

  // N apre la finestra, se il fuoco non è in un campo di testo e non c'è un'altra finestra aperta.
  useEffect(() => {
    const tasto = (e: KeyboardEvent) => {
      if (e.key !== 'n' && e.key !== 'N') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
      if (document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      apriFinestra();
    };
    window.addEventListener('keydown', tasto);
    window.addEventListener(EVENTO_NUOVO_TASK, apriFinestra);
    return () => {
      window.removeEventListener('keydown', tasto);
      window.removeEventListener(EVENTO_NUOVO_TASK, apriFinestra);
    };
  }, [apriFinestra]);

  return (
    <>
      <button type="button" className="tasto-nuova" aria-label="Nuovo task" title="Nuovo task (N)" onClick={apriFinestra}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
      </button>
      {conferma && <Conferma c={conferma} onChiudi={togliConferma} />}
    </>
  );
}
