// La vista Agenda di Oggi, Domani e Settimana (docs/specifica-calendario-outlook.md, mockup
// agenda-calendario.html): le attività collocate in un orario, nella griglia, e quelle ancora senza ora.
//
// - Oggi e Domani: sopra la riga «Libero» con le fasce libere; a sinistra la griglia del giorno, a
//   destra «Da collocare» (le attività del giorno senza ora) e sotto In attesa, com'è nella vista a elenco.
// - Settimana: sette giorni da oggi, con la fascia «Senza orario» sotto le intestazioni e la griglia
//   sotto ancora; più in basso il riquadro delle prossime azioni senza data.
// - Il filtro Lavoro | Personale | Entrambi decide che cosa si vede. Le fasce libere arrivano dal server
//   e contano tutto: non cambiano col filtro.
// - Gli impegni di Outlook stanno sotto le attività, in sola lettura (Impegni.tsx); quelli di tutto il
//   giorno in una fascia sopra la griglia. Lo stato del calendario sta a destra, sopra la griglia.
//
// Il trascinamento usa @dnd-kit/core, come la Settimana a elenco: sul Mac parte muovendo il mouse di
// qualche pixel (un clic apre il dettaglio), sull'iPhone con una pressione prolungata. Il punto di
// rilascio si legge dal puntatore e dalla colonna sotto di lui, così vale anche se la pagina scorre.
// Lo spostamento si vede subito; i dati nuovi del server (o il suo rifiuto) lo confermano o lo annullano.

import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import {
  DndContext, DragOverlay, MeasuringStrategy, MouseSensor, pointerWithin, TouchSensor, useDraggable, useDroppable, useSensor, useSensors,
  type DragEndEvent, type DragMoveEvent, type DragStartEvent, type Modifier,
} from '@dnd-kit/core';
import { COLORE_RIPIEGO, DURATA_PREDEFINITA, PASSO_GRIGLIA, oraDaMinuti, oraDi, type Contesto, type Data } from '@todo/dominio';
import type { CardAgenda, GiornoAgenda, ImpegnoAgenda, RigaAttivita, VistaAgenda, VistaPannello } from '../../api';
import { useDati } from '../../dati';
import { useAzioniAttivita } from '../attivita/azioni';
import { useApriDettaglio } from '../attivita/Dettaglio';
import { giornoColonna, giornoLungoDi } from '../formatoData';
import { useOrologio } from '../orologio';
import { Maniglia, Pannello, Riquadro } from '../pannello/Pannello';
import { useApriRicorrenza } from '../ricorrenze/FinestraRicorrenza';
import { ContenutoChip, EtichetteCard, RiquadroSenzaData } from '../viste/Settimana';
import { ColonnaGriglia, ColonnaOre, ContenutoBlocco, presa, tratto } from './Griglia';
import { formaBlocco } from './forme';
import { FinestraTogliImpegno, ImpegnoTuttoIlGiorno, RiquadroImpegno, StatoOutlook, type ImpegnoAperto } from './Impegni';
import { visibile, type FiltroAgenda } from './preferenze';
import {
  decidiRilascioAgenda, minutoDiRilascio, minutoSotto, PX_MINUTO, type ChiamataAgenda, type DestinazioneAgenda, type RilascioAgenda, type TrascinatoAgenda,
} from './rilascio';

/** Nessuna prossima azione: un elenco vuoto che resta lo stesso fra un disegno e l'altro. */
const NESSUNA: RigaAttivita[] = [];

/** Uno spostamento non ancora confermato dal server: l'attività e dove va. */
interface Provvisorio {
  card: CardAgenda;
  verso: RilascioAgenda['verso'];
}

