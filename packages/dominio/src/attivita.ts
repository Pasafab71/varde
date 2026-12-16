// Le attività e i loro rinvii (analisi funzionale, «Attività» e «Date, urgenza e rinvii»).

import type { Data } from './calendario';
import type { Contesto } from './contesto';
import { primoGiornoUtile } from './giorni';

/** Il canale con cui è partita una delega (analisi funzionale, «Delega»). */
export const CANALI_DELEGA = ['mail', 'teams', 'voce', 'altro'] as const;
export type CanaleDelega = (typeof CANALI_DELEGA)[number];

/**
 * Che cosa aspetta un'attività con una persona: `delega`, la fa la persona; `risposta`, Fabrizio ha
 * fatto la sua parte (per esempio ha scritto la mail) e aspetta la risposta per andare avanti.
 * Deciso il 24 novembre 2026: stesse regole della delega, parole diverse.
 */
export const TIPI_ATTESA = ['delega', 'risposta'] as const;
export type TipoAttesa = (typeof TIPI_ATTESA)[number];

export const STATI_ATTIVITA = ['aperta', 'fatta', 'un_giorno', 'scartata'] as const;
export type StatoAttivita = (typeof STATI_ATTIVITA)[number];

export const ORIGINI_ATTIVITA = ['manuale', 'outlook', 'gmail', 'appunto', 'claude', 'ricorrenza'] as const;
export type OrigineAttivita = (typeof ORIGINI_ATTIVITA)[number];

/** I posti di «Prima di tutto»: al massimo tre, ed è voluto. */
export const POSTI_PRIMA_DI_TUTTO = 3;

export interface Attivita {
  id: string;
  contesto: Contesto;
  schedaId: string | null;
  areaId: string | null;
  /**
   * Il progetto di un'attività fuori dalle schede (della stessa Area). Un'attività in una scheda sta
   * nel progetto della scheda: questo campo resta vuoto.
   */
  progettoId: string | null;
  /** La riunione da cui è nata, se è nata da una voce di Inbox di una riunione. */
  riunioneId: string | null;
  titolo: string;
  note: string | null;
  /** La posizione fra i passi della scheda. */
  ordine: number;
  stato: StatoAttivita;
  pianificataIl: Data | null;
  scadenza: Data | null;
  rinvii: number;
  /** 1–3 se è in «Prima di tutto», con il giorno della scelta. */
  primaDiTutto: number | null;
  primaDiTuttoIl: Data | null;
  origine: OrigineAttivita;
  /**
   * La delega, o l'attesa di una risposta: chi, da quando, con quale canale e quando sollecitare.
   * Senza persona l'attività non aspetta nessuno, e `tipoAttesa` non conta.
   */
  personaId: string | null;
  tipoAttesa: TipoAttesa;
  delegataIl: Data | null;
  canale: CanaleDelega | null;
  sollecitoIl: Data | null;
  /** Istante ISO: la persona ha risposto nel thread collegato. */
  rispostaArrivataAt: string | null;
  /** Per un'attività in un giorno: quando riguardarla. */
  riguardaIl: Data | null;
  /** L'occorrenza di quale ricorrenza. */
  ricorrenzaId: string | null;
  /** Per un'attività nata da una mail: da fare o da rispondere, e quando è arrivata (istante ISO). */
  tipoPosta: 'da_fare' | 'da_rispondere' | null;
  postaRicevutaAt: string | null;
  /** La risposta arrivata nel thread di una delega: chi, con che oggetto, il testo riportato. */
  rispostaDa: string | null;
  rispostaOggetto: string | null;
  rispostaTesto: string | null;
  /** Istante ISO. */
  fattaAt: string | null;
  /** Istante ISO. */
  creataAt: string;
  /**
   * L'orario nel giorno dell'attività (vista Agenda, 1° dicembre 2026): «14:00», ora di Roma. Vale
   * per il giorno dell'attività, cioè la data pianificata, o il sollecito per una delega o
   * un'attesa. Senza giorno non c'è ora.
   */
  ora: string | null;
  /** La durata in minuti, con l'ora: 30 se non si sceglie. */
  durataMin: number | null;
}

/** La durata di un'attività a cui si dà un'ora senza dire quanto dura. */
export const DURATA_PREDEFINITA = 30;
/** La durata più corta: un passo della griglia dell'Agenda. */
export const DURATA_MINIMA = 15;
/** La durata più lunga: mezza giornata e un po' di più, oltre è un errore di trascinamento. */
export const DURATA_MASSIMA = 12 * 60;

