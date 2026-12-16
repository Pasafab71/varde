// La pagina Riunioni (specifica del 27 novembre 2026, docs/specifica-riunioni-viste.md, bozza
// riunioni-v2.html), con due viste scelte dal selettore Elenco | Per Area, che si ricorda per
// dispositivo. La ricerca sta in testa e vale per entrambe.
//
// - Elenco: a sinistra le riunioni raggruppate per giorno («Oggi», «Ieri», «Martedì 24»…), con la barra
//   del colore dell'Area, il titolo corto, i partecipanti e i segni che contano; a destra il dettaglio della
//   riunione scelta, come in un programma di posta. Sopra, un pulsante per ogni Area con il numero di
//   riunioni (un secondo clic sull'Area attiva sceglie un suo progetto), e i menu Serie e Persona. Il
//   filtro di una cartella (1° dicembre 2026) arriva da «Tutte (n)» della sua pagina: il pulsante
//   della sua Area lo dice («Alfa › Progetto Gaia»).
//   Con il fuoco nell'elenco, ↑ e ↓ cambiano riunione. Sotto i 1100 px il dettaglio si apre a tutto
//   schermo sopra l'elenco, con la freccia per tornare nella stessa posizione.
// - Per Area: un riquadro per ogni Area con riunioni nel periodo (30 o 90 giorni, o tutto), con le
//   ultime cinque e le serie raccolte in una riga.
//
// Vista, filtri e riunione aperta stanno nell'indirizzo: `/riunioni` (Elenco), `/riunioni?vista=area`
// (Per Area), `/riunioni/:id` (Elenco con quella riunione aperta). Così il tasto indietro e i
// collegamenti diretti funzionano.

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { etichettaContesto, PERIODI_RIUNIONI, type PeriodoRiunioni } from '@todo/dominio';
import type { RigaElencoRiunioni, VistaRiunioni, VistaRiunioniPerArea } from '../../api';
import { useAggiorna, useDati } from '../../dati';
import { useRotta, vaiAPercorso } from '../../navigazione';
import { useContesto } from '../contesto';
import { Vista } from '../viste/Vista';
import { DettaglioRiunione, type ApriRiunione } from './Riunione';

type VistaScelta = 'elenco' | 'area';

/** La vista scelta, per dispositivo (come il contesto). */
const CHIAVE_VISTA = 'varde-vista-riunioni';

function vistaPreferita(): VistaScelta {
  try {
    return window.localStorage.getItem(CHIAVE_VISTA) === 'area' ? 'area' : 'elenco';
  } catch {
    return 'elenco';
  }
}

function ricordaVista(v: VistaScelta): void {
  try {
    window.localStorage.setItem(CHIAVE_VISTA, v);
  } catch {
    // Memoria non disponibile: la vista vale finché la pagina è aperta.
  }
}

/** Tutto quello che la pagina tiene nell'indirizzo. */
interface Stato {
  vista: VistaScelta;
  aperta: string | null;
  /** L'id di un'Area, oppure `senza`. */
  area: string | null;
  cartella: string | null;
  progetto: string | null;
  scheda: string | null;
  serie: string | null;
  persona: string | null;
  q: string;
  periodo: PeriodoRiunioni;
}

const ID = /^[0-9a-f-]{36}$/i;

function statoDa(percorso: string, ricerca: string): Stato {
  const p = new URLSearchParams(ricerca);
  const id = (k: string) => {
    const v = p.get(k);
    return v && ID.test(v) ? v : null;
  };
  const aperta = /^\/riunioni\/([0-9a-f-]{36})\/?$/i.exec(percorso)?.[1] ?? null;
  const area = p.get('area') === 'senza' ? 'senza' : id('area');
  const filtri = { area, cartella: id('cartella'), progetto: id('progetto'), scheda: id('scheda'), serie: id('serie'), persona: id('persona') };
  const periodo = p.get('periodo');
  // Senza una vista scritta: l'Elenco se c'è una riunione aperta o un filtro, altrimenti quella ricordata.
  const scritta = p.get('vista');
  const vista: VistaScelta = scritta === 'area' || scritta === 'elenco'
    ? scritta
    : aperta || Object.values(filtri).some(Boolean) ? 'elenco' : vistaPreferita();
  return {
    vista, aperta, ...filtri, q: p.get('q') ?? '',
    periodo: (PERIODI_RIUNIONI as readonly string[]).includes(periodo ?? '') ? (periodo as PeriodoRiunioni) : '30',
  };
}

