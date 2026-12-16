// Schema PostgreSQL (Drizzle). Vedi docs/design-tecnico.md, «Modello dei dati».
//
// Regole:
// - nomi in italiano, come in Fjorden;
// - ogni tabella ha `id` (uuid), `creata_at`, `aggiornata_at`;
// - le date di calendario sono `date` senza ora (stringhe "YYYY-MM-DD"), gli istanti `timestamptz`;
// - le migrazioni sono solo additive e girano all'avvio dell'API.
import { sql } from 'drizzle-orm';
import {
  pgTable, pgEnum, uuid, integer, smallint, text, boolean, time, date, timestamp, index, uniqueIndex, jsonb, customType, primaryKey,
} from 'drizzle-orm/pg-core';
import {
  AUTORI_RIPRESA, CANALI_DELEGA, TIPI_ATTESA, CONTESTI, FONTI_POSTA, FONTI_RIUNIONE, FONTI_VOCE, REGOLE_RICORRENZA, STATI_PROGETTO, STATI_VOCE, TIPI_POSTA,
  MODALITA_SCHEDA, ORIGINI_ATTIVITA, STATI_ATTIVITA, STATI_SCHEDA, FONTI_CALENDARIO, STATI_IMPEGNO,
} from '@todo/dominio';

const tempi = {
  creataAt: timestamp('creata_at', { withTimezone: true }).notNull().defaultNow(),
  aggiornataAt: timestamp('aggiornata_at', { withTimezone: true }).notNull().defaultNow(),
};

const dataCal = (nome: string) => date(nome, { mode: 'string' });

export const contesto = pgEnum('contesto', CONTESTI);
export const statoScheda = pgEnum('stato_scheda', STATI_SCHEDA);
export const modalitaScheda = pgEnum('modalita_scheda', MODALITA_SCHEDA);
/**
 * Il tipo della scheda. «corso» c'era per i corsi, tolti nella 0.9.0: il valore resta nell'enum di
 * Postgres (i valori di un enum non si tolgono, e le migrazioni sono solo additive), ma nessuna scheda
 * lo usa più e l'app non lo legge.
 */
export const tipoScheda = pgEnum('tipo_scheda', ['normale', 'corso']);
export const statoAttivita = pgEnum('stato_attivita', STATI_ATTIVITA);
export const origineAttivita = pgEnum('origine_attivita', ORIGINI_ATTIVITA);
export const canaleDelega = pgEnum('canale_delega', CANALI_DELEGA);
export const tipoAttesa = pgEnum('tipo_attesa', TIPI_ATTESA);
export const autoreRipresa = pgEnum('autore_ripresa', AUTORI_RIPRESA);
export const regolaRicorrenza = pgEnum('regola_ricorrenza', REGOLE_RICORRENZA);
export const fonteVoce = pgEnum('fonte_voce', FONTI_VOCE);
export const fontePosta = pgEnum('fonte_posta', FONTI_POSTA);
export const tipoPosta = pgEnum('tipo_posta', TIPI_POSTA);
export const statoVoce = pgEnum('stato_voce', STATI_VOCE);
export const statoProgetto = pgEnum('stato_progetto', STATI_PROGETTO);
export const fonteRiunione = pgEnum('fonte_riunione', FONTI_RIUNIONE);
export const fonteCalendario = pgEnum('fonte_calendario', FONTI_CALENDARIO);
export const statoImpegno = pgEnum('stato_impegno', STATI_IMPEGNO);

/** L'indice di testo di Postgres: Drizzle non ha il tipo, si dichiara qui. */
const tsvector = customType<{ data: string }>({ dataType: () => 'tsvector' });

/**
 * Le impostazioni: una riga sola, creata dalla migrazione che crea la tabella.
 *
 * I valori predefiniti sono quelli dell'analisi funzionale. Diventano modificabili in Fase 6.
 */
