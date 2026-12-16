// Domani, Settimana e il riquadro «Prossime azioni senza data» (docs/specifica-viste-oggi-domani-
// settimana.md, 26 novembre 2026).
//
// Il principio: un'attività sta nel giorno in cui la si troverà in Oggi, se nessuno la tocca. Così
// la colonna di oggi della Settimana è esattamente Oggi, e la vista Domani è l'Oggi di domani.
//
// Regole decise con Fabrizio il 26 novembre 2026:
// - nel Lavoro «Domani» è il prossimo giorno lavorativo, come il pulsante «Domani» di una riga: di
//   venerdì è lunedì, e la vista mostra anche quello che cade nel fine settimana in mezzo;
// - nelle schede parallele tutti i task aperti senza data sono prossime azioni;
// - un'attività con la scadenza entro i 7 giorni della Settimana ha già un giorno: sta nella sua
//   colonna, e non fra le prossime azioni senza data.

import { aggiungiGiorni, eLavorativo, type Data } from './calendario';
import type { Contesto } from './contesto';
import type { Attivita } from './attivita';
import { prossimaAzione, schedaAttiva, type Scheda } from './schede';
import { primaDataFissa, prossimaDataFissa, type Ricorrenza } from './ricorrenze';

/** Le colonne della Settimana: oggi e i 6 giorni dopo. */
export const GIORNI_SETTIMANA = 7;

const piuTardi = (a: Data, b: Data): Data => (a > b ? a : b);

/** I giorni della Settimana: da oggi ai 6 dopo, una finestra che si sposta ogni giorno. */
export function giorniDellaSettimana(oggi: Data): Data[] {
  return Array.from({ length: GIORNI_SETTIMANA }, (_, i) => aggiungiGiorni(oggi, i));
}

/**
 * Il giorno in cui un'attività aperta comparirà in Oggi, se resta com'è. `null` se non ha un giorno.
 *
 * - Prima di tutto e scadenza passata: oggi;
 * - una delega, o un'attesa di una risposta: il giorno del sollecito (oggi, se è passato);
 * - una pianificata: la sua data (oggi, se il rinvio notturno non l'ha ancora spostata);
 * - una senza data pianificata ma con la scadenza: il giorno della scadenza.
 */
export function giornoInOggi(
  a: Pick<Attivita, 'stato' | 'primaDiTutto' | 'primaDiTuttoIl' | 'scadenza' | 'personaId' | 'sollecitoIl' | 'pianificataIl'>,
  oggi: Data,
): Data | null {
  if (a.stato !== 'aperta') return null;
  if (a.primaDiTutto !== null && a.primaDiTuttoIl === oggi) return oggi;
  if (a.scadenza !== null && a.scadenza < oggi) return oggi;
  if (a.personaId !== null) return a.sollecitoIl === null ? null : piuTardi(a.sollecitoIl, oggi);
  if (a.pianificataIl !== null) return piuTardi(a.pianificataIl, oggi);
  return a.scadenza;
}

/** Che cosa è una card nel suo giorno: decide l'ordine nella colonna e l'etichetta. */
export const TIPI_NEL_GIORNO = ['scaduta', 'in-scadenza', 'sollecito', 'pianificata'] as const;
export type TipoNelGiorno = (typeof TIPI_NEL_GIORNO)[number];

export function tipoNelGiorno(a: Pick<Attivita, 'scadenza' | 'personaId'>, giorno: Data, oggi: Data): TipoNelGiorno {
  if (a.scadenza !== null && a.scadenza < oggi) return 'scaduta';
  if (a.scadenza === giorno) return 'in-scadenza';
  if (a.personaId !== null) return 'sollecito';
  return 'pianificata';
}

/** Nel Lavoro sabato, domenica, festivi e ferie non sono lavorativi. Nel Personale tutti i giorni lo sono. */
export function giornoNonLavorativo(data: Data, contesto: Contesto, ferie: readonly Data[] = []): boolean {
  return contesto === 'lavoro' && !eLavorativo(data, ferie);
}

/**
 * La colonna stretta della Settimana: nel Lavoro, un giorno non lavorativo senza attività. Appena
 * riceve un'attività torna larga.
 */
export function colonnaStretta(data: Data, contesto: Contesto, ferie: readonly Data[], vuota: boolean): boolean {
  return vuota && giornoNonLavorativo(data, contesto, ferie);
}

/**
 * Le prossime azioni senza data: i task da pianificare delle schede in corso e attive.
 *
 * - scheda sequenziale: la prima attività aperta, se non ha data;
 * - scheda parallela: tutte le attività aperte senza data;
 * - fuori le deleghe e le attese (stanno in In attesa), quelle in Prima di tutto oggi (stanno in
 *   Oggi) e quelle con la scadenza entro la Settimana (stanno nel giorno della scadenza);
 * - prima le schede in corso, poi le attive; dentro, dalla più vecchia.
 */
