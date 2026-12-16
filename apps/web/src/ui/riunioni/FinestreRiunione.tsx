// Le finestre della pagina di una riunione: «Modifica…» (titolo, data, ora, durata, dove sta, serie,
// partecipanti in ordine, dal 1° dicembre 2026 con l'elenco delle persone), «Elimina…» (che dice cosa
// si perde) e «Segna come inviata» (il giorno in cui la minuta è partita, oggi proposto).
//
// Dal 1° dicembre 2026 (docs/modifica-riunioni-cartella.md) il posto si sceglie in un solo menu ad
// albero, «Dove»: per ogni Area «Direttamente in …», le cartelle con i loro progetti, i progetti fuori
// dalle cartelle; in fondo «Senza area». Prima c'erano due menu, Area e Progetto.

import { useState } from 'react';
import type { Data } from '@todo/dominio';
import { scrivi, type VistaRiunione } from '../../api';
import { comeErroreApi, useAggiorna, useModifica } from '../../dati';
import { naviga } from '../../navigazione';
import { Campo } from '../comuni/Campo';
import { Finestra } from '../comuni/Finestra';
import { SceltaDove } from '../comuni/Percorso';
import { giornoLungoAnno } from '../formatoData';

/** Sposta l'elemento `da` alla posizione `a`. */
function sposta<T>(elenco: readonly T[], da: number, a: number): T[] {
  const copia = [...elenco];
  const [x] = copia.splice(da, 1);
  copia.splice(a, 0, x);
  return copia;
}

/**
 * I partecipanti nella finestra «Modifica…» (1° dicembre 2026): una riga per persona, nell'ordine della
 * riunione. Si aggiunge scegliendo dall'elenco delle persone, con il completamento, o scrivendo un nome
 * nuovo; si riordina trascinando (sull'iPhone con le frecce); si toglie con la ✕. L'ordine decide i
 * principali: chi sta in cima compare per primo negli elenchi.
 */
