// In attesa (bozza: in-attesa.html): le attività delegate, e quelle in attesa di una risposta
// («Metti in attesa…», 24 novembre 2026), raggruppate per persona (predefinito), per scheda o per
// data di sollecito. Ogni riga dice lo stato e ha i comandi «Sollecitato» (il sollecito va avanti) e
// «Ripresa in carico» (la delega si toglie), che per un'attesa è «Togli dall'attesa».

import { useState } from 'react';
import { ETICHETTE_CANALE, etichettaContesto, type RaggruppamentoInAttesa } from '@todo/dominio';
import type { RigaAttivita as Riga, VistaInAttesa } from '../../api';
import { useDati } from '../../dati';
import { useAzioniAttivita } from '../attivita/azioni';
import { useApriDettaglio } from '../attivita/Dettaglio';
import { BadgeDelega, ChipScheda, PAROLE_ATTESA } from '../attivita/Meta';
import { useContesto } from '../contesto';
import { dataBreve, quando } from '../formatoData';
import { Vista } from './Vista';

const RAGGRUPPAMENTI: Array<{ chiave: RaggruppamentoInAttesa; etichetta: string }> = [
  { chiave: 'persona', etichetta: 'Per persona' },
  { chiave: 'scheda', etichetta: 'Per attività' },
  { chiave: 'sollecito', etichetta: 'Per data di sollecito' },
];

function RigaDelega({ r, oggi }: { r: Riga; oggi: string }) {
  const azioni = useAzioniAttivita();
  const apriDettaglio = useApriDettaglio();
  return (
    <tr>
      <td className="cella-titolo">
        <button type="button" className="riga-titolo" onClick={() => apriDettaglio(r.id)}>{r.titolo}</button>
        {r.tipoAttesa === 'risposta' && <> <span className="b">aspetti la risposta</span></>}
      </td>
      <td><ChipScheda riga={r} /></td>
      <td data-etichetta={r.tipoAttesa === 'risposta' ? 'in attesa dal' : 'delegato il'}>{r.delegataIl ? dataBreve(r.delegataIl) : ''}</td>
      <td data-etichetta="canale">{r.canale ? ETICHETTE_CANALE[r.canale] : ''}</td>
      <td data-etichetta="sollecito">{r.sollecitoIl ? quando(r.sollecitoIl, oggi) : ''}</td>
      <td><BadgeDelega riga={r} oggi={oggi} conGiorno /></td>
      <td className="cella-comandi">
        <div className="riga-comandi">
          <button type="button" onClick={() => azioni.sollecitato(r.id)}>Sollecitato</button>
          <button type="button" onClick={() => azioni.ripresaInCarico(r.id)}>{PAROLE_ATTESA[r.tipoAttesa].togli}</button>
        </div>
      </td>
    </tr>
  );
}

export function InAttesa() {
  const { contesto } = useContesto();
  const [raggruppa, setRaggruppa] = useState<RaggruppamentoInAttesa>('persona');
  const v = useDati<VistaInAttesa>(`/viste/in-attesa?contesto=${contesto}&raggruppa=${raggruppa}`, true).dati;
  const sotto = v
    ? `${etichettaContesto(contesto)} · ${v.totale} task in attesa`
    : etichettaContesto(contesto);
  const comandi = (
    <div className="filtri" role="group" aria-label="Raggruppa">
      {RAGGRUPPAMENTI.map((x) => (
        <button key={x.chiave} type="button" aria-pressed={raggruppa === x.chiave} onClick={() => setRaggruppa(x.chiave)}>{x.etichetta}</button>
      ))}
    </div>
  );

  return (
    <Vista titolo="In attesa" sotto={sotto} destra={comandi}>
      <div className="nota">
        Un task delegato, o in attesa di una risposta, ricompare in Oggi alla data di sollecito, oppure subito quando nel thread collegato arriva la risposta della persona.
      </div>
      {!v ? <p className="vuoto">Caricamento…</p> : v.totale === 0 ? (
        <p className="vuoto">Nessun task in attesa. Dal dettaglio di un task si delega con «Delega…», e si aspetta una risposta con «Metti in attesa…».</p>
      ) : (
        <div className="sezione scorre-in-largo">
          <table className="tabella">
            <thead>
              <tr>
                <th>Task</th>
                <th>Attività</th>
                <th>Dal</th>
                <th>Canale</th>
                <th>Sollecito</th>
                <th>Stato</th>
                <th><span className="nascosto">Comandi</span></th>
              </tr>
            </thead>
            {v.gruppi.map((g) => (
              <tbody key={g.chiave}>
                <tr className="gruppo"><td colSpan={7}>{g.titolo} · {g.attivita.length}</td></tr>
                {g.attivita.map((r) => <RigaDelega key={r.id} r={r} oggi={v.oggi} />)}
              </tbody>
            ))}
          </table>
        </div>
      )}
    </Vista>
  );
}
