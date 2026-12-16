// L'Inbox (analisi funzionale, «Inbox» e «Posta»): le voci da smistare, in ordine di arrivo.
//
// Una voce arriva dal giro della posta (Outlook nel Lavoro, Gmail nel Personale), da un appunto
// veloce, da Claude (cose da fare trovate in trascrizioni, note vocali, riunioni: `POST
// /ingresso/claude`, anche come cose da fare di una riunione: `POST /ingresso/riunione`), oppure da
// Un giorno, quando arriva la data «riguarda il». Riporta la richiesta
// testuale, mai parafrasata, e una proposta: scheda (o Area), titolo, scadenza. Accettare crea
// l'attività con il collegamento al thread della mail.

import type { Data } from './calendario';
import type { Contesto } from './contesto';

export const FONTI_VOCE = ['outlook', 'gmail', 'appunto', 'riguarda', 'claude'] as const;
export type FonteVoce = (typeof FONTI_VOCE)[number];

export const FONTI_POSTA = ['outlook', 'gmail'] as const;
export type FontePosta = (typeof FONTI_POSTA)[number];

export const TIPI_POSTA = ['da_fare', 'da_rispondere'] as const;
export type TipoPosta = (typeof TIPI_POSTA)[number];

export const STATI_VOCE = ['da_smistare', 'smistata', 'scartata'] as const;
export type StatoVoce = (typeof STATI_VOCE)[number];

export interface VoceInbox {
  id: string;
  contesto: Contesto;
  fonte: FonteVoce;
  messageId: string | null;
  threadId: string | null;
  mittenteNome: string | null;
  mittenteEmail: string | null;
  /** Istante ISO della mail, o dell'appunto. */
  dataMail: string | null;
  oggetto: string | null;
  /** La richiesta, riportata testualmente. */
  richiesta: string;
  tipo: TipoPosta | null;
  propostaSchedaId: string | null;
  propostaAreaId: string | null;
  propostaTitolo: string | null;
  propostaScadenza: Data | null;
  propostaPianificata: Data | null;
  /** Il percorso del file della mail, il link di Gmail o quello di Outlook sul web. */
  riferimento: string | null;
  /** L'indirizzo della casella di Outlook in cui era la mail, per il link all'app Outlook. */
  casella: string | null;
  stato: StatoVoce;
  /** Per le voci tornate da Un giorno: che cosa è tornato. */
  rientro: { tipo: 'scheda' | 'attivita'; id: string } | null;
  /** Per gli appunti: da dove («iPhone», «Mac»). */
  dispositivo: string | null;
  /** La riunione da cui viene la voce: le voci della stessa riunione stanno insieme in Inbox. */
  riunioneId: string | null;
  /** Perché il giro della posta manda la voce («Ti chiede una risposta da due giorni lavorativi»). */
  motivo: string | null;
  /** Istante ISO. */
  creataAt: string;
}

/** La posta decide il contesto da sola: Outlook è sempre Lavoro, Gmail è sempre Personale. */
export function contestoDellaFonte(fonte: FontePosta): Contesto {
  return fonte === 'outlook' ? 'lavoro' : 'personale';
}

/** La fonte della posta di un contesto, per «ultimo giro della posta alle HH:MM». */
export function fonteDelContesto(contesto: Contesto): FontePosta {
  return contesto === 'lavoro' ? 'outlook' : 'gmail';
}

/** Il titolo dell'attività che nasce da una voce: quello proposto, o l'oggetto, o la richiesta accorciata. */
export function titoloDellaVoce(v: Pick<VoceInbox, 'propostaTitolo' | 'oggetto' | 'richiesta'>): string {
  const testo = (v.propostaTitolo ?? '').trim() || (v.oggetto ?? '').trim() || v.richiesta.trim();
  return testo.length > 200 ? `${testo.slice(0, 197)}…` : testo;
}

/** Le voci da smistare, in ordine di arrivo: prima le più vecchie. */
export function vociDaSmistare<T extends Pick<VoceInbox, 'stato' | 'creataAt' | 'dataMail'>>(voci: readonly T[]): T[] {
  return voci
    .filter((v) => v.stato === 'da_smistare')
    .sort((a, b) => a.creataAt.localeCompare(b.creataAt) || (a.dataMail ?? '').localeCompare(b.dataMail ?? ''));
}

/**
 * Le voci da smistare come le mostra l'Inbox: quelle nate dalla stessa riunione stanno insieme, in un
 * gruppo che prende il posto della sua voce più vecchia. Le voci senza riunione restano da sole. Le
 * voci arrivano già nell'ordine dell'Inbox (`vociDaSmistare`). Quando l'ultima voce di un gruppo è
 * smistata, il gruppo non c'è più.
 */
export function gruppiInbox<T extends Pick<VoceInbox, 'riunioneId'>>(voci: readonly T[]): Array<{ riunioneId: string | null; voci: T[] }> {
  const gruppi: Array<{ riunioneId: string | null; voci: T[] }> = [];
  const perRiunione = new Map<string, { riunioneId: string | null; voci: T[] }>();
  for (const v of voci) {
    if (!v.riunioneId) {
      gruppi.push({ riunioneId: null, voci: [v] });
      continue;
    }
    let g = perRiunione.get(v.riunioneId);
    if (!g) {
      g = { riunioneId: v.riunioneId, voci: [] };
      perRiunione.set(v.riunioneId, g);
      gruppi.push(g);
    }
    g.voci.push(v);
  }
  return gruppi;
}

/** L'indirizzo è uno di quelli della persona? Senza badare alle maiuscole. */
export function emailDi(persona: { email: readonly string[] }, email: string | null | undefined): boolean {
  if (!email) return false;
  const e = email.trim().toLowerCase();
  return persona.email.some((x) => x.toLowerCase() === e);
}

/**
 * Chi ha scritto nel thread è la persona della delega? Con un indirizzo noto vale l'indirizzo.
 * Senza indirizzi noti vale il nome, e l'indirizzo si impara.
 */
export function eLaPersona(
  persona: { nome: string; email: readonly string[] },
  mittente: { nome?: string | null; email?: string | null },
): { stessa: boolean; impara: string | null } {
  if (persona.email.length) return { stessa: emailDi(persona, mittente.email), impara: null };
  const stessoNome = Boolean(mittente.nome) && persona.nome.trim().toLowerCase() === mittente.nome!.trim().toLowerCase();
  return { stessa: stessoNome, impara: stessoNome && mittente.email ? mittente.email.trim().toLowerCase() : null };
}
