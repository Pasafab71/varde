// La griglia oraria dell'Agenda (mockup agenda-calendario.html): la colonna delle ore e una colonna per
// giorno, a passi di mezz'ora. Fuori dall'orario di lavoro il fondo è tratteggiato (non nel fine
// settimana, nei festivi e nelle ferie); le fasce libere hanno il fondo chiaro e il bordo tratteggiato;
// in Oggi la linea rossa segna l'ora attuale.
//
// Le attività con l'ora sono blocchi bianchi con il bordo sinistro del colore dell'Area: casella per
// completarle, orario, titolo, e la scheda se il blocco è abbastanza alto. Sotto di loro gli impegni di
// Outlook, grigi e in sola lettura (Impegni.tsx). Un blocco si trascina per
// cambiare orario (o giorno, nella Settimana), e si allunga tirando il bordo in basso, a passi di 15
// minuti. Un clic apre il dettaglio.

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as EventoPuntatore } from 'react';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import {
  affianca, alPasso, DURATA_MASSIMA, DURATA_MINIMA, minutiDi, oraCorta, oraDaMinuti, type Data, type Intervallo,
} from '@todo/dominio';
import type { BloccoAgenda, GiornoAgenda, ImpegnoAgenda } from '../../api';
import { BloccoImpegno, impegnoSotto, testoSovrapposizione } from './Impegni';
import { formaBlocco, RIGA, righeBrevi } from './forme';
import { useAzioniAttivita } from '../attivita/azioni';
import { useApriDettaglio } from '../attivita/Dettaglio';
import { PX_MINUTO, type TrascinatoAgenda } from './rilascio';
import { visibile, type FiltroAgenda } from './preferenze';

export type Ore = { dalle: number; alle: number };

/**
 * Dove si è preso l'ultimo blocco: quanti pixel sotto il suo bordo alto. Il blocco segue il puntatore
 * tenendo questa distanza, così cade dove lo si vede. Un puntatore alla volta: basta un valore solo.
 */
export const presa = { scarto: 0 };

const y = (minuto: number, griglia: Ore) => (minuto - griglia.dalle * 60) * PX_MINUTO;
const altezza = (griglia: Ore) => (griglia.alle - griglia.dalle) * 60 * PX_MINUTO;

/** «9:00–9:30»: un tratto in minuti, come si legge. */
export const tratto = (t: Intervallo) => `${oraCorta(oraDaMinuti(t.dalle))}–${oraCorta(oraDaMinuti(t.alle))}`;

/** La colonna delle ore, a sinistra. */
export function ColonnaOre({ griglia }: { griglia: Ore }) {
  const ore = Array.from({ length: griglia.alle - griglia.dalle + 1 }, (_, i) => griglia.dalle + i);
  return (
    <div className="agenda-ore" style={{ height: altezza(griglia) }} aria-hidden="true">
      {ore.map((h) => <span key={h} style={{ top: y(h * 60, griglia) }}>{h}:00</span>)}
    </div>
  );
}

/** Un blocco ancora da salvare, o mentre si allunga: inizio e fine provvisori. */
function useDurata(b: BloccoAgenda) {
  const [durata, setDurata] = useState<number | null>(null);
  // Arrivano i dati nuovi: dicono il vero.
  useEffect(() => setDurata(null), [b.dalle, b.alle, b.id]);
  return [durata, setDurata] as const;
}


/**
 * Il contenuto di un blocco: anche quello che segue il puntatore mentre si trascina.
 *
 * - Fino a 20 minuti, una riga sola: «9:15 Stand up»;
 * - fino a 40 minuti, ora e titolo di seguito, sulle righe che ci stanno;
 * - più lunghi, l'orario sopra, il titolo sotto, e la scheda se resta posto.
 */
