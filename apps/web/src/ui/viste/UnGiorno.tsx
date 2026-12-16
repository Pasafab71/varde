// Un giorno: le schede e le attività senza un quando (Someday/Maybe). Ognuna si riattiva, si
// rimanda a una data in cui riguardarla, o si elimina (un'attività si scarta, una scheda si chiude
// scartando le sue attività aperte). Le attività in un giorno dentro una scheda stanno anche qui,
// con la loro scheda accanto.

import { etichettaContesto } from '@todo/dominio';
import { scrivi, type RigaAttivita as Riga, type SchedaInUnGiorno, type VistaUnGiorno } from '../../api';
import { useDati, useModifica } from '../../dati';
import { apriScheda, percorsoScheda } from '../../navigazione';
import { useAzioniAttivita } from '../attivita/azioni';
import { useApriDettaglio } from '../attivita/Dettaglio';
import { ChipScheda } from '../attivita/Meta';
import { useContesto } from '../contesto';
import { dataBreve } from '../formatoData';
import { Vista } from './Vista';

/** La data «riguarda il», modificabile sul posto. */
function CampoRiguarda({ valore, etichetta, onCambia }: { valore: string | null; etichetta: string; onCambia: (d: string | null) => void }) {
  return <input type="date" className="data-in-riga" aria-label={etichetta} value={valore ?? ''} onChange={(e) => onCambia(e.target.value || null)} />;
}

export function RigaSchedaInUnGiorno({ s, lascia }: { s: SchedaInUnGiorno; lascia?: () => void }) {
  const modifica = useModifica();
  return (
    <tr>
      <td className="cella-titolo">
        <a className="chip" href={percorsoScheda(s.id)} onClick={(e) => { e.preventDefault(); apriScheda(s.id); }}>
          <i style={{ background: s.colore }} aria-hidden="true" />{s.titolo}
        </a>
      </td>
      <td>Attività{s.aperte ? ` · ${s.aperte} ${s.aperte === 1 ? 'task aperto' : 'task aperti'}` : ''}{s.area ? ` · ${s.area.nome}` : ''}</td>
      <td><CampoRiguarda valore={s.riguardaIl} etichetta={`Riguarda il: ${s.titolo}`} onCambia={(d) => modifica(() => scrivi.statoScheda(s.id, 'un_giorno', d))} /></td>
      <td className="cella-comandi">
        <div className="riga-comandi">
          <button type="button" onClick={() => modifica(() => scrivi.statoScheda(s.id, 'attiva'))}>Attiva</button>
          {lascia && <button type="button" onClick={lascia}>Lascia</button>}
          <button type="button" className="pericolo" onClick={() => modifica(() => scrivi.scartaScheda(s.id))}>Elimina</button>
        </div>
      </td>
    </tr>
  );
}

export function RigaAttivitaInUnGiorno({ r, lascia }: { r: Riga; lascia?: () => void }) {
  const azioni = useAzioniAttivita();
  const apriDettaglio = useApriDettaglio();
  return (
    <tr>
      <td className="cella-titolo"><button type="button" className="riga-titolo" onClick={() => apriDettaglio(r.id)}>{r.titolo}</button></td>
      <td><ChipScheda riga={r} /></td>
      <td><CampoRiguarda valore={r.riguardaIl} etichetta={`Riguarda il: ${r.titolo}`} onCambia={(d) => azioni.modifica(r.id, { riguardaIl: d })} /></td>
      <td className="cella-comandi">
        <div className="riga-comandi">
          <button type="button" onClick={() => azioni.riapri(r.id)}>Attiva</button>
          {lascia && <button type="button" onClick={lascia}>Lascia</button>}
          <button type="button" className="pericolo" onClick={() => azioni.scarta(r.id)}>Elimina</button>
        </div>
      </td>
    </tr>
  );
}

/** La tabella di Un giorno: la usa anche la revisione settimanale, con «Lascia». */
export function TabellaUnGiorno({ v, lasciate, lascia }: { v: VistaUnGiorno; lasciate?: Set<string>; lascia?: (id: string) => void }) {
  const schede = v.schede.filter((s) => !lasciate?.has(s.id));
  const attivita = v.attivita.filter((a) => !lasciate?.has(a.id));
  if (schede.length + attivita.length === 0) return <p className="vuoto riga">Niente in Un giorno.</p>;
  return (
    <div className="scorre-in-largo">
      <table className="tabella">
        <thead><tr><th>Cosa</th><th>Dove</th><th>Riguarda il</th><th><span className="nascosto">Comandi</span></th></tr></thead>
        <tbody>
          {schede.map((s) => <RigaSchedaInUnGiorno key={s.id} s={s} lascia={lascia && (() => lascia(s.id))} />)}
          {attivita.map((r) => <RigaAttivitaInUnGiorno key={r.id} r={r} lascia={lascia && (() => lascia(r.id))} />)}
        </tbody>
      </table>
    </div>
  );
}

export function UnGiorno() {
  const { contesto } = useContesto();
  const v = useDati<VistaUnGiorno>(`/viste/un-giorno?contesto=${contesto}`).dati;
  const n = v ? v.schede.length + v.attivita.length : 0;
  const prossima = v && [...v.schede, ...v.attivita].map((x) => x.riguardaIl).filter(Boolean).sort()[0];
  return (
    <Vista titolo="Un giorno" sotto={v ? `${etichettaContesto(contesto)} · ${n} ${n === 1 ? 'cosa' : 'cose'} senza un quando` : etichettaContesto(contesto)}>
      <div className="nota">
        Le cose da fare senza un quando. Una data «riguarda il» le riporta in Inbox quel giorno, per decidere di nuovo; senza data aspettano la revisione settimanale.
        {prossima ? ` La prossima da riguardare è del ${dataBreve(prossima)}.` : ''}
      </div>
      {!v ? <p className="vuoto">Caricamento…</p> : <div className="sezione"><TabellaUnGiorno v={v} /></div>}
    </Vista>
  );
}
