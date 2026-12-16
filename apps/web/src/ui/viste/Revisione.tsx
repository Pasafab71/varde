// La revisione settimanale: una vista da percorrere una volta a settimana (analisi funzionale,
// «Revisione settimanale»). Quattro sezioni: le schede in corso ferme, le deleghe e le attese senza
// risposta oltre il sollecito, le attività rinviate 5 volte o più (per ognuna una decisione), e Un giorno da
// scorrere. «Lascia» toglie una voce dalla revisione di adesso, senza cambiarla.

import { useState } from 'react';
import { etichettaContesto } from '@todo/dominio';
import { scrivi, type VistaRevisione } from '../../api';
import { useDati, useModifica } from '../../dati';
import { useAzioniAttivita } from '../attivita/azioni';
import { useApriDettaglio } from '../attivita/Dettaglio';
import { BadgeDelega, ChipScheda, PAROLE_ATTESA } from '../attivita/Meta';
import { PulsanteSceltaGiorno } from '../attivita/SceltaGiorno';
import { useContesto } from '../contesto';
import { CardScheda } from '../inCorso/Striscia';
import { Sezione } from './Oggi';
import { TabellaUnGiorno } from './UnGiorno';
import { Vista } from './Vista';

export function Revisione() {
  const { contesto } = useContesto();
  const v = useDati<VistaRevisione>(`/viste/revisione?contesto=${contesto}`).dati;
  const [lasciate, setLasciate] = useState<Set<string>>(new Set());
  const azioni = useAzioniAttivita();
  const modifica = useModifica();
  const apriDettaglio = useApriDettaglio();
  const lascia = (id: string) => setLasciate((s) => new Set(s).add(id));

  if (!v) return <Vista titolo="Revisione settimanale" sotto={etichettaContesto(contesto)}><p className="vuoto">Caricamento…</p></Vista>;
  const ferme = v.ferme.filter((c) => !lasciate.has(c.id));
  const deleghe = v.deleghe.filter((a) => !lasciate.has(a.id));
  const rinviate = v.rinviate.filter((a) => !lasciate.has(a.id));

  return (
    <Vista titolo="Revisione settimanale" sotto={`${etichettaContesto(contesto)} · da percorrere una volta a settimana`}>
      <Sezione titolo="Attività in corso ferme" conteggio={ferme.length}>
        {ferme.length === 0 ? <p className="vuoto riga">Nessuna attività in corso è ferma.</p> : (
          <div className="griglia-in-corso dentro-sezione">
            {ferme.map((c) => (
              <CardScheda key={c.id} c={c} extra={
                <div className="scelta-scorciatoie">
                  <button type="button" onClick={() => modifica(() => scrivi.statoScheda(c.id, 'attiva'))}>Togli da In corso</button>
                  <button type="button" onClick={() => lascia(c.id)}>Lascia</button>
                </div>
              } />
            ))}
          </div>
        )}
      </Sezione>

      <Sezione titolo="Senza risposta oltre il sollecito" conteggio={deleghe.length}>
        {deleghe.length === 0 ? <p className="vuoto riga">Nessuna delega o attesa senza risposta oltre il sollecito.</p> : deleghe.map((r) => (
          <div key={r.id} className="riga">
            <div className="riga-corpo">
              <button type="button" className="riga-titolo" onClick={() => apriDettaglio(r.id)}>{r.titolo}</button>
              <div className="meta"><ChipScheda riga={r} /><span>{r.tipoAttesa === 'risposta' ? `aspetti la risposta di ${r.persona?.nome ?? 'qualcuno'}` : r.persona?.nome}</span><BadgeDelega riga={r} oggi={v.oggi} /></div>
            </div>
            <div className="riga-comandi">
              <button type="button" onClick={() => azioni.sollecitato(r.id)}>Sollecitato</button>
              <button type="button" onClick={() => azioni.ripresaInCarico(r.id)}>{PAROLE_ATTESA[r.tipoAttesa].togli}</button>
              <button type="button" onClick={() => lascia(r.id)}>Lascia</button>
            </div>
          </div>
        ))}
      </Sezione>

      <Sezione titolo={`Rinviati ${v.sogliaRinvii} volte o più`} conteggio={rinviate.length}>
        {rinviate.length === 0 ? <p className="vuoto riga">Nessun task rinviato tante volte.</p> : rinviate.map((r) => (
          <div key={r.id} className="riga">
            <div className="riga-corpo">
              <button type="button" className="riga-titolo" onClick={() => apriDettaglio(r.id)}>{r.titolo}</button>
              <div className="meta"><ChipScheda riga={r} /><span className="b avv">rinviato {r.rinvii} volte</span></div>
            </div>
            <div className="riga-comandi">
              <button type="button" onClick={() => azioni.modifica(r.id, { pianificataIl: v.oggi })}>Fallo oggi</button>
              <PulsanteSceltaGiorno etichetta="Dagli una data…" oggi={v.oggi} scorciatoie={[v.domani, ...v.scorciatoie]} ferie={v.ferie} contesto={contesto}
                scadenza={r.scadenza} pianificataIl={r.pianificataIl} onScegli={(d) => azioni.rinvia(r.id, d)} />
              <button type="button" onClick={() => azioni.unGiorno(r.id)}>Un giorno</button>
              <button type="button" className="pericolo" onClick={() => azioni.scarta(r.id)}>Scarta</button>
            </div>
          </div>
        ))}
      </Sezione>

      <Sezione titolo="Un giorno" conteggio={v.unGiorno.schede.length + v.unGiorno.attivita.length}>
        <TabellaUnGiorno v={v.unGiorno} lasciate={lasciate} lascia={lascia} />
      </Sezione>
    </Vista>
  );
}
