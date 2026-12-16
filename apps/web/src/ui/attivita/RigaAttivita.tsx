// La riga di un'attività nelle viste a sezioni (bozza: .row in Oggi).
//
// Casella per segnarla fatta, titolo (che apre il dettaglio), meta, e i comandi «Domani» e «Scegli
// giorno…» (in Domani: «Anticipa a oggi» e «Scegli giorno…»). Su una delegata i comandi spostano il
// sollecito. Sull'iPhone i comandi non stanno nella riga: compaiono scorrendo la riga verso sinistra
// (e restano nel dettaglio).
//
// Un'occorrenza prevista (Domani) non è ancora nata: i comandi e la casella la fanno nascere al
// giorno scelto, o già fatta, con la rotta della sua ricorrenza. Il titolo apre la ricorrente.

import { useEffect, useState, type DragEvent } from 'react';
import { oraCorta, type Contesto, type Data } from '@todo/dominio';
import type { Giorni, RigaAttivita as Riga } from '../../api';
import { useAzioniAttivita } from './azioni';
import { useApriDettaglio } from './Dettaglio';
import { ChipScheda, MetaDelega, MetaPosta, MetaRicorrenza, Rinvii, ScadenzaInRiga } from './Meta';
import { useOrologio } from '../orologio';
import { PulsanteSceltaGiorno } from './SceltaGiorno';
import { useScorrimento } from './scorrimento';
import { useApriRicorrenza } from '../ricorrenze/FinestraRicorrenza';

/** Il tipo del dato trascinato: l'id di un'attività di Oggi. */
export const TIPO_TRASCINAMENTO = 'application/x-varde-attivita';

export function RigaAttivita({ riga, giorni, contesto, comandi = 'oggi', posto, trascinabile, sopra, onDragOver, onDrop }: {
  riga: Riga;
  giorni: Giorni;
  contesto: Contesto;
  /** In Domani il primo comando è «Anticipa a oggi», al posto di «Domani». */
  comandi?: 'oggi' | 'domani';
  /** Il numero in «Prima di tutto». */
  posto?: number;
  trascinabile?: boolean;
  /** Evidenzia la riga come punto in cui cadrà un'attività trascinata. */
  sopra?: boolean;
  onDragOver?: (e: DragEvent<HTMLDivElement>) => void;
  onDrop?: (e: DragEvent<HTMLDivElement>) => void;
}) {
  const azioni = useAzioniAttivita();
  const apriDettaglio = useApriDettaglio();
  const apriRicorrenza = useApriRicorrenza();
  const adesso = useOrologio()();
  const fatta = riga.stato === 'fatta';
  const prevista = riga.prevista;
  const bloccata = prevista !== undefined && !prevista.spostabile;
  const sposta = (d: Data) => (prevista ? azioni.occorrenza(riga.ricorrenzaId!, { il: prevista.il, data: d }) : azioni.rinvia(riga.id, d));
  const primo = comandi === 'domani'
    ? { testo: 'Anticipa a oggi', giorno: giorni.oggi }
    : { testo: 'Domani', giorno: giorni.domani };
  const titoloBloccata = bloccata ? 'Si sposta quando nasce l\'occorrenza prima di questa' : undefined;
  // La casella risponde subito; la riga cambia sezione quando arrivano i dati nuovi.
  const [segnata, setSegnata] = useState(fatta);
  // Ogni volta che arrivano i dati, la casella torna a dire il vero (anche se il server ha rifiutato).
  useEffect(() => setSegnata(fatta), [riga, fatta]);

  const cambia = () => {
    setSegnata(!segnata);
    if (prevista) void azioni.occorrenza(riga.ricorrenzaId!, { il: prevista.il, data: prevista.il, fatta: true });
    else if (fatta) void azioni.riapri(riga.id);
    else void azioni.fatta(riga.id);
  };
  const scorri = useScorrimento(!fatta && !bloccata);
  const pianificata = riga.personaId ? riga.sollecitoIl : riga.pianificataIl;

  return (
    <div ref={scorri.cornice} className="riga-cornice">
    <div
      className={['riga', sopra ? 'sopra' : '', scorri.trascina ? 'trascinata' : ''].filter(Boolean).join(' ')}
      style={scorri.spostamento ? { transform: `translateX(${scorri.spostamento}px)` } : undefined}
      {...scorri.gestori}
      draggable={trascinabile}
      onDragStart={trascinabile ? (e) => { e.dataTransfer.setData(TIPO_TRASCINAMENTO, riga.id); e.dataTransfer.effectAllowed = 'move'; } : undefined}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      {posto !== undefined && <span className="posto">{posto}</span>}
      <input type="checkbox" checked={segnata} onChange={cambia} disabled={bloccata} title={titoloBloccata} aria-label={`${fatta ? 'Riapri' : 'Segna fatto'}: ${riga.titolo}`} />
      <div className="riga-corpo">
        <button type="button" className={fatta ? 'riga-titolo fatta' : 'riga-titolo'}
          onClick={() => (prevista ? apriRicorrenza(riga.ricorrenzaId!) : apriDettaglio(riga.id))}>
          {riga.ora && <span className="ora-titolo">{oraCorta(riga.ora)} · </span>}{riga.titolo}
        </button>
        <div className="meta">
          <ChipScheda riga={riga} />
          {!fatta && <MetaDelega riga={riga} oggi={giorni.oggi} />}
          {!fatta && <MetaRicorrenza riga={riga} oggi={giorni.oggi} />}
          {!fatta && <ScadenzaInRiga scadenza={riga.scadenza} oggi={giorni.oggi} soglia={giorni.sogliaScadenza} />}
          {!fatta && <Rinvii rinvii={riga.rinvii} />}
          {!fatta && <MetaPosta riga={riga} adesso={adesso} />}
        </div>
      </div>
      {!fatta && (
        <div className="riga-comandi solo-mac">
          <button type="button" disabled={bloccata} title={titoloBloccata} onClick={() => sposta(primo.giorno)}>{primo.testo}</button>
          {bloccata ? <button type="button" disabled title={titoloBloccata}>Scegli giorno…</button> : (
            <PulsanteSceltaGiorno oggi={giorni.oggi} scorciatoie={giorni.scorciatoie} ferie={giorni.ferie} contesto={contesto}
              scadenza={riga.scadenza} pianificataIl={pianificata} onScegli={sposta}
              onUnGiorno={riga.personaId || prevista ? undefined : () => azioni.unGiorno(riga.id)} />
          )}
        </div>
      )}
    </div>
    {scorri.attivo && !fatta && (
      <div className="azioni-scorrimento" aria-hidden={!scorri.aperta}>
        <button type="button" className="primario" tabIndex={scorri.aperta ? 0 : -1} onClick={() => { scorri.chiudi(); void sposta(primo.giorno); }}>{primo.testo}</button>
        <PulsanteSceltaGiorno oggi={giorni.oggi} scorciatoie={giorni.scorciatoie} ferie={giorni.ferie} contesto={contesto}
          scadenza={riga.scadenza} pianificataIl={pianificata} onScegli={(d) => { scorri.chiudi(); void sposta(d); }}
          onUnGiorno={riga.personaId || prevista ? undefined : () => { scorri.chiudi(); void azioni.unGiorno(riga.id); }} />
      </div>
    )}
    </div>
  );
}
