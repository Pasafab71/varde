// Le finestre della pagina di un'Area nella gerarchia (1° dicembre 2026, bozza gestione-livelli.html,
// schermata 7): «Modifica…» dell'Area (nome e colore), «Elimina l'Area…» di un'Area vuota, «+ Nuova
// cartella» (nome e progetti da metterci dentro), «Rinomina…» ed «Elimina…» di una cartella (i suoi
// progetti tornano direttamente nell'Area).

import { useState } from 'react';
import { cosaRestaSenzaArea, motivoAreaNonEliminabile, type ContenutoArea, type Contesto } from '@todo/dominio';
import { scrivi } from '../../api';
import { comeErroreApi, useAggiorna, useDati, useModifica } from '../../dati';
import { naviga } from '../../navigazione';
import { Campo } from '../comuni/Campo';
import { Finestra } from '../comuni/Finestra';
import { Tavolozza } from '../schede/FinestreScheda';

/** Un salvataggio che mostra l'errore accanto al campo e, senza rete, chiude: la banda in cima lo dice. */
function useSalva(onChiudi: () => void) {
  const { aggiorna, segnalaErrore } = useAggiorna();
  return async (azione: () => Promise<unknown>, setErrore: (e: string | null) => void) => {
    try {
      await azione();
      aggiorna();
      onChiudi();
    } catch (e) {
      const err = comeErroreApi(e);
      if (err.tipo === 'rete' || err.tipo === 'sessione' || err.tipo === 'in-coda') {
        segnalaErrore(err);
        onChiudi();
      } else setErrore(err.message);
    }
  };
}

/**
 * «Modifica…» dell'Area: il nome e il colore. Sotto, «Trasforma in progetto di…» ed «Elimina l'Area…»,
 * che aprono le loro finestre (gerarchia, 1° dicembre 2026: servono per riordinare le Aree che sono
 * progetti o che sono rimaste vuote). Stanno nel corpo e non in fondo: con Annulla e Salva, in una
 * finestra stretta, non starebbero su una riga.
 */
