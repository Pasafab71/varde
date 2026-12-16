// Le riunioni (specifica del 27 novembre 2026, docs/specifica-progetti-riunioni.md, «Riunioni»).
//
// Una riunione registrata da Dixit, o dettata come nota vocale, arriva da Claude con due testi: il
// resoconto (dettagliato, per Fabrizio) e la minuta (schematica, da mandare ai partecipanti). Le cose
// da fare nate dalla riunione entrano in Inbox, raggruppate sotto la riunione. Le riunioni ricorrenti
// formano una serie: la pagina di una riunione porta alla precedente e alla successiva, e mostra
// quello che la volta scorsa era stato deciso e non è ancora chiuso.

import type { Data } from './calendario';
import type { Contesto } from './contesto';
import type { Attivita } from './attivita';
import { cartellaDi, type Cartella, type Progetto } from './progetti';
import type { Scheda } from './schede';

/** Da dove arriva la riunione. `teams`: una trascrizione di Teams scaricata a mano (28 novembre 2026). */
export const FONTI_RIUNIONE = ['dixit', 'nota_vocale', 'importata', 'teams'] as const;
export type FonteRiunione = (typeof FONTI_RIUNIONE)[number];

/** Una riunione senza i suoi testi: quello che serve agli elenchi. */
export interface Riunione {
  id: string;
  contesto: Contesto;
  /** La chiave scelta da Claude: la stessa chiave rimandata aggiorna la riunione, non ne crea un'altra. */
  chiave: string;
  titolo: string;
  data: Data;
  /** «10:00», facoltativa. */
  ora: string | null;
  durataMin: number | null;
  /** L'Area: c'è sempre, anche per una riunione legata a una cartella o a un progetto. */
  areaId: string | null;
  /**
   * La cartella (1° dicembre 2026, docs/modifica-riunioni-cartella.md): piena solo per una riunione
   * legata alla cartella e non a un progetto. Con un progetto resta vuota e la cartella si ricava dal
   * progetto, così la riunione segue il progetto quando passa in un'altra cartella.
   */
  cartellaId: string | null;
  progettoId: string | null;
  schedaId: string | null;
  serieId: string | null;
  fonte: FonteRiunione;
  /** Vero se la riunione ha la minuta. */
  haMinuta: boolean;
  minutaInviataIl: Data | null;
  /** Il percorso del file della trascrizione sul Mac: si copia, non si apre. */
  riferimento: string | null;
  /** Istante ISO della prima apertura. Finché è vuoto la riunione è «nuova». */
  apertaAt: string | null;
  /** Gli id delle persone che hanno partecipato. */
  partecipanti: string[];
  /** Istante ISO. */
  creataAt: string;
}

/** Una riunione con i suoi testi, per la sua pagina. */
export interface RiunioneCompleta extends Riunione {
  /** HTML pulito dal server. */
  resoconto: string;
  /** HTML pulito dal server, o niente: una riunione può non avere la minuta. */
  minuta: string | null;
  /** Vero se Fabrizio ha modificato la minuta: l'ingresso non la riscrive più. */
  minutaModificata: boolean;
}

/** Una serie di riunioni ricorrenti (il SAL settimanale, la riunione di area). */
export interface SerieRiunioni {
  id: string;
  contesto: Contesto;
  nome: string;
  areaId: string | null;
  /** La cartella, con la stessa regola delle riunioni: piena solo senza progetto. */
  cartellaId: string | null;
  progettoId: string | null;
}

export type StatoMinuta = 'assente' | 'da_inviare' | 'inviata' | 'interna';

/**
 * «minuta da inviare», «minuta inviata il …», o niente se la riunione non ha la minuta. Dal 1° dicembre
 * 2026 la minuta è da inviare solo se fra i partecipanti c'è almeno un esterno (`conEsterni`): senza,
 * è `interna` e non si segnala.
 */
export function statoMinuta(r: Pick<Riunione, 'haMinuta' | 'minutaInviataIl'>, conEsterni = true): StatoMinuta {
  if (!r.haMinuta) return 'assente';
  if (r.minutaInviataIl) return 'inviata';
  return conEsterni ? 'da_inviare' : 'interna';
}

/** Il momento della riunione, per ordinarle: data e ora (senza ora vale l'inizio del giorno). */
function momento(r: Pick<Riunione, 'data' | 'ora'>): string {
  return `${r.data}T${r.ora ?? '00:00'}`;
}

