// Office.js, ridotto a quello che serve al pannello «Invia a Varde» (docs/componente-outlook.md).
//
// Office.js si carica dalla CDN di Microsoft in outlook/pannello.html. Nei test di montaggio un
// `Office` finto, messo su `window`, prende il suo posto: per questo i tipi sono scritti qui, con
// i soli campi usati, invece di prendere quelli completi di @types/office-js.

import { inFormaRest, type MailOutlook } from '@todo/dominio';

interface Risultato<T> {
  status: 'succeeded' | 'failed';
  value: T;
  error?: { message: string };
}

interface ElementoMail {
  itemId: string;
  internetMessageId: string;
  conversationId: string;
  subject: string;
  dateTimeCreated: Date;
  from: { displayName: string; emailAddress: string } | null;
  body: { getAsync(tipo: string, fatto: (r: Risultato<string>) => void): void };
}

export interface OfficeMinimo {
  onReady(): Promise<{ host: string | null; platform: string | null }>;
  context: {
    mailbox: {
      item: ElementoMail | null;
      convertToRestId?: (id: string, versione: string) => string;
      userProfile?: { emailAddress?: string };
    };
    roamingSettings: {
      get(nome: string): unknown;
      set(nome: string, valore: unknown): void;
      remove(nome: string): void;
      saveAsync(fatto?: (r: Risultato<void>) => void): void;
    };
  };
  CoercionType: { Text: string };
  MailboxEnums: { RestVersion: { v2_0: string } };
}

const office = (): OfficeMinimo | undefined => (globalThis as { Office?: OfficeMinimo }).Office;

/** Aspetta Office.js. Vero se il pannello è aperto in Outlook su una mail. */
export async function prepara(): Promise<boolean> {
  const o = office();
  if (!o) return false;
  try {
    const { host } = await o.onReady();
    return host === 'Outlook' && !!o.context?.mailbox?.item;
  } catch {
    return false;
  }
}

/** I dati della mail aperta e il suo testo semplice. */
export async function leggiMail(): Promise<{ mail: MailOutlook; corpo: string }> {
  const o = office()!;
  const item = o.context.mailbox.item!;
  const corpo = await new Promise<string>((fatto) => {
    item.body.getAsync(o.CoercionType.Text, (r) => fatto(r.status === 'succeeded' ? r.value : ''));
  });
  // L'id della mail serve al link che la riapre in Outlook sul web, nella forma REST. Su iPhone
  // convertToRestId non c'è, e l'id è già REST: inFormaRest non lo cambia.
  let idRest: string | null = null;
  if (item.itemId) {
    try {
      idRest = o.context.mailbox.convertToRestId
        ? o.context.mailbox.convertToRestId(item.itemId, o.MailboxEnums.RestVersion.v2_0)
        : inFormaRest(item.itemId);
    } catch {
      idRest = inFormaRest(item.itemId);
    }
  }
  return {
    mail: {
      messageId: item.internetMessageId ?? '',
      threadId: item.conversationId || null,
      mittente: item.from ? { nome: item.from.displayName || null, email: item.from.emailAddress || null } : null,
      data: item.dateTimeCreated ? new Date(item.dateTimeCreated).toISOString() : null,
      oggetto: item.subject ?? '',
      idRest,
      // La casella in cui è aperta la mail: il link per l'app Outlook la usa per scegliere l'account.
      casella: o.context.mailbox.userProfile?.emailAddress || null,
    },
    corpo,
  };
}

/**
 * Il codice personale sta nelle impostazioni del componente (roamingSettings): Outlook le salva
 * nella casella di posta, quindi le ritrova su Mac, sul web e su iPhone.
 */
const CHIAVE_CODICE = 'codiceVarde';

export function codiceSalvato(): string | null {
  const v = office()?.context.roamingSettings.get(CHIAVE_CODICE);
  return typeof v === 'string' && v ? v : null;
}

export function salvaCodice(codice: string | null): Promise<void> {
  const impostazioni = office()!.context.roamingSettings;
  if (codice) impostazioni.set(CHIAVE_CODICE, codice);
  else impostazioni.remove(CHIAVE_CODICE);
  return new Promise((fatto, errore) => {
    impostazioni.saveAsync((r) => (r.status === 'succeeded' ? fatto() : errore(new Error(r.error?.message ?? 'Outlook non ha salvato il codice.'))));
  });
}
