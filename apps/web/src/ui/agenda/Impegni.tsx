// Gli impegni del calendario di Outlook nell'Agenda (specifica del 30 novembre 2026, mockup
// agenda-calendario.html, schermate 1, 3 e 4): in sola lettura.
//
// - Ogni impegno è un blocco grigio nella sua fascia oraria, con orario, oggetto e un piccolo segno di
//   Outlook nell'angolo. Provvisorio: fondo più chiaro e bordo tratteggiato. Fuori sede e altrove: con
//   un'etichetta breve. Personale: fondo caldo. Uno di 15–20 minuti sta su una riga sola.
// - Un clic apre un riquadro con oggetto, giorno e orario, luogo, organizzatore, stato, gli altri
//   impegni nello stesso orario, e la riga della sola lettura. Nessun comando di modifica, tranne
//   «Togli dall'Agenda…» per un impegno provvisorio (2 dicembre 2026): Varde non lo mostra più, e in
//   Outlook resta com'è.
// - Lo stato del calendario: «Outlook · aggiornato alle 11:15», o l'avviso ambra se l'ultima fotografia
//   è di più di 2 ore fa, o «Calendario di Outlook non collegato».

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { calendarioVecchio, giornoDi, oraCorta, oraDaMinuti, oraDi, siPuoTogliere, type Contesto } from '@todo/dominio';
import { scrivi, type ImpegnoAgenda, type VistaAgenda } from '../../api';
import { useModifica } from '../../dati';
import { Finestra } from '../comuni/Finestra';
import { dataBreve, giornoLungoDi } from '../formatoData';
import { formaBlocco, righeBrevi } from './forme';
import { PX_MINUTO } from './rilascio';


const ETICHETTE_STATO: Record<ImpegnoAgenda['stato'], string> = {
  occupato: 'occupato', provvisorio: 'provvisorio', fuori_sede: 'fuori sede', altrove: 'altrove', libero: 'libero',
};

/** L'oggetto, o un ripiego se l'impegno non ne ha. */
export const oggettoDi = (i: Pick<ImpegnoAgenda, 'oggetto'>) => i.oggetto ?? 'Impegno senza oggetto';

/** «10:00–11:00», con le ore vere dell'impegno (anche se nel giorno se ne vede solo un tratto). */
export function orarioImpegno(i: Pick<ImpegnoAgenda, 'inizio' | 'fine'>): string {
  return `${oraCorta(oraDi(i.inizio))}–${oraCorta(oraDi(i.fine))}`;
}

/** Il segno di Outlook: un quadratino blu, come l'icona dell'app. */
export function SegnoOutlook() {
  return <i className="segno-outlook" aria-hidden="true" />;
}

/** Un impegno nella griglia. */
export function BloccoImpegno({ i, griglia, stile, onApri }: {
  i: ImpegnoAgenda & { corsia: number; corsie: number };
  griglia: { dalle: number };
  stile?: CSSProperties;
  onApri: (i: ImpegnoAgenda, el: HTMLElement) => void;
}) {
  const alto = (i.alle - i.dalle) * PX_MINUTO;
  const forma = formaBlocco(alto);
  const classi = ['impegno', i.stato.replace('_', '-'), i.contesto === 'personale' ? 'personale' : '', forma === 'pieno' ? '' : forma];
  const etichetta = i.stato === 'fuori_sede' || i.stato === 'altrove' ? <span className="etichetta-impegno">{ETICHETTE_STATO[i.stato]}</span> : null;
  return (
    <button type="button" className={classi.filter(Boolean).join(' ')} aria-label={`Impegno di Outlook: ${orarioImpegno(i)} ${oggettoDi(i)}`}
      style={{
        top: (i.dalle - griglia.dalle * 60) * PX_MINUTO + 1,
        height: alto - 2,
        left: `calc(${(i.corsia * 100) / i.corsie}% + 3px)`,
        width: `calc(${100 / i.corsie}% - 6px)`,
        ...stile,
      }}
      onClick={(e) => { e.stopPropagation(); onApri(i, e.currentTarget); }}>
      <SegnoOutlook />
      {forma !== 'pieno' ? (
        <span className="impegno-riga" style={{ WebkitLineClamp: forma === 'corto' ? 1 : righeBrevi(alto) }}>
          <span className="impegno-ora">{oraCorta(oraDaMinuti(i.dalle))}</span> <span className="impegno-oggetto-breve">{oggettoDi(i)}</span>
        </span>
      ) : (
        <>
          <span className="impegno-ora">{orarioImpegno(i)}{etichetta}</span>
          <span className="impegno-oggetto">{oggettoDi(i)}</span>
        </>
      )}
    </button>
  );
}

