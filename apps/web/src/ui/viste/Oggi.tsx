// La vista Oggi (bozza: oggi.html e iphone-oggi.html; dalla 0.9.0 il mockup oggi.png della
// specifica del 26 novembre 2026). Dal 1° dicembre 2026 anche in Agenda (ui/agenda/Agenda.tsx), con il
// selettore Elenco | Agenda: qui sotto c'è l'Elenco. A sinistra: striscia In corso completa, Prima di tutto, Scaduto,
// Solleciti (deleghe e attese di una risposta), Ricorrenti, Da fare oggi e Fatte oggi. A destra il
// pannello con In attesa e le Prossime azioni senza data, che si trascinano in Da fare oggi o in
// Prima di tutto. Le attività nuove si aggiungono con il pulsante +, in ogni schermata.

import { useState, type DragEvent, type ReactNode } from 'react';
import { candidatePrimaDiTutto, etichettaContesto, POSTI_PRIMA_DI_TUTTO, type Contesto } from '@todo/dominio';
import type { RigaAttivita as Riga, VistaOggi, VistaPannello } from '../../api';
import { useDati } from '../../dati';
import { useAzioniAttivita } from '../attivita/azioni';
import { RigaAttivita, TIPO_TRASCINAMENTO } from '../attivita/RigaAttivita';
import { Finestra } from '../comuni/Finestra';
import { useContesto } from '../contesto';
import { useFinestre } from '../finestre';
import { giornoLungo } from '../formatoData';
import { StrisciaCompleta } from '../inCorso/Striscia';
import { Pannello, TIPO_PROSSIMA } from '../pannello/Pannello';
import { AgendaGiorno } from '../agenda/Agenda';
import { etichettaFiltro, useFiltroAgenda, useModo } from '../agenda/preferenze';
import { ComandiTestata } from '../agenda/Selettori';
import { Vista } from './Vista';

/** Una sezione con intestazione (bozza: .sec, .sech). */
export function Sezione({ titolo, conteggio, rossa, children, trascinamento }: {
  titolo: string;
  conteggio: ReactNode;
  rossa?: boolean;
  children: ReactNode;
  trascinamento?: { sopra: boolean; onDragOver: (e: DragEvent<HTMLElement>) => void; onDragLeave: () => void; onDrop: (e: DragEvent<HTMLElement>) => void };
}) {
  return (
    <section className={['sezione', trascinamento?.sopra ? 'sopra' : ''].filter(Boolean).join(' ')} aria-label={titolo}
      onDragOver={trascinamento?.onDragOver} onDragLeave={trascinamento?.onDragLeave} onDrop={trascinamento?.onDrop}>
      <div className="sezione-testa">
        <h2 className={rossa ? 'rossa' : undefined}>
          {titolo}
        </h2>
        <span className="conteggio-sezione">{conteggio}</span>
      </div>
      {children}
    </section>
  );
}

/** Il posto libero di Prima di tutto, cliccato: si sceglie fra le attività di oggi. */
function FinestraPrimaDiTutto({ candidate, scelte, contesto, onChiudi }: { candidate: Riga[]; scelte: string[]; contesto: Contesto; onChiudi: () => void }) {
  const azioni = useAzioniAttivita();
  return (
    <Finestra titolo="Prima di tutto" sotto="scegli un task di oggi" formato="S" onChiudi={onChiudi}>
      {candidate.length === 0 ? (
        <p className="vuoto">Nessun task di oggi da scegliere.</p>
      ) : (
        <div className="scelte">
          {candidate.map((r) => (
            <button key={r.id} type="button" className="scelta" onClick={async () => { onChiudi(); await azioni.primaDiTutto(contesto, [...scelte, r.id]); }}>
              <span>{r.titolo}</span>
              {(r.percorso ?? []).length > 0 && <span className="sotto">{r.percorso.filter((p) => p.livello !== 'cartella').map((p) => p.nome).join(' › ')}</span>}
            </button>
          ))}
        </div>
      )}
    </Finestra>
  );
}

