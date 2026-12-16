// Il pannello «Invia a Varde», dentro Outlook (docs/componente-outlook.md, «Pannello»).
//
// Dall'alto: mittente e oggetto della mail, il tipo, il titolo dell'attività (l'oggetto), la
// richiesta (l'inizio del testo, senza le risposte citate), la scheda, la scadenza, il pulsante.
// L'esito compare al posto del pulsante, senza dialoghi. Al primo uso il pannello chiede il codice
// personale generato in Varde, Impostazioni, sezione Outlook.

import { useEffect, useState, type FormEvent } from 'react';
import { richiestaDaCorpo, voceDaOutlook, type EsitoOutlook, type MailOutlook, type SchedaOutlook, type TipoPosta } from '@todo/dominio';
import { Campo } from '../ui/comuni/Campo';
import { Marchio } from '../ui/guscio/Marchio';
import { CodiceRifiutato, inviaVoce, schedeOutlook } from './api';
import { codiceSalvato, leggiMail, prepara, salvaCodice } from './office';

type Fase = 'avvio' | 'fuori' | 'codice' | 'modulo';

const indirizzoVarde = () => `${window.location.origin}/inbox`;

function Testa() {
  return (
    <header className="pannello-testa">
      <Marchio />
      <h1>Invia a Varde</h1>
    </header>
  );
}

function ApriVarde() {
  return <a className="pulsante" href={indirizzoVarde()} target="_blank" rel="noreferrer">Apri Varde</a>;
}

/** Il pannello aperto nel browser, fuori da Outlook: dice cos'è e da dove si installa. */
function Fuori() {
  return (
    <>
      <p>Questo è il pannello del pulsante «Invia a Varde». Si apre da Outlook, con una mail aperta.</p>
      <p className="nota">Per installarlo scarica il manifest e caricalo in Outlook sul web, fra i componenti aggiuntivi personalizzati.</p>
      <div><a className="pulsante" href="manifest.xml" download="varde-outlook.xml">Scarica il manifest</a></div>
    </>
  );
}

/** Il codice personale: al primo uso, o quando Varde non lo riconosce più. */
function Codice({ errore: erroreIniziale, annullabile, onSalvato, onAnnulla }: {
  errore: string | null; annullabile: boolean; onSalvato: (codice: string, schede: SchedaOutlook[]) => void; onAnnulla: () => void;
}) {
  const [testo, setTesto] = useState('');
  const [errore, setErrore] = useState(erroreIniziale);
  const [prova, setProva] = useState(false);
  async function salva(e: FormEvent) {
    e.preventDefault();
    const codice = testo.trim();
    if (!codice) return setErrore('Incolla il codice generato in Varde.');
    setProva(true);
    try {
      const schede = await schedeOutlook(codice);
      await salvaCodice(codice);
      onSalvato(codice, schede);
    } catch (err) {
      setErrore(err instanceof CodiceRifiutato
        ? 'Varde non riconosce questo codice. Controlla di averlo copiato intero, oppure generane uno nuovo.'
        : (err as Error).message);
    } finally {
      setProva(false);
    }
  }
  return (
    <form className="pannello-modulo" onSubmit={salva} noValidate>
      <p className="nota">Il pannello entra in Varde con il tuo codice personale. Lo generi in Varde, in Impostazioni, sezione Outlook. Lo incolli qui una volta sola, e Outlook lo ricorda anche sugli altri dispositivi.</p>
      <Campo id="pannello-codice" etichetta="Codice personale" errore={errore}>
        <input id="pannello-codice" value={testo} onChange={(e) => setTesto(e.target.value)} autoComplete="off" spellCheck={false} autoFocus />
      </Campo>
      <div className="riga-comandi">
        {annullabile && <button type="button" onClick={onAnnulla}>Annulla</button>}
        <button type="submit" className="primario" disabled={prova}>{prova ? 'Controllo…' : 'Salva il codice'}</button>
      </div>
    </form>
  );
}

