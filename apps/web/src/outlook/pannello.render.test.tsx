// Montaggio del pannello «Invia a Varde» con un `Office` finto al posto di Office.js e un fetch finto
// al posto dell'API: i dati della mail, il primo uso con il codice, l'invio, il doppione, gli errori.

import { describe, it, expect, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Pannello } from './Pannello';

const CORPO = [
  'Ciao Fabrizio,',
  '',
  'ci confermate entro venerdì se è possibile spostare la consegna al 15 dicembre?',
  '',
  '________________________________',
  'Da: Fabrizio',
  'Inviato: lunedì 16 novembre 2026 10:00',
  'Oggetto: Proroga',
].join('\r\n');

const SCHEDE = [
  { id: 's-offerta', titolo: 'Offerta Nimbo', colore: '#2f68c4', stato: 'in_corso' },
  { id: 's-rinnovo', titolo: 'Rinnovo Cliente Beta', colore: '#c2410c', stato: 'attiva' },
];

function officeFinto({ codice = 'varde_buono', host = 'Outlook', internetMessageId = 'AM6PR01@eurprd01.prod.outlook.com' }: { codice?: string | null; host?: string; internetMessageId?: string } = {}) {
  const salvate = new Map<string, unknown>(codice ? [['codiceVarde', codice]] : []);
  vi.stubGlobal('Office', {
    onReady: () => Promise.resolve({ host, platform: 'Mac' }),
    context: {
      mailbox: {
        item: {
          itemId: 'AAMk/AGI2+TG93=',
          internetMessageId,
          conversationId: 'AAQk/TG93+AAA=',
          subject: 'Proroga termini consegna',
          dateTimeCreated: new Date('2026-11-21T17:42:00Z'),
          from: { displayName: 'Paolo Neri', emailAddress: 'p.neri@clientebeta.it' },
          body: { getAsync: (_tipo: string, fatto: (r: { status: string; value: string }) => void) => fatto({ status: 'succeeded', value: CORPO }) },
        },
        convertToRestId: (id: string) => id.replace(/\//g, '-').replace(/\+/g, '_'),
        userProfile: { emailAddress: 'fabrizio@esempio.it' },
      },
      roamingSettings: {
        get: (k: string) => salvate.get(k),
        set: (k: string, v: unknown) => salvate.set(k, v),
        remove: (k: string) => salvate.delete(k),
        saveAsync: (fatto?: (r: { status: string }) => void) => fatto?.({ status: 'succeeded' }),
      },
    },
    CoercionType: { Text: 'text' },
    MailboxEnums: { RestVersion: { v2_0: 'v2.0' } },
  });
  return salvate;
}

type Risposta = { status: number; corpo: unknown } | 'rete';

/** Il fetch finto: risponde in base al percorso e al codice, e registra le chiamate. */
function apiFinta(risposte: { schede?: (codice: string) => Risposta; voce?: (codice: string, corpo: Record<string, unknown>) => Risposta } = {}) {
  const chiamate: Array<{ percorso: string; codice: string; corpo: Record<string, unknown> | null }> = [];
  const buono = (codice: string) => codice === 'varde_buono' || codice === 'varde_nuovo';
  const schede = risposte.schede ?? ((c) => (buono(c) ? { status: 200, corpo: SCHEDE } : { status: 401, corpo: { errore: 'Codice non valido.' } }));
  const voce = risposte.voce ?? ((c) => (buono(c) ? { status: 200, corpo: { esito: 'creata', id: 'v1' } } : { status: 401, corpo: { errore: 'Codice non valido.' } }));
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
    const percorso = url.replace(/^\/api/, '');
    const codice = String((init.headers as Record<string, string>).authorization ?? '').replace(/^Bearer /, '');
    const corpo = init.body ? JSON.parse(String(init.body)) : null;
    chiamate.push({ percorso, codice, corpo });
    const r = percorso === '/outlook/schede' ? schede(codice) : voce(codice, corpo);
    if (r === 'rete') throw new TypeError('Failed to fetch');
    return new Response(JSON.stringify(r.corpo), { status: r.status, headers: { 'content-type': 'application/json' } });
  }));
  return chiamate;
}

