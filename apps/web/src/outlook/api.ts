// Le due chiamate del pannello, con il codice personale al posto del login di Cloudflare Access.
// Le rotte /api/outlook/* stanno fuori da Access (policy Bypass) e accettano solo il codice.

import type { EsitoOutlook, SchedaOutlook, VoceDaOutlook } from '@todo/dominio';

/** Il codice non va: mai generato, rigenerato in Varde, o copiato male. */
export class CodiceRifiutato extends Error {}

async function chiama<T>(percorso: string, codice: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    // `redirect: 'manual'`: se manca la policy Bypass, Access rimanda al login. Così lo si riconosce,
    // invece di un errore di rete senza spiegazione.
    res = await fetch(`/api${percorso}`, {
      ...init,
      redirect: 'manual',
      headers: {
        accept: 'application/json',
        authorization: `Bearer ${codice}`,
        ...(init.body ? { 'content-type': 'application/json' } : {}),
      },
    });
  } catch {
    throw new Error('Varde non risponde. Controlla la connessione e riprova.');
  }
  if (res.type === 'opaqueredirect') {
    throw new Error('Cloudflare Access chiede il login. Manca la regola che lascia passare il componente di Outlook.');
  }
  if (res.status === 401) throw new CodiceRifiutato('Varde non riconosce questo codice.');
  if (!res.ok) {
    let messaggio = `Varde ha risposto con un errore (${res.status}). Riprova fra poco.`;
    try {
      const corpo = await res.json();
      if (typeof corpo?.errore === 'string') messaggio = corpo.errore;
    } catch {
      // risposta senza JSON: resta il messaggio generico
    }
    throw new Error(messaggio);
  }
  return (await res.json()) as T;
}

export const schedeOutlook = (codice: string) => chiama<SchedaOutlook[]>('/outlook/schede', codice);

export const inviaVoce = (codice: string, voce: VoceDaOutlook) =>
  chiama<EsitoOutlook>('/outlook/voce', codice, { method: 'POST', body: JSON.stringify(voce) });
