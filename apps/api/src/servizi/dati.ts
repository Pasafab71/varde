// Lettura dei dati e conversione dalle righe del database ai tipi del dominio.
//
// Le viste le costruisce il dominio (`@todo/dominio`, risposte.ts) a partire da quello che si carica
// qui: così l'API finta dei test le calcola nello stesso modo.

import { and, asc, eq, gt, inArray, isNotNull, ne, or, sql } from 'drizzle-orm';
import {
  COLORE_RIPIEGO, IMPOSTAZIONI_PREDEFINITE, oggi as oggiDi, oraBreve,
  type Area, type Attivita, type Cartella, type Contesto, type DatiContesto, type Giornata, type Impostazioni, type Persona, type Progetto, type Ricorrenza,
  type Riunione, type RiunioneCompleta, type Scheda, type SerieRiunioni, type VoceInbox,
} from '@todo/dominio';
import type { DB, Esecutore } from '../db/client';
import * as schema from '../db/schema';
import { nonTrovato } from './richiesta';

type RigaAttivitaDb = typeof schema.attivita.$inferSelect;
type RigaSchedaDb = typeof schema.schede.$inferSelect;
type RigaAreaDb = typeof schema.aree.$inferSelect;
type RigaPersonaDb = typeof schema.persone.$inferSelect;
type RigaImpostazioniDb = typeof schema.impostazioni.$inferSelect;
type RigaRicorrenzaDb = typeof schema.ricorrenze.$inferSelect;
type RigaVoceDb = typeof schema.inboxVoci.$inferSelect;
type RigaProgettoDb = typeof schema.progetti.$inferSelect;
type RigaSerieDb = typeof schema.serieRiunioni.$inferSelect;
type RigaRiunioneDb = typeof schema.riunioni.$inferSelect;

export const daRigaAttivita = (r: RigaAttivitaDb): Attivita => ({
  id: r.id,
  contesto: r.contesto,
  schedaId: r.schedaId,
  areaId: r.areaId,
  progettoId: r.progettoId,
  riunioneId: r.riunioneId,
  titolo: r.titolo,
  note: r.note,
  ordine: r.ordine,
  stato: r.stato,
  pianificataIl: r.pianificataIl,
  scadenza: r.scadenza,
  rinvii: r.rinvii,
  primaDiTutto: r.primaDiTutto,
  primaDiTuttoIl: r.primaDiTuttoIl,
  origine: r.origine,
  personaId: r.personaId,
  tipoAttesa: r.tipoAttesa,
  delegataIl: r.delegataIl,
  canale: r.canale,
  sollecitoIl: r.sollecitoIl,
  rispostaArrivataAt: r.rispostaArrivataAt?.toISOString() ?? null,
  riguardaIl: r.riguardaIl,
  ricorrenzaId: r.ricorrenzaId,
  tipoPosta: r.tipoPosta,
  postaRicevutaAt: r.postaRicevutaAt?.toISOString() ?? null,
  rispostaDa: r.rispostaDa,
  rispostaOggetto: r.rispostaOggetto,
  rispostaTesto: r.rispostaTesto,
  fattaAt: r.fattaAt?.toISOString() ?? null,
  creataAt: r.creataAt.toISOString(),
  ora: r.ora ? oraBreve(r.ora) : null,
  durataMin: r.ora ? r.durataMin : null,
});

export const daRigaScheda = (r: RigaSchedaDb): Scheda => ({
  id: r.id,
  contesto: r.contesto,
  areaId: r.areaId,
  progettoId: r.progettoId,
  titolo: r.titolo,
  colore: r.colore,
  stato: r.stato,
  modalita: r.modalita,
  scadenza: r.scadenza,
  riguardaIl: r.riguardaIl,
  ripresaTesto: r.ripresaTesto,
  ripresaAutore: r.ripresaAutore,
  ripresaAt: r.ripresaAt?.toISOString() ?? null,
  toccataAt: r.toccataAt.toISOString(),
  chiusaAt: r.chiusaAt?.toISOString() ?? null,
  creataAt: r.creataAt.toISOString(),
});

export const daRigaArea = (r: RigaAreaDb): Area => ({
  id: r.id,
  contesto: r.contesto,
  nome: r.nome,
  ordine: r.ordine,
  archiviata: r.archiviata,
  colore: r.colore ?? COLORE_RIPIEGO,
});