/** Dalla più vecchia alla più recente; a parità di momento conta l'arrivo. */
export function perMomento(a: Pick<Riunione, 'data' | 'ora' | 'creataAt' | 'id'>, b: Pick<Riunione, 'data' | 'ora' | 'creataAt' | 'id'>): number {
  return momento(a).localeCompare(momento(b)) || a.creataAt.localeCompare(b.creataAt) || a.id.localeCompare(b.id);
}

/** Dalla più recente: l'ordine della vista Riunioni. */
export function piuRecentiPrima<T extends Pick<Riunione, 'data' | 'ora' | 'creataAt' | 'id'>>(riunioni: readonly T[]): T[] {
  return [...riunioni].sort((a, b) => perMomento(b, a));
}

/** Le riunioni non ancora aperte, dalla più recente: il riquadro «Riunioni nuove» di Oggi. */
export function riunioniNuove<T extends Pick<Riunione, 'apertaAt' | 'data' | 'ora' | 'creataAt' | 'id'>>(riunioni: readonly T[]): T[] {
  return piuRecentiPrima(riunioni.filter((r) => r.apertaAt === null));
}

/** La riunione precedente e la successiva della stessa serie, per data e ora. Senza serie, nessuna. */
export function vicineNellaSerie<T extends Pick<Riunione, 'id' | 'serieId' | 'data' | 'ora' | 'creataAt'>>(
  riunione: T, riunioni: readonly T[],
): { precedente: T | null; successiva: T | null } {
  if (!riunione.serieId) return { precedente: null, successiva: null };
  const serie = riunioni.filter((r) => r.serieId === riunione.serieId).sort(perMomento);
  const i = serie.findIndex((r) => r.id === riunione.id);
  if (i < 0) return { precedente: null, successiva: null };
  return { precedente: serie[i - 1] ?? null, successiva: serie[i + 1] ?? null };
}

/**
 * Le attività nate dalla riunione precedente della serie che sono ancora aperte: il controllo che si
 * fa a ogni SAL («cosa era stato deciso la volta scorsa e non è chiuso»). Una delega o un'attesa
 * sono aperte anche loro: non sono finite.
 */
export function ancoraAperteDallaPrecedente<R extends Pick<Riunione, 'id' | 'serieId' | 'data' | 'ora' | 'creataAt'>, A extends Pick<Attivita, 'riunioneId' | 'stato'>>(
  riunione: R, riunioni: readonly R[], attivita: readonly A[],
): { precedente: R | null; attivita: A[] } {
  const { precedente } = vicineNellaSerie(riunione, riunioni);
  if (!precedente) return { precedente: null, attivita: [] };
  return { precedente, attivita: attivita.filter((a) => a.riunioneId === precedente.id && a.stato === 'aperta') };
}

const MESI = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];

/** «Novembre 2026». */
export function titoloMese(mese: string): string {
  const [anno, m] = mese.split('-').map(Number);
  return `${MESI[m - 1]} ${anno}`;
}

/** Le riunioni divise per mese, nell'ordine in cui arrivano (la vista le passa dalla più recente). */
export function raggruppaPerMese<T extends Pick<Riunione, 'data'>>(riunioni: readonly T[]): Array<{ mese: string; titolo: string; riunioni: T[] }> {
  const gruppi: Array<{ mese: string; titolo: string; riunioni: T[] }> = [];
  for (const r of riunioni) {
    const mese = r.data.slice(0, 7);
    let g = gruppi.find((x) => x.mese === mese);
    if (!g) {
      g = { mese, titolo: titoloMese(mese), riunioni: [] };
      gruppi.push(g);
    }
    g.riunioni.push(r);
  }
  return gruppi;
}

/** Dove si cercano le riunioni: in un'Area, in una cartella, in un progetto o in una scheda. */
export interface PostoRiunioni {
  area?: string | null;
  cartella?: string | null;
  progetto?: string | null;
  scheda?: string | null;
}

/**
 * La cartella in cui sta davvero una riunione (o una serie): quella del suo progetto, se ce l'ha,
 * altrimenti la sua. Una cartella di un'altra Area non conta.
 */
export function cartellaDellaRiunione<C extends Pick<Cartella, 'areaId'>>(
  r: { areaId: string | null; cartellaId?: string | null; progettoId: string | null },
  progetti: ReadonlyMap<string, Pick<Progetto, 'areaId' | 'cartellaId'>>,
  cartelle: ReadonlyMap<string, C>,
): C | null {
  const p = r.progettoId ? progetti.get(r.progettoId) : undefined;
  if (p) return cartellaDi(p, cartelle);
  return cartellaDi(r, cartelle);
}

