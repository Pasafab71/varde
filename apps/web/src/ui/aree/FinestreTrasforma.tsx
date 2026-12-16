// Le finestre delle trasformazioni della gerarchia (1° dicembre 2026, docs/specifica-gerarchia.md,
// bozza gestione-livelli.html, schermata 7). Nel codice l'attività è una «scheda» e il task un'«attività».
//
// - «Trasforma in progetto…» di un'attività: Area (solo se l'attività non ne ha una), cartella e che
//   cosa diventano i suoi task. Dopo si apre il progetto.
// - «Trasforma in attività…» di un task fuori dalle attività: ordine dei task e colore. Dopo si apre
//   l'attività.
// - «Trasforma in progetto di…» di un'Area: l'Area di destinazione e la cartella. Dopo si apre il progetto.

import { useState } from 'react';
import { MODALITA_SCHEDA, quanteSchedeDellaBarra, type Contesto, type ModalitaScheda } from '@todo/dominio';
import { scrivi, type PezzoPercorso } from '../../api';
import { comeErroreApi, useAggiorna, useDati } from '../../dati';
import { apriProgetto, apriScheda } from '../../navigazione';
import type { VistaBarra } from '../../api';
import { coloreNuovaScheda } from '../coloriDato';
import { Campo } from '../comuni/Campo';
import { Finestra } from '../comuni/Finestra';
import { Tavolozza } from '../schede/FinestreScheda';

/** Un invio che mostra l'errore nella finestra e, senza rete, chiude: la banda in cima lo dice. */
function useTrasforma(onChiudi: () => void) {
  const { aggiorna, segnalaErrore } = useAggiorna();
  return async (azione: () => Promise<{ id: string }>, setErrore: (e: string) => void, poi: (id: string) => void) => {
    try {
      const { id } = await azione();
      aggiorna();
      onChiudi();
      poi(id);
    } catch (e) {
      const err = comeErroreApi(e);
      if (err.tipo === 'rete' || err.tipo === 'sessione') {
        segnalaErrore(err);
        onChiudi();
      } else setErrore(err.message);
    }
  };
}

const CON_I = (n: number) => (n === 1 ? 'Il task dell\'attività' : `I ${n} task dell'attività`);