const TESTI_ESITO: Record<string, { titolo: string; testo: string; gia: boolean }> = {
  creata: { titolo: 'Aggiunta all\'Inbox di Varde', testo: 'La trovi nell\'Inbox del Lavoro, da smistare.', gia: false },
  riaperta: { titolo: 'Di nuovo nell\'Inbox di Varde', testo: 'L\'avevi scartata. Adesso è di nuovo da smistare, con questi dati.', gia: false },
  da_smistare: { titolo: 'Questa mail è già in Varde', testo: 'È nell\'Inbox del Lavoro, da smistare.', gia: true },
  smistata: { titolo: 'Questa mail è già in Varde', testo: 'L\'hai già smistata.', gia: true },
};

function Esito({ esito }: { esito: EsitoOutlook }) {
  const t = TESTI_ESITO[esito.esito === 'doppione' ? esito.stato : esito.esito] ?? TESTI_ESITO.smistata;
  return (
    <div className={t.gia ? 'pannello-esito gia' : 'pannello-esito'} role="status">
      <strong>{t.titolo}</strong>
      <span>{t.testo}</span>
      <div><ApriVarde /></div>
    </div>
  );
}

/** Il modulo: la mail, le scelte, l'invio. */
function Modulo({ mail, corpo, schede, codice, onCodiceRifiutato }: {
  mail: MailOutlook; corpo: string; schede: SchedaOutlook[] | null; codice: string; onCodiceRifiutato: () => void;
}) {
  const [tipo, setTipo] = useState<TipoPosta>('da_fare');
  const [titolo, setTitolo] = useState(mail.oggetto.trim());
  const [richiesta, setRichiesta] = useState(() => richiestaDaCorpo(corpo));
  const [schedaId, setSchedaId] = useState('');
  const [scadenza, setScadenza] = useState('');
  const [erroreRichiesta, setErroreRichiesta] = useState<string | null>(null);
  const [errore, setErrore] = useState<string | null>(mail.messageId ? null : 'Outlook non dà l\'identificativo di questa mail, quindi Varde non può riconoscerla. Succede con le bozze e con alcune mail di sistema.');
  const [invio, setInvio] = useState(false);
  const [esito, setEsito] = useState<EsitoOutlook | null>(null);

  async function invia(e: FormEvent) {
    e.preventDefault();
    if (!richiesta.trim()) return setErroreRichiesta('Scrivi la richiesta. In Varde resta parola per parola.');
    setErroreRichiesta(null);
    setInvio(true);
    try {
      setEsito(await inviaVoce(codice, voceDaOutlook(mail, { tipo, titolo, richiesta, schedaId: schedaId || null, scadenza: scadenza || null })));
      setErrore(null);
    } catch (err) {
      if (err instanceof CodiceRifiutato) return onCodiceRifiutato();
      setErrore((err as Error).message);
    } finally {
      setInvio(false);
    }
  }

  const inCorso = schede?.filter((s) => s.stato === 'in_corso') ?? [];
  const attive = schede?.filter((s) => s.stato === 'attiva') ?? [];
  const mittente = mail.mittente
    ? [mail.mittente.nome, mail.mittente.email && `<${mail.mittente.email}>`].filter(Boolean).join(' ')
    : 'mittente sconosciuto';
  const chiuso = esito !== null;

  return (
    <form className="pannello-modulo" onSubmit={invia} noValidate>
      <dl className="pannello-mail">
        <dt>Da:</dt><dd>{mittente}</dd>
        <dt>Oggetto:</dt><dd>{mail.oggetto.trim() || '(senza oggetto)'}</dd>
      </dl>

      <div className="campo">
        <span className="etichetta-campo" id="pannello-tipo">Tipo</span>
        <div className="interruttore" role="group" aria-labelledby="pannello-tipo">
          <button type="button" aria-pressed={tipo === 'da_fare'} disabled={chiuso} onClick={() => setTipo('da_fare')}>Da fare</button>
          <button type="button" aria-pressed={tipo === 'da_rispondere'} disabled={chiuso} onClick={() => setTipo('da_rispondere')}>Da rispondere</button>
        </div>
      </div>
      <Campo id="pannello-titolo" etichetta="Titolo del task">
        <input id="pannello-titolo" value={titolo} disabled={chiuso} onChange={(e) => setTitolo(e.target.value)} />
      </Campo>
      <Campo id="pannello-richiesta" etichetta="Richiesta" errore={erroreRichiesta}>
        <textarea id="pannello-richiesta" rows={8} value={richiesta} disabled={chiuso} onChange={(e) => setRichiesta(e.target.value)} />
      </Campo>
      <Campo id="pannello-scheda" etichetta="Attività">
        <select id="pannello-scheda" value={schedaId} disabled={chiuso} onChange={(e) => setSchedaId(e.target.value)}>
          <option value="">Nessuna</option>
          {inCorso.length > 0 && <optgroup label="In corso">{inCorso.map((s) => <option key={s.id} value={s.id}>{s.titolo}</option>)}</optgroup>}
          {attive.length > 0 && <optgroup label="Attive">{attive.map((s) => <option key={s.id} value={s.id}>{s.titolo}</option>)}</optgroup>}
        </select>
      </Campo>
      <Campo id="pannello-scadenza" etichetta="Scadenza (facoltativa)">
        <input id="pannello-scadenza" type="date" value={scadenza} disabled={chiuso} onChange={(e) => setScadenza(e.target.value)} />
      </Campo>

      {errore && <div className="pannello-errore" role="alert">{errore}</div>}
      {esito
        ? <Esito esito={esito} />
        : <button type="submit" className="primario invia" disabled={invio || !mail.messageId}>{invio ? 'Invio…' : 'Invia a Varde'}</button>}
    </form>
  );
}

