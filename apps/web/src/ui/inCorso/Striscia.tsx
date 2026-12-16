// La striscia In corso (bozza: oggi.html, sezione «In corso»; le altre viste, .fstrip).
//
// In Oggi è completa: una card per scheda in corso, in griglia da 3 colonne, con la barra del
// colore, il titolo, «ferma da N giorni», la prossima azione, il punto di ripresa con autore e ora,
// e «Aggiorna». Si può ridurre: il dispositivo se lo ricorda. Nelle altre viste è compatta: una riga
// di chip con colore, titolo e prossima azione. Sull'iPhone le card stanno nella schermata In corso.

import { useState, type MouseEvent, type ReactNode } from 'react';
import type { CardInCorso, VistaInCorso } from '../../api';
import { scrivi } from '../../api';
import { useDati, useModifica } from '../../dati';
import { apriScheda, percorsoScheda } from '../../navigazione';
import { Campo } from '../comuni/Campo';
import { EtichettaPercorso } from '../comuni/Percorso';
import { Finestra } from '../comuni/Finestra';
import { useContesto } from '../contesto';
import { useFinestre } from '../finestre';
import { quandoIstante } from '../formatoData';
import { useOrologio } from '../orologio';
import { PAROLE_ATTESA } from '../attivita/Meta';

const CHIAVE_RIDOTTA = 'varde-striscia-ridotta';

function leggiRidotta(): boolean {
  try {
    return window.localStorage.getItem(CHIAVE_RIDOTTA) === '1';
  } catch {
    return false;
  }
}

/** «Dove eri rimasto»: si scrive dall'app, con autore «tu». */
export function FinestraRipresa({ scheda, onChiudi }: { scheda: { id: string; titolo: string; ripresaTesto: string | null }; onChiudi: () => void }) {
  const modifica = useModifica();
  const [testo, setTesto] = useState(scheda.ripresaTesto ?? '');
  const id = `ripresa-${scheda.id}`;
  async function salva() {
    onChiudi();
    await modifica(() => scrivi.ripresa(scheda.id, testo.trim() || null));
  }
  return (
    <Finestra titolo="Dove eri rimasto" sotto={scheda.titolo} formato="S" onChiudi={onChiudi} modificato={testo !== (scheda.ripresaTesto ?? '')}
      azioni={<><button type="button" onClick={onChiudi}>Annulla</button><button type="button" className="primario" onClick={salva}>Salva</button></>}>
      <div className="campi-attivita">
        <Campo id={id} etichetta="Il punto in cui sei rimasto, per riprendere il filo" largo>
          {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
          <textarea id={id} rows={5} autoFocus value={testo} onChange={(e) => setTesto(e.target.value)} />
        </Campo>
      </div>
    </Finestra>
  );
}

/** Chi ha scritto il punto di ripresa e quando: «Claude · 2 ore fa». */
export function AutoreRipresa({ autore, at }: { autore: 'tu' | 'claude'; at: string }) {
  const adesso = useOrologio()();
  return <>{autore === 'claude' ? 'Claude' : 'tu'} · {quandoIstante(at, adesso)}</>;
}

const vai = (id: string) => (e: MouseEvent) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  apriScheda(id);
};

type Prossima = NonNullable<CardInCorso['prossimaAzione']>;

/** Accanto alla prossima azione che aspetta qualcuno: «in attesa», «delegata» o «risposta arrivata». */
function StatoAttesa({ p }: { p: Prossima }) {
  if (!p.attesa) return null;
  return p.risposta ? <span className="b ok">risposta arrivata</span> : <span className="b info">{PAROLE_ATTESA[p.attesa].stato}</span>;
}

/** Lo stesso stato, come testo per il chip della striscia compatta: « · in attesa». */
function testoAttesa(p: Prossima): string {
  if (!p.attesa) return '';
  return ` · ${p.risposta ? 'risposta arrivata' : PAROLE_ATTESA[p.attesa].stato}`;
}

