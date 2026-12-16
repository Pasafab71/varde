// L'elenco delle Aree: nella barra laterale del Mac (scuro) e in Altro sull'iPhone (chiaro). Dal 1°
// dicembre 2026 (gerarchia) è un albero Area › Cartella › Progetto › Attività, con un segno diverso
// per livello: il quadratino del colore dell'Area, la cartella, il quadrato vuoto del progetto, il
// pallino del colore dell'attività (la vecchia scheda). Il numero accanto all'Area e al progetto conta
// attività e task aperti.
//
// In cima le Aree, nel loro ordine, anche quelle senza schede. Il titolo «Aree» apre la vista Aree,
// la freccia accanto apre e chiude l'elenco. Il nome di un'Area apre la sua pagina, la freccia
// accanto apre e chiude il gruppo. Dal 27 novembre 2026 l'elenco è un albero Area › Progetto ›
// schede: in ogni Area prima i progetti attivi (il nome apre la pagina del progetto, la freccia le
// sue schede, rientrate di un gradino), poi le schede fuori dai progetti. Le schede in corso stanno
// in cima, in evidenza, poi le attive. Dopo le Aree vengono «Senza area», le ricorrenti e le chiuse.
//
// Dal 1° dicembre 2026 (docs/modifica-riunioni-cartella.md) anche la cartella ha la sua pagina: come
// per il progetto, la freccia apre e chiude i suoi progetti e il nome apre la pagina.
//
// Ogni gruppo si ricorda se è aperto, su questo dispositivo. Un'Area o un progetto partono aperti se
// hanno una scheda in corso: così le schede in corso si vedono subito. Gli altri partono chiusi.
//
// Ogni riga ha il suo livello (classe `liv-N`): Area 0, cartella e quello che sta direttamente
// nell'Area 1, e così via. Ogni livello rientra di un passo, e ogni riga tiene il posto della freccia
// anche quando non ce l'ha: così il segno di un figlio sta sempre un passo più a destra di quello del
// genitore (richiesta di Fabrizio del 1° dicembre 2026).

import { useState, type MouseEvent, type ReactNode } from 'react';
import { type CartellaNellaBarra, type GruppoBarra, type ProgettoNellaBarra, type SchedaInBarra, type SchedaNellaBarra, type VistaBarra } from '../../api';
import { useContesto } from '../contesto';
import { FinestraRicorrenza, FinestraRicorrenzaDaId } from '../ricorrenze/FinestraRicorrenza';
import {
  apriArea, apriCartella, apriProgetto, apriScheda, naviga, percorsoArea, percorsoCartella, percorsoProgetto, percorsoScheda, VISTE, type Rotta,
} from '../../navigazione';
import { useFinestre } from '../finestre';

const CHIAVE = 'varde-gruppi';

function leggi(): Record<string, boolean> {
  try {
    return JSON.parse(window.localStorage.getItem(CHIAVE) ?? '{}') as Record<string, boolean>;
  } catch {
    return {};
  }
}

/** Se un gruppo è aperto, e il comando che lo apre e lo chiude. La scelta resta sul dispositivo. */
function useAperto(chiave: string, apertoPerDefault: boolean): [boolean, () => void] {
  const [aperto, setAperto] = useState(() => leggi()[chiave] ?? apertoPerDefault);
  const cambia = () => {
    setAperto(!aperto);
    try {
      window.localStorage.setItem(CHIAVE, JSON.stringify({ ...leggi(), [chiave]: !aperto }));
    } catch {
      // Memoria non disponibile: il gruppo resta com'è finché la pagina è aperta.
    }
  };
  return [aperto, cambia];
}

/** Il clic normale cambia pagina senza ricaricare. Cmd+clic apre una scheda nuova del browser. */
function senzaRicaricare(vai: () => void) {
  return (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    vai();
  };
}

