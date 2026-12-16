// Le viste generali: le sezioni di Oggi e i gruppi di urgenza di Tutte le attività.
//
// Regola della prossima azione: nelle viste generali di una scheda sequenziale compare SOLO la
// prossima azione. In una scheda parallela compaiono tutte. Le attività di una scheda in un giorno o
// chiusa restano fuori.

import { aggiungiGiorni, giorniFra, type Data } from './calendario';
import { POSTI_PRIMA_DI_TUTTO, type Attivita } from './attivita';
import { sollecitoDovuto } from './deleghe';
import { prossimaAzione, schedaAttiva, type Scheda } from './schede';
import { FUSO, giornoDi } from './tempo';

/** Le attività aperte che le viste generali mostrano. */
export function attivitaVisibili<T extends Attivita>(attivita: readonly T[], schede: readonly Scheda[]): T[] {
  const perId = new Map(schede.map((s) => [s.id, s]));
  const perScheda = new Map<string, T[]>();
  for (const a of attivita) {
    if (!a.schedaId) continue;
    const elenco = perScheda.get(a.schedaId) ?? [];
    elenco.push(a);
    perScheda.set(a.schedaId, elenco);
  }
  const prossime = new Map<string, string | null>();
  for (const [id, elenco] of perScheda) prossime.set(id, prossimaAzione(elenco)?.id ?? null);

  return attivita.filter((a) => {
    if (a.stato !== 'aperta') return false;
    if (!a.schedaId) return true;
    const scheda = perId.get(a.schedaId);
    if (!scheda || !schedaAttiva(scheda)) return false;
    return scheda.modalita === 'parallela' || prossime.get(a.schedaId) === a.id;
  });
}

/**
 * Nello stesso giorno, prima le attività con l'ora, in ordine di ora, poi quelle senza (vista Agenda,
 * 1° dicembre 2026). Vale dentro l'ordine per urgenza di ogni vista a elenco.
 */
export function perOra(a: Pick<Attivita, 'ora'>, b: Pick<Attivita, 'ora'>): number {
  if (a.ora === b.ora) return 0;
  if (a.ora === null) return 1;
  if (b.ora === null) return -1;
  return a.ora.localeCompare(b.ora);
}

const perData = (campo: 'pianificataIl' | 'scadenza') => (a: Attivita, b: Attivita) =>
  (a[campo] ?? '').localeCompare(b[campo] ?? '') || perOra(a, b) || a.creataAt.localeCompare(b.creataAt);

export interface SezioniOggi<T extends Attivita = Attivita> {
  primaDiTutto: T[];
  postiLiberi: number;
  scaduto: T[];
  solleciti: T[];
  ricorrenti: T[];
  daFareOggi: T[];
  fatteOggi: T[];
}

/**
 * Le sezioni di Oggi, in quest'ordine. Un'attività sta in una sola sezione: la prima che la
 * riguarda.
 *
 * - Prima di tutto: le scelte di oggi, numerate 1–3;
 * - Scaduto: scadenza passata;
 * - Solleciti (deleghe e attese di una risposta): sollecito a oggi o prima (anche per la risposta arrivata), prima quelle
 *   con la risposta;
 * - Ricorrenti: le occorrenze dovute oggi o rimaste indietro, dalla più vecchia;
 * - Da fare oggi: pianificate per oggi (o prima, se il rinvio notturno non è ancora passato), e
 *   quelle senza data pianificata che scadono oggi (26 novembre 2026: la Settimana le mette nel
 *   giorno della scadenza, e la colonna di oggi è Oggi). Le delegate non ci stanno: aspettano il
 *   loro sollecito;
 * - Fatte oggi: segnate fatte oggi, a Roma.
 */
export function sezioniOggi<T extends Attivita>(
  attivita: readonly T[],
  schede: readonly Scheda[],
  oggi: Data,
  fuso: string = FUSO,
): SezioniOggi<T> {
  const primaDiTutto = attivita
    .filter((a) => a.stato === 'aperta' && a.primaDiTutto !== null && a.primaDiTuttoIl === oggi)
    .sort((a, b) => (a.primaDiTutto ?? 0) - (b.primaDiTutto ?? 0))
    .slice(0, POSTI_PRIMA_DI_TUTTO);
  const giaMostrate = new Set(primaDiTutto.map((a) => a.id));
  const visibili = attivitaVisibili(attivita, schede).filter((a) => !giaMostrate.has(a.id));

  const scaduto = visibili.filter((a) => a.scadenza !== null && a.scadenza < oggi).sort(perData('scadenza'));
  for (const a of scaduto) giaMostrate.add(a.id);

  const solleciti = visibili
    .filter((a) => !giaMostrate.has(a.id) && sollecitoDovuto(a, oggi))
    .sort((a, b) => Number(b.rispostaArrivataAt !== null) - Number(a.rispostaArrivataAt !== null)
      || (a.sollecitoIl ?? '').localeCompare(b.sollecitoIl ?? '') || perOra(a, b) || a.creataAt.localeCompare(b.creataAt));
  for (const a of solleciti) giaMostrate.add(a.id);

  const ricorrenti = visibili
    .filter((a) => !giaMostrate.has(a.id) && a.ricorrenzaId !== null && a.pianificataIl !== null && a.pianificataIl <= oggi)
    .sort(perData('pianificataIl'));
  for (const a of ricorrenti) giaMostrate.add(a.id);

  const daFareOggi = visibili
    .filter((a) => !giaMostrate.has(a.id) && a.personaId === null
      && ((a.pianificataIl !== null && a.pianificataIl <= oggi) || (a.pianificataIl === null && a.scadenza === oggi)))
    .sort((a, b) => perOra(a, b) || perData('pianificataIl')(a, b));

  const fatteOggi = attivita
    .filter((a) => a.stato === 'fatta' && a.fattaAt !== null && giornoDi(a.fattaAt, fuso) === oggi)
    .sort((a, b) => (a.fattaAt ?? '').localeCompare(b.fattaAt ?? ''));

  return { primaDiTutto, postiLiberi: POSTI_PRIMA_DI_TUTTO - primaDiTutto.length, scaduto, solleciti, ricorrenti, daFareOggi, fatteOggi };
}

