// La vista Settimana (specifica del 26 novembre 2026, mockup settimana.png): sette colonne, da oggi
// ai sei giorni dopo, e sotto il riquadro delle prossime azioni senza data. Dal 1° dicembre 2026 anche
// in Agenda (ui/agenda/Agenda.tsx), tranne sull'iPhone: qui sotto c'è l'Elenco.
//
// - Ogni attività sta nel giorno in cui la si troverà in Oggi: la colonna di oggi è Oggi. In ogni
//   colonna: scadute (solo oggi), in scadenza, solleciti, pianificate. Le occorrenze delle ricorrenti
//   che nasceranno nella settimana compaiono come previste.
// - Si trascina una card da un giorno all'altro: cambia la data pianificata (per una delega o
//   un'attesa, il sollecito; per un'occorrenza prevista, nasce lei al giorno scelto). In avanti conta
//   un rinvio, come «Domani». Una card sul riquadro in basso perde la data pianificata (solo i task
//   di una scheda). Un chip del riquadro su un giorno prende quella data.
// - Lo spostamento si vede subito; se il server lo rifiuta la card torna al suo posto e la banda
//   in cima dice perché.
// - Nel Lavoro sabato, domenica, festivi e ferie senza attività sono colonne strette.
//
// Il trascinamento usa @dnd-kit/core: il trascinamento nativo di HTML5 non funziona col tocco di
// Safari su iPhone. Sul Mac parte muovendo il mouse di qualche pixel (un clic apre il dettaglio),
// sull'iPhone con una pressione prolungata, così lo scorrimento resta libero.

import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import {
  DndContext, DragOverlay, MeasuringStrategy, MouseSensor, pointerWithin, TouchSensor, useDraggable, useDroppable, useSensor, useSensors,
  type DragEndEvent, type DragStartEvent,
} from '@dnd-kit/core';
import { etichettaContesto, mostraRinvii, oraCorta, type Data } from '@todo/dominio';
import type { CardSettimana, GiornoSettimana, RigaAttivita, VistaPannello, VistaSettimana } from '../../api';
import { useDati } from '../../dati';
import { useAzioniAttivita } from '../attivita/azioni';
import { useApriDettaglio } from '../attivita/Dettaglio';
import { useContesto } from '../contesto';
import { dataBreve, giornoColonna, giornoLungoDi, intervalloGiorni, quando } from '../formatoData';
import { useApriRicorrenza } from '../ricorrenze/FinestraRicorrenza';
import { AgendaSettimana } from '../agenda/Agenda';
import { EtichettaPercorso } from '../comuni/Percorso';
import { etichettaFiltro, useFiltroAgenda, useModo } from '../agenda/preferenze';
import { ComandiTestata } from '../agenda/Selettori';
import { useTelefono } from '../telefono';
import { Vista } from './Vista';

export type Trascinato = { tipo: 'card'; riga: CardSettimana; giorno: Data } | { tipo: 'chip'; riga: RigaAttivita };
export type Destinazione = { giorno: Data } | { senzaData: true };

/** Una card si può portare sul riquadro in basso: un task di una scheda con la data pianificata. */
export function puoTogliereData(r: RigaAttivita): boolean {
  return r.schedaId !== null && r.personaId === null && r.pianificataIl !== null && !r.prevista;
}

/** Che cosa fa un rilascio: quale chiamata, dove va la card, e l'avviso se finisce oltre la scadenza. */
export type Rilascio = {
  verso: Data | 'senza-data';
  chiamata: { tipo: 'rinvia'; id: string; data: Data } | { tipo: 'occorrenza'; ricorrenzaId: string; il: Data; data: Data } | { tipo: 'togli-data'; id: string };
  avviso: string | null;
};

/**
 * Il rilascio di una card o di un chip. `null` se non cambia niente: lo stesso giorno, o il riquadro
 * in basso per una card che non è un task con la data (una sciolta, una delega, una ricorrente).
 */
export function decidiRilascio(t: Trascinato, dest: Destinazione): Rilascio | null {
  const r = t.riga;
  if ('senzaData' in dest) {
    return t.tipo === 'card' && puoTogliereData(r) ? { verso: 'senza-data', chiamata: { tipo: 'togli-data', id: r.id }, avviso: null } : null;
  }
  const data = dest.giorno;
  if (t.tipo === 'card' && t.giorno === data) return null;
  const chiamata: Rilascio['chiamata'] = r.prevista
    ? { tipo: 'occorrenza', ricorrenzaId: r.ricorrenzaId!, il: r.prevista.il, data }
    : { tipo: 'rinvia', id: r.id, data };
  const oltre = !r.personaId && r.scadenza !== null && data > r.scadenza;
  return { verso: data, chiamata, avviso: oltre ? `«${r.titolo}» ora è oltre la scadenza del ${dataBreve(r.scadenza!)}.` : null };
}