export function prossimeAzioniSenzaData<T extends Attivita>(attivita: readonly T[], schede: readonly Scheda[], oggi: Data): T[] {
  const limite = aggiungiGiorni(oggi, GIORNI_SETTIMANA - 1);
  const perScheda = new Map<string, T[]>();
  for (const a of attivita) {
    if (!a.schedaId) continue;
    const elenco = perScheda.get(a.schedaId) ?? [];
    elenco.push(a);
    perScheda.set(a.schedaId, elenco);
  }
  const ordineScheda = new Map<string, number>();
  const out: T[] = [];
  for (const s of schede) {
    if (!schedaAttiva(s)) continue;
    ordineScheda.set(s.id, s.stato === 'in_corso' ? 0 : 1);
    const passi = perScheda.get(s.id) ?? [];
    const candidate = s.modalita === 'sequenziale' ? [prossimaAzione(passi)].filter((a): a is T => a !== null) : passi;
    out.push(...candidate.filter((a) =>
      a.stato === 'aperta'
      && a.pianificataIl === null
      && a.personaId === null
      && !(a.primaDiTutto !== null && a.primaDiTuttoIl === oggi)
      && !(a.scadenza !== null && a.scadenza <= limite)));
  }
  return out.sort((a, b) => (ordineScheda.get(a.schedaId!) ?? 1) - (ordineScheda.get(b.schedaId!) ?? 1) || a.creataAt.localeCompare(b.creataAt));
}

/**
 * Un'occorrenza che non è ancora nata: la ricorrenza la creerà alla sua data. La Settimana e Domani
 * la mostrano «come prevista».
 *
 * `spostabile`: si può spostare (o anticipare, o segnare fatta) solo la prossima, quella della data
 * `prossimaIl` della ricorrenza. Le altre aspettano che nasca la precedente.
 */
export interface OccorrenzaPrevista {
  ricorrenza: Ricorrenza;
  il: Data;
  spostabile: boolean;
}

/**
 * Le occorrenze previste dopo oggi fino a `fino` (compreso).
 *
 * Una ricorrenza con un'occorrenza ancora aperta non ne prevede altre: finché quella resta aperta non
 * ne nasce una seconda (analisi funzionale, «Ricorrenti»). A data fissa le occorrenze sono tutte le
 * date della regola. Dal completamento è una sola, alla data già decisa dall'ultima fatta.
 */
export function occorrenzePreviste(
  ricorrenze: readonly Ricorrenza[],
  attivita: readonly Pick<Attivita, 'ricorrenzaId' | 'stato'>[],
  oggi: Data,
  fino: Data,
): OccorrenzaPrevista[] {
  const conAperta = new Set(attivita.filter((a) => a.stato === 'aperta' && a.ricorrenzaId).map((a) => a.ricorrenzaId));
  const out: OccorrenzaPrevista[] = [];
  const domani = aggiungiGiorni(oggi, 1);
  for (const r of ricorrenze) {
    if (!r.attiva || conAperta.has(r.id)) continue;
    if (r.regola === 'dal_completamento') {
      if (r.prossimaIl > oggi && r.prossimaIl <= fino) out.push({ ricorrenza: r, il: r.prossimaIl, spostabile: true });
      continue;
    }
    for (let d = primaDataFissa(r, piuTardi(r.prossimaIl, domani)), i = 0; d <= fino && i < 400; d = prossimaDataFissa(r, d), i++) {
      out.push({ ricorrenza: r, il: d, spostabile: d === r.prossimaIl });
    }
  }
  return out;
}

/** Perché un'occorrenza prevista non si può spostare adesso. `null` se si può. */
export function motivoNonSpostabile(
  r: Pick<Ricorrenza, 'attiva' | 'prossimaIl'>,
  il: Data,
  oggi: Data,
  apertaEsiste: boolean,
): string | null {
  if (!r.attiva) return 'La ricorrente non è più attiva.';
  if (apertaEsiste) return 'La ricorrente ha già un\'occorrenza aperta: si sposta quella.';
  if (il !== r.prossimaIl || il <= oggi) return 'Si sposta solo la prossima occorrenza, prima che nasca.';
  return null;
}

/**
 * L'occorrenza prevista del giorno `il` nasce adesso, al giorno `data`: «sposta solo quell'occorrenza».
 *
 * Portata più avanti conta un rinvio, come il pulsante «Domani». A data fissa la ricorrenza passa
 * alla data dopo `il`, così quella data non nasce una seconda volta. Dal completamento la prossima
 * si decide quando questa sarà fatta, come sempre.
 */
export function occorrenzaAnticipata(
  r: Pick<Ricorrenza, 'regola' | 'giorniSettimana' | 'giornoMese' | 'prossimaIl'>,
  il: Data,
  data: Data,
): { pianificataIl: Data; rinvii: number; prossimaIl: Data } {
  return {
    pianificataIl: data,
    rinvii: data > il ? 1 : 0,
    prossimaIl: r.regola === 'fissa' ? prossimaDataFissa(r, il) : r.prossimaIl,
  };
}