/** L'indirizzo di uno stato. */
function percorsoDa(s: Stato): string {
  const p = new URLSearchParams();
  if (s.vista === 'area') {
    p.set('vista', 'area');
    if (s.periodo !== '30') p.set('periodo', s.periodo);
  } else {
    for (const k of ['area', 'cartella', 'progetto', 'scheda', 'serie', 'persona'] as const) if (s[k]) p.set(k, s[k]!);
  }
  if (s.q) p.set('q', s.q);
  const q = p.toString();
  const base = s.vista === 'elenco' && s.aperta ? `/riunioni/${s.aperta}` : '/riunioni';
  return q ? `${base}?${q}` : base;
}

/** Il clic normale cambia pagina senza ricaricare; Cmd+clic apre una scheda nuova del browser. */
function senzaRicaricare(vai: () => void) {
  return (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    vai();
  };
}

/** Il selettore Elenco | Per Area, con l'aspetto del selettore Oggi | Domani | Settimana. */
function SelettoreVista({ stato, vai }: { stato: Stato; vai: (s: Stato, sostituisci?: boolean) => void }) {
  const scegli = (vista: VistaScelta) => {
    ricordaVista(vista);
    vai({ ...stato, vista, aperta: null });
  };
  const voce = (vista: VistaScelta, testo: string) => (
    <a href={percorsoDa({ ...stato, vista, aperta: null })} aria-current={stato.vista === vista ? 'page' : undefined}
      onClick={senzaRicaricare(() => scegli(vista))}>{testo}</a>
  );
  return (
    <nav className="selettore-giorni" aria-label="Vista delle riunioni">
      {voce('elenco', 'Elenco')}
      {voce('area', 'Per Area')}
    </nav>
  );
}

// ---------------------------------------------------------------------------------------------
// Elenco

/** Un pulsante d'Area, con il pallino del colore e il numero. Un secondo clic sull'Area attiva sceglie un suo progetto. */
function PulsantiAree({ v, stato, vai }: { v: VistaRiunioni; stato: Stato; vai: (s: Stato, sostituisci?: boolean) => void }) {
  const [menu, setMenu] = useState<string | null>(null);
  // Il menu sta sotto il pulsante, posizionato rispetto allo schermo: sull'iPhone la riga dei pulsanti
  // scorre di lato e lo taglierebbe.
  const [posizione, setPosizione] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const contenitore = useRef<HTMLDivElement>(null);
  // Il menu dei progetti si chiude cliccando altrove o con Esc.
  useEffect(() => {
    if (!menu) return;
    const fuori = (e: globalThis.MouseEvent) => { if (!contenitore.current?.contains(e.target as Node)) setMenu(null); };
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') setMenu(null); };
    document.addEventListener('mousedown', fuori);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', fuori);
      document.removeEventListener('keydown', esc);
    };
  }, [menu]);
  // L'Area attiva: quella scelta, o quella del progetto o della cartella del filtro.
  const attiva = stato.area ?? v.progetto?.areaId ?? v.cartella?.areaId ?? null;
  const filtra = (area: string | null, progetto: string | null = null) =>
    vai({ ...stato, area: progetto ? null : area, cartella: null, progetto, scheda: null }, true);
  return (
    <div className="pulsanti-aree" role="group" aria-label="Aree" ref={contenitore}>
      <button type="button" className="pillola-area" aria-pressed={!attiva && !stato.scheda} onClick={() => filtra(null)}>Tutte</button>
      {v.aree.map((a) => {
        const chiave = a.id ?? 'senza';
        const accesa = attiva === chiave;
        const progetto = accesa ? (v.progetto ?? v.cartella) : null;
        const conProgetti = a.progetti.length > 0;
        return (
          <span key={chiave} className="pillola-con-menu">
            <button type="button" className="pillola-area" aria-pressed={accesa} aria-haspopup={accesa && conProgetti ? 'menu' : undefined}
              aria-expanded={accesa && conProgetti ? menu === chiave : undefined}
              onClick={(e) => {
                if (!(accesa && conProgetti)) return filtra(chiave);
                const r = e.currentTarget.getBoundingClientRect();
                setPosizione({ top: r.bottom + 4, left: Math.max(8, Math.min(r.left, window.innerWidth - 248)) });
                setMenu(menu === chiave ? null : chiave);
              }}>
              <i className={a.colore ? 'pallino-area' : 'pallino-area senza'} style={a.colore ? { background: a.colore } : undefined} aria-hidden="true" />
              {a.nome}{progetto && ` › ${progetto.nome}`}
              <span className="n">{a.conteggio}</span>
              {accesa && conProgetti && <span className="freccina" aria-hidden="true">▾</span>}
            </button>
            {menu === chiave && (
              <div className="menu-progetti" role="menu" aria-label={`Progetti di ${a.nome}`} style={posizione}>
                <button type="button" role="menuitemradio" aria-checked={!stato.progetto && !stato.cartella} onClick={() => { setMenu(null); filtra(chiave); }}>Tutta l'Area</button>
                {a.progetti.map((p) => (
                  <button key={p.id} type="button" role="menuitemradio" aria-checked={stato.progetto === p.id}
                    onClick={() => { setMenu(null); filtra(chiave, p.id); }}>
                    {p.nome}{p.chiuso ? ' (chiuso)' : ''}
                  </button>
                ))}
              </div>
            )}
          </span>
        );
      })}
    </div>
  );
}