/** I giorni con gli spostamenti non ancora confermati dal server. */
export function conProvvisori(giorni: GiornoAgenda[], provvisori: Record<string, Provvisorio>): GiornoAgenda[] {
  const ids = Object.keys(provvisori);
  if (ids.length === 0) return giorni;
  return giorni.map((g) => {
    const blocchi = g.blocchi.filter((b) => !ids.includes(b.id));
    const senzaOra = g.senzaOra.filter((a) => !ids.includes(a.id));
    for (const id of ids) {
      const { card, verso } = provvisori[id];
      if (verso === 'senza-data' || verso.data !== g.data) continue;
      if ('senzaOra' in verso) senzaOra.push({ ...card, ora: null, durataMin: null });
      else blocchi.push({ ...card, ora: oraDaMinuti(verso.dalle), durataMin: verso.alle - verso.dalle, dalle: verso.dalle, alle: verso.alle, corsia: 0, corsie: 1 });
    }
    return { ...g, blocchi, senzaOra };
  });
}

/**
 * Adesso, che si aggiorna ogni minuto: l'istante (per lo stato del calendario) e l'ora di Roma, «11:25»
 * (la linea rossa di Oggi).
 */
function useAdesso(): { istante: Date; ora: string } {
  const orologio = useOrologio();
  const [, setGiro] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setGiro((g) => g + 1), 60_000);
    return () => clearInterval(t);
  }, []);
  const istante = orologio();
  return { istante, ora: oraDi(istante) };
}

/**
 * L'impegno di Outlook aperto nel suo riquadro, uno alla volta, e quello da togliere dall'Agenda: la
 * finestra di conferma prende il posto del riquadro.
 */
function useImpegnoAperto(giorni: readonly GiornoAgenda[], filtro: FiltroAgenda) {
  const [aperto, setAperto] = useState<ImpegnoAperto | null>(null);
  const [daTogliere, setDaTogliere] = useState<ImpegnoAgenda | null>(null);
  const apri = (i: ImpegnoAgenda, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const vede = visibile(filtro);
    const giorno = giorni.find((g) => g.impegni.some((x) => x.id === i.id) || g.tuttoIlGiorno.some((x) => x.id === i.id));
    const stessi = i.tuttoIlGiorno ? [] : (giorno?.impegni ?? []).filter((x) => x.id !== i.id && vede(x) && x.dalle < i.alle && x.alle > i.dalle);
    setAperto({ i, rect: { top: r.top, left: r.left, right: r.right, bottom: r.bottom }, stessi });
  };
  const chiudi = useCallback(() => setAperto(null), []);
  const chiediTogli = useCallback((i: ImpegnoAgenda) => { setAperto(null); setDaTogliere(i); }, []);
  const annullaTogli = useCallback(() => setDaTogliere(null), []);
  return { aperto, apri, chiudi, daTogliere, chiediTogli, annullaTogli };
}

/** Il riquadro dell'impegno aperto e la conferma di «Togli dall'Agenda…». */
function RiquadriImpegno({ impegno }: { impegno: ReturnType<typeof useImpegnoAperto> }) {
  return (
    <>
      {impegno.aperto && <RiquadroImpegno aperto={impegno.aperto} onChiudi={impegno.chiudi} onTogli={impegno.chiediTogli} />}
      {impegno.daTogliere && <FinestraTogliImpegno i={impegno.daTogliere} onChiudi={impegno.annullaTogli} />}
    </>
  );
}

/** La fascia degli impegni di tutto il giorno, sopra la griglia di Oggi e Domani. Solo se ce ne sono. */
function FasciaTuttoIlGiorno({ g, filtro, onApri }: { g: GiornoAgenda; filtro: FiltroAgenda; onApri: (i: ImpegnoAgenda, el: HTMLElement) => void }) {
  const impegni = g.tuttoIlGiorno.filter(visibile(filtro));
  if (impegni.length === 0) return null;
  return (
    <div className="agenda-tutto-il-giorno" role="group" aria-label="Tutto il giorno">
      <span className="etichetta-fascia">Tutto il giorno</span>
      {impegni.map((i) => <ImpegnoTuttoIlGiorno key={i.id} i={i} onApri={onApri} />)}
    </div>
  );
}

/** Dove sta il puntatore all'inizio di un trascinamento: mouse o dito. */
function coordinate(ev: Event | null): { x: number; y: number } | null {
  if (!ev) return null;
  if (typeof TouchEvent !== 'undefined' && ev instanceof TouchEvent) {
    const t = ev.touches[0] ?? ev.changedTouches[0];
    return t ? { x: t.clientX, y: t.clientY } : null;
  }
  const m = ev as MouseEvent;
  return typeof m.clientY === 'number' ? { x: m.clientX, y: m.clientY } : null;
}

