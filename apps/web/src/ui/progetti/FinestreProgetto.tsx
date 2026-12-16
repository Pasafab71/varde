// Le finestre dei progetti: «Nuovo progetto» (nome, Area e, se l'Area ne ha, cartella), «Modifica…»
// (nome, cartella e scadenza, gerarchia del 1° dicembre 2026) e «Chiudi il progetto…». La chiusura
// dice cosa c'è ancora dentro, con i numeri, se il progetto non si può chiudere.

import { useState } from 'react';
import { elencoConE, partiAperte, type ContenutoAperto, type Contesto, type Data } from '@todo/dominio';
import { scrivi } from '../../api';
import { comeErroreApi, useAggiorna } from '../../dati';
import { Campo } from '../comuni/Campo';
import { Finestra } from '../comuni/Finestra';

/** Una modifica la cui risposta serve subito: l'errore va accanto al campo, e la rete che manca nella banda. */
function useInvio() {
  const { aggiorna, segnalaErrore } = useAggiorna();
  return async <R,>(azione: () => Promise<R>, suErrore: (messaggio: string) => void, dopo: () => void): Promise<R | undefined> => {
    try {
      const r = await azione();
      aggiorna();
      dopo();
      return r;
    } catch (e) {
      const err = comeErroreApi(e);
      if (err.tipo === 'rete' || err.tipo === 'sessione') {
        segnalaErrore(err);
        dopo();
      } else suErrore(err.message);
      return undefined;
    }
  };
}

/**
 * «+ Nuovo progetto…»: il nome e l'Area, già scelta se si parte da un'Area. Dalla pagina di una
 * cartella anche la cartella è già scelta (`cartellaIniziale`).
 */
