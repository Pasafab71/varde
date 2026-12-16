// Il calendario di Outlook in Varde (docs/specifica-calendario-outlook.md, 1° dicembre 2026): la
// fotografia di `POST /ingresso/calendario`, lo stato della sincronizzazione e la lettura degli impegni
// per l'Agenda. Dal 2 dicembre 2026 (docs/modifica-calendario-lettura.md) anche la lettura per Claude,
// `GET /ingresso/calendario`, e gli impegni provvisori tolti dall'Agenda. Le regole (che cosa si tiene,
// il contesto, i tratti nel giorno, il segno «tolto») stanno nel dominio, in impegni.ts.

import { and, asc, eq, gt, isNotNull, isNull, lt, sql } from 'drizzle-orm';
import {
  FONTI_CALENDARIO, GIORNI_LETTURA_CALENDARIO, STATI_IMPEGNO, aggiungiGiorni, giorniFra, impegniDaFotografia, istanteConFuso, istanteDi,
  siPuoTogliere, toccaIGiorni, toltoDopoFotografia,
  type Contesto, type Data, type EventoCalendario, type FonteCalendario, type Impegno, type StatoCalendario, type StatoImpegno,
} from '@todo/dominio';
import type { DB, Esecutore } from '../db/client';
import * as schema from '../db/schema';
import { conflitto, corpo, nonTrovato, nonValido } from './richiesta';

/** La chiave del lock delle fotografie: due invii che si incrociano passano uno alla volta. «CALEN». */
const CHIAVE_LOCK = 0x43414c454e;

/** Gli impegni passati da più di 30 giorni si cancellano (giro notturno). */
export const GIORNI_DI_STORIA = 30;

/** Il «mostra come» di Outlook anche in inglese, così il flusso può mandarlo com'è. `unknown` vale occupato. */
const STATI_OUTLOOK: Record<string, StatoImpegno> = {
  busy: 'occupato', tentative: 'provvisorio', oof: 'fuori_sede', workingelsewhere: 'altrove', free: 'libero', unknown: 'occupato',
};

const ISTANTE = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::(\d{2})(?:\.(\d+))?)?(Z|[+-]\d{2}:?\d{2})?$/;

/**
 * Un istante ISO 8601. Con il fuso («+01:00», «Z») vale com'è. Senza fuso vale come UTC: così lo dà
 * il connettore di Outlook di Power Automate, con sette decimali («2026-12-01T09:00:00.0000000»).
 */
export function istanteCalendario(v: unknown, campo: string): string {
  const m = typeof v === 'string' ? ISTANTE.exec(v.trim()) : null;
  if (!m) throw nonValido(`${campo}: serve un istante ISO 8601, come 2026-12-01T10:00:00+01:00.`);
  const [, data, hm, ss, frazione, fuso] = m;
  const d = new Date(`${data}T${hm}:${ss ?? '00'}.${(frazione ?? '0').padEnd(3, '0').slice(0, 3)}${fuso ?? 'Z'}`);
  if (Number.isNaN(d.getTime())) throw nonValido(`${campo}: l'istante non esiste.`);
  return d.toISOString();
}

function testo(v: unknown, campo: string): string | null {
  if (v === undefined || v === null) return null;
  if (typeof v !== 'string') throw nonValido(`${campo}: deve essere un testo.`);
  return v.trim().slice(0, 1000) || null;
}

function sino(v: unknown, campo: string): boolean {
  if (v === undefined || v === null) return false;
  if (typeof v !== 'boolean') throw nonValido(`${campo}: vero o falso.`);
  return v;
}

function statoDa(v: unknown, campo: string): StatoImpegno {
  if (typeof v === 'string') {
    if ((STATI_IMPEGNO as readonly string[]).includes(v)) return v as StatoImpegno;
    const inglese = STATI_OUTLOOK[v.toLowerCase()];
    if (inglese) return inglese;
  }
  throw nonValido(`${campo}: «occupato», «provvisorio», «fuori_sede», «altrove» o «libero».`);
}