/** I blocchi seguono il puntatore a passi di un quarto d'ora. */
const aPassi: Modifier = ({ transform, active }) => {
  const t = active?.data.current as TrascinatoAgenda | undefined;
  if (!t || t.tipo !== 'card' || !t.blocco) return transform;
  const passo = PASSO_GRIGLIA * PX_MINUTO;
  return { ...transform, y: Math.round(transform.y / passo) * passo };
};

interface StatoTrascinamento {
  giorni: GiornoAgenda[];
  prossime: RigaAttivita[];
  attivo: TrascinatoAgenda | null;
  avviso: string | null;
}

/** Il trascinamento dell'Agenda: chi si trascina, dove cade, che cosa chiede al server. */
function TrascinamentoAgenda({ v, prossime, filtro, children }: {
  v: VistaAgenda;
  prossime: RigaAttivita[];
  filtro: FiltroAgenda;
  children: (s: StatoTrascinamento) => ReactNode;
}) {
  const azioni = useAzioniAttivita();
  const [attivo, setAttivo] = useState<TrascinatoAgenda | null>(null);
  const [anteprima, setAnteprima] = useState<number | null>(null);
  const [provvisori, setProvvisori] = useState<Record<string, Provvisorio>>({});
  const [avviso, setAvviso] = useState<string | null>(null);
  // Arrivano i dati nuovi (dopo lo spostamento, riuscito o no): dicono il vero.
  useEffect(() => setProvvisori({}), [v, prossime]);
  const puntatore = useRef<{ x: number; y: number } | null>(null);
  // Per un blocco: quanto sta il puntatore sotto il bordo alto del blocco. Il blocco si sposta con lui.
  const scarto = useRef(0);

  useEffect(() => {
    if (!attivo) return;
    const muovi = (e: MouseEvent) => { puntatore.current = { x: e.clientX, y: e.clientY }; };
    const tocca = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) puntatore.current = { x: t.clientX, y: t.clientY };
    };
    window.addEventListener('pointermove', muovi);
    window.addEventListener('mousemove', muovi);
    window.addEventListener('touchmove', tocca, { passive: true });
    return () => {
      window.removeEventListener('pointermove', muovi);
      window.removeEventListener('mousemove', muovi);
      window.removeEventListener('touchmove', tocca);
    };
  }, [attivo]);

  const sensori = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 350, tolerance: 8 } }),
  );

  /** Il minuto in cui comincerebbe l'attività rilasciata nella colonna di quel giorno. */
  const inizioNellaColonna = (t: TrascinatoAgenda, data: Data): number | null => {
    const colonna = document.querySelector<HTMLElement>(`[data-colonna="${data}"]`);
    const p = puntatore.current;
    if (!colonna || !p) return null;
    const alto = colonna.getBoundingClientRect().top;
    if (t.tipo === 'card' && t.blocco) {
      return minutoDiRilascio(minutoSotto(p.y - scarto.current, alto, v.griglia), t.blocco.alle - t.blocco.dalle, v.griglia);
    }
    return minutoDiRilascio(minutoSotto(p.y, alto, v.griglia), DURATA_PREDEFINITA, v.griglia);
  };

  const inizio = (e: DragStartEvent) => {
    const t = e.active.data.current as TrascinatoAgenda | undefined;
    const p = coordinate(e.activatorEvent);
    puntatore.current = p;
    scarto.current = t?.tipo === 'card' && t.blocco ? presa.scarto : 0;
    setAvviso(null);
    setAttivo(t ?? null);
  };
  const muovi = (e: DragMoveEvent) => {
    const t = e.active.data.current as TrascinatoAgenda | undefined;
    const dest = e.over?.data.current as DestinazioneAgenda | undefined;
    setAnteprima(t && dest && 'colonna' in dest ? inizioNellaColonna(t, dest.colonna) : null);
  };

  const esegui = async (c: ChiamataAgenda) => {
    if (c.tipo === 'orario') await azioni.orario(c.id, { data: c.data, ora: c.ora, durataMin: c.durataMin });
    else if (c.tipo === 'togli-ora') await azioni.orario(c.id, { ora: null });
    else if (c.tipo === 'togli-data') await azioni.modifica(c.id, { pianificataIl: null });
    else if (c.tipo === 'occorrenza') await azioni.occorrenza(c.ricorrenzaId, { il: c.il, data: c.data });
    else if (c.tipo === 'rinvia') await azioni.rinvia(c.id, c.data);
    else {
      // Un'occorrenza prevista nella griglia: prima nasce al giorno scelto, poi prende l'ora.
      const nata = await azioni.occorrenza(c.ricorrenzaId, { il: c.il, data: c.data });
      if (nata?.id) await azioni.orario(nata.id, { ora: c.ora, durataMin: c.durataMin });
    }
  };

  const fine = ({ active, over }: DragEndEvent) => {
    setAttivo(null);
    setAnteprima(null);
    const t = active.data.current as TrascinatoAgenda | undefined;
    const dest = over?.data.current as DestinazioneAgenda | undefined;
    if (!t || !dest) return;
    const esito = decidiRilascioAgenda(t, dest, 'colonna' in dest ? inizioNellaColonna(t, dest.colonna) : null);
    if (!esito) return;
    const card: CardAgenda = t.tipo === 'card' ? t.riga : { ...t.riga, tipo: 'pianificata', colore: t.riga.scheda?.colore ?? COLORE_RIPIEGO };
    setProvvisori((s) => ({ ...s, [t.riga.id]: { card, verso: esito.verso } }));
    setAvviso(esito.avviso);
    void esegui(esito.chiamata);
  };

  const giorni = conProvvisori(v.giorni, provvisori);
  const restano = prossime.filter((r) => !(r.id in provvisori));
  const entrambi = filtro === 'entrambi';

  return (
    // La destinazione è quella sotto il puntatore (o sotto il dito). Le colonne si rimisurano durante il
    // trascinamento, come nella Settimana: la pagina può scorrere mentre si trascina.
    <DndContext sensors={sensori} collisionDetection={pointerWithin} measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      autoScroll={{ acceleration: 4, threshold: { x: 0.12, y: 0.12 } }}
      onDragStart={inizio} onDragMove={muovi} onDragEnd={fine} onDragCancel={() => { setAttivo(null); setAnteprima(null); }}
      accessibility={{ screenReaderInstructions: { draggable: 'Trascina il task nella griglia per dargli un orario. Invio apre il dettaglio.' } }}>
      {children({ giorni, prossime: restano, attivo, avviso })}
      <DragOverlay dropAnimation={null} modifiers={[aPassi]}>
        {attivo && (attivo.tipo === 'chip' ? (
          <div className="chip-senza-data fantasma"><ContenutoChip r={attivo.riga} />{anteprima !== null && <span className="anteprima-ora">{oraDaMinuti(anteprima)}</span>}</div>
        ) : attivo.blocco ? (
          <div className={`blocco fantasma ${formaBlocco((attivo.blocco.alle - attivo.blocco.dalle) * PX_MINUTO)}`} style={{ '--colore-blocco': attivo.riga.colore } as CSSProperties}>
            <ContenutoBlocco b={{ ...attivo.riga, ...attivo.blocco, corsia: 0, corsie: 1 }} entrambi={entrambi} conScheda={false}
              dalle={anteprima ?? attivo.blocco.dalle} alle={(anteprima ?? attivo.blocco.dalle) + attivo.blocco.alle - attivo.blocco.dalle} />
          </div>
        ) : (
          <div className="voce-agenda fantasma" style={{ '--colore-blocco': attivo.riga.colore } as CSSProperties}>
            <span className="voce-titolo">{attivo.riga.titolo}</span>
            {anteprima !== null && <span className="anteprima-ora">{tratto({ dalle: anteprima, alle: anteprima + DURATA_PREDEFINITA })}</span>}
          </div>
        ))}
      </DragOverlay>
    </DndContext>
  );
}