/** Un impegno di tutto il giorno, nella fascia sopra la griglia. */
export function ImpegnoTuttoIlGiorno({ i, onApri }: { i: ImpegnoAgenda; onApri: (i: ImpegnoAgenda, el: HTMLElement) => void }) {
  const classi = ['impegno', 'tutto', i.stato.replace('_', '-'), i.contesto === 'personale' ? 'personale' : ''];
  return (
    <button type="button" className={classi.filter(Boolean).join(' ')} aria-label={`Impegno di Outlook, tutto il giorno: ${oggettoDi(i)}`}
      title={oggettoDi(i)} onClick={(e) => onApri(i, e.currentTarget)}>
      <SegnoOutlook />
      <span className="impegno-riga">{oggettoDi(i)}</span>
    </button>
  );
}

/** Quando si fa un impegno, come si legge: «martedì 1 dicembre, 10:00–11:00», «… tutto il giorno». */
export function quandoImpegno(i: Pick<ImpegnoAgenda, 'inizio' | 'fine' | 'tuttoIlGiorno'>): string {
  const primo = giornoDi(i.inizio);
  if (i.tuttoIlGiorno) {
    const ultimo = giornoDi(new Date(new Date(i.fine).getTime() - 1));
    return ultimo > primo ? `da ${dataBreve(primo)} a ${dataBreve(ultimo)}, tutto il giorno` : `${giornoLungoDi(primo).toLowerCase()}, tutto il giorno`;
  }
  const ultimo = giornoDi(i.fine);
  if (ultimo !== primo) return `da ${dataBreve(primo)} ${oraCorta(oraDi(i.inizio))} a ${dataBreve(ultimo)} ${oraCorta(oraDi(i.fine))}`;
  return `${giornoLungoDi(primo).toLowerCase()}, ${orarioImpegno(i)}`;
}

/** Un impegno aperto: quale, dove sta il suo blocco, e gli altri dello stesso orario. */
export interface ImpegnoAperto {
  i: ImpegnoAgenda;
  rect: { top: number; left: number; right: number; bottom: number };
  stessi: ImpegnoAgenda[];
}

/**
 * Il riquadro di un impegno: si chiude con la ✕, con Esc o con un clic fuori. Per un impegno provvisorio
 * c'è «Togli dall'Agenda…»: la finestra di conferma la apre l'Agenda, perché il riquadro si chiude al
 * primo clic fuori.
 */
export function RiquadroImpegno({ aperto, onChiudi, onTogli }: { aperto: ImpegnoAperto; onChiudi: () => void; onTogli?: (i: ImpegnoAgenda) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const { i, rect, stessi } = aperto;
  useEffect(() => {
    const larghezza = ref.current?.offsetWidth ?? 300;
    const alto = ref.current?.offsetHeight ?? 240;
    const left = rect.right + 8 + larghezza <= window.innerWidth - 8 ? rect.right + 8 : Math.max(8, rect.left - 8 - larghezza);
    const top = Math.min(Math.max(8, rect.top - 10), Math.max(8, window.innerHeight - alto - 8));
    setPos({ left, top });
  }, [rect]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onChiudi(); };
    const fuori = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onChiudi(); };
    window.addEventListener('keydown', esc);
    document.addEventListener('mousedown', fuori);
    return () => {
      window.removeEventListener('keydown', esc);
      document.removeEventListener('mousedown', fuori);
    };
  }, [onChiudi]);
  const provvisorio = i.stato === 'provvisorio';
  return (
    <div ref={ref} className="riquadro-impegno" role="dialog" aria-label={`Impegno di Outlook: ${oggettoDi(i)}`}
      style={pos ? { left: pos.left, top: pos.top } : { visibility: 'hidden' }}>
      <button type="button" className="riquadro-impegno-chiudi" aria-label="Chiudi" onClick={onChiudi}>✕</button>
      <div className="fonte-impegno"><SegnoOutlook />Impegno di Outlook</div>
      <h3>{oggettoDi(i)}</h3>
      <dl>
        <dt>Quando</dt><dd>{quandoImpegno(i)}</dd>
        <dt>Dove</dt><dd>{i.luogo ?? 'non indicato'}</dd>
        <dt>Organizza</dt><dd>{i.organizzatore ?? 'non indicato'}</dd>
        <dt>Stato</dt>
        <dd>
          <span className={`stato-impegno ${i.stato.replace('_', '-')}`}>{ETICHETTE_STATO[i.stato]}</span>
          {provvisorio && ' · in forse, o non hai ancora risposto'}
        </dd>
      </dl>
      {stessi.length > 0 && <p className="stesso-orario">Nello stesso orario: {stessi.map(oggettoDi).join(', ')}</p>}
      <p className="sola-lettura">In sola lettura. Si accetta, si sposta o si cancella in Outlook; Varde lo vede al giro successivo, entro 15 minuti.</p>
      {onTogli && siPuoTogliere(i) && (
        <div className="comandi-impegno">
          <button type="button" className="pericolo" onClick={() => onTogli(i)}>Togli dall'Agenda…</button>
        </div>
      )}
    </div>
  );
}

