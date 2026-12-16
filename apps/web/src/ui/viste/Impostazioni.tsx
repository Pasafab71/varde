// Le impostazioni: tutti i valori dell'analisi funzionale si cambiano qui (Fase 6), più le
// notifiche di questo dispositivo, le ferie, le persone delle deleghe e il codice del componente
// per Outlook. Ogni campo si salva da solo quando si esce dal campo, come il dettaglio di
// un'attività; l'errore compare accanto al campo.

import { useEffect, useState } from 'react';
import { aggiungiGiorni, eData } from '@todo/dominio';
import { scrivi, type ImpegnoTolto, type Impostazioni as Valori, type PersonaConNomeBreve, type StatoCodiceOutlook } from '../../api';
import { comeErroreApi, useDati, useModifica } from '../../dati';
import { apertaComeApp, attivaNotifiche, disattivaNotifiche, statoNotifiche, type StatoNotifiche } from '../../notifiche';
import { oggettoDi, quandoImpegno } from '../agenda/Impegni';
import { Campo } from '../comuni/Campo';
import { Finestra } from '../comuni/Finestra';
import { useFinestre } from '../finestre';
import { dataBreve, dataEOra } from '../formatoData';
import { dispositivo } from './Inbox';
import { Sezione } from './Oggi';
import { Vista } from './Vista';

type CampoNumero = 'giorniSollecito' | 'sogliaScadenza' | 'sogliaFerma' | 'sogliaRevisioneRinvii';
type CampoOra = 'oraSolleciti' | 'lavoroDalle' | 'lavoroAlle';

/** Un valore delle impostazioni: si salva uscendo dal campo; se il server lo rifiuta, l'errore resta accanto. */
function Valore({ campo, etichetta, v, tipo }: { campo: CampoNumero | CampoOra; etichetta: string; v: Valori; tipo: 'numero' | 'ora' }) {
  const modifica = useModifica();
  const [testo, setTesto] = useState(String(v[campo]));
  const [errore, setErrore] = useState<string | null>(null);
  useEffect(() => setTesto(String(v[campo])), [v, campo]);
  async function salva() {
    if (testo === String(v[campo])) return;
    const valore = tipo === 'numero' ? Number(testo) : testo;
    try {
      await scrivi.impostazioni({ [campo]: valore });
      setErrore(null);
      await modifica(async () => true);
    } catch (e) {
      setErrore(comeErroreApi(e).message);
    }
  }
  const id = `impostazione-${campo}`;
  return (
    <Campo id={id} etichetta={etichetta} errore={errore}>
      <input id={id} type={tipo === 'numero' ? 'number' : 'time'} value={testo} onChange={(e) => setTesto(e.target.value)} onBlur={salva} />
    </Campo>
  );
}

const TESTI_NOTIFICHE: Record<StatoNotifiche, string> = {
  'non-supportate': 'Questo browser non riceve notifiche. Apri Varde dal Dock del Mac o dalla schermata Home dell\'iPhone.',
  'solo-da-home': 'Sull\'iPhone le notifiche arrivano solo con Varde aggiunta alla schermata Home: aprila da lì e torna qui.',
  negate: 'Le notifiche sono bloccate per Varde. Si riattivano dalle impostazioni del sistema (sul Mac: Impostazioni di Sistema, Notifiche).',
  'da-attivare': 'Il riepilogo dei solleciti arriva su ogni dispositivo dove attivi le notifiche.',
  attive: 'Le notifiche arrivano su questo dispositivo.',
};

function Notifiche() {
  const [stato, setStato] = useState<StatoNotifiche | null>(null);
  const [esito, setEsito] = useState<string | null>(null);
  useEffect(() => { void statoNotifiche().then(setStato); }, []);
  const prova = async (azione: () => Promise<StatoNotifiche>) => {
    try {
      setStato(await azione());
      setEsito(null);
    } catch (e) {
      setEsito(comeErroreApi(e).message);
    }
  };
  return (
    <Sezione titolo="Notifiche su questo dispositivo" conteggio={stato === 'attive' ? 'attive' : ''}>
      <div className="impostazioni-corpo">
        <p className="nota">{stato ? TESTI_NOTIFICHE[stato] : 'Controllo…'}</p>
        <div className="riga-comandi">
          {stato === 'da-attivare' && <button type="button" className="primario" onClick={() => prova(() => attivaNotifiche(apertaComeApp() ? dispositivo() : `${dispositivo()} (browser)`))}>Attiva notifiche</button>}
          {stato === 'attive' && (
            <>
              <button type="button" onClick={async () => {
                try {
                  const { arrivate } = await scrivi.provaNotifica();
                  setEsito(arrivate === 1 ? 'Prova mandata a un dispositivo.' : `Prova mandata a ${arrivate} dispositivi.`);
                } catch (e) { setEsito(comeErroreApi(e).message); }
              }}>Manda una prova</button>
              <button type="button" onClick={() => prova(disattivaNotifiche)}>Disattiva su questo dispositivo</button>
            </>
          )}
        </div>
        {esito && <p className="nota">{esito}</p>}
      </div>
    </Sezione>
  );
}

