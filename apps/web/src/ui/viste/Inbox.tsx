// L'Inbox (bozza: inbox.html): le voci da smistare del contesto, in ordine di arrivo. In cima
// quante sono e l'ora dell'ultimo giro della posta, poi l'appunto veloce. Ogni voce mostra fonte,
// tipo e quando (con «Apri la mail» a destra), mittente e oggetto, la richiesta riportata
// testualmente (mai parafrasata), la proposta, e i comandi Crea l'attività, Altra scheda…, Senza
// scheda, Un giorno, Scarta. Nella bozza il primo e il terzo si chiamano «Accetta» e «Attività
// sciolta»: i nomi nuovi dicono che cosa fanno (design.md §14).
//
// Dopo la creazione la voce sparisce, quindi sotto l'appunto veloce una riga dice dove è finita
// l'attività, con «Apri l'attività». La voce e la riga stanno in `ui/inbox/Voce.tsx`, perché le usa
// anche la scheda Cose da fare della riunione.
//
// Le voci tornate da Un giorno hanno i loro comandi: Riattiva, Lascia in Un giorno, Scarta.
//
// Dal 27 novembre 2026 le voci nate dalla stessa riunione stanno insieme, sotto la testata «Dalla
// riunione» (titolo, data, chip di Area e progetto, «Apri il resoconto»), nella posizione della loro
// voce più vecchia. Le voci del giro della posta portano il motivo per cui sono arrivate, in grigio.

import { useState, type FormEvent, type ReactNode } from 'react';
import { etichettaContesto, giornoDi, type AttivitaCreata, type Contesto } from '@todo/dominio';
import { scrivi, type RiunioneDelGruppo, type VistaInbox } from '../../api';
import { apriRiunione } from '../../navigazione';
import { EtichettaPercorso } from '../comuni/Percorso';
import { useDati, useModifica } from '../../dati';
import { useContesto } from '../contesto';
import { dataBreve, oraDi } from '../formatoData';
import { EsitoCreata, Voce } from '../inbox/Voce';
import { useOrologio } from '../orologio';
import { Vista } from './Vista';


/** Da dove si scrive l'appunto: «tu, da iPhone» o «tu, da Mac». */
export function dispositivo(): string {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) ? 'iPhone' : 'Mac';
}

/** «ultimo giro della posta alle 13:00», o di ieri, o di un altro giorno. */
function testoGiro(ultimo: string | null, adesso: Date): string {
  if (!ultimo) return 'nessun giro della posta, per ora';
  const giorno = giornoDi(ultimo);
  const oggi = giornoDi(adesso);
  if (giorno === oggi) return `ultimo giro della posta alle ${oraDi(ultimo)}`;
  return `ultimo giro della posta ${dataBreve(giorno)} alle ${oraDi(ultimo)}`;
}


/** Le voci di una riunione, sotto la testata «Dalla riunione». */
function GruppoRiunione({ r, children }: { r: RiunioneDelGruppo; children: ReactNode }) {
  return (
    <section className="gruppo-riunione" aria-label={`Dalla riunione ${r.titolo}`}>
      <div className="gruppo-riunione-testa">
        <div className="gruppo-riunione-titolo">
          <span className="occhiello">Dalla riunione</span>
          <span className="nome">{r.titolo} · {dataBreve(r.data)}</span>
          {(r.percorso ?? []).length > 0 && <div className="meta"><EtichettaPercorso pezzi={r.percorso} /></div>}
        </div>
        <button type="button" onClick={() => apriRiunione(r.id)}>Apri il resoconto</button>
      </div>
      {children}
    </section>
  );
}

/** L'appunto veloce: scrivi e smisti dopo. Invio lo mette in Inbox. */
function AppuntoVeloce({ contesto }: { contesto: Contesto }) {
  const modifica = useModifica();
  const [testo, setTesto] = useState('');
  async function aggiungi(e: FormEvent) {
    e.preventDefault();
    if (!testo.trim()) return;
    const esito = await modifica(() => scrivi.appunto(contesto, testo.trim(), dispositivo()));
    if (esito) setTesto('');
  }
  return (
    <form className="rapida" onSubmit={aggiungi}>
      <input aria-label="Appunto veloce" placeholder="Appunto veloce: scrivi e smisti dopo…" value={testo} onChange={(e) => setTesto(e.target.value)} />
    </form>
  );
}


export function Inbox() {
  const { contesto } = useContesto();
  const adesso = useOrologio()();
  const v = useDati<VistaInbox>(`/viste/inbox?contesto=${contesto}`).dati;
  const [creata, setCreata] = useState<AttivitaCreata | null>(null);
  const sotto = v ? `${etichettaContesto(contesto)} · ${v.totale} da smistare · ${testoGiro(v.ultimoGiro, adesso)}` : etichettaContesto(contesto);
  return (
    <Vista titolo="Inbox" sotto={sotto}>
      <AppuntoVeloce contesto={contesto} />
      {creata && v && <EsitoCreata c={creata} oggi={v.oggi} domani={v.domani} onChiudi={() => setCreata(null)} />}
      {!v ? <p className="vuoto">Caricamento…</p> : v.voci.length === 0 ? (
        <p className="vuoto">Niente da smistare. Le mail arrivano col giro della posta, gli appunti dal campo qui sopra.</p>
      ) : v.gruppi.map((g) => (g.riunione ? (
        <GruppoRiunione key={`riunione-${g.riunione.id}`} r={g.riunione}>
          {g.voci.map((x) => (
            <Voce key={x.id} v={x} contesto={contesto} oggi={v.oggi} aree={v.aree} onCreata={setCreata} nelGruppo
              progettoRiunione={g.riunione!.progetto && g.riunione!.area ? { id: g.riunione!.progetto.id, areaId: g.riunione!.area.id } : null} />
          ))}
        </GruppoRiunione>
      ) : g.voci.map((x) => <Voce key={x.id} v={x} contesto={contesto} oggi={v.oggi} aree={v.aree} onCreata={setCreata} />)))}
    </Vista>
  );
}
