// Il guscio dell'app: barra laterale sul Mac, interruttore in cima e barra in basso sull'iPhone,
// la vista aperta al centro, il pulsante + in basso a destra in ogni schermata. Quale delle due impaginazioni si vede lo decide il CSS (sotto i 700px
// è l'iPhone), non il codice: così una finestra stretta sul Mac si comporta come il telefono.

import { useCallback, useEffect, useState } from 'react';
// La versione: unica fonte è il package.json della web app.
import { version as versioneApp } from '../package.json';
import { apiUtente, ErroreApi, mandaCoda } from './api';
import { ascoltaCoda, leggiCoda } from './coda';
import { FornitoreDati, useAggiorna } from './dati';
import { VISTE, useRotta } from './navigazione';
import { FornitoreContesto } from './ui/contesto';
import { FornitoreFinestre } from './ui/finestre';
import { FornitoreOrologio } from './ui/orologio';
import { BandaErrore } from './ui/guscio/BandaErrore';
import { BarraInBasso } from './ui/guscio/BarraInBasso';
import { BarraLaterale } from './ui/guscio/BarraLaterale';
import { InterruttoreContesto } from './ui/guscio/InterruttoreContesto';
import { PulsanteNuovaAttivita } from './ui/nuova/NuovaAttivita';
import { FinestraVersioni } from './ui/versioni/FinestraVersioni';
import { ContenutoVista } from './ui/viste/Viste';

/**
 * Chiede all'API chi sta usando l'app: all'avvio, quando l'app torna in primo piano e su «Riprova».
 * Se la catena Cloudflare Access, Coolify e API funziona non si vede niente; altrimenti la banda.
 */
function useControlloAccesso(): { errore: ErroreApi | null; riprova: () => void } {
  const [errore, setErrore] = useState<ErroreApi | null>(null);
  const [giro, setGiro] = useState(0);
  const { aggiorna } = useAggiorna();
  const riprova = useCallback(() => setGiro((g) => g + 1), []);

  useEffect(() => {
    let attivo = true;
    apiUtente()
      .then(() => { if (attivo) setErrore(null); })
      .catch((e: unknown) => {
        if (attivo) setErrore(e instanceof ErroreApi ? e : new ErroreApi('server', String(e)));
      });
    return () => { attivo = false; };
  }, [giro]);

  // Un'app fissata nel Dock o in Home resta aperta per giorni: tornando in primo piano si ricontrolla
  // l'accesso e si ricaricano i dati (a mezzanotte, per esempio, Oggi è cambiato).
  useEffect(() => {
    const quandoTorna = () => {
      if (document.visibilityState !== 'visible') return;
      riprova();
      aggiorna();
    };
    document.addEventListener('visibilitychange', quandoTorna);
    return () => document.removeEventListener('visibilitychange', quandoTorna);
  }, [riprova, aggiorna]);

  return { errore, riprova };
}

/**
 * Le modifiche fatte senza rete: quante sono in coda, e l'invio quando torna la rete (all'avvio,
 * al ritorno della connessione e quando l'app torna in primo piano).
 */
function useCodaOffline(): number {
  const [quante, setQuante] = useState(() => leggiCoda().length);
  const { aggiorna, segnalaErrore } = useAggiorna();
  useEffect(() => ascoltaCoda(() => setQuante(leggiCoda().length)), []);
  useEffect(() => {
    const manda = async () => {
      if (!leggiCoda().length) return;
      const { inviate, rifiutate } = await mandaCoda();
      if (inviate || rifiutate.length) aggiorna();
      if (rifiutate.length) segnalaErrore(new ErroreApi('server', `Una modifica fatta senza rete non è passata: ${rifiutate[0]}`));
    };
    void manda();
    const quandoTorna = () => { if (document.visibilityState === 'visible') void manda(); };
    window.addEventListener('online', manda);
    document.addEventListener('visibilitychange', quandoTorna);
    return () => {
      window.removeEventListener('online', manda);
      document.removeEventListener('visibilitychange', quandoTorna);
    };
  }, [aggiorna, segnalaErrore]);
  return quante;
}

function Guscio({ orologio }: { orologio: () => Date }) {
  const rotta = useRotta();
  const [versioniAperte, setVersioniAperte] = useState(false);
  const { errore, riprova } = useControlloAccesso();
  const { errore: erroreModifica, chiudiErrore } = useAggiorna();
  const inCoda = useCodaOffline();
  const apriVersioni = useCallback(() => setVersioniAperte(true), []);

  useEffect(() => {
    const nomi = { scheda: 'Attività', area: 'Area', cartella: 'Cartella', progetto: 'Progetto', riunione: 'Riunione' } as const;
    document.title = `${rotta.vista in nomi ? nomi[rotta.vista as keyof typeof nomi] : VISTE[rotta.vista as keyof typeof VISTE].titolo} · Varde`;
  }, [rotta]);

  const banda = errore ?? erroreModifica;
  return (
    <div className="app">
      <BarraLaterale rotta={rotta} versione={versioneApp} onApriVersioni={apriVersioni} />
      <div className="principale">
        <div className="tel-testa">
          <InterruttoreContesto variante="chiara" />
        </div>
        {banda && <BandaErrore errore={banda} onRiprova={errore ? riprova : undefined} onChiudi={errore ? undefined : chiudiErrore} />}
        {inCoda > 0 && !(banda?.tipo === 'in-coda') && (
          <div className="banda-coda" role="status">
            {inCoda === 1 ? 'Una modifica fatta senza rete è in coda' : `${inCoda} modifiche fatte senza rete sono in coda`}: partono appena torna la connessione.
          </div>
        )}
        <ContenutoVista rotta={rotta} adesso={orologio()} versione={versioneApp} onApriVersioni={apriVersioni} />
      </div>
      <BarraInBasso vista={rotta.vista} />
      <PulsanteNuovaAttivita rotta={rotta} />
      {versioniAperte && <FinestraVersioni versioneCorrente={versioneApp} onChiudi={() => setVersioniAperte(false)} />}
    </div>
  );
}

export default function App({ orologio = () => new Date() }: { orologio?: () => Date }) {
  return (
    <FornitoreOrologio orologio={orologio}>
      <FornitoreDati>
        <FornitoreContesto>
          <FornitoreFinestre>
            <Guscio orologio={orologio} />
          </FornitoreFinestre>
        </FornitoreContesto>
      </FornitoreDati>
    </FornitoreOrologio>
  );
}