const FORMATO_ORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Vero se il valore è un'ora «HH:MM» valida. */
export function eOra(valore: unknown): valore is string {
  return typeof valore === 'string' && FORMATO_ORA.test(valore);
}

/** Il giorno di un'attività: la data pianificata, o il sollecito se aspetta una persona. */
export function giornoDellAttivita(a: Pick<Attivita, 'personaId' | 'pianificataIl' | 'sollecitoIl'>): Data | null {
  return a.personaId !== null ? a.sollecitoIl : a.pianificataIl;
}

/** Senza ora: quello che resta a un'attività il cui giorno cambia con un comando di rinvio. */
export const SENZA_ORA = { ora: null, durataMin: null } as const;

export interface Rinvio {
  id: string;
  pianificataIl: Data;
  rinvii: number;
}

/**
 * Il rinvio notturno, alle 00:00 di Roma.
 *
 * Ogni attività aperta con data pianificata precedente a oggi passa al primo giorno utile da oggi in
 * poi (nel Lavoro il primo giorno lavorativo) e il suo contatore dei rinvii sale di 1. Le delegate
 * restano ferme (per loro conta la data di sollecito), e così le occorrenze delle ricorrenti. «Prima di
 * tutto» si azzera: le scelte dei giorni passati si tolgono.
 *
 * Toglie anche l'ora (vista Agenda, 1° dicembre 2026): l'orario di ieri non vale per oggi. Vale per
 * le rinviate e per ogni attività aperta il cui giorno è passato, comprese le deleghe con il sollecito
 * di ieri (`senzaOra`).
 *
 * È idempotente: rieseguito lo stesso giorno non cambia più niente.
 */
export function rinvioNotturno(
  attivita: readonly Attivita[],
  oggi: Data,
  ferie: readonly Data[] = [],
): { rinviate: Rinvio[]; primaDiTuttoAzzerate: string[]; senzaOra: string[] } {
  const rinviate: Rinvio[] = [];
  const primaDiTuttoAzzerate: string[] = [];
  const senzaOra: string[] = [];
  for (const a of attivita) {
    if (a.primaDiTutto !== null && a.primaDiTuttoIl !== oggi) primaDiTuttoAzzerate.push(a.id);
    if (a.stato === 'aperta' && a.ora !== null) {
      const giorno = giornoDellAttivita(a);
      if (giorno === null || giorno < oggi) senzaOra.push(a.id);
    }
    if (a.stato !== 'aperta' || a.pianificataIl === null || a.pianificataIl >= oggi) continue;
    // Una delegata aspetta la sua data di sollecito: la sua data pianificata non conta.
    if (a.personaId !== null) continue;
    // Un'occorrenza di una ricorrente tiene la sua data: «da N giorni» dice da quanto aspetta.
    if (a.ricorrenzaId !== null) continue;
    rinviate.push({ id: a.id, pianificataIl: primoGiornoUtile(oggi, a.contesto, ferie), rinvii: a.rinvii + 1 });
  }
  return { rinviate, primaDiTuttoAzzerate, senzaOra };
}

/** Quello che chiede una modifica del giorno e dell'ora (PATCH di un'attività, trascinamento nell'Agenda). */
export interface RichiestaOrario {
  /** Il giorno dell'attività: la data pianificata, o il sollecito per una delega o un'attesa. */
  data?: Data | null;
  /** La data pianificata, come la cambia il campo «Pianificata» del dettaglio. */
  pianificataIl?: Data | null;
  ora?: string | null;
  durataMin?: number | null;
}

type CampiOrario = Pick<Attivita, 'pianificataIl' | 'rinvii' | 'primaDiTutto' | 'primaDiTuttoIl' | 'sollecitoIl' | 'ora' | 'durataMin'>;

/**
 * Il giorno e l'ora dopo una modifica. Restituisce i campi che cambiano, o il motivo per cui la
 * modifica non si fa.
 *
 * - `data` sposta il giorno dell'attività: la data pianificata (con le regole del rinvio manuale), o
 *   il sollecito per una delega o un'attesa;
 * - `pianificataIl` cambia la data pianificata, come prima;
 * - `ora` dà o toglie l'orario. Con l'ora serve un giorno. La durata resta quella di prima, o 30 minuti;
 * - un giorno che cambia senza un'ora nella stessa richiesta toglie l'ora: l'orario di un giorno non
 *   vale per un altro. Il trascinamento nell'Agenda porta sempre l'ora, e così il dettaglio.
 */
