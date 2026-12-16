// Le risposte delle viste, costruite dai dati di un contesto.
//
// Le usano l'API (che carica i dati dal database) e l'API finta dei test di montaggio (che li tiene
// in memoria): così le due calcolano le viste nello stesso modo e non possono divergere.

import { eLavorativo, eWeekend, nomeFestivo, type Data } from './calendario';
import type { Contesto } from './contesto';
import { DURATA_PREDEFINITA, giornoDellAttivita, minutiDi, type Attivita } from './attivita';
import { affianca, alPasso, fasceLibere, oreDellaGriglia, type Corsia, type Intervallo } from './agenda';
import { COLORE_RIPIEGO } from './colori';
import { calendarioVecchio, impegniDelGiorno, nomeOrganizzatore, occupa, type Impegno, type StatoCalendario } from './impegni';
import { oraDi } from './tempo';
import { domani, scorciatoieGiorni } from './giorni';
import { deleghePerSollecito, sollecitoPredefinito, type Persona, type RaggruppamentoInAttesa } from './deleghe';
import type { Impostazioni } from './impostazioni';
import { testoRegola, type Ricorrenza } from './ricorrenze';
import { gruppiInbox, vociDaSmistare, type FontePosta, type VoceInbox } from './inbox';
import { apertoDiPartenza, cartellaDi, cartelleDi, contenutoAperto, progettiAttiviDi, type Cartella, type ContenutoAperto, type Progetto } from './progetti';
import { luoghi, percorsoAttivita, percorsoCartella, percorsoDiPosto, percorsoProgetto, percorsoTask, type PezzoPercorso } from './percorso';
import {
  ancoraAperteDallaPrecedente, cartellaDellaRiunione, dividiTitolo, giornoBreve, inizioPeriodo, intestazioneGiorno, piuRecentiPrima, riunioneIn, riunioniNuove as soloNuove,
  statoMinuta, vicineNellaSerie, vociRiquadro,
  type FonteRiunione, type PeriodoRiunioni, type PostoRiunioni, type Riunione, type RiunioneCompleta, type SerieRiunioni, type StatoMinuta,
} from './riunioni';
import {
  avanzamento, motivoNonTrasformabile, prossimaAzione, puoChiudere, schedaAttiva, type Area, type ModalitaScheda, type Scheda, type StatoScheda,
} from './schede';
import { apertaDaGiorni, attivitaVisibili, contaOggi, gruppiUrgenza, perOra, sezioniOggi, type ChiaveGruppo } from './viste';
import { AVVISO_IN_CORSO, cardInCorso, schedaFerma, schedeInCorso, type CardInCorso } from './inCorso';
import {
  giorniDellaSettimana, giornoInOggi, giornoNonLavorativo, colonnaStretta, occorrenzePreviste, prossimeAzioniSenzaData, tipoNelGiorno,
  TIPI_NEL_GIORNO, type OccorrenzaPrevista, type TipoNelGiorno,
} from './pianificazione';
import { dataBreveTesto } from './testi';
import { conEsterni, eFabrizio, nomiBrevi, rigaPartecipanti } from './persone';

/** Tutto quello che serve alle viste di un contesto. */
export interface DatiContesto {
  contesto: Contesto;
  aree: Area[];
  schede: Scheda[];
  /** Le aperte, quelle delle schede non chiuse e le fatte degli ultimi giorni. */
  attivita: Attivita[];
  persone: Persona[];
  /** Le ricorrenze attive del contesto. */
  ricorrenze: Ricorrenza[];
  /** Le voci di Inbox da smistare del contesto. */
  voci: VoceInbox[];
  /** Tutti i progetti del contesto, attivi e chiusi. */
  progetti: Progetto[];
  /** Le cartelle delle Aree del contesto (gerarchia, 1° dicembre 2026). */
  cartelle?: Cartella[];
  /** Le riunioni del contesto, senza i loro testi. */
  riunioni: Riunione[];
  /** Le serie di riunioni del contesto. */
  serie: SerieRiunioni[];
  /**
   * Gli indirizzi di Fabrizio (quello dell'accesso e le caselle di Outlook): servono a toglierlo dai
   * partecipanti e a capire chi è esterno.
   */
  io?: string[];
}

/** Il giorno e le regole: oggi a Roma, le impostazioni, il fuso. */
export interface Giornata {
  oggi: Data;
  imp: Impostazioni;
  fuso: string;
  /** Istante ISO di adesso. */
  adesso?: string;
}

/** Un'attività come la vede il client: con la sua scheda, la sua Area e la persona a cui è delegata. */
export interface RigaAttivita extends Attivita {
  scheda: { id: string; titolo: string; colore: string; modalita: ModalitaScheda; stato: StatoScheda } | null;
  area: { id: string; nome: string } | null;
  /** Il progetto: quello della scheda, o il suo se è fuori dalle schede. */
  progetto: { id: string; nome: string } | null;
  /** Il percorso completo: Area, cartella, progetto, attività (la scheda). Ogni pezzo solo se c'è. */
  percorso: PezzoPercorso[];
  persona: { id: string; nome: string } | null;
  /** Per un'occorrenza: la regola («ogni lunedì») e il giorno dell'ultima fatta. */
  ricorrenza: { id: string; regola: string; ultimaFattaIl: Data | null; dalCompletamento: boolean } | null;
  apertaDaGiorni?: number;
  /**
   * Un'occorrenza non ancora nata, «come prevista» (Domani e Settimana): `il` è il giorno in cui
   * nascerà. Non è un'attività vera: si sposta, si anticipa o si segna fatta con la rotta della sua
   * ricorrenza, e solo se è `spostabile`.
   */
  prevista?: { il: Data; spostabile: boolean };
}

type DatiRighe = Pick<DatiContesto, 'aree' | 'schede' | 'persone' | 'ricorrenze' | 'progetti' | 'cartelle'>;

export function arricchisci(dati: DatiRighe): (a: Attivita) => RigaAttivita {
  const schede = new Map(dati.schede.map((s) => [s.id, s]));
  const aree = new Map(dati.aree.map((a) => [a.id, a]));
  const progetti = new Map(dati.progetti.map((p) => [p.id, p]));
  const persone = new Map(dati.persone.map((p) => [p.id, p]));
  const ricorrenze = new Map(dati.ricorrenze.map((r) => [r.id, r]));
  const l = luoghi(dati);
  return (a) => {
    const r = a.ricorrenzaId ? ricorrenze.get(a.ricorrenzaId) : undefined;
    const s = a.schedaId ? schede.get(a.schedaId) : undefined;
    const areaId = s ? s.areaId : a.areaId;
    const area = areaId ? aree.get(areaId) : undefined;
    const progettoId = s ? s.progettoId : a.progettoId;
    const progetto = progettoId ? progetti.get(progettoId) : undefined;
    const persona = a.personaId ? persone.get(a.personaId) : undefined;
    return {
      ...a,
      scheda: s ? { id: s.id, titolo: s.titolo, colore: s.colore, modalita: s.modalita, stato: s.stato } : null,
      area: area ? { id: area.id, nome: area.nome } : null,
      progetto: progetto ? { id: progetto.id, nome: progetto.nome } : null,
      percorso: percorsoTask(a, l),
      persona: persona ? { id: persona.id, nome: persona.nome } : null,
      ricorrenza: r ? { id: r.id, regola: testoRegola(r), ultimaFattaIl: r.ultimaFattaIl, dalCompletamento: r.regola === 'dal_completamento' } : null,
    };
  };
}

/** L'Area di un'attività: quella della sua scheda, o la sua se è sciolta. */
export function areaDi(a: Pick<Attivita, 'schedaId' | 'areaId'>, schede: ReadonlyMap<string, Scheda>): string | null {
  return a.schedaId ? (schede.get(a.schedaId)?.areaId ?? null) : a.areaId;
}

/** I giorni dei comandi di rinvio: oggi, dove porta «Domani», le scorciatoie di «Scegli giorno…». */
export interface Giorni {
  oggi: Data;
  ferie: Data[];
  domani: Data;
  scorciatoie: Data[];
  sogliaScadenza: number;
}

export function giorniDeiComandi(g: Giornata, contesto: Contesto): Giorni {
  return {
    oggi: g.oggi,
    ferie: g.imp.ferie,
    domani: domani(g.oggi, contesto, g.imp.ferie),
    scorciatoie: scorciatoieGiorni(g.oggi, contesto, g.imp.ferie),
    sogliaScadenza: g.imp.sogliaScadenza,
  };
}

/** Le Aree non archiviate del contesto, nel loro ordine. */
function areeInOrdine(dati: Pick<DatiContesto, 'aree'>): Area[] {
  return dati.aree.filter((a) => !a.archiviata).sort((a, b) => a.ordine - b.ordine || a.nome.localeCompare(b.nome, 'it'));
}

const areeVive = (dati: Pick<DatiContesto, 'aree'>) => areeInOrdine(dati).map((a) => ({ id: a.id, nome: a.nome }));

/** I progetti attivi delle Aree non archiviate: nell'ordine delle Aree, e in ogni Area nel loro. */
function progettiInOrdine(dati: Pick<DatiContesto, 'aree' | 'progetti'>): Progetto[] {
  return areeInOrdine(dati).flatMap((a) => progettiAttiviDi(dati.progetti, a.id));
}

/** I progetti attivi con la loro Area: per i menu Progetto delle finestre. */
const progettiVivi = (dati: Pick<DatiContesto, 'aree' | 'progetti'>) => progettiInOrdine(dati).map((p) => ({ id: p.id, nome: p.nome, areaId: p.areaId }));

/** Il progetto attivo di una scheda, o `null`: una scheda di un progetto chiuso sta con quelle fuori dai progetti. */
function progettoAttivoDi(s: Pick<Scheda, 'progettoId' | 'areaId'>, attivi: ReadonlyMap<string, Progetto>): string | null {
  const p = s.progettoId ? attivi.get(s.progettoId) : undefined;
  return p && p.areaId === s.areaId ? p.id : null;
}

// ---------------------------------------------------------------------------------------------
// Oggi

export interface VistaOggi extends Giorni {
  primaDiTutto: RigaAttivita[];
  postiLiberi: number;
  scaduto: RigaAttivita[];
  solleciti: RigaAttivita[];
  ricorrenti: RigaAttivita[];
  daFareOggi: RigaAttivita[];
  fatteOggi: RigaAttivita[];
}

export function vistaOggi(dati: DatiContesto, g: Giornata): VistaOggi {
  const s = sezioniOggi(dati.attivita, dati.schede, g.oggi, g.fuso);
  const riga = arricchisci(dati);
  return {
    ...giorniDeiComandi(g, dati.contesto),
    primaDiTutto: s.primaDiTutto.map(riga),
    postiLiberi: s.postiLiberi,
    scaduto: s.scaduto.map(riga),
    solleciti: s.solleciti.map(riga),
    ricorrenti: s.ricorrenti.map(riga),
    daFareOggi: s.daFareOggi.map(riga),
    fatteOggi: s.fatteOggi.map(riga),
  };
}

/** Un'occorrenza prevista come riga: un'attività che ancora non c'è, con la sua ricorrenza. */
function rigaPrevista(p: OccorrenzaPrevista, dati: DatiRighe): RigaAttivita {
  const r = p.ricorrenza;
  const a: Attivita = {
    id: `prevista-${r.id}-${p.il}`,
    contesto: r.contesto, schedaId: null, areaId: r.areaId, progettoId: r.progettoId, riunioneId: null, titolo: r.titolo, note: null, ordine: 0, stato: 'aperta',
    pianificataIl: p.il, scadenza: null, rinvii: 0, primaDiTutto: null, primaDiTuttoIl: null, origine: 'ricorrenza',
    personaId: null, tipoAttesa: 'delega', delegataIl: null, canale: null, sollecitoIl: null, rispostaArrivataAt: null,
    riguardaIl: null, ricorrenzaId: r.id, tipoPosta: null, postaRicevutaAt: null, rispostaDa: null, rispostaOggetto: null,
    rispostaTesto: null, fattaAt: null, creataAt: `${p.il}T00:00:00Z`, ora: null, durataMin: null,
  };
  return { ...arricchisci(dati)(a), prevista: { il: p.il, spostabile: p.spostabile } };
}

/** Il pannello accanto a Oggi e Domani, e il riquadro in basso della Settimana. */
export interface VistaPannello extends Giorni {
  /** Tutte le deleghe e le attese aperte, anche con il sollecito più avanti, per data di sollecito. */
  inAttesa: RigaAttivita[];
  /** Le prossime azioni senza data delle schede in corso e attive. */
  prossimeAzioni: RigaAttivita[];
  /** Le riunioni arrivate e non ancora aperte, dalla più recente: il riquadro «Riunioni nuove». */
  riunioniNuove: RigaRiunione[];
}

export function vistaPannello(dati: DatiContesto, g: Giornata): VistaPannello {
  const riga = arricchisci(dati);
  return {
    ...giorniDeiComandi(g, dati.contesto),
    inAttesa: delegheVisibili(dati.attivita, dati.schede).map(riga),
    prossimeAzioni: prossimeAzioniSenzaData(dati.attivita, dati.schede, g.oggi).map(riga),
    riunioniNuove: soloNuove(dati.riunioni).map(rigaRiunione(dati)),
  };
}

// ---------------------------------------------------------------------------------------------
// Domani: l'Oggi di domani

export interface VistaDomani extends Giorni {
  /** Il giorno che la vista mostra: `domani` dei comandi, nel Lavoro il prossimo giorno lavorativo. */
  il: Data;
  inScadenza: RigaAttivita[];
  solleciti: RigaAttivita[];
  /** Le pianificate, con le occorrenze delle ricorrenti (anche quelle che nasceranno stanotte). */
  pianificate: RigaAttivita[];
}

/** L'ordine dentro un giorno: Prima di tutto, poi per data (il sollecito per le deleghe), poi dalla più vecchia. */
function perOrdineNelGiorno(a: Attivita, b: Attivita): number {
  return (a.primaDiTutto ?? 9) - (b.primaDiTutto ?? 9)
    || ((a.personaId ? a.sollecitoIl : a.pianificataIl) ?? '').localeCompare((b.personaId ? b.sollecitoIl : b.pianificataIl) ?? '')
    || perOra(a, b)
    || a.creataAt.localeCompare(b.creataAt);
}