/**
 * La conferma di «Togli dall'Agenda…» (2 dicembre 2026): dice che cosa cambia in Varde, che in Outlook
 * non cambia niente e come l'impegno torna.
 */
export function FinestraTogliImpegno({ i, onChiudi }: { i: ImpegnoAgenda; onChiudi: () => void }) {
  const modifica = useModifica();
  const togli = async () => {
    onChiudi();
    await modifica(() => scrivi.togliImpegno(i.id));
  };
  return (
    <Finestra titolo="Togli l'impegno dall'Agenda" sotto={oggettoDi(i)} formato="S" onChiudi={onChiudi}
      azioni={<><button type="button" onClick={onChiudi}>Annulla</button><button type="button" className="distruttivo" onClick={togli}>Togli dall'Agenda</button></>}>
      <p>L'impegno di {quandoImpegno(i)} sparisce dall'Agenda e non occupa più le fasce libere. Il giro successivo del calendario non lo rimette.</p>
      <p>In Outlook l'impegno resta com'è. Se lo accetti in Outlook, torna da solo nell'Agenda. Puoi rimetterlo anche dalle Impostazioni, nella sezione Impegni tolti dall'Agenda.</p>
    </Finestra>
  );
}

/** «alle 11:15», «alle 18:40 di ieri», «il ven 27 nov alle 18:40». */
export function quandoAggiornato(generato: string, adesso: Date): string {
  const giorno = giornoDi(generato);
  const oggi = giornoDi(adesso);
  const ora = oraCorta(oraDi(generato));
  if (giorno === oggi) return `alle ${ora}`;
  if (giorno === giornoDi(new Date(new Date(`${oggi}T12:00:00Z`).getTime() - 86_400_000))) return `alle ${ora} di ieri`;
  return `il ${dataBreve(giorno)} alle ${ora}`;
}

/** Lo stato del calendario di Outlook, a destra della riga Libero (e sopra la griglia della Settimana). */
export function StatoOutlook({ calendario, adesso }: { calendario: VistaAgenda['calendario']; adesso: Date }) {
  if (!calendario) return <span className="stato-outlook">Calendario di Outlook non collegato</span>;
  const quando = quandoAggiornato(calendario.generato, adesso);
  if (calendarioVecchio(calendario, adesso)) {
    return (
      <span className="stato-outlook vecchio" role="status">
        <SegnoOutlook />Calendario di Outlook aggiornato {quando}. Gli impegni potrebbero essere cambiati.
      </span>
    );
  }
  return <span className="stato-outlook"><SegnoOutlook />Outlook · aggiornato {quando}</span>;
}

/** Gli impegni che il filtro lascia vedere, in un giorno. */
export function impegniVisibili(impegni: readonly ImpegnoAgenda[], vede: (x: { contesto: Contesto }) => boolean): ImpegnoAgenda[] {
  return impegni.filter(vede);
}

/** Il primo impegno visibile che si sovrappone a un'attività, per l'avviso «si sovrappone a…». */
export function impegnoSotto(b: { dalle: number; alle: number }, impegni: readonly ImpegnoAgenda[]): ImpegnoAgenda | null {
  return impegni.find((i) => i.dalle < b.alle && i.alle > b.dalle) ?? null;
}

/** «si sovrappone a «Status Update Review»», con l'oggetto accorciato. */
export function testoSovrapposizione(i: ImpegnoAgenda): string {
  const o = oggettoDi(i);
  return `si sovrappone a «${o.length > 26 ? `${o.slice(0, 24)}…` : o}»`;
}