export const daRigaRicorrenza = (r: RigaRicorrenzaDb): Ricorrenza => ({
  id: r.id,
  contesto: r.contesto,
  areaId: r.areaId,
  progettoId: r.progettoId,
  titolo: r.titolo,
  regola: r.regola,
  giorniSettimana: r.giorniSettimana,
  giornoMese: r.giornoMese,
  intervalloGiorni: r.intervalloGiorni,
  prossimaIl: r.prossimaIl,
  ultimaFattaIl: r.ultimaFattaIl,
  attiva: r.attiva,
});

export const daRigaVoce = (r: RigaVoceDb): VoceInbox => ({
  id: r.id,
  contesto: r.contesto,
  fonte: r.fonte,
  messageId: r.messageId,
  threadId: r.threadId,
  mittenteNome: r.mittenteNome,
  mittenteEmail: r.mittenteEmail,
  dataMail: r.dataMail?.toISOString() ?? null,
  oggetto: r.oggetto,
  richiesta: r.richiestaTestuale,
  tipo: r.tipo,
  propostaSchedaId: r.propostaSchedaId,
  propostaAreaId: r.propostaAreaId,
  propostaTitolo: r.propostaTitolo,
  propostaScadenza: r.propostaScadenza,
  propostaPianificata: r.propostaPianificata,
  riferimento: r.riferimento,
  casella: r.casella,
  stato: r.stato,
  rientro: r.rientroTipo && r.rientroId ? { tipo: r.rientroTipo === 'scheda' ? 'scheda' : 'attivita', id: r.rientroId } : null,
  dispositivo: r.dispositivo,
  riunioneId: r.riunioneId,
  motivo: r.motivo,
  creataAt: r.creataAt.toISOString(),
});

export const daRigaProgetto = (r: RigaProgettoDb): Progetto => ({
  id: r.id,
  contesto: r.contesto,
  areaId: r.areaId,
  nome: r.nome,
  ordine: r.ordine,
  stato: r.stato,
  chiusoAt: r.chiusoAt?.toISOString() ?? null,
  cartellaId: r.cartellaId,
  scadenza: r.scadenza,
  creatoAt: r.creataAt.toISOString(),
});

export const daRigaCartella = (r: typeof schema.cartelle.$inferSelect): Cartella => ({
  id: r.id, contesto: r.contesto, areaId: r.areaId, nome: r.nome, ordine: r.ordine,
});

export const daRigaSerie = (r: RigaSerieDb): SerieRiunioni => ({ id: r.id, contesto: r.contesto, nome: r.nome, areaId: r.areaId, cartellaId: r.cartellaId, progettoId: r.progettoId });

/** Le colonne di una riunione senza i testi (resoconto, minuta, indice): quello che serve agli elenchi. */
export const colonneRiunioneBreve = {
  id: schema.riunioni.id,
  contesto: schema.riunioni.contesto,
  chiave: schema.riunioni.chiave,
  titolo: schema.riunioni.titolo,
  data: schema.riunioni.data,
  ora: schema.riunioni.ora,
  durataMin: schema.riunioni.durataMin,
  areaId: schema.riunioni.areaId,
  cartellaId: schema.riunioni.cartellaId,
  progettoId: schema.riunioni.progettoId,
  schedaId: schema.riunioni.schedaId,
  serieId: schema.riunioni.serieId,
  fonte: schema.riunioni.fonte,
  haMinuta: sql<boolean>`${schema.riunioni.minuta} is not null`,
  minutaInviataIl: schema.riunioni.minutaInviataIl,
  riferimento: schema.riunioni.riferimento,
  apertaAt: schema.riunioni.apertaAt,
  creataAt: schema.riunioni.creataAt,
};

type RigaRiunioneBreveDb = Omit<RigaRiunioneDb, 'resoconto' | 'minuta' | 'minutaModificata' | 'testoRicerca' | 'aggiornataAt'> & { haMinuta: boolean };

