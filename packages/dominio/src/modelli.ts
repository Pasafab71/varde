// I modelli di scheda (analisi funzionale, «Modelli»): titolo con segnaposto, passi, modalità.
// Creare da modello chiede solo i valori dei segnaposto e le date.
//
// Un segnaposto si scrive fra graffe: «Offerta {cliente}». Lo stesso segnaposto vale nel titolo e
// nei passi, e si chiede una volta sola.

import type { Contesto } from './contesto';
import type { ModalitaScheda } from './schede';

export interface PassoModello {
  titolo: string;
}

export interface ModelloScheda {
  id: string;
  contesto: Contesto;
  nome: string;
  titoloModello: string;
  modalita: ModalitaScheda;
  passi: PassoModello[];
}

const SEGNAPOSTO = /\{([^{}]{1,40})\}/g;

/** I segnaposto di un modello, ognuno una volta, nell'ordine in cui compaiono. */
export function segnapostiDi(testi: readonly string[]): string[] {
  const visti: string[] = [];
  for (const t of testi) {
    for (const m of t.matchAll(SEGNAPOSTO)) {
      const nome = m[1].trim();
      if (nome && !visti.includes(nome)) visti.push(nome);
    }
  }
  return visti;
}

/** Il testo con i segnaposto sostituiti. Un segnaposto senza valore resta com'è. */
export function applicaSegnaposti(testo: string, valori: Readonly<Record<string, string>>): string {
  return testo.replace(SEGNAPOSTO, (intero, nome: string) => {
    const v = valori[nome.trim()];
    return v !== undefined && v.trim() ? v.trim() : intero;
  });
}

/** «cliente» → «Cliente»: l'etichetta del campo che chiede il valore. */
export function etichettaSegnaposto(nome: string): string {
  return nome.charAt(0).toUpperCase() + nome.slice(1);
}
