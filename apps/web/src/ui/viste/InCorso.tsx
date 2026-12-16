// La schermata In corso dell'iPhone (bozza: iphone-in-corso.html): le card delle schede in corso,
// una sotto l'altra. Sul Mac le stesse card stanno in cima a Oggi.

import type { VistaInCorso } from '../../api';
import { useDati } from '../../dati';
import { useContesto } from '../contesto';
import { giornoLungo } from '../formatoData';
import { GrigliaInCorso } from '../inCorso/Striscia';
import { useOrologio } from '../orologio';
import { Vista } from './Vista';

export function InCorso() {
  const { contesto } = useContesto();
  const adesso = useOrologio()();
  const v = useDati<VistaInCorso>(`/viste/in-corso?contesto=${contesto}`).dati;
  return (
    <Vista titolo="In corso" sotto={giornoLungo(adesso)} striscia={false}>
      {!v ? <p className="vuoto">Caricamento…</p> : v.schede.length === 0 ? (
        <p className="vuoto">Nessuna attività in corso. «Metti in corso» sta nella testata di ogni attività.</p>
      ) : (
        <>
          {v.avviso && <p className="nota">Più di 6 attività in corso: forse sono troppe insieme.</p>}
          <GrigliaInCorso v={v} />
        </>
      )}
    </Vista>
  );
}