const NOTA_BLOCCATA = 'Si sposta quando nasce l\'occorrenza prima di questa';

export function Settimana() {
  const { contesto } = useContesto();
  const [modo, setModo] = useModo('settimana');
  const [filtro, setFiltro] = useFiltroAgenda(contesto);
  // Sull'iPhone la Settimana resta a elenco (specifica del 30 novembre 2026).
  const telefono = useTelefono();
  const agenda = modo === 'agenda' && !telefono;
  const v = useDati<VistaSettimana>(`/viste/settimana?contesto=${contesto}`).dati;
  const pannello = useDati<VistaPannello>(`/viste/pannello?contesto=${contesto}`).dati;
  const perimetro = agenda ? etichettaFiltro(filtro) : etichettaContesto(contesto);
  const sotto = v ? `${intervalloGiorni(v.giorni[0].data, v.giorni[v.giorni.length - 1].data)} · ${perimetro}` : perimetro;
  return (
    <Vista titolo="Settimana" sotto={sotto} striscia={false}
      destra={<ComandiTestata vista="settimana" modo={modo} onModo={setModo} filtro={filtro} onFiltro={setFiltro} conAgenda={!telefono} />}>
      {agenda ? <AgendaSettimana contesto={contesto} filtro={filtro} pannello={pannello} />
        : v ? <CorpoSettimana v={v} pannello={pannello} /> : <p className="vuoto">Caricamento…</p>}
    </Vista>
  );
}

/** I giorni e i chip con gli spostamenti non ancora confermati dal server. */
function conSpostamenti(giorni: GiornoSettimana[], chip: RigaAttivita[], spostamenti: Record<string, Data | 'senza-data'>, oggi: Data) {
  const ids = Object.keys(spostamenti);
  if (ids.length === 0) return { giorni, chip };
  const trovate = new Map<string, RigaAttivita>();
  for (const g of giorni) for (const a of g.attivita) if (ids.includes(a.id)) trovate.set(a.id, a);
  for (const r of chip) if (ids.includes(r.id)) trovate.set(r.id, r);
  const nuoviGiorni = giorni.map((g) => {
    const restano = g.attivita.filter((a) => !ids.includes(a.id));
    const arrivano = ids
      .filter((id) => spostamenti[id] === g.data && trovate.has(id))
      .map((id) => {
        const r = trovate.get(id)!;
        const tipo = 'tipo' in r ? (r as CardSettimana).tipo : 'pianificata';
        return { ...r, tipo: tipo === 'scaduta' && g.data !== oggi ? 'pianificata' : tipo } as CardSettimana;
      });
    const attivita = [...restano, ...arrivano];
    return { ...g, attivita, stretto: g.nonLavorativo && attivita.length === 0 };
  });
  const nuoviChip = [
    ...chip.filter((r) => !ids.includes(r.id)),
    ...ids.filter((id) => spostamenti[id] === 'senza-data' && trovate.has(id) && !chip.some((r) => r.id === id)).map((id) => trovate.get(id)!),
  ];
  return { giorni: nuoviGiorni, chip: nuoviChip };
}

