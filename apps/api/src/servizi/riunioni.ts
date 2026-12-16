// Le riunioni sul database: l'indice di ricerca, la collocazione (per nome dall'ingresso, per id
// dall'app), i partecipanti, le serie, e la riunione che arriva da Claude con `POST /ingresso/riunione`.
// Le regole sono nel dominio (riunioni.ts, progetti.ts); qui come si applicano.

import { and, asc, eq, gte, inArray, ne, sql } from 'drizzle-orm';
import {
  cartellaDellaRiunione, collocazioneCoerente, eData, eEsterna, FONTI_RIUNIONE, nomiBrevi, rigaPartecipanti, testoSemplice, type Collocazione, type Contesto,
  type FonteRiunione,
} from '@todo/dominio';
import type { Esecutore } from '../db/client';
import * as schema from '../db/schema';
import { personaPerNome } from '../routes/persone';
import { daRigaPersona, indirizziMiei } from './dati';
import { pulisciHtml } from './html';
import { inserisciVocePosta, voceClaudeDa } from './posta';
import { contestoDa, corpo, nonValido, testoFacoltativo, testoObbligatorio } from './richiesta';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Il resoconto può essere lungo: un tetto alto, solo per non accettare qualunque cosa. */
const MASSIMO_TESTO = 500_000;

/** Riscrive l'indice di testo della riunione: titolo, resoconto e minuta, senza tag. */
export async function indicizza(db: Esecutore, id: string): Promise<void> {
  const [r] = await db.select({ titolo: schema.riunioni.titolo, resoconto: schema.riunioni.resoconto, minuta: schema.riunioni.minuta })
    .from(schema.riunioni).where(eq(schema.riunioni.id, id));
  if (!r) return;
  const testo = [r.titolo, testoSemplice(r.resoconto), testoSemplice(r.minuta ?? '')].join('\n');
  await db.update(schema.riunioni).set({ testoRicerca: sql`to_tsvector('italian', ${testo})` }).where(eq(schema.riunioni.id, id));
}

/**
 * La ricerca nella vista Riunioni: ogni parola scritta, anche a metà («resocon»), deve esserci. Le
 * parole passano dal dizionario italiano di Postgres, quindi «riunioni» trova anche «riunione».
 * `null` se non c'è niente da cercare.
 */
export function interrogazione(q: string): string | null {
  const parole = q.split(/\s+/).map((p) => p.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean).slice(0, 10);
  return parole.length ? parole.map((p) => `${p}:*`).join(' & ') : null;
}

/** Gli id delle riunioni del contesto che contengono il testo cercato. */
export async function cercaRiunioni(db: Esecutore, contesto: Contesto, q: string): Promise<Set<string> | null> {
  const query = interrogazione(q);
  if (!query) return null;
  const righe = await db.select({ id: schema.riunioni.id }).from(schema.riunioni)
    .where(and(eq(schema.riunioni.contesto, contesto), sql`${schema.riunioni.testoRicerca} @@ to_tsquery('italian', ${query})`));
  return new Set(righe.map((r) => r.id));
}

/** Progetti, schede e cartelle del contesto, per controllare la collocazione. */
async function mappe(db: Esecutore, contesto: Contesto) {
  const [progetti, schede, cartelle] = await Promise.all([
    db.select().from(schema.progetti).where(eq(schema.progetti.contesto, contesto)),
    db.select().from(schema.schede).where(eq(schema.schede.contesto, contesto)),
    db.select().from(schema.cartelle).where(eq(schema.cartelle.contesto, contesto)),
  ]);
  return {
    progetti: new Map(progetti.map((p) => [p.id, p])), schede: new Map(schede.map((s) => [s.id, s])), cartelle: new Map(cartelle.map((c) => [c.id, c])),
  };
}

/** Una collocazione da salvare: la scheda non si tiene più (gerarchia, 1° dicembre 2026). */
export type CollocazioneSalvata = Required<Collocazione> & { schedaId: null };

