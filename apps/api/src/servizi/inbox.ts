// L'Inbox sul database: accettare una voce, farla entrare dalla posta, applicare gli eventi dei
// thread, riportare in Inbox le voci di Un giorno alla loro data. Le regole sono nel dominio
// (inbox.ts, deleghe.ts); qui come si applicano.

import { and, eq, inArray, isNotNull, lte, sql } from 'drizzle-orm';
import {
  eLaPersona, inUnGiorno, ordineConNuovoPasso, rispostaArrivata, schedaAttiva, titoloDellaVoce,
  type AttivitaCreata, type Data, type FontePosta, type VoceInbox,
} from '@todo/dominio';
import type { Esecutore } from '../db/client';
import * as schema from '../db/schema';
import { tocca } from './ambiente';
import { daRigaAttivita, daRigaPersona, daRigaScheda } from './dati';
import { conflitto } from './richiesta';
import { progettoPer } from '../routes/progetti';

export interface SceltaAccetta {
  /** `undefined`: la scheda proposta. `null`: attività sciolta. */
  schedaId?: string | null;
  /** Per un'attività sciolta o una scheda nuova. `undefined`: l'Area proposta. `null`: nessuna. */
  areaId?: string | null;
  /**
   * Per un'attività sciolta o una scheda nuova (3 dicembre 2026). `undefined`: per una voce di una
   * riunione, il progetto della riunione se sta nella stessa Area. `null`: nessuno.
   */
  progettoId?: string | null;
  /** «+ Nuova attività» (3 dicembre 2026): la scheda nasce con l'attività, nell'Area e nel progetto scelti. */
  nuovaScheda?: { titolo: string; colore: string };
  titolo?: string;
  pianificataIl?: Data | null;
  scadenza?: Data | null;
  /** Accettata in Un giorno. */
  unGiorno?: boolean;
}

/**
 * Accetta una voce («Crea l'attività» in Inbox): crea l'attività (con il collegamento al thread, se è
 * una mail), segna la voce smistata e dice dove è finita l'attività. Per le voci tornate da Un giorno
 * rimette fra le attive quello che è tornato, e non c'è un'attività nuova: `null`.
 */
