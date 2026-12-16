// Una voce di posta: si legge dal corpo di una richiesta e si inserisce in Inbox. La usano il giro
// della posta (`POST /ingresso/posta`) e il pulsante «Invia a Varde» di Outlook (`POST /outlook/voce`),
// con le stesse regole: Message-ID e thread nella forma unica del dominio, una mail entra una volta
// sola per fonte.
//
// Qui c'è anche la voce che manda Claude (`POST /ingresso/claude`): una cosa da fare trovata in una
// trascrizione, in una nota vocale o in una riunione. Non è una mail: al posto del Message-ID ha una
// `chiave` scelta da Claude, che la fa entrare una volta sola.

import { and, eq, inArray, sql } from 'drizzle-orm';
import {
  contestoDellaFonte, normalizzaMessageId, normalizzaThreadId, TIPI_POSTA, type Contesto, type EsitoOutlook, type FontePosta, type TipoPosta,
} from '@todo/dominio';
import type { Esecutore } from '../db/client';
import * as schema from '../db/schema';
import { areaPerNome } from '../routes/aree';
import { contestoDa, corpo, dataFacoltativa, nonValido, testoFacoltativo, testoObbligatorio } from './richiesta';

export type NuovaVocePosta = typeof schema.inboxVoci.$inferInsert & { fonte: FontePosta; messageId: string };
export type NuovaVoceClaude = typeof schema.inboxVoci.$inferInsert & { fonte: 'claude'; messageId: string };

/** Il mittente: «Nome <email>», un indirizzo, oppure `{nome, email}`. */
export function mittenteDa(v: unknown): { nome: string | null; email: string | null } {
  if (v && typeof v === 'object') {
    const m = v as { nome?: unknown; email?: unknown };
    return { nome: typeof m.nome === 'string' ? m.nome.trim() || null : null, email: typeof m.email === 'string' ? m.email.trim().toLowerCase() || null : null };
  }
  if (typeof v !== 'string' || !v.trim()) return { nome: null, email: null };
  const t = v.trim();
  const conNome = /^(.*?)\s*<([^>]+)>$/.exec(t);
  if (conNome) return { nome: conNome[1].replace(/^"|"$/g, '').trim() || null, email: conNome[2].trim().toLowerCase() };
  return t.includes('@') ? { nome: null, email: t.toLowerCase() } : { nome: t, email: null };
}

export function istanteDa(v: unknown, campo: string): Date | null {
  if (v === undefined || v === null || v === '') return null;
  const d = new Date(String(v));
  if (Number.isNaN(d.getTime())) throw nonValido(`${campo}: serve un istante ISO, per esempio 2026-11-17T09:15:00+01:00.`);
  return d;
}

/** Il thread nella forma unica, o null se manca. */
export function threadIdDa(v: unknown, campo: string): string | null {
  const t = testoFacoltativo(v, campo, 500);
  return t ? normalizzaThreadId(t) : null;
}

/**
 * Legge e controlla una voce di posta. `campo` dà il nome del campo nei messaggi d'errore («Voce 2,
 * richiesta»). La scheda proposta si cerca per id o per titolo fra quelle che lavorano nel contesto.
 */
export async function vocePostaDa(
  tx: Esecutore, v: Record<string, unknown>, fonte: FontePosta, campo: (nome: string) => string, adesso: Date,
): Promise<NuovaVocePosta> {
  const contesto = contestoDellaFonte(fonte);
  const messageId = normalizzaMessageId(testoObbligatorio(v.messageId, campo('messageId'), 500));
  if (!messageId || messageId === '<>') throw nonValido(`${campo('messageId')}: il testo è obbligatorio.`);
  const mittente = mittenteDa(v.mittente);
  return {
    contesto, fonte, messageId, richiestaTestuale: testoObbligatorio(v.richiesta, campo('richiesta'), 5000), tipo: tipoDa(v.tipo, campo),
    threadId: threadIdDa(v.threadId, campo('threadId')),
    mittenteNome: mittente.nome, mittenteEmail: mittente.email,
    dataMail: istanteDa(v.data, campo('data')),
    oggetto: testoFacoltativo(v.oggetto, campo('oggetto'), 500) ?? null,
    riferimento: testoFacoltativo(v.riferimento, campo('riferimento'), 2000) ?? null,
    casella: testoFacoltativo(v.casella, campo('casella'), 320)?.toLowerCase() ?? null,
    // Perché il giro la manda, in una riga (la rete di sicurezza della posta, 27 novembre 2026).
    motivo: testoFacoltativo(v.motivo, campo('motivo'), 300) ?? null,
    ...(await propostaDa(tx, v.proposta, contesto, campo)),
    creataAt: adesso,
  };
}

function tipoDa(v: unknown, campo: (nome: string) => string): TipoPosta | null {
  if (v === undefined || v === null) return null;
  if (!TIPI_POSTA.includes(v as TipoPosta)) throw nonValido(`${campo('tipo')}: «da_fare» o «da_rispondere».`);
  return v as TipoPosta;
}