/**
 * Una riga dell'elenco: barra dell'Area, titolo corto e ora; sotto, la riga dei partecipanti seguita
 * dagli stati che contano: «con Lorenzo e Gianni · nuova · minuta da inviare» (1° dicembre 2026, al
 * posto della riga dei temi).
 */
function RigaElenco({ r, aperta, percorso, onApri }: { r: RigaElencoRiunioni; aperta: boolean; percorso: string; onApri: () => void }) {
  const segni = [
    r.rigaPartecipanti && <span key="p">{r.rigaPartecipanti}</span>,
    r.nuova && <span key="n" className="segno-nuova"><i aria-hidden="true" />nuova</span>,
    r.statoMinuta === 'da_inviare' && <span key="m" className="segno-minuta">minuta da inviare</span>,
  ].filter(Boolean);
  return (
    <a id={`riunione-riga-${r.id}`} className="voce-elenco" href={percorso} aria-current={aperta ? 'true' : undefined} onClick={senzaRicaricare(onApri)}>
      <span className={r.colore ? 'barra-area' : 'barra-area senza'} style={r.colore ? { background: r.colore } : undefined} aria-hidden="true" />
      <span className="voce-elenco-corpo">
        <span className="voce-elenco-testa">
          <span className="voce-elenco-titolo">{r.titoloCorto}</span>
          {r.ora && <span className="voce-elenco-ora">{r.ora}</span>}
        </span>
        {segni.length > 0 && <span className="voce-elenco-segni">{segni.flatMap((x, i) => (i ? [<span key={`p${i}`} className="separa" aria-hidden="true">·</span>, x] : [x]))}</span>}
      </span>
    </a>
  );
}

/** Lo schermo è largo abbastanza per elenco e dettaglio affiancati? Lo stesso limite del CSS (1100 px). */
function largo(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(min-width: 1101px)').matches;
}

