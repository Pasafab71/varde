// La vista Scheda (bozza: scheda.html). Testata con Area e stato, titolo, scadenza, avanzamento,
// interruttore Sequenziale/Parallela e comandi; a sinistra i task, riordinabili trascinando (o con
// Alt+↑/↓ da tastiera); a destra il dettaglio del task selezionato. Nel codice i task sono i «passi».
//
// Sopra i task il riquadro «Dove eri rimasto», sotto la sezione Un giorno. «Elimina…», in fondo ai
// comandi, cancella la scheda con tutti i suoi task, dopo la conferma.

import { useState, type DragEvent, type FormEvent, type KeyboardEvent } from 'react';
import { giornoDi, MODALITA_SCHEDA, type ModalitaScheda } from '@todo/dominio';
import { scrivi, type RigaAttivita, type VistaScheda } from '../../api';
import { useDati, useModifica } from '../../dati';
import { apriScheda } from '../../navigazione';
import { useAzioniAttivita } from '../attivita/azioni';
import { CampiAttivita, ComandiAttivita, useDettaglio } from '../attivita/Dettaglio';
import { Campo } from '../comuni/Campo';
import { Finestra } from '../comuni/Finestra';
import { TestaLivello } from '../comuni/Percorso';
import { AutoreRipresa, FinestraRipresa } from '../inCorso/Striscia';
import { PAROLE_ATTESA, ScadenzaInRiga, testoDelegaPasso } from '../attivita/Meta';
import { useFinestre } from '../finestre';
import { dataBreve, giornoMese, quando, riguardaTesto } from '../formatoData';
import { apriNuovoTask } from '../nuova/NuovaAttivita';
import { FinestraEliminaScheda, FinestraModificaScheda, FinestraSalvaModello } from '../schede/FinestreScheda';
import { FinestraTrasformaInProgetto } from '../aree/FinestreTrasforma';
import { STATO_ATTIVITA } from './Area';
import { Vista } from './Vista';

const TIPO_PASSO = 'application/x-varde-passo';
const ETICHETTE_MODALITA: Record<ModalitaScheda, string> = { sequenziale: 'Sequenziale', parallela: 'Parallela' };

function metaPasso(a: RigaAttivita, v: VistaScheda) {
  if (a.stato === 'fatta' && a.fattaAt) return <span>fatto il {giornoMese(giornoDi(a.fattaAt))}</span>;
  if (a.stato === 'scartata') return <span>scartato</span>;
  return (
    <>
      {a.personaId && <span>{testoDelegaPasso(a, v.oggi)}</span>}
      {!a.personaId && a.pianificataIl && <span>pianificato {quando(a.pianificataIl, v.oggi)}</span>}
      <ScadenzaInRiga scadenza={a.scadenza} oggi={v.oggi} soglia={v.sogliaScadenza} />
    </>
  );
}

function Dettaglio({ id, numero }: { id: string; numero: number }) {
  const d = useDettaglio(id);
  if (!d) return <p className="vuoto dettaglio-corpo">Caricamento…</p>;
  return (
    <>
      <div className="sezione-testa">
        <h2>{numero > 0 ? `Dettaglio · task ${numero}` : 'Dettaglio · un giorno'}</h2>
        <span className="conteggio-sezione">{d.attivita.stato === 'fatta' ? 'fatto' : d.attivita.stato === 'scartata' ? 'scartato' : d.attivita.personaId ? PAROLE_ATTESA[d.attivita.tipoAttesa].stato : ''}</span>
      </div>
      <div className="dettaglio-corpo">
        <CampiAttivita d={d} />
        <div className="comandi-dettaglio"><ComandiAttivita d={d} /></div>
      </div>
    </>
  );
}

/** «Dove eri rimasto» (bozza: il riquadro in cima alla colonna dei passi). */
function DoveEriRimasto({ v }: { v: VistaScheda }) {
  const { apri, chiudi } = useFinestre();
  const s = v.scheda;
  return (
    <section className="sezione riquadro-ripresa" aria-label="Dove eri rimasto">
      <div className="sezione-testa">
        <h2>Dove eri rimasto</h2>
        <span className="conteggio-sezione">{s.ripresaAutore && s.ripresaAt ? <AutoreRipresa autore={s.ripresaAutore} at={s.ripresaAt} /> : ''}</span>
      </div>
      <div className="ripresa-corpo">
        <div className={s.ripresaTesto ? 'ripresa-testo' : 'ripresa-testo vuota'}>{s.ripresaTesto ?? 'Nessun appunto. Scrivi il punto in cui sei, per riprendere il filo dopo un\'interruzione.'}</div>
        <button type="button" onClick={() => apri(<FinestraRipresa scheda={s} onChiudi={chiudi} />)}>Modifica</button>
      </div>
    </section>
  );
}

