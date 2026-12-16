// Il pannello accanto a Oggi e Domani (specifica del 26 novembre 2026, mockup oggi.png e domani.png):
// due riquadri impilati, In attesa e Prossime azioni senza data. Dal 27 novembre 2026 sopra di loro c'è
// un terzo riquadro, Riunioni nuove, solo quando ce ne sono.
//
// - Riunioni nuove: le riunioni arrivate e non ancora aperte, con titolo, data, chip e «minuta da
//   inviare». Una riunione esce dal riquadro appena la si apre;
// - In attesa: tutte le deleghe e le attese aperte, anche con il sollecito più avanti, per data di
//   sollecito. Un clic apre il dettaglio dell'attività;
// - Prossime azioni senza data: i task da pianificare delle schede in corso e attive. In Oggi il
//   pulsante è «Oggi» e la voce si trascina in «Da fare oggi» o in «Prima di tutto»; in Domani il
//   pulsante è «Domani» e non si trascina. «…» apre «Scegli giorno…».
//
// Sotto i 1100 px il pannello scende sotto la colonna principale (CSS). Sull'iPhone i riquadri sono
// compressi: titolo e numero, si aprono con un tocco.

import type { MouseEvent, ReactNode } from 'react';
import type { Contesto } from '@todo/dominio';
import type { Giorni, RigaAttivita, RigaRiunione, VistaPannello } from '../../api';
import { apriRiunione, percorsoRiunione } from '../../navigazione';
import { StatoMinuta } from '../riunioni/RigaRiunione';
import { useAzioniAttivita } from '../attivita/azioni';
import { useApriDettaglio } from '../attivita/Dettaglio';
import { CANALE_IN_RIGA } from '../attivita/Meta';
import { PulsanteSceltaGiorno } from '../attivita/SceltaGiorno';
import { EtichettaPercorso } from '../comuni/Percorso';
import { dataBreve, giornoMese } from '../formatoData';

/** Il tipo del dato trascinato dal riquadro delle prossime azioni: l'id del task, da pianificare oggi. */
export const TIPO_PROSSIMA = 'application/x-varde-prossima';

export type VariantePannello = 'oggi' | 'domani';

export function Riquadro({ titolo, sotto, conteggio, compresso, classe, children }: {
  titolo: string; sotto?: ReactNode; conteggio: number; compresso?: boolean; classe?: string; children: ReactNode;
}) {
  const classi = ['riquadro', classe].filter(Boolean).join(' ');
  if (compresso) {
    return (
      <details className={classi}>
        <summary className="riquadro-testa">
          <h2>{titolo}</h2>
          <span className="conteggio-sezione">{conteggio}</span>
        </summary>
        {sotto && <p className="riquadro-sotto">{sotto}</p>}
        {children}
      </details>
    );
  }
  return (
    <section className={classi} aria-label={titolo}>
      <div className="riquadro-testa">
        <div>
          <h2>{titolo}</h2>
          {sotto && <p className="riquadro-sotto">{sotto}</p>}
        </div>
        <span className="conteggio-sezione">{conteggio}</span>
      </div>
      {children}
    </section>
  );
}

/** Il posto della voce: Area › Progetto › Attività (gerarchia, 1° dicembre 2026). */
function SchedaDellaVoce({ r }: { r: RigaAttivita }) {
  return <EtichettaPercorso pezzi={r.percorso ?? []} />;
}

/** Il sollecito, a destra del titolo: «sollecito scaduto», «oggi», oppure la data in grigio. */
function EtichettaSollecito({ r, oggi }: { r: RigaAttivita; oggi: string }) {
  if (r.rispostaArrivataAt) return <span className="b ok">risposta arrivata</span>;
  if (!r.sollecitoIl) return null;
  if (r.sollecitoIl < oggi) return <span className="b avv">sollecito scaduto</span>;
  if (r.sollecitoIl === oggi) return <span className="b avv">oggi</span>;
  return <span className="b neutro">{dataBreve(r.sollecitoIl)}</span>;
}

/** Una riunione nuova: il titolo apre la riunione; sotto la data, la scheda o il progetto, e la minuta. */
function VoceRiunione({ r }: { r: RigaRiunione }) {
  const apri = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    apriRiunione(r.id);
  };
  return (
    <a className="voce-pannello voce-riunione" href={percorsoRiunione(r.id)} onClick={apri}>
      <span className="voce-titolo">{r.titolo}</span>
      <span className="voce-meta meta">
        {dataBreve(r.data)}
        <EtichettaPercorso pezzi={r.percorso ?? []} statica />
        <StatoMinuta r={r} />
      </span>
    </a>
  );
}