/** La sigla P accanto al titolo di un'attività personale, quando l'Agenda mostra Entrambi. */
function SiglaPersonale({ a, filtro }: { a: { contesto: Contesto }; filtro: FiltroAgenda }) {
  return filtro === 'entrambi' && a.contesto === 'personale' ? <span className="sigla-personale" title="Personale">P</span> : null;
}

/** Un'attività del giorno senza ora, in «Da collocare»: si trascina nella griglia, un clic apre il dettaglio. */
function VoceDaCollocare({ a, giorno, v, filtro }: { a: CardAgenda; giorno: Data; v: VistaAgenda; filtro: FiltroAgenda }) {
  const apriDettaglio = useApriDettaglio();
  const apriRicorrenza = useApriRicorrenza();
  const bloccata = a.prevista !== undefined && !a.prevista.spostabile;
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({
    id: `voce-${a.id}`, data: { tipo: 'card', riga: a, giorno } satisfies TrascinatoAgenda, disabled: bloccata,
  });
  const apri = () => (a.prevista ? apriRicorrenza(a.ricorrenzaId!) : apriDettaglio(a.id));
  const tasto = (e: KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      apri();
    }
  };
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className="voce-pannello voce-agenda" aria-label={a.titolo}
      style={isDragging ? { opacity: 0.35 } : undefined} onClick={apri} onKeyDown={tasto}>
      <span className="solo-mac"><Maniglia /></span>
      <span className="voce-corpo">
        <span className="voce-titolo">{a.titolo}<SiglaPersonale a={a} filtro={filtro} /></span>
        {(a.scheda || a.area) && (
          <span className="nome-scheda"><i style={{ background: a.scheda?.colore ?? a.colore }} aria-hidden="true" />{a.scheda?.titolo ?? a.area?.nome}</span>
        )}
        <EtichetteCard r={a} giorno={giorno} oggi={v.oggi} domani={v.domani} />
      </span>
    </div>
  );
}