export function ContenutoBlocco({ b, dalle, alle, entrambi, conScheda }: { b: BloccoAgenda; dalle: number; alle: number; entrambi: boolean; conScheda: boolean }) {
  const alto = (alle - dalle) * PX_MINUTO;
  const forma = formaBlocco(alto);
  const sigla = entrambi && b.contesto === 'personale' ? <span className="sigla-personale" title="Personale">P</span> : null;
  if (forma !== 'pieno') {
    const righe = forma === 'corto' ? 1 : righeBrevi(alto);
    return (
      <span className="blocco-riga" style={{ WebkitLineClamp: righe }}>
        <span className="blocco-ora">{oraCorta(oraDaMinuti(dalle))}</span> <span className="blocco-titolo">{b.titolo}</span>{sigla}
      </span>
    );
  }
  const scheda = conScheda && (b.scheda || b.area) ? (b.scheda?.titolo ?? b.area?.nome) : null;
  const righeTitolo = Math.max(1, Math.min(3, Math.floor((alto - 27 - (scheda ? 14 : 0)) / RIGA)));
  return (
    <>
      <span className="blocco-ora">{tratto({ dalle, alle })}</span>
      <span className="blocco-titolo" style={{ WebkitLineClamp: righeTitolo }}>{b.titolo}{sigla}</span>
      {scheda && <span className="blocco-scheda"><i style={{ background: b.scheda?.colore ?? b.colore }} aria-hidden="true" />{scheda}</span>}
    </>
  );
}

function Blocco({ b, giorno, griglia, entrambi, stretto, sotto, scostamento }: {
  b: BloccoAgenda;
  giorno: Data;
  griglia: Ore;
  entrambi: boolean;
  stretto: boolean;
  /** L'impegno di Outlook che il blocco copre: il blocco si sposta a destra e lo dice. */
  sotto: ImpegnoAgenda | null;
  /** Quanta parte della colonna lascia libera a sinistra, in percentuale, per leggere l'impegno sotto. */
  scostamento: number;
}) {
  const azioni = useAzioniAttivita();
  const apriDettaglio = useApriDettaglio();
  const [durata, setDurata] = useDurata(b);
  const durataAttuale = useRef<number | null>(null);
  const trascinato: TrascinatoAgenda = { tipo: 'card', riga: b, giorno, blocco: { dalle: b.dalle, alle: b.alle } };
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: `blocco-${b.id}`, data: trascinato });
  const [segnata, setSegnata] = useState(false);
  const alle = durata !== null ? b.dalle + durata : b.alle;
  const alto = (alle - b.dalle) * PX_MINUTO;
  const forma = formaBlocco(alto);
  const parte = (100 - scostamento) / b.corsie;
  const stile = {
    top: y(b.dalle, griglia) + 1,
    height: alto - 2,
    left: `calc(${scostamento + b.corsia * parte}% + 3px)`,
    width: `calc(${parte}% - 6px)`,
    '--colore-blocco': b.colore,
  } as CSSProperties;

  // Il bordo in basso allunga o accorcia il blocco, a passi di 15 minuti: da 15 minuti alla fine della griglia.
  const allunga = (e: EventoPuntatore<HTMLSpanElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const maniglia = e.currentTarget;
    maniglia.setPointerCapture?.(e.pointerId);
    const y0 = e.clientY;
    const prima = b.alle - b.dalle;
    const massima = Math.min(DURATA_MASSIMA, griglia.alle * 60 - b.dalle);
    const muovi = (ev: PointerEvent) => {
      const d = Math.min(massima, Math.max(DURATA_MINIMA, prima + alPasso((ev.clientY - y0) / PX_MINUTO)));
      durataAttuale.current = d;
      setDurata(d);
    };
    const fine = () => {
      maniglia.removeEventListener('pointermove', muovi);
      maniglia.removeEventListener('pointerup', fine);
      maniglia.removeEventListener('pointercancel', fine);
      const d = durataAttuale.current;
      durataAttuale.current = null;
      if (d !== null && d !== prima) void azioni.orario(b.id, { durataMin: d });
      else setDurata(null);
    };
    maniglia.addEventListener('pointermove', muovi);
    maniglia.addEventListener('pointerup', fine);
    maniglia.addEventListener('pointercancel', fine);
  };
  const tasto = (e: KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      apriDettaglio(b.id);
    }
  };

  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className={`blocco ${forma}${sotto ? ' sopra-impegno' : ''}`}
      title={sotto ? testoSovrapposizione(sotto) : undefined}
      style={{ ...stile, ...(isDragging ? { opacity: 0.35 } : {}) }} aria-label={`${tratto({ dalle: b.dalle, alle })} ${b.titolo}`}
      onPointerDownCapture={(e) => { presa.scarto = e.clientY - e.currentTarget.getBoundingClientRect().top; }}
      onClick={() => apriDettaglio(b.id)} onKeyDown={tasto}>
      <ContenutoBlocco b={b} dalle={b.dalle} alle={alle} entrambi={entrambi} conScheda={!stretto && !sotto && alto >= 64} />
      {sotto && forma === 'pieno' && <span className="sovrapposizione">{testoSovrapposizione(sotto)}</span>}
      <input type="checkbox" className="blocco-casella" checked={segnata} aria-label={`Segna fatto: ${b.titolo}`}
        onMouseDown={(e) => e.stopPropagation()} onTouchStart={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}
        onChange={() => { setSegnata(true); void azioni.fatta(b.id); }} />
      <span className="blocco-maniglia" aria-hidden="true" onPointerDown={allunga}
        onMouseDown={(e) => e.stopPropagation()} onTouchStart={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()} />
    </div>
  );
}