export function FinestraModificaArea({ area, onChiudi, onTrasforma, onElimina }: {
  area: { id: string; nome: string; colore: string };
  onChiudi: () => void;
  /** Apre «Trasforma in progetto di…»; senza altre Aree non c'è. */
  onTrasforma?: () => void;
  /** Apre «Elimina l'Area…». */
  onElimina?: () => void;
}) {
  const [nome, setNome] = useState(area.nome);
  const [colore, setColore] = useState(area.colore.toLowerCase());
  const [errore, setErrore] = useState<string | null>(null);
  const salva = useSalva(onChiudi);
  const cambiato = nome.trim() !== area.nome || colore !== area.colore.toLowerCase();
  const conferma = () => {
    if (!nome.trim()) return setErrore('Il nome dell\'Area non può restare vuoto.');
    if (!cambiato) return onChiudi();
    void salva(async () => {
      if (nome.trim() !== area.nome) await scrivi.rinominaArea(area.id, nome.trim());
      if (colore !== area.colore.toLowerCase()) await scrivi.coloreArea(area.id, colore);
    }, setErrore);
  };
  return (
    <Finestra titolo="Modifica l'Area" sotto={area.nome} formato="S" onChiudi={onChiudi} modificato={cambiato}
      azioni={(
        <>
          <button type="button" onClick={onChiudi}>Annulla</button>
          <button type="button" className="primario" onClick={conferma}>Salva</button>
        </>
      )}>
      <form className="campi-attivita" onSubmit={(e) => { e.preventDefault(); conferma(); }}>
        <Campo id="modifica-area-nome" etichetta="Nome" errore={errore} largo>
          {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
          <input id="modifica-area-nome" autoFocus value={nome} onChange={(e) => { setNome(e.target.value); setErrore(null); }} />
        </Campo>
        <div className="campo largo">
          <span className="etichetta">Colore</span>
          <Tavolozza attuale={colore} onScegli={setColore} />
        </div>
        {(onTrasforma || onElimina) && (
          <div className="largo riga-comandi comandi-modifica-area">
            {onTrasforma && <button type="button" onClick={() => { onChiudi(); onTrasforma(); }}>Trasforma in progetto di…</button>}
            {onElimina && <button type="button" className="pericolo" onClick={() => { onChiudi(); onElimina(); }}>Elimina l'Area…</button>}
          </div>
        )}
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Finestra>
  );
}

/**
 * «Elimina l'Area…» (1° dicembre 2026). Chiede all'API che cosa contiene l'Area. Se non è vuota dice che
 * cosa contiene e non elimina niente. Se è vuota dice che cosa resta senza Area; eliminata, si apre la
 * vista Aree.
 */
export function FinestraEliminaArea({ area, onChiudi }: { area: { id: string; nome: string }; onChiudi: () => void }) {
  const { dati: c } = useDati<ContenutoArea>(`/aree/${area.id}/contenuto`);
  const modifica = useModifica();
  const motivo = c ? motivoAreaNonEliminabile(area.nome, c) : null;
  const resta = c ? cosaRestaSenzaArea(c) : null;
  const elimina = async () => {
    onChiudi();
    await modifica(async () => {
      const esito = await scrivi.eliminaArea(area.id);
      naviga('aree');
      return esito;
    });
  };
  const puoi = c !== null && motivo === null;
  return (
    <Finestra titolo="Elimina l'Area" sotto={area.nome} formato="S" onChiudi={onChiudi}
      azioni={puoi
        ? <><button type="button" onClick={onChiudi}>Annulla</button><button type="button" className="distruttivo" onClick={elimina}>Elimina l'Area</button></>
        : <button type="button" onClick={onChiudi}>Chiudi</button>}>
      {!c ? <p className="sotto">Controllo che cosa contiene l'Area…</p>
        : motivo ? <p>{motivo}</p>
          : <p>L'Area è vuota.{resta ? ` Restano, senza Area, ${resta}.` : ''} Si perdono il nome e il colore dell'Area.</p>}
    </Finestra>
  );
}

/** «+ Nuova cartella»: il nome e, facoltativi, i progetti dell'Area da metterci dentro. */
export function FinestraNuovaCartella({ contesto, area, progetti, onChiudi }: {
  contesto: Contesto;
  area: { id: string; nome: string };
  /** I progetti attivi dell'Area, con la cartella in cui stanno adesso. */
  progetti: Array<{ id: string; nome: string; cartella: string | null }>;
  onChiudi: () => void;
}) {
  const [nome, setNome] = useState('');
  const [scelti, setScelti] = useState<string[]>([]);
  const [errore, setErrore] = useState<string | null>(null);
  const salva = useSalva(onChiudi);
  const crea = () => {
    if (!nome.trim()) return setErrore('Scrivi il nome della cartella.');
    void salva(() => scrivi.nuovaCartella(contesto, area.id, nome.trim(), scelti), setErrore);
  };
  return (
    <Finestra titolo={`Nuova cartella in ${area.nome}`} formato="S" onChiudi={onChiudi} modificato={nome.trim() !== '' || scelti.length > 0}
      azioni={<><button type="button" onClick={onChiudi}>Annulla</button><button type="button" className="primario" onClick={crea}>Crea</button></>}>
      <form className="campi-attivita" onSubmit={(e) => { e.preventDefault(); crea(); }}>
        <Campo id="nuova-cartella-nome" etichetta="Nome" errore={errore} largo>
          {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
          <input id="nuova-cartella-nome" autoFocus value={nome} onChange={(e) => { setNome(e.target.value); setErrore(null); }} />
        </Campo>
        {progetti.length > 0 && (
          <fieldset className="campo largo scelta-progetti">
            <legend className="etichetta">Progetti da metterci dentro</legend>
            {progetti.map((p) => (
              <label key={p.id} className="voce-scelta">
                <input type="checkbox" checked={scelti.includes(p.id)}
                  onChange={(e) => setScelti(e.target.checked ? [...scelti, p.id] : scelti.filter((x) => x !== p.id))} />
                {p.nome}{p.cartella && <span className="nota"> (ora in {p.cartella})</span>}
              </label>
            ))}
          </fieldset>
        )}
        <p className="nota largo">La cartella raggruppa progetti dell'Area e non si chiude. Eliminandola, i progetti tornano direttamente nell'Area.</p>
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Finestra>
  );
}

/** «Rinomina…» di una cartella. */
export function FinestraRinominaCartella({ cartella, onChiudi }: { cartella: { id: string; nome: string }; onChiudi: () => void }) {
  const [nome, setNome] = useState(cartella.nome);
  const [errore, setErrore] = useState<string | null>(null);
  const salva = useSalva(onChiudi);
  const conferma = () => {
    if (!nome.trim()) return setErrore('Il nome della cartella non può restare vuoto.');
    if (nome.trim() === cartella.nome) return onChiudi();
    void salva(() => scrivi.rinominaCartella(cartella.id, nome.trim()), setErrore);
  };
  return (
    <Finestra titolo="Rinomina la cartella" sotto={cartella.nome} formato="S" onChiudi={onChiudi} modificato={nome !== cartella.nome}
      azioni={<><button type="button" onClick={onChiudi}>Annulla</button><button type="button" className="primario" onClick={conferma}>Salva</button></>}>
      <form className="campi-attivita" onSubmit={(e) => { e.preventDefault(); conferma(); }}>
        <Campo id="rinomina-cartella" etichetta="Nome" errore={errore} largo>
          {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
          <input id="rinomina-cartella" autoFocus value={nome} onChange={(e) => { setNome(e.target.value); setErrore(null); }} />
        </Campo>
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Finestra>
  );
}

/**
 * «Elimina…» di una cartella: dice che i progetti tornano direttamente nell'Area e, dal 1° dicembre
 * 2026, che le riunioni legate alla cartella restano nell'Area. Dalla pagina della cartella, dopo si
 * apre l'Area (`onEliminata`).
 */
export function FinestraEliminaCartella({ cartella, area, progetti, riunioni = 0, onChiudi, onEliminata }: {
  cartella: { id: string; nome: string }; area: { nome: string }; progetti: number;
  /** Le riunioni legate alla sola cartella, senza progetto. */
  riunioni?: number;
  onChiudi: () => void;
  onEliminata?: () => void;
}) {
  const modifica = useModifica();
  const frasi = [
    progetti === 0 ? 'La cartella è vuota.'
      : progetti === 1 ? `Il progetto che contiene torna direttamente in ${area.nome}, con tutto quello che ha dentro.`
        : `I ${progetti} progetti che contiene tornano direttamente in ${area.nome}, con tutto quello che hanno dentro.`,
    riunioni === 1 ? `La riunione legata alla cartella resta in ${area.nome}.`
      : riunioni > 1 ? `Le ${riunioni} riunioni legate alla cartella restano in ${area.nome}.` : null,
    'Si perde solo la cartella.',
  ].filter(Boolean);
  const elimina = async () => {
    onChiudi();
    await modifica(async () => {
      const esito = await scrivi.eliminaCartella(cartella.id);
      onEliminata?.();
      return esito;
    });
  };
  return (
    <Finestra titolo="Elimina la cartella" sotto={cartella.nome} formato="S" onChiudi={onChiudi}
      azioni={<><button type="button" onClick={onChiudi}>Annulla</button><button type="button" className="distruttivo" onClick={elimina}>Elimina la cartella</button></>}>
      <p>{frasi.join(' ')}</p>
    </Finestra>
  );
}