function DaCollocare({ g, v, filtro, attivo }: { g: GiornoAgenda; v: VistaAgenda; filtro: FiltroAgenda; attivo: TrascinatoAgenda | null }) {
  const { setNodeRef, isOver } = useDroppable({ id: `senza-ora-${g.data}`, data: { giorno: g.data } satisfies DestinazioneAgenda });
  const voci = g.senzaOra.filter(visibile(filtro));
  const diOggi = g.data === v.oggi;
  const sotto = (
    <>
      <span className="solo-mac">{diOggi ? 'Task di oggi' : 'Task del giorno'} senza orario · trascinali nella giornata</span>
      <span className="solo-telefono">{diOggi ? 'Task di oggi' : 'Task del giorno'} senza orario · tienili premuti per trascinarli, o aprili per dare l'ora</span>
    </>
  );
  return (
    <div ref={setNodeRef} className={['zona-agenda', isOver && attivo ? 'sopra' : ''].filter(Boolean).join(' ')}>
      <Riquadro titolo="Da collocare" sotto={sotto} conteggio={voci.length}>
        {voci.length === 0
          ? <p className="vuoto riquadro-vuoto">Nessun task senza orario.</p>
          : voci.map((a) => <VoceDaCollocare key={a.id} a={a} giorno={g.data} v={v} filtro={filtro} />)}
      </Riquadro>
    </div>
  );
}

/** La riga «Libero» sopra la griglia di Oggi e Domani: le fasce libere del giorno, e a destra lo stato di Outlook. */
function RigaLibero({ g, v, adesso }: { g: GiornoAgenda; v: VistaAgenda; adesso: Date }) {
  const motivo = g.festa ?? (g.ferie ? 'Ferie' : 'Fine settimana');
  return (
    <div className="agenda-sopra">
      <div className="liberi" aria-label="Fasce libere">
        <b>Libero</b>
        {!g.lavorativo ? <span className="nota">{motivo}: niente fasce libere</span>
          : g.liberi.length === 0 ? <span className="nota">Nessuna fascia libera di almeno mezz'ora</span>
            : g.liberi.map((f) => <span key={f.dalle} className="libero-chip">{tratto(f)}</span>)}
      </div>
      <StatoOutlook calendario={v.calendario} adesso={adesso} />
    </div>
  );
}