export async function accettaVoce(db: Esecutore, voce: VoceInbox, scelta: SceltaAccetta, oggi: Data, adesso: Date): Promise<AttivitaCreata | null> {
  if (voce.stato !== 'da_smistare') throw conflitto('La voce è già stata smistata.');
  if (voce.rientro) {
    await riattivaRientro(db, voce.rientro, scelta.unGiorno ?? false);
    await db.update(schema.inboxVoci).set({ stato: 'smistata', aggiornataAt: sql`now()` }).where(eq(schema.inboxVoci.id, voce.id));
    return null;
  }

  // La scheda: quella scelta, o la proposta se lavora ancora; altrimenti l'attività resta sciolta.
  // Con una scheda nuova, la scheda nasce più sotto, nell'Area e nel progetto scelti.
  let schedaId = scelta.nuovaScheda ? null : scelta.schedaId === undefined ? voce.propostaSchedaId : scelta.schedaId;
  let scheda = null;
  if (schedaId) {
    const [r] = await db.select().from(schema.schede).where(eq(schema.schede.id, schedaId));
    scheda = r ? daRigaScheda(r) : null;
    if (!scheda || !schedaAttiva(scheda) || scheda.contesto !== voce.contesto) {
      if (scelta.schedaId) throw conflitto('L\'attività scelta non è fra quelle attive di questo contesto.');
      schedaId = null;
      scheda = null;
    }
  }
  // L'Area conta solo per un'attività sciolta: quella scelta, oppure la proposta.
  let area: { id: string; nome: string } | null = null;
  const areaId = schedaId ? null : (scelta.areaId === undefined ? voce.propostaAreaId : scelta.areaId);
  if (areaId) {
    const [r] = await db.select().from(schema.aree).where(and(eq(schema.aree.id, areaId), eq(schema.aree.contesto, voce.contesto)));
    if (!r && scelta.areaId) throw conflitto('L\'Area scelta non è fra quelle di questo contesto.');
    area = r ? { id: r.id, nome: r.nome } : null;
  }
  // Il progetto di un'attività sciolta o di una scheda nuova: quello scelto, che deve essere un progetto
  // attivo della stessa Area. Senza scelta, un'attività nata da una riunione, nell'Area della riunione,
  // sta nel suo progetto (se è attivo): le cose decise al SAL del Progetto Gaia restano nel Progetto Gaia.
  let progetto: { id: string; nome: string } | null = null;
  if (!schedaId && scelta.progettoId) {
    const p = await progettoPer(db, scelta.progettoId, voce.contesto, area?.id ?? null);
    progetto = { id: p.id, nome: p.nome };
  } else if (!schedaId && scelta.progettoId === undefined && area && voce.riunioneId) {
    const [r] = await db.select({ areaId: schema.riunioni.areaId, progettoId: schema.riunioni.progettoId, stato: schema.progetti.stato, nome: schema.progetti.nome })
      .from(schema.riunioni).leftJoin(schema.progetti, eq(schema.progetti.id, schema.riunioni.progettoId))
      .where(eq(schema.riunioni.id, voce.riunioneId));
    if (r && r.areaId === area.id && r.progettoId && r.stato === 'attivo') progetto = { id: r.progettoId, nome: r.nome! };
  }
  // «+ Nuova attività»: la scheda nasce qui, e l'attività ci entra come primo passo.
  if (scelta.nuovaScheda) {
    const [s] = await db.insert(schema.schede).values({
      contesto: voce.contesto, titolo: scelta.nuovaScheda.titolo, colore: scelta.nuovaScheda.colore,
      areaId: area?.id ?? null, progettoId: progetto?.id ?? null, toccataAt: adesso, creataAt: adesso,
    }).returning();
    schedaId = s.id;
    scheda = daRigaScheda(s);
  }
  const progettoId = schedaId ? null : (progetto?.id ?? null);
  const pianificataIl = scelta.pianificataIl === undefined ? (voce.propostaPianificata ?? oggi) : scelta.pianificataIl;
  const titolo = (scelta.titolo ?? '').trim() || titoloDellaVoce(voce);
  const valori: typeof schema.attivita.$inferInsert = {
    contesto: voce.contesto,
    titolo,
    schedaId,
    // Un task dentro un'attività non ha Area né progetto: li prende dall'attività.
    areaId: schedaId ? null : (area?.id ?? null),
    progettoId,
    riunioneId: voce.riunioneId,
    pianificataIl,
    scadenza: scelta.scadenza === undefined ? voce.propostaScadenza : scelta.scadenza,
    origine: voce.fonte === 'riguarda' ? 'manuale' : voce.fonte,
    tipoPosta: voce.tipo,
    postaRicevutaAt: voce.dataMail ? new Date(voce.dataMail) : null,
    creataAt: adesso,
  };
  if (scelta.unGiorno) Object.assign(valori, inUnGiorno(null));

  const [nuova] = await db.insert(schema.attivita).values(valori).returning({ id: schema.attivita.id });
  if (schedaId) {
    // In una scheda: per oggi entra come prossimo passo (come l'aggiunta rapida), altrimenti in coda.
    const passi = (await db.select().from(schema.attivita).where(eq(schema.attivita.schedaId, schedaId)))
      .filter((r) => r.id !== nuova.id)
      .map((r) => ({ id: r.id, stato: r.stato, ordine: r.ordine, creataAt: r.creataAt.toISOString() }));
    const posizione = !scelta.unGiorno && pianificataIl !== null && pianificataIl <= oggi ? 'prossima' : 'in-coda';
    for (const [i, id] of ordineConNuovoPasso(passi, nuova.id, posizione).entries()) {
      await db.update(schema.attivita).set({ ordine: i }).where(eq(schema.attivita.id, id));
    }
    await tocca(db, schedaId, adesso);
  }
  if (voce.fonte === 'outlook' || voce.fonte === 'gmail') {
    await db.insert(schema.collegamentiPosta).values({
      attivitaId: nuova.id, fonte: voce.fonte, messageId: voce.messageId, threadId: voce.threadId, riferimento: voce.riferimento,
    });
  }
  await db.update(schema.inboxVoci).set({ stato: 'smistata', attivitaId: nuova.id, aggiornataAt: sql`now()` }).where(eq(schema.inboxVoci.id, voce.id));
  const unGiorno = scelta.unGiorno ?? false;
  const schedaNuova = scelta.nuovaScheda !== undefined;
  return {
    id: nuova.id, titolo, scheda: scheda?.titolo ?? null, schedaId, schedaNuova,
    // L'Area e il progetto valgono per un'attività sciolta e per la scheda appena nata.
    area: !schedaId || schedaNuova ? (area?.nome ?? null) : null,
    progetto: !schedaId || schedaNuova ? (progetto?.nome ?? null) : null,
    pianificataIl: unGiorno ? null : pianificataIl, unGiorno,
  };
}