const TESTO_POSTO_LIBERO = [
  'Trascina qui i task da fare per primi, fino a tre, oppure lascia i posti liberi',
  'Trascina qui un secondo task, oppure lascia il posto libero',
  'Trascina qui un terzo task, oppure lascia il posto libero',
];

export function Oggi({ adesso }: { adesso: Date }) {
  const { contesto } = useContesto();
  const [modo, setModo] = useModo('oggi');
  const [filtro, setFiltro] = useFiltroAgenda(contesto);
  const agenda = modo === 'agenda';
  const v = useDati<VistaOggi>(agenda ? null : `/viste/oggi?contesto=${contesto}`).dati;
  const pannello = useDati<VistaPannello>(`/viste/pannello?contesto=${contesto}`).dati;
  return (
    <Vista titolo="Oggi" sotto={<>{giornoLungo(adesso)}<span className="solo-mac"> · {agenda ? etichettaFiltro(filtro) : etichettaContesto(contesto)}</span></>}
      destra={<ComandiTestata vista="oggi" modo={modo} onModo={setModo} filtro={filtro} onFiltro={setFiltro} />} striscia={false}>
      {agenda ? <AgendaGiorno vista="oggi" contesto={contesto} filtro={filtro} pannello={pannello} />
        : v ? <CorpoOggi v={v} pannello={pannello} contesto={contesto} /> : <p className="vuoto">Caricamento…</p>}
    </Vista>
  );
}

/** Le due colonne di Oggi e Domani: la vista a sinistra, il pannello a destra (sotto, sotto i 1100 px). */
export function ConPannello({ children, pannello }: { children: ReactNode; pannello: ReactNode }) {
  return (
    <div className="con-pannello">
      <div className="colonna-principale">{children}</div>
      {pannello}
    </div>
  );
}