/**
 * La colonna di un giorno: le righe delle ore, il fuori orario, le fasce libere, i blocchi (solo quelli
 * che il filtro lascia vedere, riaffiancati fra loro) e la linea di adesso.
 */
export function ColonnaGriglia({ g, griglia, orario, filtro, adesso, stretta, sopra, settimana, onApriImpegno }: {
  g: GiornoAgenda;
  griglia: Ore;
  orario: Intervallo;
  filtro: FiltroAgenda;
  /** L'ora di adesso, solo nella colonna di oggi. */
  adesso: string | null;
  stretta: boolean;
  sopra: boolean;
  /** Nella Settimana le colonne sono strette: un'attività sopra un impegno si sposta di meno. */
  settimana?: boolean;
  onApriImpegno: (i: ImpegnoAgenda, el: HTMLElement) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `colonna-${g.data}`, data: { colonna: g.data } });
  const vede = visibile(filtro);
  const blocchi = affianca(g.blocchi.filter(vede).map((b) => ({ ...b })));
  const impegni = affianca(g.impegni.filter(vede).map((i) => ({ ...i })));
  const apri = (i: ImpegnoAgenda, el: HTMLElement) => onApriImpegno(i, el);
  const mezzore = Array.from({ length: (griglia.alle - griglia.dalle) * 2 }, (_, i) => griglia.dalle * 60 + i * 30);
  const minutoAdesso = adesso ? minutiDi(adesso) : null;
  const classi = ['agenda-colonna', stretta ? 'stretta' : '', g.lavorativo ? '' : 'non-lavorativa', isOver && sopra ? 'sopra' : ''];
  return (
    <div ref={setNodeRef} className={classi.filter(Boolean).join(' ')} style={{ height: altezza(griglia) }} data-colonna={g.data}>
      {mezzore.map((m) => <span key={m} className={m % 60 ? 'riga-mezzora' : 'riga-ora'} style={{ top: y(m, griglia) }} aria-hidden="true" />)}
      {g.lavorativo && (
        <>
          <span className="fuori-orario" style={{ top: 0, height: Math.max(0, y(orario.dalle, griglia)) }} aria-hidden="true" />
          <span className="fuori-orario" style={{ top: y(orario.alle, griglia), bottom: 0 }} aria-hidden="true" />
        </>
      )}
      {g.liberi.map((f) => (
        <span key={f.dalle} className="fascia-libera" style={{ top: y(f.dalle, griglia) + 1, height: (f.alle - f.dalle) * PX_MINUTO - 2 }}
          title={`libero ${tratto(f)}`}>
          <span>libero {tratto(f)}</span>
        </span>
      ))}
      {impegni.map((i) => <BloccoImpegno key={i.id} i={i} griglia={griglia} onApri={apri} />)}
      {blocchi.map((b) => {
        // Le attività stanno sopra gli impegni: una che ne copre uno si sposta a destra quel tanto che
        // lascia leggere l'impegno, e lo dice. Varde non la sposta d'orario.
        const sotto = impegnoSotto(b, impegni);
        return (
          <Blocco key={b.id} b={b} giorno={g.data} griglia={griglia} entrambi={filtro === 'entrambi'} stretto={stretta}
            sotto={sotto} scostamento={sotto ? (settimana ? 18 : 30) : 0} />
        );
      })}
      {minutoAdesso !== null && minutoAdesso >= griglia.dalle * 60 && minutoAdesso <= griglia.alle * 60 && (
        <span className="linea-adesso" style={{ top: y(minutoAdesso, griglia) }} aria-label={`Adesso, ${oraCorta(adesso!)}`} />
      )}
    </div>
  );
}