function Elenco({ stato, vai, cerca }: { stato: Stato; vai: (s: Stato, sostituisci?: boolean) => void; cerca: ReactNode }) {
  const { contesto } = useContesto();
  const { aggiorna } = useAggiorna();
  const parametri = new URLSearchParams({ contesto });
  for (const k of ['area', 'cartella', 'progetto', 'scheda', 'serie', 'persona'] as const) if (stato[k]) parametri.set(k, stato[k]!);
  if (stato.q) parametri.set('q', stato.q);
  const v = useDati<VistaRiunioni>(`/viste/riunioni?${parametri.toString()}`, true).dati;
  const righe = v?.giorni.flatMap((g) => g.riunioni) ?? [];

  // All'apertura senza riunione scelta, a schermo largo si apre la prima dell'elenco filtrato.
  const prima = righe[0]?.id;
  useEffect(() => {
    if (!stato.aperta && prima && largo()) vai({ ...stato, aperta: prima }, true);
  }, [stato, prima, vai]);

  const apri = (id: string, sostituisci = false) => vai({ ...stato, aperta: id }, sostituisci);
  // Con il fuoco nell'elenco, ↑ e ↓ passano alla riunione precedente e successiva.
  const frecce = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    if (!righe.length) return;
    e.preventDefault();
    const i = righe.findIndex((r) => r.id === stato.aperta);
    const j = i < 0 ? 0 : Math.min(righe.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)));
    if (j === i) return;
    apri(righe[j].id, true);
    const riga = document.getElementById(`riunione-riga-${righe[j].id}`);
    riga?.focus();
    riga?.scrollIntoView?.({ block: 'nearest' });
  };
  // Aperta una riunione nuova, l'elenco e la barra si aggiornano: il segno «nuova» sparisce.
  const nuovaAperta = righe.find((r) => r.id === stato.aperta)?.nuova ?? false;
  const caricata = useCallback(() => { if (nuovaAperta) aggiorna(); }, [nuovaAperta, aggiorna]);
  const vaiDettaglio: ApriRiunione = { percorso: (id) => percorsoDa({ ...stato, aperta: id }), apri: (id) => apri(id) };
  const filtrata = Boolean(stato.area || stato.cartella || stato.progetto || stato.scheda || stato.serie || stato.persona || stato.q);

  return (
    <>
      <div className="filtri-elenco">
        {cerca}
        {v && (
          <>
          <PulsantiAree v={v} stato={stato} vai={vai} />
          <select className="menu-pillola" aria-label="Serie" value={stato.serie ?? ''} onChange={(e) => vai({ ...stato, serie: e.target.value || null }, true)}>
            <option value="">Tutte le serie</option>
            {v.serie.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
          </select>
          <select className="menu-pillola" aria-label="Persona" value={stato.persona ?? ''} onChange={(e) => vai({ ...stato, persona: e.target.value || null }, true)}>
            <option value="">Tutte le persone</option>
            {v.persone.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
          {stato.scheda && v.scheda && (
            <span className="chip chip-filtro">
              Attività: {v.scheda.titolo}
              <button type="button" className="togli" aria-label={`Togli il filtro dell'attività ${v.scheda.titolo}`} onClick={() => vai({ ...stato, scheda: null }, true)}>✕</button>
            </span>
          )}
          </>
        )}
      </div>
      <div className={stato.aperta ? 'riunioni-colonne con-dettaglio' : 'riunioni-colonne'}>
        {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions */}
        <div className="elenco-riunioni" onKeyDown={frecce}>
          {!v ? <p className="vuoto riga-vuota">Caricamento…</p> : v.totale === 0 ? (
            <p className="vuoto riga-vuota">
              {filtrata ? 'Nessuna riunione con questi filtri.' : 'Nessuna riunione. Arrivano da Claude, quando elabora una registrazione o una nota vocale.'}
            </p>
          ) : v.giorni.map((g) => (
            <section key={g.data} className="giorno-elenco" aria-label={g.titolo}>
              <h2 className="testa-giorno"><b>{g.titolo}</b>{g.sotto && ` ${g.sotto}`}</h2>
              {g.riunioni.map((r) => (
                <RigaElenco key={r.id} r={r} aperta={r.id === stato.aperta} percorso={percorsoDa({ ...stato, aperta: r.id })} onApri={() => apri(r.id)} />
              ))}
            </section>
          ))}
        </div>
        {stato.aperta && (
          <div className="dettaglio-riunione">
            <DettaglioRiunione key={stato.aperta} riunioneId={stato.aperta} vai={vaiDettaglio} onCaricata={caricata}
              onIndietro={() => vai({ ...stato, aperta: null })} />
          </div>
        )}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// Per Area

const PERIODI: Record<PeriodoRiunioni, string> = { 30: 'Ultimi 30 giorni', 90: 'Ultimi 90 giorni', tutto: 'Tutto' };

function PerArea({ stato, vai, cerca }: { stato: Stato; vai: (s: Stato, sostituisci?: boolean) => void; cerca: ReactNode }) {
  const { contesto } = useContesto();
  const parametri = new URLSearchParams({ contesto, periodo: stato.periodo });
  if (stato.q) parametri.set('q', stato.q);
  const v = useDati<VistaRiunioniPerArea>(`/viste/riunioni/per-area?${parametri.toString()}`, true).dati;
  // Un clic porta all'Elenco filtrato per quell'Area (con la riunione aperta, se è su una riunione).
  const elenco = (area: string, aperta: string | null = null): Stato => ({
    ...stato, vista: 'elenco', aperta, area, cartella: null, progetto: null, scheda: null, serie: null, persona: null,
  });
  if (!v) return <><div className="filtri-elenco">{cerca}</div><p className="vuoto">Caricamento…</p></>;
  if (v.riquadri.length === 0) {
    const piu: PeriodoRiunioni | null = stato.periodo === '30' ? '90' : stato.periodo === '90' ? 'tutto' : null;
    return (
      <>
      <div className="filtri-elenco">{cerca}</div>
      <div className="vuoto-per-area">
        <p className="vuoto">{stato.periodo === 'tutto' ? 'Nessuna riunione.' : `Nessuna riunione negli ${PERIODI[stato.periodo].toLowerCase()}.`}</p>
        {piu && <button type="button" onClick={() => vai({ ...stato, periodo: piu }, true)}>{PERIODI[piu]}</button>}
      </div>
      </>
    );
  }
  return (
    <>
    <div className="filtri-elenco">{cerca}</div>
    <div className="griglia-riquadri">
      {v.riquadri.map((q) => {
        const chiave = q.area?.id ?? 'senza';
        const nome = q.area?.nome ?? 'Senza area';
        return (
          <section key={chiave} className="riquadro-area" aria-label={nome}>
            <div className="riquadro-area-testa">
              <h2>
                <i className={q.area ? 'pallino-area' : 'pallino-area senza'} style={q.area ? { background: q.area.colore } : undefined} aria-hidden="true" />
                {nome}
              </h2>
              <span className="conteggio-sezione">ultima: {q.ultima}</span>
            </div>
            {q.voci.map((x) => {
              const meta = [
                x.giorno,
                x.posto,
                x.nuova ? 'nuova' : null,
                x.statoMinuta === 'da_inviare' ? 'minuta da inviare' : null,
                x.serie ? `↻ ${x.serie.nome}, ${x.serie.quante} nel periodo` : null,
              ].filter(Boolean).join(' · ');
              return (
                <a key={x.id} className="voce-riquadro" href={percorsoDa(elenco(chiave, x.id))} onClick={senzaRicaricare(() => vai(elenco(chiave, x.id)))}>
                  <span className="voce-riquadro-titolo">{x.titoloCorto}</span>
                  <span className="voce-riquadro-meta">{meta}</span>
                </a>
              );
            })}
            {q.totale > q.voci.length && (
              <a className="collegamento-testa tutte-riquadro" href={percorsoDa(elenco(chiave))} onClick={senzaRicaricare(() => vai(elenco(chiave)))}>
                Tutte le {q.totale} →
              </a>
            )}
          </section>
        );
      })}
    </div>
    </>
  );
}

// ---------------------------------------------------------------------------------------------

export function Riunioni() {
  const { contesto } = useContesto();
  // L'indirizzo è lo stato della pagina: useRotta fa ridisegnare la pagina quando cambia.
  useRotta();
  const stato = statoDa(window.location.pathname, window.location.search);
  const vai = useCallback((s: Stato, sostituisci = false) => vaiAPercorso(percorsoDa(s), sostituisci), []);

  // La ricerca parte quando si smette di scrivere, non a ogni tasto.
  const [testo, setTesto] = useState(stato.q);
  const ultimoQ = useRef(stato.q);
  useEffect(() => {
    if (stato.q !== ultimoQ.current) { ultimoQ.current = stato.q; setTesto(stato.q); }
  }, [stato.q]);
  useEffect(() => {
    const t = setTimeout(() => {
      const q = testo.trim();
      if (q === stato.q) return;
      ultimoQ.current = q;
      vai({ ...stato, q }, true);
    }, 250);
    return () => clearTimeout(t);
    // Solo il testo scritto fa partire la ricerca: lo stato cambia anche per altri motivi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [testo]);

  // La ricerca sta in testa ai filtri, in tutte e due le viste.
  const cerca = (
    <input type="search" className="cerca-riunioni" aria-label="Cerca nelle riunioni" placeholder="Cerca nei resoconti e nelle minute…"
      value={testo} onChange={(e) => setTesto(e.target.value)} />
  );
  const destra = (
    <div className="comandi-riunioni">
      <SelettoreVista stato={stato} vai={vai} />
      {stato.vista === 'area' && (
        <select className="menu-pillola" aria-label="Periodo" value={stato.periodo} onChange={(e) => vai({ ...stato, periodo: e.target.value as PeriodoRiunioni }, true)}>
          {PERIODI_RIUNIONI.map((p) => <option key={p} value={p}>{PERIODI[p]}</option>)}
        </select>
      )}
    </div>
  );

  return (
    <Vista titolo="Riunioni" sotto={etichettaContesto(contesto)} destra={destra} striscia={false}
      classe={stato.vista === 'elenco' ? 'vista-riunioni-elenco' : undefined}>
      {stato.vista === 'elenco' ? <Elenco stato={stato} vai={vai} cerca={cerca} /> : <PerArea stato={stato} vai={vai} cerca={cerca} />}
    </Vista>
  );
}
