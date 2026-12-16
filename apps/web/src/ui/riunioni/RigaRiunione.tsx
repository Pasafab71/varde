// Una riunione in un elenco (bozza progetti-riunioni.html: .rr), e la sezione «Riunioni» delle pagine
// di Area, progetto e scheda.
//
// A sinistra data e ora (con la durata); al centro il titolo con il segno «nuova», la riga dei
// partecipanti («con Lorenzo e Gianni», senza Fabrizio), l'etichetta del percorso (Area › progetto,
// gerarchia del 1° dicembre 2026) e la serie; a destra lo stato della minuta e le cose da fare ancora aperte. Un clic sulla riga apre la riunione: il titolo è un collegamento vero,
// così la riunione si apre anche da tastiera o in un'altra scheda del browser.

import type { MouseEvent } from 'react';
import type { RigaRiunione as Riga, RiunioniRecenti } from '../../api';
import { apriRiunione, apriRiunioni, percorsoRiunione, percorsoRiunioni, type FiltroRiunioniIniziale } from '../../navigazione';
import { EtichettaPercorso } from '../comuni/Percorso';
import { dataBreveMaiuscola, giornoMese } from '../formatoData';

/** Il chip di una serie di riunioni. */
export function ChipSerie({ nome }: { nome: string }) {
  return <span className="chip chip-serie">{nome}</span>;
}

/** «minuta da inviare» (ambra), «minuta inviata il 25 nov» (grigio), niente senza minuta. */
export function StatoMinuta({ r }: { r: Pick<Riga, 'statoMinuta' | 'minutaInviataIl'> }) {
  if (r.statoMinuta === 'da_inviare') return <span className="b avv">minuta da inviare</span>;
  if (r.statoMinuta === 'inviata' && r.minutaInviataIl) return <span className="meta-grigia">minuta inviata il {giornoMese(r.minutaInviataIl)}</span>;
  return null;
}

/** L'etichetta del percorso e la serie. Nelle pagine si tolgono i pezzi che la pagina dice già (`gia`). */
export function ChipRiunione({ r, gia = [] }: { r: Riga; gia?: readonly string[] }) {
  return (
    <>
      <EtichettaPercorso pezzi={r.percorso ?? []} gia={gia} />
      {r.serie && <ChipSerie nome={r.serie.nome} />}
    </>
  );
}

/** Il clic normale apre la riunione senza ricaricare; Cmd+clic la apre in un'altra scheda del browser. */
function apri(id: string) {
  return (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    apriRiunione(id);
  };
}

export function RigaRiunione({ r, gia }: { r: Riga; gia?: readonly string[] }) {
  const nomi = r.partecipanti.map((p) => p.nome);
  return (
    // La riga intera apre la riunione col mouse; da tastiera e per i lettori di schermo c'è il titolo.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div className="riga-riunione" onClick={apri(r.id)}>
      <div className="riunione-quando">
        <b>{dataBreveMaiuscola(r.data)}</b>
        {[r.ora, r.durataMin ? `${r.durataMin} min` : null].filter(Boolean).join(' · ')}
      </div>
      <div className="riunione-corpo">
        <div className="riunione-titolo">
          <a href={percorsoRiunione(r.id)} onClick={apri(r.id)}>{r.titolo}</a>
          {r.nuova && <span className="b nuova">nuova</span>}
        </div>
        <div className="meta">
          {r.rigaPartecipanti && <span title={nomi.join(', ')}>{r.rigaPartecipanti}</span>}
          <ChipRiunione r={r} gia={gia} />
          {r.fonte === 'importata' && <span className="b info">importata</span>}
        </div>
      </div>
      <div className="riunione-destra">
        <StatoMinuta r={r} />
        {r.aperte > 0 && <span className="meta-grigia">{r.aperte === 1 ? '1 aperta' : `${r.aperte} aperte`}</span>}
      </div>
    </div>
  );
}

/**
 * La sezione «Riunioni» delle pagine di Area, progetto e scheda: le ultime cinque e «Tutte le
 * riunioni di …», che apre la vista Riunioni filtrata. Senza riunioni la sezione non c'è.
 */
export function SezioneRiunioni({ riunioni, nome, filtro, gia, stretta = false }: {
  riunioni: RiunioniRecenti;
  nome: string;
  filtro: FiltroRiunioniIniziale;
  /** Gli id dei pezzi del percorso che la pagina dice già. */
  gia?: readonly string[];
  /** Nella colonna di destra della pagina del progetto: «Tutte (n)», come nella bozza. */
  stretta?: boolean;
}) {
  if (riunioni.totale === 0) return null;
  return (
    <section className="sezione" aria-label="Riunioni">
      <div className="sezione-testa">
        <h2>Riunioni</h2>
        <a className="collegamento-testa" href={percorsoRiunioni(filtro)} onClick={(e) => { e.preventDefault(); apriRiunioni(filtro); }}>
          {stretta ? `Tutte (${riunioni.totale})` : `Tutte le riunioni di ${nome} →`}
        </a>
      </div>
      {riunioni.riunioni.map((r) => <RigaRiunione key={r.id} r={r} gia={gia} />)}
    </section>
  );
}
