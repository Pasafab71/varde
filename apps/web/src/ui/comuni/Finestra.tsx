// La finestra dell'applicazione: una sola anatomia, tre larghezze. Ripresa da Fjorden
// (../Gantt-planner/apps/web/src/ui/comuni/Finestra.tsx). Vedi design.md §10.
//
// Cosa decide questo file, così nessuna finestra deve deciderlo da sé:
// 1. le azioni stanno nel piede fisso, non nell'intestazione e non nel corpo che scorre;
// 2. l'altezza non è un parametro: sempre `--finestra-h-max`;
// 3. Esc, il velo e la ✕ chiudono, e se c'è qualcosa da perdere chiedono prima conferma;
// 4. Esc chiude solo la finestra più interna.

import { createContext, useContext, useEffect, useId, useState, type ReactNode } from 'react';

export type FormatoFinestra = 'S' | 'M' | 'L';

const GRADINI: FormatoFinestra[] = ['S', 'M', 'L'];

/**
 * Le finestre aperte adesso, con il loro livello di annidamento.
 *
 * ⚠️ Il criterio per Esc è il LIVELLO, non l'ordine di registrazione: quando madre e figlia si
 * montano insieme React esegue gli effetti dal basso, quindi la figlia si registra per prima.
 */
const aperte: Array<{ id: string; livello: number }> = [];

interface Contesto {
  livello: number;
  formatoMadre: FormatoFinestra | null;
  titoloMadre: string | null;
}

const Ctx = createContext<Contesto>({ livello: 0, formatoMadre: null, titoloMadre: null });

/** La figlia è più stretta della madre di un gradino, così il bordo della madre resta visibile. */
export function formatoEffettivo(dichiarato: FormatoFinestra, formatoMadre: FormatoFinestra | null): FormatoFinestra {
  if (!formatoMadre) return dichiarato;
  const tetto = GRADINI[Math.max(0, GRADINI.indexOf(formatoMadre) - 1)];
  return GRADINI.indexOf(dichiarato) <= GRADINI.indexOf(tetto) ? dichiarato : tetto;
}

interface Props {
  /** Il titolo, in una riga. I dati identificativi vanno in `sotto`. */
  titolo: string;
  sotto?: ReactNode;
  /** Un dato a destra del titolo, prima della ✕: per esempio il contesto in «Nuova attività». */
  destra?: ReactNode;
  /** Una classe in più sulla finestra, per le regole di una finestra sola (per esempio a tutto schermo sull'iPhone). */
  classe?: string;
  /** Predefinito M: in dubbio, M. */
  formato?: FormatoFinestra;
  /** Le azioni del piede, allineate a destra. L'ultima è il primario. Mai «Chiudi». */
  azioni?: ReactNode;
  /** Il comando che cancella, spinto a sinistra. */
  distruttiva?: ReactNode;
  /** Lo stato della finestra, a sinistra nel piede. */
  info?: ReactNode;
  /** C'è qualcosa da perdere chiudendo? Se sì, Esc, il velo e la ✕ chiedono conferma. */
  modificato?: boolean;
  /** Cosa si perde, detto con i numeri. */
  perdita?: string;
  /** L'errore che non appartiene a un campo, in una banda sotto il titolo. */
  errore?: string | null;
  classeCorpo?: string;
  onChiudi: () => void;
  children: ReactNode;
}

export function Finestra({
  titolo, sotto, destra, classe, formato = 'M', azioni, distruttiva, info,
  modificato = false, perdita, errore, classeCorpo, onChiudi, children,
}: Props) {
  const mio = useId();
  const { livello, formatoMadre, titoloMadre } = useContext(Ctx);
  const [chiedeAbbandono, setChiedeAbbandono] = useState(false);
  const eff = formatoEffettivo(formato, formatoMadre);

  function chiediChiusura() {
    if (modificato) {
      setChiedeAbbandono(true);
      return;
    }
    onChiudi();
  }

  useEffect(() => {
    aperte.push({ id: mio, livello });
    return () => {
      const i = aperte.findIndex((x) => x.id === mio);
      if (i >= 0) aperte.splice(i, 1);
    };
  }, [mio, livello]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      const massimo = Math.max(...aperte.map((x) => x.livello));
      const interne = aperte.filter((x) => x.livello === massimo);
      if (interne[interne.length - 1]?.id !== mio) return;
      e.stopPropagation();
      chiediChiusura();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // `chiediChiusura` dipende da `modificato` e da `onChiudi`: si riaggancia quando cambiano.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mio, livello, modificato, onChiudi]);

  const contesto: Contesto = { livello: livello + 1, formatoMadre: eff, titoloMadre: titolo };

  return (
    <div
      className="overlay"
      style={{ zIndex: 50 + livello * 10 }}
      // `e.target === e.currentTarget`: un clic cominciato dentro la finestra e finito sul velo
      // (succede selezionando del testo) non la chiude.
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) chiediChiusura();
      }}
    >
      <div
        className={['modale', `f-${eff.toLowerCase()}`, classe].filter(Boolean).join(' ')}
        role="dialog"
        aria-modal="true"
        aria-label={titolo}
        style={livello > 0 ? { marginTop: livello * 24 } : undefined}
      >
        <div className="modale-header">
          <h2 title={titoloMadre ? `${titoloMadre} ▸ ${titolo}` : titolo}>
            {titoloMadre && <span className="modale-titolo-contesto">{titoloMadre} ▸ </span>}
            {titolo}
            {sotto && <> · <span className="modale-sub">{sotto}</span></>}
          </h2>
          {destra && <span className="modale-destra">{destra}</span>}
          <button type="button" className="modale-chiudi" onClick={chiediChiusura} title="Chiudi (Esc)" aria-label="Chiudi">✕</button>
        </div>

        {errore && <div className="modale-banda-errore" role="alert">{errore}</div>}

        <div className={classeCorpo ? `modale-body ${classeCorpo}` : 'modale-body'}>
          <Ctx.Provider value={contesto}>{children}</Ctx.Provider>
        </div>

        {(azioni || distruttiva || info) && (
          // Anche il piede sta dentro il livello di questa finestra: una finestra aperta da un suo
          // comando (per esempio «Delega…» nel dettaglio) è una figlia, e Esc chiude solo lei.
          <Ctx.Provider value={contesto}>
            <div className="modale-piede">
              {distruttiva && <span className="piede-distruttiva">{distruttiva}</span>}
              {info && <span className="piede-info">{info}</span>}
              {azioni}
            </div>
          </Ctx.Provider>
        )}
      </div>

      {chiedeAbbandono && (
        <Ctx.Provider value={contesto}>
          <Finestra
            titolo="Chiudere senza salvare?"
            formato="S"
            onChiudi={() => setChiedeAbbandono(false)}
            azioni={
              <>
                <button type="button" onClick={() => setChiedeAbbandono(false)}>Continua a modificare</button>
                <button type="button" className="distruttivo" onClick={() => { setChiedeAbbandono(false); onChiudi(); }}>
                  Chiudi senza salvare
                </button>
              </>
            }
          >
            <p>{perdita ?? 'Le modifiche fatte in questa finestra vanno perse.'}</p>
          </Finestra>
        </Ctx.Provider>
      )}
    </div>
  );
}