export function cambiaOrario(a: Attivita, r: RichiestaOrario, oggi: Data): { modifiche: Partial<CampiOrario> } | { errore: string } {
  const modifiche: Partial<CampiOrario> = {};
  if (r.data !== undefined) {
    if (a.personaId !== null) {
      if (r.data === null) return { errore: 'Una delega ha sempre il giorno del sollecito.' };
      if (r.data !== a.sollecitoIl) modifiche.sollecitoIl = r.data;
    } else if (r.data !== a.pianificataIl) Object.assign(modifiche, rinviaA(a, r.data, oggi));
  } else if (r.pianificataIl !== undefined && r.pianificataIl !== a.pianificataIl) {
    Object.assign(modifiche, rinviaA(a, r.pianificataIl, oggi));
  }
  const giorno = giornoDellAttivita({ ...a, ...modifiche });
  const giornoCambiato = giorno !== giornoDellAttivita(a);

  if (r.durataMin !== undefined && r.durataMin !== null) {
    if (!Number.isInteger(r.durataMin) || r.durataMin < DURATA_MINIMA || r.durataMin > DURATA_MASSIMA) {
      return { errore: `Durata: da ${DURATA_MINIMA} minuti a ${DURATA_MASSIMA / 60} ore.` };
    }
  }
  if (r.ora !== undefined) {
    if (r.ora === null) return { modifiche: { ...modifiche, ...SENZA_ORA } };
    if (!eOra(r.ora)) return { errore: 'Ora: scrivila come 14:30.' };
    if (giorno === null) return { errore: 'L\'ora va con un giorno: scegli prima la data.' };
    const durataMin = r.durataMin ?? a.durataMin ?? DURATA_PREDEFINITA;
    if (minutiDi(r.ora) + durataMin > 24 * 60) return { errore: 'Il task finirebbe dopo mezzanotte: accorcia la durata.' };
    return { modifiche: { ...modifiche, ora: r.ora, durataMin } };
  }
  if (giornoCambiato || giorno === null) return { modifiche: a.ora === null ? modifiche : { ...modifiche, ...SENZA_ORA } };
  if (r.durataMin !== undefined) {
    if (a.ora === null) return { errore: 'La durata va con l\'ora: scegli prima l\'ora.' };
    const durataMin = r.durataMin ?? DURATA_PREDEFINITA;
    if (minutiDi(a.ora) + durataMin > 24 * 60) return { errore: 'Il task finirebbe dopo mezzanotte: accorcia la durata.' };
    modifiche.durataMin = durataMin;
  }
  return { modifiche };
}

/** «14:30» → 870: i minuti dalla mezzanotte. */
export function minutiDi(ora: string): number {
  const [h, m] = ora.split(':').map(Number);
  return h * 60 + m;
}

/** 870 → «14:30». */
export function oraDaMinuti(minuti: number): string {
  const m = Math.max(0, Math.min(24 * 60 - 1, Math.round(minuti)));
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** «14:00–14:45»: l'orario di un'attività con l'ora. */
export function orarioDi(a: Pick<Attivita, 'ora' | 'durataMin'>): string | null {
  if (a.ora === null) return null;
  return `${oraCorta(a.ora)}–${oraCorta(oraDaMinuti(minutiDi(a.ora) + (a.durataMin ?? DURATA_PREDEFINITA)))}`;
}

/** «09:15» → «9:15», come si scrive nei testi. */
export function oraCorta(ora: string): string {
  return ora.replace(/^0(\d)/, '$1');
}

/**
 * Il rinvio manuale: «Domani», «Scegli giorno…» o la data cambiata nel dettaglio.
 *
 * Se la nuova data è successiva alla precedente il contatore sale di 1. Dare una data a
 * un'attività che non l'aveva non è un rinvio. Un'attività portata a un altro giorno lascia il suo
 * posto in «Prima di tutto», che vale solo per oggi.
 */
export function rinviaA(
  attivita: Attivita,
  nuovaData: Data | null,
  oggi: Data,
): Pick<Attivita, 'pianificataIl' | 'rinvii' | 'primaDiTutto' | 'primaDiTuttoIl'> {
  const precedente = attivita.pianificataIl;
  const rinviata = precedente !== null && nuovaData !== null && nuovaData > precedente;
  const restaPrimaDiTutto = attivita.primaDiTutto !== null && nuovaData === oggi;
  return {
    pianificataIl: nuovaData,
    rinvii: attivita.rinvii + (rinviata ? 1 : 0),
    primaDiTutto: restaPrimaDiTutto ? attivita.primaDiTutto : null,
    primaDiTuttoIl: restaPrimaDiTutto ? attivita.primaDiTuttoIl : null,
  };
}

/** «rinviata N volte» si mostra da 2 in su. */
export function mostraRinvii(attivita: Pick<Attivita, 'rinvii'>): boolean {
  return attivita.rinvii >= 2;
}
