// Le persone nelle riunioni (docs/modifiche-riunioni.md, 1° dicembre 2026): il nome breve, chi è
// esterno, Fabrizio, i parlanti che Dixit non ha riconosciuto e la riga dei partecipanti degli elenchi.
//
// Nome breve ed esterno si correggono a mano dalle Impostazioni. Finché non li si corregge valgono
// quelli proposti qui: il nome di battesimo per le persone interne, il cognome per gli esterni.

import type { Persona } from './deleghe';

const parole = (t: string) => t.trim().split(/\s+/).filter(Boolean);
const normale = (t: string) => t.trim().toLowerCase();

/** Il dominio di un indirizzo: «nord.example». */
export function dominioDi(email: string): string {
  return normale(email.slice(email.lastIndexOf('@') + 1));
}

/** Le parole del nome di Fabrizio, dalla prima parte dei suoi indirizzi: «fabrizio.pasini@…» → fabrizio, pasini. */
function paroleMie(io: readonly string[]): Set<string> {
  return new Set(io.flatMap((e) => normale(e.split('@')[0]).split(/[._-]+/)).filter((p) => p.length > 1));
}

/**
 * Fabrizio fra le persone: ha uno dei suoi indirizzi, o un nome fatto solo di parole del suo nome. Così
 * si riconoscono «Pasini Fabrizio» (come lo scrive Dixit), «Fabrizio Pasini» e «Fabrizio». Un
 * collega che si chiama Fabrizio Rossi no.
 */
export function eFabrizio(p: Pick<Persona, 'nome' | 'email'>, io: readonly string[]): boolean {
  const miei = new Set(io.map(normale));
  if (p.email.some((e) => miei.has(normale(e)))) return true;
  const mie = paroleMie(io);
  const sue = parole(normale(p.nome));
  return sue.length > 0 && mie.size > 0 && sue.every((x) => mie.has(x));
}

/** Un parlante che Dixit non ha riconosciuto: «Parlante A», «Speaker 2». */
export function parlanteDaRiconoscere(nome: string): boolean {
  return /^(parlante|speaker)\s+[a-z0-9]{1,3}$/i.test(nome.trim());
}

/**
 * Se una persona è esterna: come è stata segnata a mano, oppure, finché non lo è, se ha indirizzi e
 * nessuno è di un dominio di Fabrizio (quelli delle sue caselle). Senza indirizzi è interna.
 */
export function eEsterna(p: Pick<Persona, 'email' | 'esterno'>, io: readonly string[]): boolean {
  if (p.esterno !== undefined && p.esterno !== null) return p.esterno;
  const domini = new Set(io.map(dominioDi));
  return p.email.length > 0 && p.email.every((e) => !domini.has(dominioDi(e)));
}

/** Il nome breve proposto: il nome di battesimo (tutto tranne l'ultima parola), o il cognome per un esterno. */
export function nomeBreveProposto(nome: string, esterna: boolean): string {
  const p = parole(nome);
  if (p.length <= 1) return nome.trim();
  return esterna ? p[p.length - 1] : p.slice(0, -1).join(' ');
}

/**
 * Il nome breve di ogni persona. Quello scritto a mano vale com'è. Fra quelli proposti, due persone con
 * lo stesso nome breve prendono anche l'iniziale del cognome: «Gianni F.».
 */
export function nomiBrevi(persone: readonly Persona[], io: readonly string[]): Map<string, string> {
  const proposti = new Map(persone.map((p) => [p.id, p.nomeBreve?.trim() || nomeBreveProposto(p.nome, eEsterna(p, io))]));
  const quanti = new Map<string, number>();
  for (const n of proposti.values()) quanti.set(normale(n), (quanti.get(normale(n)) ?? 0) + 1);
  return new Map(persone.map((p) => {
    const breve = proposti.get(p.id)!;
    const scritto = Boolean(p.nomeBreve?.trim());
    const cognome = parole(p.nome).at(-1) ?? '';
    const doppio = !scritto && (quanti.get(normale(breve)) ?? 0) > 1 && parole(p.nome).length > 1 && normale(cognome) !== normale(breve);
    return [p.id, doppio ? `${breve} ${cognome.charAt(0).toUpperCase()}.` : breve];
  }));
}

const DA_RICONOSCERE = 'partecipanti da riconoscere';

/**
 * La riga dei partecipanti degli elenchi: «con Lorenzo», «con Lorenzo e Gianni», «con Lorenzo, Gianni e
 * Luigi», «con Lorenzo, Bisi e altri 4». L'ordine è quello della riunione: chi sta in cima è un
 * principale. Fabrizio non c'è mai. I parlanti non riconosciuti si dicono «partecipanti da
 * riconoscere». Senza nessuno oltre a Fabrizio la riga non c'è (`null`).
 */
export function rigaPartecipanti(
  ids: readonly string[],
  persone: ReadonlyMap<string, Pick<Persona, 'id' | 'nome' | 'email'>>,
  brevi: ReadonlyMap<string, string>,
  io: readonly string[],
): string | null {
  const nomi: string[] = [];
  let daRiconoscere = 0;
  for (const id of ids) {
    const p = persone.get(id);
    if (!p || eFabrizio(p, io)) continue;
    if (parlanteDaRiconoscere(p.nome)) daRiconoscere++;
    else nomi.push(brevi.get(id) ?? p.nome);
  }
  if (nomi.length === 0) return daRiconoscere ? DA_RICONOSCERE : null;
  if (nomi.length > 3 || (nomi.length === 3 && daRiconoscere)) return `con ${nomi[0]}, ${nomi[1]} e altri ${nomi.length - 2 + daRiconoscere}`;
  const voci = daRiconoscere ? [...nomi, DA_RICONOSCERE] : nomi;
  if (voci.length === 1) return `con ${voci[0]}`;
  return `con ${voci.slice(0, -1).join(', ')} e ${voci[voci.length - 1]}`;
}

/** Se fra i partecipanti c'è almeno una persona esterna: solo allora la minuta è «da inviare». */
export function conEsterni(
  ids: readonly string[],
  persone: ReadonlyMap<string, Pick<Persona, 'nome' | 'email' | 'esterno'>>,
  io: readonly string[],
): boolean {
  return ids.some((id) => {
    const p = persone.get(id);
    return p !== undefined && !eFabrizio(p, io) && !parlanteDaRiconoscere(p.nome) && eEsterna(p, io);
  });
}

/** Una persona come la mostrano le Impostazioni: con il nome breve che si usa e se gli indirizzi la dicono esterna. */
export interface PersonaConNomeBreve extends Persona {
  breve: string;
  esternaDagliIndirizzi: boolean;
}

export function conNomeBreve(persone: readonly Persona[], io: readonly string[]): PersonaConNomeBreve[] {
  const brevi = nomiBrevi(persone, io);
  return persone.map((p) => ({ ...p, breve: brevi.get(p.id) ?? p.nome, esternaDagliIndirizzi: eEsterna({ ...p, esterno: null }, io) }));
}