function CorpoOggi({ v, pannello, contesto }: { v: VistaOggi; pannello: VistaPannello | null; contesto: Contesto }) {
  const azioni = useAzioniAttivita();
  const { apri, chiudi } = useFinestre();
  const [sopra, setSopra] = useState<string | null>(null);
  const scelte = v.primaDiTutto.map((r) => r.id);
  const candidate = candidatePrimaDiTutto(v);

  /** Una prossima azione senza data portata in Oggi: la data diventa oggi (e, se serve, Prima di tutto). */
  const pianificaOggi = async (id: string, primaDiTutto: string[] | null) => {
    await azioni.rinvia(id, v.oggi);
    if (primaDiTutto) await azioni.primaDiTutto(contesto, primaDiTutto);
  };

  // Trascinare in Prima di tutto: sopra una riga si mette prima di lei, sul resto della sezione in fondo.
  const metti = (e: DragEvent<HTMLElement>, prima: string | null) => {
    e.preventDefault();
    e.stopPropagation();
    setSopra(null);
    const prossima = e.dataTransfer.getData(TIPO_PROSSIMA);
    const id = prossima || e.dataTransfer.getData(TIPO_TRASCINAMENTO);
    if (!id || id === prima) return;
    const senza = scelte.filter((x) => x !== id);
    const i = prima ? senza.indexOf(prima) : senza.length;
    const nuove = [...senza.slice(0, i < 0 ? senza.length : i), id, ...senza.slice(i < 0 ? senza.length : i)].slice(0, POSTI_PRIMA_DI_TUTTO);
    if (prossima) void pianificaOggi(id, nuove.includes(id) ? nuove : null);
    else void azioni.primaDiTutto(contesto, nuove);
  };
  // Trascinare su un'altra sezione: una scelta esce da Prima di tutto; una prossima azione diventa di oggi.
  const togli = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    setSopra(null);
    const prossima = e.dataTransfer.getData(TIPO_PROSSIMA);
    if (prossima) return void pianificaOggi(prossima, null);
    const id = e.dataTransfer.getData(TIPO_TRASCINAMENTO);
    if (scelte.includes(id)) void azioni.primaDiTutto(contesto, scelte.filter((x) => x !== id));
  };
  const consenti = (chiave: string) => (e: DragEvent<HTMLElement>) => {
    if (!e.dataTransfer.types.includes(TIPO_TRASCINAMENTO) && !e.dataTransfer.types.includes(TIPO_PROSSIMA)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setSopra(chiave);
  };
  const zona = (chiave: string) => ({ sopra: sopra === chiave, onDragOver: consenti(chiave), onDragLeave: () => setSopra(null), onDrop: togli });
  const riga = (r: Riga, extra: Partial<Parameters<typeof RigaAttivita>[0]> = {}) => (
    <RigaAttivita key={r.id} riga={r} giorni={v} contesto={contesto} trascinabile {...extra} />
  );

  return (
    <ConPannello pannello={pannello && <Pannello v={pannello} contesto={contesto} variante="oggi" classe="solo-mac" />}>
      <StrisciaCompleta />
      <Sezione titolo="Prima di tutto" conteggio={`${v.primaDiTutto.length} di ${POSTI_PRIMA_DI_TUTTO}`}
        trascinamento={{ sopra: sopra === 'prima', onDragOver: consenti('prima'), onDragLeave: () => setSopra(null), onDrop: (e) => metti(e, null) }}>
        {v.primaDiTutto.map((r, i) => riga(r, {
          posto: i + 1,
          sopra: sopra === r.id,
          onDragOver: consenti(r.id),
          onDrop: (e) => metti(e, r.id),
        }))}
        {v.postiLiberi > 0 && (
          <button type="button" className="posto-libero" onClick={() => apri(<FinestraPrimaDiTutto candidate={candidate} scelte={scelte} contesto={contesto} onChiudi={chiudi} />)}>
            <span className="solo-mac">{TESTO_POSTO_LIBERO[v.primaDiTutto.length]}</span>
            <span className="solo-telefono">Scegli un task da fare per primo</span>
          </button>
        )}
      </Sezione>

      {v.scaduto.length > 0 && (
        <Sezione titolo="Scaduto" rossa conteggio={v.scaduto.length} trascinamento={zona('scaduto')}>
          {v.scaduto.map((r) => riga(r))}
        </Sezione>
      )}
      {v.solleciti.length > 0 && (
        <Sezione titolo="Solleciti" conteggio={v.solleciti.length} trascinamento={zona('solleciti')}>
          {v.solleciti.map((r) => riga(r))}
        </Sezione>
      )}
      {v.ricorrenti.length > 0 && (
        <Sezione titolo="Ricorrenti" conteggio={v.ricorrenti.length} trascinamento={zona('ricorrenti')}>
          {v.ricorrenti.map((r) => riga(r))}
        </Sezione>
      )}
      <Sezione titolo="Da fare oggi" conteggio={v.daFareOggi.length} trascinamento={zona('da-fare')}>
        {v.daFareOggi.map((r) => riga(r))}
        {v.daFareOggi.length === 0 && (
          <p className="vuoto riga-vuota">
            <span className="solo-mac">Niente da fare oggi. Trascina qui una prossima azione, o aggiungi un task con il pulsante +.</span>
            <span className="solo-telefono">Niente da fare oggi. I task nuovi si aggiungono con il pulsante +.</span>
          </p>
        )}
      </Sezione>
      {pannello && <Pannello v={pannello} contesto={contesto} variante="oggi" compresso classe="solo-telefono" />}
      {v.fatteOggi.length > 0 && (
        <Sezione titolo="Fatti oggi" conteggio={v.fatteOggi.length}>
          {v.fatteOggi.map((r) => <RigaAttivita key={r.id} riga={r} giorni={v} contesto={contesto} />)}
        </Sezione>
      )}
      <p className="nota nota-scorrimento solo-telefono">Scorri un task verso sinistra per rinviarlo a domani o a un altro giorno</p>
    </ConPannello>
  );
}