/**
 * La riunione sta in quel posto? Una riunione di una scheda sta anche nel progetto e nell'Area della
 * scheda, una riunione di un progetto anche nella sua cartella e nella sua Area, una riunione di una
 * cartella anche nella sua Area: la pagina dell'Area mostra anche le riunioni delle sue cartelle, dei
 * suoi progetti e delle sue schede, e la pagina della cartella quelle dei suoi progetti.
 */
export function riunioneIn(
  r: Pick<Riunione, 'areaId' | 'progettoId' | 'schedaId'> & { cartellaId?: string | null },
  posto: PostoRiunioni,
  schede: ReadonlyMap<string, Pick<Scheda, 'areaId' | 'progettoId'>>,
  progetti: ReadonlyMap<string, Pick<Progetto, 'areaId' | 'cartellaId'>>,
  cartelle: ReadonlyMap<string, Pick<Cartella, 'areaId'>> = new Map(),
): boolean {
  const scheda = r.schedaId ? schede.get(r.schedaId) : undefined;
  if (posto.scheda && r.schedaId !== posto.scheda) return false;
  if (posto.progetto && r.progettoId !== posto.progetto && scheda?.progettoId !== posto.progetto) return false;
  if (posto.cartella) {
    const progettoId = r.progettoId ?? scheda?.progettoId ?? null;
    const cartella = cartelle.get(posto.cartella);
    const sua = cartellaDellaRiunione({ areaId: r.areaId ?? scheda?.areaId ?? null, cartellaId: r.cartellaId, progettoId }, progetti, cartelle);
    if (!cartella || sua !== cartella) return false;
  }
  if (posto.area) {
    const progetto = r.progettoId ? progetti.get(r.progettoId) : undefined;
    if (r.areaId !== posto.area && progetto?.areaId !== posto.area && scheda?.areaId !== posto.area) return false;
  }
  return true;
}

/** I partecipanti in una riga: al massimo tre nomi, poi «+N». */
export function testoPartecipanti(nomi: readonly string[], massimo = 3): string {
  if (nomi.length <= massimo) return nomi.join(', ');
  return `${nomi.slice(0, massimo).join(', ')} +${nomi.length - massimo}`;
}

const ENTITA: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'', nbsp: ' ' };

/**
 * Il testo di un HTML, senza tag: per la ricerca e per la copia in testo semplice. I blocchi vanno a
 * capo, gli elementi degli elenchi cominciano con un trattino.
 */
export function testoSemplice(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|h[1-6]|blockquote|tr|ul|ol|table|div)>/gi, '\n')
    .replace(/<\/(td|th)>/gi, '\t')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (tutto, e: string) => {
      if (e[0] === '#') {
        const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(n) ? String.fromCodePoint(n) : tutto;
      }
      return ENTITA[e.toLowerCase()] ?? tutto;
    })
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Dove sta una riunione: Area, cartella, progetto e scheda, tutti facoltativi. `cartellaId` si legge
 * solo se manca il progetto (vedi `Riunione.cartellaId`).
 */
export interface Collocazione {
  areaId: string | null;
  cartellaId?: string | null;
  progettoId: string | null;
  schedaId: string | null;
}

/**
 * La collocazione di una riunione (o di una serie) resa coerente, con le regole dei progetti e delle
 * cartelle: cartella, progetto e scheda stanno nell'Area della riunione. Senza Area, la riunione prende
 * quella della cartella, del progetto o della scheda. Senza progetto, prende quello della scheda.
 *
 * Le cartelle (1° dicembre 2026, docs/modifica-riunioni-cartella.md):
 * - una cartella di un'altra Area si toglie;
 * - con cartella e progetto insieme vale il progetto, se sta nella cartella. Se non ci sta, vale la
 *   cartella e il progetto si toglie;
 * - con un progetto `cartellaId` torna vuota: la cartella si ricava sempre dal progetto.
 *
 * Quello che si toglie lo dice `problemi`: l'ingresso lo scrive negli avvisi, «Modifica…» lo mostra
 * come errore. `schedaId` resta: chi salva decide se tenerla (le riunioni non la tengono più).
 */