/**
 * La collocazione scelta nell'app («Modifica…»), per id. Un'Area, una cartella, un progetto o una
 * scheda che non sono del contesto, o una cartella, un progetto o una scheda di un'altra Area, sono un
 * errore. Anche un progetto che non sta nella cartella scelta.
 */
export async function collocazioneDaId(db: Esecutore, contesto: Contesto, scelta: Collocazione): Promise<CollocazioneSalvata> {
  if (scelta.areaId) {
    const [a] = await db.select({ id: schema.aree.id }).from(schema.aree).where(and(eq(schema.aree.id, scelta.areaId), eq(schema.aree.contesto, contesto)));
    if (!a) throw nonValido('L\'Area non è di questo contesto.');
  }
  const m = await mappe(db, contesto);
  if (scelta.cartellaId && !m.cartelle.has(scelta.cartellaId)) throw nonValido('La cartella non è di questo contesto.');
  if (scelta.progettoId && !m.progetti.has(scelta.progettoId)) throw nonValido('Il progetto non è di questo contesto.');
  if (scelta.schedaId && !m.schede.has(scelta.schedaId)) throw nonValido('L\'attività non è di questo contesto.');
  const c = collocazioneCoerente(scelta, m.progetti, m.schede, m.cartelle);
  if (c.problemi.length) throw nonValido(c.problemi[0]);
  // Dal 1° dicembre 2026 le riunioni non stanno nelle attività (le vecchie schede): la scheda serve
  // solo a trovare il progetto e l'Area.
  return { areaId: c.areaId, cartellaId: c.cartellaId, progettoId: c.progettoId, schedaId: null };
}

/**
 * La collocazione che manda Claude, per nome (o per id). Un'Area, una cartella o un progetto che non
 * esistono non si creano: il campo resta vuoto e un avviso lo dice. Lo stesso per una scheda che non
 * c'è. La cartella (1° dicembre 2026) si cerca nell'Area; senza Area, fra le cartelle del contesto.
 * Con cartella e progetto vale il progetto, se sta nella cartella; altrimenti vale la cartella.
 */
