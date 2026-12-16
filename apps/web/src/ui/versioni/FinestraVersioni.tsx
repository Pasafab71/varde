// Lo storico delle versioni: si apre dal numero di versione (in fondo alla barra laterale sul Mac,
// in fondo ad Altro sull'iPhone). Si apre sull'ultima versione, perché la domanda che porta qui è
// «cosa è cambiato adesso».

import { useState } from 'react';
import { NOTE_VERSIONI, perFamiglia, type NotaVersione } from './noteVersioni';
import { Finestra } from '../comuni/Finestra';
import { dataDiCalendario } from '../formatoData';

/** Una riga delle note, con il **grassetto** reso come grassetto e senza apici inversi. */
export function TestoNota({ testo }: { testo: string }) {
  const parti = testo.replace(/`/g, '').split(/\*\*(.+?)\*\*/g);
  // `split` con un gruppo alterna testo e catturato: le posizioni dispari sono il grassetto.
  return <>{parti.map((p, i) => (i % 2 ? <strong key={i}>{p}</strong> : p))}</>;
}

export function FinestraVersioni({ versioneCorrente, onChiudi }: { versioneCorrente: string; onChiudi: () => void }) {
  const [scelta, setScelta] = useState<string>(NOTE_VERSIONI[0]?.versione ?? '');
  const nota: NotaVersione | undefined = NOTE_VERSIONI.find((n) => n.versione === scelta) ?? NOTE_VERSIONI[0];

  return (
    <Finestra titolo="Novità" sotto="storico delle versioni" formato="L" classeCorpo="ver-corpo" onChiudi={onChiudi}>
      <nav className="ver-elenco" aria-label="Versioni">
        {perFamiglia().map((g) => (
          <div key={g.famiglia} className="ver-famiglia">
            <div className="ver-famiglia-tit">Versione {g.famiglia}</div>
            {g.versioni.map((n) => (
              <button
                key={n.versione}
                type="button"
                className={n.versione === nota?.versione ? 'ver-voce attiva' : 'ver-voce'}
                onClick={() => setScelta(n.versione)}
              >
                <span className="ver-num">{n.versione}</span>
                <span className="ver-tit">{n.titolo}</span>
                {n.versione === versioneCorrente && <span className="ver-qui" title="La versione che stai usando">in uso</span>}
              </button>
            ))}
          </div>
        ))}
      </nav>

      <article className="ver-note">
        {!nota ? (
          <p className="vuoto">Nessuna nota di versione.</p>
        ) : (
          <>
            <header className="ver-note-testa">
              <h3>{nota.titolo}</h3>
              <p className="ver-meta">
                Versione {nota.versione} · {dataDiCalendario(nota.data)}
                {nota.versione === versioneCorrente ? ' · è la versione in uso' : ''}
              </p>
            </header>
            {nota.novita && nota.novita.length > 0 && (
              <section className="ver-sez">
                <h4>Novità</h4>
                <ul>{nota.novita.map((t) => <li key={t}><TestoNota testo={t} /></li>)}</ul>
              </section>
            )}
            {nota.correzioni && nota.correzioni.length > 0 && (
              <section className="ver-sez">
                <h4>Correzioni</h4>
                <ul>{nota.correzioni.map((t) => <li key={t}><TestoNota testo={t} /></li>)}</ul>
              </section>
            )}
          </>
        )}
      </article>
    </Finestra>
  );
}