/** «Trasforma in progetto…» di un'attività. */
export function FinestraTrasformaInProgetto({ scheda, aree, cartelle, task, onChiudi }: {
  scheda: { id: string; titolo: string; areaId: string | null; progetto: { nome: string } | null };
  /** Le Aree fra cui scegliere, se l'attività non ne ha una. */
  aree: Array<{ id: string; nome: string }>;
  cartelle: Array<{ id: string; nome: string; areaId: string }>;
  /** Quanti task ha l'attività. */
  task: number;
  onChiudi: () => void;
}) {
  const trasforma = useTrasforma(onChiudi);
  const [areaId, setAreaId] = useState(scheda.areaId ?? '');
  const [cartellaId, setCartellaId] = useState('');
  const [modo, setModo] = useState<'attivita' | 'task'>('attivita');
  const [errore, setErrore] = useState<string | null>(null);
  const area = aree.find((a) => a.id === areaId);
  const sue = cartelle.filter((c) => c.areaId === areaId);
  const conferma = () => {
    if (!areaId) return setErrore('Scegli l\'Area del progetto.');
    void trasforma(() => scrivi.trasformaInProgetto(scheda.id, { ...(scheda.areaId ? {} : { areaId }), cartellaId: cartellaId || null, modo }), setErrore, (id) => apriProgetto(id));
  };
  return (
    <Finestra titolo={`Trasformare «${scheda.titolo}» in progetto`} onChiudi={onChiudi} errore={errore}
      azioni={<><button type="button" onClick={onChiudi}>Annulla</button><button type="button" className="primario" onClick={conferma}>Trasforma</button></>}>
      <div className="campi-attivita campi-trasforma">
        <p className="largo">
          Nasce il progetto <b>{scheda.titolo}</b>{area ? <> in <b>{area.nome}</b></> : null}.
          {scheda.progetto ? ` L'attività esce dal progetto «${scheda.progetto.nome}».` : ''}
        </p>
        {!scheda.areaId && (
          <Campo id="trasforma-progetto-area" etichetta="Area">
            <select id="trasforma-progetto-area" value={areaId} onChange={(e) => { setAreaId(e.target.value); setCartellaId(''); setErrore(null); }}>
              <option value="">Scegli un'Area</option>
              {aree.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
            </select>
          </Campo>
        )}
        {sue.length > 0 && (
          <Campo id="trasforma-progetto-cartella" etichetta="Cartella">
            <select id="trasforma-progetto-cartella" value={cartellaId} onChange={(e) => setCartellaId(e.target.value)}>
              <option value="">Nessuna (direttamente in {area?.nome ?? 'nell\'Area'})</option>
              {sue.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </Campo>
        )}
        <fieldset className="campo largo scelte-trasforma">
          <legend className="etichetta">{CON_I(task)}</legend>
          <label className={modo === 'attivita' ? 'opzione accesa' : 'opzione'}>
            <input type="radio" name="trasforma-modo" checked={modo === 'attivita'} onChange={() => setModo('attivita')} />
            <span>Restano in un'attività dentro il progetto
              <small>L'attività «{scheda.titolo}» si sposta nel progetto con i suoi task, la sequenza, In corso e Dove eri rimasto. Poi puoi rinominarla o aggiungerne altre.</small>
            </span>
          </label>
          <label className={modo === 'task' ? 'opzione accesa' : 'opzione'}>
            <input type="radio" name="trasforma-modo" checked={modo === 'task'} onChange={() => setModo('task')} />
            <span>Diventano task del progetto
              <small>L'attività sparisce. Si perdono la sequenza, il colore, In corso e Dove eri rimasto; date, deleghe e note dei task restano.</small>
            </span>
          </label>
        </fieldset>
      </div>
    </Finestra>
  );
}

/** Il posto di un task, in parole: l'ultimo pezzo del percorso. */
function posto(percorso: readonly PezzoPercorso[]): string {
  const ultimo = percorso[percorso.length - 1];
  return ultimo ? ultimo.nome : 'fuori dalle Aree';
}

/** «Trasforma in attività…» di un task fuori dalle attività. */
export function FinestraTrasformaInAttivita({ attivita, onChiudi, dopo }: {
  attivita: { id: string; titolo: string; contesto: Contesto; percorso: PezzoPercorso[] };
  onChiudi: () => void;
  /** Dopo la trasformazione: chiude il dettaglio, se è in una finestra. */
  dopo?: () => void;
}) {
  const trasforma = useTrasforma(onChiudi);
  const barra = useDati<VistaBarra>(`/viste/barra?contesto=${attivita.contesto}`).dati;
  const quante = quanteSchedeDellaBarra(barra);
  const [modalita, setModalita] = useState<ModalitaScheda>('sequenziale');
  const [colore, setColore] = useState<string | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const scelto = colore ?? coloreNuovaScheda(quante);
  const conferma = () => void trasforma(() => scrivi.trasformaInScheda(attivita.id, { colore: scelto, modalita }), setErrore, (id) => {
    dopo?.();
    apriScheda(id, attivita.id);
  });
  return (
    <Finestra titolo={`Trasformare «${attivita.titolo}» in attività`} onChiudi={onChiudi} errore={errore}
      azioni={<><button type="button" onClick={onChiudi}>Annulla</button><button type="button" className="primario" onClick={conferma}>Trasforma</button></>}>
      <div className="campi-attivita campi-trasforma">
        <p className="largo">Nasce l'attività <b>{attivita.titolo}</b> nello stesso posto ({posto(attivita.percorso)}). Il task diventa il suo primo task, con data e note.</p>
        <Campo id="trasforma-ordine" etichetta="Ordine dei task">
          <select id="trasforma-ordine" value={modalita} onChange={(e) => setModalita(e.target.value as ModalitaScheda)}>
            {MODALITA_SCHEDA.map((m) => <option key={m} value={m}>{m === 'sequenziale' ? 'Sequenziale' : 'Parallela'}</option>)}
          </select>
        </Campo>
        <div className="campo largo">
          <span className="etichetta">Colore</span>
          <Tavolozza attuale={scelto} onScegli={setColore} />
        </div>
      </div>
    </Finestra>
  );
}

/** «Trasforma in progetto di…» di un'Area: dalla finestra «Modifica…» dell'Area. */
export function FinestraAreaInProgetto({ area, progetti, altreAree, onChiudi }: {
  area: { id: string; nome: string };
  /** Quanti progetti (attivi e chiusi) ha l'Area. */
  progetti: number;
  altreAree: Array<{ id: string; nome: string; cartelle: Array<{ id: string; nome: string }> }>;
  onChiudi: () => void;
}) {
  const trasforma = useTrasforma(onChiudi);
  const [areaId, setAreaId] = useState('');
  const [cartellaId, setCartellaId] = useState('');
  const [errore, setErrore] = useState<string | null>(null);
  const arrivo = altreAree.find((a) => a.id === areaId);
  const conferma = () => {
    if (!areaId) return setErrore('Scegli l\'Area in cui nasce il progetto.');
    void trasforma(() => scrivi.areaInProgetto(area.id, { areaId, cartellaId: cartellaId || null }), setErrore, (id) => apriProgetto(id));
  };
  return (
    <Finestra titolo={`Trasformare «${area.nome}» in progetto`} onChiudi={onChiudi} errore={errore}
      azioni={<><button type="button" onClick={onChiudi}>Annulla</button><button type="button" className="primario" onClick={conferma}>Trasforma</button></>}>
      <div className="campi-attivita campi-trasforma">
        <p className="largo">
          Nasce il progetto <b>{area.nome}</b>{arrivo ? <> in <b>{arrivo.nome}</b></> : ' nell\'Area che scegli'}. Ci entra tutto quello che sta
          direttamente in {area.nome}: attività, task, ricorrenti e riunioni.
          {progetti > 0 && ` ${progetti === 1 ? 'Il suo progetto passa' : `I suoi ${progetti} progetti passano`} a ${arrivo?.nome ?? 'quell\'Area'} con tutto il contenuto, e le cartelle con loro.`}
          {` L'Area ${area.nome} sparisce.`}
        </p>
        <Campo id="area-progetto-arrivo" etichetta="Area">
          <select id="area-progetto-arrivo" value={areaId} onChange={(e) => { setAreaId(e.target.value); setCartellaId(''); setErrore(null); }}>
            <option value="">Scegli un'Area</option>
            {altreAree.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
          </select>
        </Campo>
        {arrivo && arrivo.cartelle.length > 0 && (
          <Campo id="area-progetto-cartella" etichetta="Cartella">
            <select id="area-progetto-cartella" value={cartellaId} onChange={(e) => setCartellaId(e.target.value)}>
              <option value="">Nessuna (direttamente in {arrivo.nome})</option>
              {arrivo.cartelle.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </Campo>
        )}
      </div>
    </Finestra>
  );
}