/**
 * Le attività che si troveranno in Oggi nei giorni dopo oggi fino a `fino`, e le occorrenze previste
 * di quei giorni, ognuna con il suo giorno.
 */
function inArrivo(dati: DatiContesto, g: Giornata, fino: Data): Array<{ a: RigaAttivita; giorno: Data }> {
  const riga = arricchisci(dati);
  const vere = attivitaVisibili(dati.attivita, dati.schede)
    .map((a) => ({ a, giorno: giornoInOggi(a, g.oggi) }))
    .filter((x): x is { a: Attivita; giorno: Data } => x.giorno !== null && x.giorno > g.oggi && x.giorno <= fino)
    .map((x) => ({ a: riga(x.a), giorno: x.giorno }));
  const previste = occorrenzePreviste(dati.ricorrenze, dati.attivita, g.oggi, fino).map((p) => ({ a: rigaPrevista(p, dati), giorno: p.il }));
  return [...vere, ...previste];
}

export function vistaDomani(dati: DatiContesto, g: Giornata): VistaDomani {
  const giorni = giorniDeiComandi(g, dati.contesto);
  const sezioni: Record<'inScadenza' | 'solleciti' | 'pianificate', RigaAttivita[]> = { inScadenza: [], solleciti: [], pianificate: [] };
  for (const { a, giorno } of inArrivo(dati, g, giorni.domani)) {
    const tipo = tipoNelGiorno(a, giorno, g.oggi);
    (tipo === 'in-scadenza' ? sezioni.inScadenza : tipo === 'sollecito' ? sezioni.solleciti : sezioni.pianificate).push(a);
  }
  return {
    ...giorni,
    il: giorni.domani,
    inScadenza: sezioni.inScadenza.sort(perOrdineNelGiorno),
    solleciti: sezioni.solleciti.sort(perOrdineNelGiorno),
    pianificate: sezioni.pianificate.sort(perOrdineNelGiorno),
  };
}

/** Quante cose ci sono domani: il numero accanto a «Domani» nella barra. */
export function contaDomani(v: Pick<VistaDomani, 'inScadenza' | 'solleciti' | 'pianificate'>): number {
  return v.inScadenza.length + v.solleciti.length + v.pianificate.length;
}

// ---------------------------------------------------------------------------------------------
// Settimana: sette colonne da oggi

export interface CardSettimana extends RigaAttivita {
  /** Che cosa è nel suo giorno: scaduta (solo oggi), in scadenza, sollecito, pianificata. */
  tipo: TipoNelGiorno;
}

export interface GiornoSettimana {
  data: Data;
  /** Nel Lavoro: sabato, domenica, festivi e ferie. */
  nonLavorativo: boolean;
  /** Un giorno non lavorativo senza attività: la colonna è larga la metà. */
  stretto: boolean;
  attivita: CardSettimana[];
}

export interface VistaSettimana extends Giorni {
  giorni: GiornoSettimana[];
}

export function vistaSettimana(dati: DatiContesto, g: Giornata): VistaSettimana {
  const date = giorniDellaSettimana(g.oggi);
  const riga = arricchisci(dati);
  // La colonna di oggi è Oggi: le sezioni aperte, con Prima di tutto.
  const s = sezioniOggi(dati.attivita, dati.schede, g.oggi, g.fuso);
  const perGiorno = new Map<Data, RigaAttivita[]>(date.map((d) => [d, []]));
  perGiorno.set(g.oggi, [...s.primaDiTutto, ...s.scaduto, ...s.solleciti, ...s.ricorrenti, ...s.daFareOggi].map(riga));
  for (const { a, giorno } of inArrivo(dati, g, date[date.length - 1])) perGiorno.get(giorno)?.push(a);
  return {
    ...giorniDeiComandi(g, dati.contesto),
    giorni: date.map((data) => {
      const attivita = (perGiorno.get(data) ?? [])
        .map((a) => ({ ...a, tipo: tipoNelGiorno(a, data, g.oggi) }))
        .sort((a, b) => TIPI_NEL_GIORNO.indexOf(a.tipo) - TIPI_NEL_GIORNO.indexOf(b.tipo) || perOrdineNelGiorno(a, b));
      return {
        data,
        nonLavorativo: giornoNonLavorativo(data, dati.contesto, g.imp.ferie),
        stretto: colonnaStretta(data, dati.contesto, g.imp.ferie, attivita.length === 0),
        attivita,
      };
    }),
  };
}

// ---------------------------------------------------------------------------------------------
// Agenda: Oggi, Domani e Settimana con l'ora (docs/specifica-calendario-outlook.md, 1° dicembre 2026)

/** Le tre viste che hanno anche l'Agenda. */
export const VISTE_AGENDA = ['oggi', 'domani', 'settimana'] as const;
export type VistaConAgenda = (typeof VISTE_AGENDA)[number];

/** Un'attività nell'Agenda: con il suo contesto (l'Agenda li mostra insieme) e il colore del bordo. */
export interface CardAgenda extends CardSettimana {
  /** Il colore della sua Area, o della scheda se l'Area non c'è. */
  colore: string;
}

/** Un'attività con l'ora, nella griglia: inizio e fine in minuti, e la corsia fra quelle che si sovrappongono. */
export interface BloccoAgenda extends CardAgenda, Intervallo, Corsia {}

export interface GiornoAgenda {
  data: Data;
  /** Il nome del festivo, per la testata: «Immacolata». */
  festa: string | null;
  /** Un giorno di ferie (impostazioni). */
  ferie: boolean;
  weekend: boolean;
  /** Lunedì–venerdì, non festivo e non di ferie: solo qui si calcolano le fasce libere. */
  lavorativo: boolean;
  /**
   * Le fasce libere, in minuti. Contano tutto quello che c'è nel giorno, dei due contesti: il filtro
   * Lavoro | Personale | Entrambi non le cambia.
   */
  liberi: Intervallo[];
  /** Le attività con l'ora, di entrambi i contesti, affiancate dove si sovrappongono. */
  blocchi: BloccoAgenda[];
  /** Le attività del giorno senza ora: «Da collocare» e la fascia «Senza orario». */
  senzaOra: CardAgenda[];
  /** Gli impegni di Outlook con un orario, dei due contesti, nel loro tratto del giorno. */
  impegni: ImpegnoAgenda[];
  /** Gli impegni di Outlook di tutto il giorno: la fascia sopra la griglia. */
  tuttoIlGiorno: ImpegnoAgenda[];
}

/** Un impegno di Outlook nell'Agenda: in sola lettura, con chi lo organizza già scritto come si legge. */
export interface ImpegnoAgenda extends Intervallo {
  id: string;
  oggetto: string | null;
  luogo: string | null;
  stato: Impegno['stato'];
  /** «tu», il nome di una persona nota a Varde, o l'indirizzo. */
  organizzatore: string | null;
  contesto: Contesto;
  tuttoIlGiorno: boolean;
  /** Istanti ISO, per il riquadro del dettaglio. */
  inizio: string;
  fine: string;
}

/** Gli impegni del calendario e quello che serve a mostrarli. */
export interface CalendarioAgenda {
  impegni: readonly Impegno[];
  stato: StatoCalendario | null;
  /** Gli indirizzi di Fabrizio: l'organizzatore che è lui si legge «tu». */
  io: readonly string[];
}

export interface VistaAgenda {
  vista: VistaConAgenda;
  oggi: Data;
  /** Dove porta «Domani» nel contesto della barra: il giorno della vista Domani. */
  domani: Data;
  /** L'ora di adesso a Roma, «11:25»: la linea rossa in Oggi. */
  adesso: string | null;
  /** L'orario di lavoro, in minuti. */
  orario: Intervallo;
  /** Le ore intere della griglia: dalle 8 alle 19, o di più se un blocco ne esce. */
  griglia: { dalle: number; alle: number };
  giorni: GiornoAgenda[];
  /**
   * Lo stato del calendario di Outlook: `null` se non è mai arrivata una fotografia. `vecchio` se
   * l'ultima è di più di 2 ore fa.
   */
  calendario: (StatoCalendario & { vecchio: boolean }) | null;
}

/** Le attività di un contesto, giorno per giorno, come le mostra la vista. */
function attivitaPerGiorno(dati: DatiContesto, g: Giornata, vista: VistaConAgenda, il: Data, delContestoDellaBarra: boolean): Map<Data, CardSettimana[]> {
  const per = new Map<Data, CardSettimana[]>();
  const metti = (giorno: Data, a: CardSettimana) => per.set(giorno, [...(per.get(giorno) ?? []), a]);
  if (vista === 'settimana') {
    for (const giorno of vistaSettimana(dati, g).giorni) for (const a of giorno.attivita) metti(giorno.data, a);
  } else if (vista === 'oggi') {
    const s = sezioniOggi(dati.attivita, dati.schede, g.oggi, g.fuso);
    const riga = arricchisci(dati);
    for (const a of [...s.primaDiTutto, ...s.scaduto, ...s.solleciti, ...s.ricorrenti, ...s.daFareOggi]) {
      metti(g.oggi, { ...riga(a), tipo: tipoNelGiorno(a, g.oggi, g.oggi) });
    }
  } else {
    // Domani è il giorno della barra: nel Lavoro, di venerdì, lunedì. Il contesto della barra ci mette
    // anche quello che cade nei giorni in mezzo, come la vista a elenco; l'altro solo quello del giorno.
    for (const { a, giorno } of inArrivo(dati, g, il)) {
      if (delContestoDellaBarra || giorno === il) metti(il, { ...a, tipo: tipoNelGiorno(a, giorno, g.oggi) });
    }
  }
  return per;
}

/**
 * L'Agenda di Oggi, Domani o Settimana, con le attività dei due contesti: il filtro Lavoro | Personale
 * | Entrambi lo applica la web app, perché le fasce libere contano tutto anche quando il filtro
 * nasconde qualcosa.
 *
 * Un'attività sta nella griglia se ha l'ora e il suo giorno è quello della colonna; le altre stanno
 * fra quelle senza ora.
 */
export function vistaAgenda(
  perContesto: readonly DatiContesto[],
  g: Giornata,
  vista: VistaConAgenda,
  contesto: Contesto,
  calendario: CalendarioAgenda = { impegni: [], stato: null, io: [] },
): VistaAgenda {
  const il = domani(g.oggi, contesto, g.imp.ferie);
  const date = vista === 'settimana' ? giorniDellaSettimana(g.oggi) : [vista === 'oggi' ? g.oggi : il];
  const orario = { dalle: minutiDi(g.imp.lavoroDalle), alle: minutiDi(g.imp.lavoroAlle) };
  const adesso = g.adesso ? oraDi(g.adesso, g.fuso) : null;

  const perGiorno = new Map<Data, CardAgenda[]>(date.map((d) => [d, []]));
  for (const dati of perContesto) {
    const aree = new Map(dati.aree.map((a) => [a.id, a]));
    const schede = new Map(dati.schede.map((s) => [s.id, s]));
    const colore = (a: CardSettimana) => {
      const areaId = areaDi(a, schede);
      return (areaId ? aree.get(areaId)?.colore : undefined) ?? a.scheda?.colore ?? COLORE_RIPIEGO;
    };
    for (const [giorno, elenco] of attivitaPerGiorno(dati, g, vista, il, dati.contesto === contesto)) {
      perGiorno.get(giorno)?.push(...elenco.map((a) => ({ ...a, colore: colore(a) })));
    }
  }

  const persone = perContesto[0]?.persone ?? [];
  const io = new Set(calendario.io.map((e) => e.toLowerCase()));
  const comeSiLegge = (i: Impegno & Intervallo): ImpegnoAgenda => ({
    id: i.id, oggetto: i.oggetto, luogo: i.luogo, stato: i.stato, organizzatore: nomeOrganizzatore(i.organizzatore, persone, io),
    contesto: i.contesto, tuttoIlGiorno: i.tuttoIlGiorno, inizio: i.inizio, fine: i.fine, dalle: i.dalle, alle: i.alle,
  });

  const giorni = date.map((data): GiornoAgenda => {
    const delGiorno = impegniDelGiorno(calendario.impegni, data, g.fuso)
      .sort((a, b) => a.dalle - b.dalle || b.alle - a.alle || (a.oggetto ?? '').localeCompare(b.oggetto ?? '', 'it'));
    const tutte = (perGiorno.get(data) ?? [])
      .sort((a, b) => TIPI_NEL_GIORNO.indexOf(a.tipo) - TIPI_NEL_GIORNO.indexOf(b.tipo) || perOrdineNelGiorno(a, b));
    const conOra = tutte.filter((a) => a.ora !== null && !a.prevista && giornoDellAttivita(a) === data);
    const blocchi = affianca(conOra.map((a) => {
      const dalle = minutiDi(a.ora!);
      return { ...a, dalle, alle: Math.min(24 * 60, dalle + (a.durataMin ?? DURATA_PREDEFINITA)) };
    }));
    const lavorativo = eLavorativo(data, g.imp.ferie);
    // In Oggi le fasce partono da adesso, al quarto d'ora dopo: quelle passate non servono più.
    const da = data === g.oggi && adesso ? alPasso(minutiDi(adesso), 'su') : undefined;
    return {
      data,
      festa: nomeFestivo(data),
      ferie: g.imp.ferie.includes(data),
      weekend: eWeekend(data),
      lavorativo,
      // Le fasce contano tutto: attività e impegni dei due contesti, i provvisori compresi.
      liberi: lavorativo ? fasceLibere([...blocchi, ...delGiorno.filter(occupa)], orario, { da }) : [],
      blocchi,
      senzaOra: tutte.filter((a) => !conOra.includes(a)),
      impegni: delGiorno.filter((i) => !i.tuttoIlGiorno).map(comeSiLegge),
      tuttoIlGiorno: delGiorno.filter((i) => i.tuttoIlGiorno).map(comeSiLegge),
    };
  });

  return {
    vista,
    oggi: g.oggi,
    domani: il,
    adesso,
    orario,
    griglia: oreDellaGriglia(giorni.flatMap((x) => [...x.blocchi, ...x.impegni]), orario),
    giorni,
    calendario: calendario.stato
      ? { ...calendario.stato, vecchio: calendarioVecchio(calendario.stato, g.adesso ? new Date(g.adesso) : new Date(calendario.stato.ricevuto)) }
      : null,
  };
}

// ---------------------------------------------------------------------------------------------
// «Dove»: l'albero dei posti in cui mettere un task (gerarchia, 1° dicembre 2026)