/** La freccia: punta a destra se il gruppo è chiuso, in basso se è aperto. */
function Triangolo({ aperto }: { aperto: boolean }) {
  return (
    <svg className={aperto ? 'triangolo aperto' : 'triangolo'} viewBox="0 0 12 12" aria-hidden="true">
      <path d="M4.5 2.5 8 6l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

type Livello = 0 | 1 | 2 | 3;

/** La freccia che apre e chiude un gruppo, accanto a un nome che porta a una pagina. */
function Freccia({ aperto, etichetta, onClick }: { aperto: boolean; etichetta: string; onClick: () => void }) {
  return (
    <button type="button" className="freccia" aria-expanded={aperto} aria-label={etichetta} onClick={onClick}>
      <Triangolo aperto={aperto} />
    </button>
  );
}

/** Un gruppo senza pagina (Senza area, Ricorrenti, Chiuse): tutta la riga apre e chiude. */
function Gruppo({ chiave, titolo, conteggio, apertoPerDefault, comeArea, children }: {
  chiave: string; titolo: string; conteggio: number; apertoPerDefault: boolean;
  /** «Senza area» sta fra le Aree e si scrive come loro. */
  comeArea?: boolean;
  children: ReactNode;
}) {
  const [aperto, cambia] = useAperto(chiave, apertoPerDefault);
  return (
    <div className="gruppo-schede">
      <button type="button" className={comeArea ? 'gruppo-titolo liv-0 riga-area' : 'gruppo-titolo liv-0'} aria-expanded={aperto} onClick={cambia}>
        <span className="posto-freccia" aria-hidden="true"><Triangolo aperto={aperto} /></span>
        <span className="t">{titolo}</span>
        <span className="p">{conteggio}</span>
      </button>
      {aperto && children}
    </div>
  );
}

function VoceScheda({ id, titolo, colore, destra, attuale, inCorso, livello }: {
  id: string; titolo: string; colore: string; destra: ReactNode; attuale: boolean; inCorso?: boolean;
  /** 1 direttamente nell'Area, 2 in un progetto, 3 in un progetto dentro una cartella. */
  livello: Livello;
}) {
  return (
    <a className={['voce-scheda', `liv-${livello}`, inCorso ? 'in-corso' : ''].filter(Boolean).join(' ')} href={percorsoScheda(id)} aria-current={attuale ? 'page' : undefined}
      onClick={senzaRicaricare(() => apriScheda(id))}>
      <span className="segno-albero" aria-hidden="true"><span className="pallino" style={{ background: colore }} /></span>
      <span className="t">{titolo}{inCorso && <span className="nascosto"> (in corso)</span>}</span>
      <span className="p">{destra}</span>
    </a>
  );
}

/** Accanto a una scheda: l'avanzamento. */
function destraDi(s: SchedaInBarra): string {
  return `${s.fatte}/${s.totale}`;
}

function VociSchede({ schede, schedaAttuale, livello }: { schede: SchedaNellaBarra[]; schedaAttuale: string | null; livello: Livello }) {
  return (
    <>
      {schede.map((s) => (
        <VoceScheda key={s.id} id={s.id} titolo={s.titolo} colore={s.colore} destra={destraDi(s)} attuale={s.id === schedaAttuale} inCorso={s.inCorso} livello={livello} />
      ))}
    </>
  );
}

/** Al posto della freccia, in un gruppo senza niente da aprire: uno spazio della stessa larghezza. */
function SenzaFreccia() {
  return <span className="posto-freccia" aria-hidden="true" />;
}

/** Un progetto: la freccia apre e chiude le sue attività (se ne ha), il nome apre la sua pagina. */
function GruppoProgetto({ p, attuale, schedaAttuale, inCartella }: { p: ProgettoNellaBarra; attuale: boolean; schedaAttuale: string | null; inCartella?: boolean }) {
  const [aperto, cambia] = useAperto(`progetto:${p.id}`, p.aperto);
  const livello = inCartella ? 2 : 1;
  const classi = ['gruppo-titolo', 'gruppo-area', 'gruppo-progetto', `liv-${livello}`, attuale ? 'attuale' : ''];
  return (
    <>
      <div className={classi.filter(Boolean).join(' ')}>
        {p.schede.length > 0 ? <Freccia aperto={aperto} etichetta={`Attività di ${p.nome}`} onClick={cambia} /> : <SenzaFreccia />}
        <a className="vai-area" href={percorsoProgetto(p.id)} aria-current={attuale ? 'page' : undefined} onClick={senzaRicaricare(() => apriProgetto(p.id))}>
          <span className="segno-albero" aria-hidden="true"><span className="icona-progetto" /></span>
          <span className="t">{p.nome}<span className="nascosto"> (progetto)</span></span>
          {p.conteggio > 0 && <span className="p">{p.conteggio}</span>}
        </a>
      </div>
      {aperto && <VociSchede schede={p.schede} schedaAttuale={schedaAttuale} livello={livello === 2 ? 3 : 2} />}
    </>
  );
}

/**
 * Una cartella: raggruppa progetti. Come il progetto, la freccia apre e chiude i suoi progetti (se ne
 * ha) e il nome apre la sua pagina (1° dicembre 2026).
 */
function GruppoCartella({ c, attuale, progettoAttuale, schedaAttuale }: {
  c: CartellaNellaBarra; attuale: boolean; progettoAttuale: string | null; schedaAttuale: string | null;
}) {
  const [aperto, cambia] = useAperto(`cartella:${c.id}`, c.aperto);
  const classi = ['gruppo-titolo', 'gruppo-area', 'gruppo-cartella', 'liv-1', attuale ? 'attuale' : ''];
  return (
    <>
      <div className={classi.filter(Boolean).join(' ')}>
        {c.progetti.length > 0 ? <Freccia aperto={aperto} etichetta={`Progetti di ${c.nome}`} onClick={cambia} /> : <SenzaFreccia />}
        <a className="vai-area" href={percorsoCartella(c.id)} aria-current={attuale ? 'page' : undefined} onClick={senzaRicaricare(() => apriCartella(c.id))}>
          <span className="segno-albero" aria-hidden="true"><span className="icona-cartella" /></span>
          <span className="t">{c.nome}<span className="nascosto"> (cartella)</span></span>
        </a>
      </div>
      {aperto && c.progetti.map((p) => <GruppoProgetto key={p.id} p={p} attuale={p.id === progettoAttuale} schedaAttuale={schedaAttuale} inCartella />)}
    </>
  );
}

/** Un'Area: la freccia apre e chiude i suoi progetti e le sue schede, il nome apre la sua pagina. */
function GruppoArea({ g, attuale, cartellaAttuale, progettoAttuale, schedaAttuale }: {
  g: GruppoBarra & { area: { id: string; nome: string; colore: string } }; attuale: boolean;
  cartellaAttuale: string | null; progettoAttuale: string | null; schedaAttuale: string | null;
}) {
  const { area } = g;
  const [aperto, cambia] = useAperto(area.id, g.aperto);
  const vuota = g.cartelle.length === 0 && g.progetti.length === 0 && g.schede.length === 0;
  return (
    <div className="gruppo-schede">
      <div className={attuale ? 'gruppo-titolo gruppo-area liv-0 riga-area attuale' : 'gruppo-titolo gruppo-area liv-0 riga-area'}>
        {/* Un'Area senza progetti né schede non ha niente da aprire: al posto della freccia uno spazio. */}
        {vuota ? <SenzaFreccia /> : <Freccia aperto={aperto} etichetta={`Contenuto di ${area.nome}`} onClick={cambia} />}
        <a className="vai-area" href={percorsoArea(area.id)} aria-current={attuale ? 'page' : undefined} onClick={senzaRicaricare(() => apriArea(area.id))}>
          <span className="segno-albero" aria-hidden="true"><span className="quadratino-area" style={{ background: area.colore }} /></span>
          <span className="t">{area.nome}</span>
          <span className="p">{g.totale}</span>
        </a>
      </div>
      {aperto && (
        <>
          {g.cartelle.map((c) => <GruppoCartella key={c.id} c={c} attuale={c.id === cartellaAttuale} progettoAttuale={progettoAttuale} schedaAttuale={schedaAttuale} />)}
          {g.progetti.map((p) => <GruppoProgetto key={p.id} p={p} attuale={p.id === progettoAttuale} schedaAttuale={schedaAttuale} />)}
          <VociSchede schede={g.schede} schedaAttuale={schedaAttuale} livello={1} />
        </>
      )}
    </div>
  );
}


export function ElencoSchede({ barra, rotta }: { barra: VistaBarra | null; rotta?: Rotta }) {
  const { apri, chiudi } = useFinestre();
  const { contesto } = useContesto();
  const [areeAperte, cambiaAree] = useAperto('aree', true);
  const schedaAttuale = rotta?.vista === 'scheda' ? rotta.schedaId : null;
  const areaAttuale = rotta?.vista === 'area' ? rotta.areaId : null;
  const cartellaAttuale = rotta?.vista === 'cartella' ? rotta.cartellaId : null;
  const progettoAttuale = rotta?.vista === 'progetto' ? rotta.progettoId : null;
  const quanteAree = barra?.aree.length ?? 0;
  return (
    <div className="elenco-schede">
      <div className="etichetta-gruppo testa-aree">
        <Freccia aperto={areeAperte} etichetta="Elenco delle Aree" onClick={cambiaAree} />
        <a href={VISTE.aree.percorso} aria-current={rotta?.vista === 'aree' ? 'page' : undefined} onClick={senzaRicaricare(() => naviga('aree'))}>
          Aree{barra && ` · ${quanteAree}`}
        </a>
      </div>
      {areeAperte && barra && (
        <>
          {barra.gruppi.length === 0 && <div className="vuoto-scuro">Nessuna attività.</div>}
          {barra.gruppi.map((g) => g.area ? (
            <GruppoArea key={g.area.id} g={{ ...g, area: g.area }} attuale={g.area.id === areaAttuale} cartellaAttuale={cartellaAttuale}
              progettoAttuale={progettoAttuale} schedaAttuale={schedaAttuale} />
          ) : (
            <Gruppo key="senza-area" chiave="senza-area" titolo="Senza area" conteggio={g.schede.length} apertoPerDefault={g.schede.some((s) => s.inCorso)} comeArea>
              <VociSchede schede={g.schede} schedaAttuale={schedaAttuale} livello={1} />
            </Gruppo>
          ))}
        </>
      )}
      {barra && (
        <div className="separata">
          <Gruppo chiave="ricorrenti" titolo="Ricorrenti" conteggio={barra.ricorrenti.length} apertoPerDefault={false}>
            {barra.ricorrenti.map((r) => (
              <button key={r.id} type="button" className="voce-scheda voce-ricorrente liv-1" title={r.regola}
                onClick={() => apri(<FinestraRicorrenzaDaId id={r.id} onChiudi={chiudi} />)}>
                <span className="t">{r.titolo}</span>
                <span className="p">{r.regola}</span>
              </button>
            ))}
            <button type="button" className="voce-scheda voce-ricorrente nuova-ricorrente liv-1" onClick={() => apri(<FinestraRicorrenza contesto={contesto} onChiudi={chiudi} />)}>
              + Nuova ricorrente
            </button>
          </Gruppo>
          {barra.chiuse.length > 0 && (
            <Gruppo chiave="chiuse" titolo="Chiuse" conteggio={barra.chiuse.length} apertoPerDefault={false}>
              {barra.chiuse.map((s) => (
                <VoceScheda key={s.id} id={s.id} titolo={s.titolo} colore={s.colore} destra="" attuale={s.id === schedaAttuale} livello={1} />
              ))}
            </Gruppo>
          )}
        </div>
      )}
    </div>
  );
}