/** La card di una scheda in corso. */
export function CardScheda({ c, extra }: { c: CardInCorso; extra?: ReactNode }) {
  const { apri, chiudi } = useFinestre();
  const ripresa = { id: c.id, titolo: c.titolo, ripresaTesto: c.ripresa?.testo ?? null };
  return (
    <article className={c.fermaDa !== null ? 'card-in-corso ferma' : 'card-in-corso'} aria-label={c.titolo}>
      <span className="barra-colore" style={{ background: c.colore }} aria-hidden="true" />
      <div className="card-nome">
        <a href={percorsoScheda(c.id)} onClick={vai(c.id)}>{c.titolo}</a>
        {c.fermaDa !== null && <span className="b avv">ferma da {c.fermaDa} giorni</span>}
      </div>
      {(c.percorso ?? []).length > 0 && <div className="meta"><EtichettaPercorso pezzi={c.percorso ?? []} /></div>}
      <div className="card-prossima">
        {c.prossimaAzione
          ? <><span className="sotto">Prossima:</span> <b>{c.prossimaAzione.titolo}</b> <StatoAttesa p={c.prossimaAzione} /></>
          : <span className="sotto">Nessun task aperto</span>}
      </div>
      {c.ripresa ? <div className="card-ripresa">{c.ripresa.testo}</div> : <div className="card-ripresa vuota">Nessun appunto su dove eri rimasto.</div>}
      {extra}
      <div className="card-piede">
        <span>{c.ripresa ? <AutoreRipresa autore={c.ripresa.autore} at={c.ripresa.at} /> : `${c.fatte}/${c.totale} fatti`}</span>
        <button type="button" onClick={() => apri(<FinestraRipresa scheda={ripresa} onChiudi={chiudi} />)}>Aggiorna</button>
      </div>
    </article>
  );
}

/** Le card in griglia: in cima a Oggi e nella schermata In corso dell'iPhone. */
export function GrigliaInCorso({ v, Card = CardScheda }: { v: VistaInCorso; Card?: (p: { c: CardInCorso }) => ReactNode }) {
  return (
    <div className="griglia-in-corso">
      {v.schede.map((c) => <Card key={c.id} c={c} />)}
    </div>
  );
}

function Avviso({ v }: { v: VistaInCorso }) {
  return v.avviso ? <span className="avviso-in-corso">più di 6: forse sono troppe insieme</span> : null;
}

/** La striscia completa, in cima a Oggi. */
export function StrisciaCompleta({ Card }: { Card?: (p: { c: CardInCorso }) => ReactNode }) {
  const { contesto } = useContesto();
  const v = useDati<VistaInCorso>(`/viste/in-corso?contesto=${contesto}`).dati;
  const [ridotta, setRidotta] = useState(leggiRidotta);
  if (!v) return null;
  if (v.schede.length === 0) {
    return <p className="nota solo-mac">Nessuna attività in corso. «Metti in corso» sta nella testata di ogni attività.</p>;
  }
  const cambia = () => {
    setRidotta(!ridotta);
    try {
      window.localStorage.setItem(CHIAVE_RIDOTTA, ridotta ? '0' : '1');
    } catch {
      // Memoria non disponibile: la scelta vale finché la pagina è aperta.
    }
  };
  return (
    <section className="striscia-completa solo-mac" aria-label="In corso">
      <div className="striscia-testa">
        <h2>In corso · {v.schede.length} <Avviso v={v} /></h2>
        <button type="button" onClick={cambia} aria-expanded={!ridotta}>{ridotta ? 'Espandi' : 'Riduci'}</button>
      </div>
      {ridotta ? <ChipInCorso v={v} /> : <GrigliaInCorso v={v} Card={Card} />}
    </section>
  );
}

function ChipInCorso({ v }: { v: VistaInCorso }) {
  return (
    <nav className="striscia-compatta" aria-label="Attività in corso">
      {v.schede.map((c) => (
        <a key={c.id} href={percorsoScheda(c.id)} onClick={vai(c.id)}>
          <i style={{ background: c.colore }} aria-hidden="true" />
          <b>{c.titolo}</b>
          {c.prossimaAzione && <span>{c.prossimaAzione.titolo}{testoAttesa(c.prossimaAzione)}</span>}
        </a>
      ))}
    </nav>
  );
}

/** La striscia compatta, in cima alle altre viste del Mac. */
export function StrisciaCompatta() {
  const { contesto } = useContesto();
  const v = useDati<VistaInCorso>(`/viste/in-corso?contesto=${contesto}`).dati;
  if (!v || v.schede.length === 0) return null;
  return <div className="solo-mac"><ChipInCorso v={v} /></div>;
}