/** Una voce tornata da Un giorno: si rimette fra le attive, o resta in Un giorno senza data. */
async function riattivaRientro(db: Esecutore, rientro: NonNullable<VoceInbox['rientro']>, restaInUnGiorno: boolean): Promise<void> {
  if (rientro.tipo === 'scheda') {
    const stato = restaInUnGiorno ? 'un_giorno' : 'attiva';
    await db.update(schema.schede).set({ stato, riguardaIl: null, aggiornataAt: sql`now()` })
      .where(and(eq(schema.schede.id, rientro.id), inArray(schema.schede.stato, ['un_giorno', 'attiva', 'in_corso'])));
    return;
  }
  const stato = restaInUnGiorno ? 'un_giorno' : 'aperta';
  await db.update(schema.attivita).set({ stato, riguardaIl: null, aggiornataAt: sql`now()` })
    .where(and(eq(schema.attivita.id, rientro.id), inArray(schema.attivita.stato, ['un_giorno', 'aperta'])));
}

/** «Scarta» su una voce tornata da Un giorno: l'attività si scarta, la scheda si chiude scartando le aperte. */
export async function scartaRientro(db: Esecutore, rientro: NonNullable<VoceInbox['rientro']>, adesso: Date): Promise<void> {
  if (rientro.tipo === 'attivita') {
    await db.update(schema.attivita).set({ stato: 'scartata', riguardaIl: null, aggiornataAt: sql`now()` })
      .where(and(eq(schema.attivita.id, rientro.id), inArray(schema.attivita.stato, ['un_giorno', 'aperta'])));
    return;
  }
  await db.update(schema.attivita).set({ stato: 'scartata', aggiornataAt: sql`now()` })
    .where(and(eq(schema.attivita.schedaId, rientro.id), inArray(schema.attivita.stato, ['aperta', 'un_giorno'])));
  await db.update(schema.schede).set({ stato: 'chiusa', chiusaAt: adesso, riguardaIl: null, aggiornataAt: sql`now()` })
    .where(eq(schema.schede.id, rientro.id));
}

/**
 * Le voci di Un giorno arrivate alla loro data «riguarda il» tornano in Inbox, una volta: la data
 * si toglie dall'elemento, che resta in Un giorno finché non si decide. Restituisce quante.
 */
export async function riportaInInbox(db: Esecutore, oggi: Data): Promise<number> {
  const attivita = await db.select().from(schema.attivita)
    .where(and(eq(schema.attivita.stato, 'un_giorno'), isNotNull(schema.attivita.riguardaIl), lte(schema.attivita.riguardaIl, oggi)));
  const schede = await db.select().from(schema.schede)
    .where(and(eq(schema.schede.stato, 'un_giorno'), isNotNull(schema.schede.riguardaIl), lte(schema.schede.riguardaIl, oggi)));
  for (const a of attivita) {
    await db.insert(schema.inboxVoci).values({
      contesto: a.contesto, fonte: 'riguarda', richiestaTestuale: a.titolo, oggetto: 'Da Un giorno', rientroTipo: 'attivita', rientroId: a.id,
      propostaSchedaId: a.schedaId, propostaAreaId: a.areaId,
    });
    await db.update(schema.attivita).set({ riguardaIl: null }).where(eq(schema.attivita.id, a.id));
  }
  for (const s of schede) {
    await db.insert(schema.inboxVoci).values({
      contesto: s.contesto, fonte: 'riguarda', richiestaTestuale: s.titolo, oggetto: 'Attività da Un giorno', rientroTipo: 'scheda', rientroId: s.id,
      propostaSchedaId: s.id, propostaAreaId: s.areaId,
    });
    await db.update(schema.schede).set({ riguardaIl: null }).where(eq(schema.schede.id, s.id));
  }
  return attivita.length + schede.length;
}