/** Le ferie: nel Lavoro, giorni non lavorativi. Si aggiungono un giorno o un periodo. */
function Ferie({ v }: { v: Valori }) {
  const modifica = useModifica();
  const [dal, setDal] = useState('');
  const [al, setAl] = useState('');
  const [errore, setErrore] = useState<string | null>(null);
  const salva = (ferie: string[]) => modifica(() => scrivi.impostazioni({ ferie }));
  async function aggiungi() {
    if (!eData(dal)) return setErrore('Scegli il primo giorno.');
    const fine = al || dal;
    if (!eData(fine) || fine < dal) return setErrore('L\'ultimo giorno viene dopo il primo.');
    const giorni: string[] = [];
    for (let d = dal; d <= fine && giorni.length < 366; d = aggiungiGiorni(d, 1)) giorni.push(d);
    setErrore(null);
    setDal('');
    setAl('');
    await salva([...v.ferie, ...giorni]);
  }
  return (
    <Sezione titolo="Ferie" conteggio={v.ferie.length}>
      <div className="impostazioni-corpo">
        <p className="nota">Nei giorni di ferie il Lavoro non ha giorni lavorativi: Domani li salta e il riepilogo dei solleciti non arriva.</p>
        {v.ferie.length > 0 && (
          <div className="elenco-ferie">
            {v.ferie.map((d) => (
              <span key={d} className="chip">{dataBreve(d)}
                <button type="button" className="togli" aria-label={`Togli ${dataBreve(d)}`} onClick={() => salva(v.ferie.filter((x) => x !== d))}>✕</button>
              </span>
            ))}
          </div>
        )}
        <div className="campi-attivita campi-in-riga">
          <Campo id="ferie-dal" etichetta="Dal" errore={errore}>
            <input id="ferie-dal" type="date" value={dal} onChange={(e) => setDal(e.target.value)} />
          </Campo>
          <Campo id="ferie-al" etichetta="Al (facoltativo)">
            <input id="ferie-al" type="date" value={al} onChange={(e) => setAl(e.target.value)} />
          </Campo>
        </div>
        <div><button type="button" onClick={aggiungi}>Aggiungi le ferie</button></div>
      </div>
    </Sezione>
  );
}

/**
 * Gli impegni provvisori di Outlook tolti dall'Agenda e non ancora finiti (2 dicembre 2026), con
 * «Rimetti». La sezione c'è solo se ce n'è almeno uno.
 */
function ImpegniTolti() {
  const tolti = useDati<ImpegnoTolto[]>('/impegni/tolti').dati;
  const modifica = useModifica();
  if (!tolti || tolti.length === 0) return null;
  return (
    <Sezione titolo="Impegni tolti dall'Agenda" conteggio={tolti.length}>
      <div className="impostazioni-corpo">
        <p className="nota">Sono impegni provvisori di Outlook. In Outlook restano com'erano. Rimesso, un impegno torna subito nell'Agenda.</p>
        <ul className="elenco-tolti">
          {tolti.map((x) => (
            <li key={x.id}>
              <span className="tolto-testo"><b>{oggettoDi(x)}</b> <span className="sotto">{quandoImpegno(x)}</span></span>
              <button type="button" onClick={() => modifica(() => scrivi.rimettiImpegno(x.id))}>Rimetti</button>
            </li>
          ))}
        </ul>
      </div>
    </Sezione>
  );
}

