// Tutte le attività (bozza: tutte-le-attivita.html): la tabella densa di tutte le attività aperte del
// contesto, in gruppi di urgenza. Due filtri, che si combinano: il menu «Area o progetto» (dal 27
// novembre 2026 i progetti stanno rientrati sotto la loro Area) e tutte, solo mie o solo in attesa
// (delegate o in attesa di una risposta).

import { useState } from 'react';
import { etichettaContesto } from '@todo/dominio';
import type { RigaAttivita as Riga, VistaTutte } from '../../api';
import { useDati } from '../../dati';
import { useAzioniAttivita } from '../attivita/azioni';
import { useApriDettaglio } from '../attivita/Dettaglio';
import { ChipScheda, ScadenzaInCella } from '../attivita/Meta';
import type { FiltroTutte } from '@todo/dominio';
import { useContesto } from '../contesto';
import { quando } from '../formatoData';
import { Vista } from './Vista';

/** Da quanti rinvii il numero diventa un badge ambra (design.md §4). */
const RINVII_IN_EVIDENZA = 3;

/** La colonna Pianificata: la data, il sollecito di una delegata o in attesa, oppure da quanto è aperta. */
function pianificata(r: Riga, v: Pick<VistaTutte, 'oggi'>): string {
  if (r.personaId && r.sollecitoIl) return `sollecito ${quando(r.sollecitoIl, v.oggi)}`;
  if (r.pianificataIl) return quando(r.pianificataIl, v.oggi);
  return `aperto da ${r.apertaDaGiorni ?? 0} ${r.apertaDaGiorni === 1 ? 'giorno' : 'giorni'}`;
}

/** I giorni che servono alla tabella: oggi e la soglia delle scadenze vicine. */
type Giorni = Pick<VistaTutte, 'oggi' | 'sogliaScadenza'>;

function RigaTabella({ r, v, conScheda }: { r: Riga; v: Giorni; conScheda: boolean }) {
  const azioni = useAzioniAttivita();
  const apriDettaglio = useApriDettaglio();
  return (
    <tr>
      <td><input type="checkbox" checked={false} onChange={() => void azioni.fatta(r.id)} aria-label={`Segna fatto: ${r.titolo}`} /></td>
      <td className="cella-titolo">
        <button type="button" className="riga-titolo" onClick={() => apriDettaglio(r.id)}>{r.titolo}</button>
        {r.personaId && r.rispostaArrivataAt && <> <span className="b ok">risposta arrivata</span></>}
      </td>
      {conScheda && <td><ChipScheda riga={r} /></td>}
      <td>{pianificata(r, v)}</td>
      <td data-etichetta={r.scadenza ? 'scadenza' : undefined}><ScadenzaInCella scadenza={r.scadenza} oggi={v.oggi} soglia={v.sogliaScadenza} /></td>
      <td className="numero" data-etichetta={r.rinvii > 0 ? 'rinvii' : undefined}>{r.rinvii >= RINVII_IN_EVIDENZA ? <span className="b avv">{r.rinvii}</span> : r.rinvii > 0 ? r.rinvii : ''}</td>
    </tr>
  );
}

/**
 * La tabella delle attività, nei gruppi di urgenza. Serve anche alla pagina di un'Area, che la
 * mostra senza la colonna Scheda perché lì ci sono solo le attività fuori dalle schede.
 */
export function TabellaAttivita({ gruppi, v, conScheda = true }: { gruppi: VistaTutte['gruppi']; v: Giorni; conScheda?: boolean }) {
  const colonne = conScheda ? 6 : 5;
  return (
    <table className="tabella">
      <thead>
        <tr>
          <th className="colonna-casella"><span className="nascosto">Fatto</span></th>
          <th>Task</th>
          {conScheda && <th>Attività</th>}
          <th>Pianificato</th>
          <th>Scadenza</th>
          <th className="numero">Rinvii</th>
        </tr>
      </thead>
      {gruppi.map((g) => (
        <tbody key={g.chiave}>
          <tr className={g.chiave === 'scadute' ? 'gruppo rosso' : 'gruppo'}>
            <td colSpan={colonne}>{g.titolo} · {g.attivita.length}</td>
          </tr>
          {g.attivita.map((r) => <RigaTabella key={r.id} r={r} v={v} conScheda={conScheda} />)}
        </tbody>
      ))}
    </table>
  );
}

/** Il valore del menu «Area o progetto»: `a:<id>` per un'Area, `p:<id>` per un progetto. */
type Posto = { tipo: 'area' | 'progetto'; id: string } | null;

export function Tutte() {
  const { contesto } = useContesto();
  const [posto, setPosto] = useState<Posto>(null);
  const [filtro, setFiltro] = useState<FiltroTutte | null>(null);
  const parametri = [posto ? `&${posto.tipo}=${posto.id}` : '', filtro ? `&filtro=${filtro}` : ''].join('');
  const v = useDati<VistaTutte>(`/viste/tutte?contesto=${contesto}${parametri}`, true).dati;
  // Un'Area o un progetto che non ci sono più (o dell'altro contesto) non restano come filtro nascosto.
  const valido = posto && v && !(posto.tipo === 'area' ? v.aree : v.progetti).some((x) => x.id === posto.id) ? null : posto;
  if (valido !== posto) setPosto(valido);

  const sotto = v
    ? `${etichettaContesto(contesto)} · ${v.totale} ${v.totale === 1 ? 'task aperto' : 'task aperti'} in ${v.schede} attività`
    : etichettaContesto(contesto);
  const valorePosto = posto ? `${posto.tipo === 'area' ? 'a' : 'p'}:${posto.id}` : '';
  const scegliPosto = (valore: string) => setPosto(valore ? { tipo: valore.startsWith('a:') ? 'area' : 'progetto', id: valore.slice(2) } : null);
  const filtri = v && (
    <div className="filtri-tutte">
      <label className="filtro-menu">
        <span>Area o progetto:</span>
        <select value={valorePosto} onChange={(e) => scegliPosto(e.target.value)}>
          <option value="">tutte</option>
          {v.aree.map((a) => [
            <option key={a.id} value={`a:${a.id}`}>{a.nome}</option>,
            ...v.progetti.filter((p) => p.areaId === a.id).map((p) => <option key={p.id} value={`p:${p.id}`}>{'\u00a0\u00a0\u00a0'}{p.nome}</option>),
          ])}
        </select>
      </label>
      <div className="filtri" role="group" aria-label="Filtro">
        <button type="button" aria-pressed={filtro === null} onClick={() => setFiltro(null)}>Tutti</button>
        <button type="button" aria-pressed={filtro === 'mie'} onClick={() => setFiltro('mie')}>Solo miei</button>
        <button type="button" aria-pressed={filtro === 'delegate'} onClick={() => setFiltro('delegate')}>Solo in attesa</button>
      </div>
    </div>
  );
  const gruppi = v?.gruppi.filter((g) => g.attivita.length > 0) ?? [];

  return (
    <Vista titolo="Tutti i task" sotto={sotto} destra={filtri}>
      <div className="nota">
        Ordinati per urgenza: scaduti, in scadenza nei prossimi {v?.sogliaScadenza ?? 3} giorni, solleciti, pianificati, senza data dal più vecchio.
        Nelle attività sequenziali compare solo la prossima azione.
      </div>
      {!v ? <p className="vuoto">Caricamento…</p> : gruppi.length === 0 ? <p className="vuoto">Nessun task aperto.</p> : (
        <div className="sezione scorre-in-largo">
          <TabellaAttivita gruppi={gruppi} v={v} />
        </div>
      )}
    </Vista>
  );
}
