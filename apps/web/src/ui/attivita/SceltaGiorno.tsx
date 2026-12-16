// «Scegli giorno…»: il riquadro ancorato al pulsante (bozza: il riquadro «Sposta a» in Oggi).
//
// Dentro: le scorciatoie dei prossimi giorni utili, il calendario del mese con oggi evidenziato e la
// scadenza dell'attività segnata in teal. Nel Lavoro i giorni non lavorativi sono spenti, ma si
// possono scegliere lo stesso: una scelta esplicita vale.
//
// ⚠️ Non è una Finestra (design.md §10): non ha velo e sta vicino al pulsante. Si disegna in un
// portale con posizione fissa, perché le sezioni hanno `overflow: hidden` e lo taglierebbero. Si
// chiude con Esc, con un clic fuori e quando la vista scorre (resterebbe staccato dal pulsante).

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { aggiungiGiorni, eLavorativo, giornoDellaSettimana, type Contesto, type Data } from '@todo/dominio';
import { giornoTasto, meseAnno } from '../formatoData';

const LARGHEZZA = 300;
const INTESTAZIONE = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];

export interface PropsSceltaGiorno {
  oggi: Data;
  scorciatoie: Data[];
  ferie: Data[];
  contesto: Contesto;
  scadenza: Data | null;
  pianificataIl: Data | null;
  onScegli: (data: Data) => void;
  /** «Un giorno», accanto alle scorciatoie: l'attività esce dalle viste senza data. */
  onUnGiorno?: () => void;
  /** Il titolo del riquadro. Predefinito: «Sposta a». */
  titolo?: string;
  /** Per un'attività nuova: le scorciatoie partono da «Oggi» e «Domani». */
  domani?: Data;
  /** «Senza data», in fondo alle scorciatoie: l'attività nuova non ha una data pianificata. */
  onSenzaData?: () => void;
}

/** Le date del mese, a settimane da lunedì: `null` per le caselle vuote. */
export function settimaneDelMese(anno: number, mese: number): Array<Array<Data | null>> {
  const primo = `${anno}-${String(mese).padStart(2, '0')}-01`;
  const vuote = (giornoDellaSettimana(primo) + 6) % 7; // lunedì = 0
  const giorni: Array<Data | null> = Array(vuote).fill(null);
  for (let d = primo; Number(d.slice(5, 7)) === mese; d = aggiungiGiorni(d, 1)) giorni.push(d);
  while (giorni.length % 7) giorni.push(null);
  const settimane: Array<Array<Data | null>> = [];
  for (let i = 0; i < giorni.length; i += 7) settimane.push(giorni.slice(i, i + 7));
  return settimane;
}