/** Un posto dell'albero «Dove». Le intestazioni (Area, cartella) non si scelgono: `posto` è `null`. */
export interface VoceDove {
  /** «area:<id>», «progetto:<id>», «attivita:<id>», «nessuno»; per le intestazioni «testa-…». */
  chiave: string;
  tipo: 'area' | 'cartella' | 'progetto' | 'attivita' | 'nessuno';
  nome: string;
  /** Il rientro nell'albero: 0 l'Area, poi un passo per livello. */
  profondita: number;
  /** Il colore dell'Area o dell'attività. */
  colore: string | null;
  /**
   * Dove finisce il task scegliendo questa voce. `cartellaId` c'è solo nell'albero delle riunioni
   * (`alberoCollocazione`), dove una cartella si sceglie.
   */
  posto: { areaId: string | null; cartellaId?: string | null; progettoId: string | null; schedaId: string | null } | null;
  /** Il percorso completo, come si legge nel campo una volta scelto: «Alfa › GAIA › Dispatching automatico». */
  percorso: string;
}

/**
 * L'albero «Dove» delle finestre (Nuovo task, Sposta…): per ogni Area «Direttamente in …», le cartelle
 * con i loro progetti, i progetti fuori dalle cartelle, ognuno con le sue attività in corso e attive, e
 * le attività fuori dai progetti. In fondo «Senza area», con le attività senza Area.
 */
export function alberoDove(dati: Pick<DatiContesto, 'aree' | 'cartelle' | 'progetti' | 'schede'>): VoceDove[] {
  const l = luoghi(dati);
  const aree = areeInOrdine(dati);
  const vive = new Set(aree.map((a) => a.id));
  const lavorano = dati.schede.filter(schedaAttiva).sort((a, b) => a.titolo.localeCompare(b.titolo, 'it'));
  const attivi = new Map(dati.progetti.filter((p) => p.stato === 'attivo').map((p) => [p.id, p]));
  const out: VoceDove[] = [];
  const testo = (pezzi: readonly PezzoPercorso[], ultimo?: string) => [...pezzi.map((x) => x.nome), ...(ultimo ? [ultimo] : [])].join(' › ');
  const attivita = (x: Scheda, profondita: number) => out.push({
    chiave: `attivita:${x.id}`, tipo: 'attivita', nome: x.titolo, profondita, colore: x.colore,
    posto: { areaId: x.areaId, progettoId: progettoAttivoDi(x, attivi), schedaId: x.id }, percorso: testo(percorsoAttivita(x, l), x.titolo),
  });
  const progetto = (p: Progetto, profondita: number) => {
    out.push({ chiave: `progetto:${p.id}`, tipo: 'progetto', nome: p.nome, profondita, colore: null, posto: { areaId: p.areaId, progettoId: p.id, schedaId: null }, percorso: testo(percorsoProgetto(p, l), p.nome) });
    for (const x of lavorano.filter((s) => progettoAttivoDi(s, attivi) === p.id)) attivita(x, profondita + 1);
  };
  for (const a of aree) {
    out.push({ chiave: `testa-area:${a.id}`, tipo: 'area', nome: a.nome, profondita: 0, colore: a.colore, posto: null, percorso: a.nome });
    out.push({ chiave: `area:${a.id}`, tipo: 'area', nome: `Direttamente in ${a.nome}`, profondita: 1, colore: null, posto: { areaId: a.id, progettoId: null, schedaId: null }, percorso: a.nome });
    const progetti = progettiAttiviDi(dati.progetti, a.id);
    for (const c of cartelleDi(dati.cartelle ?? [], a.id)) {
      out.push({ chiave: `testa-cartella:${c.id}`, tipo: 'cartella', nome: c.nome, profondita: 1, colore: null, posto: null, percorso: `${a.nome} › ${c.nome}` });
      for (const p of progetti.filter((x) => cartellaDi(x, l.cartelle)?.id === c.id)) progetto(p, 2);
    }
    for (const p of progetti.filter((x) => cartellaDi(x, l.cartelle) === null)) progetto(p, 1);
    for (const x of lavorano.filter((s) => s.areaId === a.id && progettoAttivoDi(s, attivi) === null)) attivita(x, 1);
  }
  out.push({ chiave: 'testa-senza', tipo: 'nessuno', nome: 'Senza area', profondita: 0, colore: null, posto: null, percorso: '' });
  out.push({ chiave: 'nessuno', tipo: 'nessuno', nome: 'Da nessuna parte', profondita: 1, colore: null, posto: { areaId: null, progettoId: null, schedaId: null }, percorso: 'Senza area' });
  for (const x of lavorano.filter((s) => !s.areaId || !vive.has(s.areaId))) attivita(x, 1);
  return out;
}

/** La chiave «Dove» del posto in cui sta un task o una cosa da creare (o una riunione, anche in una cartella). */
export function chiaveDove(posto: { areaId: string | null; cartellaId?: string | null; progettoId: string | null; schedaId: string | null }): string {
  if (posto.schedaId) return `attivita:${posto.schedaId}`;
  if (posto.progettoId) return `progetto:${posto.progettoId}`;
  if (posto.cartellaId) return `cartella:${posto.cartellaId}`;
  if (posto.areaId) return `area:${posto.areaId}`;
  return 'nessuno';
}

/**
 * L'albero della collocazione di una riunione o di una serie (1° dicembre 2026,
 * docs/modifica-riunioni-cartella.md): come l'albero «Dove», senza le attività, e le cartelle si
 * scelgono. Per ogni Area «Direttamente in …», poi le cartelle con i loro progetti rientrati, poi i
 * progetti fuori dalle cartelle. In fondo «Senza area». I progetti sono quelli attivi, più quello
 * in cui la riunione sta già (`progettoAttuale`), anche se è chiuso.
 */
export function alberoCollocazione(dati: Pick<DatiContesto, 'aree' | 'cartelle' | 'progetti'>, progettoAttuale: string | null = null): VoceDove[] {
  const l = luoghi({ ...dati, schede: [] });
  const out: VoceDove[] = [];
  const testo = (pezzi: readonly PezzoPercorso[], ultimo: string) => [...pezzi.map((x) => x.nome), ultimo].join(' › ');
  const progetto = (p: Progetto, profondita: number) => out.push({
    chiave: `progetto:${p.id}`, tipo: 'progetto', nome: p.stato === 'chiuso' ? `${p.nome} (chiuso)` : p.nome, profondita, colore: null,
    posto: { areaId: p.areaId, cartellaId: null, progettoId: p.id, schedaId: null }, percorso: testo(percorsoProgetto(p, l), p.nome),
  });
  for (const a of areeInOrdine(dati)) {
    out.push({ chiave: `testa-area:${a.id}`, tipo: 'area', nome: a.nome, profondita: 0, colore: a.colore, posto: null, percorso: a.nome });
    out.push({ chiave: `area:${a.id}`, tipo: 'area', nome: `Direttamente in ${a.nome}`, profondita: 1, colore: null, posto: { areaId: a.id, cartellaId: null, progettoId: null, schedaId: null }, percorso: a.nome });
    const progetti = dati.progetti
      .filter((p) => p.areaId === a.id && (p.stato === 'attivo' || p.id === progettoAttuale))
      .sort((x, y) => Number(x.stato === 'chiuso') - Number(y.stato === 'chiuso') || x.ordine - y.ordine || x.nome.localeCompare(y.nome, 'it'));
    for (const c of cartelleDi(dati.cartelle ?? [], a.id)) {
      out.push({ chiave: `cartella:${c.id}`, tipo: 'cartella', nome: c.nome, profondita: 1, colore: null, posto: { areaId: a.id, cartellaId: c.id, progettoId: null, schedaId: null }, percorso: `${a.nome} › ${c.nome}` });
      for (const p of progetti.filter((x) => cartellaDi(x, l.cartelle)?.id === c.id)) progetto(p, 2);
    }
    for (const p of progetti.filter((x) => cartellaDi(x, l.cartelle) === null)) progetto(p, 1);
  }
  out.push({ chiave: 'testa-senza', tipo: 'nessuno', nome: 'Senza area', profondita: 0, colore: null, posto: null, percorso: '' });
  out.push({ chiave: 'nessuno', tipo: 'nessuno', nome: 'Da nessuna parte', profondita: 1, colore: null, posto: { areaId: null, cartellaId: null, progettoId: null, schedaId: null }, percorso: 'Senza area' });
  return out;
}

// ---------------------------------------------------------------------------------------------
// La finestra «Nuova attività», aperta dal pulsante + in ogni schermata

export interface VistaNuovaAttivita extends Giorni {
  aree: Array<{ id: string; nome: string }>;
  /**
   * Le schede in cui si può aggiungere un'attività (in corso e attive), con la loro Area: `null` se
   * non ce l'hanno, o se la loro Area è archiviata (stanno con quelle senza Area, come nella barra).
   * `progettoId` è il progetto attivo della scheda: il menu Scheda le raggruppa per progetto.
   */
  schede: Array<{ id: string; titolo: string; colore: string; areaId: string | null; progettoId: string | null; inCorso: boolean }>;
  /** I progetti attivi, nell'ordine della loro Area: i gruppi del menu Scheda. */
  progetti: Array<{ id: string; nome: string; areaId: string }>;
  /** I nomi già usati nelle deleghe. */
  persone: Array<{ id: string; nome: string }>;
  /** Il sollecito di una delega fatta oggi. */
  sollecitoPredefinito: Data;
  /** L'albero «Dove» (gerarchia, 1° dicembre 2026). */
  dove: VoceDove[];
}

export function vistaNuovaAttivita(dati: DatiContesto, g: Giornata): VistaNuovaAttivita {
  const aree = areeInOrdine(dati);
  const vive = new Set(aree.map((a) => a.id));
  const ordine = (x: Scheda) => (x.stato === 'in_corso' ? 0 : 1);
  const progetti = progettiInOrdine(dati);
  const attivi = new Set(progetti.map((p) => p.id));
  return {
    ...giorniDeiComandi(g, dati.contesto),
    aree: aree.map((a) => ({ id: a.id, nome: a.nome })),
    schede: dati.schede
      .filter(schedaAttiva)
      .sort((a, b) => ordine(a) - ordine(b) || a.titolo.localeCompare(b.titolo, 'it'))
      .map((x) => {
        const areaId = x.areaId && vive.has(x.areaId) ? x.areaId : null;
        return { id: x.id, titolo: x.titolo, colore: x.colore, areaId, progettoId: areaId && x.progettoId && attivi.has(x.progettoId) ? x.progettoId : null, inCorso: x.stato === 'in_corso' };
      }),
    progetti: progetti.map((p) => ({ id: p.id, nome: p.nome, areaId: p.areaId })),
    persone: [...dati.persone].sort((x, y) => x.nome.localeCompare(y.nome, 'it')).map((p) => ({ id: p.id, nome: p.nome })),
    sollecitoPredefinito: sollecitoPredefinito(g.oggi, dati.contesto, g.imp.giorniSollecito, g.imp.ferie),
    dove: alberoDove(dati),
  };
}

// ---------------------------------------------------------------------------------------------
// Tutte le attività

export const FILTRI_TUTTE = ['mie', 'delegate'] as const;
export type FiltroTutte = (typeof FILTRI_TUTTE)[number];

const TITOLI_GRUPPI: Record<ChiaveGruppo, string> = {
  scadute: 'Scaduti',
  'in-scadenza': 'In scadenza nei prossimi giorni',
  solleciti: 'Solleciti',
  pianificate: 'Pianificati',
  'senza-data': 'Senza data, dal più vecchio',
};

export interface VistaTutte {
  oggi: Data;
  sogliaScadenza: number;
  totale: number;
  schede: number;
  aree: Array<{ id: string; nome: string }>;
  /** I progetti attivi, con la loro Area: il menu «Area o progetto» li mette rientrati sotto l'Area. */
  progetti: Array<{ id: string; nome: string; areaId: string }>;
  gruppi: Array<{ chiave: ChiaveGruppo; titolo: string; attivita: RigaAttivita[] }>;
}

/** Il progetto di un'attività: quello della sua scheda, o il suo se è fuori dalle schede. */
export function progettoDi(a: Pick<Attivita, 'schedaId' | 'progettoId'>, schede: ReadonlyMap<string, Pick<Scheda, 'progettoId'>>): string | null {
  return a.schedaId ? (schede.get(a.schedaId)?.progettoId ?? null) : a.progettoId;
}

export function vistaTutte(
  dati: DatiContesto, g: Giornata, opzioni: { area?: string | null; progetto?: string | null; filtro?: FiltroTutte | null } = {},
): VistaTutte {
  const schede = new Map(dati.schede.map((s) => [s.id, s]));
  let attivita = dati.attivita;
  if (opzioni.area) attivita = attivita.filter((a) => areaDi(a, schede) === opzioni.area);
  if (opzioni.progetto) attivita = attivita.filter((a) => progettoDi(a, schede) === opzioni.progetto);
  if (opzioni.filtro === 'mie') attivita = attivita.filter((a) => a.personaId === null);
  if (opzioni.filtro === 'delegate') attivita = attivita.filter((a) => a.personaId !== null);
  const gruppi = gruppiTutte(dati, g, attivita);
  const visibili = gruppi.flatMap((x) => x.attivita);
  return {
    oggi: g.oggi,
    sogliaScadenza: g.imp.sogliaScadenza,
    totale: visibili.length,
    schede: new Set(visibili.map((a) => a.schedaId).filter(Boolean)).size,
    aree: areeVive(dati),
    progetti: progettiVivi(dati),
    gruppi,
  };
}

/** Le attività nei gruppi di urgenza di Tutte le attività, con titolo e giorni da cui sono aperte. */
function gruppiTutte(dati: DatiContesto, g: Giornata, attivita: readonly Attivita[]): VistaTutte['gruppi'] {
  const riga = arricchisci(dati);
  return gruppiUrgenza(attivita, dati.schede, g.oggi, g.imp.sogliaScadenza).map((x) => ({
    chiave: x.chiave,
    titolo: x.chiave === 'in-scadenza' ? `In scadenza nei prossimi ${g.imp.sogliaScadenza} giorni` : TITOLI_GRUPPI[x.chiave],
    attivita: x.attivita.map((a) => ({ ...riga(a), apertaDaGiorni: apertaDaGiorni(a, g.oggi, g.fuso) })),
  }));
}

