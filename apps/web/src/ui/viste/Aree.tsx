// Aree: ogni Area del contesto con le sue schede, anche le Aree ancora vuote. Qui le Aree si creano,
// si rinominano e si riordinano, e da ogni Area parte «+ Nuova scheda» con l'Area già scritta.
// Le schede in un'Area: prima quelle in corso, poi le attive, poi quelle in un giorno. Le chiuse
// stanno nella pagina della loro Area e nel gruppo «Chiuse» in fondo alla barra laterale. Il nome
// di un'Area apre la sua pagina. La vista si apre dal titolo «Aree» della barra laterale.
//
// Dal 27 novembre 2026 ogni Area mostra prima i suoi progetti (nome, schede aperte, «Apri», «Su» e
// «Giù»), poi le schede fuori dai progetti, e ha «+ Nuovo progetto…» accanto a «+ Nuova scheda».

import { useState, type FormEvent } from 'react';
import { etichettaContesto, type Contesto, type StatoScheda } from '@todo/dominio';
import { scrivi, type SchedaInArea, type VistaAree } from '../../api';
import { useDati, useModifica } from '../../dati';
import { apriArea, apriProgetto, apriScheda, percorsoArea, percorsoProgetto, percorsoScheda } from '../../navigazione';
import { FinestraNuovoProgetto } from '../progetti/FinestreProgetto';
import { ScadenzaInCella } from '../attivita/Meta';
import { useContesto } from '../contesto';
import { useFinestre } from '../finestre';
import { FinestraNuovaScheda, FinestraRinominaArea } from '../schede/FinestreScheda';
import { Vista } from './Vista';

const NOME_STATO: Record<StatoScheda, string> = { in_corso: 'In corso', attiva: 'Attiva', un_giorno: 'Un giorno', chiusa: 'Chiusa' };

/** «+ Nuova Area…»: Invio la crea in fondo all'elenco. */
function NuovaArea({ contesto }: { contesto: Contesto }) {
  const modifica = useModifica();
  const [nome, setNome] = useState('');
  async function crea(e: FormEvent) {
    e.preventDefault();
    if (!nome.trim()) return;
    if (await modifica(() => scrivi.nuovaArea(contesto, nome.trim()))) setNome('');
  }
  return (
    <form className="rapida" onSubmit={crea}>
      <input aria-label="Nuova Area" placeholder="+ Nuova Area…" value={nome} onChange={(e) => setNome(e.target.value)} />
      <span className="suggerimento solo-mac">Invio per aggiungere</span>
    </form>
  );
}

/** I giorni che servono per mostrare le scadenze. */
type Giorni = Pick<VistaAree, 'oggi' | 'sogliaScadenza'>;

function RigaScheda({ s, v }: { s: SchedaInArea; v: Giorni }) {
  return (
    <tr>
      <td className="cella-titolo">
        <a className="chip" href={percorsoScheda(s.id)} onClick={(e) => { e.preventDefault(); apriScheda(s.id); }}>
          <i style={{ background: s.colore }} aria-hidden="true" />{s.titolo}
        </a>
      </td>
      <td>{NOME_STATO[s.stato]}</td>
      <td data-etichetta={s.prossima ? 'prossima azione' : undefined}>{s.prossima ?? ''}</td>
      <td className="numero" data-etichetta="fatti">{s.fatte}/{s.totale}</td>
      <td data-etichetta={s.scadenza ? 'scadenza' : undefined}><ScadenzaInCella scadenza={s.scadenza} oggi={v.oggi} soglia={v.sogliaScadenza} /></td>
    </tr>
  );
}

/** Le schede di un'Area: scheda, stato, prossima azione, avanzamento e scadenza. Serve anche alla pagina di un'Area. */
export function TabellaSchede({ schede, v }: { schede: SchedaInArea[]; v: Giorni }) {
  return (
    <div className="scorre-in-largo">
      <table className="tabella tabella-aree">
        <colgroup>
          <col className="colonna-scheda" /><col className="colonna-stato" /><col /><col className="colonna-fatte" /><col className="colonna-scadenza" />
        </colgroup>
        <thead>
          <tr><th>Attività</th><th>Stato</th><th>Prossima azione</th><th className="numero">Fatti</th><th>Scadenza</th></tr>
        </thead>
        <tbody>{schede.map((s) => <RigaScheda key={s.id} s={s} v={v} />)}</tbody>
      </table>
    </div>
  );
}