export const impostazioni = pgTable('impostazioni', {
  id: uuid('id').primaryKey().defaultRandom(),
  giorniSollecito: integer('giorni_sollecito').notNull().default(3),
  sogliaScadenza: integer('soglia_scadenza').notNull().default(3),
  sogliaFerma: integer('soglia_ferma').notNull().default(3),
  sogliaRevisioneRinvii: integer('soglia_revisione_rinvii').notNull().default(5),
  // Le impostazioni dei corsi, tolti nella 0.9.0: le colonne restano (migrazioni solo additive), ma
  // l'app non le legge e non le scrive più.
  controlloLezioneMin: integer('controllo_lezione_min').notNull().default(15),
  inattivitaCorsiMin: integer('inattivita_corsi_min').notNull().default(45),
  corsiDalle: time('corsi_dalle').notNull().default('08:30'),
  corsiAlle: time('corsi_alle').notNull().default('20:00'),
  ferie: date('ferie', { mode: 'string' }).array().notNull().default(sql`'{}'::date[]`),
  // Fase 6: «Ancora 5′» e «Ancora 10′», l'ora del riepilogo dei solleciti.
  ancoraBreveMin: integer('ancora_breve_min').notNull().default(5),
  ancoraLungoMin: integer('ancora_lungo_min').notNull().default(10),
  oraSolleciti: time('ora_solleciti').notNull().default('09:00'),
  // L'orario di lavoro della vista Agenda (1° dicembre 2026): fasce libere e fondo tratteggiato.
  lavoroDalle: time('lavoro_dalle').notNull().default('09:00'),
  lavoroAlle: time('lavoro_alle').notNull().default('18:00'),
  ...tempi,
});

/** Le Aree: raggruppano le schede di un contesto. Il nome è unico nel contesto, senza badare alle maiuscole. */
export const aree = pgTable('aree', {
  id: uuid('id').primaryKey().defaultRandom(),
  contesto: contesto('contesto').notNull(),
  nome: text('nome').notNull(),
  ordine: integer('ordine').notNull().default(0),
  archiviata: boolean('archiviata').notNull().default(false),
  /** Il colore dell'Area (27 novembre 2026), dalla tavolozza delle schede. La migrazione lo dà alle Aree che c'erano. */
  colore: text('colore'),
  ...tempi,
}, (t) => [uniqueIndex('aree_contesto_nome').on(t.contesto, sql`lower(${t.nome})`)]);

/**
 * I progetti (27 novembre 2026): un livello facoltativo fra Area e scheda. Un progetto sta sempre in
 * un'Area, e il nome è unico nella sua Area senza badare alle maiuscole. Si chiude a mano.
 */
/**
 * Le cartelle (gerarchia, 1° dicembre 2026): facoltative, dentro un'Area, raggruppano progetti. Non
 * hanno attività o task propri e non si chiudono. Il nome è unico nell'Area, senza badare alle maiuscole.
 */
export const cartelle = pgTable('cartelle', {
  id: uuid('id').primaryKey().defaultRandom(),
  contesto: contesto('contesto').notNull(),
  areaId: uuid('area_id').notNull().references(() => aree.id, { onDelete: 'cascade' }),
  nome: text('nome').notNull(),
  ordine: integer('ordine').notNull().default(0),
  ...tempi,
}, (t) => [uniqueIndex('cartelle_area_nome').on(t.areaId, sql`lower(${t.nome})`)]);

export const progetti = pgTable('progetti', {
  id: uuid('id').primaryKey().defaultRandom(),
  contesto: contesto('contesto').notNull(),
  areaId: uuid('area_id').notNull().references(() => aree.id),
  nome: text('nome').notNull(),
  ordine: integer('ordine').notNull().default(0),
  stato: statoProgetto('stato').notNull().default('attivo'),
  chiusoAt: timestamp('chiuso_at', { withTimezone: true }),
  /** La cartella dell'Area in cui sta (gerarchia, 1° dicembre 2026). Eliminata la cartella, torna nell'Area. */
  cartellaId: uuid('cartella_id').references(() => cartelle.id, { onDelete: 'set null' }),
  /** La scadenza facoltativa del progetto (gerarchia, 1° dicembre 2026). */
  scadenza: dataCal('scadenza'),
  ...tempi,
}, (t) => [uniqueIndex('progetti_area_nome').on(t.areaId, sql`lower(${t.nome})`), index('progetti_contesto').on(t.contesto)]);