export const daRigaRiunione = (r: RigaRiunioneBreveDb, partecipanti: string[]): Riunione => ({
  id: r.id,
  contesto: r.contesto,
  chiave: r.chiave,
  titolo: r.titolo,
  data: r.data,
  ora: r.ora ? oraBreve(r.ora) : null,
  durataMin: r.durataMin,
  areaId: r.areaId,
  cartellaId: r.cartellaId,
  progettoId: r.progettoId,
  schedaId: r.schedaId,
  serieId: r.serieId,
  fonte: r.fonte,
  haMinuta: Boolean(r.haMinuta),
  minutaInviataIl: r.minutaInviataIl,
  riferimento: r.riferimento,
  apertaAt: r.apertaAt?.toISOString() ?? null,
  partecipanti,
  creataAt: r.creataAt.toISOString(),
});

/** I partecipanti delle riunioni date, nel loro ordine, per riunione. */
async function partecipantiDi(db: Esecutore, ids: readonly string[]): Promise<Map<string, string[]>> {
  const perRiunione = new Map<string, string[]>();
  if (!ids.length) return perRiunione;
  const righe = await db.select().from(schema.riunioniPersone)
    .where(inArray(schema.riunioniPersone.riunioneId, [...ids]))
    .orderBy(asc(schema.riunioniPersone.ordine));
  for (const r of righe) perRiunione.set(r.riunioneId, [...(perRiunione.get(r.riunioneId) ?? []), r.personaId]);
  return perRiunione;
}

/** Le riunioni di un contesto, senza i testi. */
export async function caricaRiunioni(db: Esecutore, contesto: Contesto): Promise<Riunione[]> {
  const righe = await db.select(colonneRiunioneBreve).from(schema.riunioni).where(eq(schema.riunioni.contesto, contesto));
  const partecipanti = await partecipantiDi(db, righe.map((r) => r.id));
  return righe.map((r) => daRigaRiunione(r, partecipanti.get(r.id) ?? []));
}

/** Una riunione con i suoi testi. */
export async function caricaRiunione(db: Esecutore, id: string): Promise<RiunioneCompleta> {
  const [r] = await db.select().from(schema.riunioni).where(eq(schema.riunioni.id, id));
  if (!r) throw nonTrovato('Riunione');
  const partecipanti = await partecipantiDi(db, [r.id]);
  return {
    ...daRigaRiunione({ ...r, haMinuta: r.minuta !== null }, partecipanti.get(r.id) ?? []),
    resoconto: r.resoconto,
    minuta: r.minuta,
    minutaModificata: r.minutaModificata,
  };
}

export const daRigaPersona = (r: RigaPersonaDb): Persona => ({ id: r.id, nome: r.nome, email: r.email, nomeBreve: r.nomeBreve, esterno: r.esterno });

export const daRigaImpostazioni = (r: RigaImpostazioniDb | undefined): Impostazioni => r ? {
  giorniSollecito: r.giorniSollecito,
  sogliaScadenza: r.sogliaScadenza,
  sogliaFerma: r.sogliaFerma,
  sogliaRevisioneRinvii: r.sogliaRevisioneRinvii,
  ferie: r.ferie,
  oraSolleciti: oraBreve(r.oraSolleciti),
  lavoroDalle: oraBreve(r.lavoroDalle),
  lavoroAlle: oraBreve(r.lavoroAlle),
} : IMPOSTAZIONI_PREDEFINITE;

export async function caricaImpostazioni(db: Esecutore): Promise<Impostazioni> {
  const [r] = await db.select().from(schema.impostazioni).limit(1);
  return daRigaImpostazioni(r);
}

/** Il giorno e le regole per le viste: oggi a Roma, le impostazioni, il fuso. */
export async function giornata(db: Esecutore, adesso: Date, fuso: string): Promise<Giornata> {
  return { oggi: oggiDi(adesso, fuso), imp: await caricaImpostazioni(db), fuso, adesso: adesso.toISOString() };
}

/**
 * Tutto quello che serve alle viste di un contesto: le Aree, le schede, le persone e le attività che
 * contano. Delle attività fatte o scartate si prendono solo quelle delle schede non chiuse (per
 * l'avanzamento) e quelle chiuse negli ultimi giorni (per «Fatte oggi»).
 */