/** Registra che il giro della posta di una fonte è passato adesso. */
export async function segnaGiroPosta(db: Esecutore, fonte: FontePosta, adesso: Date): Promise<void> {
  await db.insert(schema.giriPosta).values({ fonte, ultimoAt: adesso })
    .onConflictDoUpdate({ target: schema.giriPosta.fonte, set: { ultimoAt: adesso } });
}

export interface EventoThread {
  tipo: 'risposta_inviata' | 'risposta_ricevuta';
  fonte: FontePosta;
  threadId: string;
  mittente?: { nome?: string | null; email?: string | null };
  data?: string;
  oggetto?: string | null;
  testo?: string | null;
}

/**
 * Un evento su un thread di posta:
 * - `risposta_inviata` (Fabrizio ha risposto): le attività «da rispondere» collegate al thread si
 *   segnano fatte, e le voci «da rispondere» ancora in Inbox si smistano da sole;
 * - `risposta_ricevuta` (ha scritto qualcuno): le deleghe collegate al thread, se chi scrive è la
 *   persona della delega, si segnano «risposta arrivata», con il testo riportato.
 */
export async function applicaEvento(db: Esecutore, e: EventoThread, oggi: Data, adesso: Date): Promise<{ chiuse: number; risposte: number }> {
  const collegate = await db.select({ attivitaId: schema.collegamentiPosta.attivitaId }).from(schema.collegamentiPosta)
    .where(and(eq(schema.collegamentiPosta.fonte, e.fonte), eq(schema.collegamentiPosta.threadId, e.threadId)));
  const ids = [...new Set(collegate.map((c) => c.attivitaId))];
  const righe = ids.length
    ? (await db.select().from(schema.attivita).where(and(inArray(schema.attivita.id, ids), eq(schema.attivita.stato, 'aperta')))).map(daRigaAttivita)
    : [];
  let chiuse = 0;
  let risposte = 0;
  if (e.tipo === 'risposta_inviata') {
    for (const a of righe.filter((x) => x.tipoPosta === 'da_rispondere' && x.personaId === null)) {
      await db.update(schema.attivita).set({ stato: 'fatta', fattaAt: adesso, primaDiTutto: null, primaDiTuttoIl: null, aggiornataAt: sql`now()` })
        .where(eq(schema.attivita.id, a.id));
      await tocca(db, a.schedaId, adesso);
      chiuse++;
    }
    const voci = await db.update(schema.inboxVoci).set({ stato: 'smistata', aggiornataAt: sql`now()` })
      .where(and(eq(schema.inboxVoci.fonte, e.fonte), eq(schema.inboxVoci.threadId, e.threadId), eq(schema.inboxVoci.stato, 'da_smistare'), eq(schema.inboxVoci.tipo, 'da_rispondere')))
      .returning({ id: schema.inboxVoci.id });
    chiuse += voci.length;
    return { chiuse, risposte };
  }
  const istante = e.data ? new Date(e.data) : adesso;
  for (const a of righe.filter((x) => x.personaId !== null)) {
    const [p] = await db.select().from(schema.persone).where(eq(schema.persone.id, a.personaId!));
    if (!p) continue;
    const persona = daRigaPersona(p);
    const { stessa, impara } = eLaPersona(persona, e.mittente ?? {});
    if (!stessa) continue;
    if (impara) await db.update(schema.persone).set({ email: [...persona.email, impara] }).where(eq(schema.persone.id, persona.id));
    const r = rispostaArrivata(a, istante.toISOString(), oggi);
    await db.update(schema.attivita).set({
      rispostaArrivataAt: istante, sollecitoIl: r.sollecitoIl, ...(r.ora === null ? { ora: null, durataMin: null } : {}),
      rispostaDa: e.mittente?.nome?.trim() || persona.nome, rispostaOggetto: e.oggetto ?? null, rispostaTesto: e.testo ?? null,
      aggiornataAt: sql`now()`,
    }).where(eq(schema.attivita.id, a.id));
    await tocca(db, a.schedaId, adesso);
    risposte++;
  }
  return { chiuse, risposte };
}