/** Le schede: le macro attività. */
export const schede = pgTable('schede', {
  id: uuid('id').primaryKey().defaultRandom(),
  contesto: contesto('contesto').notNull(),
  areaId: uuid('area_id').references(() => aree.id, { onDelete: 'set null' }),
  /** Il progetto della scheda (27 novembre 2026), della stessa Area. */
  progettoId: uuid('progetto_id').references(() => progetti.id, { onDelete: 'set null' }),
  titolo: text('titolo').notNull(),
  colore: text('colore').notNull(),
  stato: statoScheda('stato').notNull().default('attiva'),
  modalita: modalitaScheda('modalita').notNull().default('sequenziale'),
  /** Non più usato dalla 0.9.0: tutte le schede sono «normale». */
  tipo: tipoScheda('tipo').notNull().default('normale'),
  scadenza: dataCal('scadenza'),
  riguardaIl: dataCal('riguarda_il'),
  // «Dove eri rimasto» (Fase 3): il testo, chi l'ha scritto e quando.
  ripresaTesto: text('ripresa_testo'),
  ripresaAutore: autoreRipresa('ripresa_autore'),
  ripresaAt: timestamp('ripresa_at', { withTimezone: true }),
  /** L'ultima volta che qualcosa è cambiato nella scheda: serve a «ferma da N giorni». */
  toccataAt: timestamp('toccata_at', { withTimezone: true }).notNull().defaultNow(),
  chiusaAt: timestamp('chiusa_at', { withTimezone: true }),
  ...tempi,
}, (t) => [index('schede_contesto_stato').on(t.contesto, t.stato)]);

/**
 * Le ricorrenze (Fase 4): generano occorrenze, attività con origine `ricorrenza`. Si attaccano a
 * un'Area o restano sciolte, mai a una scheda. «Eliminare» una ricorrente la rende non attiva.
 */
export const ricorrenze = pgTable('ricorrenze', {
  id: uuid('id').primaryKey().defaultRandom(),
  contesto: contesto('contesto').notNull(),
  areaId: uuid('area_id').references(() => aree.id, { onDelete: 'set null' }),
  /** Il progetto della ricorrente (27 novembre 2026), della stessa Area. */
  progettoId: uuid('progetto_id').references(() => progetti.id, { onDelete: 'set null' }),
  titolo: text('titolo').notNull(),
  regola: regolaRicorrenza('regola').notNull(),
  /** A data fissa, ogni settimana: 1 lunedì … 7 domenica. */
  giorniSettimana: smallint('giorni_settimana').array(),
  giornoMese: smallint('giorno_mese'),
  intervalloGiorni: integer('intervallo_giorni'),
  prossimaIl: dataCal('prossima_il').notNull(),
  ultimaFattaIl: dataCal('ultima_fatta_il'),
  attiva: boolean('attiva').notNull().default(true),
  ...tempi,
}, (t) => [index('ricorrenze_contesto').on(t.contesto, t.attiva)]);

/** I modelli di scheda (Fase 4): titolo con segnaposto, modalità e passi. */
export const modelliScheda = pgTable('modelli_scheda', {
  id: uuid('id').primaryKey().defaultRandom(),
  contesto: contesto('contesto').notNull(),
  nome: text('nome').notNull(),
  titoloModello: text('titolo_modello').notNull(),
  modalita: modalitaScheda('modalita').notNull().default('sequenziale'),
  passi: jsonb('passi').$type<Array<{ titolo: string }>>().notNull().default([]),
  ...tempi,
});

/**
 * Le persone a cui si delega: l'elenco cresce da solo, con i nomi scritti nelle deleghe. Valgono per
 * entrambi i contesti. Il nome è unico senza badare alle maiuscole.
 */
export const persone = pgTable('persone', {
  id: uuid('id').primaryKey().defaultRandom(),
  nome: text('nome').notNull(),
  /** Gli indirizzi con cui scrive: servono a riconoscerla nei thread di posta. */
  email: text('email').array().notNull().default(sql`'{}'::text[]`),
  /** Il nome breve e se è esterna, scritti a mano (riunioni, 1° dicembre 2026). Vuoti: valgono quelli proposti. */
  nomeBreve: text('nome_breve'),
  esterno: boolean('esterno'),
  ...tempi,
}, (t) => [uniqueIndex('persone_nome').on(sql`lower(${t.nome})`)]);