export function collocazioneCoerente(
  scelta: Collocazione,
  progetti: ReadonlyMap<string, Pick<Progetto, 'areaId' | 'nome'> & { cartellaId?: string | null }>,
  schede: ReadonlyMap<string, Pick<Scheda, 'areaId' | 'progettoId' | 'titolo'>>,
  cartelle: ReadonlyMap<string, Pick<Cartella, 'areaId' | 'nome'>> = new Map(),
): Required<Collocazione> & { problemi: string[] } {
  const problemi: string[] = [];
  let { areaId, progettoId, schedaId } = scelta;
  let cartellaId = scelta.cartellaId ?? null;
  const c = cartellaId ? cartelle.get(cartellaId) : undefined;
  if (cartellaId && !c) cartellaId = null;
  const p = progettoId ? progetti.get(progettoId) : undefined;
  if (progettoId && !p) progettoId = null;
  if (!areaId) areaId = c?.areaId ?? p?.areaId ?? null;
  if (c && c.areaId !== areaId) {
    problemi.push(`La cartella «${c.nome}» è di un'altra Area.`);
    cartellaId = null;
  }
  // La cartella in cui sta davvero un progetto: solo se è della sua Area.
  const cartellaDelProgetto = (x: { areaId: string; cartellaId?: string | null }) => cartellaDi(x, cartelle) === null ? null : x.cartellaId;
  if (p) {
    if (p.areaId !== areaId) {
      problemi.push(`Il progetto «${p.nome}» è di un'altra Area.`);
      progettoId = null;
    } else if (cartellaId && cartellaDelProgetto(p) !== cartellaId) {
      problemi.push(`Il progetto «${p.nome}» non sta nella cartella «${c!.nome}».`);
      progettoId = null;
    }
  }
  const s = schedaId ? schede.get(schedaId) : undefined;
  if (schedaId && !s) schedaId = null;
  if (s) {
    if (!areaId) areaId = s.areaId;
    if (s.areaId !== areaId) {
      problemi.push(`L'attività «${s.titolo}» è di un'altra Area.`);
      schedaId = null;
    } else if (!progettoId && s.progettoId) {
      const suo = progetti.get(s.progettoId);
      // Il progetto della scheda vale se è dell'Area e, con una cartella scelta, se sta nella cartella.
      if (suo && suo.areaId === areaId && (!cartellaId || cartellaDelProgetto(suo) === cartellaId)) progettoId = s.progettoId;
    }
  }
  if (progettoId) cartellaId = null;
  return { areaId, cartellaId, progettoId, schedaId, problemi };
}

// ---------------------------------------------------------------------------------------------
// La pagina Riunioni con le viste Elenco e Per Area (specifica del 27 novembre 2026,
// docs/specifica-riunioni-viste.md).

/**
 * Molti titoli sono scritti come «Titolo (tema, tema, tema)». Se il titolo finisce con una parentesi
 * chiusa, il titolo corto è il testo prima della parentesi che la apre, e i temi sono il testo fra le
 * due, diviso sulle virgole che non stanno dentro altre parentesi. Altrimenti il titolo resta intero,
 * senza temi. Il titolo nei dati non cambia: la divisione è solo di presentazione.
 */
export function dividiTitolo(titolo: string): { corto: string; temi: string[] } {
  const t = titolo.trim();
  const intero = { corto: t, temi: [] as string[] };
  if (!t.endsWith(')')) return intero;
  // La parentesi che apre quella finale: si risale contando quelle annidate.
  let profondita = 0;
  let apre = -1;
  for (let i = t.length - 1; i >= 0; i--) {
    if (t[i] === ')') profondita++;
    else if (t[i] === '(' && --profondita === 0) { apre = i; break; }
  }
  if (apre <= 0) return intero;
  const corto = t.slice(0, apre).trimEnd();
  if (!corto) return intero;
  const temi: string[] = [];
  let corrente = '';
  profondita = 0;
  for (const c of t.slice(apre + 1, -1)) {
    if (c === '(') profondita++;
    if (c === ')') profondita--;
    if (c === ',' && profondita === 0) {
      temi.push(corrente);
      corrente = '';
    } else corrente += c;
  }
  temi.push(corrente);
  return { corto, temi: temi.map((x) => x.trim()).filter(Boolean) };
}

const SETTIMANA_LUNGA = new Intl.DateTimeFormat('it-IT', { weekday: 'long', timeZone: 'UTC' });
const SETTIMANA_BREVE = new Intl.DateTimeFormat('it-IT', { weekday: 'short', timeZone: 'UTC' });
const MESE_LUNGO = new Intl.DateTimeFormat('it-IT', { month: 'long', timeZone: 'UTC' });
const MESE_BREVE = new Intl.DateTimeFormat('it-IT', { month: 'short', timeZone: 'UTC' });