/** I progetti di un'Area: nome, schede aperte, «Apri», «Su» e «Giù». */
function ProgettiDellArea({ area, progetti }: { area: { id: string; nome: string }; progetti: VistaAree['gruppi'][number]['progetti'] }) {
  const modifica = useModifica();
  const sposta = (i: number, delta: number) => {
    const ids = progetti.map((p) => p.id);
    const [preso] = ids.splice(i, 1);
    ids.splice(i + delta, 0, preso);
    void modifica(() => scrivi.riordinaProgetti(area.id, ids));
  };
  return (
    <div className="progetti-area" role="list" aria-label={`Progetti di ${area.nome}`}>
      {progetti.map((p, i) => (
        <div key={p.id} className="riga riga-progetto" role="listitem">
          <span className="icona-progetto" aria-hidden="true" />
          <div className="riga-corpo">
            <a className="nome-progetto" href={percorsoProgetto(p.id)} onClick={(e) => { e.preventDefault(); apriProgetto(p.id); }}>{p.nome}</a>
          </div>
          <span className="conteggio-sezione">{p.schedeAperte === 1 ? '1 attività aperta' : `${p.schedeAperte} attività aperte`}</span>
          <div className="riga-comandi">
            <button type="button" onClick={() => apriProgetto(p.id)} aria-label={`Apri ${p.nome}`}>Apri</button>
            <button type="button" onClick={() => sposta(i, -1)} disabled={i === 0} aria-label={`Sposta ${p.nome} su`}>Su</button>
            <button type="button" onClick={() => sposta(i, 1)} disabled={i === progetti.length - 1} aria-label={`Sposta ${p.nome} giù`}>Giù</button>
          </div>
        </div>
      ))}
    </div>
  );
}

function SezioneArea({ gruppo, v, indice, quanteAree, onSposta }: {
  gruppo: VistaAree['gruppi'][number];
  v: VistaAree;
  indice: number;
  quanteAree: number;
  onSposta: (delta: number) => void;
}) {
  const { apri, chiudi } = useFinestre();
  const { contesto } = useContesto();
  const { area, schede, progetti } = gruppo;
  const aree = v.gruppi.flatMap((g) => (g.area ? [g.area] : []));
  const nome = area?.nome ?? 'Senza area';
  return (
    <section className="sezione" aria-label={nome}>
      <div className="sezione-testa testa-area">
        <h2>
          {area ? <a href={percorsoArea(area.id)} onClick={(e) => { e.preventDefault(); apriArea(area.id); }}>{nome}</a> : nome}
          {' '}<span className="conteggio-sezione">· {schede.length} attività</span>
        </h2>
        <div className="riga-comandi">
          {area && (
            <>
              <button type="button" onClick={() => onSposta(-1)} disabled={indice === 0} aria-label={`Sposta ${nome} su`}>Su</button>
              <button type="button" onClick={() => onSposta(1)} disabled={indice === quanteAree - 1} aria-label={`Sposta ${nome} giù`}>Giù</button>
              <button type="button" onClick={() => apri(<FinestraRinominaArea area={area} onChiudi={chiudi} />)} aria-label={`Rinomina ${nome}`}>Rinomina…</button>
            </>
          )}
          <button type="button" onClick={() => apri(<FinestraNuovaScheda areaIniziale={area?.nome ?? ''} onChiudi={chiudi} />)}
            aria-label={area ? `Nuova attività in ${nome}` : 'Nuova attività senza Area'}>+ Nuova attività</button>
          {area && (
            <button type="button" onClick={() => apri(<FinestraNuovoProgetto contesto={contesto} aree={aree} areaIniziale={area.id} onChiudi={chiudi} />)}
              aria-label={`Nuovo progetto in ${nome}`}>+ Nuovo progetto…</button>
          )}
        </div>
      </div>
      {area && progetti.length > 0 && <ProgettiDellArea area={area} progetti={progetti} />}
      {schede.length === 0
        ? (progetti.length === 0 && <p className="vuoto riga">Nessuna attività in quest'Area.</p>)
        : <TabellaSchede schede={schede} v={v} />}
    </section>
  );
}

export function Aree() {
  const { contesto } = useContesto();
  const modifica = useModifica();
  const v = useDati<VistaAree>(`/viste/aree?contesto=${contesto}`).dati;
  const aree = v?.gruppi.flatMap((g) => (g.area ? [g.area.id] : [])) ?? [];
  const sposta = (i: number, delta: number) => {
    const ids = [...aree];
    const [presa] = ids.splice(i, 1);
    ids.splice(i + delta, 0, presa);
    void modifica(() => scrivi.riordinaAree(contesto, ids));
  };
  const sotto = v ? `${etichettaContesto(contesto)} · ${aree.length} ${aree.length === 1 ? 'Area' : 'Aree'}` : etichettaContesto(contesto);

  return (
    <Vista titolo="Aree" sotto={sotto}>
      <div className="nota">
        Ogni Area con i suoi progetti e le sue attività: prima quelle in corso, poi le attive, poi quelle in un giorno. Il nome di un'Area apre la sua pagina, con i task fuori dalle attività e le attività chiuse.
      </div>
      <NuovaArea contesto={contesto} />
      {!v ? <p className="vuoto">Caricamento…</p> : v.gruppi.length === 0 ? (
        <p className="vuoto">Nessuna Area. Scrivine una qui sopra, oppure nel campo Area di un'attività nuova.</p>
      ) : v.gruppi.map((g, i) => (
        <SezioneArea key={g.area?.id ?? 'senza-area'} gruppo={g} v={v} indice={i} quanteAree={aree.length} onSposta={(delta) => sposta(i, delta)} />
      ))}
    </Vista>
  );
}
