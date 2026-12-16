// Le impostazioni: i valori predefiniti dell'analisi funzionale, tutti modificabili. Quelle dei corsi
// sono state tolte nella 0.9.0, insieme ai corsi.

import type { Data } from './calendario';

export interface Impostazioni {
  /** Giorni dalla delega al sollecito (lavorativi nel Lavoro). */
  giorniSollecito: number;
  /** «In scadenza»: entro quanti giorni, oggi compreso. */
  sogliaScadenza: number;
  /** «Ferma da N giorni»: dopo quanti giorni lavorativi senza modifiche. */
  sogliaFerma: number;
  /** Da quanti rinvii un'attività entra nella revisione settimanale. */
  sogliaRevisioneRinvii: number;
  /** I giorni di ferie: nel Lavoro non sono lavorativi. */
  ferie: Data[];
  /** L'ora del riepilogo dei solleciti, «09:00». */
  oraSolleciti: string;
  /**
   * L'orario di lavoro (vista Agenda, 1° dicembre 2026): fuori da qui la griglia ha il fondo
   * tratteggiato e non si calcolano fasce libere.
   */
  lavoroDalle: string;
  lavoroAlle: string;
}

export const IMPOSTAZIONI_PREDEFINITE: Impostazioni = {
  giorniSollecito: 3,
  sogliaScadenza: 3,
  sogliaFerma: 3,
  sogliaRevisioneRinvii: 5,
  ferie: [],
  oraSolleciti: '09:00',
  lavoroDalle: '09:00',
  lavoroAlle: '18:00',
};

/** «08:30:00» (come lo restituisce Postgres) → «08:30». */
export function oraBreve(ora: string): string {
  return ora.slice(0, 5);
}