/** Una fotografia letta e controllata. */
export interface Fotografia {
  fonte: FonteCalendario;
  generato: string;
  dal: string;
  al: string;
  eventi: EventoCalendario[];
}

/** Legge il corpo di `POST /ingresso/calendario`. Un errore dice quale evento e quale campo. */
export function fotografiaDa(valore: unknown): Fotografia {
  const b = corpo(valore);
  const fonte = (b.fonte ?? 'outlook') as FonteCalendario;
  if (!FONTI_CALENDARIO.includes(fonte)) throw nonValido('fonte: per ora c\'è solo «outlook».');
  const generato = istanteCalendario(b.generato, 'generato');
  const dal = istanteCalendario(b.dal, 'dal');
  const al = istanteCalendario(b.al, 'al');
  if (al <= dal) throw nonValido('La finestra finisce prima di cominciare: «al» viene dopo «dal».');
  if (!Array.isArray(b.eventi)) throw nonValido('eventi: serve un elenco, anche vuoto.');
  const eventi = b.eventi.map((g, i): EventoCalendario => {
    const e = corpo(g);
    const nome = (campo: string) => `Evento ${i + 1}, ${campo}`;
    if (typeof e.id !== 'string' || !e.id.trim()) throw nonValido(`${nome('id')}: serve l'id dell'occorrenza.`);
    const inizio = istanteCalendario(e.inizio, nome('inizio'));
    const fine = istanteCalendario(e.fine, nome('fine'));
    if (fine < inizio) throw nonValido(`${nome('fine')}: viene prima dell'inizio.`);
    if (e.categorie !== undefined && e.categorie !== null && (!Array.isArray(e.categorie) || e.categorie.some((c) => typeof c !== 'string'))) {
      throw nonValido(`${nome('categorie')}: un elenco di testi.`);
    }
    return {
      id: e.id.trim(), inizio, fine,
      tuttoIlGiorno: sino(e.tuttoIlGiorno, nome('tuttoIlGiorno')),
      oggetto: testo(e.oggetto, nome('oggetto')),
      luogo: testo(e.luogo, nome('luogo')),
      stato: statoDa(e.stato ?? 'occupato', nome('stato')),
      annullato: sino(e.annullato, nome('annullato')),
      organizzatore: testo(e.organizzatore, nome('organizzatore')),
      categorie: (e.categorie as string[] | undefined | null) ?? [],
    };
  });
  return { fonte, generato, dal, al, eventi };
}

export type EsitoFotografia =
  | { esito: 'ok'; impegni: number; scartati: number; generato: string }
  | { esito: 'scartata'; motivo: string; impegni: 0; generato: string; ultima: string };

/**
 * Applica una fotografia. Dopo, gli impegni che toccano la finestra `dal`–`al` sono esattamente quelli
 * ricevuti: uno spostato in Outlook si sposta, uno cancellato sparisce. Quelli fuori dalla finestra
 * restano. La stessa fotografia mandata due volte non cambia niente. Una più vecchia dell'ultima si
 * scarta, così due invii che si incrociano non tornano indietro.
 */