// ---------------------------------------------------------------------------------------------
// In attesa

export interface VistaInAttesa {
  oggi: Data;
  raggruppa: RaggruppamentoInAttesa;
  totale: number;
  gruppi: Array<{ chiave: string; titolo: string; attivita: RigaAttivita[] }>;
}

/** Le deleghe aperte del contesto, fuori dalle schede in un giorno o chiuse. */
export function delegheVisibili<T extends Attivita>(attivita: readonly T[], schede: readonly Scheda[]): T[] {
  const perId = new Map(schede.map((s) => [s.id, s]));
  return deleghePerSollecito(attivita).filter((a) => {
    if (!a.schedaId) return true;
    const s = perId.get(a.schedaId);
    return s !== undefined && schedaAttiva(s);
  });
}

export function vistaInAttesa(dati: DatiContesto, g: Giornata, raggruppa: RaggruppamentoInAttesa = 'persona'): VistaInAttesa {
  const riga = arricchisci(dati);
  const deleghe = delegheVisibili(dati.attivita, dati.schede).map(riga);
  const gruppi = new Map<string, { chiave: string; titolo: string; ordine: string; attivita: RigaAttivita[] }>();
  for (const r of deleghe) {
    let chiave: string;
    let titolo: string;
    let ordine: string;
    if (raggruppa === 'persona') {
      chiave = r.personaId ?? '';
      titolo = r.persona?.nome ?? 'Persona sconosciuta';
      ordine = titolo.toLocaleLowerCase('it');
    } else if (raggruppa === 'scheda') {
      chiave = r.scheda?.id ?? 'sciolte';
      titolo = r.scheda?.titolo ?? 'Fuori dalle attività';
      // Quelle senza scheda in fondo.
      ordine = r.scheda ? `0${titolo.toLocaleLowerCase('it')}` : '1';
    } else {
      const passato = r.sollecitoIl !== null && r.sollecitoIl < g.oggi;
      chiave = passato ? 'passato' : (r.sollecitoIl ?? 'senza');
      titolo = passato ? 'Sollecito passato' : r.sollecitoIl === g.oggi ? 'Oggi' : r.sollecitoIl ? dataBreveTesto(r.sollecitoIl) : 'Senza sollecito';
      ordine = passato ? '0' : `1${r.sollecitoIl ?? '9'}`;
    }
    const gruppo = gruppi.get(chiave) ?? { chiave, titolo, ordine, attivita: [] };
    gruppo.attivita.push(r);
    gruppi.set(chiave, gruppo);
  }
  return {
    oggi: g.oggi,
    raggruppa,
    totale: deleghe.length,
    gruppi: [...gruppi.values()]
      .sort((a, b) => a.ordine.localeCompare(b.ordine, 'it'))
      .map(({ chiave, titolo, attivita }) => ({ chiave, titolo, attivita })),
  };
}

// ---------------------------------------------------------------------------------------------
// Barra laterale

export interface SchedaInBarra {
  id: string;
  titolo: string;
  colore: string;
  fatte: number;
  totale: number;
}

export function riepilogoScheda(s: Scheda, attivita: readonly Attivita[]): SchedaInBarra {
  const passi = attivita.filter((a) => a.schedaId === s.id);
  return { id: s.id, titolo: s.titolo, colore: s.colore, ...avanzamento(passi) };
}

/** Una scheda nell'elenco delle Aree della barra laterale. */
export interface SchedaNellaBarra extends SchedaInBarra {
  /** Le schede in corso stanno in cima alla loro Area, in evidenza. */
  inCorso: boolean;
}

/** Un progetto nella barra laterale, con le sue schede. */
export interface ProgettoNellaBarra {
  id: string;
  nome: string;
  schede: SchedaNellaBarra[];
  /** Attività (schede) e task aperti fuori dalle attività del progetto: il numero accanto al nome. */
  conteggio: number;
  /** Parte aperto se ha una scheda in corso. */
  aperto: boolean;
}

/** Una cartella nella barra laterale (gerarchia, 1° dicembre 2026): i suoi progetti. */
export interface CartellaNellaBarra {
  id: string;
  nome: string;
  progetti: ProgettoNellaBarra[];
  /** Parte aperta se un suo progetto parte aperto. */
  aperto: boolean;
}

/**
 * Un'Area nella barra laterale (o «Senza area»): le sue cartelle (con i loro progetti), i progetti
 * fuori dalle cartelle e le schede fuori dai progetti.
 */
export interface GruppoBarra {
  area: { id: string; nome: string; colore: string } | null;
  cartelle: CartellaNellaBarra[];
  /** I progetti fuori dalle cartelle. */
  progetti: ProgettoNellaBarra[];
  /** Le schede fuori dai progetti. */
  schede: SchedaNellaBarra[];
  /**
   * Il numero accanto al nome dell'Area (gerarchia, 1° dicembre 2026): attività (schede in corso e
   * attive) e task aperti fuori dalle attività, anche dentro i progetti.
   */
  totale: number;
  /** Parte aperta se ha una scheda in corso, anche dentro un progetto. */
  aperto: boolean;
}

export interface VistaBarra {
  conteggi: { inbox: number; oggi: number; domani: number; tutte: number; inAttesa: number; unGiorno: number };
  aree: Array<{ id: string; nome: string; ordine: number }>;
  /** Le schede in corso: in cima alla scelta della scheda, per esempio nell'aggiunta rapida. */
  inCorso: SchedaInBarra[];
  /**
   * L'elenco delle Aree della barra laterale, un albero Area › Progetto › schede: tutte le Aree nel
   * loro ordine, anche quelle senza schede. In ogni Area prima i progetti attivi nel loro ordine (anche
   * senza schede), ognuno con le sue schede, poi le schede fuori dai progetti. Le schede in corso
   * stanno in cima, poi le attive. In fondo «Senza area», solo se ha schede. Le schede in un giorno
   * stanno nella vista Un giorno, le chiuse nel gruppo «Chiuse».
   */
  gruppi: GruppoBarra[];
  chiuse: Array<{ id: string; titolo: string; colore: string; chiusaAt: string | null }>;
  /** Le ricorrenti, con la loro regola in parole. */
  ricorrenti: Array<{ id: string; titolo: string; regola: string; prossimaIl: Data }>;
}

/**
 * I progetti attivi della barra, anche quelli dentro le cartelle, con la loro Area e la cartella: i
 * menu Progetto delle finestre (Nuova attività, Aggiungi a un'attività) li scelgono da qui. Nell'ordine
 * della barra: per ogni Area prima i progetti delle cartelle, poi gli altri.
 */
export function progettiDellaBarra(barra: Pick<VistaBarra, 'gruppi'> | null): Array<{ id: string; nome: string; areaId: string; cartella: string | null }> {
  if (!barra) return [];
  return barra.gruppi.flatMap((g) => {
    const area = g.area;
    if (!area) return [];
    return [
      ...g.cartelle.flatMap((c) => c.progetti.map((p) => ({ id: p.id, nome: p.nome, areaId: area.id, cartella: c.nome }))),
      ...g.progetti.map((p) => ({ id: p.id, nome: p.nome, areaId: area.id, cartella: null })),
    ];
  });
}

/**
 * Tutte le schede attive della barra, una volta sola, per Area: quelle fuori dai progetti, poi quelle
 * dei progetti (anche nelle cartelle), con il nome del progetto. Le schede in corso stanno anche in
 * `inCorso`: chi le mostra in cima le toglie da qui.
 */
export function schedeDellaBarra(barra: Pick<VistaBarra, 'gruppi'> | null): Array<{
  area: { id: string; nome: string } | null; schede: Array<SchedaNellaBarra & { progetto: string | null }>;
}> {
  if (!barra) return [];
  return barra.gruppi.map((g) => ({
    area: g.area ? { id: g.area.id, nome: g.area.nome } : null,
    schede: [
      ...g.schede.map((s) => ({ ...s, progetto: null })),
      ...[...g.cartelle.flatMap((c) => c.progetti), ...g.progetti].flatMap((p) => p.schede.map((s) => ({ ...s, progetto: p.nome }))),
    ],
  })).filter((g) => g.schede.length > 0);
}

/** Quante schede ha il contesto, anche nei progetti e chiuse: il colore di una scheda nuova si propone a rotazione da qui. */
export function quanteSchedeDellaBarra(barra: Pick<VistaBarra, 'gruppi' | 'chiuse'> | null): number {
  if (!barra) return 0;
  return schedeDellaBarra(barra).reduce((n, g) => n + g.schede.length, 0) + barra.chiuse.length;
}

/** Le attività in un giorno che contano: sciolte, o in una scheda che lavora. */
export function attivitaInUnGiorno<T extends Attivita>(attivita: readonly T[], schede: readonly Scheda[]): T[] {
  const perId = new Map(schede.map((s) => [s.id, s]));
  return attivita.filter((a) => {
    if (a.stato !== 'un_giorno') return false;
    if (!a.schedaId) return true;
    const s = perId.get(a.schedaId);
    return s !== undefined && schedaAttiva(s);
  });
}

/** Quante cose ci sono da fare oggi in un contesto: il numero accanto a «Oggi» nella barra. */
export function contaOggiDelContesto(dati: Pick<DatiContesto, 'attivita' | 'schede'>, g: Pick<Giornata, 'oggi' | 'fuso'>): number {
  return contaOggi(sezioniOggi(dati.attivita, dati.schede, g.oggi, g.fuso));
}

/**
 * Le cose da fare oggi in ciascun contesto (`GET /viste/contesti`). L'interruttore Lavoro/Personale
 * mette il numero dell'altro contesto sul suo pulsante, come i numeretti delle app sull'iPhone.
 */
export interface ContiContesti {
  oggi: Record<Contesto, number>;
}

function gruppoSenzaArea(schede: SchedaNellaBarra[], task: number): GruppoBarra {
  return { area: null, cartelle: [], progetti: [], schede, totale: schede.length + task, aperto: apertoDiPartenza(schede) };
}

/** Quanti task aperti fuori dalle attività in un posto: il numero della barra conta anche loro. */
type ContaTask = (posto: { areaId: string } | { progettoId: string }) => number;

/**
 * L'albero della barra laterale: per ogni Area le cartelle con i loro progetti attivi, i progetti attivi
 * fuori dalle cartelle (ognuno con le sue schede) e le schede fuori dai progetti. Una scheda di un
 * progetto chiuso sta con quelle fuori dai progetti, così non sparisce. `schede` sono le schede che
 * lavorano, già nell'ordine voluto (in corso, poi attive).
 */
export function gruppiBarra<S extends Pick<Scheda, 'areaId' | 'progettoId'>>(
  aree: readonly Pick<Area, 'id' | 'nome' | 'colore'>[], progetti: readonly Progetto[], schede: readonly S[], voce: (s: S) => SchedaNellaBarra,
  cartelle: readonly Cartella[] = [], contaTask: ContaTask = () => 0,
): GruppoBarra[] {
  const attivi = new Map(progetti.filter((p) => p.stato === 'attivo').map((p) => [p.id, p]));
  const perId = new Map(cartelle.map((c) => [c.id, c]));
  return aree.map((a) => {
    const dellArea = schede.filter((s) => s.areaId === a.id);
    const progettoInBarra = (p: Progetto): ProgettoNellaBarra => {
      const sue = dellArea.filter((s) => progettoAttivoDi(s, attivi) === p.id).map(voce);
      return { id: p.id, nome: p.nome, schede: sue, conteggio: sue.length + contaTask({ progettoId: p.id }), aperto: apertoDiPartenza(sue) };
    };
    const progettiArea = progettiAttiviDi(progetti, a.id);
    const nelleCartelle = cartelleDi(cartelle, a.id).map((c): CartellaNellaBarra => {
      const suoi = progettiArea.filter((p) => cartellaDi(p, perId)?.id === c.id).map(progettoInBarra);
      return { id: c.id, nome: c.nome, progetti: suoi, aperto: suoi.some((p) => p.aperto) };
    });
    const fuoriCartelle = progettiArea.filter((p) => cartellaDi(p, perId) === null).map(progettoInBarra);
    const fuori = dellArea.filter((s) => progettoAttivoDi(s, attivi) === null).map(voce);
    const tuttiProgetti = [...nelleCartelle.flatMap((c) => c.progetti), ...fuoriCartelle];
    return {
      area: { id: a.id, nome: a.nome, colore: a.colore },
      cartelle: nelleCartelle,
      progetti: fuoriCartelle,
      schede: fuori,
      totale: dellArea.length + contaTask({ areaId: a.id }),
      aperto: apertoDiPartenza([...fuori, ...tuttiProgetti.flatMap((p) => p.schede)]),
    };
  });
}

export function vistaBarra(dati: DatiContesto, g: Giornata): VistaBarra {
  const s = sezioniOggi(dati.attivita, dati.schede, g.oggi, g.fuso);
  const aree = areeInOrdine(dati);
  const inCorso = schedeInCorso(dati.schede);
  // In ogni Area prima le schede in corso, poi le attive.
  const lavorano = [...inCorso, ...dati.schede.filter((x) => x.stato === 'attiva')];
  const riepilogo = (x: Scheda): SchedaInBarra => riepilogoScheda(x, dati.attivita);
  const voce = (x: Scheda): SchedaNellaBarra => ({ ...riepilogo(x), inCorso: x.stato === 'in_corso' });
  // Le schede di un'Area archiviata finiscono con quelle senza Area: non devono sparire.
  const senzaArea = lavorano.filter((x) => !x.areaId || !aree.some((a) => a.id === x.areaId));
  // I task aperti fuori dalle attività: contano nel numero dell'Area e del progetto in cui stanno.
  const sciolti = dati.attivita.filter((a) => a.stato === 'aperta' && !a.schedaId);
  const contaTask: ContaTask = (posto) => ('progettoId' in posto
    ? sciolti.filter((a) => a.progettoId === posto.progettoId).length
    : sciolti.filter((a) => a.areaId === posto.areaId).length);
  const gruppi = gruppiBarra(aree, dati.progetti, lavorano, voce, dati.cartelle ?? [], contaTask);
  const scioltiSenzaArea = sciolti.filter((a) => !a.areaId || !aree.some((x) => x.id === a.areaId)).length;
  return {
    conteggi: {
      inbox: vociDaSmistare(dati.voci).length,
      oggi: contaOggi(s),
      domani: contaDomani(vistaDomani(dati, g)),
      tutte: attivitaVisibili(dati.attivita, dati.schede).length,
      inAttesa: delegheVisibili(dati.attivita, dati.schede).length,
      unGiorno: dati.schede.filter((x) => x.stato === 'un_giorno').length + attivitaInUnGiorno(dati.attivita, dati.schede).length,
    },
    aree: aree.map((a) => ({ id: a.id, nome: a.nome, ordine: a.ordine })),
    inCorso: inCorso.map(riepilogo),
    gruppi: [
      ...gruppi,
      ...(senzaArea.length ? [gruppoSenzaArea(senzaArea.map(voce), scioltiSenzaArea)] : []),
    ],
    chiuse: dati.schede
      .filter((x) => x.stato === 'chiusa')
      .sort((a, b) => (b.chiusaAt ?? '').localeCompare(a.chiusaAt ?? ''))
      .map((x) => ({ id: x.id, titolo: x.titolo, colore: x.colore, chiusaAt: x.chiusaAt })),
    ricorrenti: dati.ricorrenze
      .filter((r) => r.attiva)
      .sort((a, b) => a.titolo.localeCompare(b.titolo, 'it'))
      .map((r) => ({ id: r.id, titolo: r.titolo, regola: testoRegola(r), prossimaIl: r.prossimaIl })),
  };
}