function CorpoScheda({ v, selezionata }: { v: VistaScheda; selezionata: string | null }) {
  const modifica = useModifica();
  const azioni = useAzioniAttivita();
  const [nuovo, setNuovo] = useState('');
  const [sopra, setSopra] = useState<string | null>(null);
  const chiusa = v.scheda.stato === 'chiusa';
  const sequenziale = v.scheda.modalita === 'sequenziale';
  // I passi in un giorno stanno nella loro sezione, sotto.
  const passi = v.attivita.filter((a) => a.stato !== 'un_giorno');
  const inUnGiorno = v.attivita.filter((a) => a.stato === 'un_giorno');
  const ordine = passi.map((a) => a.id);
  const tutti = v.attivita.map((a) => a.id);
  const scelta = selezionata && tutti.includes(selezionata) ? selezionata : (v.prossimaAzioneId ?? ordine[0] ?? null);
  const passoProssima = v.prossimaAzioneId ? ordine.indexOf(v.prossimaAzioneId) : -1;

  // Il server vuole tutti i passi: quelli in un giorno restano in fondo.
  const riordina = (ids: string[]) => modifica(() => scrivi.riordinaPassi(v.scheda.id, [...ids, ...inUnGiorno.map((a) => a.id)]));
  const sposta = (id: string, delta: number) => {
    const i = ordine.indexOf(id);
    const j = i + delta;
    if (j < 0 || j >= ordine.length) return;
    const ids = [...ordine];
    ids.splice(i, 1);
    ids.splice(j, 0, id);
    void riordina(ids);
  };
  const tastiera = (id: string) => (e: KeyboardEvent) => {
    if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    sposta(id, e.key === 'ArrowUp' ? -1 : 1);
  };
  const lascia = (prima: string) => (e: DragEvent) => {
    e.preventDefault();
    setSopra(null);
    const id = e.dataTransfer.getData(TIPO_PASSO);
    if (!id || id === prima) return;
    const senza = ordine.filter((x) => x !== id);
    senza.splice(senza.indexOf(prima), 0, id);
    void riordina(senza);
  };
  async function aggiungiPasso(e: FormEvent) {
    e.preventDefault();
    if (!nuovo.trim()) return;
    const esito = await modifica(() => scrivi.nuovaAttivita({ contesto: v.scheda.contesto, titolo: nuovo.trim(), schedaId: v.scheda.id, posizione: 'in-coda' }));
    if (esito) setNuovo('');
  }

  return (
    <div className="colonne-scheda">
      <div className="colonna-principale">
        {!chiusa && <DoveEriRimasto v={v} />}
        <section className="sezione" aria-label="Task">
          <div className="sezione-testa">
            <h2>Task</h2>
            <span className="conteggio-sezione">{sequenziale ? 'in ordine, uno alla volta' : 'tutti insieme, in qualunque ordine'}</span>
          </div>
          {passi.length === 0 && <p className="vuoto riga">Nessun task. Scrivi qui sotto il primo.</p>}
          {passi.map((a, i) => {
            const fatta = a.stato === 'fatta';
            const prossima = a.id === v.prossimaAzioneId;
            // In una sequenziale i passi dopo la prossima azione si leggono come «più avanti».
            const piuAvanti = sequenziale && a.stato === 'aperta' && passoProssima >= 0 && i > passoProssima;
            return (
              <div key={a.id}
                className={['riga', a.id === scelta ? 'selezionata' : '', prossima ? 'prossima' : '', sopra === a.id ? 'sopra' : ''].filter(Boolean).join(' ')}
                draggable={!chiusa}
                onDragStart={(e) => { e.dataTransfer.setData(TIPO_PASSO, a.id); e.dataTransfer.effectAllowed = 'move'; }}
                onDragOver={(e) => { if (e.dataTransfer.types.includes(TIPO_PASSO)) { e.preventDefault(); setSopra(a.id); } }}
                onDragLeave={() => setSopra(null)}
                onDrop={lascia(a.id)}>
                <span className="posto numero-passo">{i + 1}</span>
                <input type="checkbox" checked={fatta} disabled={chiusa || a.stato === 'scartata'} aria-label={`${fatta ? 'Riapri' : 'Segna fatto'}: ${a.titolo}`}
                  onChange={() => void (fatta ? azioni.riapri(a.id) : azioni.fatta(a.id))} />
                <div className="riga-corpo">
                  <button type="button" className={['riga-titolo', fatta || a.stato === 'scartata' ? 'fatta' : '', piuAvanti ? 'piu-avanti' : ''].filter(Boolean).join(' ')}
                    aria-current={a.id === scelta ? 'true' : undefined}
                    title={chiusa ? undefined : 'Alt+↑ e Alt+↓ spostano il task'}
                    onClick={() => apriScheda(v.scheda.id, a.id, true)} onKeyDown={chiusa ? undefined : tastiera(a.id)}>
                    {a.titolo}
                  </button>
                  <div className="meta">{metaPasso(a, v)}</div>
                </div>
                {fatta && <span className="b ok">fatto</span>}
                {/* La prossima azione che aspetta qualcuno non è da fare: il badge dice che cosa aspetta. */}
                {!fatta && a.personaId && a.rispostaArrivataAt && <span className="b ok">risposta arrivata</span>}
                {prossima && a.personaId && !a.rispostaArrivataAt && <span className="b info">{PAROLE_ATTESA[a.tipoAttesa].stato}</span>}
                {prossima && !a.personaId && <span className="b acc">prossima azione</span>}
              </div>
            );
          })}
          {!chiusa && (
            <form className="rapida rapida-passo" onSubmit={aggiungiPasso}>
              <input aria-label="Nuovo task dell'attività" placeholder="+ Aggiungi un task…" value={nuovo} onChange={(e) => setNuovo(e.target.value)} />
            </form>
          )}
        </section>
        {inUnGiorno.length > 0 && (
          <section className="sezione" aria-label="Un giorno">
            <div className="sezione-testa"><h2>Un giorno</h2><span className="conteggio-sezione">{inUnGiorno.length}</span></div>
            {inUnGiorno.map((a) => (
              <div key={a.id} className={a.id === scelta ? 'riga selezionata' : 'riga'}>
                <input type="checkbox" checked={false} disabled={chiusa} aria-label={`Segna fatto: ${a.titolo}`} onChange={() => void azioni.fatta(a.id)} />
                <div className="riga-corpo">
                  <button type="button" className="riga-titolo" aria-current={a.id === scelta ? 'true' : undefined} onClick={() => apriScheda(v.scheda.id, a.id, true)}>{a.titolo}</button>
                  <div className="meta">{a.riguardaIl ? <span>{riguardaTesto(a.riguardaIl)}</span> : <span>senza data</span>}</div>
                </div>
              </div>
            ))}
          </section>
        )}
        <div className="nota">L'attività si chiude quando tutti i task sono fatti: all'ultimo ti viene proposto di chiuderla.</div>
      </div>
      <aside className="sezione colonna-dettaglio" aria-label="Dettaglio del task">
        {scelta ? <Dettaglio key={scelta} id={scelta} numero={ordine.indexOf(scelta) + 1} /> : (
          <p className="vuoto dettaglio-corpo">Seleziona un task per vederne il dettaglio.</p>
        )}
      </aside>
    </div>
  );
}

