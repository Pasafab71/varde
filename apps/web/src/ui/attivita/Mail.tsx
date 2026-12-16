// La mail da cui è nata un'attività: il riquadro «Dalla mail» del dettaglio, e i comandi che la
// riaprono, usati anche dalle voci dell'Inbox.
//
// Una mail mandata con il pulsante di Outlook ha il link di Outlook sul web. Sull'iPhone da quel link
// si ricava il link per l'app Outlook: è «Apri la mail», con il link web accanto. Sul Mac «Apri la
// mail» apre Outlook sul web: l'app per Mac apre una mail solo con un numero interno dell'account,
// che Varde non può conoscere (docs/componente-outlook.md, «Aprire la mail dall'app»). Gmail ha il
// suo link. Il giro della posta di Outlook scrive il percorso del file nella cartella della posta,
// che il browser non può aprire: si copia, per incollarlo nel Finder.
//
// Lo stesso riquadro, con il titolo «Da Claude», mostra la voce che Claude ha trovato in una
// trascrizione o in una nota: chi l'ha chiesta, da dove viene, la richiesta e il documento. Per
// un'attività nata da una riunione (27 novembre 2026) il titolo è «Dalla riunione», con il titolo e
// la data della riunione cliccabili: chi l'ha chiesta e la richiesta restano, sotto.

import { useState } from 'react';
import { linkAppOutlook } from '@todo/dominio';
import type { DettaglioAttivita } from '../../api';
import { apriRiunione, percorsoRiunione } from '../../navigazione';
import { eIphone } from '../../notifiche';
import { dataBreve, dataEOra } from '../formatoData';

const FONTI = { outlook: 'Outlook', gmail: 'Gmail', claude: 'Claude' } as const;

/** I comandi parlano di una mail, o del documento da cui Claude ha preso la voce. */
const PAROLE = {
  mail: { apri: 'Apri la mail', copia: 'Copia il percorso della mail', copiato: 'Percorso copiato' },
  documento: { apri: 'Apri il documento', copia: 'Copia il percorso del documento', copiato: 'Percorso copiato' },
} as const;

/**
 * «Apri la mail», e sull'iPhone, per Outlook, anche «Apri in Outlook sul web». `compatto` lascia solo
 * il primo comando: serve all'Inbox, dove i comandi della voce sono già tanti.
 */
export function ComandiMail({ riferimento, casella, compatto, cosa = 'mail' }: {
  riferimento: string | null; casella: string | null; compatto?: boolean; cosa?: keyof typeof PAROLE;
}) {
  const [copiato, setCopiato] = useState(false);
  if (!riferimento) return null;
  const parole = PAROLE[cosa];
  const app = eIphone() ? linkAppOutlook(riferimento, casella) : null;
  if (app) {
    return (
      <>
        <a className="pulsante" href={app}>Apri la mail</a>
        {!compatto && <a className="pulsante" href={riferimento} target="_blank" rel="noreferrer">Apri in Outlook sul web</a>}
      </>
    );
  }
  if (/^https?:\/\//.test(riferimento)) return <a className="pulsante" href={riferimento} target="_blank" rel="noreferrer">{parole.apri}</a>;
  const copia = async () => {
    try {
      await navigator.clipboard.writeText(riferimento);
      setCopiato(true);
    } catch {
      setCopiato(false);
    }
  };
  return <button type="button" title={riferimento} onClick={copia}>{copiato ? parole.copiato : parole.copia}</button>;
}

/**
 * Il riquadro «Dalla mail»: mittente, oggetto, quando è arrivata e la richiesta riportata
 * testualmente, come in Inbox, più i comandi che riaprono la mail. Non si modifica: il testo della
 * mail resta parola per parola, le parole di Fabrizio vanno nelle Note.
 */
export function BloccoMail({ d, dopo }: { d: DettaglioAttivita; dopo?: () => void }) {
  const mail = d.mail;
  const riferimento = mail?.riferimento ?? d.collegamento?.riferimento ?? null;
  if (!mail && !riferimento && !d.riunione) return null;
  if (d.riunione) {
    const r = d.riunione;
    return (
      <section className="blocco-mail" aria-label="Dalla riunione">
        <div className="sotto">
          Dalla riunione{' '}
          <a href={percorsoRiunione(r.id)} onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            dopo?.();
            apriRiunione(r.id);
          }}>{r.titolo} · {dataBreve(r.data)}</a>
        </div>
        {mail && (
          <>
            {mail.mittenteNome && <div className="voce-intestazione"><div><b>Da:</b> {mail.mittenteNome}</div></div>}
            <div className="citazione">«{mail.richiesta}»</div>
          </>
        )}
      </section>
    );
  }
  const fonte = mail?.fonte ?? d.collegamento?.fonte;
  const daClaude = fonte === 'claude';
  const da = mail ? [mail.mittenteNome, mail.mittenteEmail ? `<${mail.mittenteEmail}>` : null].filter(Boolean).join(' ') : '';
  const titolo = daClaude
    ? `Da Claude${mail?.data ? `, ${dataEOra(mail.data)}` : ''}`
    : ['Dalla mail', fonte ? FONTI[fonte] : null].filter(Boolean).join(' · ') + (mail?.data ? `, ricevuta ${dataEOra(mail.data)}` : '');
  return (
    <section className="blocco-mail" aria-label={daClaude ? 'Da Claude' : 'Dalla mail'}>
      <div className="sotto">{titolo}</div>
      {mail && (
        <>
          {(da || mail.oggetto) && (
            <div className="voce-intestazione">
              {da && <div><b>Da:</b> {da}</div>}
              {mail.oggetto && <div><b>Oggetto:</b> {mail.oggetto}</div>}
            </div>
          )}
          <div className="citazione">«{mail.richiesta}»</div>
        </>
      )}
      {riferimento && <div className="riga-comandi"><ComandiMail riferimento={riferimento} casella={mail?.casella ?? null} cosa={daClaude ? 'documento' : 'mail'} /></div>}
    </section>
  );
}