export function FinestraNuovoProgetto({ contesto, aree, areaIniziale, cartelle = [], cartellaIniziale = null, onChiudi, onCreato }: {
  contesto: Contesto;
  aree: Array<{ id: string; nome: string }>;
  areaIniziale?: string | null;
  /** Le cartelle dell'Area iniziale: se ce ne sono, la finestra chiede anche la cartella. */
  cartelle?: Array<{ id: string; nome: string }>;
  cartellaIniziale?: string | null;
  onChiudi: () => void;
  onCreato?: (id: string) => void;
}) {
  const invia = useInvio();
  const [nome, setNome] = useState('');
  const [areaId, setAreaId] = useState(areaIniziale ?? aree[0]?.id ?? '');
  const [cartellaId, setCartellaId] = useState(cartellaIniziale ?? '');
  // Le cartelle valgono per l'Area da cui si parte.
  const conCartelle = cartelle.length > 0 && areaId === areaIniziale;
  const [errore, setErrore] = useState<{ campo: 'nome' | 'area'; testo: string } | null>(null);
  async function crea() {
    if (!nome.trim()) return setErrore({ campo: 'nome', testo: 'Il nome del progetto è obbligatorio.' });
    if (!areaId) return setErrore({ campo: 'area', testo: 'Un progetto sta sempre in un\'Area.' });
    await invia(() => scrivi.nuovoProgetto(contesto, areaId, nome.trim(), conCartelle && cartellaId ? cartellaId : null), (testo) => setErrore({ campo: 'nome', testo }), onChiudi)
      .then((esito) => { if (esito) onCreato?.(esito.id); });
  }
  return (
    <Finestra titolo="Nuovo progetto" sotto={contesto === 'lavoro' ? 'Lavoro' : 'Personale'} formato="S" onChiudi={onChiudi}
      modificato={Boolean(nome.trim())} perdita="Il progetto non ancora creato va perso."
      azioni={<><button type="button" onClick={onChiudi}>Annulla</button><button type="button" className="primario" onClick={crea}>Crea il progetto</button></>}>
      <form className="campi-attivita" onSubmit={(e) => { e.preventDefault(); void crea(); }}>
        <Campo id="nuovo-progetto-nome" etichetta="Nome" errore={errore?.campo === 'nome' ? errore.testo : null}>
          {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
          <input id="nuovo-progetto-nome" autoFocus value={nome} onChange={(e) => { setNome(e.target.value); setErrore(null); }} />
        </Campo>
        <Campo id="nuovo-progetto-area" etichetta="Area" errore={errore?.campo === 'area' ? errore.testo : null}>
          <select id="nuovo-progetto-area" value={areaId} onChange={(e) => { setAreaId(e.target.value); setErrore(null); }}>
            {!areaId && <option value="">Scegli un'Area</option>}
            {aree.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
          </select>
        </Campo>
        {conCartelle && (
          <Campo id="nuovo-progetto-cartella" etichetta="Cartella">
            <select id="nuovo-progetto-cartella" value={cartellaId} onChange={(e) => setCartellaId(e.target.value)}>
              <option value="">Nessuna (direttamente nell'Area)</option>
              {cartelle.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </Campo>
        )}
        <p className="nota">Un progetto ha un fine: raggruppa attività, task, ricorrenti e riunioni della sua Area. Si chiude a mano, quando dentro non resta niente di aperto.</p>
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Finestra>
  );
}

/**
 * «Modifica…» di un progetto: il nome (unico nella sua Area: il doppione si dice accanto al campo), la
 * cartella dell'Area in cui sta e la scadenza, facoltativa.
 */
export function FinestraModificaProgetto({ progetto, aree, cartelle, onChiudi }: {
  progetto: { id: string; nome: string; area: { id: string; nome: string }; cartella: { id: string } | null; scadenza: Data | null };
  /** Le Aree del contesto: cambiando l'Area il progetto passa con tutto il contenuto. */
  aree: Array<{ id: string; nome: string }>;
  /** Le cartelle di tutte le Aree: il menu mostra quelle dell'Area scelta. */
  cartelle: Array<{ id: string; nome: string; areaId: string }>;
  onChiudi: () => void;
}) {
  const invia = useInvio();
  const [nome, setNome] = useState(progetto.nome);
  const [areaId, setAreaId] = useState(progetto.area.id);
  const [cartellaId, setCartellaId] = useState(progetto.cartella?.id ?? '');
  const altraArea = areaId !== progetto.area.id;
  const sue = cartelle.filter((c) => c.areaId === areaId);
  const [scadenza, setScadenza] = useState<string>(progetto.scadenza ?? '');
  const [errore, setErrore] = useState<string | null>(null);
  const cambi = {
    ...(nome.trim() !== progetto.nome ? { nome: nome.trim() } : {}),
    ...(altraArea ? { areaId, cartellaId: cartellaId || null } : {}),
    ...(!altraArea && cartellaId !== (progetto.cartella?.id ?? '') ? { cartellaId: cartellaId || null } : {}),
    ...(scadenza !== (progetto.scadenza ?? '') ? { scadenza: (scadenza || null) as Data | null } : {}),
  };
  const cambiato = Object.keys(cambi).length > 0;
  async function salva() {
    if (!nome.trim()) return setErrore('Il nome del progetto non può restare vuoto.');
    if (!cambiato) return onChiudi();
    await invia(() => scrivi.modificaProgetto(progetto.id, cambi), setErrore, onChiudi);
  }
  return (
    <Finestra titolo="Modifica il progetto" sotto={progetto.nome} formato="S" onChiudi={onChiudi} modificato={cambiato}
      azioni={<><button type="button" onClick={onChiudi}>Annulla</button><button type="button" className="primario" onClick={salva}>Salva</button></>}>
      <form className="campi-attivita" onSubmit={(e) => { e.preventDefault(); void salva(); }}>
        <Campo id="modifica-progetto-nome" etichetta="Nome" errore={errore} largo>
          {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
          <input id="modifica-progetto-nome" autoFocus value={nome} onChange={(e) => { setNome(e.target.value); setErrore(null); }} />
        </Campo>
        <Campo id="modifica-progetto-area" etichetta="Area">
          <select id="modifica-progetto-area" value={areaId} onChange={(e) => { setAreaId(e.target.value); setCartellaId(''); }}>
            {aree.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
          </select>
        </Campo>
        {sue.length > 0 && (
          <Campo id="modifica-progetto-cartella" etichetta="Cartella">
            <select id="modifica-progetto-cartella" value={cartellaId} onChange={(e) => setCartellaId(e.target.value)}>
              <option value="">Nessuna (direttamente nell'Area)</option>
              {sue.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </Campo>
        )}
        {altraArea && (
          <p className="nota largo">Il progetto passa in {aree.find((a) => a.id === areaId)?.nome} con tutto quello che contiene: attività, task, ricorrenti e riunioni.</p>
        )}
        <Campo id="modifica-progetto-scadenza" etichetta="Scadenza (facoltativa)">
          <input id="modifica-progetto-scadenza" type="date" value={scadenza} onChange={(e) => setScadenza(e.target.value)} />
        </Campo>
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Finestra>
  );
}

/**
 * «Chiudi il progetto». Se dentro c'è ancora qualcosa di aperto, la finestra lo dice con i numeri e
 * basta «Va bene»: le schede, le attività e le ricorrenti sono nelle sezioni della pagina, sotto.
 * Altrimenti chiede conferma e dice dove si ritrova il progetto chiuso.
 */
export function FinestraChiudiProgetto({ progetto, area, aperto, onChiudi }: {
  progetto: { id: string; nome: string };
  area: { nome: string };
  aperto: ContenutoAperto;
  onChiudi: () => void;
}) {
  const invia = useInvio();
  const [errore, setErrore] = useState<string | null>(null);
  const parti = partiAperte(aperto);
  if (parti.length > 0) {
    return (
      <Finestra titolo={`Chiudere ${progetto.nome}?`} formato="S" onChiudi={onChiudi}
        azioni={<button type="button" className="primario" onClick={onChiudi}>Va bene</button>}>
        <p>
          Il progetto non si può chiudere: dentro ci sono ancora{' '}
          {parti.map((p, i) => (
            <span key={p}>{i === 0 ? '' : i === parti.length - 1 ? ' e ' : ', '}<b>{p}</b></span>
          ))}. Chiudi o sposta tutto, poi chiudi il progetto.
        </p>
      </Finestra>
    );
  }
  return (
    <Finestra titolo={`Chiudere ${progetto.nome}?`} formato="S" onChiudi={onChiudi} errore={errore}
      azioni={<><button type="button" onClick={onChiudi}>Annulla</button><button type="button" className="primario"
        onClick={() => void invia(() => scrivi.chiudiProgetto(progetto.id), setErrore, onChiudi)}>Chiudi il progetto</button></>}>
      <p>Il progetto sparisce dalla barra laterale e si ritrova nella pagina di {area.nome}, fra i «Progetti chiusi», con «Riapri».</p>
    </Finestra>
  );
}

/** Il testo di quello che resta aperto, per le note: «3 attività aperte, 1 task e 1 ricorrente attiva». */
export function testoAperto(aperto: ContenutoAperto): string {
  return elencoConE(partiAperte(aperto));
}
