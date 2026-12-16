// La posta che entra in Varde: dal giro programmato e dal pulsante «Invia a Varde» di Outlook
// (docs/componente-outlook.md).
//
// Due canali portano la stessa mail, e la mail deve entrare una volta sola. Per questo gli
// identificativi si riscrivono in una forma unica prima di salvarli e di confrontarli:
//
// - il Message-ID sta sempre fra parentesi angolari, senza spazi ai lati. Power Automate, l'intestazione
//   del file .eml e Office.js possono scriverlo con le parentesi o senza;
// - gli id di Exchange (la conversazione, la mail) stanno sempre nella forma «REST», quella di Graph e
//   di Power Automate. Office.js su Mac e sul web può darli nella forma «EWS», che cambia solo due
//   caratteri: `/` diventa `-` e `+` diventa `_`. La conversione è quella di `convertToRestId`.

import type { Data } from './calendario';
import type { StatoVoce, TipoPosta } from './inbox';

/** Un Message-ID nella forma unica: `<…@…>`. Un identificativo senza `@` (Gmail) resta com'è. */
export function normalizzaMessageId(v: string): string {
  const t = v.trim();
  if (!t.includes('@')) return t;
  return `<${t.replace(/^<+/, '').replace(/>+$/, '').trim()}>`;
}