/** Le attività che si possono mettere in «Prima di tutto»: quelle di oggi non ancora scelte. */
export function candidatePrimaDiTutto<T extends Attivita>(sezioni: Pick<SezioniOggi<T>, 'scaduto' | 'solleciti' | 'ricorrenti' | 'daFareOggi'>): T[] {
  return [...sezioni.scaduto, ...sezioni.solleciti, ...sezioni.ricorrenti, ...sezioni.daFareOggi];
}

/** Quante attività conta Oggi nella barra laterale: le aperte delle sezioni. */
export function contaOggi(sezioni: Pick<SezioniOggi, 'primaDiTutto' | 'scaduto' | 'solleciti' | 'ricorrenti' | 'daFareOggi'>): number {
  return sezioni.primaDiTutto.length + sezioni.scaduto.length + sezioni.solleciti.length + sezioni.ricorrenti.length + sezioni.daFareOggi.length;
}

export const GRUPPI_URGENZA = ['scadute', 'in-scadenza', 'solleciti', 'pianificate', 'senza-data'] as const;
export type ChiaveGruppo = (typeof GRUPPI_URGENZA)[number];

/**
 * I gruppi di Tutte le attività, ordinati per urgenza. Un'attività sta nel primo gruppo che la
 * riguarda.
 *
 * 1. Scadute: scadenza passata, dalla più vecchia;
 * 2. In scadenza: scadenza fra oggi e i prossimi `sogliaScadenza` giorni, oggi compreso;
 * 3. Solleciti (deleghe e attese di una risposta): sollecito a oggi o prima;
 * 4. Pianificate, per data. Una delegata con il sollecito più avanti sta qui, alla data del sollecito;
 * 5. Senza data, dalla più vecchia, così quelle dimenticate risalgono.
 */
export function gruppiUrgenza<T extends Attivita>(
  attivita: readonly T[],
  schede: readonly Scheda[],
  oggi: Data,
  sogliaScadenza = 3,
): Array<{ chiave: ChiaveGruppo; attivita: T[] }> {
  const limite = aggiungiGiorni(oggi, sogliaScadenza);
  const gruppi: Record<ChiaveGruppo, T[]> = { scadute: [], 'in-scadenza': [], solleciti: [], pianificate: [], 'senza-data': [] };
  for (const a of attivitaVisibili(attivita, schede)) {
    if (a.scadenza !== null && a.scadenza < oggi) gruppi.scadute.push(a);
    else if (a.scadenza !== null && a.scadenza <= limite) gruppi['in-scadenza'].push(a);
    else if (sollecitoDovuto(a, oggi)) gruppi.solleciti.push(a);
    else if (dataDiRiferimento(a) !== null) gruppi.pianificate.push(a);
    else gruppi['senza-data'].push(a);
  }
  gruppi.scadute.sort(perData('scadenza'));
  gruppi['in-scadenza'].sort(perData('scadenza'));
  gruppi.solleciti.sort((a, b) => (a.sollecitoIl ?? '').localeCompare(b.sollecitoIl ?? '') || perOra(a, b) || a.creataAt.localeCompare(b.creataAt));
  gruppi.pianificate.sort((a, b) => (dataDiRiferimento(a) ?? '').localeCompare(dataDiRiferimento(b) ?? '') || perOra(a, b) || a.creataAt.localeCompare(b.creataAt));
  gruppi['senza-data'].sort((a, b) => a.creataAt.localeCompare(b.creataAt));
  return GRUPPI_URGENZA.map((chiave) => ({ chiave, attivita: gruppi[chiave] }));
}

/** La data che ordina un'attività fra le pianificate: per una delegata il sollecito. */
export function dataDiRiferimento(a: Pick<Attivita, 'personaId' | 'pianificataIl' | 'sollecitoIl'>): Data | null {
  return a.personaId !== null ? a.sollecitoIl : a.pianificataIl;
}

/** «aperta da N giorni»: da quando è stata creata, in giorni di calendario a Roma. */
export function apertaDaGiorni(a: Pick<Attivita, 'creataAt'>, oggi: Data, fuso: string = FUSO): number {
  return giorniFra(giornoDi(a.creataAt, fuso), oggi);
}

/** Lo stato della scadenza, per il badge: passata, vicina (entro la soglia) o lontana. */
export function statoScadenza(scadenza: Data | null, oggi: Data, sogliaScadenza = 3): 'scaduta' | 'vicina' | 'lontana' | null {
  if (scadenza === null) return null;
  if (scadenza < oggi) return 'scaduta';
  if (scadenza <= aggiungiGiorni(oggi, sogliaScadenza)) return 'vicina';
  return 'lontana';
}