/** Le attività: dentro una scheda o sciolte. */
export const attivita = pgTable('attivita', {
  id: uuid('id').primaryKey().defaultRandom(),
  contesto: contesto('contesto').notNull(),
  schedaId: uuid('scheda_id').references(() => schede.id),
  areaId: uuid('area_id').references(() => aree.id, { onDelete: 'set null' }),
  /** Il progetto di un'attività fuori dalle schede (27 novembre 2026). Dentro una scheda vale quello della scheda. */
  progettoId: uuid('progetto_id').references(() => progetti.id, { onDelete: 'set null' }),
  /** La riunione da cui è nata (27 novembre 2026). Eliminata la riunione, l'attività resta senza. */
  riunioneId: uuid('riunione_id').references(() => riunioni.id, { onDelete: 'set null' }),
  titolo: text('titolo').notNull(),
  note: text('note'),
  ordine: integer('ordine').notNull().default(0),
  stato: statoAttivita('stato').notNull().default('aperta'),
  pianificataIl: dataCal('pianificata_il'),
  scadenza: dataCal('scadenza'),
  rinvii: integer('rinvii').notNull().default(0),
  primaDiTutto: smallint('prima_di_tutto'),
  primaDiTuttoIl: dataCal('prima_di_tutto_il'),
  origine: origineAttivita('origine').notNull().default('manuale'),
  fattaAt: timestamp('fatta_at', { withTimezone: true }),
  // La delega (Fase 2): senza persona l'attività non è delegata.
  personaId: uuid('persona_id').references(() => persone.id),
  /** Delegata, o in attesa della risposta della persona (24 novembre 2026). Conta solo con la persona. */
  tipoAttesa: tipoAttesa('tipo_attesa').notNull().default('delega'),
  delegataIl: dataCal('delegata_il'),
  canale: canaleDelega('canale'),
  sollecitoIl: dataCal('sollecito_il'),
  rispostaArrivataAt: timestamp('risposta_arrivata_at', { withTimezone: true }),
  /** Per un'attività in un giorno: quando riguardarla (Fase 3). */
  riguardaIl: dataCal('riguarda_il'),
  /** L'occorrenza di quale ricorrenza (Fase 4). */
  ricorrenzaId: uuid('ricorrenza_id').references(() => ricorrenze.id),
  // Nata da una mail (Fase 5): da fare o da rispondere, e quando la mail è arrivata.
  tipoPosta: tipoPosta('tipo_posta'),
  postaRicevutaAt: timestamp('posta_ricevuta_at', { withTimezone: true }),
  // La risposta arrivata nel thread di una delega, riportata testualmente.
  rispostaDa: text('risposta_da'),
  rispostaOggetto: text('risposta_oggetto'),
  rispostaTesto: text('risposta_testo'),
  /** L'orario nel giorno dell'attività (vista Agenda, 1° dicembre 2026): ora di Roma e durata. */
  ora: time('ora'),
  durataMin: integer('durata_min'),
  ...tempi,
}, (t) => [
  index('attivita_contesto_stato').on(t.contesto, t.stato),
  index('attivita_scheda').on(t.schedaId),
  index('attivita_persona').on(t.personaId),
  index('attivita_ricorrenza').on(t.ricorrenzaId),
  index('attivita_riunione').on(t.riunioneId),
]);

/**
 * Un giro notturno per giorno: il rinvio delle 00:00. La riga dice che quel giorno il giro è stato
 * fatto, così un riavvio o due istanze non lo rifanno.
 */
export const giriNotturni = pgTable('giri_notturni', {
  giorno: dataCal('giorno').primaryKey(),
  eseguitoAt: timestamp('eseguito_at', { withTimezone: true }).notNull().defaultNow(),
  attivitaRinviate: integer('attivita_rinviate').notNull(),
  primaDiTuttoAzzerate: integer('prima_di_tutto_azzerate').notNull(),
});

/**
 * Le voci di Inbox (Fase 5): dalla posta, dagli appunti veloci, o da Un giorno quando arriva la data
 * «riguarda il». Una mail entra una volta sola: (fonte, message_id) è unico.
 */
