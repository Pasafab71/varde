// La vista Agenda (docs/specifica-calendario-outlook.md, 1° dicembre 2026): le attività con l'ora in
// una griglia oraria, le fasce libere del giorno e la disposizione dei blocchi che si sovrappongono.
//
// Qui ci sono solo i conti, in minuti dalla mezzanotte di Roma. La vista che li usa è in risposte.ts
// (`vistaAgenda`), la griglia che li disegna nella web app.

/** Un tratto di un giorno, in minuti dalla mezzanotte: 9:00–9:30 è { dalle: 540, alle: 570 }. */
export interface Intervallo {
  dalle: number;
  alle: number;
}

/** Le fasce libere più corte di così non si mostrano. */
export const FASCIA_MINIMA = 30;

/** Il passo della griglia: le attività si collocano e si allungano di 15 minuti alla volta. */
export const PASSO_GRIGLIA = 15;

/** Le ore che la griglia mostra comunque: dalle 8 alle 19. */
export const GRIGLIA_PREDEFINITA = { dalle: 8, alle: 19 } as const;

/**
 * Le fasce libere di un giorno: i tratti dell'orario di lavoro che niente occupa, di almeno
 * `minimo` minuti.
 *
 * - `occupati`: tutto quello che c'è nel giorno (impegni e attività con l'ora), anche sovrapposto,
 *   anche fuori orario;
 * - `da`: il minuto da cui partire. In Oggi è l'ora attuale: le fasce già passate non servono più.
 *
 * Fuori dall'orario di lavoro non si calcola niente.
 */
export function fasceLibere(
  occupati: readonly Intervallo[],
  orario: Intervallo,
  opzioni: { minimo?: number; da?: number } = {},
): Intervallo[] {
  const minimo = opzioni.minimo ?? FASCIA_MINIMA;
  const fine = orario.alle;
  let t = Math.max(orario.dalle, opzioni.da ?? orario.dalle);
  const libere: Intervallo[] = [];
  for (const o of [...occupati].sort((a, b) => a.dalle - b.dalle || a.alle - b.alle)) {
    if (t >= fine) break;
    if (o.alle <= t) continue;
    if (o.dalle > t) {
      const alle = Math.min(o.dalle, fine);
      if (alle - t >= minimo) libere.push({ dalle: t, alle });
    }
    t = Math.max(t, o.alle);
  }
  if (fine - t >= minimo) libere.push({ dalle: t, alle: fine });
  return libere;
}

/** Dove sta un blocco nella sua colonna: la sua corsia e quante corsie ha il suo gruppo. */
export interface Corsia {
  corsia: number;
  corsie: number;
}

/**
 * Affianca i blocchi che si sovrappongono, come Outlook: i blocchi che si toccano, anche passando
 * per un terzo, formano un gruppo, e il gruppo divide la larghezza in corsie. Ogni blocco prende la
 * prima corsia libera, il primo arrivato a sinistra. Restituisce i blocchi in ordine di inizio.
 */
export function affianca<T extends Intervallo>(blocchi: readonly T[]): Array<T & Corsia> {
  const ordinati = [...blocchi].sort((a, b) => a.dalle - b.dalle || b.alle - a.alle);
  const out: Array<T & Corsia> = [];
  let gruppo: Array<T & Corsia> = [];
  let fineGruppo = -Infinity;
  const chiudi = () => {
    const corsie = Math.max(0, ...gruppo.map((b) => b.corsia)) + 1;
    for (const b of gruppo) b.corsie = corsie;
    out.push(...gruppo);
    gruppo = [];
  };
  for (const b of ordinati) {
    if (b.dalle >= fineGruppo && gruppo.length) chiudi();
    const occupate = new Set(gruppo.filter((x) => x.alle > b.dalle).map((x) => x.corsia));
    let corsia = 0;
    while (occupate.has(corsia)) corsia++;
    gruppo.push({ ...b, corsia, corsie: 1 });
    fineGruppo = Math.max(fineGruppo, b.alle);
  }
  if (gruppo.length) chiudi();
  return out;
}

/**
 * Le ore intere che la griglia mostra: dalle 8 alle 19, allargate all'orario di lavoro e a quello che
 * ne esce, così nessun blocco resta fuori.
 */
export function oreDellaGriglia(blocchi: readonly Intervallo[], orario: Intervallo): { dalle: number; alle: number } {
  const inizio = Math.min(GRIGLIA_PREDEFINITA.dalle * 60, orario.dalle, ...blocchi.map((b) => b.dalle));
  const fine = Math.max(GRIGLIA_PREDEFINITA.alle * 60, orario.alle, ...blocchi.map((b) => b.alle));
  return { dalle: Math.max(0, Math.floor(inizio / 60)), alle: Math.min(24, Math.ceil(fine / 60)) };
}

/** Il minuto arrotondato al passo della griglia: in su, in giù o al più vicino. */
export function alPasso(minuti: number, verso: 'su' | 'giu' | 'vicino' = 'vicino', passo = PASSO_GRIGLIA): number {
  const f = verso === 'su' ? Math.ceil : verso === 'giu' ? Math.floor : Math.round;
  return f(minuti / passo) * passo;
}