// ---------------------------------------------------------------------------------------------
// Aree: ogni Area con i suoi progetti e le sue schede

export interface SchedaInArea extends SchedaInBarra {
  stato: StatoScheda;
  modalita: ModalitaScheda;
  scadenza: Data | null;
  /** Il titolo della prossima azione: la prima attività aperta nell'ordine dei passi. */
  prossima: string | null;
}

/** Un progetto nella vista Aree: nome e quante schede aperte ha. */
export interface ProgettoInAree {
  id: string;
  nome: string;
  /** Schede non chiuse (in corso, attive, in un giorno). */
  schedeAperte: number;
}

export interface VistaAree {
  oggi: Data;
  /** I giorni entro cui una scadenza è vicina (badge ambra). */
  sogliaScadenza: number;
  /**
   * Tutte le Aree del contesto nel loro ordine, anche quelle senza schede. In ogni Area prima i
   * progetti attivi, poi le schede fuori dai progetti. In fondo «Senza area» (`area: null`), solo se
   * ha schede. Le schede chiuse restano fuori: stanno nel gruppo «Chiuse».
   */
  gruppi: Array<{ area: { id: string; nome: string } | null; progetti: ProgettoInAree[]; schede: SchedaInArea[] }>;
}

/** In un'Area prima le schede in corso, poi le attive, poi quelle in un giorno. */
const ORDINE_STATO: Record<StatoScheda, number> = { in_corso: 0, attiva: 1, un_giorno: 2, chiusa: 3 };

/** Le schede non chiuse: prima quelle in corso, poi le attive, poi quelle in un giorno. */
function schedeVive(dati: DatiContesto): Scheda[] {
  return dati.schede
    .filter((s) => s.stato !== 'chiusa')
    .sort((a, b) => ORDINE_STATO[a.stato] - ORDINE_STATO[b.stato] || a.titolo.localeCompare(b.titolo, 'it'));
}

function rigaInArea(dati: DatiContesto): (s: Scheda) => SchedaInArea {
  return (s) => ({
    ...riepilogoScheda(s, dati.attivita),
    stato: s.stato,
    modalita: s.modalita,
    scadenza: s.scadenza,
    prossima: prossimaAzione(dati.attivita.filter((a) => a.schedaId === s.id))?.titolo ?? null,
  });
}

/** I progetti attivi del contesto, per id. */
function progettiAttivi(dati: Pick<DatiContesto, 'progetti'>): Map<string, Progetto> {
  return new Map(dati.progetti.filter((p) => p.stato === 'attivo').map((p) => [p.id, p]));
}

/** Le schede chiuse, le più recenti in cima. */
function chiuseInOrdine(schede: readonly Scheda[]): Array<{ id: string; titolo: string; colore: string; chiusaAt: string | null }> {
  return schede
    .filter((s) => s.stato === 'chiusa')
    .sort((a, b) => (b.chiusaAt ?? '').localeCompare(a.chiusaAt ?? ''))
    .map((s) => ({ id: s.id, titolo: s.titolo, colore: s.colore, chiusaAt: s.chiusaAt }));
}

export function vistaAree(dati: DatiContesto, g: Giornata): VistaAree {
  const aree = areeInOrdine(dati);
  const vive = schedeVive(dati);
  const riga = rigaInArea(dati);
  const attivi = progettiAttivi(dati);
  // Le schede di un'Area archiviata finiscono con quelle senza Area, come nella barra laterale.
  const senzaArea = vive.filter((s) => !s.areaId || !aree.some((a) => a.id === s.areaId));
  return {
    oggi: g.oggi,
    sogliaScadenza: g.imp.sogliaScadenza,
    gruppi: [
      ...aree.map((a) => ({
        area: { id: a.id, nome: a.nome },
        progetti: progettiAttiviDi(dati.progetti, a.id).map((p) => ({ id: p.id, nome: p.nome, schedeAperte: vive.filter((s) => s.progettoId === p.id).length })),
        schede: vive.filter((s) => s.areaId === a.id && progettoAttivoDi(s, attivi) === null).map(riga),
      })),
      ...(senzaArea.length ? [{ area: null, progetti: [], schede: senzaArea.map(riga) }] : []),
    ],
  };
}

// ---------------------------------------------------------------------------------------------
// Area: la pagina di un'Area, che si apre dal suo nome nella barra laterale e nella vista Aree

/** Un progetto nella pagina della sua Area: un riquadro con le schede in corso e la prossima azione. */
export interface ProgettoInArea {
  id: string;
  nome: string;
  /** Schede in corso. */
  inCorso: number;
  /** Schede non chiuse. */
  aperte: number;
  /**
   * La prossima azione della prima scheda in corso, con la sua scheda; senza schede in corso, il primo
   * task aperto del progetto fuori dalle schede (`scheda: null`).
   */
  prossima: { titolo: string; scheda: { id: string; titolo: string; colore: string } | null } | null;
  /** La scadenza del progetto (gerarchia, 1° dicembre 2026). */
  scadenza: Data | null;
  /** Task aperti del progetto fuori dalle schede. */
  task: number;
  /** Riunioni del progetto. */
  riunioni: number;
  /** Tutti i task del progetto, dentro e fuori dalle schede: fatti e in tutto. La barra del riquadro. */
  avanzamento: { fatte: number; totale: number };
}

/** Le ultime riunioni di un posto (Area, progetto, scheda) e quante sono in tutto. */
export interface RiunioniRecenti {
  riunioni: RigaRiunione[];
  totale: number;
}

export interface VistaArea {
  oggi: Data;
  sogliaScadenza: number;
  area: { id: string; nome: string; contesto: Contesto; colore: string };
  /**
   * Le cartelle dell'Area, nel loro ordine, con i loro progetti attivi (gerarchia, 1° dicembre 2026) e
   * quante riunioni sono legate alla sola cartella: «Elimina…» dice che restano nell'Area.
   */
  cartelle: Array<{ id: string; nome: string; progetti: ProgettoInArea[]; riunioni: number }>;
  /** I progetti attivi dell'Area fuori dalle cartelle, nel loro ordine. */
  progetti: ProgettoInArea[];
  /** Le schede dell'Area fuori dai progetti: prima quelle in corso, poi le attive, poi quelle in un giorno. */
  schede: SchedaInArea[];
  /** Le attività aperte dell'Area fuori dalle schede e dai progetti, nei gruppi di Tutte le attività. */
  sciolte: VistaTutte['gruppi'];
  /** Le ultime cinque riunioni dell'Area, delle sue cartelle, dei suoi progetti e delle sue schede. */
  riunioni: RiunioniRecenti;
  /** Le schede chiuse dell'Area fuori dai progetti, le più recenti in cima. */
  chiuse: Array<{ id: string; titolo: string; colore: string; chiusaAt: string | null }>;
  /** I progetti chiusi dell'Area, i più recenti in cima: si riaprono da qui. */
  progettiChiusi: Array<{ id: string; nome: string; chiusoAt: string | null }>;
  /** Le altre Aree del contesto con le loro cartelle: la finestra «Trasforma in progetto di…». */
  altreAree: Array<{ id: string; nome: string; cartelle: Array<{ id: string; nome: string }> }>;
}

/** Il riquadro di un progetto nella pagina della sua Area. */
function progettoInArea(dati: DatiContesto, p: Progetto): ProgettoInArea {
  const sue = schedeVive(dati).filter((s) => s.progettoId === p.id);
  const primaInCorso = sue.find((s) => s.stato === 'in_corso');
  const prossima = primaInCorso ? prossimaAzione(dati.attivita.filter((a) => a.schedaId === primaInCorso.id)) : null;
  const fuori = dati.attivita.filter((a) => !a.schedaId && a.progettoId === p.id);
  const fuoriAperti = fuori.filter((a) => a.stato === 'aperta').sort((a, b) => a.creataAt.localeCompare(b.creataAt));
  const sueId = new Set(sue.map((x) => x.id));
  const tutti = [...dati.attivita.filter((a) => a.schedaId && sueId.has(a.schedaId)), ...fuori].filter((a) => a.stato !== 'scartata');
  return {
    id: p.id,
    nome: p.nome,
    inCorso: sue.filter((s) => s.stato === 'in_corso').length,
    aperte: sue.length,
    prossima: primaInCorso && prossima
      ? { titolo: prossima.titolo, scheda: { id: primaInCorso.id, titolo: primaInCorso.titolo, colore: primaInCorso.colore } }
      : fuoriAperti[0] ? { titolo: fuoriAperti[0].titolo, scheda: null } : null,
    scadenza: p.scadenza ?? null,
    task: fuoriAperti.length,
    riunioni: dati.riunioni.filter((r) => r.progettoId === p.id).length,
    avanzamento: { fatte: tutti.filter((a) => a.stato === 'fatta').length, totale: tutti.length },
  };
}

/** La pagina di un'Area. Un'Area che non c'è, o archiviata, non ha pagina: `null`. */
export function vistaArea(dati: DatiContesto, g: Giornata, areaId: string): VistaArea | null {
  const area = areeInOrdine(dati).find((a) => a.id === areaId);
  if (!area) return null;
  const attivi = progettiAttivi(dati);
  // Le attività fuori dalle schede stanno nella pagina del loro progetto, se è attivo.
  const sciolte = dati.attivita.filter((a) => !a.schedaId && a.areaId === area.id && !(a.progettoId && attivi.has(a.progettoId)));
  const cartelle = new Map((dati.cartelle ?? []).map((c) => [c.id, c]));
  const progetti = progettiAttiviDi(dati.progetti, area.id);
  return {
    oggi: g.oggi,
    sogliaScadenza: g.imp.sogliaScadenza,
    area: { id: area.id, nome: area.nome, contesto: area.contesto, colore: area.colore },
    cartelle: cartelleDi(dati.cartelle ?? [], area.id).map((c) => ({
      id: c.id, nome: c.nome, progetti: progetti.filter((p) => cartellaDi(p, cartelle)?.id === c.id).map((p) => progettoInArea(dati, p)),
      riunioni: dati.riunioni.filter((r) => !r.progettoId && cartellaDi(r, cartelle)?.id === c.id).length,
    })),
    progetti: progetti.filter((p) => cartellaDi(p, cartelle) === null).map((p) => progettoInArea(dati, p)),
    schede: schedeVive(dati).filter((s) => s.areaId === area.id && progettoAttivoDi(s, attivi) === null).map(rigaInArea(dati)),
    sciolte: gruppiTutte(dati, g, sciolte).filter((x) => x.attivita.length > 0),
    riunioni: ultimeRiunioni(dati, { area: area.id }),
    // Le chiuse di un progetto stanno nella pagina del progetto.
    chiuse: chiuseInOrdine(dati.schede.filter((s) => s.areaId === area.id && !(s.progettoId && dati.progetti.some((p) => p.id === s.progettoId)))),
    progettiChiusi: dati.progetti
      .filter((p) => p.areaId === area.id && p.stato === 'chiuso')
      .sort((a, b) => (b.chiusoAt ?? '').localeCompare(a.chiusoAt ?? '') || a.nome.localeCompare(b.nome, 'it'))
      .map((p) => ({ id: p.id, nome: p.nome, chiusoAt: p.chiusoAt })),
    altreAree: areeInOrdine(dati).filter((a) => a.id !== area.id)
      .map((a) => ({ id: a.id, nome: a.nome, cartelle: cartelleDi(dati.cartelle ?? [], a.id).map((c) => ({ id: c.id, nome: c.nome })) })),
  };
}

// ---------------------------------------------------------------------------------------------
// Progetto: la pagina di un progetto (/progetti/:id)

export interface VistaProgetto {
  oggi: Data;
  sogliaScadenza: number;
  progetto: {
    id: string; nome: string; contesto: Contesto; stato: Progetto['stato']; chiusoAt: string | null;
    area: { id: string; nome: string };
    /** La cartella in cui sta, se c'è (gerarchia, 1° dicembre 2026). */
    cartella: { id: string; nome: string } | null;
    scadenza: Data | null;
    /** Istante ISO: «Aperto il 3 novembre 2026». */
    creatoAt: string | null;
  };
  /** Il percorso sopra il titolo: Area e cartella. */
  percorso: PezzoPercorso[];
  /** Le cartelle di tutte le Aree del contesto: il campo Cartella di «Modifica…» segue l'Area scelta. */
  cartelle: Array<{ id: string; nome: string; areaId: string }>;
  /** Le Aree del contesto: il campo Area di «Modifica…», che sposta il progetto con tutto il contenuto. */
  aree: Array<{ id: string; nome: string }>;
  /** Quante attività (schede non chiuse), task aperti fuori dalle schede e riunioni ha. */
  conteggi: { attivita: number; task: number; riunioni: number };
  /** Le schede del progetto: prima quelle in corso, poi le attive, poi quelle in un giorno. */
  schede: SchedaInArea[];
  /** Le attività aperte del progetto fuori dalle schede, nei gruppi di Tutte le attività. */
  sciolte: VistaTutte['gruppi'];
  /** Le ricorrenti attive del progetto, con la regola in parole. */
  ricorrenti: Array<{ id: string; titolo: string; regola: string; prossimaIl: Data }>;
  /** Le ultime cinque riunioni del progetto e delle sue schede. */
  riunioni: RiunioniRecenti;
  /** Le schede chiuse del progetto, le più recenti in cima. */
  chiuse: Array<{ id: string; titolo: string; colore: string; chiusaAt: string | null }>;
  /** Quello che è ancora aperto: con qualcosa dentro il progetto non si chiude. */
  aperto: ContenutoAperto;
}