async function attendi() {
  for (let i = 0; i < 5; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
}

async function monta() {
  render(<Pannello />);
  await attendi();
}

const campo = (etichetta: string) => screen.getByLabelText(etichetta) as HTMLInputElement;

describe('pannello di Outlook', () => {
  it('mostra mittente e oggetto, e precompila titolo e richiesta senza la parte citata', async () => {
    officeFinto();
    apiFinta();
    await monta();
    expect(screen.getByText('Paolo Neri <p.neri@clientebeta.it>')).toBeTruthy();
    expect(screen.getAllByText('Proroga termini consegna').length).toBe(1);
    expect(campo('Titolo del task').value).toBe('Proroga termini consegna');
    expect(campo('Richiesta').value).toBe('Ciao Fabrizio,\n\nci confermate entro venerdì se è possibile spostare la consegna al 15 dicembre?');
    expect(screen.getByRole('button', { name: 'Da fare' }).getAttribute('aria-pressed')).toBe('true');
    // Le attività: prima «Nessuna», poi quelle in corso e le attive.
    const opzioni = [...(screen.getByLabelText('Attività') as HTMLSelectElement).options].map((o) => o.textContent);
    expect(opzioni).toEqual(['Nessuna', 'Offerta Nimbo', 'Rinnovo Cliente Beta']);
  });

  it('invia la voce con le scelte del pannello e mostra l\'esito al posto del pulsante', async () => {
    officeFinto();
    const chiamate = apiFinta();
    await monta();
    fireEvent.click(screen.getByRole('button', { name: 'Da rispondere' }));
    fireEvent.change(campo('Titolo del task'), { target: { value: 'Rispondere sulla proroga' } });
    fireEvent.change(campo('Richiesta'), { target: { value: 'Ci confermate entro venerdì?' } });
    fireEvent.change(screen.getByLabelText('Attività'), { target: { value: 's-rinnovo' } });
    fireEvent.change(campo('Scadenza (facoltativa)'), { target: { value: '2026-11-27' } });
    fireEvent.click(screen.getByRole('button', { name: 'Invia a Varde' }));
    await attendi();

    expect(chiamate.at(-1)).toEqual({
      percorso: '/outlook/voce', codice: 'varde_buono',
      corpo: {
        messageId: '<AM6PR01@eurprd01.prod.outlook.com>', threadId: 'AAQk-TG93_AAA=',
        mittente: { nome: 'Paolo Neri', email: 'p.neri@clientebeta.it' }, data: '2026-11-21T17:42:00.000Z', oggetto: 'Proroga termini consegna',
        tipo: 'da_rispondere', richiesta: 'Ci confermate entro venerdì?',
        proposta: { scheda: 's-rinnovo', titolo: 'Rispondere sulla proroga', scadenza: '2026-11-27' },
        riferimento: 'https://outlook.office365.com/owa/?ItemID=AAMk-AGI2_TG93%3D&exvsurl=1&viewmodel=ReadMessageItem',
        casella: 'fabrizio@esempio.it',
      },
    });
    const esito = screen.getByRole('status');
    expect(esito.textContent).toContain('Aggiunta all\'Inbox di Varde');
    expect(screen.getByRole('link', { name: 'Apri Varde' }).getAttribute('href')).toBe(`${window.location.origin}/inbox`);
    expect(screen.queryByRole('button', { name: 'Invia a Varde' })).toBeNull();
    expect(campo('Richiesta').disabled).toBe(true);
  });

  it('una mail già in Varde: lo dice, con dove si trova', async () => {
    officeFinto();
    apiFinta({ voce: () => ({ status: 200, corpo: { esito: 'doppione', id: 'v1', stato: 'da_smistare' } }) });
    await monta();
    fireEvent.click(screen.getByRole('button', { name: 'Invia a Varde' }));
    await attendi();
    expect(screen.getByRole('status').textContent).toContain('Questa mail è già in Varde');
    expect(screen.getByRole('status').textContent).toContain('È nell\'Inbox del Lavoro, da smistare.');
  });

  it('una mail scartata torna in Inbox, e il pannello lo dice', async () => {
    officeFinto();
    apiFinta({ voce: () => ({ status: 200, corpo: { esito: 'riaperta', id: 'v1' } }) });
    await monta();
    fireEvent.click(screen.getByRole('button', { name: 'Invia a Varde' }));
    await attendi();
    expect(screen.getByRole('status').textContent).toContain('Di nuovo nell\'Inbox di Varde');
  });

  it('senza richiesta non invia: l\'errore sta accanto al campo', async () => {
    officeFinto();
    const chiamate = apiFinta();
    await monta();
    fireEvent.change(campo('Richiesta'), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Invia a Varde' }));
    await attendi();
    expect(screen.getByText('Scrivi la richiesta. In Varde resta parola per parola.')).toBeTruthy();
    expect(chiamate.filter((c) => c.percorso === '/outlook/voce')).toEqual([]);
  });

  it('un errore del server o della rete compare nel pannello, e si può riprovare', async () => {
    officeFinto();
    let volta = 0;
    apiFinta({ voce: () => (++volta === 1 ? 'rete' : { status: 400, corpo: { errore: 'proposta.scadenza: serve una data.' } }) });
    await monta();
    fireEvent.click(screen.getByRole('button', { name: 'Invia a Varde' }));
    await attendi();
    expect(screen.getByRole('alert').textContent).toBe('Varde non risponde. Controlla la connessione e riprova.');
    fireEvent.click(screen.getByRole('button', { name: 'Invia a Varde' }));
    await attendi();
    expect(screen.getByRole('alert').textContent).toBe('proposta.scadenza: serve una data.');
  });

  it('al primo uso chiede il codice, lo prova e lo salva nelle impostazioni di Outlook', async () => {
    const salvate = officeFinto({ codice: null });
    apiFinta();
    await monta();
    expect(screen.queryByLabelText('Richiesta')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Salva il codice' }));
    expect(screen.getByText('Incolla il codice generato in Varde.')).toBeTruthy();

    fireEvent.change(campo('Codice personale'), { target: { value: 'varde_sbagliato' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salva il codice' }));
    await attendi();
    expect(screen.getByText(/Varde non riconosce questo codice/)).toBeTruthy();
    expect(salvate.has('codiceVarde')).toBe(false);

    fireEvent.change(campo('Codice personale'), { target: { value: ' varde_nuovo ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salva il codice' }));
    await attendi();
    expect(salvate.get('codiceVarde')).toBe('varde_nuovo');
    expect(campo('Titolo del task').value).toBe('Proroga termini consegna');
  });

  it('un codice salvato che Varde non riconosce più: lo richiede, con la spiegazione', async () => {
    officeFinto({ codice: 'varde_vecchio' });
    apiFinta();
    await monta();
    expect(screen.getByText(/Varde non riconosce più il codice salvato/)).toBeTruthy();
    expect(screen.getByLabelText('Codice personale')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Annulla' })).toBeNull();
  });

  it('«Cambia il codice» apre il campo, e Annulla torna al modulo', async () => {
    officeFinto();
    apiFinta();
    await monta();
    fireEvent.click(screen.getByRole('button', { name: 'Cambia il codice' }));
    expect(screen.getByLabelText('Codice personale')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Annulla' }));
    expect(screen.getByLabelText('Richiesta')).toBeTruthy();
  });

  it('una mail senza Message-ID non si può inviare, e il pannello dice perché', async () => {
    officeFinto({ internetMessageId: '' });
    apiFinta();
    await monta();
    expect(screen.getByRole('alert').textContent).toContain('Outlook non dà l\'identificativo di questa mail');
    expect((screen.getByRole('button', { name: 'Invia a Varde' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('aperto nel browser, fuori da Outlook: dice cos\'è e offre il manifest', async () => {
    officeFinto({ host: '' });
    apiFinta();
    await monta();
    expect(screen.getByText(/Si apre da Outlook, con una mail aperta/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Scarica il manifest' }).getAttribute('href')).toBe('manifest.xml');
  });

  it('senza Office.js (pagina aperta altrove) vale lo stesso', async () => {
    vi.stubGlobal('Office', undefined);
    apiFinta();
    await monta();
    expect(screen.getByText(/Si apre da Outlook/)).toBeTruthy();
  });
});