function aMezzogiorno(data: Data): Date {
  const [a, m, g] = data.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, g, 12));
}
const maiuscola = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const senzaPunti = (t: string) => t.replace(/\./g, '');
const giornoDelMese = (data: Data) => Number(data.slice(8, 10));

/** Quanti giorni fra due date (positivo se `data` viene prima di `oggi`). */
function giorniPrima(data: Data, oggi: Data): number {
  return Math.round((aMezzogiorno(oggi).getTime() - aMezzogiorno(data).getTime()) / 86_400_000);
}

/**
 * L'intestazione di un giorno nella vista Elenco: «Oggi» e «Ieri» (con la data sotto), il giorno della
 * settimana per i sette giorni prima («Martedì 24»), poi la data («Lunedì 16 novembre»). Dall'anno
 * prima compare l'anno («12 dicembre 2025»).
 */
export function intestazioneGiorno(data: Data, oggi: Data): { titolo: string; sotto: string | null } {
  const d = aMezzogiorno(data);
  const esteso = `${SETTIMANA_LUNGA.format(d)} ${giornoDelMese(data)} ${MESE_LUNGO.format(d)}`;
  const prima = giorniPrima(data, oggi);
  if (prima === 0) return { titolo: 'Oggi', sotto: esteso };
  if (prima === 1) return { titolo: 'Ieri', sotto: esteso };
  if (prima > 1 && prima <= 7) return { titolo: `${maiuscola(SETTIMANA_LUNGA.format(d))} ${giornoDelMese(data)}`, sotto: null };
  if (data.slice(0, 4) < oggi.slice(0, 4)) return { titolo: `${giornoDelMese(data)} ${MESE_LUNGO.format(d)} ${data.slice(0, 4)}`, sotto: null };
  return { titolo: maiuscola(esteso), sotto: null };
}

/** Il giorno in breve, nei riquadri della vista Per Area: «oggi», «mar 24» nei sette giorni prima, poi «17 nov» («12 dic 2025» dall'anno prima). */
export function giornoBreve(data: Data, oggi: Data): string {
  const d = aMezzogiorno(data);
  const prima = giorniPrima(data, oggi);
  if (prima === 0) return 'oggi';
  if (prima > 0 && prima <= 7) return `${senzaPunti(SETTIMANA_BREVE.format(d))} ${giornoDelMese(data)}`;
  const giorno = `${giornoDelMese(data)} ${senzaPunti(MESE_BREVE.format(d))}`;
  return data.slice(0, 4) < oggi.slice(0, 4) ? `${giorno} ${data.slice(0, 4)}` : giorno;
}

/** Il periodo della vista Per Area: gli ultimi 30 giorni (predefinito), gli ultimi 90, tutto. */
export const PERIODI_RIUNIONI = ['30', '90', 'tutto'] as const;
export type PeriodoRiunioni = (typeof PERIODI_RIUNIONI)[number];

/** Il primo giorno del periodo (oggi compreso, «ultimi 30 giorni» sono 30 giorni), o `null` per tutto. */
export function inizioPeriodo(periodo: PeriodoRiunioni, oggi: Data): Data | null {
  if (periodo === 'tutto') return null;
  const d = aMezzogiorno(oggi);
  d.setUTCDate(d.getUTCDate() - (Number(periodo) - 1));
  return d.toISOString().slice(0, 10);
}

/** Una voce di un riquadro della vista Per Area: una riunione, o la più recente di una serie. */
export interface VoceRiquadro<R> {
  riunione: R;
  /** Per una serie: quante riunioni della serie nel periodo, in quest'Area. */
  serie: { id: string; quante: number } | null;
}

/**
 * Le voci di un riquadro: le riunioni dalla più recente, con quelle della stessa serie raccolte nella
 * più recente. Al massimo `quante` voci.
 */
export function vociRiquadro<R extends Pick<Riunione, 'id' | 'serieId' | 'data' | 'ora' | 'creataAt'>>(riunioni: readonly R[], quante = 5): VoceRiquadro<R>[] {
  const voci: VoceRiquadro<R>[] = [];
  const perSerie = new Map<string, VoceRiquadro<R>>();
  for (const r of piuRecentiPrima(riunioni)) {
    if (r.serieId) {
      const gia = perSerie.get(r.serieId);
      if (gia) {
        gia.serie!.quante++;
        continue;
      }
      const v = { riunione: r, serie: { id: r.serieId, quante: 1 } };
      perSerie.set(r.serieId, v);
      voci.push(v);
    } else voci.push({ riunione: r, serie: null });
  }
  return voci.slice(0, quante);
}