/**
 * Gli indirizzi di Fabrizio: quello dell'accesso e le caselle di Outlook da cui sono arrivate le mail in
 * Inbox. Servono a scrivere «tu» al posto dell'organizzatore di un impegno, e a togliere Fabrizio dai
 * partecipanti di una riunione.
 */
export async function indirizziMiei(db: Esecutore, utenteEmail: string | undefined): Promise<string[]> {
  const caselle = await db.selectDistinct({ casella: schema.inboxVoci.casella }).from(schema.inboxVoci).where(isNotNull(schema.inboxVoci.casella));
  return [...new Set([...(utenteEmail ? [utenteEmail] : []), ...caselle.map((c) => c.casella!)].map((e) => e.toLowerCase()))];
}

export async function datiContesto(db: DB, contesto: Contesto, adesso: Date, utenteEmail?: string): Promise<DatiContesto> {
  const [righeAree, righeSchede, righePersone, righeRicorrenze, righeVoci, righeProgetti, righeSerie, riunioni, io, righeCartelle] = await Promise.all([
    db.select().from(schema.aree).where(eq(schema.aree.contesto, contesto)).orderBy(asc(schema.aree.ordine), asc(schema.aree.creataAt)),
    db.select().from(schema.schede).where(eq(schema.schede.contesto, contesto)).orderBy(asc(schema.schede.creataAt)),
    db.select().from(schema.persone).orderBy(asc(schema.persone.nome)),
    db.select().from(schema.ricorrenze).where(and(eq(schema.ricorrenze.contesto, contesto), eq(schema.ricorrenze.attiva, true))),
    db.select().from(schema.inboxVoci).where(and(eq(schema.inboxVoci.contesto, contesto), eq(schema.inboxVoci.stato, 'da_smistare'))),
    db.select().from(schema.progetti).where(eq(schema.progetti.contesto, contesto)),
    db.select().from(schema.serieRiunioni).where(eq(schema.serieRiunioni.contesto, contesto)),
    caricaRiunioni(db, contesto),
    indirizziMiei(db, utenteEmail),
    db.select().from(schema.cartelle).where(eq(schema.cartelle.contesto, contesto)),
  ]);
  const schedeVive = righeSchede.filter((s) => s.stato !== 'chiusa').map((s) => s.id);
  const treGiorniFa = new Date(adesso.getTime() - 3 * 86_400_000);
  const condizioni = [
    ne(schema.attivita.stato, 'fatta'),
    gt(schema.attivita.fattaAt, treGiorniFa),
    ...(schedeVive.length ? [inArray(schema.attivita.schedaId, schedeVive)] : []),
  ];
  const righeAttivita = await db
    .select()
    .from(schema.attivita)
    .where(and(eq(schema.attivita.contesto, contesto), or(...condizioni)))
    .orderBy(asc(schema.attivita.ordine), asc(schema.attivita.creataAt));
  return {
    contesto,
    aree: righeAree.map(daRigaArea),
    schede: righeSchede.map(daRigaScheda),
    attivita: righeAttivita.map(daRigaAttivita),
    persone: righePersone.map(daRigaPersona),
    ricorrenze: righeRicorrenze.map(daRigaRicorrenza),
    voci: righeVoci.map(daRigaVoce),
    progetti: righeProgetti.map(daRigaProgetto),
    riunioni,
    serie: righeSerie.map(daRigaSerie),
    io,
    cartelle: righeCartelle.map(daRigaCartella),
  };
}

export async function caricaAttivita(db: Esecutore, id: string): Promise<Attivita> {
  const [r] = await db.select().from(schema.attivita).where(eq(schema.attivita.id, id));
  if (!r) throw nonTrovato('Task');
  return daRigaAttivita(r);
}

export async function caricaScheda(db: Esecutore, id: string): Promise<Scheda> {
  const [r] = await db.select().from(schema.schede).where(eq(schema.schede.id, id));
  if (!r) throw nonTrovato('Attività');
  return daRigaScheda(r);
}

export async function attivitaDellaScheda(db: Esecutore, schedaId: string): Promise<Attivita[]> {
  const righe = await db.select().from(schema.attivita).where(eq(schema.attivita.schedaId, schedaId))
    .orderBy(asc(schema.attivita.ordine), asc(schema.attivita.creataAt));
  return righe.map(daRigaAttivita);
}