/** Un id di Exchange nella forma REST. Su un id già REST, o di Gmail, non cambia niente. */
export function inFormaRest(id: string): string {
  return id.trim().replace(/\//g, '-').replace(/\+/g, '_');
}

/** Il thread di una mail nella forma unica: per Outlook il `conversationId` in forma REST. */
export function normalizzaThreadId(v: string): string {
  return inFormaRest(v);
}

/** Il link che riapre una mail in Outlook sul web: lo stesso che Graph chiama `webLink`. */
export function linkOutlookWeb(idRest: string): string {
  return `https://outlook.office365.com/owa/?ItemID=${encodeURIComponent(idRest)}&exvsurl=1&viewmodel=ReadMessageItem`;
}

/** L'id REST della mail, letto dal link di Outlook sul web. `null` se il riferimento è un altro. */
export function idDaLinkOutlook(riferimento: string): string | null {
  if (!/^https:\/\/outlook\.(office365|office)\.com\//.test(riferimento)) return null;
  const m = /[?&]ItemID=([^&#]+)/.exec(riferimento);
  if (!m) return null;
  try {
    return inFormaRest(decodeURIComponent(m[1]));
  } catch {
    return null;
  }
}

/**
 * Il link che apre la mail nell'app Outlook per iPhone: l'id della mail in forma REST e, se si
 * conosce, l'indirizzo della casella, così l'app sa in quale account cercarla. È il formato che il
 * codice comune delle app di Microsoft usa per aprire una mail. Outlook per Mac non lo accetta
 * («Percorso sconosciuto nell'URL»): lì Varde apre Outlook sul web (docs/componente-outlook.md).
 * `null` se il riferimento non è di Outlook.
 */
export function linkAppOutlook(riferimento: string, casella?: string | null): string | null {
  const id = idDaLinkOutlook(riferimento);
  if (!id) return null;
  return `ms-outlook://emails/message/${id}${casella ? `?account=${encodeURI(casella)}` : ''}`;
}

/** Quanto testo della mail entra nella richiesta, al massimo: Fabrizio poi lo accorcia. */
export const LUNGHEZZA_RICHIESTA = 600;

const SEPARATORE = /^\s*_{8,}\s*$/;
const MESSAGGIO_ORIGINALE = /^\s*-{2,}\s*(original message|messaggio originale|message d'origine|ursprüngliche nachricht)\s*-{2,}\s*$/i;
const INTESTAZIONE_DA = /^\s*\*?(da|from|de|von)\s*:\*?\s*\S/i;
const INTESTAZIONE_ALTRA = /^\s*\*?(inviato|data|sent|date|enviado|gesendet|a|to|oggetto|subject|cc)\s*:/i;
const HA_SCRITTO = /(ha scritto|wrote|a écrit|schrieb)\s*:\s*$/i;
const APRE_HA_SCRITTO = /^\s*(il|on|le|am)\b/i;

/** Dove comincia la parte citata delle risposte precedenti, o -1 se non si riconosce. */
function inizioCitazione(righe: string[]): number {
  for (let i = 0; i < righe.length; i++) {
    const r = righe[i];
    if (SEPARATORE.test(r) || MESSAGGIO_ORIGINALE.test(r) || /^\s*>/.test(r)) return i;
    // «Da: … / Inviato: … / A: … / Oggetto: …»: l'intestazione della mail citata da Outlook.
    if (INTESTAZIONE_DA.test(r) && righe.slice(i + 1, i + 5).some((x) => INTESTAZIONE_ALTRA.test(x))) return i;
    // «Il giorno lun 16 nov 2026 … ha scritto:», anche spezzato su due righe.
    if (HA_SCRITTO.test(r)) {
      if (APRE_HA_SCRITTO.test(r)) return i;
      if (i > 0 && APRE_HA_SCRITTO.test(righe[i - 1])) return i - 1;
    }
  }
  return -1;
}

/**
 * La base della richiesta: l'inizio del testo della mail, senza la parte citata delle risposte
 * precedenti quando si riconosce, con gli spazi in ordine e tagliato a `massimo` caratteri.
 */
export function richiestaDaCorpo(testo: string, massimo = LUNGHEZZA_RICHIESTA): string {
  let righe = testo.replace(/\r\n?/g, '\n').replace(/ /g, ' ').split('\n').map((r) => r.replace(/[ \t]+$/, ''));
  const fine = inizioCitazione(righe);
  if (fine >= 0) righe = righe.slice(0, fine);
  const pulito = righe.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  if (pulito.length <= massimo) return pulito;
  const tagliato = pulito.slice(0, massimo);
  const spazio = tagliato.search(/\s\S*$/);
  return `${(spazio > massimo * 0.6 ? tagliato.slice(0, spazio) : tagliato).trimEnd()}…`;
}

/** Quello che il pannello legge dalla mail aperta in Outlook. */
export interface MailOutlook {
  /** `internetMessageId`. */
  messageId: string;
  /** `conversationId`. */
  threadId: string | null;
  mittente: { nome: string | null; email: string | null } | null;
  /** Istante ISO. */
  data: string | null;
  oggetto: string;
  /** L'id della mail in forma REST, per il link che la riapre. */
  idRest: string | null;
  /** L'indirizzo della casella in cui è aperta la mail: serve al link per l'app Outlook. */
  casella: string | null;
}

/** Quello che Fabrizio sceglie nel pannello. */
export interface SceltePannello {
  tipo: TipoPosta;
  titolo: string;
  richiesta: string;
  /** `null`: attività sciolta. */
  schedaId: string | null;
  scadenza: Data | null;
}

/** Il corpo di `POST /outlook/voce`: la mail e le scelte del pannello. */
export interface VoceDaOutlook {
  messageId: string;
  threadId?: string;
  mittente?: { nome: string | null; email: string | null };
  data?: string;
  oggetto?: string;
  tipo: TipoPosta;
  richiesta: string;
  proposta: { scheda?: string; titolo?: string; scadenza?: Data };
  riferimento?: string;
  casella?: string;
}

export function voceDaOutlook(mail: MailOutlook, scelte: SceltePannello): VoceDaOutlook {
  const titolo = scelte.titolo.trim();
  return {
    messageId: normalizzaMessageId(mail.messageId),
    ...(mail.threadId ? { threadId: normalizzaThreadId(mail.threadId) } : {}),
    ...(mail.mittente ? { mittente: mail.mittente } : {}),
    ...(mail.data ? { data: mail.data } : {}),
    ...(mail.oggetto.trim() ? { oggetto: mail.oggetto.trim() } : {}),
    tipo: scelte.tipo,
    richiesta: scelte.richiesta.trim(),
    proposta: {
      ...(scelte.schedaId ? { scheda: scelte.schedaId } : {}),
      ...(titolo ? { titolo } : {}),
      ...(scelte.scadenza ? { scadenza: scelte.scadenza } : {}),
    },
    ...(mail.idRest ? { riferimento: linkOutlookWeb(mail.idRest) } : {}),
    ...(mail.casella?.trim() ? { casella: mail.casella.trim() } : {}),
  };
}

/** Una scheda fra cui scegliere nel pannello (`GET /outlook/schede`). */
export interface SchedaOutlook {
  id: string;
  titolo: string;
  colore: string;
  stato: 'in_corso' | 'attiva';
}

/**
 * La risposta di `POST /outlook/voce`. Una mail nuova è «creata». Una mail già in Varde è un
 * «doppione», con lo stato della sua voce. Una mail che era stata scartata torna da smistare
 * («riaperta»).
 */
export type EsitoOutlook =
  | { esito: 'creata' | 'riaperta'; id: string }
  | { esito: 'doppione'; id: string; stato: StatoVoce };