/** La pagina di un progetto, attivo o chiuso. Un progetto che non c'è, o di un'Area archiviata: `null`. */
export function vistaProgetto(dati: DatiContesto, g: Giornata, progettoId: string): VistaProgetto | null {
  const p = dati.progetti.find((x) => x.id === progettoId);
  const area = p ? areeInOrdine(dati).find((a) => a.id === p.areaId) : undefined;
  if (!p || !area) return null;
  const sciolte = dati.attivita.filter((a) => !a.schedaId && a.progettoId === p.id);
  const l = luoghi(dati);
  const cartella = cartellaDi(p, l.cartelle);
  const schede = schedeVive(dati).filter((s) => s.progettoId === p.id);
  return {
    oggi: g.oggi,
    sogliaScadenza: g.imp.sogliaScadenza,
    progetto: {
      id: p.id, nome: p.nome, contesto: p.contesto, stato: p.stato, chiusoAt: p.chiusoAt, area: { id: area.id, nome: area.nome },
      cartella: cartella ? { id: cartella.id, nome: cartella.nome } : null, scadenza: p.scadenza ?? null, creatoAt: p.creatoAt ?? null,
    },
    percorso: percorsoProgetto(p, l),
    cartelle: areeInOrdine(dati).flatMap((a) => cartelleDi(dati.cartelle ?? [], a.id).map((c) => ({ id: c.id, nome: c.nome, areaId: a.id }))),
    aree: areeVive(dati),
    conteggi: {
      attivita: schede.length,
      task: sciolte.filter((a) => a.stato === 'aperta').length,
      riunioni: dati.riunioni.filter((r) => r.progettoId === p.id).length,
    },
    schede: schede.map(rigaInArea(dati)),
    sciolte: gruppiTutte(dati, g, sciolte).filter((x) => x.attivita.length > 0),
    ricorrenti: dati.ricorrenze
      .filter((r) => r.attiva && r.progettoId === p.id)
      .sort((a, b) => a.prossimaIl.localeCompare(b.prossimaIl) || a.titolo.localeCompare(b.titolo, 'it'))
      .map((r) => ({ id: r.id, titolo: r.titolo, regola: testoRegola(r), prossimaIl: r.prossimaIl })),
    riunioni: ultimeRiunioni(dati, { progetto: p.id }),
    chiuse: chiuseInOrdine(dati.schede.filter((s) => s.progettoId === p.id)),
    aperto: contenutoAperto(p.id, dati.schede, dati.attivita, dati.ricorrenze),
  };
}

// ---------------------------------------------------------------------------------------------
// Cartella: la pagina di una cartella (/cartelle/:id), dal 1° dicembre 2026
// (docs/modifica-riunioni-cartella.md)

export interface VistaCartella {
  oggi: Data;
  sogliaScadenza: number;
  cartella: {
    id: string; nome: string; contesto: Contesto;
    area: { id: string; nome: string; colore: string };
  };
  /** Il percorso sopra il titolo: l'Area. */
  percorso: PezzoPercorso[];
  /**
   * Quanti progetti attivi ha, quante riunioni (le sue e quelle dei suoi progetti) e quante sono
   * legate alla sola cartella (`legate`): «Elimina…» dice che restano nell'Area.
   */
  conteggi: { progetti: number; riunioni: number; legate: number };
  /** I progetti attivi della cartella, nel loro ordine, come i riquadri della pagina dell'Area. */
  progetti: ProgettoInArea[];
  /** I progetti chiusi della cartella, i più recenti in cima: si riaprono da qui. */
  progettiChiusi: Array<{ id: string; nome: string; chiusoAt: string | null }>;
  /** Le ultime cinque riunioni della cartella e dei suoi progetti, dalla più recente. */
  riunioni: RiunioniRecenti;
  /** Le cartelle dell'Area: il campo Cartella di «+ Nuovo progetto». */
  cartelle: Array<{ id: string; nome: string }>;
}

/** La pagina di una cartella. Una cartella che non c'è, o di un'Area archiviata: `null`. */
export function vistaCartella(dati: DatiContesto, g: Giornata, cartellaId: string): VistaCartella | null {
  const c = (dati.cartelle ?? []).find((x) => x.id === cartellaId);
  const area = c ? areeInOrdine(dati).find((a) => a.id === c.areaId) : undefined;
  if (!c || !area) return null;
  const l = luoghi(dati);
  const sua = (p: Progetto) => cartellaDi(p, l.cartelle)?.id === c.id;
  const progetti = progettiAttiviDi(dati.progetti, area.id).filter(sua);
  const riunioni = ultimeRiunioni(dati, { cartella: c.id });
  return {
    oggi: g.oggi,
    sogliaScadenza: g.imp.sogliaScadenza,
    cartella: { id: c.id, nome: c.nome, contesto: c.contesto, area: { id: area.id, nome: area.nome, colore: area.colore } },
    percorso: percorsoCartella(c, l),
    conteggi: {
      progetti: progetti.length, riunioni: riunioni.totale,
      legate: dati.riunioni.filter((r) => !r.progettoId && cartellaDi(r, l.cartelle)?.id === c.id).length,
    },
    progetti: progetti.map((p) => progettoInArea(dati, p)),
    progettiChiusi: dati.progetti
      .filter((p) => p.areaId === area.id && p.stato === 'chiuso' && sua(p))
      .sort((a, b) => (b.chiusoAt ?? '').localeCompare(a.chiusoAt ?? '') || a.nome.localeCompare(b.nome, 'it'))
      .map((p) => ({ id: p.id, nome: p.nome, chiusoAt: p.chiusoAt })),
    riunioni,
    cartelle: cartelleDi(dati.cartelle ?? [], area.id).map((x) => ({ id: x.id, nome: x.nome })),
  };
}

// ---------------------------------------------------------------------------------------------
// In corso: la striscia e la schermata In corso dell'iPhone

export interface VistaInCorso {
  oggi: Data;
  /** Più di 6 schede in corso: l'avviso discreto. */
  avviso: boolean;
  schede: CardInCorso[];
}

export function vistaInCorso(dati: DatiContesto, g: Giornata): VistaInCorso {
  const l = luoghi(dati);
  const schede = schedeInCorso(dati.schede).map((s) => ({ ...cardInCorso(s, dati.attivita, g.oggi, g.imp.sogliaFerma, g.imp.ferie, g.fuso), percorso: percorsoAttivita(s, l) }));
  return { oggi: g.oggi, avviso: schede.length > AVVISO_IN_CORSO, schede };
}

// ---------------------------------------------------------------------------------------------
// Un giorno e Revisione settimanale

export interface SchedaInUnGiorno {
  id: string;
  titolo: string;
  colore: string;
  area: { id: string; nome: string } | null;
  riguardaIl: Data | null;
  aperte: number;
}

export interface VistaUnGiorno {
  oggi: Data;
  schede: SchedaInUnGiorno[];
  attivita: RigaAttivita[];
}

export function vistaUnGiorno(dati: DatiContesto, g: Giornata): VistaUnGiorno {
  const riga = arricchisci(dati);
  const aree = new Map(dati.aree.map((a) => [a.id, a]));
  const perRiguardo = <T extends { riguardaIl: Data | null; titolo: string }>(a: T, b: T) =>
    (a.riguardaIl ?? '9999').localeCompare(b.riguardaIl ?? '9999') || a.titolo.localeCompare(b.titolo, 'it');
  return {
    oggi: g.oggi,
    schede: dati.schede
      .filter((s) => s.stato === 'un_giorno')
      .map((s) => {
        const area = s.areaId ? aree.get(s.areaId) : undefined;
        return {
          id: s.id, titolo: s.titolo, colore: s.colore, riguardaIl: s.riguardaIl,
          area: area ? { id: area.id, nome: area.nome } : null,
          aperte: dati.attivita.filter((a) => a.schedaId === s.id && a.stato === 'aperta').length,
        };
      })
      .sort(perRiguardo),
    attivita: attivitaInUnGiorno(dati.attivita, dati.schede).map(riga).sort(perRiguardo),
  };
}

export interface VistaRevisione extends Giorni {
  sogliaRinvii: number;
  /** Le schede in corso ferme. */
  ferme: CardInCorso[];
  /** Le deleghe senza risposta oltre il sollecito. */
  deleghe: RigaAttivita[];
  /** Le attività rinviate 5 volte o più: per ognuna una decisione. */
  rinviate: RigaAttivita[];
  unGiorno: VistaUnGiorno;
}

export function vistaRevisione(dati: DatiContesto, g: Giornata): VistaRevisione {
  const riga = arricchisci(dati);
  const ferme = schedeInCorso(dati.schede)
    .filter((s) => schedaFerma(s, g.oggi, g.imp.sogliaFerma, g.imp.ferie, g.fuso) !== null)
    .map((s) => cardInCorso(s, dati.attivita, g.oggi, g.imp.sogliaFerma, g.imp.ferie, g.fuso));
  const deleghe = delegheVisibili(dati.attivita, dati.schede)
    .filter((a) => a.rispostaArrivataAt === null && a.sollecitoIl !== null && a.sollecitoIl < g.oggi)
    .map(riga);
  const rinviate = attivitaVisibili(dati.attivita, dati.schede)
    .filter((a) => a.personaId === null && a.rinvii >= g.imp.sogliaRevisioneRinvii)
    .sort((a, b) => b.rinvii - a.rinvii || a.creataAt.localeCompare(b.creataAt))
    .map(riga);
  return { ...giorniDeiComandi(g, dati.contesto), sogliaRinvii: g.imp.sogliaRevisioneRinvii, ferme, deleghe, rinviate, unGiorno: vistaUnGiorno(dati, g) };
}

// ---------------------------------------------------------------------------------------------
// Scheda e dettaglio di un'attività

export interface VistaScheda extends Giorni {
  scheda: Scheda;
  area: { id: string; nome: string } | null;
  /** Il progetto della scheda: la riga sopra il titolo diventa «Alfa › Progetto Gaia · in corso». */
  progetto: { id: string; nome: string } | null;
  /** Il percorso sopra il titolo: Area, cartella, progetto (gerarchia, 1° dicembre 2026). */
  percorso: PezzoPercorso[];
  attivita: RigaAttivita[];
  avanzamento: { fatte: number; totale: number };
  prossimaAzioneId: string | null;
  puoChiudere: boolean;
  aree: Array<{ id: string; nome: string }>;
  /** I progetti attivi con la loro Area: il campo Progetto di «Modifica…». */
  progetti: Array<{ id: string; nome: string; areaId: string }>;
  /** Le cartelle delle Aree: il campo Cartella di «Trasforma in progetto…» (gerarchia, 1° dicembre 2026). */
  cartelle: Array<{ id: string; nome: string; areaId: string }>;
}

/** La vista di una scheda. `passi` sono tutte le sue attività, anche le fatte di tanto tempo fa. */
export function vistaScheda(dati: DatiContesto, g: Giornata, scheda: Scheda, passi: readonly Attivita[]): VistaScheda {
  const area = scheda.areaId ? dati.aree.find((a) => a.id === scheda.areaId) ?? null : null;
  const progetto = scheda.progettoId ? dati.progetti.find((p) => p.id === scheda.progettoId) ?? null : null;
  const riga = arricchisci(dati);
  return {
    scheda,
    area: area ? { id: area.id, nome: area.nome } : null,
    progetto: progetto ? { id: progetto.id, nome: progetto.nome } : null,
    percorso: percorsoAttivita(scheda, luoghi(dati)),
    attivita: passi.map(riga),
    avanzamento: avanzamento(passi),
    prossimaAzioneId: prossimaAzione(passi)?.id ?? null,
    puoChiudere: puoChiudere(passi),
    ...giorniDeiComandi(g, scheda.contesto),
    aree: areeVive(dati),
    progetti: progettiVivi(dati),
    cartelle: areeInOrdine(dati).flatMap((a) => cartelleDi(dati.cartelle ?? [], a.id).map((c) => ({ id: c.id, nome: c.nome, areaId: a.id }))),
  };
}

/** La mail da cui è nata un'attività, o con cui è partita la delega. */
export interface CollegamentoPosta {
  fonte: FontePosta;
  threadId: string | null;
  /** Il percorso del file della mail (Outlook) o il link di Gmail. */
  riferimento: string | null;
}

export interface DettaglioAttivita extends Giorni {
  attivita: RigaAttivita;
  collegamento: CollegamentoPosta | null;
  /** La mail da cui è nata, se è nata da una mail: il dettaglio la mostra nel riquadro «Dalla mail». */
  mail: MailDiOrigine | null;
  /** La riunione da cui è nata: il riquadro «Dalla riunione» prende il posto di «Da Claude». */
  riunione: { id: string; titolo: string; data: Data } | null;
  schede: Array<{ id: string; titolo: string; colore: string; areaId: string | null }>;
  aree: Array<{ id: string; nome: string }>;
  /** I progetti attivi con la loro Area: il campo Progetto di un'attività fuori dalle schede. */
  progetti: Array<{ id: string; nome: string; areaId: string }>;
  /** Le scelte di Prima di tutto di oggi, in ordine: il dettaglio offre «Metti in» o «Togli da». */
  primaDiTutto: string[];
  /** Il sollecito che la finestra della delega propone, se la si delega oggi. */
  sollecitoPredefinito: Data;
  /** I nomi già usati, per completare la persona della delega. */
  persone: Array<{ id: string; nome: string }>;
  /** Vero se l'attività può diventare una scheda («Trasforma in scheda…»). */
  trasformabile: boolean;
  /** L'albero «Dove», per «Sposta…» (gerarchia, 1° dicembre 2026). */
  dove: VoceDove[];
}