function CorpoSettimana({ v, pannello }: { v: VistaSettimana; pannello: VistaPannello | null }) {
  const azioni = useAzioniAttivita();
  const [attivo, setAttivo] = useState<Trascinato | null>(null);
  const [spostamenti, setSpostamenti] = useState<Record<string, Data | 'senza-data'>>({});
  const [avviso, setAvviso] = useState<string | null>(null);
  // Arrivano i dati nuovi (dopo lo spostamento, riuscito o no): dicono il vero.
  useEffect(() => setSpostamenti({}), [v, pannello]);

  const sensori = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 350, tolerance: 8 } }),
  );
  const { giorni, chip } = useMemo(
    () => conSpostamenti(v.giorni, pannello?.prossimeAzioni ?? [], spostamenti, v.oggi),
    [v, pannello, spostamenti],
  );


  const inizio = (e: DragStartEvent) => {
    setAvviso(null);
    setAttivo((e.active.data.current as Trascinato | undefined) ?? null);
  };
  const fine = ({ active, over }: DragEndEvent) => {
    setAttivo(null);
    const t = active.data.current as Trascinato | undefined;
    const dest = over?.data.current as Destinazione | undefined;
    const esito = t && dest ? decidiRilascio(t, dest) : null;
    if (!t || !esito) return;
    // Lo spostamento si vede subito; i dati nuovi del server (o il suo rifiuto) lo confermano o lo annullano.
    setSpostamenti((s) => ({ ...s, [t.riga.id]: esito.verso }));
    setAvviso(esito.avviso);
    const c = esito.chiamata;
    if (c.tipo === 'togli-data') void azioni.modifica(c.id, { pianificataIl: null });
    else if (c.tipo === 'occorrenza') void azioni.occorrenza(c.ricorrenzaId, { il: c.il, data: c.data });
    else void azioni.rinvia(c.id, c.data);
  };

  const colonne = giorni.map((g) => (g.stretto ? 'minmax(75px, 0.5fr)' : 'minmax(150px, 1fr)')).join(' ');
  return (
    // La destinazione è la colonna sotto il puntatore (o sotto il dito), non quella più coperta dalla card.
    // Le colonne si rimisurano durante il trascinamento: sull'iPhone la Settimana scorre di lato mentre
    // si trascina, e le misure dell'inizio non varrebbero più. Lo scorrimento automatico al bordo è
    // lento, così ci si ferma sul giorno voluto.
    <DndContext sensors={sensori} collisionDetection={pointerWithin} measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      autoScroll={{ acceleration: 4, threshold: { x: 0.12, y: 0.12 } }}
      onDragStart={inizio} onDragEnd={fine} onDragCancel={() => setAttivo(null)}
      accessibility={{ screenReaderInstructions: { draggable: 'Trascina la card su un altro giorno per spostarla. Invio apre il dettaglio.' } }}>
      <p className="nota aiuto-settimana">
        <span className="solo-mac">Trascina un task da una colonna all'altra per spostarlo di giorno. Dal riquadro in basso pianifichi le prossime azioni senza data.</span>
        <span className="solo-telefono">Tieni premuta una card per spostarla su un altro giorno. Scorri di lato per vedere i giorni.</span>
      </p>
      {avviso && <p className="nota avviso-settimana" role="status">{avviso}</p>}
      <div className={attivo ? 'settimana trascinando' : 'settimana'} style={{ gridTemplateColumns: colonne }}>
        {giorni.map((g, i) => (
          <Colonna key={g.data} g={g} precedente={i > 0 ? giorni[i - 1].data : null} v={v} attivo={attivo} />
        ))}
      </div>
      <RiquadroSenzaData chip={chip} attivo={attivo} />
      <DragOverlay dropAnimation={null}>
        {attivo && (attivo.tipo === 'card'
          ? <div className={classiCard(attivo.riga, true)}><ContenutoCard r={attivo.riga} giorno={attivo.giorno} oggi={v.oggi} domani={v.domani} /></div>
          : <div className="chip-senza-data fantasma"><ContenutoChip r={attivo.riga} /></div>)}
      </DragOverlay>
    </DndContext>
  );
}

function Colonna({ g, precedente, v, attivo }: { g: GiornoSettimana; precedente: Data | null; v: VistaSettimana; attivo: Trascinato | null }) {
  const { setNodeRef, isOver } = useDroppable({ id: `giorno-${g.data}`, data: { giorno: g.data } satisfies Destinazione });
  const oggi = g.data === v.oggi;
  const etichetta = oggi ? 'Oggi' : g.data === v.domani ? 'Domani' : g.attivita.length > 0 ? String(g.attivita.length) : '';
  const classi = ['colonna', oggi ? 'oggi' : '', g.nonLavorativo ? 'non-lavorativa' : '', g.stretto ? 'stretta' : '', isOver && attivo ? 'sopra' : ''];
  return (
    <section ref={setNodeRef} className={classi.filter(Boolean).join(' ')} aria-label={giornoLungoDi(g.data)}>
      <div className="colonna-testa">
        <h2>{giornoColonna(g.data, precedente)}</h2>
        {etichetta && <span>{etichetta}</span>}
      </div>
      <div className="colonna-card">
        {g.attivita.map((r) => <Card key={r.id} r={r} giorno={g.data} oggi={v.oggi} domani={v.domani} />)}
      </div>
    </section>
  );
}

function classiCard(r: CardSettimana, fantasma = false): string {
  return ['card-giorno', r.tipo === 'sollecito' ? 'sollecito' : '', r.prevista ? 'prevista' : '', fantasma ? 'fantasma' : ''].filter(Boolean).join(' ');
}