function VoceInAttesa({ r, oggi }: { r: RigaAttivita; oggi: string }) {
  const apri = useApriDettaglio();
  return (
    <button type="button" className="voce-pannello" onClick={() => apri(r.id)}>
      <span className="voce-riga">
        <span className="voce-titolo">{r.titolo}</span>
        <EtichettaSollecito r={r} oggi={oggi} />
      </span>
      <span className="voce-meta">
        da <b>{r.persona?.nome ?? 'qualcuno'}</b>
        {r.delegataIl ? ` · dal ${giornoMese(r.delegataIl)}` : ''}
        {r.canale ? ` · ${CANALE_IN_RIGA[r.canale]}` : ''}
      </span>
      <SchedaDellaVoce r={r} />
    </button>
  );
}

/** Sei puntini: la maniglia per trascinare. */
export function Maniglia() {
  return (
    <svg className="maniglia" viewBox="0 0 10 16" aria-hidden="true">
      {[3, 8, 13].flatMap((y) => [2.5, 7.5].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.4" />))}
    </svg>
  );
}

function VoceProssima({ r, giorni, contesto, variante }: { r: RigaAttivita; giorni: Giorni; contesto: Contesto; variante: VariantePannello }) {
  const azioni = useAzioniAttivita();
  const apri = useApriDettaglio();
  const trascinabile = variante === 'oggi';
  const comando = variante === 'oggi' ? { testo: 'Oggi', giorno: giorni.oggi } : { testo: 'Domani', giorno: giorni.domani };
  return (
    <div className="voce-pannello voce-prossima" draggable={trascinabile || undefined}
      onDragStart={trascinabile ? (e) => { e.dataTransfer.setData(TIPO_PROSSIMA, r.id); e.dataTransfer.effectAllowed = 'move'; } : undefined}>
      {trascinabile && <span className="solo-mac"><Maniglia /></span>}
      <div className="voce-corpo">
        <button type="button" className="voce-titolo" onClick={() => apri(r.id)}>{r.titolo}</button>
        <SchedaDellaVoce r={r} />
      </div>
      <button type="button" aria-label={`${comando.testo}: ${r.titolo}`} onClick={() => azioni.rinvia(r.id, comando.giorno)}>{comando.testo}</button>
      <PulsanteSceltaGiorno etichetta="…" descrizione={`Scegli giorno per «${r.titolo}»`} titolo="Pianifica per"
        oggi={giorni.oggi} scorciatoie={giorni.scorciatoie} ferie={giorni.ferie} contesto={contesto} scadenza={r.scadenza} pianificataIl={null}
        domani={giorni.domani} onScegli={(d) => azioni.rinvia(r.id, d)} onUnGiorno={() => azioni.unGiorno(r.id)} />
    </div>
  );
}

export function Pannello({ v, contesto, variante, compresso, classe, soloInAttesa }: {
  v: VistaPannello;
  contesto: Contesto;
  variante: VariantePannello;
  /** Sull'iPhone: i riquadri chiusi, si aprono con un tocco. */
  compresso?: boolean;
  classe?: string;
  /** Nell'Agenda resta solo In attesa, sotto «Da collocare». */
  soloInAttesa?: boolean;
}) {
  const sottoProssime = variante === 'oggi'
    ? <><span className="solo-mac">Dalle attività attive · trascinale in Oggi o pianificale</span><span className="solo-telefono">Dalle attività attive · pianificale con un tocco</span></>
    : 'Dalle attività attive · pianificale con un clic';
  return (
    <div className={['pannello', classe].filter(Boolean).join(' ')}>
      {!soloInAttesa && v.riunioniNuove.length > 0 && (
        <Riquadro titolo="Riunioni nuove" conteggio={v.riunioniNuove.length} compresso={compresso} classe="riquadro-riunioni">
          {v.riunioniNuove.map((r) => <VoceRiunione key={r.id} r={r} />)}
        </Riquadro>
      )}
      <Riquadro titolo="In attesa" sotto="Deleghe e attese aperte, per data di sollecito" conteggio={v.inAttesa.length} compresso={compresso}>
        {v.inAttesa.length === 0
          ? <p className="vuoto riquadro-vuoto">Nessuna delega o attesa aperta.</p>
          : v.inAttesa.map((r) => <VoceInAttesa key={r.id} r={r} oggi={v.oggi} />)}
      </Riquadro>
      {!soloInAttesa && (
        <Riquadro titolo="Prossime azioni senza data" sotto={sottoProssime} conteggio={v.prossimeAzioni.length} compresso={compresso}>
          {v.prossimeAzioni.length === 0
            ? <p className="vuoto riquadro-vuoto">Nessuna prossima azione senza data.</p>
            : v.prossimeAzioni.map((r) => <VoceProssima key={r.id} r={r} giorni={v} contesto={contesto} variante={variante} />)}
        </Riquadro>
      )}
    </div>
  );
}