export function dettaglioAttivita(
  dati: DatiContesto, g: Giornata, a: Attivita, collegamento: CollegamentoPosta | null = null, mail: MailDiOrigine | null = null,
): DettaglioAttivita {
  const riunione = a.riunioneId ? dati.riunioni.find((r) => r.id === a.riunioneId) : undefined;
  return {
    collegamento,
    mail,
    riunione: riunione ? { id: riunione.id, titolo: riunione.titolo, data: riunione.data } : null,
    attivita: arricchisci(dati)(a),
    ...giorniDeiComandi(g, a.contesto),
    schede: dati.schede.filter(schedaAttiva).map((s) => ({ id: s.id, titolo: s.titolo, colore: s.colore, areaId: s.areaId })),
    aree: areeVive(dati),
    progetti: progettiVivi(dati),
    primaDiTutto: dati.attivita
      .filter((x) => x.stato === 'aperta' && x.primaDiTutto !== null && x.primaDiTuttoIl === g.oggi)
      .sort((x, y) => (x.primaDiTutto ?? 0) - (y.primaDiTutto ?? 0))
      .map((x) => x.id),
    sollecitoPredefinito: sollecitoPredefinito(g.oggi, a.contesto, g.imp.giorniSollecito, g.imp.ferie),
    persone: [...dati.persone].sort((x, y) => x.nome.localeCompare(y.nome, 'it')).map((p) => ({ id: p.id, nome: p.nome })),
    trasformabile: motivoNonTrasformabile(a) === null,
    dove: alberoDove(dati),
  };
}

// ---------------------------------------------------------------------------------------------
// Inbox

export interface RigaVoce extends VoceInbox {
  proposta: {
    scheda: { id: string; titolo: string; colore: string } | null;
    area: { id: string; nome: string } | null;
    /** Il percorso del posto proposto, fino all'attività proposta compresa (gerarchia, 1° dicembre 2026). */
    percorso: PezzoPercorso[];
  };
}

/** La testata di un gruppo di Inbox: la riunione da cui vengono le sue voci. */
export interface RiunioneDelGruppo {
  id: string;
  titolo: string;
  data: Data;
  area: { id: string; nome: string } | null;
  progetto: { id: string; nome: string } | null;
  /** Area, cartella e progetto della riunione. */
  percorso: PezzoPercorso[];
}

export interface VistaInbox {
  oggi: Data;
  domani: Data;
  /** Le Aree del contesto, per l'attività sciolta di «Altra scheda…». */
  aree: Array<{ id: string; nome: string }>;
  totale: number;
  /** L'ultimo giro della posta della fonte del contesto (istante ISO), se c'è stato. */
  ultimoGiro: string | null;
  fonte: FontePosta;
  voci: RigaVoce[];
  /**
   * Le voci come le mostra l'Inbox: quelle della stessa riunione insieme, sotto la riunione, nella
   * posizione della loro voce più vecchia. Le altre una per gruppo, con `riunione: null`.
   */
  gruppi: Array<{ riunione: RiunioneDelGruppo | null; voci: RigaVoce[] }>;
}

/**
 * Una voce di Inbox con la scheda e l'Area proposte, come la mostrano l'Inbox e le cose da fare
 * della riunione. Una scheda proposta che non è più attiva non si propone.
 */
function rigaVoce(dati: DatiContesto): (v: VoceInbox) => RigaVoce {
  const schede = new Map(dati.schede.filter(schedaAttiva).map((s) => [s.id, s]));
  const aree = new Map(dati.aree.map((a) => [a.id, a]));
  const l = luoghi(dati);
  return (v) => {
    const s = v.propostaSchedaId ? schede.get(v.propostaSchedaId) : undefined;
    const ar = v.propostaAreaId ? aree.get(v.propostaAreaId) : undefined;
    return {
      ...v,
      proposta: {
        scheda: s ? { id: s.id, titolo: s.titolo, colore: s.colore } : null,
        area: ar ? { id: ar.id, nome: ar.nome } : null,
        percorso: s
          ? [...percorsoAttivita(s, l), { livello: 'attivita', id: s.id, nome: s.titolo, colore: s.colore }]
          : percorsoDiPosto(ar?.id ?? null, null, l),
      },
    };
  };
}

export function vistaInbox(dati: DatiContesto, g: Giornata, ultimoGiro: string | null, fonte: FontePosta): VistaInbox {
  const aree = new Map(dati.aree.map((a) => [a.id, a]));
  const voci = vociDaSmistare(dati.voci).map(rigaVoce(dati));
  const riunioni = new Map(dati.riunioni.map((r) => [r.id, r]));
  const progetti = new Map(dati.progetti.map((p) => [p.id, p]));
  const l = luoghi(dati);
  const testa = (id: string | null): RiunioneDelGruppo | null => {
    const r = id ? riunioni.get(id) : undefined;
    if (!r) return null;
    const ar = r.areaId ? aree.get(r.areaId) : undefined;
    const pr = r.progettoId ? progetti.get(r.progettoId) : undefined;
    return {
      id: r.id, titolo: r.titolo, data: r.data, area: ar ? { id: ar.id, nome: ar.nome } : null, progetto: pr ? { id: pr.id, nome: pr.nome } : null,
      percorso: percorsoDiPosto(r.areaId, r.progettoId, l, r.cartellaId),
    };
  };
  return {
    oggi: g.oggi, domani: domani(g.oggi, dati.contesto, g.imp.ferie), aree: areeVive(dati), totale: voci.length, ultimoGiro, fonte, voci,
    // Una voce di una riunione che non c'è più resta da sola, come le altre.
    gruppi: gruppiInbox(voci).flatMap((x): VistaInbox['gruppi'] => {
      const riunione = testa(x.riunioneId);
      return riunione ? [{ riunione, voci: x.voci }] : x.voci.map((v) => ({ riunione: null, voci: [v] }));
    }),
  };
}

/**
 * L'attività appena creata da una voce di Inbox, e dove è finita: dopo «Crea l'attività» l'Inbox lo
 * dice, perché la voce sparisce.
 */
export interface AttivitaCreata {
  id: string;
  titolo: string;
  /** Il titolo della scheda, o `null` per un'attività sciolta. */
  scheda: string | null;
  /** L'id della scheda, o `null` per un'attività sciolta. */
  schedaId: string | null;
  /** La scheda è nata insieme all'attività, con «+ Nuova attività» (3 dicembre 2026). */
  schedaNuova: boolean;
  /** Il nome dell'Area di un'attività sciolta, o di una scheda nuova, se ce l'ha. */
  area: string | null;
  /** Il nome del progetto di un'attività sciolta, o di una scheda nuova, se ce l'ha. */
  progetto: string | null;
  pianificataIl: Data | null;
  unGiorno: boolean;
}

/**
 * La mail da cui è nata un'attività, con i dati che aveva in Inbox. Vale anche per una voce di
 * Claude (fonte `claude`): `mittente` è chi ha chiesto la cosa, `oggetto` da dove viene.
 */
export interface MailDiOrigine {
  fonte: FontePosta | 'claude';
  mittenteNome: string | null;
  mittenteEmail: string | null;
  /** Istante ISO. */
  data: string | null;
  oggetto: string | null;
  /** La richiesta, riportata testualmente. */
  richiesta: string;
  riferimento: string | null;
  casella: string | null;
}

// ---------------------------------------------------------------------------------------------
// Riunioni: la vista Riunioni, la pagina di una riunione e le sezioni Riunioni delle altre pagine

/** Una riunione in un elenco: la vista Riunioni, le sezioni delle pagine, il riquadro di Oggi. */
export interface RigaRiunione {
  id: string;
  titolo: string;
  /** Il titolo senza i temi fra parentesi in fondo (`dividiTitolo`): quello che si legge negli elenchi. */
  titoloCorto: string;
  /** I temi fra parentesi in fondo al titolo, se ci sono. */
  temi: string[];
  /** Il colore dell'Area della riunione (anche attraverso il progetto o la scheda), o `null` senza Area. */
  colore: string | null;
  data: Data;
  ora: string | null;
  durataMin: number | null;
  fonte: FonteRiunione;
  /** Non ancora aperta: il segno «nuova». */
  nuova: boolean;
  area: { id: string; nome: string } | null;
  /** La cartella in cui sta: la sua, o quella del suo progetto (1° dicembre 2026). */
  cartella: { id: string; nome: string } | null;
  progetto: { id: string; nome: string } | null;
  scheda: { id: string; titolo: string; colore: string } | null;
  serie: { id: string; nome: string } | null;
  /** `tu`: è Fabrizio, che negli elenchi non compare. */
  partecipanti: Array<{ id: string; nome: string; nomeBreve: string; tu: boolean }>;
  /** «con Lorenzo e Gianni», «partecipanti da riconoscere», o `null` se c'era solo Fabrizio. */
  rigaPartecipanti: string | null;
  /**
   * Il percorso: Area, cartella, progetto (gerarchia, 1° dicembre 2026: le riunioni non stanno nelle
   * attività). Una riunione della sola cartella ha Area › cartella.
   */
  percorso: PezzoPercorso[];
  statoMinuta: StatoMinuta;
  minutaInviataIl: Data | null;
  /** Le cose da fare nate dalla riunione ancora aperte. */
  aperte: number;
}

type DatiRiunioni = Pick<DatiContesto, 'aree' | 'schede' | 'progetti' | 'serie' | 'persone' | 'attivita' | 'io' | 'cartelle'>;

export function rigaRiunione(dati: DatiRiunioni): (r: Riunione) => RigaRiunione {
  const aree = new Map(dati.aree.map((a) => [a.id, a]));
  const schede = new Map(dati.schede.map((s) => [s.id, s]));
  const progetti = new Map(dati.progetti.map((p) => [p.id, p]));
  const serie = new Map(dati.serie.map((s) => [s.id, s]));
  const persone = new Map(dati.persone.map((p) => [p.id, p]));
  const io = dati.io ?? [];
  const brevi = nomiBrevi(dati.persone, io);
  const l = luoghi({ ...dati, cartelle: dati.cartelle });
  return (r) => {
    const area = r.areaId ? aree.get(r.areaId) : undefined;
    const progetto = r.progettoId ? progetti.get(r.progettoId) : undefined;
    const scheda = r.schedaId ? schede.get(r.schedaId) : undefined;
    const cartella = cartellaDellaRiunione(r, progetti, l.cartelle);
    const s = r.serieId ? serie.get(r.serieId) : undefined;
    const { corto, temi } = dividiTitolo(r.titolo);
    const areaColore = aree.get(areaDellaRiunione(r, schede, progetti) ?? '');
    return {
      id: r.id, titolo: r.titolo, titoloCorto: corto, temi, colore: areaColore && !areaColore.archiviata ? areaColore.colore : null,
      data: r.data, ora: r.ora, durataMin: r.durataMin, fonte: r.fonte,
      nuova: r.apertaAt === null,
      area: area ? { id: area.id, nome: area.nome } : null,
      cartella: cartella ? { id: cartella.id, nome: cartella.nome } : null,
      progetto: progetto ? { id: progetto.id, nome: progetto.nome } : null,
      scheda: scheda ? { id: scheda.id, titolo: scheda.titolo, colore: scheda.colore } : null,
      serie: s ? { id: s.id, nome: s.nome } : null,
      partecipanti: r.partecipanti.flatMap((id) => {
        const p = persone.get(id);
        return p ? [{ id: p.id, nome: p.nome, nomeBreve: brevi.get(p.id) ?? p.nome, tu: eFabrizio(p, io) }] : [];
      }),
      rigaPartecipanti: rigaPartecipanti(r.partecipanti, persone, brevi, io),
      // Una riunione legata a una scheda prima del 1° dicembre 2026 sta nel posto della scheda.
      percorso: scheda && !r.progettoId && !r.areaId ? percorsoAttivita(scheda, l) : percorsoDiPosto(r.areaId, r.progettoId, l, r.cartellaId),
      statoMinuta: statoMinuta(r, conEsterni(r.partecipanti, persone, io)),
      minutaInviataIl: r.minutaInviataIl,
      aperte: dati.attivita.filter((a) => a.riunioneId === r.id && a.stato === 'aperta').length,
    };
  };
}

/** L'Area di una riunione: la sua, o quella del progetto o della scheda. */
function areaDellaRiunione(
  r: Pick<Riunione, 'areaId' | 'progettoId' | 'schedaId'>,
  schede: ReadonlyMap<string, Pick<Scheda, 'areaId'>>,
  progetti: ReadonlyMap<string, Pick<Progetto, 'areaId'>>,
): string | null {
  return r.areaId ?? (r.progettoId ? progetti.get(r.progettoId)?.areaId : undefined) ?? (r.schedaId ? schede.get(r.schedaId)?.areaId : undefined) ?? null;
}

/** Le riunioni di un posto (Area, cartella, progetto o scheda), dalla più recente. */
function riunioniDi(dati: Pick<DatiContesto, 'riunioni' | 'schede' | 'progetti' | 'cartelle'>, posto: PostoRiunioni): Riunione[] {
  const schede = new Map(dati.schede.map((s) => [s.id, s]));
  const progetti = new Map(dati.progetti.map((p) => [p.id, p]));
  const cartelle = new Map((dati.cartelle ?? []).map((c) => [c.id, c]));
  return piuRecentiPrima(dati.riunioni.filter((r) => riunioneIn(r, posto, schede, progetti, cartelle)));
}

/** Le ultime riunioni di un posto, per le sezioni Riunioni delle pagine di Area, cartella, progetto e scheda. */
export function ultimeRiunioni(dati: DatiRiunioni & Pick<DatiContesto, 'riunioni'>, posto: PostoRiunioni, quante = 5): RiunioniRecenti {
  const tutte = riunioniDi(dati, posto);
  return { riunioni: tutte.slice(0, quante).map(rigaRiunione(dati)), totale: tutte.length };
}

/** I filtri della vista Riunioni: si combinano. `senzaArea` tiene solo le riunioni senza Area. */
export interface FiltriRiunioni extends PostoRiunioni {
  senzaArea?: boolean;
  persona?: string | null;
  serie?: string | null;
}

/** Una riga della vista Elenco: anche il giorno, cioè l'intestazione del suo gruppo. */
export interface RigaElencoRiunioni extends RigaRiunione {
  giorno: string;
}

/** La chiave di `contiPerArea` per le riunioni senza Area. */
export const SENZA_AREA = 'senza';