export async function applicaFotografia(db: DB, f: Fotografia, adesso: Date): Promise<EsitoFotografia> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${CHIAVE_LOCK})`);
    const [ultima] = await tx.select().from(schema.sincronieCalendario).where(eq(schema.sincronieCalendario.fonte, f.fonte));
    if (ultima && ultima.generato.toISOString() > f.generato) {
      return {
        esito: 'scartata', impegni: 0, generato: f.generato, ultima: ultima.generato.toISOString(),
        motivo: `La fotografia è più vecchia dell'ultima ricevuta (${ultima.generato.toISOString()}): non cambia niente.`,
      };
    }
    const impegni = impegniDaFotografia(f.eventi, f.fonte);
    const i = schema.impegniCalendario;
    // Gli impegni tolti dall'Agenda tengono il segno anche dopo la fotografia, finché restano provvisori.
    const tolti = new Map((await tx.select({ id: i.id, tolto: i.tolto }).from(i).where(and(eq(i.fonte, f.fonte), isNotNull(i.tolto))))
      .map((r) => [r.id, r.tolto!.toISOString()]));
    await tx.delete(i).where(and(eq(i.fonte, f.fonte), lt(i.inizio, new Date(f.al)), gt(i.fine, new Date(f.dal))));
    for (const x of impegni) {
      const tolto = toltoDopoFotografia(x.stato, tolti.get(x.id) ?? null);
      const valori = {
        inizio: new Date(x.inizio), fine: new Date(x.fine), tuttoIlGiorno: x.tuttoIlGiorno, oggetto: x.oggetto, luogo: x.luogo,
        stato: x.stato, organizzatore: x.organizzatore, contesto: x.contesto, categorie: x.categorie, aggiornato: adesso,
        tolto: tolto ? new Date(tolto) : null,
      };
      await tx.insert(i).values({ fonte: f.fonte, id: x.id, ...valori }).onConflictDoUpdate({ target: [i.fonte, i.id], set: valori });
    }
    const stato = { generato: new Date(f.generato), ricevuto: adesso, dal: new Date(f.dal), al: new Date(f.al) };
    await tx.insert(schema.sincronieCalendario).values({ fonte: f.fonte, ...stato })
      .onConflictDoUpdate({ target: schema.sincronieCalendario.fonte, set: stato });
    return { esito: 'ok', impegni: impegni.length, scartati: f.eventi.length - impegni.length, generato: f.generato };
  });
}

/** Lo stato del calendario di Outlook: l'ultima fotografia, o `null` se non ne è mai arrivata una. */
export async function statoCalendario(db: Esecutore): Promise<StatoCalendario | null> {
  const [s] = await db.select().from(schema.sincronieCalendario).where(eq(schema.sincronieCalendario.fonte, 'outlook'));
  return s ? { generato: s.generato.toISOString(), ricevuto: s.ricevuto.toISOString() } : null;
}

type RigaImpegno = typeof schema.impegniCalendario.$inferSelect;

const daRiga = (r: RigaImpegno): Impegno => ({
  id: r.id, fonte: r.fonte, inizio: r.inizio.toISOString(), fine: r.fine.toISOString(), tuttoIlGiorno: r.tuttoIlGiorno,
  oggetto: r.oggetto, luogo: r.luogo, stato: r.stato, organizzatore: r.organizzatore, contesto: r.contesto, categorie: r.categorie,
});

/** Gli impegni che toccano il tratto `dal`–`al`, senza quelli tolti dall'Agenda. */
export async function impegniFra(db: Esecutore, dal: Date, al: Date): Promise<Impegno[]> {
  const i = schema.impegniCalendario;
  const righe = await db.select().from(i).where(and(lt(i.inizio, al), gt(i.fine, dal), isNull(i.tolto)));
  return righe.map(daRiga);
}

/** Un impegno come lo legge Claude da `GET /ingresso/calendario`: orari con l'ora di Roma. */
export interface ImpegnoLetto {
  id: string;
  inizio: string;
  fine: string;
  tuttoIlGiorno: boolean;
  oggetto: string | null;
  luogo: string | null;
  stato: StatoImpegno;
  organizzatore: string | null;
  categorie: string[];
  contesto: Contesto;
}

/**
 * Gli impegni che toccano i giorni di Roma da `dal` ad `al`, estremi compresi, in ordine di inizio
 * (2 dicembre 2026, docs/modifica-calendario-lettura.md). Senza quelli tolti dall'Agenda. Al massimo
 * 31 giorni. Con `contesto` solo quelli di quel contesto.
 */