function Calendario({ oggi, scadenza, pianificataIl, ferie, contesto, onScegli }: Pick<PropsSceltaGiorno, 'oggi' | 'scadenza' | 'pianificataIl' | 'ferie' | 'contesto' | 'onScegli'>) {
  const [anno, setAnno] = useState(Number(oggi.slice(0, 4)));
  const [mese, setMese] = useState(Number(oggi.slice(5, 7)));
  const sposta = (delta: number) => {
    const m = mese - 1 + delta;
    setAnno(anno + Math.floor(m / 12));
    setMese(((m % 12) + 12) % 12 + 1);
  };
  const quiOggi = anno === Number(oggi.slice(0, 4)) && mese === Number(oggi.slice(5, 7));

  return (
    <div className="calendario">
      <div className="calendario-testa">
        <button type="button" className="calendario-freccia" onClick={() => sposta(-1)} disabled={quiOggi} aria-label="Mese precedente">‹</button>
        <span>{meseAnno(anno, mese)}</span>
        <button type="button" className="calendario-freccia" onClick={() => sposta(1)} aria-label="Mese successivo">›</button>
      </div>
      <div className="calendario-griglia" role="grid">
        {INTESTAZIONE.map((g, i) => <span key={i} className="calendario-intestazione" aria-hidden="true">{g}</span>)}
        {settimaneDelMese(anno, mese).flat().map((d, i) => {
          if (!d) return <span key={i} />;
          const classi = [
            'giorno',
            d === oggi ? 'oggi' : '',
            d === scadenza ? 'scadenza' : '',
            d === pianificataIl ? 'pianificata' : '',
            contesto === 'lavoro' && !eLavorativo(d, ferie) ? 'spento' : '',
          ].filter(Boolean).join(' ');
          const etichetta = [d === oggi ? 'oggi' : '', d === scadenza ? 'scadenza' : ''].filter(Boolean).join(', ');
          return (
            <button key={d} type="button" className={classi} disabled={d < oggi} onClick={() => onScegli(d)}
              aria-label={`${Number(d.slice(8))} ${meseAnno(anno, mese)}${etichetta ? `, ${etichetta}` : ''}`}>
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Il contenuto del riquadro, senza posizione: si usa anche nei test. */
export function ContenutoSceltaGiorno(p: PropsSceltaGiorno) {
  return (
    <>
      <div className="scelta-titolo">{p.titolo ?? 'Sposta a'}</div>
      <div className="scelta-scorciatoie">
        {p.domani && (
          <>
            <button type="button" aria-pressed={p.pianificataIl === p.oggi} onClick={() => p.onScegli(p.oggi)}>Oggi</button>
            <button type="button" aria-pressed={p.pianificataIl === p.domani} onClick={() => p.onScegli(p.domani!)}>Domani</button>
          </>
        )}
        {p.scorciatoie.map((d) => (
          <button key={d} type="button" aria-pressed={p.domani ? p.pianificataIl === d : undefined} onClick={() => p.onScegli(d)}>{giornoTasto(d)}</button>
        ))}
        {p.onUnGiorno && <button type="button" onClick={p.onUnGiorno}>Un giorno</button>}
        {p.onSenzaData && <button type="button" aria-pressed={p.pianificataIl === null} onClick={p.onSenzaData}>Senza data</button>}
      </div>
      <Calendario {...p} />
      {p.scadenza && (
        <div className="sotto">{giornoTasto(p.scadenza)} è la scadenza del task: è segnata in teal.</div>
      )}
    </>
  );
}

/** Il pulsante «Scegli giorno…» con il suo riquadro. `descrizione` è il nome per i lettori di schermo, se l'etichetta non basta. */
export function PulsanteSceltaGiorno(p: PropsSceltaGiorno & { id?: string; etichetta?: string; descrizione?: string; classe?: string }) {
  const [aperto, setAperto] = useState(false);
  const pulsante = useRef<HTMLButtonElement>(null);
  const riquadro = useRef<HTMLDivElement>(null);
  const [posizione, setPosizione] = useState<{ top?: number; bottom?: number; left: number; width: number } | null>(null);

  useLayoutEffect(() => {
    if (!aperto || !pulsante.current) return;
    const r = pulsante.current.getBoundingClientRect();
    // Sul telefono il riquadro prende quasi tutta la larghezza, con 8px di margine.
    const width = Math.min(LARGHEZZA, window.innerWidth - 16);
    const left = Math.max(8, Math.min(r.right - width, window.innerWidth - width - 8));
    // Sotto il pulsante se c'è posto, altrimenti sopra.
    setPosizione(r.bottom + 380 < window.innerHeight ? { top: r.bottom + 4, left, width } : { bottom: window.innerHeight - r.top + 4, left, width });
  }, [aperto]);

  useEffect(() => {
    if (!aperto) return;
    const chiudi = () => setAperto(false);
    const fuori = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!riquadro.current?.contains(t) && !pulsante.current?.contains(t)) chiudi();
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      chiudi();
      pulsante.current?.focus();
    };
    const scorre = (e: Event) => {
      if (!riquadro.current?.contains(e.target as Node)) chiudi();
    };
    document.addEventListener('mousedown', fuori);
    window.addEventListener('keydown', esc);
    window.addEventListener('scroll', scorre, true);
    riquadro.current?.querySelector('button')?.focus();
    return () => {
      document.removeEventListener('mousedown', fuori);
      window.removeEventListener('keydown', esc);
      window.removeEventListener('scroll', scorre, true);
    };
  }, [aperto, posizione]);

  return (
    <>
      <button ref={pulsante} id={p.id} type="button" className={p.classe} aria-label={p.descrizione} aria-expanded={aperto} aria-haspopup="dialog" onClick={() => setAperto((a) => !a)}>
        {p.etichetta ?? 'Scegli giorno…'}
      </button>
      {aperto && createPortal(
        <div ref={riquadro} className="scelta-giorno" role="dialog" aria-label="Scegli giorno"
          style={{ ...(posizione ?? { top: 0, left: 0, width: LARGHEZZA }), visibility: posizione ? 'visible' : 'hidden' }}>
          <ContenutoSceltaGiorno {...p} onScegli={(d) => { setAperto(false); p.onScegli(d); }}
            onUnGiorno={p.onUnGiorno && (() => { setAperto(false); p.onUnGiorno!(); })}
            onSenzaData={p.onSenzaData && (() => { setAperto(false); p.onSenzaData!(); })} />
        </div>,
        document.body,
      )}
    </>
  );
}