export const inboxVoci = pgTable('inbox_voci', {
  id: uuid('id').primaryKey().defaultRandom(),
  contesto: contesto('contesto').notNull(),
  fonte: fonteVoce('fonte').notNull(),
  messageId: text('message_id'),
  threadId: text('thread_id'),
  mittenteNome: text('mittente_nome'),
  mittenteEmail: text('mittente_email'),
  dataMail: timestamp('data_mail', { withTimezone: true }),
  oggetto: text('oggetto'),
  richiestaTestuale: text('richiesta_testuale').notNull(),
  tipo: tipoPosta('tipo'),
  propostaSchedaId: uuid('proposta_scheda_id').references(() => schede.id, { onDelete: 'set null' }),
  propostaAreaId: uuid('proposta_area_id').references(() => aree.id, { onDelete: 'set null' }),
  propostaTitolo: text('proposta_titolo'),
  propostaScadenza: dataCal('proposta_scadenza'),
  propostaPianificata: dataCal('proposta_pianificata'),
  riferimento: text('riferimento'),
  /** L'indirizzo della casella di Outlook in cui era la mail: serve al link per l'app Outlook. */
  casella: text('casella'),
  stato: statoVoce('stato').notNull().default('da_smistare'),
  attivitaId: uuid('attivita_id').references(() => attivita.id),
  /** Per le voci tornate da Un giorno: «scheda» o «attivita», e il suo id. */
  rientroTipo: text('rientro_tipo'),
  rientroId: uuid('rientro_id'),
  dispositivo: text('dispositivo'),
  /** La riunione da cui viene la voce (27 novembre 2026): in Inbox le voci della stessa riunione stanno insieme. */
  riunioneId: uuid('riunione_id').references(() => riunioni.id, { onDelete: 'set null' }),
  /** Perché il giro della posta manda la voce, in una riga (27 novembre 2026). */
  motivo: text('motivo'),
  ...tempi,
}, (t) => [
  uniqueIndex('inbox_voci_messaggio').on(t.fonte, t.messageId),
  index('inbox_voci_contesto_stato').on(t.contesto, t.stato),
  index('inbox_voci_thread').on(t.threadId),
]);

/** Il collegamento fra un'attività e la mail da cui è nata (Fase 5). */
export const collegamentiPosta = pgTable('collegamenti_posta', {
  id: uuid('id').primaryKey().defaultRandom(),
  attivitaId: uuid('attivita_id').notNull().references(() => attivita.id),
  fonte: fontePosta('fonte').notNull(),
  messageId: text('message_id'),
  threadId: text('thread_id'),
  riferimento: text('riferimento'),
  ...tempi,
}, (t) => [index('collegamenti_attivita').on(t.attivitaId), index('collegamenti_thread').on(t.threadId)]);

/** L'ultimo giro della posta per fonte: «ultimo giro della posta alle 13:00» in Inbox. */
export const giriPosta = pgTable('giri_posta', {
  fonte: fontePosta('fonte').primaryKey(),
  ultimoAt: timestamp('ultimo_at', { withTimezone: true }).notNull(),
});

/**
 * Le lezioni dei corsi (Fase 6). I corsi sono stati tolti nella 0.9.0: la tabella è vuota e resta solo
 * perché le migrazioni sono additive.
 */
export const lezioni = pgTable('lezioni', {
  id: uuid('id').primaryKey().defaultRandom(),
  schedaId: uuid('scheda_id').notNull().references(() => schede.id),
  /** Il corso: il passo della scheda attivo all'avvio. */
  corsoId: uuid('corso_id').references(() => attivita.id),
  corso: text('corso').notNull(),
  avviataAt: timestamp('avviata_at', { withTimezone: true }).notNull(),
  controlloAt: timestamp('controllo_at', { withTimezone: true }).notNull(),
  finitaAt: timestamp('finita_at', { withTimezone: true }),
  ...tempi,
}, (t) => [index('lezioni_scheda').on(t.schedaId, t.avviataAt)]);

