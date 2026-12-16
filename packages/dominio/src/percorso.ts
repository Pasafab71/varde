// Il percorso di una cosa nella gerarchia Area › Cartella › Progetto › Attività › Task (specifica del
// 1° dicembre 2026, docs/specifica-gerarchia.md, «Visibilità del percorso»).
//
// Nei dati la vecchia «scheda» è l'attività, e la vecchia «attività» è il task: i nomi nel codice
// restano quelli di prima, cambiano le parole che si leggono.
//
// - Ogni pagina di dettaglio ha in alto il percorso completo, cartella compresa;
// - ogni riga di task o attività porta l'etichetta compatta Area › Progetto › Attività, senza la
//   cartella, con ciascun pezzo solo se c'è. Nella pagina di un contenitore si tolgono i pezzi già detti.
//   Dal 1° dicembre 2026 (docs/modifica-riunioni-cartella.md) la cartella si toglie solo se dopo c'è un
//   progetto: una riunione legata alla sola cartella si legge «Alfa › Progetto Gaia».

import type { Attivita } from './attivita';
import { cartellaDi, type Cartella, type Progetto } from './progetti';
import type { Area, Scheda } from './schede';

export const LIVELLI_PERCORSO = ['area', 'cartella', 'progetto', 'attivita'] as const;
export type LivelloPercorso = (typeof LIVELLI_PERCORSO)[number];

/** Un pezzo del percorso: dove porta, come si chiama, e il colore per l'Area e per l'attività. */
export interface PezzoPercorso {
  livello: LivelloPercorso;
  id: string;
  nome: string;
  colore: string | null;
}

/** Le mappe che servono a costruire i percorsi di un contesto. */
export interface Luoghi {
  aree: ReadonlyMap<string, Area>;
  cartelle: ReadonlyMap<string, Cartella>;
  progetti: ReadonlyMap<string, Progetto>;
  schede: ReadonlyMap<string, Scheda>;
}

export function luoghi(dati: { aree: readonly Area[]; cartelle?: readonly Cartella[]; progetti: readonly Progetto[]; schede: readonly Scheda[] }): Luoghi {
  return {
    aree: new Map(dati.aree.map((a) => [a.id, a])),
    cartelle: new Map((dati.cartelle ?? []).map((c) => [c.id, c])),
    progetti: new Map(dati.progetti.map((p) => [p.id, p])),
    schede: new Map(dati.schede.map((s) => [s.id, s])),
  };
}

const pezzoArea = (a: Area): PezzoPercorso => ({ livello: 'area', id: a.id, nome: a.nome, colore: a.colore });
const pezzoCartella = (c: Cartella): PezzoPercorso => ({ livello: 'cartella', id: c.id, nome: c.nome, colore: null });

/** Il percorso di una cartella: la sua Area. */
export function percorsoCartella(c: Pick<Cartella, 'areaId'>, l: Luoghi): PezzoPercorso[] {
  const area = l.aree.get(c.areaId);
  return area ? [pezzoArea(area)] : [];
}

/** Il percorso di un progetto: Area, e la cartella se c'è. */
export function percorsoProgetto(p: Progetto, l: Luoghi): PezzoPercorso[] {
  const area = l.aree.get(p.areaId);
  const cartella = cartellaDi(p, l.cartelle);
  return [
    ...(area ? [pezzoArea(area)] : []),
    ...(cartella ? [pezzoCartella(cartella)] : []),
  ];
}

/**
 * Il percorso di un posto dato da Area e progetto (una riunione, una ricorrente, un task fuori dalle
 * attività). Una riunione può stare anche in una cartella senza progetto (`cartellaId`): Area › cartella.
 */
export function percorsoDiPosto(areaId: string | null, progettoId: string | null, l: Luoghi, cartellaId: string | null = null): PezzoPercorso[] {
  const progetto = progettoId ? l.progetti.get(progettoId) : undefined;
  if (progetto) return [...percorsoProgetto(progetto, l), { livello: 'progetto', id: progetto.id, nome: progetto.nome, colore: null }];
  const area = areaId ? l.aree.get(areaId) : undefined;
  const cartella = cartellaDi({ areaId, cartellaId }, l.cartelle);
  return area ? [pezzoArea(area), ...(cartella ? [pezzoCartella(cartella)] : [])] : [];
}

/** Il percorso di un'attività (una scheda): Area, cartella, progetto. */
export function percorsoAttivita(s: Pick<Scheda, 'areaId' | 'progettoId'>, l: Luoghi): PezzoPercorso[] {
  return percorsoDiPosto(s.areaId, s.progettoId, l);
}

/** Il percorso di un task: quello della sua attività più l'attività, o quello del suo posto. */
export function percorsoTask(a: Pick<Attivita, 'schedaId' | 'areaId' | 'progettoId'>, l: Luoghi): PezzoPercorso[] {
  const s = a.schedaId ? l.schede.get(a.schedaId) : undefined;
  if (s) return [...percorsoAttivita(s, l), { livello: 'attivita', id: s.id, nome: s.titolo, colore: s.colore }];
  return percorsoDiPosto(a.areaId, a.progettoId, l);
}

/**
 * L'etichetta compatta delle righe: il percorso senza i pezzi già detti dalla pagina (nella pagina di
 * un progetto non si ripetono Area e progetto). La cartella si toglie quando dopo c'è un progetto, che
 * basta a dire dove si è: «Alfa › Dispatching automatico». Senza progetto resta: una riunione della
 * cartella si legge «Alfa › Progetto Gaia».
 */
export function etichettaCompatta(percorso: readonly PezzoPercorso[], giaDetti: readonly string[] = []): PezzoPercorso[] {
  const conProgetto = (i: number) => percorso.slice(i + 1).some((p) => p.livello === 'progetto');
  return percorso.filter((p, i) => !(p.livello === 'cartella' && conProgetto(i)) && !giaDetti.includes(p.id));
}