/** «Un giorno…» per una scheda: esce dalle viste, con la data facoltativa in cui riguardarla. */
function FinestraUnGiorno({ scheda, onChiudi }: { scheda: { id: string; titolo: string }; onChiudi: () => void }) {
  const modifica = useModifica();
  const [data, setData] = useState('');
  async function conferma() {
    onChiudi();
    await modifica(() => scrivi.statoScheda(scheda.id, 'un_giorno', data || null));
  }
  return (
    <Finestra titolo="Un giorno" sotto={scheda.titolo} formato="S" onChiudi={onChiudi}
      azioni={<><button type="button" onClick={onChiudi}>Annulla</button><button type="button" className="primario" onClick={conferma}>Sposta in Un giorno</button></>}>
      <div className="campi-attivita">
        <p className="nota">L'attività e i suoi task escono da Oggi, da Tutti i task e dalla barra laterale. La ritrovi in Un giorno e nella revisione settimanale.</p>
        <Campo id={`un-giorno-${scheda.id}`} etichetta="Riguardala il (facoltativo)">
          <input id={`un-giorno-${scheda.id}`} type="date" value={data} onChange={(e) => setData(e.target.value)} />
        </Campo>
      </div>
    </Finestra>
  );
}

export function SchedaVista({ schedaId, attivitaId }: { schedaId: string; attivitaId: string | null }) {
  const { dati: v, errore } = useDati<VistaScheda>(`/schede/${schedaId}`);
  const modifica = useModifica();
  const { apri, chiudi } = useFinestre();

  if (!v) {
    return <Vista sotto="" titolo="Attività">{errore ? <p className="vuoto">{errore.message}</p> : <p className="vuoto">Caricamento…</p>}</Vista>;
  }
  const { scheda } = v;
  const chiusa = scheda.stato === 'chiusa';
  const percentuale = v.avanzamento.totale ? Math.round((v.avanzamento.fatte / v.avanzamento.totale) * 100) : 0;

  const lavora = scheda.stato === 'in_corso' || scheda.stato === 'attiva';
  const statoScheda = (stato: 'in_corso' | 'attiva' | 'un_giorno') => modifica(() => scrivi.statoScheda(scheda.id, stato));
  const sotto = (
    <>
      <span className={STATO_ATTIVITA[scheda.stato].classe}>{STATO_ATTIVITA[scheda.stato].testo}</span>
      {' · '}{scheda.modalita}
      {scheda.stato === 'un_giorno' && scheda.riguardaIl ? ` · da riguardare il ${dataBreve(scheda.riguardaIl)}` : ''}
      {scheda.scadenza && <> · <ScadenzaInRiga scadenza={scheda.scadenza} oggi={v.oggi} soglia={v.sogliaScadenza} femminile /></>}
    </>
  );
  const titolo = <><span className="pallino-scheda" style={{ background: scheda.colore }} aria-hidden="true" />{scheda.titolo}</>;
  const principali = (
    <div className="riga-comandi comandi-area">
      {!chiusa && <button type="button" className="primario" onClick={apriNuovoTask} aria-label={`Nuovo task in ${scheda.titolo}`}>+ Nuovo task</button>}
      {!chiusa && <button type="button" onClick={() => apri(<FinestraModificaScheda scheda={scheda} area={v.area} aree={v.aree} progetto={v.progetto} progetti={v.progetti} onChiudi={chiudi} />)}>Modifica…</button>}
      {!chiusa && (
        <button type="button" onClick={() => apri(
          <FinestraTrasformaInProgetto scheda={{ ...scheda, progetto: v.progetto }} aree={v.aree} cartelle={v.cartelle} task={v.avanzamento.totale} onChiudi={chiudi} />,
        )}>Trasforma in progetto…</button>
      )}
      {lavora && <button type="button" onClick={() => apri(<FinestraUnGiorno scheda={scheda} onChiudi={chiudi} />)}>Un giorno…</button>}
      {scheda.stato === 'un_giorno' && <button type="button" onClick={() => statoScheda('attiva')}>Riattiva</button>}
      {chiusa && <button type="button" className="primario" onClick={() => modifica(() => scrivi.riapriScheda(scheda.id))}>Riapri</button>}
    </div>
  );
  const altri = (
    <div className="comandi-scheda">
      <div className="avanzamento" role="progressbar" aria-valuemin={0} aria-valuemax={v.avanzamento.totale} aria-valuenow={v.avanzamento.fatte}
        aria-label="Avanzamento">
        <div style={{ width: `${percentuale}%`, background: scheda.colore }} />
      </div>
      <span className="sotto">{v.avanzamento.fatte} di {v.avanzamento.totale} task fatti</span>
      {!chiusa && (
        <div className="interruttore" role="group" aria-label="Ordine dei task">
          {MODALITA_SCHEDA.map((m) => (
            <button key={m} type="button" aria-pressed={scheda.modalita === m}
              onClick={() => scheda.modalita !== m && modifica(() => scrivi.modificaScheda(scheda.id, { modalita: m }))}>
              {ETICHETTE_MODALITA[m]}
            </button>
          ))}
        </div>
      )}
      {scheda.stato === 'in_corso' && <button type="button" onClick={() => statoScheda('attiva')}>Togli da In corso</button>}
      {scheda.stato === 'attiva' && <button type="button" onClick={() => statoScheda('in_corso')}>Metti in corso</button>}
      {!chiusa && (
        <button type="button" onClick={() => apri(<FinestraSalvaModello scheda={scheda} passi={v.attivita.filter((a) => a.stato !== 'scartata').map((a) => a.titolo)} onChiudi={chiudi} />)}>
          Salva come modello
        </button>
      )}
      {!chiusa && v.puoChiudere && <button type="button" onClick={() => modifica(() => scrivi.chiudiScheda(scheda.id))}>Chiudi l'attività</button>}
      <button type="button" className="pericolo" onClick={() => apri(
        <FinestraEliminaScheda scheda={scheda} areaId={v.area?.id ?? null} task={v.attivita.length}
          daFare={v.attivita.filter((a) => a.stato === 'aperta' || a.stato === 'un_giorno').length} onChiudi={chiudi} />,
      )}>Elimina…</button>
    </div>
  );
  const testa = <TestaLivello percorso={v.percorso} contesto={scheda.contesto} tipo="Attività" titolo={titolo} sotto={sotto} comandi={principali} sopra={altri} />;

  return (
    <Vista sotto="" titolo={scheda.titolo} testa={testa} classe="vista-livello">
      <CorpoScheda v={v} selezionata={attivitaId} />
    </Vista>
  );
}