export interface VistaRiunioni {
  oggi: Data;
  totale: number;
  /** Dalla più recente, raggruppate per giorno («Oggi», «Ieri», «Martedì 24», «Lunedì 16 novembre»). */
  giorni: Array<{ data: Data; titolo: string; sotto: string | null; riunioni: RigaElencoRiunioni[] }>;
  /**
   * I pulsanti delle Aree: le Aree del contesto che hanno almeno una riunione, nel loro ordine, con il
   * colore, i progetti (anche chiusi) e il numero di riunioni con gli altri filtri. In fondo «Senza
   * area» (`id: null`), se ci sono riunioni senza Area.
   */
  aree: Array<{ id: string | null; nome: string; colore: string | null; conteggio: number; progetti: Array<{ id: string; nome: string; chiuso: boolean }> }>;
  /** Le riunioni per Area con gli stessi filtri tranne l'Area (progetto e scheda compresi): chiave l'id dell'Area, o `senza`. */
  contiPerArea: Record<string, number>;
  /** Le persone che hanno partecipato ad almeno una riunione del contesto. */
  persone: Array<{ id: string; nome: string }>;
  serie: Array<{ id: string; nome: string }>;
  /** Il progetto del filtro, con la sua Area. */
  progetto: { id: string; nome: string; areaId: string } | null;
  /** La cartella del filtro, con la sua Area: si arriva da «Tutte (n)» della pagina della cartella. */
  cartella: { id: string; nome: string; areaId: string } | null;
  /** La scheda del filtro, se si arriva da «Tutte le riunioni di …» di una scheda. */
  scheda: { id: string; titolo: string } | null;
}

/**
 * La vista Riunioni, Elenco. `trovate` sono gli id delle riunioni che contengono il testo cercato (la
 * ricerca la fa il database, con l'indice di testo): `null` se non si cerca niente.
 */
export function vistaRiunioni(dati: DatiContesto, g: Giornata, filtri: FiltriRiunioni = {}, trovate: ReadonlySet<string> | null = null): VistaRiunioni {
  const schede = new Map(dati.schede.map((s) => [s.id, s]));
  const progetti = new Map(dati.progetti.map((p) => [p.id, p]));
  const cartelle = new Map((dati.cartelle ?? []).map((c) => [c.id, c]));
  const aree = areeInOrdine(dati);
  const vive = new Set(aree.map((a) => a.id));
  const chiaveArea = (r: Riunione) => {
    const a = areaDellaRiunione(r, schede, progetti);
    return a && vive.has(a) ? a : SENZA_AREA;
  };
  // Gli altri filtri: persona, serie, ricerca.
  const altri = dati.riunioni
    .filter((r) => !filtri.persona || r.partecipanti.includes(filtri.persona))
    .filter((r) => !filtri.serie || r.serieId === filtri.serie)
    .filter((r) => !trovate || trovate.has(r.id));
  const elenco = piuRecentiPrima(altri
    .filter((r) => riunioneIn(r, filtri, schede, progetti, cartelle))
    .filter((r) => !filtri.senzaArea || chiaveArea(r) === SENZA_AREA));
  const contiPerArea: Record<string, number> = {};
  for (const r of altri) contiPerArea[chiaveArea(r)] = (contiPerArea[chiaveArea(r)] ?? 0) + 1;
  const conRiunioni = new Set(dati.riunioni.map(chiaveArea));
  const riga = rigaRiunione(dati);
  const giorni: VistaRiunioni['giorni'] = [];
  for (const r of elenco) {
    const intestazione = intestazioneGiorno(r.data, g.oggi);
    let gruppo = giorni[giorni.length - 1];
    if (!gruppo || gruppo.data !== r.data) {
      gruppo = { data: r.data, ...intestazione, riunioni: [] };
      giorni.push(gruppo);
    }
    gruppo.riunioni.push({ ...riga(r), giorno: intestazione.titolo });
  }
  const presenti = new Set(dati.riunioni.flatMap((r) => r.partecipanti));
  const scheda = filtri.scheda ? dati.schede.find((s) => s.id === filtri.scheda) : undefined;
  const progetto = filtri.progetto ? dati.progetti.find((p) => p.id === filtri.progetto) : undefined;
  const cartella = filtri.cartella ? cartelle.get(filtri.cartella) : undefined;
  return {
    oggi: g.oggi,
    totale: elenco.length,
    giorni,
    aree: [
      ...aree.filter((a) => conRiunioni.has(a.id)).map((a) => ({
        id: a.id as string | null,
        nome: a.nome,
        colore: a.colore as string | null,
        conteggio: contiPerArea[a.id] ?? 0,
        progetti: dati.progetti
          .filter((p) => p.areaId === a.id)
          .sort((x, y) => Number(x.stato === 'chiuso') - Number(y.stato === 'chiuso') || x.ordine - y.ordine || x.nome.localeCompare(y.nome, 'it'))
          .map((p) => ({ id: p.id, nome: p.nome, chiuso: p.stato === 'chiuso' })),
      })),
      ...(conRiunioni.has(SENZA_AREA) ? [{ id: null, nome: 'Senza area', colore: null, conteggio: contiPerArea[SENZA_AREA] ?? 0, progetti: [] }] : []),
    ],
    contiPerArea,
    persone: dati.persone.filter((p) => presenti.has(p.id)).sort((x, y) => x.nome.localeCompare(y.nome, 'it')).map((p) => ({ id: p.id, nome: p.nome })),
    serie: [...dati.serie].sort((x, y) => x.nome.localeCompare(y.nome, 'it')).map((s) => ({ id: s.id, nome: s.nome })),
    progetto: progetto ? { id: progetto.id, nome: progetto.nome, areaId: progetto.areaId } : null,
    cartella: cartella ? { id: cartella.id, nome: cartella.nome, areaId: cartella.areaId } : null,
    scheda: scheda ? { id: scheda.id, titolo: scheda.titolo } : null,
  };
}

/** Una voce di un riquadro della vista Per Area. */
export interface VoceRiquadroArea {
  id: string;
  titoloCorto: string;
  /** «oggi», «mer 25», «17 nov». */
  giorno: string;
  /** Il nome del progetto, o della cartella (1° dicembre 2026), o della scheda delle riunioni di prima. */
  posto: string | null;
  nuova: boolean;
  statoMinuta: StatoMinuta;
  /** Per una serie: il nome e quante riunioni della serie nel periodo. */
  serie: { nome: string; quante: number } | null;
}

export interface RiquadroArea {
  /** `null` per «Senza area». */
  area: { id: string; nome: string; colore: string } | null;
  /** «ultima: oggi», «ultima: mar 24», «ultima: 17 nov». */
  ultima: string;
  /** Le ultime cinque, con le serie raccolte nella più recente. */
  voci: VoceRiquadroArea[];
  /** Quante riunioni dell'Area nel periodo: «Tutte le N →» se le voci non le dicono tutte. */
  totale: number;
}

export interface VistaRiunioniPerArea {
  oggi: Data;
  periodo: PeriodoRiunioni;
  riquadri: RiquadroArea[];
}

/**
 * La vista Riunioni, Per Area: un riquadro per ogni Area con riunioni nel periodo, nell'ordine delle
 * Aree, e in fondo «Senza area». `trovate` come nella vista Elenco.
 */
export function vistaRiunioniPerArea(dati: DatiContesto, g: Giornata, periodo: PeriodoRiunioni = '30', trovate: ReadonlySet<string> | null = null): VistaRiunioniPerArea {
  const schede = new Map(dati.schede.map((s) => [s.id, s]));
  const progetti = new Map(dati.progetti.map((p) => [p.id, p]));
  const serie = new Map(dati.serie.map((s) => [s.id, s]));
  const persone = new Map(dati.persone.map((p) => [p.id, p]));
  const cartelle = new Map((dati.cartelle ?? []).map((c) => [c.id, c]));
  const aree = areeInOrdine(dati);
  const vive = new Set(aree.map((a) => a.id));
  const dal = inizioPeriodo(periodo, g.oggi);
  const nelPeriodo = dati.riunioni.filter((r) => (!dal || r.data >= dal) && (!trovate || trovate.has(r.id)));
  const perArea = new Map<string, Riunione[]>();
  for (const r of nelPeriodo) {
    const a = areaDellaRiunione(r, schede, progetti);
    const chiave = a && vive.has(a) ? a : SENZA_AREA;
    perArea.set(chiave, [...(perArea.get(chiave) ?? []), r]);
  }
  const riquadro = (area: RiquadroArea['area'], riunioni: Riunione[]): RiquadroArea => {
    const voci = vociRiquadro(riunioni);
    return {
      area,
      ultima: giornoBreve(voci[0].riunione.data, g.oggi),
      totale: riunioni.length,
      voci: voci.map(({ riunione: r, serie: s }) => {
        const scheda = r.schedaId ? schede.get(r.schedaId) : undefined;
        const progetto = r.progettoId ? progetti.get(r.progettoId) : undefined;
        const cartella = progetto ? undefined : cartellaDi(r, cartelle);
        return {
          id: r.id,
          titoloCorto: dividiTitolo(r.titolo).corto,
          giorno: giornoBreve(r.data, g.oggi),
          // Dal 1° dicembre 2026 una riunione non sta in un'attività: il posto è il progetto, o la cartella.
          posto: progetto?.nome ?? cartella?.nome ?? scheda?.titolo ?? null,
          nuova: r.apertaAt === null,
          statoMinuta: statoMinuta(r, conEsterni(r.partecipanti, persone, dati.io ?? [])),
          serie: s ? { nome: serie.get(s.id)?.nome ?? '', quante: s.quante } : null,
        };
      }),
    };
  };
  const senza = perArea.get(SENZA_AREA);
  return {
    oggi: g.oggi,
    periodo,
    riquadri: [
      ...aree.filter((a) => perArea.has(a.id)).map((a) => riquadro({ id: a.id, nome: a.nome, colore: a.colore }, perArea.get(a.id)!)),
      ...(senza ? [riquadro(null, senza)] : []),
    ],
  };
}

export interface VistaRiunione extends Giorni {
  riunione: RigaRiunione & {
    contesto: Contesto;
    chiave: string;
    riferimento: string | null;
    /** HTML pulito dal server. */
    resoconto: string;
    /** HTML pulito dal server, o `null` se la riunione non ha la minuta. */
    minuta: string | null;
    minutaModificata: boolean;
    /** Gli id per la finestra «Modifica…». */
    areaId: string | null;
    cartellaId: string | null;
    progettoId: string | null;
    schedaId: string | null;
    serieId: string | null;
  };
  precedente: { id: string; titolo: string; data: Data } | null;
  successiva: { id: string; titolo: string; data: Data } | null;
  /** Le attività nate dalla riunione: prima le aperte, poi le chiuse. */
  nate: RigaAttivita[];
  /**
   * Le voci di Inbox della riunione ancora da smistare, come in Inbox: si smistano anche da qui, con
   * gli stessi comandi (28 novembre 2026). L'Area di «Altra scheda…» si sceglie fra `scelte.aree`.
   */
  daSmistare: RigaVoce[];
  /** Le attività nate dalla riunione precedente della serie ancora aperte. */
  dallaPrecedente: { riunione: { id: string; titolo: string; data: Data }; attivita: RigaAttivita[] } | null;
  /** Le scelte della finestra «Modifica…». */
  scelte: {
    /**
     * La collocazione in un solo menu ad albero: Aree, cartelle e progetti (1° dicembre 2026,
     * `alberoCollocazione`). `chiave` è la voce in cui sta adesso la riunione.
     */
    dove: VoceDove[];
    chiave: string;
    aree: Array<{ id: string; nome: string }>;
    progetti: Array<{ id: string; nome: string; areaId: string }>;
    schede: Array<{ id: string; titolo: string; areaId: string | null }>;
    serie: Array<{ id: string; nome: string }>;
    persone: Array<{ id: string; nome: string }>;
  };
}

const ORDINE_NATE: Record<Attivita['stato'], number> = { aperta: 0, un_giorno: 1, fatta: 2, scartata: 3 };

/**
 * La pagina di una riunione. `nate` sono tutte le attività nate dalla riunione, anche quelle fatte da
 * tempo; `voci` le voci di Inbox della riunione ancora da smistare.
 */
export function vistaRiunione(dati: DatiContesto, g: Giornata, r: RiunioneCompleta, nate: readonly Attivita[], voci: readonly VoceInbox[]): VistaRiunione {
  const riga = arricchisci(dati);
  const breve = (x: Riunione) => ({ id: x.id, titolo: x.titolo, data: x.data });
  const { precedente, successiva } = vicineNellaSerie(r, dati.riunioni);
  const dallaPrecedente = ancoraAperteDallaPrecedente(r, dati.riunioni, dati.attivita);
  return {
    ...giorniDeiComandi(g, r.contesto),
    riunione: {
      ...rigaRiunione(dati)(r),
      contesto: r.contesto, chiave: r.chiave, riferimento: r.riferimento, resoconto: r.resoconto, minuta: r.minuta, minutaModificata: r.minutaModificata,
      areaId: r.areaId, cartellaId: r.cartellaId, progettoId: r.progettoId, schedaId: r.schedaId, serieId: r.serieId,
    },
    precedente: precedente ? breve(precedente) : null,
    successiva: successiva ? breve(successiva) : null,
    nate: [...nate].sort((a, b) => ORDINE_NATE[a.stato] - ORDINE_NATE[b.stato] || a.creataAt.localeCompare(b.creataAt)).map(riga),
    daSmistare: vociDaSmistare(voci.filter((v) => v.riunioneId === r.id)).map(rigaVoce(dati)),
    dallaPrecedente: dallaPrecedente.precedente && dallaPrecedente.attivita.length
      ? { riunione: breve(dallaPrecedente.precedente), attivita: dallaPrecedente.attivita.map(riga) }
      : null,
    scelte: {
      dove: alberoCollocazione(dati, r.progettoId),
      chiave: chiaveDove({ ...r, schedaId: null }),
      aree: areeVive(dati),
      progetti: progettiVivi(dati),
      schede: dati.schede
        .filter((s) => s.stato !== 'chiusa' || s.id === r.schedaId)
        .sort((a, b) => a.titolo.localeCompare(b.titolo, 'it'))
        .map((s) => ({ id: s.id, titolo: s.titolo, areaId: s.areaId })),
      serie: [...dati.serie].sort((x, y) => x.nome.localeCompare(y.nome, 'it')).map((s) => ({ id: s.id, nome: s.nome })),
      persone: [...dati.persone].sort((x, y) => x.nome.localeCompare(y.nome, 'it')).map((p) => ({ id: p.id, nome: p.nome })),
    },
  };
}
