// La finestra di una ricorrente: nuova, o da cambiare. Titolo, Area, progetto (dal 27 novembre 2026,
// solo se l'Area ne ha), regola (a data fissa: giorni
// della settimana o giorno del mese; dal completamento: quanti giorni dopo l'ultima) e la prossima
// volta. «Elimina» la rende non attiva: le occorrenze già nate restano.

import { useState } from 'react';
import { giornoDi, primaOccorrenza, testoRegola, type Contesto, type RegolaRicorrenza, type Ricorrenza } from '@todo/dominio';
import { percorsoRicorrenze, scrivi, type ElencoRicorrenze, type VistaBarra } from '../../api';
import { useDati, useModifica } from '../../dati';
import { Campo } from '../comuni/Campo';
import { Finestra } from '../comuni/Finestra';
import { useContesto } from '../contesto';
import { useFinestre } from '../finestre';
import { useOrologio } from '../orologio';

const GIORNI = [
  { n: 1, breve: 'L', nome: 'lunedì' }, { n: 2, breve: 'M', nome: 'martedì' }, { n: 3, breve: 'M', nome: 'mercoledì' },
  { n: 4, breve: 'G', nome: 'giovedì' }, { n: 5, breve: 'V', nome: 'venerdì' }, { n: 6, breve: 'S', nome: 'sabato' }, { n: 7, breve: 'D', nome: 'domenica' },
];

type Ritmo = 'settimana' | 'mese' | 'completamento';