export function Pannello() {
  const [fase, setFase] = useState<Fase>('avvio');
  const [letta, setLetta] = useState<{ mail: MailOutlook; corpo: string } | null>(null);
  const [codice, setCodice] = useState<string | null>(null);
  const [schede, setSchede] = useState<SchedaOutlook[] | null>(null);
  const [erroreCodice, setErroreCodice] = useState<string | null>(null);
  const [erroreSchede, setErroreSchede] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    void (async () => {
      if (!(await prepara())) return vivo && setFase('fuori');
      const l = await leggiMail();
      if (!vivo) return;
      setLetta(l);
      const c = codiceSalvato();
      setCodice(c);
      setFase(c ? 'modulo' : 'codice');
    })();
    return () => { vivo = false; };
  }, []);

  // Le schede si caricano con il codice salvato. Se Varde non lo riconosce più, si chiede di nuovo.
  useEffect(() => {
    if (fase !== 'modulo' || !codice || schede) return;
    let vivo = true;
    schedeOutlook(codice).then((s) => { if (vivo) setSchede(s); }).catch((err) => {
      if (!vivo) return;
      if (err instanceof CodiceRifiutato) rifiutato();
      else setErroreSchede(`Le attività non sono arrivate. ${(err as Error).message}`);
    });
    return () => { vivo = false; };
  }, [fase, codice, schede]);

  function rifiutato() {
    setErroreCodice('Varde non riconosce più il codice salvato. Forse ne hai generato uno nuovo. Incollalo qui.');
    setSchede(null);
    setFase('codice');
  }

  return (
    <main className="pannello">
      <Testa />
      {fase === 'avvio' && <p className="nota">Leggo la mail…</p>}
      {fase === 'fuori' && <Fuori />}
      {fase === 'codice' && (
        <Codice errore={erroreCodice} annullabile={codice !== null && erroreCodice === null}
          onSalvato={(c, s) => { setCodice(c); setSchede(s); setErroreCodice(null); setErroreSchede(null); setFase('modulo'); }}
          onAnnulla={() => setFase('modulo')} />
      )}
      {fase === 'modulo' && letta && codice && (
        <>
          {erroreSchede && <div className="pannello-errore" role="alert">{erroreSchede}</div>}
          <Modulo mail={letta.mail} corpo={letta.corpo} schede={schede} codice={codice} onCodiceRifiutato={rifiutato} />
          <footer className="pannello-piede">
            <button type="button" className="collegamento" onClick={() => { setErroreCodice(null); setFase('codice'); }}>Cambia il codice</button>
          </footer>
        </>
      )}
    </main>
  );
}
