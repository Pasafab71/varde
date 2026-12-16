// Un limite di richieste a finestra fissa, in memoria. Basta per un'istanza sola dell'API: con due
// istanze ognuna conta per conto suo, e il limite raddoppia, che per questo uso va ancora bene.

/** Restituisce la funzione che dice se `chiave` può fare un'altra richiesta adesso. */
export function creaLimite(massimo: number, finestraMs: number, adesso: () => Date): (chiave: string) => boolean {
  const conti = new Map<string, { inizio: number; n: number }>();
  return (chiave) => {
    const t = adesso().getTime();
    const c = conti.get(chiave);
    if (c && t - c.inizio < finestraMs) {
      c.n++;
      return c.n <= massimo;
    }
    // Le finestre scadute si buttano ogni tanto, così la mappa non cresce senza fine.
    if (conti.size > 1000) for (const [k, v] of conti) if (t - v.inizio >= finestraMs) conti.delete(k);
    conti.set(chiave, { inizio: t, n: 1 });
    return true;
  };
}
