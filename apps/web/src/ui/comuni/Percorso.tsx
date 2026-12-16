// Il percorso nella gerarchia Area › Cartella › Progetto › Attività › Task (specifica del 1° dicembre
// 2026, docs/specifica-gerarchia.md, «Visibilità del percorso»).
//
// - `Briciole`: in alto in ogni pagina di dettaglio, il percorso completo con il contesto davanti
//   («Lavoro › Alfa › GAIA › Dispatching automatico»). Ogni voce porta alla sua pagina, anche la
//   cartella, che dal 1° dicembre 2026 ha la sua (docs/modifica-riunioni-cartella.md).
// - `EtichettaPercorso`: nelle righe dei task e delle attività, l'etichetta compatta Area › Progetto ›
//   Attività, senza i pezzi che la pagina dice già. La cartella si toglie quando dopo c'è un progetto:
//   una riunione della sola cartella si legge «Alfa › Progetto Gaia». Ogni pezzo porta alla sua pagina.

import type { KeyboardEvent, MouseEvent, ReactNode } from 'react';
import { etichettaCompatta, etichettaContesto, type Contesto } from '@todo/dominio';
import type { PezzoPercorso, VoceDove } from '../../api';
import { apriArea, apriCartella, apriProgetto, apriScheda, percorsoArea, percorsoCartella, percorsoProgetto, percorsoScheda } from '../../navigazione';

/** Dove porta un pezzo: l'indirizzo e la navigazione senza ricaricare. */
function meta(p: PezzoPercorso): { href: string; vai: () => void } {
  if (p.livello === 'progetto') return { href: percorsoProgetto(p.id), vai: () => apriProgetto(p.id) };
  if (p.livello === 'attivita') return { href: percorsoScheda(p.id), vai: () => apriScheda(p.id) };
  if (p.livello === 'cartella') return { href: percorsoCartella(p.id), vai: () => apriCartella(p.id) };
  return { href: percorsoArea(p.id), vai: () => apriArea(p.id) };
}

function senzaRicaricare(vai: () => void) {
  return (e: MouseEvent) => {
    e.stopPropagation();
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    vai();
  };
}

/** Il segno del livello: il quadratino dell'Area, il pallino dell'attività. */
function Segno({ p }: { p: PezzoPercorso }) {
  if (p.livello === 'area' && p.colore) return <i className="segno-area" style={{ background: p.colore }} aria-hidden="true" />;
  if (p.livello === 'attivita' && p.colore) return <i className="segno-attivita" style={{ background: p.colore }} aria-hidden="true" />;
  return null;
}

/** Il percorso completo in testa a una pagina, con il contesto davanti. */
export function Briciole({ pezzi, contesto }: { pezzi: readonly PezzoPercorso[]; contesto: Contesto | null }) {
  return (
    <nav className="briciole-percorso" aria-label="Percorso">
      {contesto && <span>{etichettaContesto(contesto)}</span>}
      {pezzi.map((p, i) => {
        const { href, vai } = meta(p);
        return (
          <span key={`${p.livello}-${p.id}`} className="pezzo">
            {(contesto || i > 0) && <span className="separa" aria-hidden="true">›</span>}
            <a href={href} onClick={senzaRicaricare(vai)}><Segno p={p} />{p.nome}</a>
          </span>
        );
      })}
    </nav>
  );
}

/**
 * L'etichetta compatta di una riga: Area › Progetto › Attività, ciascun pezzo solo se c'è. `gia` sono gli
 * id dei pezzi che la pagina dice già (nella pagina di un progetto, l'Area e il progetto).
 */
export function EtichettaPercorso({ pezzi, gia = [], statica = false }: {
  pezzi: readonly PezzoPercorso[];
  gia?: readonly string[];
  /** Senza collegamenti: dentro una riga che è già un collegamento (il pannello di Oggi). */
  statica?: boolean;
}) {
  const compatta = etichettaCompatta(pezzi, gia);
  if (compatta.length === 0) return null;
  return (
    <span className="etichetta-percorso">
      {compatta.map((p, i) => {
        const { href, vai } = meta(p);
        return (
          <span key={`${p.livello}-${p.id}`} className="pezzo">
            {i > 0 && <span className="separa" aria-hidden="true">›</span>}
            {statica ? <span><Segno p={p} />{p.nome}</span> : <a href={href} onClick={senzaRicaricare(vai)}><Segno p={p} />{p.nome}</a>}
          </span>
        );
      })}
    </span>
  );
}

/**
 * La testata delle pagine di Area, progetto, attività e task (bozza gestione-livelli.html, .path e
 * .head): il percorso, poi il tipo del livello e il titolo, la riga sotto e, a destra, i comandi.
 */
export function TestaLivello({ percorso, contesto, tipo, titolo, sotto, comandi, sopra }: {
  percorso: readonly PezzoPercorso[];
  contesto: Contesto | null;
  tipo: string;
  titolo: ReactNode;
  sotto?: ReactNode;
  comandi?: ReactNode;
  /** Qualcosa fra la testata e il corpo che deve restare fermo con lei (l'avanzamento di un'attività). */
  sopra?: ReactNode;
}) {
  return (
    <div className="testa-livello">
      <Briciole pezzi={percorso} contesto={contesto} />
      <div className="vista-testa">
        <div>
          {/* Lo spazio separa tipo e titolo nel nome che legge chi usa un lettore di schermo. */}
          <h1><span className="etichetta-tipo">{tipo}</span>{' '}{titolo}</h1>
          {sotto && <div className="sotto">{sotto}</div>}
        </div>
        {comandi}
      </div>
      {sopra}
    </div>
  );
}

/**
 * Il campo «Dove» delle finestre (Nuovo task, Sposta…): l'albero Area › cartella › progetto ›
 * attività in un menu a tendina. Le Aree sono gruppi, le cartelle voci che non si scelgono, il
 * rientro dice il livello. Lo usa anche la collocazione di una riunione (`alberoCollocazione`), dove
 * le cartelle si scelgono: una voce si sceglie quando ha un posto.
 */
export function SceltaDove({ id, voci, valore, onScegli, onKeyDown, escludi }: {
  id: string;
  voci: readonly VoceDove[];
  valore: string;
  onScegli: (voce: VoceDove) => void;
  onKeyDown?: (e: KeyboardEvent<HTMLSelectElement>) => void;
  /** Le chiavi da non offrire. */
  escludi?: readonly string[];
}) {
  const gruppi: Array<{ testa: VoceDove; voci: VoceDove[] }> = [];
  for (const v of voci) {
    if (v.profondita === 0) gruppi.push({ testa: v, voci: [] });
    else if (!escludi?.includes(v.chiave)) gruppi[gruppi.length - 1]?.voci.push(v);
  }
  const rientro = (n: number) => '   '.repeat(Math.max(0, n - 1));
  const segno = (v: VoceDove) => (v.tipo === 'cartella' ? '▸ ' : v.tipo === 'attivita' ? '● ' : '');
  return (
    <select id={id} value={valore} onKeyDown={onKeyDown}
      onChange={(e) => { const v = voci.find((x) => x.chiave === e.target.value); if (v) onScegli(v); }}>
      {gruppi.map((g) => (
        <optgroup key={g.testa.chiave} label={g.testa.nome}>
          {g.voci.map((v) => (
            <option key={v.chiave} value={v.chiave} disabled={!v.posto}>{rientro(v.profondita)}{segno(v)}{v.nome}</option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