/** L'Agenda di Oggi o di Domani: un giorno solo. */
export function AgendaGiorno({ vista, contesto, filtro, pannello }: {
  vista: 'oggi' | 'domani';
  contesto: Contesto;
  filtro: FiltroAgenda;
  pannello: VistaPannello | null;
}) {
  const v = useDati<VistaAgenda>(`/viste/agenda?vista=${vista}&contesto=${contesto}`).dati;
  const adesso = useAdesso();
  const impegno = useImpegnoAperto(v?.giorni ?? [], filtro);
  if (!v) return <p className="vuoto">Caricamento…</p>;
  return (
    <TrascinamentoAgenda v={v} prossime={NESSUNA} filtro={filtro}>
      {({ giorni, attivo, avviso }) => {
        const g = giorni[0];
        return (
          <>
            <RigaLibero g={g} v={v} adesso={adesso.istante} />
            <RiquadriImpegno impegno={impegno} />
            {avviso && <p className="nota avviso-settimana" role="status">{avviso}</p>}
            <div className="con-pannello">
              <div className="colonna-principale">
                <section className="sezione agenda-giorno" aria-label={`Agenda di ${giornoLungoDi(g.data)}`}>
                  {g.festa && <p className="agenda-festa">{g.festa}</p>}
                  <FasciaTuttoIlGiorno g={g} filtro={filtro} onApri={impegno.apri} />
                  <div className="agenda-corpo">
                    <ColonnaOre griglia={v.griglia} />
                    <ColonnaGriglia g={g} griglia={v.griglia} orario={v.orario} filtro={filtro} adesso={g.data === v.oggi ? adesso.ora : null}
                      stretta={false} sopra={attivo !== null} onApriImpegno={impegno.apri} />
                  </div>
                </section>
              </div>
              <div className="pannello">
                <DaCollocare g={g} v={v} filtro={filtro} attivo={attivo} />
                {pannello && <Pannello v={pannello} contesto={contesto} variante={vista} soloInAttesa />}
              </div>
            </div>
          </>
        );
      }}
    </TrascinamentoAgenda>
  );
}

/** Un'attività senza ora nella fascia «Senza orario» della Settimana. */
function CardSenzaOra({ a, giorno, filtro }: { a: CardAgenda; giorno: Data; filtro: FiltroAgenda }) {
  const apriDettaglio = useApriDettaglio();
  const apriRicorrenza = useApriRicorrenza();
  const bloccata = a.prevista !== undefined && !a.prevista.spostabile;
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({
    id: `voce-${a.id}`, data: { tipo: 'card', riga: a, giorno } satisfies TrascinatoAgenda, disabled: bloccata,
  });
  const apri = () => (a.prevista ? apriRicorrenza(a.ricorrenzaId!) : apriDettaglio(a.id));
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className={['chip-agenda', a.prevista ? 'prevista' : '', a.tipo === 'sollecito' ? 'sollecito' : ''].filter(Boolean).join(' ')}
      style={{ '--colore-blocco': a.colore, ...(isDragging ? { opacity: 0.35 } : {}) } as CSSProperties} aria-label={a.titolo} title={a.titolo}
      onClick={apri} onKeyDown={(e) => { if (e.key === 'Enter') apri(); }}>
      {a.titolo}<SiglaPersonale a={a} filtro={filtro} />
    </div>
  );
}

function CellaSenzaOra({ g, filtro, stretta, attivo }: { g: GiornoAgenda; filtro: FiltroAgenda; stretta: boolean; attivo: TrascinatoAgenda | null }) {
  const { setNodeRef, isOver } = useDroppable({ id: `senza-ora-${g.data}`, data: { giorno: g.data } satisfies DestinazioneAgenda });
  return (
    <div ref={setNodeRef} className={['agenda-senza-ora', stretta ? 'stretta' : '', isOver && attivo ? 'sopra' : ''].filter(Boolean).join(' ')}
      role="group" aria-label={`Senza orario, ${giornoLungoDi(g.data)}`}>
      {g.senzaOra.filter(visibile(filtro)).map((a) => <CardSenzaOra key={a.id} a={a} giorno={g.data} filtro={filtro} />)}
    </div>
  );
}

