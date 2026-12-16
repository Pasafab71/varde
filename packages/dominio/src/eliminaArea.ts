// L'eliminazione di un'Area vuota (richiesta di Fabrizio del 1° dicembre 2026).
//
// Un'Area si elimina solo se non contiene niente di vivo: cartelle, progetti (anche chiusi), attività
// non chiuse, task aperti o in un giorno, ricorrenti, riunioni, serie di riunioni. La storia resta:
// le attività chiuse e i task fatti o scartati perdono l'Area e si ritrovano «Senza area». La regola
// sta qui perché la usano sia l'API sia l'API finta dei test.

/** Quello che c'è in un'Area, contato. */
export interface ContenutoArea {
  cartelle: number;
  /** Attivi e chiusi. */
  progetti: number;
  /** Le attività in corso, attive o in un giorno. */
  attivita: number;
  /** I task aperti o in un giorno che stanno direttamente nell'Area o in un suo progetto. */
  task: number;
  ricorrenti: number;
  riunioni: number;
  serie: number;
  /** Le attività chiuse: restano, senza Area. */
  attivitaChiuse: number;
  /** I task fatti o scartati: restano, senza Area. */
  taskChiusi: number;
}

const conta = (n: number, uno: string, tanti: string) => `${n} ${n === 1 ? uno : tanti}`;

/** Quello che impedisce di eliminare l'Area, in parole. Vuoto se l'Area si può eliminare. */
export function cosaTieneArea(c: ContenutoArea): string[] {
  const voci: Array<[number, string, string]> = [
    [c.cartelle, 'cartella', 'cartelle'],
    [c.progetti, 'progetto', 'progetti'],
    [c.attivita, 'attività', 'attività'],
    [c.task, 'task aperto', 'task aperti'],
    [c.ricorrenti, 'ricorrente', 'ricorrenti'],
    [c.riunioni, 'riunione', 'riunioni'],
    [c.serie, 'serie di riunioni', 'serie di riunioni'],
  ];
  return voci.filter(([n]) => n > 0).map(([n, uno, tanti]) => conta(n, uno, tanti));
}

/** Il messaggio per chi prova a eliminare un'Area che non è vuota, o null se si può eliminare. */
export function motivoAreaNonEliminabile(nome: string, c: ContenutoArea): string | null {
  const dentro = cosaTieneArea(c);
  if (!dentro.length) return null;
  return `L'Area «${nome}» non è vuota: contiene ${elenco(dentro)}. Sposta o elimina quello che contiene, poi elimina l'Area.`;
}

/** Quello che resta senza Area dopo l'eliminazione, in parole, o null se non resta niente. */
export function cosaRestaSenzaArea(c: ContenutoArea): string | null {
  const resta = [
    c.attivitaChiuse > 0 ? conta(c.attivitaChiuse, 'attività chiusa', 'attività chiuse') : null,
    c.taskChiusi > 0 ? conta(c.taskChiusi, 'task fatto o scartato', 'task fatti o scartati') : null,
  ].filter((x): x is string => x !== null);
  return resta.length ? elenco(resta) : null;
}

function elenco(parti: string[]): string {
  return parti.length === 1 ? parti[0] : `${parti.slice(0, -1).join(', ')} e ${parti[parti.length - 1]}`;
}
