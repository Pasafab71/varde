// Gli impegni del calendario di Outlook (docs/specifica-calendario-outlook.md, 30 novembre 2026).
//
// Entrano in Varde in sola lettura, come fotografie della finestra dei prossimi 14 giorni, e compaiono
// nella vista Agenda come blocchi occupati. Non sono attività: non hanno scheda, non entrano in Oggi,
// Inbox, ricerca o revisione, e non si rinviano. Varde non scrive mai sul calendario.

import { aggiungiGiorni, type Data } from './calendario';
import type { Contesto } from './contesto';
import type { Intervallo } from './agenda';
import { FUSO, giornoDi, istanteDi } from './tempo';

/** Da dove arrivano gli impegni. Per ora solo il calendario di Outlook dell'account Nordlab. */
export const FONTI_CALENDARIO = ['outlook'] as const;
export type FonteCalendario = (typeof FONTI_CALENDARIO)[number];

/** Il «mostra come» di Outlook: busy, tentative, oof, workingElsewhere, free. */
export const STATI_IMPEGNO = ['occupato', 'provvisorio', 'fuori_sede', 'altrove', 'libero'] as const;
export type StatoImpegno = (typeof STATI_IMPEGNO)[number];

/** Un impegno come lo tiene Varde: un'occorrenza, con il suo contesto già deciso. */
export interface Impegno {
  /** L'id dell'occorrenza, come lo dà Outlook: ogni occorrenza di una ricorrente ha il suo. */
  id: string;
  fonte: FonteCalendario;
  /** Istanti ISO. */
  inizio: string;
  fine: string;
  tuttoIlGiorno: boolean;
  oggetto: string | null;
  luogo: string | null;
  stato: StatoImpegno;
  /** L'indirizzo email di chi lo organizza. */
  organizzatore: string | null;
  contesto: Contesto;
  /** Le categorie di Outlook, com'erano nella fotografia. */
  categorie: string[];
}

/** Un evento come arriva nella fotografia, prima di decidere che cosa tenere. */
export interface EventoCalendario {
  id: string;
  inizio: string;
  fine: string;
  tuttoIlGiorno: boolean;
  oggetto: string | null;
  luogo: string | null;
  stato: StatoImpegno;
  annullato: boolean;
  organizzatore: string | null;
  categorie: string[];
}

/** Il contesto di un impegno: Personale se fra le categorie di Outlook c'è «Personale», senza badare alle maiuscole. */
export function contestoImpegno(categorie: readonly string[]): Contesto {
  return categorie.some((c) => c.trim().toLowerCase() === 'personale') ? 'personale' : 'lavoro';
}

/** Gli impegni di una fotografia: senza gli annullati e senza quelli con stato «libero». */
export function impegniDaFotografia(eventi: readonly EventoCalendario[], fonte: FonteCalendario = 'outlook'): Impegno[] {
  return eventi
    .filter((e) => !e.annullato && e.stato !== 'libero')
    .map((e) => ({
      id: e.id, fonte, inizio: e.inizio, fine: e.fine, tuttoIlGiorno: e.tuttoIlGiorno, oggetto: e.oggetto, luogo: e.luogo,
      stato: e.stato, organizzatore: e.organizzatore, contesto: contestoImpegno(e.categorie), categorie: [...e.categorie],
    }));
}

/**
 * Il tratto di un impegno dentro un giorno di Roma, in minuti dalla mezzanotte. `null` se l'impegno
 * non tocca quel giorno. Un impegno a cavallo della mezzanotte ha un tratto in ciascuno dei due giorni.
 * Un impegno di tutto il giorno copre il giorno intero.
 */
export function trattoNelGiorno(i: Pick<Impegno, 'inizio' | 'fine' | 'tuttoIlGiorno'>, giorno: Data, fuso: string = FUSO): Intervallo | null {
  const inizioGiorno = istanteDi(giorno, '00:00', fuso).getTime();
  const fineGiorno = istanteDi(aggiungiGiorni(giorno, 1), '00:00', fuso).getTime();
  const inizio = new Date(i.inizio).getTime();
  const fine = new Date(i.fine).getTime();
  if (i.tuttoIlGiorno) {
    // Outlook dà gli impegni di tutto il giorno dalla mezzanotte alla mezzanotte: si guardano i giorni.
    const primo = giornoDi(i.inizio, fuso);
    const ultimo = fine > inizio ? giornoDi(new Date(fine - 1), fuso) : primo;
    return giorno >= primo && giorno <= ultimo ? { dalle: 0, alle: 24 * 60 } : null;
  }
  if (fine <= inizioGiorno || inizio >= fineGiorno) return null;
  // Un giorno del cambio d'ora non è lungo 24 ore: i minuti si contano dalla mezzanotte e si fermano a 24:00.
  const dalle = Math.max(0, Math.round((inizio - inizioGiorno) / 60_000));
  const alle = Math.min(24 * 60, Math.round((Math.min(fine, fineGiorno) - inizioGiorno) / 60_000));
  return alle > dalle ? { dalle, alle } : null;
}

/**
 * Se un impegno conta per le fasce libere. Tutti contano, i provvisori compresi (anche gli inviti senza
 * risposta), tranne un impegno di tutto il giorno «altrove»: dice dove si lavora, non che si è
 * occupati (deciso durante lo sviluppo, 1° dicembre 2026).
 */