export async function collocazioneDaNomi(
  db: Esecutore, contesto: Contesto, valori: { area?: unknown; cartella?: unknown; progetto?: unknown; scheda?: unknown }, avvisi: string[],
  chi = 'la riunione',
): Promise<CollocazioneSalvata> {
  const m = await mappe(db, contesto);
  const aree = await db.select().from(schema.aree).where(and(eq(schema.aree.contesto, contesto), eq(schema.aree.archiviata, false)));
  const uguale = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

  let areaId: string | null = null;
  const area = testoFacoltativo(valori.area, 'area', 300);
  if (area) {
    areaId = aree.find((a) => a.id === area || uguale(a.nome, area))?.id ?? null;
    if (!areaId) avvisi.push(`L'Area «${area}» non c'è: non si crea, e ${chi} resta senza Area.`);
  }

  let cartellaId: string | null = null;
  const cartella = testoFacoltativo(valori.cartella, 'cartella', 300);
  if (cartella) {
    const candidate = [...m.cartelle.values()]
      .filter((c) => c.id === cartella || uguale(c.nome, cartella))
      .filter((c) => !areaId || c.areaId === areaId)
      .filter((c) => aree.some((a) => a.id === c.areaId));
    if (candidate.length === 1) cartellaId = candidate[0].id;
    else if (candidate.length > 1) avvisi.push(`La cartella «${cartella}» c'è in più Aree: scrivi anche l'Area. ${chi[0].toUpperCase()}${chi.slice(1)} resta fuori dalle cartelle.`);
    else avvisi.push(`La cartella «${cartella}» non c'è${area && areaId ? ` nell'Area «${area}»` : ''}: non si crea, e ${chi} resta fuori dalle cartelle.`);
  }

  let progettoId: string | null = null;
  const progetto = testoFacoltativo(valori.progetto, 'progetto', 300);
  if (progetto) {
    const candidati = [...m.progetti.values()]
      .filter((p) => p.id === progetto || uguale(p.nome, progetto))
      .filter((p) => !areaId || p.areaId === areaId)
      .sort((a, b) => Number(a.stato === 'chiuso') - Number(b.stato === 'chiuso'));
    progettoId = candidati[0]?.id ?? null;
    if (!progettoId) avvisi.push(`Il progetto «${progetto}» non c'è${area && areaId ? ` nell'Area «${area}»` : ''}: non si crea, e ${chi} resta senza progetto.`);
  }

  let schedaId: string | null = null;
  const scheda = testoFacoltativo(valori.scheda, 'scheda', 300);
  if (scheda) {
    const ordine = (s: typeof schema.schede.$inferSelect) => (s.stato === 'in_corso' ? 0 : s.stato === 'chiusa' ? 2 : 1);
    const candidati = [...m.schede.values()]
      .filter((s) => s.id === scheda || uguale(s.titolo, scheda))
      .sort((a, b) => Number(Boolean(areaId) && b.areaId === areaId) - Number(Boolean(areaId) && a.areaId === areaId) || ordine(a) - ordine(b));
    schedaId = candidati[0]?.id ?? null;
    if (!schedaId) avvisi.push(`L'attività «${scheda}» non c'è: ${chi} resta senza attività.`);
  }

  const c = collocazioneCoerente({ areaId, cartellaId, progettoId, schedaId }, m.progetti, m.schede, m.cartelle);
  avvisi.push(...c.problemi.map((p) => `${p} Resta fuori.`));
  // Dal 1° dicembre 2026 le riunioni non stanno nelle attività (le vecchie schede): la scheda serve
  // solo a trovare il progetto e l'Area.
  return { areaId: c.areaId, cartellaId: c.cartellaId, progettoId: c.progettoId, schedaId: null };
}

/** I partecipanti, scritti per nome: un nome nuovo entra nell'elenco delle persone. Senza doppioni, nell'ordine dato. */
export async function partecipantiDa(db: Esecutore, valore: unknown, campo: string): Promise<string[]> {
  if (valore === undefined || valore === null) return [];
  if (!Array.isArray(valore) || valore.some((v) => typeof v !== 'string')) throw nonValido(`${campo}: serve un elenco di nomi.`);
  const ids: string[] = [];
  for (const nome of valore as string[]) {
    if (!nome.trim()) continue;
    const id = await personaPerNome(db, testoObbligatorio(nome, campo, 120));
    if (!ids.includes(id)) ids.push(id);
  }
  return ids;
}

/** Riscrive i partecipanti della riunione, nel loro ordine. */
export async function scriviPartecipanti(db: Esecutore, riunioneId: string, persone: readonly string[]): Promise<void> {
  await db.delete(schema.riunioniPersone).where(eq(schema.riunioniPersone.riunioneId, riunioneId));
  if (persone.length) await db.insert(schema.riunioniPersone).values(persone.map((personaId, ordine) => ({ riunioneId, personaId, ordine })));
}

/**
 * La serie: `null` per nessuna, un id, oppure un nome. Una serie che non c'è si crea, con l'Area e il
 * progetto della riunione.
 */
export async function serieDa(db: Esecutore, contesto: Contesto, valore: unknown, collocazione: Collocazione, campo = 'serie'): Promise<string | null> {
  const testo = testoFacoltativo(valore, campo, 200);
  if (!testo) return null;
  if (UUID.test(testo)) {
    const [s] = await db.select({ id: schema.serieRiunioni.id }).from(schema.serieRiunioni)
      .where(and(eq(schema.serieRiunioni.id, testo), eq(schema.serieRiunioni.contesto, contesto)));
    if (!s) throw nonValido(`${campo}: la serie non è di questo contesto.`);
    return s.id;
  }
  return seriePerNome(db, contesto, testo, collocazione);
}

/** La serie con quel nome nel contesto, senza badare alle maiuscole. Se non c'è, la crea, nel posto della riunione. */
export async function seriePerNome(db: Esecutore, contesto: Contesto, nome: string, collocazione: Pick<Collocazione, 'areaId' | 'cartellaId' | 'progettoId'>): Promise<string> {
  const pulito = nome.trim().replace(/\s+/g, ' ');
  const condizione = and(eq(schema.serieRiunioni.contesto, contesto), sql`lower(${schema.serieRiunioni.nome}) = lower(${pulito})`);
  const [esistente] = await db.select({ id: schema.serieRiunioni.id }).from(schema.serieRiunioni).where(condizione);
  if (esistente) return esistente.id;
  const [nuova] = await db.insert(schema.serieRiunioni)
    .values({ contesto, nome: pulito, areaId: collocazione.areaId, cartellaId: collocazione.progettoId ? null : (collocazione.cartellaId ?? null), progettoId: collocazione.progettoId })
    .onConflictDoNothing().returning({ id: schema.serieRiunioni.id });
  if (nuova) return nuova.id;
  const [riletta] = await db.select({ id: schema.serieRiunioni.id }).from(schema.serieRiunioni).where(condizione);
  return riletta.id;
}

/** L'ora: «10:00», o niente. */
export function oraDa(valore: unknown, campo: string): string | null | undefined {
  if (valore === undefined) return undefined;
  if (valore === null || valore === '') return null;
  if (typeof valore !== 'string' || !ORA.test(valore.trim())) throw nonValido(`${campo}: l'ora si scrive come 10:00.`);
  return valore.trim();
}

/** La durata in minuti: un intero da 1 a 1440, o niente. */
export function durataDa(valore: unknown, campo: string): number | null | undefined {
  if (valore === undefined) return undefined;
  if (valore === null || valore === '') return null;
  if (!Number.isInteger(valore) || (valore as number) < 1 || (valore as number) > 1440) throw nonValido(`${campo}: i minuti sono un numero intero da 1 a 1440.`);
  return valore as number;
}

/** Un testo HTML: pulito, oppure `null` se dopo la pulizia non resta niente. */
export function htmlDa(valore: unknown, campo: string): string | null {
  if (valore === undefined || valore === null) return null;
  if (typeof valore !== 'string') throw nonValido(`${campo}: deve essere un testo HTML.`);
  if (valore.length > MASSIMO_TESTO) throw nonValido(`${campo}: al massimo ${MASSIMO_TESTO} caratteri.`);
  const pulito = pulisciHtml(valore);
  return testoSemplice(pulito) ? pulito : null;
}

export interface EsitoRiunione {
  esito: 'creata' | 'aggiornata';
  id: string;
  voci: Array<{ chiave: string; esito: 'creata' | 'doppione'; id: string | null }>;
  avvisi: string[];
}

/**
 * Una riunione da Claude, con le sue cose da fare (`POST /ingresso/riunione`). Idempotente sulla
 * chiave: rimandata aggiorna titolo, data, collocazione, partecipanti, resoconto e minuta, ma non la
 * minuta modificata da Fabrizio, non «aperta il» e non «minuta inviata il». Le cose da fare seguono le
 * regole di `/ingresso/claude` e prendono la riunione. Con `importata: true` (i resoconti di WorkHub)
 * la riunione nasce già aperta, con la fonte «importata», e le cose da fare si ignorano.
 */
export async function riunioneDaClaude(db: Esecutore, b: Record<string, unknown>, adesso: Date): Promise<EsitoRiunione> {
  const avvisi: string[] = [];
  const contesto = contestoDa(b.contesto);
  const chiave = testoObbligatorio(b.chiave, 'chiave', 300);
  const titolo = testoObbligatorio(b.titolo, 'titolo', 300);
  if (!eData(b.data)) throw nonValido('data: la data non è valida (2026-11-25).');
  const data = b.data;
  const ora = oraDa(b.ora, 'ora') ?? null;
  const durataMin = durataDa(b.durataMin, 'durataMin') ?? null;
  const importata = b.importata === true;
  // La fonte detta dalla chiamata. Senza, una riunione nuova è di Dixit e una rimandata tiene la sua.
  let fonte: FonteRiunione | null = null;
  if (b.fonte !== undefined && b.fonte !== null) {
    if (!FONTI_RIUNIONE.includes(b.fonte as FonteRiunione)) throw nonValido('fonte: «dixit», «nota_vocale», «teams» o «importata».');
    fonte = b.fonte as FonteRiunione;
  }
  if (importata) fonte = 'importata';
  if (typeof b.resoconto !== 'string' || !b.resoconto.trim()) throw nonValido('resoconto: il testo è obbligatorio.');
  const resoconto = htmlDa(b.resoconto, 'resoconto');
  if (!resoconto) throw nonValido('resoconto: dopo la pulizia dell\'HTML non resta niente.');
  const minuta = htmlDa(b.minuta, 'minuta');
  const riferimento = testoFacoltativo(b.riferimento, 'riferimento', 2000) ?? null;
  if (b.cose !== undefined && !Array.isArray(b.cose)) throw nonValido('cose: serve un elenco di voci.');
  const cose = (b.cose as unknown[] | undefined) ?? [];

  // `attivita` è il nome nuovo di `scheda` (gerarchia, 1° dicembre 2026): valgono tutti e due, e con tutti e due vale `attivita`.
  // `cartella` dal 1° dicembre 2026 (docs/modifica-riunioni-cartella.md).
  const collocazione = await collocazioneDaNomi(db, contesto, { area: b.area, cartella: b.cartella, progetto: b.progetto, scheda: b.attivita ?? b.scheda }, avvisi);
  const serieId = await serieDa(db, contesto, b.serie, collocazione);
  const partecipanti = await partecipantiDa(db, b.partecipanti, 'partecipanti');

  const [esistente] = await db.select().from(schema.riunioni).where(eq(schema.riunioni.chiave, chiave));
  let id: string;
  if (esistente) {
    id = esistente.id;
    if (esistente.contesto !== contesto) avvisi.push(`La riunione con questa chiave è nel contesto «${esistente.contesto}»: il contesto non cambia.`);
    await db.update(schema.riunioni).set({
      titolo, data, ora, durataMin, ...collocazione, serieId, resoconto, riferimento: riferimento ?? esistente.riferimento,
      // Rimandata con un'altra fonte (per esempio da `nota_vocale` a `teams`), la fonte si corregge.
      ...(fonte ? { fonte } : {}),
      // La minuta modificata da Fabrizio resta la sua.
      ...(esistente.minutaModificata ? {} : { minuta }),
      aggiornataAt: adesso,
    }).where(eq(schema.riunioni.id, id));
    if (esistente.minutaModificata && minuta !== esistente.minuta) avvisi.push('La minuta è stata modificata a mano nell\'app: non si riscrive.');
  } else {
    const [nuova] = await db.insert(schema.riunioni).values({
      contesto, chiave, titolo, data, ora, durataMin, ...collocazione, serieId, fonte: fonte ?? 'dixit', resoconto, minuta, riferimento,
      apertaAt: importata ? adesso : null, creataAt: adesso, aggiornataAt: adesso,
    }).returning({ id: schema.riunioni.id });
    id = nuova.id;
  }
  // Rimandata senza partecipanti, la riunione tiene quelli che aveva.
  if (!esistente || b.partecipanti !== undefined) await scriviPartecipanti(db, id, partecipanti);
  await indicizza(db, id);

  const voci: EsitoRiunione['voci'] = [];
  if (importata) {
    if (cose.length) avvisi.push('Una riunione importata non porta cose da fare: le cose si ignorano.');
  } else {
    const contestoRiunione = esistente?.contesto ?? contesto;
    for (const [i, g] of cose.entries()) {
      const voce = await voceClaudeDa(db, { ...corpo(g), contesto: contestoRiunione }, (nome) => `Cosa ${i + 1}, ${nome}`, adesso);
      const nuova = await inserisciVocePosta(db, { ...voce, riunioneId: id });
      if (!nuova) {
        // Una cosa già arrivata senza la riunione (da /ingresso/claude) prende la riunione.
        await db.update(schema.inboxVoci).set({ riunioneId: id })
          .where(and(eq(schema.inboxVoci.fonte, 'claude'), eq(schema.inboxVoci.messageId, voce.messageId), sql`${schema.inboxVoci.riunioneId} is null`));
      }
      voci.push({ chiave: voce.messageId, esito: nuova ? 'creata' : 'doppione', id: nuova });
    }
  }
  return { esito: esistente ? 'aggiornata' : 'creata', id, voci, avvisi };
}

/** Dove sta una riunione o una serie, con i nomi: la risposta di `POST /ingresso/collocazione`. */
interface PostoConNomi {
  area: string | null;
  /** La cartella in cui sta: la sua, o quella del progetto. */
  cartella: string | null;
  progetto: string | null;
}

async function nomiDelPosto(db: Esecutore, posto: CollocazioneSalvata): Promise<PostoConNomi> {
  const [area] = posto.areaId ? await db.select({ nome: schema.aree.nome }).from(schema.aree).where(eq(schema.aree.id, posto.areaId)) : [];
  const [progetto] = posto.progettoId
    ? await db.select({ nome: schema.progetti.nome, cartellaId: schema.progetti.cartellaId }).from(schema.progetti).where(eq(schema.progetti.id, posto.progettoId))
    : [];
  const cartellaId = progetto ? progetto.cartellaId : posto.cartellaId;
  const [cartella] = cartellaId ? await db.select({ nome: schema.cartelle.nome }).from(schema.cartelle).where(eq(schema.cartelle.id, cartellaId)) : [];
  return { area: area?.nome ?? null, cartella: cartella?.nome ?? null, progetto: progetto?.nome ?? null };
}

export interface EsitoCollocazione {
  riunioni: Array<{ chiave: string; esito: 'spostata' | 'non_trovata' } & Partial<PostoConNomi>>;
  serie: Array<{ nome: string; esito: 'spostata' | 'non_trovata' } & Partial<PostoConNomi>>;
  avvisi: string[];
}

/**
 * Sposta riunioni e serie già in Varde (`POST /ingresso/collocazione`, 1° dicembre 2026): serve dopo
 * il rilascio delle cartelle, per non rimandare tutte le riunioni. Ogni voce dice dove va, per nome,
 * con le regole e gli avvisi di `/ingresso/riunione`. Una riunione spostata risulta modificata, così la
 * copia sul Mac la riscrive. Una chiave o una serie che non c'è è l'esito `non_trovata`, non un errore.
 */
export async function collocazioneDaClaude(db: Esecutore, b: Record<string, unknown>, adesso: Date): Promise<EsitoCollocazione> {
  if (b.riunioni !== undefined && !Array.isArray(b.riunioni)) throw nonValido('riunioni: serve un elenco.');
  if (b.serie !== undefined && !Array.isArray(b.serie)) throw nonValido('serie: serve un elenco.');
  const voci = ((b.riunioni as unknown[] | undefined) ?? []).map((g, i) => {
    const v = corpo(g);
    return { chiave: testoObbligatorio(v.chiave, `Riunione ${i + 1}, chiave`, 300), area: testoObbligatorio(v.area, `Riunione ${i + 1}, area`, 300), v };
  });
  const serie = ((b.serie as unknown[] | undefined) ?? []).map((g, i) => {
    const v = corpo(g);
    return {
      nome: testoObbligatorio(v.nome, `Serie ${i + 1}, nome`, 200), area: testoObbligatorio(v.area, `Serie ${i + 1}, area`, 300),
      contesto: v.contesto === undefined || v.contesto === null || v.contesto === '' ? null : contestoDa(v.contesto), v,
    };
  });
  if (!voci.length && !serie.length) throw nonValido('Manda almeno una riunione o una serie: {"riunioni": […], "serie": […]}.');

  const esito: EsitoCollocazione = { riunioni: [], serie: [], avvisi: [] };
  for (const x of voci) {
    const [r] = await db.select({ id: schema.riunioni.id, contesto: schema.riunioni.contesto }).from(schema.riunioni).where(eq(schema.riunioni.chiave, x.chiave));
    if (!r) {
      esito.riunioni.push({ chiave: x.chiave, esito: 'non_trovata' });
      continue;
    }
    const avvisi: string[] = [];
    const posto = await collocazioneDaNomi(db, r.contesto, { area: x.area, cartella: x.v.cartella, progetto: x.v.progetto }, avvisi);
    await db.update(schema.riunioni).set({ ...posto, aggiornataAt: adesso }).where(eq(schema.riunioni.id, r.id));
    esito.riunioni.push({ chiave: x.chiave, esito: 'spostata', ...(await nomiDelPosto(db, posto)) });
    esito.avvisi.push(...avvisi.map((a) => `Riunione «${x.chiave}»: ${a}`));
  }
  for (const x of serie) {
    const trovate = await db.select({ id: schema.serieRiunioni.id, contesto: schema.serieRiunioni.contesto }).from(schema.serieRiunioni)
      .where(and(sql`lower(${schema.serieRiunioni.nome}) = lower(${x.nome.replace(/\s+/g, ' ')})`, ...(x.contesto ? [eq(schema.serieRiunioni.contesto, x.contesto)] : [])));
    if (trovate.length !== 1) {
      esito.serie.push({ nome: x.nome, esito: 'non_trovata' });
      if (trovate.length > 1) esito.avvisi.push(`Serie «${x.nome}»: c'è in Lavoro e in Personale. Scrivi anche il contesto.`);
      continue;
    }
    const avvisi: string[] = [];
    const posto = await collocazioneDaNomi(db, trovate[0].contesto, { area: x.area, cartella: x.v.cartella, progetto: x.v.progetto }, avvisi, 'la serie');
    await db.update(schema.serieRiunioni).set({ areaId: posto.areaId, cartellaId: posto.cartellaId, progettoId: posto.progettoId, aggiornataAt: adesso })
      .where(eq(schema.serieRiunioni.id, trovate[0].id));
    esito.serie.push({ nome: x.nome, esito: 'spostata', ...(await nomiDelPosto(db, posto)) });
    esito.avvisi.push(...avvisi.map((a) => `Serie «${x.nome}»: ${a}`));
  }
  return esito;
}

/** Le voci di Inbox ancora da smistare e le attività nate da una riunione. */
export async function coseDellaRiunione(db: Esecutore, riunioneId: string) {
  const [voci, attivita] = await Promise.all([
    db.select().from(schema.inboxVoci).where(and(eq(schema.inboxVoci.riunioneId, riunioneId), eq(schema.inboxVoci.stato, 'da_smistare'))),
    db.select().from(schema.attivita).where(and(eq(schema.attivita.riunioneId, riunioneId), ne(schema.attivita.stato, 'scartata')))
      .orderBy(asc(schema.attivita.creataAt)),
  ]);
  return { voci, attivita };
}

/** Le riunioni con queste chiavi, per id. */
export async function riunioniPerChiave(db: Esecutore, chiavi: readonly string[]): Promise<Map<string, string>> {
  if (!chiavi.length) return new Map();
  const righe = await db.select({ id: schema.riunioni.id, chiave: schema.riunioni.chiave }).from(schema.riunioni).where(inArray(schema.riunioni.chiave, [...chiavi]));
  return new Map(righe.map((r) => [r.chiave, r.id]));
}

/** Una riunione per la copia sul Mac: tutti i campi, con i nomi al posto degli id. */
export interface RiunioneDaCopiare {
  chiave: string;
  contesto: Contesto;
  titolo: string;
  data: string;
  ora: string | null;
  durataMin: number | null;
  fonte: string;
  area: string | null;
  /** La cartella in cui sta: la sua, o quella del suo progetto (1° dicembre 2026). */
  cartella: string | null;
  progetto: string | null;
  scheda: string | null;
  serie: string | null;
  /** Nell'ordine della riunione, Fabrizio compreso, con il nome breve degli elenchi. */
  partecipanti: Array<{ nome: string; nomeBreve: string; esterno: boolean }>;
  /** La riga degli elenchi: «con Lorenzo e Gianni», senza Fabrizio. */
  rigaPartecipanti: string | null;
  minuta: string | null;
  resoconto: string;
  riferimento: string | null;
  creata: string;
  modificata: string;
}

/**
 * Le riunioni create o modificate dall'istante dato, dalla meno recente: per la copia dei resoconti sul
 * Mac (docs/modifiche-riunioni.md). L'ultima modifica cambia anche quando cambiano i partecipanti, o il
 * nome o il nome breve di uno di loro.
 */
export async function riunioniModificateDal(db: Esecutore, dal: string, utenteEmail: string | undefined): Promise<RiunioneDaCopiare[]> {
  const r = schema.riunioni;
  const righe = await db.select().from(r).where(gte(r.aggiornataAt, new Date(dal))).orderBy(asc(r.aggiornataAt), asc(r.creataAt));
  if (!righe.length) return [];
  const [aree, progetti, schede, serie, persone, legami, io, cartelle] = await Promise.all([
    db.select({ id: schema.aree.id, nome: schema.aree.nome }).from(schema.aree),
    db.select({ id: schema.progetti.id, nome: schema.progetti.nome, areaId: schema.progetti.areaId, cartellaId: schema.progetti.cartellaId }).from(schema.progetti),
    db.select({ id: schema.schede.id, titolo: schema.schede.titolo }).from(schema.schede),
    db.select({ id: schema.serieRiunioni.id, nome: schema.serieRiunioni.nome }).from(schema.serieRiunioni),
    db.select().from(schema.persone),
    db.select().from(schema.riunioniPersone).where(inArray(schema.riunioniPersone.riunioneId, righe.map((x) => x.id))).orderBy(asc(schema.riunioniPersone.ordine)),
    indirizziMiei(db, utenteEmail),
    db.select({ id: schema.cartelle.id, nome: schema.cartelle.nome, areaId: schema.cartelle.areaId }).from(schema.cartelle),
  ]);
  const nomi = <T extends { id: string }>(xs: T[], campo: (x: T) => string) => new Map(xs.map((x) => [x.id, campo(x)]));
  const perIdProgetti = new Map(progetti.map((p) => [p.id, p]));
  const perIdCartelle = new Map(cartelle.map((c) => [c.id, c]));
  const [nomiAree, nomiProgetti, nomiSchede, nomiSerie] = [nomi(aree, (x) => x.nome), nomi(progetti, (x) => x.nome), nomi(schede, (x) => x.titolo), nomi(serie, (x) => x.nome)];
  const elenco = persone.map(daRigaPersona);
  const perId = new Map(elenco.map((p) => [p.id, p]));
  const brevi = nomiBrevi(elenco, io);
  return righe.map((x) => {
    const ids = legami.filter((l) => l.riunioneId === x.id).map((l) => l.personaId);
    return {
      chiave: x.chiave, contesto: x.contesto, titolo: x.titolo, data: x.data, ora: x.ora ? x.ora.slice(0, 5) : null, durataMin: x.durataMin, fonte: x.fonte,
      area: x.areaId ? (nomiAree.get(x.areaId) ?? null) : null,
      cartella: cartellaDellaRiunione(x, perIdProgetti, perIdCartelle)?.nome ?? null,
      progetto: x.progettoId ? (nomiProgetti.get(x.progettoId) ?? null) : null,
      scheda: x.schedaId ? (nomiSchede.get(x.schedaId) ?? null) : null,
      serie: x.serieId ? (nomiSerie.get(x.serieId) ?? null) : null,
      partecipanti: ids.flatMap((id) => {
        const p = perId.get(id);
        return p ? [{ nome: p.nome, nomeBreve: brevi.get(id) ?? p.nome, esterno: eEsterna(p, io) }] : [];
      }),
      rigaPartecipanti: rigaPartecipanti(ids, perId, brevi, io),
      minuta: x.minuta, resoconto: x.resoconto, riferimento: x.riferimento,
      creata: x.creataAt.toISOString(), modificata: x.aggiornataAt.toISOString(),
    };
  });
}

