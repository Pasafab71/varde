// I due contesti dell'app (analisi funzionale, «Contesto»).
//
// Ogni area, scheda, attività, ricorrenza e voce di Inbox appartiene a un solo contesto, e tutte le
// viste mostrano solo quello attivo. Il contesto attivo si ricorda per dispositivo: il Mac e
// l'iPhone possono stare su contesti diversi.

export const CONTESTI = ['lavoro', 'personale'] as const;

export type Contesto = (typeof CONTESTI)[number];

/** Il contesto di un dispositivo che non ne ha ancora scelto uno. */
export const CONTESTO_INIZIALE: Contesto = 'lavoro';

const ETICHETTE: Record<Contesto, string> = {
  lavoro: 'Lavoro',
  personale: 'Personale',
};

/** Il nome del contesto come si legge nell'interfaccia: «Lavoro», «Personale». */
export function etichettaContesto(contesto: Contesto): string {
  return ETICHETTE[contesto];
}

/**
 * Vero se il valore è un contesto valido.
 *
 * Serve dove il contesto arriva da fuori (memoria del browser, parametri di una richiesta): un
 * valore rimasto da una versione precedente o scritto a mano non deve diventare un contesto.
 */
export function eContesto(valore: unknown): valore is Contesto {
  return typeof valore === 'string' && (CONTESTI as readonly string[]).includes(valore);
}