export function occupa(i: Pick<Impegno, 'tuttoIlGiorno' | 'stato'>): boolean {
  return !(i.tuttoIlGiorno && i.stato === 'altrove');
}

/**
 * Se un impegno tocca almeno un giorno di Roma fra `dal` e `al`, estremi compresi. Un impegno di tutto
 * il giorno vale per i suoi giorni (non tocca il giorno della sua mezzanotte finale), gli altri per i
 * loro istanti: uno a cavallo della mezzanotte tocca i due giorni.
 */
export function toccaIGiorni(i: Pick<Impegno, 'inizio' | 'fine' | 'tuttoIlGiorno'>, dal: Data, al: Data, fuso: string = FUSO): boolean {
  if (al < dal) return false;
  if (i.tuttoIlGiorno) {
    const inizio = new Date(i.inizio).getTime();
    const fine = new Date(i.fine).getTime();
    const primo = giornoDi(i.inizio, fuso);
    const ultimo = fine > inizio ? giornoDi(new Date(fine - 1), fuso) : primo;
    return primo <= al && ultimo >= dal;
  }
  return new Date(i.inizio).getTime() < istanteDi(aggiungiGiorni(al, 1), '00:00', fuso).getTime()
    && new Date(i.fine).getTime() > istanteDi(dal, '00:00', fuso).getTime();
}

/** La lettura degli impegni (`GET /ingresso/calendario`) copre al massimo 31 giorni. */
export const GIORNI_LETTURA_CALENDARIO = 31;

/**
 * Un impegno provvisorio si può togliere dall'Agenda (richiesta di Fabrizio del 2 dicembre 2026):
 * Varde non lo mostra più e non lo conta più per le fasce libere. In Outlook resta com'è, perché Varde
 * non scrive mai sul calendario. Gli altri impegni no: si cancellano in Outlook.
 */
export function siPuoTogliere(i: Pick<Impegno, 'stato'>): boolean {
  return i.stato === 'provvisorio';
}

/**
 * Il segno «tolto» di un impegno dopo una fotografia nuova. Resta finché l'impegno è provvisorio, così
 * il giro successivo non lo rimette. Se in Outlook l'impegno diventa occupato, fuori sede o altrove
 * (per esempio perché Fabrizio l'ha accettato) il segno cade e l'impegno torna nell'Agenda.
 */
export function toltoDopoFotografia(stato: StatoImpegno, tolto: string | null): string | null {
  return stato === 'provvisorio' ? tolto : null;
}

/** Gli impegni che toccano un giorno di Roma. */
export function impegniDelGiorno<T extends Pick<Impegno, 'inizio' | 'fine' | 'tuttoIlGiorno'>>(impegni: readonly T[], giorno: Data, fuso: string = FUSO): Array<T & Intervallo> {
  const out: Array<T & Intervallo> = [];
  for (const i of impegni) {
    const t = trattoNelGiorno(i, giorno, fuso);
    if (t) out.push({ ...i, ...t });
  }
  return out;
}

/** Lo stato della sincronizzazione di una fonte: l'ultima fotografia e quando è arrivata (istanti ISO). */
export interface StatoCalendario {
  generato: string;
  ricevuto: string;
}

/** Dopo quanto il calendario si dice non aggiornato: 2 ore. */
export const CALENDARIO_VECCHIO_MS = 2 * 60 * 60 * 1000;

/**
 * Se il calendario è vecchio: l'ultima fotografia è stata fatta più di 2 ore fa. Conta il momento in
 * cui Power Automate l'ha fatta (`generato`), non quello in cui è arrivata: una fotografia vecchia
 * mandata in ritardo dal Mac è comunque vecchia.
 */
export function calendarioVecchio(s: StatoCalendario | null, adesso: Date): boolean {
  return s !== null && adesso.getTime() - new Date(s.generato).getTime() > CALENDARIO_VECCHIO_MS;
}

const normale = (t: string) => t.trim().toLowerCase().replace(/[._-]+/g, ' ').replace(/\s+/g, ' ');

/**
 * Chi organizza, come si legge: «tu», il nome di una persona nota a Varde, o com'è arrivato.
 *
 * L'organizzatore arriva come indirizzo o come nome: lo script del Mac manda il nome che Outlook
 * mostra, e l'indirizzo solo se il nome manca. Fabrizio si riconosce dai suoi indirizzi e dal nome che
 * ne ha la prima parte («fabrizio.pasini@…» è «Fabrizio Pasini»). Una persona nota a Varde si
 * riconosce dai suoi indirizzi o dal nome.
 */
export function nomeOrganizzatore(
  valore: string | null,
  persone: ReadonlyArray<{ nome: string; email: readonly string[] }>,
  io: ReadonlySet<string>,
): string | null {
  if (!valore || !valore.trim()) return null;
  const v = valore.trim();
  const e = v.toLowerCase();
  if (io.has(e) || [...io].some((x) => normale(x.split('@')[0]) === normale(v))) return 'tu';
  const persona = persone.find((p) => p.email.some((x) => x.toLowerCase() === e) || normale(p.nome) === normale(v));
  return persona?.nome ?? v;
}