/** Lo stato dei corsi di una scheda (la pausa). Vuota dalla 0.9.0, come `lezioni`. */
export const corsiStato = pgTable('corsi_stato', {
  schedaId: uuid('scheda_id').primaryKey().references(() => schede.id),
  pausaFino: timestamp('pausa_fino', { withTimezone: true }),
  ...tempi,
});

/** Le iscrizioni Web Push: una per dispositivo (il Mac, l'iPhone). */
export const pushIscrizioni = pgTable('push_iscrizioni', {
  id: uuid('id').primaryKey().defaultRandom(),
  endpoint: text('endpoint').notNull(),
  p256dh: text('p256dh').notNull(),
  auth: text('auth').notNull(),
  dispositivo: text('dispositivo'),
  ...tempi,
}, (t) => [uniqueIndex('push_iscrizioni_endpoint').on(t.endpoint)]);

/** Le notifiche inviate, per chiave: la stessa chiave non si invia due volte, nemmeno dopo un riavvio. */
export const notificheInviate = pgTable('notifiche_inviate', {
  chiave: text('chiave').primaryKey(),
  tipo: text('tipo').notNull(),
  inviataAt: timestamp('inviata_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Le chiavi VAPID del Web Push, se non sono nelle variabili d'ambiente: l'API le genera al primo
 * avvio e le conserva qui, così non serve un passo a mano su Coolify. Una riga sola.
 */
export const chiaviPush = pgTable('chiavi_push', {
  id: smallint('id').primaryKey().default(1),
  pubblica: text('pubblica').notNull(),
  privata: text('privata').notNull(),
  creataAt: timestamp('creata_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Il codice personale del componente per Outlook (docs/componente-outlook.md): una riga sola. Si
 * salva solo l'impronta SHA-256: il codice Varde lo mostra una volta, quando lo genera. Generarne
 * uno nuovo sostituisce la riga, e il vecchio smette di funzionare.
 */
export const codiceOutlook = pgTable('codice_outlook', {
  id: smallint('id').primaryKey().default(1),
  impronta: text('impronta').notNull(),
  creataAt: timestamp('creata_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Le serie di riunioni (27 novembre 2026): il SAL settimanale, la riunione di area. Il nome è unico
 * nel contesto, senza badare alle maiuscole.
 */
export const serieRiunioni = pgTable('serie_riunioni', {
  id: uuid('id').primaryKey().defaultRandom(),
  contesto: contesto('contesto').notNull(),
  nome: text('nome').notNull(),
  areaId: uuid('area_id').references(() => aree.id, { onDelete: 'set null' }),
  /**
   * La cartella (1° dicembre 2026, docs/modifica-riunioni-cartella.md): piena solo per una serie legata
   * alla cartella e non a un progetto. Eliminata la cartella, la serie resta nell'Area.
   */
  cartellaId: uuid('cartella_id').references(() => cartelle.id, { onDelete: 'set null' }),
  progettoId: uuid('progetto_id').references(() => progetti.id, { onDelete: 'set null' }),
  ...tempi,
}, (t) => [uniqueIndex('serie_riunioni_nome').on(t.contesto, sql`lower(${t.nome})`)]);

/**
 * Le riunioni (27 novembre 2026), con il resoconto e la minuta in HTML già pulito. `chiave` la sceglie
 * Claude: rimandata, aggiorna la riunione. `testo_ricerca` è l'indice di testo in italiano su titolo,
 * resoconto e minuta, scritto dall'API a ogni modifica.
 */
export const riunioni = pgTable('riunioni', {
  id: uuid('id').primaryKey().defaultRandom(),
  contesto: contesto('contesto').notNull(),
  chiave: text('chiave').notNull(),
  titolo: text('titolo').notNull(),
  data: dataCal('data').notNull(),
  ora: time('ora'),
  durataMin: integer('durata_min'),
  /** L'Area: c'è anche per una riunione legata a una cartella o a un progetto. */
  areaId: uuid('area_id').references(() => aree.id, { onDelete: 'set null' }),
  /**
   * La cartella (1° dicembre 2026, docs/modifica-riunioni-cartella.md): piena solo per una riunione
   * legata alla cartella e non a un progetto; con un progetto la cartella si ricava dal progetto.
   * Eliminata la cartella, la riunione resta nell'Area.
   */
  cartellaId: uuid('cartella_id').references(() => cartelle.id, { onDelete: 'set null' }),
  progettoId: uuid('progetto_id').references(() => progetti.id, { onDelete: 'set null' }),
  schedaId: uuid('scheda_id').references(() => schede.id, { onDelete: 'set null' }),
  serieId: uuid('serie_id').references(() => serieRiunioni.id, { onDelete: 'set null' }),
  fonte: fonteRiunione('fonte').notNull(),
  resoconto: text('resoconto').notNull().default(''),
  minuta: text('minuta'),
  minutaModificata: boolean('minuta_modificata').notNull().default(false),
  minutaInviataIl: dataCal('minuta_inviata_il'),
  riferimento: text('riferimento'),
  apertaAt: timestamp('aperta_at', { withTimezone: true }),
  testoRicerca: tsvector('testo_ricerca'),
  ...tempi,
}, (t) => [
  uniqueIndex('riunioni_chiave').on(t.chiave),
  index('riunioni_contesto_data').on(t.contesto, t.data),
  index('riunioni_ricerca').using('gin', t.testoRicerca),
]);

/** I partecipanti di una riunione: persone dello stesso elenco delle deleghe, nel loro ordine. */
export const riunioniPersone = pgTable('riunioni_persone', {
  riunioneId: uuid('riunione_id').notNull().references(() => riunioni.id, { onDelete: 'cascade' }),
  personaId: uuid('persona_id').notNull().references(() => persone.id, { onDelete: 'cascade' }),
  /** L'ordine in cui Claude li ha scritti: la riga della riunione mostra i primi tre. */
  ordine: smallint('ordine').notNull().default(0),
}, (t) => [primaryKey({ columns: [t.riunioneId, t.personaId] }), index('riunioni_persone_persona').on(t.personaId)]);

/**
 * Gli impegni del calendario di Outlook (1° dicembre 2026, docs/specifica-calendario-outlook.md): in
 * sola lettura, dalle fotografie di `POST /ingresso/calendario`. La chiave è l'id dell'occorrenza con
 * la fonte. Il contesto lo decide Varde all'ingresso, dalla categoria «Personale».
 */
export const impegniCalendario = pgTable('impegni_calendario', {
  fonte: fonteCalendario('fonte').notNull(),
  id: text('id').notNull(),
  inizio: timestamp('inizio', { withTimezone: true }).notNull(),
  fine: timestamp('fine', { withTimezone: true }).notNull(),
  tuttoIlGiorno: boolean('tutto_il_giorno').notNull().default(false),
  oggetto: text('oggetto'),
  luogo: text('luogo'),
  stato: statoImpegno('stato').notNull(),
  organizzatore: text('organizzatore'),
  contesto: contesto('contesto').notNull(),
  aggiornato: timestamp('aggiornato', { withTimezone: true }).notNull().defaultNow(),
  /** Le categorie di Outlook (2 dicembre 2026): le restituisce `GET /ingresso/calendario`. */
  categorie: text('categorie').array().notNull().default(sql`'{}'::text[]`),
  /**
   * Quando Fabrizio ha tolto dall'Agenda questo impegno provvisorio (2 dicembre 2026). Un impegno tolto
   * resta nella tabella, così la fotografia successiva non lo rimette: non compare nell'Agenda, non
   * conta per le fasce libere e non esce da `GET /ingresso/calendario`. Il segno cade se l'impegno in
   * Outlook smette di essere provvisorio.
   */
  tolto: timestamp('tolto', { withTimezone: true }),
}, (t) => [primaryKey({ columns: [t.fonte, t.id] }), index('impegni_periodo').on(t.inizio, t.fine)]);

/** L'ultima fotografia del calendario per fonte: quando è stata fatta, quando è arrivata, la sua finestra. */
export const sincronieCalendario = pgTable('sincronie_calendario', {
  fonte: fonteCalendario('fonte').primaryKey(),
  generato: timestamp('generato', { withTimezone: true }).notNull(),
  ricevuto: timestamp('ricevuto', { withTimezone: true }).notNull(),
  dal: timestamp('dal', { withTimezone: true }).notNull(),
  al: timestamp('al', { withTimezone: true }).notNull(),
});