export async function impegniDeiGiorni(db: Esecutore, dal: Data, al: Data, contesto: Contesto | null, fuso: string): Promise<ImpegnoLetto[]> {
  if (al < dal) throw nonValido('La lettura finisce prima di cominciare: «al» viene dopo «dal», o è lo stesso giorno.');
  if (giorniFra(dal, al) + 1 > GIORNI_LETTURA_CALENDARIO) throw nonValido(`Si leggono al massimo ${GIORNI_LETTURA_CALENDARIO} giorni per volta.`);
  const i = schema.impegniCalendario;
  // Un giorno di margine per parte: chi decide se un impegno tocca i giorni è il dominio.
  const righe = await db.select().from(i).where(and(
    lt(i.inizio, istanteDi(aggiungiGiorni(al, 2), '00:00', fuso)), gt(i.fine, istanteDi(aggiungiGiorni(dal, -1), '00:00', fuso)), isNull(i.tolto),
    contesto ? eq(i.contesto, contesto) : undefined,
  )).orderBy(asc(i.inizio), asc(i.id));
  return righe.filter((r) => toccaIGiorni(daRiga(r), dal, al, fuso)).map((r) => ({
    id: r.id, inizio: istanteConFuso(r.inizio, fuso), fine: istanteConFuso(r.fine, fuso), tuttoIlGiorno: r.tuttoIlGiorno,
    oggetto: r.oggetto, luogo: r.luogo, stato: r.stato, organizzatore: r.organizzatore, categorie: r.categorie, contesto: r.contesto,
  }));
}

/** Un impegno provvisorio tolto dall'Agenda, per l'elenco di Impostazioni › Impegni tolti dall'Agenda. */
export interface ImpegnoTolto {
  id: string;
  oggetto: string | null;
  inizio: string;
  fine: string;
  tuttoIlGiorno: boolean;
  contesto: Contesto;
  tolto: string;
}

/**
 * Toglie dall'Agenda un impegno provvisorio (2 dicembre 2026). L'impegno resta nella tabella con il
 * segno, così la fotografia successiva non lo rimette. Gli altri impegni non si tolgono: si cancellano
 * in Outlook. Toglierlo una seconda volta non cambia niente.
 */
export async function togliImpegno(db: Esecutore, id: string, adesso: Date, fonte: FonteCalendario = 'outlook'): Promise<{ ok: true }> {
  const i = schema.impegniCalendario;
  const [r] = await db.select({ stato: i.stato }).from(i).where(and(eq(i.fonte, fonte), eq(i.id, id)));
  if (!r) throw nonTrovato('Impegno');
  if (!siPuoTogliere(r)) throw conflitto('Si tolgono dall\'Agenda solo gli impegni provvisori. Gli altri si cancellano in Outlook.');
  await db.update(i).set({ tolto: sql`coalesce(${i.tolto}, ${adesso})` }).where(and(eq(i.fonte, fonte), eq(i.id, id)));
  return { ok: true };
}

/** Rimette nell'Agenda un impegno tolto. Un impegno che non c'è più (passato, o cancellato in Outlook) risponde 404. */
export async function rimettiImpegno(db: Esecutore, id: string, fonte: FonteCalendario = 'outlook'): Promise<{ ok: true }> {
  const i = schema.impegniCalendario;
  const rimessi = await db.update(i).set({ tolto: null }).where(and(eq(i.fonte, fonte), eq(i.id, id))).returning({ id: i.id });
  if (rimessi.length === 0) throw nonTrovato('Impegno');
  return { ok: true };
}

/** Gli impegni tolti dall'Agenda che non sono ancora finiti, in ordine di inizio. */
export async function impegniTolti(db: Esecutore, adesso: Date): Promise<ImpegnoTolto[]> {
  const i = schema.impegniCalendario;
  const righe = await db.select().from(i).where(and(isNotNull(i.tolto), gt(i.fine, adesso))).orderBy(asc(i.inizio), asc(i.id));
  return righe.map((r) => ({
    id: r.id, oggetto: r.oggetto, inizio: r.inizio.toISOString(), fine: r.fine.toISOString(), tuttoIlGiorno: r.tuttoIlGiorno,
    contesto: r.contesto, tolto: r.tolto!.toISOString(),
  }));
}

/** Il giro notturno cancella gli impegni finiti da più di 30 giorni. Restituisce quanti. */
export async function togliImpegniVecchi(db: Esecutore, adesso: Date): Promise<number> {
  const limite = new Date(adesso.getTime() - GIORNI_DI_STORIA * 86_400_000);
  const tolti = await db.delete(schema.impegniCalendario).where(lt(schema.impegniCalendario.fine, limite)).returning({ id: schema.impegniCalendario.id });
  return tolti.length;
}