/** L'etichetta della card: che cosa è nel suo giorno, la regola della ricorrente, i rinvii. */
export function ContenutoCard({ r, giorno, oggi, domani }: { r: CardSettimana; giorno: Data; oggi: Data; domani: Data }) {
  return (
    <>
      <span className="card-titolo">{r.ora && <span className="ora-titolo">{oraCorta(r.ora)} · </span>}{r.titolo}</span>
      <EtichettaPercorso pezzi={r.percorso ?? []} />
      <EtichetteCard r={r} giorno={giorno} oggi={oggi} domani={domani} />
    </>
  );
}

/** Le etichette di una card: scaduta, in scadenza, sollecito, la regola della ricorrente, i rinvii. Anche nell'Agenda. */
export function EtichetteCard({ r, giorno, oggi, domani }: { r: CardSettimana; giorno: Data; oggi: Data; domani: Data }) {
  return (
    <>
      <span className="card-etichette">
        {r.tipo === 'scaduta' && r.scadenza && <span className="b rosso">scaduto {dataBreve(r.scadenza)}</span>}
        {r.tipo === 'in-scadenza' && <span className="b rosso">scade {quando(giorno, oggi, domani)}</span>}
        {r.tipo === 'sollecito' && (r.rispostaArrivataAt
          ? <span className="b ok">risposta arrivata · {r.persona?.nome ?? 'qualcuno'}</span>
          : <span className="b sollecito">sollecito · {r.persona?.nome ?? 'qualcuno'}</span>)}
        {r.ricorrenza && <span className="b info">{r.ricorrenza.regola}</span>}
        {mostraRinvii(r) && <span className="b avv">rinviato {r.rinvii} volte</span>}
      </span>
    </>
  );
}

function Card({ r, giorno, oggi, domani }: { r: CardSettimana; giorno: Data; oggi: Data; domani: Data }) {
  const apriDettaglio = useApriDettaglio();
  const apriRicorrenza = useApriRicorrenza();
  const bloccata = r.prevista !== undefined && !r.prevista.spostabile;
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({
    id: `card-${r.id}`, data: { tipo: 'card', riga: r, giorno } satisfies Trascinato, disabled: bloccata,
  });
  const apri = () => (r.prevista ? apriRicorrenza(r.ricorrenzaId!) : apriDettaglio(r.id));
  const tasto = (e: KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      apri();
    }
  };
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className={classiCard(r)} style={isDragging ? { opacity: 0.35 } : undefined}
      aria-label={r.titolo} title={bloccata ? NOTA_BLOCCATA : undefined} onClick={apri} onKeyDown={tasto}>
      <ContenutoCard r={r} giorno={giorno} oggi={oggi} domani={domani} />
    </div>
  );
}

export function ContenutoChip({ r }: { r: RigaAttivita }) {
  return (
    <>
      {r.scheda && <i style={{ background: r.scheda.colore }} aria-hidden="true" />}
      <span className="chip-titolo">{r.titolo}</span>
      {r.scheda && <span className="chip-scheda">· {r.scheda.titolo}</span>}
    </>
  );
}

export function Chip({ r }: { r: RigaAttivita }) {
  const apriDettaglio = useApriDettaglio();
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: `chip-${r.id}`, data: { tipo: 'chip', riga: r } satisfies Trascinato });
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className="chip-senza-data" style={isDragging ? { opacity: 0.35 } : undefined}
      aria-label={r.titolo} onClick={() => apriDettaglio(r.id)} onKeyDown={(e) => { if (e.key === 'Enter') apriDettaglio(r.id); }}>
      <ContenutoChip r={r} />
    </div>
  );
}

export function RiquadroSenzaData({ chip, attivo }: { chip: RigaAttivita[]; attivo: Trascinato | null }) {
  const { setNodeRef, isOver } = useDroppable({ id: 'senza-data', data: { senzaData: true } satisfies Destinazione });
  const ammesso = attivo?.tipo === 'card' && puoTogliereData(attivo.riga);
  return (
    <section ref={setNodeRef} className={['sezione', 'riquadro-senza-data', isOver && ammesso ? 'sopra' : ''].filter(Boolean).join(' ')}
      aria-label="Prossime azioni senza data">
      <div className="sezione-testa">
        <h2>Prossime azioni senza data</h2>
        <span className="conteggio-sezione solo-mac">trascina su un giorno per pianificare · trascina qui per togliere la data</span>
        <span className="conteggio-sezione solo-telefono">{chip.length}</span>
      </div>
      <div className="elenco-chip">
        {chip.length === 0
          ? <p className="vuoto">Nessuna prossima azione senza data: i task delle attività attive hanno tutti un giorno.</p>
          : chip.map((r) => <Chip key={r.id} r={r} />)}
      </div>
    </section>
  );
}