export function EditorPartecipanti({ nomi, persone, tu = [], onCambia }: {
  nomi: string[];
  persone: Array<{ id: string; nome: string }>;
  /** I nomi che sono Fabrizio: negli elenchi non compaiono, quindi non sono il principale. */
  tu?: readonly string[];
  onCambia: (nomi: string[]) => void;
}) {
  const [nuovo, setNuovo] = useState('');
  const [trascinato, setTrascinato] = useState<number | null>(null);
  const aggiungi = () => {
    const nome = nuovo.trim().replace(/\s+/g, ' ');
    if (!nome) return;
    // Un nome scritto con maiuscole diverse è la persona che c'è già.
    const nota = persone.find((p) => p.nome.toLowerCase() === nome.toLowerCase())?.nome ?? nome;
    if (!nomi.some((n) => n.toLowerCase() === nota.toLowerCase())) onCambia([...nomi, nota]);
    setNuovo('');
  };
  const nuova = nuovo.trim() !== '' && !persone.some((p) => p.nome.toLowerCase() === nuovo.trim().toLowerCase());
  const principale = nomi.find((n) => !tu.includes(n));
  return (
    <div className="editor-partecipanti">
      {nomi.length === 0 ? <p className="nota">Nessun partecipante.</p> : (
        <ol aria-label="Partecipanti">
          {nomi.map((n, i) => (
            <li key={n} draggable className={trascinato === i ? 'trascinato' : undefined}
              onDragStart={(e) => { setTrascinato(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', n); }}
              onDragOver={(e) => { if (trascinato !== null) e.preventDefault(); }}
              onDrop={(e) => { e.preventDefault(); if (trascinato !== null && trascinato !== i) onCambia(sposta(nomi, trascinato, i)); setTrascinato(null); }}
              onDragEnd={() => setTrascinato(null)}>
              <span className="maniglia-testo" aria-hidden="true">⋮⋮</span>
              <span className="nome-partecipante">{n}</span>
              {tu.includes(n) ? <span className="b neutro">tu</span> : n === principale && <span className="b info">principale</span>}
              <button type="button" aria-label={`Su: ${n}`} disabled={i === 0} onClick={() => onCambia(sposta(nomi, i, i - 1))}>↑</button>
              <button type="button" aria-label={`Giù: ${n}`} disabled={i === nomi.length - 1} onClick={() => onCambia(sposta(nomi, i, i + 1))}>↓</button>
              <button type="button" aria-label={`Togli ${n}`} onClick={() => onCambia(nomi.filter((x) => x !== n))}>✕</button>
            </li>
          ))}
        </ol>
      )}
      <div className="aggiungi-partecipante">
        <input id="riunione-partecipanti" list="riunione-persone" placeholder="Aggiungi una persona" autoComplete="off" value={nuovo}
          onChange={(e) => setNuovo(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); aggiungi(); } }} />
        <button type="button" onClick={aggiungi} disabled={!nuovo.trim()}>Aggiungi</button>
        <datalist id="riunione-persone">{persone.filter((p) => !nomi.includes(p.nome)).map((p) => <option key={p.id} value={p.nome} />)}</datalist>
      </div>
      {nuova && <p className="nota">«{nuovo.trim()}» non c'è ancora: entra nell'elenco delle persone, lo stesso delle deleghe.</p>}
    </div>
  );
}

export function FinestraModificaRiunione({ v, onChiudi }: { v: VistaRiunione; onChiudi: () => void }) {
  const r = v.riunione;
  const { aggiorna, segnalaErrore } = useAggiorna();
  const [titolo, setTitolo] = useState(r.titolo);
  const [data, setData] = useState(r.data);
  const [ora, setOra] = useState(r.ora ?? '');
  const [durata, setDurata] = useState(r.durataMin ? String(r.durataMin) : '');
  const [dove, setDove] = useState(v.scelte.chiave);
  const [serie, setSerie] = useState(r.serie?.nome ?? '');
  const [partecipanti, setPartecipanti] = useState(r.partecipanti.map((p) => p.nome));
  const [errore, setErrore] = useState<{ campo: 'titolo' | 'data' | 'durata'; testo: string } | null>(null);
  const [erroreServer, setErroreServer] = useState<string | null>(null);
  const cambiato = titolo !== r.titolo || data !== r.data || ora !== (r.ora ?? '') || durata !== (r.durataMin ? String(r.durataMin) : '')
    || dove !== v.scelte.chiave || serie !== (r.serie?.nome ?? '')
    || partecipanti.join('\n') !== r.partecipanti.map((p) => p.nome).join('\n');

  // Una riunione si lega a un'Area, a una cartella o a un progetto, mai a un'attività. Se il posto di
  // adesso non sta nel menu (un'Area archiviata), la finestra non lo tocca.
  const posto = v.scelte.dove.find((x) => x.chiave === dove)?.posto;

  async function salva() {
    if (!titolo.trim()) return setErrore({ campo: 'titolo', testo: 'Il titolo è obbligatorio.' });
    if (!data) return setErrore({ campo: 'data', testo: 'La data è obbligatoria.' });
    const minuti = durata.trim() ? Number(durata) : null;
    if (minuti !== null && (!Number.isInteger(minuti) || minuti < 1 || minuti > 1440)) return setErrore({ campo: 'durata', testo: 'I minuti sono un numero intero da 1 a 1440.' });
    try {
      await scrivi.modificaRiunione(r.id, {
        titolo: titolo.trim(), data: data as Data, ora: ora || null, durataMin: minuti,
        ...(posto ? { areaId: posto.areaId, cartellaId: posto.cartellaId ?? null, progettoId: posto.progettoId } : {}),
        serie: serie.trim() || null, partecipanti,
      });
      aggiorna();
      onChiudi();
    } catch (e) {
      const err = comeErroreApi(e);
      if (err.tipo === 'rete' || err.tipo === 'sessione') {
        segnalaErrore(err);
        onChiudi();
      } else setErroreServer(err.message);
    }
  }

  return (
    <Finestra titolo="Modifica la riunione" sotto={r.titolo} onChiudi={onChiudi} errore={erroreServer} modificato={cambiato}
      perdita="Le modifiche fatte a questa riunione vanno perse."
      azioni={<><button type="button" onClick={onChiudi}>Annulla</button><button type="button" className="primario" onClick={salva}>Salva</button></>}>
      <form className="campi-attivita campi-riunione" onSubmit={(e) => { e.preventDefault(); void salva(); }}>
        <Campo id="riunione-titolo" etichetta="Titolo" errore={errore?.campo === 'titolo' ? errore.testo : null} largo>
          {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
          <input id="riunione-titolo" autoFocus value={titolo} onChange={(e) => { setTitolo(e.target.value); setErrore(null); }} />
        </Campo>
        <Campo id="riunione-data" etichetta="Data" errore={errore?.campo === 'data' ? errore.testo : null}>
          <input id="riunione-data" type="date" value={data} onChange={(e) => { setData(e.target.value); setErrore(null); }} />
        </Campo>
        <Campo id="riunione-ora" etichetta="Ora (facoltativa)">
          <input id="riunione-ora" type="time" value={ora} onChange={(e) => setOra(e.target.value)} />
        </Campo>
        <Campo id="riunione-durata" etichetta="Durata in minuti (facoltativa)" errore={errore?.campo === 'durata' ? errore.testo : null}>
          <input id="riunione-durata" inputMode="numeric" value={durata} onChange={(e) => { setDurata(e.target.value); setErrore(null); }} />
        </Campo>
        <Campo id="riunione-dove" etichetta="Dove" largo>
          <SceltaDove id="riunione-dove" voci={v.scelte.dove} valore={dove} onScegli={(x) => setDove(x.chiave)} />
        </Campo>
        <Campo id="riunione-serie" etichetta="Serie (facoltativa)">
          <input id="riunione-serie" list="riunione-serie-elenco" value={serie} placeholder="Nessuna, oppure scrivi un nome nuovo"
            onChange={(e) => setSerie(e.target.value)} />
          <datalist id="riunione-serie-elenco">{v.scelte.serie.map((s) => <option key={s.id} value={s.nome} />)}</datalist>
        </Campo>
        <Campo id="riunione-partecipanti" etichetta="Partecipanti, in ordine di importanza" largo>
          <EditorPartecipanti nomi={partecipanti} persone={v.scelte.persone} tu={r.partecipanti.filter((p) => p.tu).map((p) => p.nome)} onCambia={setPartecipanti} />
        </Campo>
        <p className="nota largo">Chi sta in cima compare per primo negli elenchi: trascina le persone, o usa le frecce, per riordinarle. Una serie nuova si crea scrivendone il nome.</p>
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Finestra>
  );
}

/** Cosa si perde eliminando una riunione, con i numeri. */
function testoElimina(v: VistaRiunione): string {
  const r = v.riunione;
  const frasi = [`Si cancella la riunione «${r.titolo}» di ${giornoLungoAnno(r.data).toLowerCase()}, con il resoconto${r.minuta ? ' e la minuta' : ''}.`];
  const nate = v.nate.length;
  if (nate === 1) frasi.push('Il task nato dalla riunione resta, senza il collegamento alla riunione.');
  else if (nate > 1) frasi.push(`I ${nate} task nati dalla riunione restano, senza il collegamento alla riunione.`);
  const voci = v.daSmistare.length;
  if (voci === 1) frasi.push('La voce di Inbox ancora da smistare resta anche lei.');
  else if (voci > 1) frasi.push(`Le ${voci} voci di Inbox ancora da smistare restano anche loro.`);
  frasi.push('Non si può annullare.');
  return frasi.join(' ');
}

/** «Elimina…»: dopo, Varde apre la vista Riunioni al posto della pagina che non esiste più. */
export function FinestraEliminaRiunione({ v, onChiudi }: { v: VistaRiunione; onChiudi: () => void }) {
  const modifica = useModifica();
  async function elimina() {
    onChiudi();
    await modifica(async () => {
      const esito = await scrivi.eliminaRiunione(v.riunione.id);
      naviga('riunioni', true);
      return esito;
    });
  }
  return (
    <Finestra titolo="Elimina la riunione" sotto={v.riunione.titolo} formato="S" onChiudi={onChiudi}
      azioni={<><button type="button" onClick={onChiudi}>Annulla</button><button type="button" className="distruttivo" onClick={elimina}>Elimina la riunione</button></>}>
      <p>{testoElimina(v)}</p>
    </Finestra>
  );
}

/** «Segna come inviata»: il giorno in cui la minuta è partita, oggi proposto. */
export function FinestraMinutaInviata({ v, onChiudi }: { v: VistaRiunione; onChiudi: () => void }) {
  const modifica = useModifica();
  const [il, setIl] = useState<string>(v.oggi);
  const [errore, setErrore] = useState<string | null>(null);
  async function segna() {
    if (!il) return setErrore('Scegli il giorno.');
    onChiudi();
    await modifica(() => scrivi.minutaInviata(v.riunione.id, il as Data));
  }
  return (
    <Finestra titolo="Minuta inviata" sotto={v.riunione.titolo} formato="S" onChiudi={onChiudi}
      azioni={<><button type="button" onClick={onChiudi}>Annulla</button><button type="button" className="primario" onClick={segna}>Segna come inviata</button></>}>
      <form className="campi-attivita" onSubmit={(e) => { e.preventDefault(); void segna(); }}>
        <Campo id="minuta-inviata-il" etichetta="Inviata il" errore={errore}>
          <input id="minuta-inviata-il" type="date" value={il} onChange={(e) => { setIl(e.target.value); setErrore(null); }} />
        </Campo>
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Finestra>
  );
}
