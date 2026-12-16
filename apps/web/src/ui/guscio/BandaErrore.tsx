// La banda in cima alla vista quando qualcosa non va: l'accesso, la rete, o una modifica rifiutata
// dal server.
//
// Il caso che conta di più è la sessione scaduta: Cloudflare Access rimanda alla pagina di login,
// e una chiamata dell'app non può seguirla. Ricaricando la pagina il browser ci passa, e dopo il
// login si torna qui.

import type { ErroreApi } from '../../api';

export function BandaErrore({ errore, onRiprova, onChiudi }: { errore: ErroreApi; onRiprova?: () => void; onChiudi?: () => void }) {
  if (errore.tipo === 'sessione') {
    return (
      <div className="banda-errore" role="alert">
        <span>La sessione di Cloudflare Access è scaduta.</span>
        <button type="button" onClick={() => window.location.reload()}>Accedi di nuovo</button>
      </div>
    );
  }
  if (errore.tipo === 'in-coda') {
    return (
      <div className="banda-coda" role="status">
        <span>{errore.message}</span>
        {onChiudi && <button type="button" className="modale-chiudi" onClick={onChiudi} aria-label="Chiudi l'avviso">✕</button>}
      </div>
    );
  }
  return (
    <div className="banda-errore" role="alert">
      <span>{errore.message}</span>
      {errore.tipo !== 'negato' && onRiprova && <button type="button" onClick={onRiprova}>Riprova</button>}
      {onChiudi && <button type="button" className="modale-chiudi" onClick={onChiudi} aria-label="Chiudi l'avviso">✕</button>}
    </div>
  );
}