export function FinestraRicorrenza({ contesto, ricorrenza, onChiudi }: { contesto: Contesto; ricorrenza?: Ricorrenza; onChiudi: () => void }) {
  const modifica = useModifica();
  const oggi = giornoDi(useOrologio()());
  const barra = useDati<VistaBarra>(`/viste/barra?contesto=${contesto}`).dati;
  const r = ricorrenza;
  const [titolo, setTitolo] = useState(r?.titolo ?? '');
  const [areaId, setAreaId] = useState(r?.areaId ?? '');
  const [progettoId, setProgettoId] = useState(r?.progettoId ?? '');
  // I progetti attivi dell'Area scelta: il progetto vale solo se è di quell'Area.
  const progetti = barra?.gruppi.find((g) => g.area?.id === areaId)?.progetti ?? [];
  const progetto = progetti.some((p) => p.id === progettoId) ? progettoId : '';
  const [ritmo, setRitmo] = useState<Ritmo>(r?.regola === 'dal_completamento' ? 'completamento' : r?.giornoMese ? 'mese' : 'settimana');
  const [giorni, setGiorni] = useState<number[]>(r?.giorniSettimana ?? [1]);
  const [giornoMese, setGiornoMese] = useState(String(r?.giornoMese ?? 1));
  const [intervallo, setIntervallo] = useState(String(r?.intervalloGiorni ?? 7));
  const [prossima, setProssima] = useState(r?.prossimaIl ?? '');
  const [errore, setErrore] = useState<{ campo: 'titolo' | 'regola'; testo: string } | null>(null);

  const regola: Pick<Ricorrenza, 'regola' | 'giorniSettimana' | 'giornoMese' | 'intervalloGiorni'> = {
    regola: (ritmo === 'completamento' ? 'dal_completamento' : 'fissa') as RegolaRicorrenza,
    giorniSettimana: ritmo === 'settimana' ? [...giorni].sort() : null,
    giornoMese: ritmo === 'mese' ? Number(giornoMese) : null,
    intervalloGiorni: ritmo === 'completamento' ? Number(intervallo) : null,
  };
  const valida = ritmo === 'settimana' ? giorni.length > 0 : ritmo === 'mese' ? Number(giornoMese) >= 1 && Number(giornoMese) <= 31 : Number(intervallo) >= 1;
  const proposta = valida ? primaOccorrenza(regola, oggi) : '';

  async function salva() {
    if (!titolo.trim()) return setErrore({ campo: 'titolo', testo: 'Scrivi che cosa si ripete.' });
    if (!valida) return setErrore({ campo: 'regola', testo: ritmo === 'settimana' ? 'Scegli almeno un giorno.' : 'Scrivi un numero valido.' });
    const dati = { contesto, titolo: titolo.trim(), areaId: areaId || null, progettoId: progetto || null, ...regola, prossimaIl: prossima || undefined };
    const esito = await modifica<unknown>(() => (r ? scrivi.modificaRicorrenza(r.id, dati) : scrivi.nuovaRicorrenza(dati)));
    if (esito) onChiudi();
  }
  async function elimina() {
    if (!r) return;
    const esito = await modifica(() => scrivi.modificaRicorrenza(r.id, { attiva: false }));
    if (esito) onChiudi();
  }
  const cambiaGiorno = (n: number) => setGiorni((g) => (g.includes(n) ? g.filter((x) => x !== n) : [...g, n]));

  return (
    <Finestra titolo={r ? 'Ricorrente' : 'Nuova ricorrente'} sotto={r?.titolo} formato="S" onChiudi={onChiudi}
      modificato={titolo !== (r?.titolo ?? '')}
      distruttiva={r ? <button type="button" className="pericolo" onClick={elimina}>Elimina</button> : undefined}
      azioni={<><button type="button" onClick={onChiudi}>Annulla</button><button type="button" className="primario" onClick={salva}>{r ? 'Salva' : 'Crea'}</button></>}>
      <form className="campi-attivita" onSubmit={(e) => { e.preventDefault(); void salva(); }}>
        <Campo id="ricorrenza-titolo" etichetta="Che cosa" errore={errore?.campo === 'titolo' ? errore.testo : null}>
          {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
          <input id="ricorrenza-titolo" autoFocus value={titolo} onChange={(e) => { setTitolo(e.target.value); setErrore(null); }} />
        </Campo>
        <Campo id="ricorrenza-area" etichetta="Area">
          <select id="ricorrenza-area" value={areaId} onChange={(e) => setAreaId(e.target.value)}>
            <option value="">Nessuna</option>
            {barra?.aree.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
          </select>
        </Campo>
        {progetti.length > 0 && (
          <Campo id="ricorrenza-progetto" etichetta="Progetto">
            <select id="ricorrenza-progetto" value={progetto} onChange={(e) => setProgettoId(e.target.value)}>
              <option value="">Nessuno</option>
              {progetti.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </select>
          </Campo>
        )}
        <Campo id="ricorrenza-ritmo" etichetta="Quando" errore={errore?.campo === 'regola' ? errore.testo : null}>
          <select id="ricorrenza-ritmo" value={ritmo} onChange={(e) => { setRitmo(e.target.value as Ritmo); setErrore(null); }}>
            <option value="settimana">Ogni settimana, in giorni fissi</option>
            <option value="mese">Ogni mese, in un giorno fisso</option>
            <option value="completamento">Qualche giorno dopo l'ultima fatta</option>
          </select>
        </Campo>
        {ritmo === 'settimana' && (
          <div className="giorni-settimana" role="group" aria-label="Giorni della settimana">
            {GIORNI.map((g) => (
              <button key={g.n} type="button" aria-pressed={giorni.includes(g.n)} aria-label={g.nome} onClick={() => cambiaGiorno(g.n)}>{g.breve}</button>
            ))}
          </div>
        )}
        {ritmo === 'mese' && (
          <Campo id="ricorrenza-giorno-mese" etichetta="Giorno del mese">
            <input id="ricorrenza-giorno-mese" type="number" min={1} max={31} value={giornoMese} onChange={(e) => setGiornoMese(e.target.value)} />
          </Campo>
        )}
        {ritmo === 'completamento' && (
          <Campo id="ricorrenza-intervallo" etichetta="Giorni dopo l'ultima fatta">
            <input id="ricorrenza-intervallo" type="number" min={1} max={365} value={intervallo} onChange={(e) => setIntervallo(e.target.value)} />
          </Campo>
        )}
        <Campo id="ricorrenza-prossima" etichetta={r ? 'Prossima volta' : 'Prima volta'}>
          <input id="ricorrenza-prossima" type="date" value={prossima || (r ? r.prossimaIl : proposta)} onChange={(e) => setProssima(e.target.value)} />
        </Campo>
        {valida && <p className="nota">Si ripete {testoRegola(regola)}. Se l'ultima è ancora aperta, non se ne crea un'altra.</p>}
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Finestra>
  );
}

/** La finestra di una ricorrente partendo dal suo id: si carica la ricorrenza completa, poi si apre. */
export function FinestraRicorrenzaDaId({ id, onChiudi }: { id: string; onChiudi: () => void }) {
  const { contesto } = useContesto();
  const elenco = useDati<ElencoRicorrenze>(percorsoRicorrenze(contesto)).dati;
  const r = elenco?.find((x) => x.id === id);
  if (!elenco) return null;
  return <FinestraRicorrenza contesto={contesto} ricorrenza={r} onChiudi={onChiudi} />;
}

/** Apre la finestra di una ricorrente: dalla barra, e dal titolo di un'occorrenza prevista. */
export function useApriRicorrenza() {
  const { apri, chiudi } = useFinestre();
  return (id: string) => apri(<FinestraRicorrenzaDaId id={id} onChiudi={chiudi} />);
}