/** L'Agenda della Settimana: sette giorni da oggi. */
export function AgendaSettimana({ contesto, filtro, pannello }: { contesto: Contesto; filtro: FiltroAgenda; pannello: VistaPannello | null }) {
  const v = useDati<VistaAgenda>(`/viste/agenda?vista=settimana&contesto=${contesto}`).dati;
  const adesso = useAdesso();
  const impegno = useImpegnoAperto(v?.giorni ?? [], filtro);
  if (!v) return <p className="vuoto">Caricamento…</p>;
  const vede = visibile(filtro);
  // Sabato e domenica stretti solo nel Lavoro, e solo se non c'è niente da vedere: col Personale servono interi.
  const stretta = (g: GiornoAgenda) => filtro === 'lavoro' && g.weekend
    && !g.blocchi.some(vede) && !g.senzaOra.some(vede) && !g.impegni.some(vede) && !g.tuttoIlGiorno.some(vede);
  const conTuttoIlGiorno = v.giorni.some((g) => g.tuttoIlGiorno.some(vede));
  return (
    <TrascinamentoAgenda v={v} prossime={pannello?.prossimeAzioni ?? NESSUNA} filtro={filtro}>
      {({ giorni, prossime, attivo, avviso }) => {
        const colonne = `52px ${giorni.map((g) => (stretta(g) ? '72px' : 'minmax(130px, 1fr)')).join(' ')}`;
        return (
          <>
            <div className="agenda-sopra">
              <p className="nota aiuto-settimana">
                Trascina un task nella griglia per dargli l'ora, di lato per cambiargli giorno, sulla fascia «Senza orario» per togliergli l'ora. Il bordo in basso cambia la durata.
              </p>
              <StatoOutlook calendario={v.calendario} adesso={adesso.istante} />
            </div>
            <RiquadriImpegno impegno={impegno} />
            {avviso && <p className="nota avviso-settimana" role="status">{avviso}</p>}
            <section className="sezione agenda-settimana" aria-label="Agenda della settimana">
              <div className="agenda-settimana-griglia" style={{ gridTemplateColumns: colonne }}>
                <span className="agenda-angolo" />
                {giorni.map((g, i) => (
                  <div key={g.data} className={['agenda-testa-giorno', g.data === v.oggi ? 'oggi' : '', g.lavorativo ? '' : 'non-lavorativa'].filter(Boolean).join(' ')}>
                    <b>{giornoColonna(g.data, i > 0 ? giorni[i - 1].data : null)}</b>
                    {g.data === v.oggi && <small>Oggi</small>}
                    {g.festa && <small>{g.festa}</small>}
                    {!g.festa && g.ferie && <small>ferie</small>}
                  </div>
                ))}
                {conTuttoIlGiorno && (
                  <>
                    <span className="agenda-etichetta-fascia">Tutto il giorno</span>
                    <span className="agenda-angolo" />
                    {giorni.map((g) => (
                      <div key={g.data} className="agenda-tutto-il-giorno-cella" role="group" aria-label={`Tutto il giorno, ${giornoLungoDi(g.data)}`}>
                        {g.tuttoIlGiorno.filter(vede).map((i) => <ImpegnoTuttoIlGiorno key={i.id} i={i} onApri={impegno.apri} />)}
                      </div>
                    ))}
                  </>
                )}
                <span className="agenda-etichetta-fascia">Senza orario</span>
                <span className="agenda-angolo" />
                {giorni.map((g) => <CellaSenzaOra key={g.data} g={g} filtro={filtro} stretta={stretta(g)} attivo={attivo} />)}
                <ColonnaOre griglia={v.griglia} />
                {giorni.map((g) => (
                  <ColonnaGriglia key={g.data} g={g} griglia={v.griglia} orario={v.orario} filtro={filtro} adesso={g.data === v.oggi ? adesso.ora : null}
                    stretta={stretta(g)} sopra={attivo !== null} settimana onApriImpegno={impegno.apri} />
                ))}
              </div>
            </section>
            <RiquadroSenzaData chip={prossime} attivo={attivo} />
          </>
        );
      }}
    </TrascinamentoAgenda>
  );
}
