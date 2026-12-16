// La delega nel dettaglio di un'attività (bozza: scheda.html, «Dettaglio · passo 2»).
//
// Nell'app la delega si registra soltanto: il messaggio alla persona lo prepara Fabrizio con i suoi
// strumenti. La finestra chiede la persona (completata sui nomi già usati), il canale e la data di
// sollecito, proposta a 3 giorni lavorativi.
//
// La stessa finestra fa «Metti in attesa…» (24 novembre 2026): Fabrizio ha fatto la sua parte, per
// esempio ha scritto la mail, e aspetta la risposta. Chiede chi deve rispondere, il canale (proposto:
// mail) e il sollecito.

import { useState } from 'react';
import { CANALI_DELEGA, ETICHETTE_CANALE, type CanaleDelega, type TipoAttesa } from '@todo/dominio';
import type { DettaglioAttivita } from '../../api';
import { Campo } from '../comuni/Campo';
import { Finestra } from '../comuni/Finestra';
import { dataBreve, dataEOra } from '../formatoData';
import { useAzioniAttivita } from './azioni';
import { BadgeDelega, PAROLE_ATTESA } from './Meta';

/** Le quattro voci della delega (o dell'attesa), in griglia, e lo stato. */
export function BloccoDelega({ d }: { d: DettaglioAttivita }) {
  const a = d.attivita;
  const parole = PAROLE_ATTESA[a.tipoAttesa];
  const quando = (data: string | null) => (data ? `${dataBreve(data)}${data === d.oggi ? ' (oggi)' : ''}` : 'nessuno');
  return (
    <div className="blocco-delega">
      <div className="griglia-delega">
        <div><div className="sotto">{parole.persona}</div><div className="forte">{a.persona?.nome ?? '—'}</div></div>
        <div><div className="sotto">{parole.giorno}</div><div>{a.delegataIl ? dataBreve(a.delegataIl) : '—'}</div></div>
        <div><div className="sotto">Canale</div><div>{a.canale ? ETICHETTE_CANALE[a.canale] : '—'}</div></div>
        <div><div className="sotto">Sollecito</div><div>{quando(a.sollecitoIl)}</div></div>
      </div>
      {a.rispostaArrivataAt && (a.rispostaTesto || a.rispostaOggetto) ? (
        <div className="risposta-thread">
          <div className="sotto">Risposta arrivata nel thread collegato</div>
          <div className="voce-intestazione">
            <div><b>Da:</b> {a.rispostaDa ?? a.persona?.nome} · {dataEOra(a.rispostaArrivataAt)}</div>
            {a.rispostaOggetto && <div><b>Oggetto:</b> {a.rispostaOggetto}</div>}
          </div>
          {a.rispostaTesto && <div className="citazione">«{a.rispostaTesto}»</div>}
        </div>
      ) : (
        <div><BadgeDelega riga={a} oggi={d.oggi} conGiorno /></div>
      )}
    </div>
  );
}

/**
 * «Delega…» e «Modifica la delega…», «Metti in attesa…» e «Modifica l'attesa…»: persona, canale,
 * sollecito. `tipo` dice quale delle due: per un'attività già in attesa è il suo.
 */
export function FinestraDelega({ d, tipo, onChiudi }: { d: DettaglioAttivita; tipo: TipoAttesa; onChiudi: () => void }) {
  const a = d.attivita;
  const azioni = useAzioniAttivita();
  const risposta = tipo === 'risposta';
  const [persona, setPersona] = useState(a.persona?.nome ?? '');
  // Per un'attesa nuova il canale proposto è la mail: è il caso più comune (Fabrizio, 24 novembre 2026).
  const [canale, setCanale] = useState<CanaleDelega | ''>(a.personaId ? (a.canale ?? '') : risposta ? 'mail' : '');
  const [sollecito, setSollecito] = useState(a.sollecitoIl ?? d.sollecitoPredefinito);
  const [errore, setErrore] = useState<string | null>(null);
  const pre = `delega-${a.id}`;

  async function conferma() {
    if (!persona.trim()) {
      setErrore(risposta ? 'Scrivi chi deve rispondere.' : 'Scrivi a chi lo deleghi.');
      return;
    }
    onChiudi();
    await azioni.delega(a.id, { persona: persona.trim(), canale: canale || null, sollecitoIl: sollecito || null, tipo });
  }

  const titolo = risposta ? (a.personaId ? 'Modifica l\'attesa' : 'Metti in attesa') : (a.personaId ? 'Modifica la delega' : 'Delega');
  return (
    <Finestra titolo={titolo} sotto={a.titolo} formato="S" onChiudi={onChiudi}
      modificato={persona !== (a.persona?.nome ?? '')}
      azioni={<><button type="button" onClick={onChiudi}>Annulla</button><button type="button" className="primario" onClick={conferma}>{a.personaId ? 'Salva' : titolo}</button></>}>
      <form className="campi-attivita" onSubmit={(e) => { e.preventDefault(); void conferma(); }}>
        <Campo id={`${pre}-persona`} etichetta={risposta ? 'Chi deve rispondere' : 'Persona'} errore={errore}>
          {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
          <input id={`${pre}-persona`} autoFocus list={`${pre}-persone`} autoComplete="off" value={persona}
            onChange={(e) => { setPersona(e.target.value); setErrore(null); }} />
        </Campo>
        <datalist id={`${pre}-persone`}>
          {d.persone.map((p) => <option key={p.id} value={p.nome} />)}
        </datalist>
        <Campo id={`${pre}-canale`} etichetta="Canale">
          <select id={`${pre}-canale`} value={canale} onChange={(e) => setCanale(e.target.value as CanaleDelega | '')}>
            <option value="">Non indicato</option>
            {CANALI_DELEGA.map((c) => <option key={c} value={c}>{ETICHETTE_CANALE[c]}</option>)}
          </select>
        </Campo>
        <Campo id={`${pre}-sollecito`} etichetta="Sollecito">
          <input id={`${pre}-sollecito`} type="date" value={sollecito} onChange={(e) => setSollecito(e.target.value)} />
        </Campo>
        <p className="nota">
          {risposta
            ? 'Il task resta aperto, e l\'attività non va avanti finché non lo segni fatto. Ricompare in Oggi alla data di sollecito, oppure subito quando nel thread collegato arriva la risposta.'
            : 'Il task ricompare in Oggi alla data di sollecito, oppure subito quando nel thread collegato arriva la risposta.'}
        </p>
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Finestra>
  );
}