/** Prima di sostituire il codice: quello di adesso smette di funzionare in Outlook. */
function FinestraNuovoCodice({ onConferma, onChiudi }: { onConferma: () => void; onChiudi: () => void }) {
  return (
    <Finestra titolo="Codice nuovo per Outlook" formato="S" onChiudi={onChiudi}
      azioni={<><button type="button" onClick={onChiudi}>Annulla</button><button type="button" className="primario" onClick={() => { onChiudi(); onConferma(); }}>Genera il codice nuovo</button></>}>
      <p className="nota">Il codice di adesso smette di funzionare. Al prossimo invio Outlook ti chiederà il codice nuovo, su ogni dispositivo.</p>
    </Finestra>
  );
}

/**
 * Il componente «Invia a Varde» per Outlook (docs/componente-outlook.md). Il pannello gira dentro
 * Outlook, fuori da Cloudflare Access, ed entra in Varde con un codice personale. Varde lo mostra
 * una volta sola, subito dopo averlo generato: qui resta solo la data.
 */
function Outlook() {
  const stato = useDati<StatoCodiceOutlook>('/impostazioni/outlook').dati;
  const modifica = useModifica();
  const { apri, chiudi } = useFinestre();
  const [codice, setCodice] = useState<string | null>(null);
  const [copiato, setCopiato] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);
  async function genera() {
    try {
      setCodice((await scrivi.codiceOutlook()).codice);
      setCopiato(false);
      setErrore(null);
      await modifica(async () => true);
    } catch (e) {
      setErrore(comeErroreApi(e).message);
    }
  }
  async function copia() {
    if (!codice) return;
    try {
      await navigator.clipboard.writeText(codice);
      setCopiato(true);
    } catch {
      setErrore('Non riesco a copiare. Seleziona il codice e copialo a mano.');
    }
  }
  const generato = stato?.generatoAt ?? null;
  return (
    <Sezione titolo="Outlook" conteggio={generato ? 'codice attivo' : ''}>
      <div className="impostazioni-corpo">
        <p className="nota">Il pulsante «Invia a Varde» in Outlook manda la mail aperta nell'Inbox del Lavoro. Il pannello entra in Varde con un codice personale, che incolli in Outlook la prima volta.</p>
        {stato && <p className="nota">{generato ? `Codice attivo, generato ${dataEOra(generato)}.` : 'Nessun codice generato.'}{codice && ' Copialo adesso. Varde non lo mostra più.'}</p>}
        {codice && (
          <Campo id="codice-outlook" etichetta="Codice personale, da copiare adesso" errore={errore}>
            <div className="campo-con-comandi">
              <input id="codice-outlook" readOnly value={codice} onFocus={(e) => e.target.select()} />
              <button type="button" className="primario" onClick={copia}>{copiato ? 'Copiato' : 'Copia'}</button>
            </div>
          </Campo>
        )}
        <div className="riga-comandi">
          {generato
            ? <button type="button" onClick={() => apri(<FinestraNuovoCodice onConferma={genera} onChiudi={chiudi} />)}>Genera un codice nuovo…</button>
            : <button type="button" className={codice ? '' : 'primario'} onClick={genera} disabled={!stato}>Genera codice</button>}
          <a className="pulsante" href="/outlook/manifest.xml" download="varde-outlook.xml">Scarica il manifest</a>
        </div>
        {errore && !codice && <p className="nota" role="alert">{errore}</p>}
      </div>
    </Sezione>
  );
}

/**
 * Una persona delle deleghe e delle riunioni: nome e indirizzi (che servono a riconoscerla nei thread di
 * posta), nome breve ed esterna (1° dicembre 2026). Il nome breve è quello delle righe delle riunioni:
 * vuoto, vale quello proposto, scritto come suggerimento. Esterna decide se la minuta è da inviare:
 * «come dicono gli indirizzi» la ricava dagli indirizzi.
 */