/**
 * La proposta di una voce: la scheda (per id o per titolo fra quelle che lavorano nel contesto),
 * l'Area per nome (un nome nuovo la crea), il titolo, la scadenza e il giorno.
 */
async function propostaDa(tx: Esecutore, valore: unknown, contesto: Contesto, campo: (nome: string) => string) {
  const p = corpo(valore ?? {});
  let propostaSchedaId: string | null = null;
  // `attivita` è il nome nuovo (gerarchia, 1° dicembre 2026); `scheda` resta come sinonimo fino al
  // 31 gennaio 2027 (docs/api-ingresso.md).
  const nome = p.attivita ?? p.scheda;
  if (typeof nome === 'string' && nome.trim()) {
    const righe = await tx.select().from(schema.schede)
      .where(and(eq(schema.schede.contesto, contesto), inArray(schema.schede.stato, ['in_corso', 'attiva'])));
    const cercata = nome.trim().toLowerCase();
    propostaSchedaId = righe.find((s) => s.id === nome || s.titolo.trim().toLowerCase() === cercata)?.id ?? null;
  }
  const nomeArea = testoFacoltativo(p.area, campo('proposta.area'), 80);
  return {
    propostaSchedaId,
    propostaAreaId: nomeArea ? await areaPerNome(tx, contesto, nomeArea) : null,
    propostaTitolo: testoFacoltativo(p.titolo, campo('proposta.titolo'), 300) ?? null,
    propostaScadenza: dataFacoltativa(p.scadenza, campo('proposta.scadenza')) ?? null,
    propostaPianificata: dataFacoltativa(p.pianificata, campo('proposta.pianificata')) ?? null,
  };
}

/**
 * Legge e controlla una voce di Claude. Il contesto lo sceglie Claude. `chiave` identifica la cosa da
 * fare (per esempio il nome del file della trascrizione e un numero) e finisce nella colonna del
 * Message-ID: la stessa chiave rimandata è un doppione. `da` è chi l'ha chiesta, `oggetto` da dove
 * viene (la riunione, la nota), `riferimento` il file o il link della trascrizione.
 */
export async function voceClaudeDa(
  tx: Esecutore, v: Record<string, unknown>, campo: (nome: string) => string, adesso: Date,
): Promise<NuovaVoceClaude> {
  const contesto = contestoDa(v.contesto);
  const chiave = testoObbligatorio(v.chiave, campo('chiave'), 300);
  const da = mittenteDa(v.da);
  return {
    contesto, fonte: 'claude', messageId: chiave, richiestaTestuale: testoObbligatorio(v.richiesta, campo('richiesta'), 5000),
    tipo: tipoDa(v.tipo, campo) ?? 'da_fare',
    mittenteNome: da.nome, mittenteEmail: da.email,
    dataMail: istanteDa(v.data, campo('data')),
    oggetto: testoFacoltativo(v.oggetto, campo('oggetto'), 500) ?? null,
    riferimento: testoFacoltativo(v.riferimento, campo('riferimento'), 2000) ?? null,
    ...(await propostaDa(tx, v.proposta, contesto, campo)),
    creataAt: adesso,
  };
}

/** Inserisce la voce. Se c'è già (stessa fonte e Message-ID, o chiave) non succede niente: id null. */
export async function inserisciVocePosta(tx: Esecutore, voce: NuovaVocePosta | NuovaVoceClaude): Promise<string | null> {
  const [nuova] = await tx.insert(schema.inboxVoci).values(voce)
    .onConflictDoNothing({ target: [schema.inboxVoci.fonte, schema.inboxVoci.messageId] })
    .returning({ id: schema.inboxVoci.id });
  return nuova?.id ?? null;
}

/**
 * L'invio dal pulsante di Outlook. Una mail nuova entra in Inbox. Una mail che c'è già resta com'è
 * («doppione»), tranne una scartata: Fabrizio l'aveva tolta dall'Inbox e adesso la manda di
 * proposito, quindi torna da smistare, con i dati del pannello e in cima alle voci.
 */
export async function inviaDaOutlook(tx: Esecutore, voce: NuovaVocePosta, adesso: Date): Promise<EsitoOutlook> {
  const id = await inserisciVocePosta(tx, voce);
  if (id) return { esito: 'creata', id };
  const [c] = await tx.select({ id: schema.inboxVoci.id, stato: schema.inboxVoci.stato }).from(schema.inboxVoci)
    .where(and(eq(schema.inboxVoci.fonte, voce.fonte), eq(schema.inboxVoci.messageId, voce.messageId)));
  if (c.stato !== 'scartata') return { esito: 'doppione', id: c.id, stato: c.stato };
  const { fonte: _f, messageId: _m, contesto: _c, ...dati } = voce;
  await tx.update(schema.inboxVoci).set({ ...dati, stato: 'da_smistare', attivitaId: null, creataAt: adesso, aggiornataAt: sql`now()` })
    .where(eq(schema.inboxVoci.id, c.id));
  return { esito: 'riaperta', id: c.id };
}