function RigaPersona({ p }: { p: PersonaConNomeBreve }) {
  const [nome, setNome] = useState(p.nome);
  const [email, setEmail] = useState(p.email.join(', '));
  const [breve, setBreve] = useState(p.nomeBreve ?? '');
  const [errore, setErrore] = useState<string | null>(null);
  const modifica = useModifica();
  useEffect(() => setBreve(p.nomeBreve ?? ''), [p.nomeBreve]);
  async function salva(dati: { nome?: string; email?: string[]; nomeBreve?: string | null; esterno?: boolean | null }) {
    try {
      await scrivi.persona(p.id, dati);
      setErrore(null);
      await modifica(async () => true);
    } catch (e) {
      setErrore(comeErroreApi(e).message);
    }
  }
  return (
    <div className="campi-attivita campi-in-riga">
      <Campo id={`persona-${p.id}-nome`} etichetta="Nome" errore={errore}>
        <input id={`persona-${p.id}-nome`} value={nome} onChange={(e) => setNome(e.target.value)} onBlur={() => nome.trim() !== p.nome && salva({ nome: nome.trim() })} />
      </Campo>
      <Campo id={`persona-${p.id}-email`} etichetta="Indirizzi, separati da virgole">
        <input id={`persona-${p.id}-email`} value={email} onChange={(e) => setEmail(e.target.value)}
          onBlur={() => email !== p.email.join(', ') && salva({ email: email.split(',').map((x) => x.trim()).filter(Boolean) })} />
      </Campo>
      <Campo id={`persona-${p.id}-breve`} etichetta="Nome breve, nelle riunioni">
        <input id={`persona-${p.id}-breve`} value={breve} placeholder={p.breve} onChange={(e) => setBreve(e.target.value)}
          onBlur={() => breve.trim() !== (p.nomeBreve ?? '') && salva({ nomeBreve: breve.trim() || null })} />
      </Campo>
      <Campo id={`persona-${p.id}-esterno`} etichetta="Esterna (cliente, fornitore)">
        <select id={`persona-${p.id}-esterno`} value={p.esterno === true ? 'si' : p.esterno === false ? 'no' : ''}
          onChange={(e) => salva({ esterno: e.target.value === 'si' ? true : e.target.value === 'no' ? false : null })}>
          <option value="">Come dicono gli indirizzi ({p.esternaDagliIndirizzi ? 'sì' : 'no'})</option>
          <option value="si">Sì</option>
          <option value="no">No</option>
        </select>
      </Campo>
    </div>
  );
}

export function Impostazioni() {
  const v = useDati<Valori>('/impostazioni').dati;
  const persone = useDati<PersonaConNomeBreve[]>('/persone').dati;
  return (
    <Vista titolo="Impostazioni" sotto="Valgono per Lavoro e Personale">
      <Notifiche />
      {!v ? <p className="vuoto">Caricamento…</p> : (
        <>
          <Sezione titolo="Regole" conteggio="">
            <div className="impostazioni-corpo campi-attivita">
              <Valore v={v} campo="giorniSollecito" tipo="numero" etichetta="Sollecito di una delega o di un'attesa, dopo quanti giorni lavorativi" />
              <Valore v={v} campo="sogliaScadenza" tipo="numero" etichetta="«In scadenza»: entro quanti giorni" />
              <Valore v={v} campo="sogliaFerma" tipo="numero" etichetta="Attività in corso «ferma» dopo quanti giorni lavorativi" />
              <Valore v={v} campo="sogliaRevisioneRinvii" tipo="numero" etichetta="In revisione da quanti rinvii" />
              <Valore v={v} campo="oraSolleciti" tipo="ora" etichetta="Ora del riepilogo dei solleciti" />
            </div>
          </Sezione>
          <Sezione titolo="Agenda" conteggio="">
            <div className="impostazioni-corpo">
              <p className="nota">Fuori dall'orario di lavoro la griglia dell'Agenda ha il fondo tratteggiato e non si calcolano fasce libere.</p>
              <div className="campi-attivita campi-in-riga">
                <Valore v={v} campo="lavoroDalle" tipo="ora" etichetta="Orario di lavoro, dalle" />
                <Valore v={v} campo="lavoroAlle" tipo="ora" etichetta="Orario di lavoro, alle" />
              </div>
            </div>
          </Sezione>
          <ImpegniTolti />
          <Ferie v={v} />
        </>
      )}
      <Sezione titolo="Persone delle deleghe, delle attese e delle riunioni" conteggio={persone?.length ?? ''}>
        <div className="impostazioni-corpo">
          {persone && persone.length === 0 && <p className="nota">Le persone arrivano da sole, scrivendone il nome in una delega, in un'attesa o fra i partecipanti di una riunione.</p>}
          {persone && persone.length > 0 && (
            <p className="nota">Il nome breve è quello delle righe delle riunioni: vuoto, vale quello in grigio (il nome di battesimo, o il cognome per un esterno). La minuta è da inviare solo se fra i partecipanti c'è una persona esterna.</p>
          )}
          {persone?.map((p) => <RigaPersona key={p.id} p={p} />)}
        </div>
      </Sezione>
      <Outlook />
    </Vista>
  );
}
