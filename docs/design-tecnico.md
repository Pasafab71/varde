# Design tecnico

## Architettura

```
iPhone (PWA) ─┐                       ┌─ Postgres
Mac (PWA)  ───┼─ Cloudflare Access ─ Coolify ─┤
Mac: giro posta / Claude (curl + service token) ┘  └─ API Fastify (+ job) ─ Web Push (APNs / browser)
```

- **Un solo utente.** L'email autorizzata sta in configurazione (`UTENTE_EMAIL`).
- **Monorepo npm workspaces**, come Fjorden: `packages/dominio`, `apps/api`, `apps/web`.
- **Deploy**: Coolify sulla VPS di Fabrizio, due servizi (web statico con nginx, API Node) e un
  Postgres dedicato. La web app sta alla radice del dominio (negli esempi `https://varde.example.com`)
  e l'API sotto `/api`, in una zona Cloudflare e in un team Access. Dominio e team non stanno nel
  codice: sono nella configurazione di Coolify. I passi manuali sono nel `README.md`.
- **Fuso**: tutte le regole usano `Europe/Rome`. Le date "di calendario" (pianificata, scadenza,
  sollecito, riguarda il) sono `date` senza ora; gli istanti sono `timestamptz`.

## Accesso

- **Cloudflare Access** davanti a web e API, come in Fjorden. Riusa l'approccio di
  `../Gantt-planner/apps/api/src/auth.ts`: verifica del JWT `Cf-Access-Jwt-Assertion` (o cookie
  `CF_Authorization`) con `jose`, distinzione fra persona (claim `email`) e **service token**
  (claim `common_name`).
- Persona: solo `UTENTE_EMAIL`. Service token: solo i client id in `SERVICE_TOKEN_IDS`, e solo
  sulle rotte di ingresso (`/ingresso/*`). Il prefisso si controlla sul modello della rotta
  riconosciuta da Fastify, non sull'indirizzo scritto dal client.
- In produzione `ACCESS_AUD` è obbligatorio: senza, l'API accetterebbe anche i JWT emessi per le
  altre applicazioni dello stesso team (Fjorden). Se manca, l'API non parte.
- `GET /ingresso/stato` risponde `{stato, chi}`: serve a provare il service token con `curl`
  prima che esistano le rotte di ingresso vere.
- **Componente per Outlook** (`docs/componente-outlook.md`): `/outlook/*` sta fuori da Access
  (policy Bypass su `varde.example.com/api/outlook` e `varde.example.com/outlook`). Quelle rotte
  accettano solo il codice personale (`Authorization: Bearer <codice>`), anche in sviluppo, con un
  limite di 60 richieste al minuto per indirizzo IP (`CF-Connecting-IP`). Il codice non vale su
  nessun'altra rotta. L'API ne conserva solo l'impronta SHA-256.
- Sviluppo: `AUTH_DEV_BYPASS=1`, come in Fjorden.
- **PWA dietro Access**, insidie note e come sono trattate:
  - il `manifest.webmanifest` si chiede con credenziali (`<link rel="manifest" crossorigin="use-credentials">`);
  - la durata della sessione dell'applicazione Access è di un mese, altrimenti aprendo la PWA
    sull'iPhone compare spesso la pagina di login di Cloudflare. L'app del Dock e quella della
    schermata Home hanno cookie separati da Safari: il login si fa una volta dentro ciascuna;
  - il service worker non passa le chiamate `/api/*`, va in rete prima per le pagine e salva solo
    risposte vere dello stesso indirizzo (mai un rinvio di Access al login);
  - il client chiama l'API con `redirect: 'manual'`: un rinvio di Access, o un 401, vuol dire
    sessione scaduta, e il guscio offre «Accedi di nuovo», che ricarica la pagina. Il guscio chiede
    `GET /utente` all'avvio e ogni volta che l'app torna in primo piano.

## Modello dei dati (Postgres, Drizzle)

Nomi in italiano, come in Fjorden. Tutte le tabelle hanno `id` (uuid), `creata_at`,
`aggiornata_at`. Le tabelle con `contesto` usano l'enum `contesto` (`lavoro`, `personale`).

| Tabella | Campi principali |
|---|---|
| `aree` | contesto, nome, ordine, archiviata, colore? (dalla 0.10.1) |
| `cartelle` | contesto, area_id (cancellata l'Area, sparisce), nome (unico nell'Area, senza badare alle maiuscole), ordine (dalla gerarchia, migrazione 0018) |
| `progetti` | contesto, area_id, nome, ordine, stato (`attivo`/`chiuso`), chiuso_at? (dalla 0.10.0); cartella_id? (eliminata la cartella torna `null`) e scadenza? dalla gerarchia |
| `schede` | contesto, area_id?, progetto_id?, titolo, colore, stato (`in_corso`/`attiva`/`un_giorno`/`chiusa`), modalita (`sequenziale`/`parallela`), tipo (sempre `normale` dalla 0.9.0: `corso` resta nell'enum ma non si usa), scadenza?, riguarda_il?, ripresa_testo?, ripresa_autore? (`tu`/`claude`), ripresa_at?, toccata_at, chiusa_at?, modello_id? |
| `attivita` | contesto, scheda_id?, area_id?, progetto_id? (solo fuori dalle schede), riunione_id?, titolo, note?, ordine, stato (`aperta`/`fatta`/`un_giorno`/`scartata`), pianificata_il?, scadenza?, rinvii, prima_di_tutto? (1–3), prima_di_tutto_il?, riguarda_il?, origine, ricorrenza_id?, fatta_at?, persona_id?, tipo_attesa (`delega`/`risposta`), delegata_il?, canale?, sollecito_il?, risposta_arrivata_at?, tipo_posta? (`da_fare`/`da_rispondere`), ora? e durata_min? (dalla 0.10.4) |
| `persone` | nome, email[] (per riconoscere il mittente nei thread), nome_breve? ed esterno? (dalla 0.11.1: vuoti valgono quelli proposti) |
| `collegamenti_posta` | attivita_id, fonte (`outlook`/`gmail`), message_id, thread_id, riferimento (percorso del file o link Gmail) |
| `ricorrenze` | contesto, area_id?, progetto_id?, titolo, regola (`fissa`/`dal_completamento`), giorni_settimana[]?, giorno_mese?, intervallo_giorni?, prossima_il, attiva |
| `inbox_voci` | contesto, fonte (`outlook`/`gmail`/`appunto`/`riguarda`/`claude`), message_id? (unico per fonte; per `claude` è la chiave scelta da Claude), thread_id?, mittente?, data_mail?, oggetto?, richiesta_testuale, tipo?, proposta_scheda_id?, proposta_area_id?, proposta_titolo?, proposta_scadenza?, riferimento?, casella? (l'indirizzo della casella di Outlook, per il link all'app), stato (`da_smistare`/`smistata`/`scartata`), attivita_id?, oggetto_rientrato_id? (scheda o attività tornata da un giorno), riunione_id?, motivo? (perché il giro della posta la manda) |
| `serie_riunioni` | contesto, nome, area_id?, progetto_id? (dalla 0.10.0); cartella_id? dalla 0.12.5 (migrazione 0019) |
| `riunioni` | contesto, chiave (unica), titolo, data, ora?, durata_min?, area_id?, cartella_id? (dalla 0.12.5), progetto_id?, scheda_id?, serie_id?, fonte (`dixit`/`nota_vocale`/`importata`/`teams`), resoconto (HTML pulito), minuta? (HTML pulito), minuta_modificata, minuta_inviata_il?, riferimento?, aperta_at?, testo_ricerca (tsvector, italiano) |
| `riunioni_persone` | riunione_id, persona_id, ordine: i partecipanti, nell'ordine in cui li manda Claude |
| `modelli_scheda` | contesto, nome, titolo_modello (con segnaposto `{cliente}`), modalita, passi (json: titolo, offset giorni facoltativo) |
| `lezioni`, `corsi_stato` | vuote dalla 0.9.0: i corsi sono stati tolti. Restano perché le migrazioni sono solo additive |
| `push_iscrizioni` | endpoint, chiavi, dispositivo (etichetta), creata_at |
| `notifiche_inviate` | tipo, chiave (per non inviare due volte), inviata_at |
| `giri_notturni` | giorno (chiave), eseguito_at, attivita_rinviate, prima_di_tutto_azzerate: la riga dice che il rinvio di quel giorno è fatto |
| `impostazioni` | una riga, creata dalla migrazione: giorni_sollecito (3), soglia_scadenza (3), soglia_ferma (3), soglia_revisione_rinvii (5), ferie (date[]), ora_solleciti (09:00), tema. Le colonne dei corsi (controllo_lezione_min, inattivita_corsi_min, corsi_dalle, corsi_alle, ancora_breve_min, ancora_lungo_min) restano, ma dalla 0.9.0 l'app non le legge. La colonna `tema` non c'è ancora: prima va deciso se il tema vale per dispositivo, come il contesto, o uguale ovunque |
| `eventi` | registro sintetico (chi, cosa, quando): serve a `toccata_at` e al debug |
| `codice_outlook` | una riga: impronta SHA-256 del codice personale del componente per Outlook, creata_at (dalla 0.8.3) |

Migrazioni solo additive. Il nome di un'Area è unico nel suo contesto, senza badare alle
maiuscole (indice su `lower(nome)`). Le tabelle della Fase 1 sono `aree`, `schede`, `attivita` e
`giri_notturni`. La Fase 2 aggiunge `persone` (il nome è unico senza badare alle maiuscole, e vale per
entrambi i contesti) e i campi della delega di `attivita` (`canale` è l'enum `canale_delega`:
`mail`, `teams`, `voce`, `altro`). La Fase 3 aggiunge il punto di ripresa a `schede` (`ripresa_autore`
è l'enum `autore_ripresa`: `tu`, `claude`) e `riguarda_il` ad `attivita`. `toccata_at` si scrive con
l'orologio iniettato, come `fatta_at` e `chiusa_at`, così i test fissano anche «ferma da N giorni». La
Fase 4 aggiunge `ricorrenze` (con `ultima_fatta_il`, che serve a «ultima: ven 13 nov»; `regola` è
l'enum `regola_ricorrenza`), `modelli_scheda` (i passi in `jsonb`) e `ricorrenza_id` di `attivita`.
Le occorrenze nascono nel giro notturno, dopo il rinvio, e quando una ricorrente si crea o cambia
(`apps/api/src/servizi/ricorrenze.ts`). La Fase 5 aggiunge `inbox_voci` (con l'indice unico su `fonte`,
`message_id`, che rende idempotente l'ingresso; `rientro_tipo` e `rientro_id` per le voci tornate da
Un giorno), `collegamenti_posta`, `giri_posta` (l'ora dell'ultimo giro per fonte) e ad `attivita`
`tipo_posta`, `posta_ricevuta_at` e la risposta riportata (`risposta_da`, `risposta_oggetto`,
`risposta_testo`). La Fase 6 aggiunge `lezioni`, `corsi_stato` (la pausa), `push_iscrizioni`,
`notifiche_inviate` (la chiave è la chiave primaria: la stessa notifica non parte due volte),
`chiavi_push` (le chiavi VAPID generate al primo avvio, se non sono nelle variabili d'ambiente) e
alle impostazioni `ancora_breve_min`, `ancora_lungo_min`, `ora_solleciti`. La 0.8.9 aggiunge ad
`attivita` `tipo_attesa` (enum `tipo_attesa`: `delega`, `risposta`, predefinito `delega`), che
distingue una delega da un task messo in attesa di una risposta. Conta solo quando c'è `persona_id`.

La 0.9.0 toglie i corsi con la migrazione `0011_rimozione_corsi.sql`, scritta a mano (`drizzle-kit
generate --custom`, perché lo schema non cambia). Cancella i dati, non le strutture: le schede di tipo
`corso` con i loro task (e i `collegamenti_posta`, le voci di Inbox tornate da Un giorno, il
riferimento `attivita_id` delle voci di posta), tutte le righe di `lezioni` e `corsi_stato`, le
`notifiche_inviate` dei corsi (`avvio`, `controllo`, `inattivita`), e le Aree che contenevano solo
schede dei corsi, senza altre schede, attività sciolte o ricorrenti. Tabelle, colonne e il valore
`corso` dell'enum restano: le migrazioni sono solo additive, e una versione vecchia dell'API ancora
accesa durante il rilascio deve poter leggere lo schema. Prima di cancellare, la migrazione copia ogni
riga che cancella o cambia, così com'è, in tabelle `copia_corsi_<tabella>` (aree, schede, attivita,
collegamenti_posta, inbox_voci, lezioni, stato, notifiche_inviate): è il backup della migrazione, nello
stesso database. Le copie non stanno in `schema.ts`: nessuna rotta le legge. Il 26 novembre 2026,
prima del rilascio, Fabrizio ha fatto anche un backup manuale del database da Coolify.

La 0.10.0 (progetti e riunioni, specifica del 27 novembre 2026) aggiunge con la migrazione
`0012_progetti_e_riunioni.sql`, solo additiva, le tabelle `progetti`, `serie_riunioni`, `riunioni` e
`riunioni_persone`, `progetto_id` a `schede`, `attivita` e `ricorrenze`, `riunione_id` ad `attivita` e
`inbox_voci`, e `motivo` a `inbox_voci`. Le chiavi esterne verso riunioni, progetti, serie e schede si
svuotano da sole quando la riga a cui puntano si cancella (`on delete set null`): eliminare una
riunione lascia le attività e le voci nate da lei, senza il collegamento. I partecipanti si cancellano
con la riunione (`on delete cascade`). Il nome di un progetto è unico nella sua Area
(`lower(nome)`), quello di una serie nel suo contesto. L'indice di testo `testo_ricerca` (GIN) lo
scrive l'API a ogni modifica, con `to_tsvector('italian', …)` su titolo, resoconto e minuta senza tag.

La 0.10.1 aggiunge con `0013_colore_aree.sql` la colonna `colore` delle Aree. La migrazione colora le
Aree che c'erano con la tavolozza delle schede, a rotazione nel loro ordine, contesto per contesto. Un'Area
nuova prende il colore successivo (`coloreARotazione` del dominio, sul numero di Aree del contesto).
La tavolozza sta nel dominio (`packages/dominio/src/colori.ts`), perché la usa anche l'API: la web
app la prende da `apps/web/src/ui/coloriDato.ts`, che la riesporta. Senza colore, l'API risponde con
`COLORE_RIPIEGO`.

La 0.10.3 aggiunge con `0014_fonte_teams.sql` il valore `teams` al tipo `fonte_riunione`
(`ALTER TYPE … ADD VALUE`, che su Postgres 16 gira anche dentro la transazione delle migrazioni,
perché la stessa migrazione non usa il valore nuovo).

La 0.10.4 (vista Agenda) aggiunge con `0015_orario_attivita.sql` le colonne `ora` (`time`) e
`durata_min` (intero) ad `attivita`, e `lavoro_dalle` e `lavoro_alle` (`time`, predefiniti 09:00 e
18:00) a `impostazioni`. Tutte facoltative o con un valore predefinito: la migrazione è additiva.
L'ora vale per il giorno dell'attività (`giornoDellAttivita`: la data pianificata, o il sollecito
per una delega o un'attesa). L'API la legge solo se c'è (`durataMin` è `null` senza ora).

La 0.11.1 (modifiche alle riunioni) aggiunge con `0017_persone_riunioni.sql` le colonne `nome_breve`
e `esterno` a `persone`, facoltative. `riunioni.aggiornata_at` è l'ultima modifica: la scrivono le rotte
con l'orologio dell'API, anche quando cambiano solo i partecipanti, e la modifica di una persona
(nome, nome breve, esterno) la aggiorna per tutte le sue riunioni.

La 0.10.5 (impegni di Outlook) aggiunge con `0016_impegni_calendario.sql` le tabelle
`impegni_calendario` (chiave `fonte` + `id` dell'occorrenza; `inizio`, `fine`, `tutto_il_giorno`,
`oggetto?`, `luogo?`, `stato` (enum `stato_impegno`: `occupato`, `provvisorio`, `fuori_sede`,
`altrove`, `libero`), `organizzatore?`, `contesto`, `aggiornato`; indice su `inizio`, `fine`) e
`sincronie_calendario` (una riga per fonte: `generato`, `ricevuto`, `dal`, `al` dell'ultima
fotografia), e l'enum `fonte_calendario` (`outlook`). Le tabelle sono nuove: la migrazione è additiva.
La 0.12.7 aggiunge con `0020_impegni_tolti.sql` due colonne a `impegni_calendario`: `categorie`
(`text[]`, le categorie di Outlook, per `GET /ingresso/calendario`) e `tolto` (l'istante in cui
Fabrizio ha tolto dall'Agenda un impegno provvisorio, `null` per gli altri). Un impegno tolto resta
nella tabella, così la fotografia dopo non lo rimette. Migrazione additiva.

La gerarchia del 1° dicembre 2026 (`docs/specifica-gerarchia.md`) aggiunge con `0018_gerarchia.sql`
la tabella `cartelle` e, in `progetti`, `cartella_id` e `scadenza`. Nel codice i nomi restano quelli di
prima: la tabella `schede` contiene le attività, la tabella `attivita` i task. La stessa migrazione
sposta le riunioni legate a una scheda sul progetto della scheda (o sulla sua Area) e svuota
`riunioni.scheda_id`: una riunione non sta più in un'attività. La colonna resta, perché le migrazioni
sono solo additive, ma nessuna rotta la scrive più.

Le riunioni nelle cartelle (0.12.5, `docs/modifica-riunioni-cartella.md`) aggiungono con
`0019_riunioni_cartelle.sql`, solo additiva, `cartella_id` a `riunioni` e a `serie_riunioni`, con la
chiave esterna verso `cartelle` e `on delete set null`: eliminata la cartella, la riunione resta
nell'Area. La colonna è piena solo per una riunione (o una serie) legata alla cartella e non a un
progetto. Con un progetto resta `null` e la cartella si ricava dal progetto: se il progetto passa in
un'altra cartella, le sue riunioni lo seguono senza riscriverle. `area_id` resta sempre scritta.

La coerenza dei progetti la fa rispettare l'API: un progetto ha la stessa Area e lo stesso contesto
della scheda, dell'attività, della ricorrente o della riunione che lo usa, e la scheda di una riunione
ha la stessa Area. Le assegnazioni nuove vogliono un progetto attivo.

## Dominio (`packages/dominio`)

Funzioni pure, con il tempo e il calendario iniettati. Ognuna con test.

- `calendario`: festivi italiani (Pasqua calcolata), 29 giugno, ferie; `eLavorativo(data)`,
  `aggiungiGiorniLavorativi(data, n)`.
- `oggi(adesso, fuso)`: data di calendario a Roma.
- `rinvioNotturno(attivita[], oggi)`: nuove date pianificate e contatori; azzeramento di
  prima di tutto; dalla 0.10.4 `senzaOra`, le attività aperte che perdono l'ora (le rinviate e quelle
  il cui giorno è passato).
- `rinviaA(attivita, nuovaData)`: data e contatore.
- `cambiaOrario(attivita, {data?, pianificataIl?, ora?, durataMin?}, oggi)` (0.10.4): il giorno e
  l'ora dopo una modifica, o il motivo per cui non si fa. Un giorno che cambia senza ora nella stessa
  richiesta toglie l'ora. `delega`, `sollecitato`, `ripresaInCarico`, `rispostaArrivata` e
  `inUnGiorno` tolgono l'ora quando cambiano il giorno. `eOra`, `minutiDi`, `oraDaMinuti`,
  `orarioDi`, `oraCorta`, `giornoDellAttivita`, `DURATA_PREDEFINITA` (30).
- `persone.ts` (0.11.1): `eFabrizio` (dai suoi indirizzi e dalle parole del suo nome),
  `parlanteDaRiconoscere`, `eEsterna` (a mano, o dagli indirizzi), `nomeBreveProposto`, `nomiBrevi`
  (con l'iniziale del cognome per i doppioni proposti), `rigaPartecipanti`, `conEsterni`,
  `conNomeBreve`. `statoMinuta(riunione, conEsterni)` ha anche `interna`: la minuta c'è ma non è da
  inviare. `DatiContesto.io` sono gli indirizzi di Fabrizio (quello dell'accesso e le caselle di
  Outlook), caricati da `datiContesto` con `indirizziMiei`.
- `impegni.ts` (0.10.5): `impegniDaFotografia` (senza annullati e liberi, con il contesto da
  `contestoImpegno`), `trattoNelGiorno` (i minuti di un impegno in un giorno di Roma, anche a cavallo
  della mezzanotte e di tutto il giorno), `impegniDelGiorno`, `occupa` (tutto il giorno «altrove» non
  occupa), `calendarioVecchio` (più di 2 ore dalla fotografia), `nomeOrganizzatore` («tu», il nome di
  una persona nota, o com'è arrivato). `vistaAgenda` riceve gli impegni, lo stato e gli indirizzi di
  Fabrizio, e le fasce libere contano anche gli impegni.
- `agenda.ts` (0.10.4): `fasceLibere(occupati, orario, {minimo, da})` (i tratti dell'orario di lavoro
  liberi da tutto, di almeno 30 minuti), `affianca(blocchi)` (le corsie dei blocchi che si
  sovrappongono, come Outlook), `oreDellaGriglia`, `alPasso`. In `risposte.ts` `vistaAgenda(dati dei
  due contesti, giornata, vista, contesto della barra)`: per ogni giorno `blocchi` (con l'ora, già
  affiancati), `senzaOra`, `liberi`, `festa`, `ferie`, `weekend`, `lavorativo`; e `griglia`,
  `orario`, `adesso`. `nomeFestivo(data)` in `calendario.ts`, `perOra` in `viste.ts` (nelle viste a
  elenco, nello stesso giorno, prima le attività con l'ora).
- `gruppiUrgenza(attivita[], schede[], oggi, impostazioni)`: i gruppi di Tutte le attività, con la
  regola della prossima azione per le sequenziali.
- `sezioniOggi(...)`: le sezioni di Oggi.
- `prossimaAzione(scheda, attivita[])`, `avanzamento(...)`, `proponiChiusura(...)`.
- `sollecitoPredefinito(delegataIl, contesto, giorni, ferie)`, `statoDelega`, `delega`,
  `sollecitato`, `ripresaInCarico`, `rispostaArrivata`, `aspettaRisposta` (`deleghe.ts`).
- `risposte.ts`: le risposte complete delle viste (`vistaOggi`, `vistaTutte`, `vistaInAttesa`,
  `vistaBarra`, `vistaScheda`, `dettaglioAttivita`), costruite dai dati di un contesto. Le usano
  l'API e l'API finta dei test di montaggio, così le due non possono divergere.
- `schedaFerma(scheda, oggi, impostazioni)`.
- `occorrenzaDovuta(ricorrenza, apertaEsiste, oggi)`, `dopoCompletamento`, `primaOccorrenza`,
  `testoRegola` (`ricorrenze.ts`); `segnapostiDi`, `applicaSegnaposti` (`modelli.ts`).
- `riepilogoSolleciti(contesto, persone, adesso, ora, ferie)`: il riepilogo delle 9:00
  (`notifiche.ts`).
- `pianificazione.ts` (0.9.0): `giornoInOggi(attivita, oggi)` (il giorno in cui l'attività sarà in
  Oggi: la collocazione di Domani e della Settimana), `tipoNelGiorno`, `giorniDellaSettimana`,
  `giornoNonLavorativo`, `colonnaStretta`, `prossimeAzioniSenzaData`, `occorrenzePreviste`,
  `motivoNonSpostabile`, `occorrenzaAnticipata`. In `risposte.ts` le viste `vistaDomani`,
  `vistaSettimana`, `vistaPannello`, `vistaNuovaAttivita` e `contaDomani`.
- `progetti.ts` (0.10.0): `progettoCompatibile`, `progettoDopoCambioArea` (il progetto che resta
  quando cambia l'Area), `contenutoAperto`, `motivoNonChiudibile` (con i numeri), `progettiAttiviDi`,
  `apertoDiPartenza` (un gruppo della barra parte aperto se ha una scheda in corso).
- `riunioni.ts` (0.10.0): `statoMinuta` (`assente`, `da_inviare`, `inviata`), `riunioniNuove`,
  `vicineNellaSerie`, `ancoraAperteDallaPrecedente`, `raggruppaPerMese`, `riunioneIn` (una riunione di
  una scheda sta anche nel progetto e nell'Area della scheda), `collocazioneCoerente` (Area, progetto
  e scheda resi coerenti, con i problemi), `testoPartecipanti`, `testoSemplice` (il testo di un HTML,
  per l'indice e per la copia della minuta).
- `riunioni.ts` (0.10.1, pagina Riunioni con Elenco e Per Area): `dividiTitolo` (titolo corto e temi),
  `intestazioneGiorno` («Oggi», «Ieri», «Martedì 24», «Lunedì 16 novembre», «12 dicembre 2025»),
  `giornoBreve` («oggi», «mar 24», «17 nov»), `inizioPeriodo`, `vociRiquadro` (le serie raccolte nella
  più recente). In `risposte.ts` `vistaRiunioni` (righe con `titoloCorto`, `temi`, `colore`, `giorno`,
  raggruppate per giorno, pulsanti delle Aree con il conteggio e `contiPerArea`) e
  `vistaRiunioniPerArea` (i riquadri). `colori.ts`: la tavolozza e `coloreARotazione`.
- `inbox.ts`: `gruppiInbox` (le voci della stessa riunione insieme, nella posizione della più
  vecchia). In `risposte.ts` `gruppiBarra` (l'albero Area › Progetto › schede della barra laterale),
  `vistaProgetto`, `vistaRiunioni`, `vistaRiunione` (dalla 0.10.3 `daSmistare` porta le voci intere,
  costruite da `rigaVoce` come in `vistaInbox`), `ultimeRiunioni`, `rigaRiunione`, e i campi nuovi
  delle viste esistenti (progetti nella barra, nelle Aree, nella pagina dell'Area, nella scheda e
  nel dettaglio; `riunioniNuove` nel pannello; `gruppi` nell'Inbox).
- Gerarchia (1° dicembre 2026). `progetti.ts`: il tipo `Cartella`, `cartelleDi` (in ordine) e
  `cartellaDi` (la cartella di un progetto, solo se è della sua Area). `percorso.ts`: `PezzoPercorso`
  (`livello` fra `area`, `cartella`, `progetto`, `attivita`; id, nome, colore), `luoghi`,
  `percorsoProgetto`, `percorsoDiPosto`, `percorsoAttivita`, `percorsoTask` ed `etichettaCompatta`
  (senza la cartella e senza i pezzi già detti dalla pagina). In `risposte.ts`: `percorso` in
  `RigaAttivita`, `RigaRiunione`, `VistaScheda`, `VistaProgetto`, nella proposta delle voci
  (`RigaVoce.proposta.percorso`) e nella testata delle riunioni dell'Inbox; `alberoDove` e
  `chiaveDove` (il campo «Dove»: voci con `chiave`, `tipo`, `profondita`, `posto` e `percorso` in
  parole) in `VistaNuovaAttivita.dove` e `DettaglioAttivita.dove`; `gruppiBarra` con `cartelle`,
  `progetti` fuori dalle cartelle e `totale` (attività più task aperti fuori dalle attività);
  `VistaArea` con `cartelle`, card dei progetti con `scadenza`, `task`, `riunioni`, `avanzamento` e
  `altreAree`; `VistaProgetto` con `cartella`, `scadenza`, `creatoAt`, `conteggi`, `cartelle` e `aree`.
  `motivoNonTrasformabile` rifiuta anche un task dentro un'attività.
- Riunioni nelle cartelle (0.12.5, `docs/modifica-riunioni-cartella.md`). `riunioni.ts`: `cartellaId`
  in `Riunione`, `SerieRiunioni` e `Collocazione`. `cartellaDellaRiunione` dà la cartella effettiva:
  la sua, o quella del progetto. `riunioneIn` accetta il posto `cartella` e la mappa delle cartelle.
  `collocazioneCoerente` controlla anche la cartella: una cartella di un'altra Area cade. Con cartella
  e progetto vale il progetto se sta nella cartella, altrimenti vale la cartella. Con il progetto
  `cartellaId` torna `null`. `progetti.ts`:
  `cartellaDi` vale anche per una riunione. `percorso.ts`: `percorsoCartella`, `percorsoDiPosto` con la
  cartella, `etichettaCompatta` che toglie la cartella solo se dopo c'è un progetto. `risposte.ts`:
  `vistaCartella` (pagina della cartella: progetti attivi e chiusi, riunioni della cartella e dei suoi
  progetti, conteggi), `alberoCollocazione` (il menu «Dove» delle riunioni: Aree, cartelle che si
  scelgono, progetti attivi più quello della riunione), `chiaveDove` con `cartella:<id>`,
  `RigaRiunione.cartella`, `VistaRiunione.scelte.dove` e `scelte.chiave`, il filtro `cartella` di
  `vistaRiunioni` (con `VistaRiunioni.cartella`), il posto della cartella nella vista Per Area e
  `VistaArea.cartelle[].riunioni`.

## API (`apps/api`)

Rotte a root (Coolify toglie `/api`). JSON. Errori con messaggio leggibile.

Lettura:

- `GET /health` (pubblica: il controllo di salute di Coolify, dall'interno del container)
- `GET /utente`, `GET /impostazioni`
- `GET /viste/oggi?contesto=`: sezioni già calcolate dal dominio, più la striscia In corso.
- `GET /viste/domani?contesto=` (0.9.0): `il` (il giorno di Domani: nel Lavoro il prossimo
  lavorativo), `inScadenza`, `solleciti`, `pianificate`. Le occorrenze previste sono righe con
  `prevista: {il, spostabile}`, e un id che non è di un'attività vera.
- `GET /viste/settimana?contesto=` (0.9.0): `giorni`, sette, da oggi; ognuno con `data`,
  `nonLavorativo`, `stretto` e le card (`tipo`: `scaduta`, `in-scadenza`, `sollecito`,
  `pianificata`).
- `GET /viste/agenda?vista=oggi|domani|settimana&contesto=` (0.10.4): l'Agenda, con le attività dei
  due contesti (il filtro Lavoro | Personale | Entrambi lo applica la web app). `contesto` è quello
  della barra e decide il giorno di Domani. Le fasce libere contano tutto. Dalla 0.10.5 ogni giorno ha
  `impegni` e `tuttoIlGiorno` (gli impegni di Outlook nel loro tratto del giorno, con l'organizzatore
  già scritto come si legge), e la risposta ha `calendario` (`{generato, ricevuto, vecchio}` o
  `null`).
- `GET /viste/pannello?contesto=` (0.9.0): `inAttesa` (tutte le deleghe e le attese aperte, per
  sollecito) e `prossimeAzioni` (le prossime azioni senza data). Lo usano Oggi, Domani e il riquadro
  in basso della Settimana.
- `GET /viste/nuova-attivita?contesto=` (0.9.0): Aree, schede in corso e attive con la loro Area,
  persone, giorni dei comandi e `sollecitoPredefinito`: quello che serve alla finestra «Nuova
  attività».
- `GET /viste/tutte?contesto=&area=&filtro=`
- `GET /viste/in-attesa?contesto=&raggruppa=` (`persona`, `scheda` o `sollecito`)
- `GET /viste/revisione?contesto=`, `GET /viste/un-giorno?contesto=`, `GET /viste/in-corso?contesto=`
  (le card della striscia: la usano Oggi, la striscia compatta e la schermata In corso dell'iPhone)
- `GET /viste/contesti`: `{oggi: {lavoro, personale}}`, le cose da fare oggi di ciascun contesto (il
  numero di Oggi). L'interruttore mette quello dell'altro contesto sul suo pulsante.
- `GET /viste/barra?contesto=`: conteggi, Aree, schede in corso (`inCorso`, per la scelta della
  scheda), l'elenco delle Aree della barra (`gruppi`: tutte le Aree nel loro ordine, anche vuote,
  ognuna con le sue schede in corso e attive, segnate con `inCorso`; in fondo «Senza area», se ha
  schede), schede chiuse, ricorrenti.
- `GET /viste/aree?contesto=`: tutte le Aree nel loro ordine, anche vuote, ognuna con le sue schede
  non chiuse (stato, prossima azione, avanzamento, scadenza). In fondo «Senza area», se ha schede.
- `GET /viste/aree/:id`: la pagina di un'Area, nel contesto dell'Area. L'Area (con il contesto), le
  sue schede non chiuse come in `/viste/aree`, le sue attività aperte fuori dalle schede nei gruppi
  di Tutte le attività (`sciolte`), le sue schede chiuse. 404 se l'Area non c'è o è archiviata.
- `GET /schede/:id` (con i passi, l'avanzamento, la prossima azione e i giorni dei comandi),
  `GET /attivita/:id` (il dettaglio: l'attività, le schede e le Aree in cui spostarla, le scelte di
  Prima di tutto di oggi, `trasformabile`), `GET /aree`, `GET /persone`, `GET /modelli`
- Le viste che offrono «Domani» e «Scegli giorno…» rispondono anche con `oggi`, `domani`,
  `scorciatoie` e `ferie` del contesto, calcolati dal dominio.
- `GET /viste/inbox?contesto=`: le voci da smistare con la proposta risolta e l'ora dell'ultimo giro
  della posta della fonte del contesto. Dalla 0.10.0 anche `gruppi`: le voci come le mostra l'Inbox,
  quelle della stessa riunione insieme con la testata della riunione.
- 0.10.0: `GET /viste/barra` ha in ogni gruppo i progetti attivi con le loro schede (`progetti`), le
  schede fuori dai progetti (`schede`), `totale` e `aperto`. `GET /viste/aree` e `GET /viste/aree/:id`
  hanno i progetti (la pagina dell'Area anche `riunioni`, le ultime cinque, e `progettiChiusi`).
  `GET /viste/pannello` ha `riunioniNuove`. `GET /viste/tutte` accetta `progetto=`. `GET /schede/:id`
  ha `progetto`, `progetti` e `riunioni`. `GET /attivita/:id` ha `riunione` e `progetti`.
- `GET /viste/progetti/:id`: la pagina di un progetto, attivo o chiuso, nel suo contesto.
- `GET /viste/riunioni?contesto=&area=&progetto=&scheda=&persona=&serie=&q=`: la vista Riunioni,
  Elenco. `area=senza` tiene le riunioni senza Area. Dalla 0.10.1 le righe hanno `titoloCorto`, `temi`,
  `colore` (dell'Area) e `giorno`, raggruppate in `giorni`, e la risposta ha `aree` (i pulsanti, con il
  conteggio) e `contiPerArea` (gli stessi filtri tranne l'Area, il progetto e la scheda). La ricerca
  `q` usa l'indice di testo: ogni parola, anche a metà (`parola:*`), passa dal dizionario italiano di
  Postgres.
- `GET /viste/riunioni/per-area?contesto=&periodo=30|90|tutto&q=` (0.10.1): i riquadri della vista Per
  Area, già composti dal dominio.
- `GET /viste/riunioni/:id`: la pagina di una riunione, con le attività nate (anche fatte), le voci da
  smistare e quelle aperte della precedente. La prima lettura scrive `aperta_at`.
- `GET /serie?contesto=`: le serie di riunioni.

Scrittura:

- CRUD di aree, schede, attività, persone, ricorrenze, modelli.
- `POST /attivita/:id/fatta`, `/scarta`, `/riapri`, `/rinvia` (`{data}`), `/un-giorno`, `/delega`
  (`{persona, canale?, sollecitoIl?, tipo?}`: la persona si scrive per nome, e un nome nuovo la
  crea; `tipo` è `delega` o `risposta`, cioè «Metti in attesa…», e senza `tipo` una delega resta
  delega e un'attesa resta attesa),
  `/sollecitato`, `/ripresa-in-carico`. `fatta` e `scarta` rispondono `{proponiChiusura, scheda}`.
  `rinvia` su una delegata sposta il sollecito.
- `PATCH /persone/:id` (`{nome?, email?}`): nome e indirizzi di una persona.
- `GET /viste/tutte` accetta `filtro=mie` o `filtro=delegate`.
- `POST /attivita` accetta `posizione`: `prossima` (prima del primo passo aperto, per un'attività
  nuova per oggi) o `in-coda` («+ Aggiungi un passo», e un'attività nuova per un altro giorno o
  senza data). La sceglie il client con `posizioneNuovaAttivita` del dominio. Dalla 0.9.0, per la
  finestra del pulsante +, accetta anche `areaId` (per un'attività senza scheda), `scadenza`,
  `unGiorno: true` (nasce in Un giorno) e `persona` (nasce delegata oggi, con il sollecito
  predefinito e senza data pianificata). `unGiorno` e `persona` insieme: 400.
- Spostare una card nella Settimana usa le rotte che ci sono: `POST /attivita/:id/rinvia` (la data
  pianificata, o il sollecito di una delega; in avanti conta un rinvio) e `PATCH /attivita/:id`
  con `{pianificataIl: null}` (la card portata nel riquadro in basso).
- `POST /ricorrenze/:id/occorrenza` (0.9.0, `{il, data, fatta?}`): l'occorrenza prevista del giorno
  `il` nasce adesso al giorno `data` (portata più avanti conta un rinvio); con `fatta` nasce già fatta.
  A data fissa la ricorrenza passa alla data dopo `il`. 409 se `il` non è la prossima occorrenza, se
  c'è già un'occorrenza aperta o se la ricorrente non è attiva; 400 se `data` è passata.
- `POST /attivita/:id/trasforma-in-scheda` (`{titolo, area?, scadenza?, colore, passi}`): crea la
  scheda (sequenziale, attiva) e ci sposta l'attività come primo passo, con il primo dei `passi` come
  titolo. Gli altri passi entrano dopo, senza data. Risponde `{id}` della scheda. 409 per le
  attività non aperte e per le occorrenze delle ricorrenti (`motivoNonTrasformabile`);
  400 senza passi.
- `POST /viste/oggi/prima-di-tutto` (`{contesto, ids}`): l'elenco completo e ordinato delle scelte
  di oggi, da 0 a 3. Mettere, togliere e riordinare sono la stessa chiamata.
- `POST /aree` (`{contesto, nome}`: un nome già usato restituisce l'Area che c'è), `PATCH /aree/:id`
  (`{nome}`, 409 se un'altra Area ha lo stesso nome), `POST /aree/riordina` (`{contesto, ids}`).
  Un'Area si crea anche scrivendone il nome nel campo `area` di `POST /schede`, `PATCH /schede/:id`
  e `POST /attivita/:id/trasforma-in-scheda`.
- `POST /schede/:id/stato` (`{stato, riguardaIl?}`: `in_corso`, `attiva` o `un_giorno`), `/riordina`
  (`{ids}`, tutti i passi, cioè i task), `/chiudi` (409 se ci sono attività aperte), `/riapri`, `/ripresa`
  (`{testo}`, autore `tu`), `/scarta` (scarta le attività aperte e chiude: l'«Elimina» di Un giorno),
  `/salva-modello`
- `DELETE /schede/:id`: «Elimina…» della scheda. In una transazione cancella la scheda, le sue
  attività, i loro `collegamenti_posta`, e le voci di Inbox con
  `rientro_tipo`/`rientro_id` che puntano alla scheda o a una sua attività. Le voci di posta già
  smistate restano, con `attivita_id` vuoto, così la stessa mail rimane un doppione. Risponde
  `{ok, attivita}` con quante attività ha cancellato. 404 se la scheda non c'è. Nessuna migrazione:
  le chiavi esterne restano com'erano.
- `POST /attivita/:id/un-giorno` (`{riguardaIl?}`). `/riapri` riporta fra le aperte anche
  un'attività in un giorno, senza data.
- `POST /schede/da-modello` (`{modelloId, valori, area?, scadenza?, colore}`), `DELETE /modelli/:id`
- `GET /ricorrenze?contesto=`, `POST /ricorrenze`, `PATCH /ricorrenze/:id` (`attiva: false` la elimina)
- `POST /inbox/:id/accetta` (`{schedaId?, areaId?, progettoId?, nuovaScheda?, titolo?, pianificataIl?,
  scadenza?, unGiorno?}`: `schedaId: null` è «Senza scheda», `areaId` e `progettoId` valgono per
  un'attività senza scheda e per una scheda nuova, `unGiorno: true` è «Un giorno»). Dalla 0.12.8
  `nuovaScheda: {titolo, colore}` crea la scheda nella stessa transazione, nell'Area e nel progetto
  scelti (`progettoPer`: attivo e della stessa Area), e l'attività ci entra come primo passo, senza
  Area e progetto suoi. `progettoId` assente vuol dire, per una voce di una riunione, il progetto della
  riunione se l'Area è la sua; `null` vuol dire nessuno. Risponde `{attivitaId, creata}`: `creata`
  dice titolo, scheda (titolo, id, `schedaNuova`), Area, progetto, giorno e se è in Un giorno, e
  l'Inbox lo scrive nella riga dell'esito. `/scarta`;
- Elenchi della barra per i menu delle finestre (0.12.8, dominio `risposte.ts`): `progettiDellaBarra`
  (anche i progetti nelle cartelle), `schedeDellaBarra` (per Area, anche le schede dei progetti) e
  `quanteSchedeDellaBarra` (il conto per il colore a rotazione). Li usano «Aggiungi a un'attività…»,
  «Nuova attività» e «Trasforma in attività…»;
- `GET /attivita/:id` ha anche `mail`: i dati della voce di Inbox da cui è nata l'attività
  (mittente, data, oggetto, richiesta, riferimento, casella), per il riquadro «Dalla mail»;
  `POST /inbox/appunto` (`{contesto, testo, dispositivo}`)
- `GET /push/chiave`, `GET /push/iscrizioni`, `POST /push/iscrizione`, `DELETE /push/iscrizione`,
  `POST /push/prova`
- `PATCH /aree/:id` accetta anche `{colore}` (0.10.1), nella forma `#rrggbb`.
- Progetti (0.10.0): `POST /progetti` (`{contesto, areaId, nome}`, 409 se il nome c'è già
  nell'Area), `PATCH /progetti/:id` (`{nome}`), `POST /progetti/:id/chiudi` (409 con il motivo, detto
  con i numeri), `/riapri` (torna in fondo ai progetti dell'Area), `POST /aree/:id/progetti/riordina`
  (`{ids}`). `progettoId` in `POST/PATCH /schede`, `POST /schede/da-modello`, `POST/PATCH /attivita`
  (solo fuori dalle schede) e `POST/PATCH /ricorrenze`. Cambiando l'Area, il progetto resta solo se è
  della nuova Area. «Trasforma in scheda…» dà alla scheda nuova il progetto dell'attività (o della sua
  scheda), se resta nella stessa Area. Accettando una voce di Inbox di una riunione senza scheda,
  nell'Area della riunione, l'attività prende il progetto della riunione.
- Gerarchia (1° dicembre 2026, `routes/cartelle.ts`, `routes/trasformazioni.ts`):
  `POST /cartelle` (`{contesto, areaId, nome, progetti?}`, 409 se il nome c'è già nell'Area),
  `PATCH /cartelle/:id` (`{nome}`), `DELETE /cartelle/:id` (i progetti tornano nell'Area; risponde
  `{ok, progetti}`), `POST /aree/:id/cartelle/riordina` (`{ids}`). `POST /progetti` accetta
  `cartellaId` e `scadenza`; `PATCH /progetti/:id` accetta `{nome?, areaId?, cartellaId?, scadenza?}`:
  con un'altra Area il progetto passa con attività, task fuori dalle attività, ricorrenti, riunioni e
  serie (`spostaProgetto`), 409 se nella nuova Area c'è un progetto con lo stesso nome.
- Eliminazione di un'Area vuota (0.12.6, `routes/aree.ts`): `GET /aree/:id/contenuto` conta cartelle,
  progetti, attività non chiuse, task aperti, ricorrenti, riunioni, serie, attività chiuse e task
  chiusi (`contenutoArea`). `DELETE /aree/:id` rilegge le conte nella transazione e, se l'Area non è
  vuota, risponde 409 con il messaggio di `motivoAreaNonEliminabile` (dominio, `eliminaArea.ts`).
  Le attività chiuse e i task chiusi restano con `area_id` null (`on delete set null`). Risponde
  `{ok, attivitaChiuse, taskChiusi}`. Nella web app `FinestraEliminaArea` (`ui/aree/FinestreArea.tsx`).
  `POST /schede/:id/trasforma-in-progetto` (`{areaId?, cartellaId?, modo: 'attivita' | 'task'}`):
  `attivita` mette l'attività nel progetto nuovo, `task` ne fa task del progetto e la elimina.
  `POST /aree/:id/trasforma-in-progetto` (`{areaId, cartellaId?}`): il contenuto diretto dell'Area
  entra nel progetto nuovo, i progetti e le cartelle passano all'Area di destinazione (una cartella
  con lo stesso nome si unisce), l'Area si elimina. `POST /attivita/:id/trasforma-in-scheda` vuole
  ora `{colore, modalita?}` e lascia l'attività nuova nel posto del task; `titolo`, `passi` e `area`
  restano facoltativi. `PATCH /attivita/:id` sposta un task fuori dalla sua attività e gli dà Area e
  progetto nella stessa richiesta (`{schedaId: null, areaId, progettoId}`).
- Riunioni nelle cartelle (0.12.5): `GET /viste/cartelle/:id` (in `routes/cartelle.ts`, come
  `/viste/progetti/:id`) dà `vistaCartella`, 404 per una cartella che non c'è o di un'Area archiviata.
  `GET /viste/riunioni` accetta `cartella`. `PATCH /riunioni/:id` accetta `cartellaId`: con Area o
  progetto ma senza `cartellaId`, la cartella si toglie. Un progetto fuori dalla cartella o una
  cartella di un'altra Area rispondono 400. `POST /serie` accetta `cartellaId`. `DELETE /cartelle/:id`
  e il cambio di cartella di un progetto segnano modificate le riunioni toccate (`aggiornata_at`), così
  la copia sul Mac le riscrive. `POST /aree/:id/trasforma-in-progetto`: nel progetto nuovo entrano solo
  le riunioni e le serie dirette, senza cartella e senza progetto. Quelle di una cartella la seguono,
  e passano alla cartella con lo stesso nome quando la loro si unisce.
- Riunioni (0.10.0): `PATCH /riunioni/:id` (`{titolo?, data?, ora?, durataMin?, areaId?, progettoId?,
  schedaId?, serie?, partecipanti?}`: la serie per id o per nome, che la crea; i partecipanti per
  nome; dalla gerarchia `schedaId` serve solo a ricavare Area e progetto, e la riunione non tiene la
  scheda), `PUT /riunioni/:id/minuta` (`{html}`, pulito, segna `minuta_modificata`),
  `POST /riunioni/:id/minuta-inviata` (`{il}`, oppure `null` per annullare), `DELETE /riunioni/:id`,
  `POST /serie` (`{contesto, nome, areaId?, progettoId?}`).
- `PATCH /impostazioni`: tutti i valori, controllati (numeri nei loro limiti, l'ora dei solleciti
  come `09:00`, ferie come elenco di date).
- `GET /impostazioni/outlook` (`{generatoAt}`) e `POST /impostazioni/outlook/codice`
  (`{codice, generatoAt}`): il codice personale del componente per Outlook, che si vede solo nella
  risposta che lo genera.

Ingresso (solo service token):

- `GET /ingresso/riunioni` ha `modificata`; con `modificate_dal` (0.11.1) dà le riunioni create o
  modificate da allora con tutti i campi (`riunioniModificateDal` in `servizi/riunioni.ts`). Formato in
  `docs/api-ingresso.md`. `GET /persone` ha `breve` ed `esternaDagliIndirizzi`; `PATCH /persone/:id`
  accetta `nomeBreve` (vuoto o `null` torna a quello proposto) ed `esterno` (`null` torna a quello
  ricavato).
- `POST /ingresso/calendario` (0.10.5): la fotografia del calendario di Outlook (`fotografiaDa` e
  `applicaFotografia` in `apps/api/src/servizi/calendario.ts`). In una transazione con un advisory
  lock: scarta la fotografia se `generato` è più vecchio dell'ultima, cancella gli impegni che toccano
  la finestra `dal`–`al`, inserisce quelli ricevuti (upsert su fonte e id), aggiorna
  `sincronie_calendario`. `GET /ingresso/stato` ha `calendario`. Formato in `docs/api-ingresso.md`.
  Dalla 0.12.7 la transazione legge prima gli impegni con `tolto` e lo ricopia su quelli che arrivano
  ancora provvisori (`toltoDopoFotografia` del dominio).
- `GET /ingresso/calendario` (0.12.7): gli impegni che toccano i giorni di Roma `dal`–`al`
  (`impegniDeiGiorni` in `servizi/calendario.ts`). La query prende un giorno di margine per parte, poi
  decide il dominio (`toccaIGiorni`). Senza i tolti, al massimo 31 giorni (`GIORNI_LETTURA_CALENDARIO`),
  orari con lo scarto di Roma (`istanteConFuso` in `tempo.ts`).
- Impegni tolti dall'Agenda (0.12.7, `routes/impegni.ts`): `POST /impegni/togli` e `POST
  /impegni/rimetti` con `{id}` nel corpo, perché gli id di Outlook contengono «/», «+» e «=».
  `togli` risponde 409 se l'impegno non è provvisorio (`siPuoTogliere`), 404 se non c'è; toglierlo due
  volte tiene il primo istante. `GET /impegni/tolti` dà quelli non ancora finiti, per le Impostazioni.
  Sono rotte della persona: i service token non entrano. `impegniFra` (Agenda e fasce libere) salta i
  tolti.

- `POST /ingresso/posta`: una voce o un elenco. Idempotente su (fonte, message_id). Message-ID e
  thread si salvano in forma unica (`normalizzaMessageId`, `normalizzaThreadId` del dominio), come
  in `/ingresso/thread` e `/outlook/voce`.
- `POST /ingresso/thread`: eventi sui thread (`risposta_inviata`, `risposta_ricevuta` con
  mittente): chiude le voci da rispondere o segna "risposta arrivata" sulle deleghe (e attese)
  collegate.
- `POST /ingresso/claude`: le cose da fare che Claude trova in trascrizioni, note vocali e
  riunioni. Una voce o un elenco, con `contesto`, `chiave`, `richiesta` e i campi facoltativi della
  posta (`da`, `oggetto`, `data`, `tipo`, `proposta`, `riferimento`). Fonte `claude`, idempotente
  sulla chiave, non segna l'ora del giro.
- `POST /ingresso/ripresa`: `{scheda (id o titolo), testo}` da Claude; autore `claude`.
- `GET /ingresso/schede-in-corso`: per Claude, per sapere a quale scheda attribuire il lavoro.
- `GET /ingresso/schede`: le schede che lavorano e le Aree dei due contesti, per le proposte delle
  voci di `/ingresso/claude`. Dalla gerarchia la rotta si chiama anche `/ingresso/attivita`, con
  `attivita` (uguale a `schede`) e `cartelle`; `/ingresso/attivita-in-corso` è
  `/ingresso/schede-in-corso`; `proposta.attivita` e `attivita` in `/ingresso/ripresa` valgono come
  `scheda`. I nomi vecchi restano fino al 31 gennaio 2027 (`docs/api-ingresso.md`). Dalla 0.10.0 anche `progetti` e `serie`, e ogni scheda porta il suo
  progetto.
- `POST /ingresso/riunione` (0.10.0): una riunione con le sue cose da fare. Idempotente sulla chiave;
  Area, progetto e scheda per nome (non si creano, e `avvisi` lo dice); la serie per nome (si crea);
  resoconto e minuta puliti con `sanitize-html` e un elenco chiuso di tag (`apps/api/src/servizi/html.ts`).
  Le cose diventano voci di Claude con `riunione_id`. Con `importata: true` la riunione nasce già
  aperta e le cose si ignorano. Corpo fino a 5 MB. Rimandata con una `fonte`, la riunione prende la
  fonte nuova (0.10.3); senza, tiene la sua.
- `POST /ingresso/claude` accetta `riunione` (la chiave della riunione) su ogni voce.
- Riunioni nelle cartelle (0.12.5): `POST /ingresso/riunione` accetta `cartella`, per nome o id. La
  cartella si cerca nell'Area, o fra tutte se manca l'Area, e non si crea. `GET /ingresso/riunioni` dà `area`, `cartella` (quella
  effettiva) e `progetto`, anche con `modificate_dal`. Le serie di `GET /ingresso/attivita` danno
  `cartella`. `POST /ingresso/collocazione` (`collocazioneDaClaude` in `servizi/riunioni.ts`) sposta
  riunioni (per `chiave`) e serie (per `nome`, con `contesto` facoltativo) con le regole di
  `/ingresso/riunione`, in una transazione. Risponde con l'esito di ogni voce (`spostata` con Area,
  cartella e progetto, oppure `non_trovata`) e gli `avvisi`.
- `GET /ingresso/riunioni?contesto=&dal=` (0.10.0): chiave, titolo, data, ora, contesto e serie delle
  riunioni mandate.
- `GET /ingresso/esiti?fonte=&dal=` (0.10.0): per ogni voce di quella fonte arrivata dal giorno `dal`
  (a Roma), `messageId`, `arrivata`, `stato` e `motivo`. `POST /ingresso/posta` accetta `motivo`.

Documentare tutte le rotte di ingresso in `docs/api-ingresso.md` con esempi `curl` completi
(header `CF-Access-Client-Id` e `CF-Access-Client-Secret`).

Componente per Outlook (solo codice personale, fuori da Access; `docs/componente-outlook.md`):

- `GET /outlook/schede`: id, titolo, colore e stato delle schede in corso e attive del Lavoro,
  prima quelle in corso.
- `POST /outlook/voce`: la mail aperta in Outlook entra nell'Inbox del Lavoro, con le regole di
  `/ingresso/posta` e `fonte` fissa a `outlook`, senza segnare l'ora del giro. Risponde
  `{esito: 'creata' | 'riaperta', id}` oppure `{esito: 'doppione', id, stato}`. Una voce scartata
  torna da smistare con i dati nuovi (`riaperta`).

## Job

Dentro l'API, un ciclo ogni minuto con `pg_try_advisory_xact_lock`:

- **00:00 Roma**: rinvio notturno (dalla 0.10.4 toglie anche l'ora, vedi `senzaOra`); occorrenze
  delle ricorrenze dovute, senza ora; voci "riguarda il" in Inbox; dalla 0.10.5 la cancellazione
  degli impegni di Outlook finiti da più di 30 giorni (`togliImpegniVecchi`)
  (`apps/api/src/servizi/inbox.ts`, `riportaInInbox`).
  Il giro si prova ogni minuto e si fa una volta al giorno: la riga del giorno in `giri_notturni`
  dice che è fatto. Se l'API era ferma a mezzanotte, il giro parte appena si riaccende, e il rinvio
  conta comunque un solo rinvio per attività (`apps/api/src/job/giroNotturno.ts`).
- **ogni minuto**: solleciti di deleghe e attese (una notifica alle 9:00 dei giorni lavorativi con
  il riepilogo dei solleciti del giorno). Le notifiche dei corsi sono state tolte nella 0.9.0. Il
  giro delle notifiche (`apps/api/src/servizi/notifiche.ts`) ha il suo advisory lock, diverso da
  quello del rinvio.
- Ogni notifica inviata si registra in `notifiche_inviate` con una chiave, così un riavvio non la
  ripete.

## Notifiche

- **Web Push** con chiavi VAPID (libreria `web-push`). Su iPhone funzionano solo con la PWA
  aggiunta alla schermata Home (iOS 16.4+), e il permesso va chiesto da un gesto dell'utente
  (pulsante "Attiva notifiche" nelle impostazioni). Sul Mac funzionano con la PWA nel Dock.
- Le notifiche non hanno pulsanti d'azione (non supportati su Safari): toccarle apre l'app sulla
  vista giusta (`data.url`).
- Iscrizioni multiple (Mac e iPhone): si notifica su tutte.

## Web (`apps/web`)

- React + Vite. Ogni vista carica i suoi dati con `useDati` (`apps/web/src/dati.tsx`). Dopo una
  modifica `aggiorna()` fa ricaricare tutte le viste montate, compresa la barra laterale. La casella
  «fatta» risponde subito e torna allo stato vero quando arrivano i dati. L'errore di una modifica
  va nella banda in cima alla vista. Router semplice: Oggi, Domani, Settimana, Tutte, In attesa,
  Inbox, Revisione, Scheda (`/scheda/:id?attivita=`), Impostazioni.
- I test di montaggio usano un'API finta in memoria (`apps/web/src/test/apiFinta.ts`) che calcola
  le viste con le stesse funzioni del dominio usate dal server.
- Gerarchia (1° dicembre 2026): `ui/comuni/Percorso.tsx` ha `Briciole` (il percorso in testa),
  `EtichettaPercorso` (l'etichetta compatta delle righe), `TestaLivello` (percorso, tipo, titolo, riga
  sotto e comandi delle pagine di Area, progetto e attività) e `SceltaDove` (il menu «Dove», con le
  Aree come gruppi e il rientro per livello). `ui/aree/FinestreArea.tsx` ha le finestre dell'Area e
  delle cartelle, `ui/aree/FinestreTrasforma.tsx` quelle delle trasformazioni. «+ Nuovo task» nelle
  pagine manda l'evento `varde:nuovo-task`, che apre la finestra del pulsante + con il posto della
  pagina.
- Riunioni nelle cartelle (0.12.5): `ui/cartelle/Cartella.tsx` è la pagina della cartella
  (`/cartelle/:id`, rotta `cartella` in `navigazione.ts` con `percorsoCartella` e `apriCartella`). Usa
  `TestaLivello`, `RiquadroProgetto` e `ProgettiChiusi` di `ui/viste/Area.tsx`, `SezioneRiunioni`
  stretta, `FinestraNuovoProgetto` (con `cartellaIniziale`), `FinestraRinominaCartella` e
  `FinestraEliminaCartella` (con `riunioni` e `onEliminata`). In `ElencoSchede.tsx` la riga della
  cartella è come quella del progetto. In `Percorso.tsx` il pezzo della cartella porta alla sua
  pagina. `FinestraModificaRiunione` usa `SceltaDove` con `scelte.dove`. La pagina Riunioni tiene nell'indirizzo
  anche il filtro `cartella`. Test di montaggio in `ui/cartelle/cartella.render.test.tsx`.
- I test dell'API sul database usano `varde_test`, accanto al database di sviluppo, e lo svuotano a
  ogni prova: i dati di sviluppo non si toccano.
- **PWA**: manifest (nome, icone, `display: standalone`, colore teal), service worker con cache
  dell'interfaccia e le notifiche (`push`, `notificationclick`). Le mutazioni fatte offline si
  accodano in `localStorage` (`apps/web/src/coda.ts`, chiave `varde-coda`) e si inviano al ritorno
  della rete: all'avvio, all'evento `online` e quando l'app torna in primo piano. Le risposte delle
  viste (`/viste/*`, `/schede/*`) si conservano in `localStorage` (prefisso `varde-dati:`): senza
  rete la vista mostra l'ultima.
- Layout responsivo: barra laterale sul Mac, barra in basso sull'iPhone (sotto i 700 px). Lo decide
  il CSS, non il codice.
- Router minimo sulla History API, con indirizzi veri (`/`, `/domani`, `/settimana`, `/inbox`,
  `/tutte`, `/in-attesa`, `/riunioni`, `/un-giorno`, `/revisione`, `/in-corso`, `/altro`, e le pagine
  `/scheda/:id`, `/area/:id`, `/cartelle/:id` dalla 0.12.5, `/progetti/:id`, `/riunioni/:id`). Dalla 0.10.1 `/riunioni` e
  `/riunioni/:id` sono la stessa pagina, che tiene nell'indirizzo la vista (`vista=area`), i filtri
  (`area`, `cartella`, `progetto`, `scheda`, `serie`, `persona`, `q`), il periodo e la riunione aperta: un clic su
  una riga aggiunge un passo alla cronologia, filtri e frecce ↑ ↓ lo sostituiscono. La vista scelta si
  ricorda nella memoria del browser (`varde-vista-riunioni`). Sotto i 1100 px il dettaglio è fisso a
  tutto schermo sopra l'elenco, che resta montato e non perde lo scorrimento.
- Resoconto e minuta arrivano già puliti dal server e si mostrano con `dangerouslySetInnerHTML`. La
  minuta si modifica in un elemento `contentEditable` con `document.execCommand` (grassetto, elenchi,
  titoli), e il server la ripulisce. «Copia per la mail» scrive negli appunti un `ClipboardItem` con
  `text/html` e `text/plain`; dove `ClipboardItem` non c'è, solo il testo. nginx e il service worker rimandano ogni
  indirizzo a `index.html`.
- Il contesto attivo sta nella memoria del browser (`localStorage`, chiave `varde-contesto`): è per
  dispositivo. Il tema per ora segue il sistema.
- Il pulsante + (`apps/web/src/ui/nuova/NuovaAttivita.tsx`) sta nel guscio, in ogni schermata, e
  apre la finestra «Nuova attività». Il tasto `n` lo apre, quando il fuoco non è in un campo e non
  c'è un'altra finestra aperta (0.9.0, dalla specifica). Dalla 0.10.2 la finestra manda anche le
  `note` a `POST /attivita`, che le accettava già. Le altre scorciatoie da tastiera sul Mac
  (`t` domani, `g` scegli giorno, spazio fatta) sono ancora da confermare con Fabrizio.
- **Trascinamento**: in Oggi (Prima di tutto e le prossime azioni del pannello) quello nativo di
  HTML5, solo sul Mac. Nella Settimana `@dnd-kit/core` (6.3.1), perché il trascinamento nativo non
  funziona col tocco di Safari su iPhone: `MouseSensor` (parte dopo 6 px, così un clic apre il
  dettaglio) e `TouchSensor` (parte dopo una pressione di 350 ms, così si scorre). La destinazione è
  la colonna sotto il puntatore (`pointerWithin`); le colonne si rimisurano durante il trascinamento
  (`MeasuringStrategy.Always`), perché sull'iPhone la Settimana scorre di lato mentre si trascina. Lo
  spostamento si vede subito e i dati nuovi lo confermano; se il server rifiuta, la card torna al suo
  posto e la banda dice perché. La decisione del rilascio è una funzione pura (`decidiRilascio`), con
  i suoi test.
- **Agenda** (0.10.4, `apps/web/src/ui/agenda/`): il selettore Elenco | Agenda per ciascuna delle tre
  viste (`varde-modo-oggi`, `varde-modo-domani`, `varde-modo-settimana`) e il filtro Lavoro |
  Personale | Entrambi per contesto della barra (`varde-agenda-lavoro`, `varde-agenda-personale`),
  nella memoria del browser. La griglia è alta 72 px l'ora (`PX_MINUTO` = 1,2). Il trascinamento usa
  `@dnd-kit/core` come la Settimana. Il punto di rilascio si calcola dal puntatore (ascoltato con
  `pointermove` e `touchmove` mentre si trascina) e dal bordo della colonna sotto di lui
  (`data-colonna`), e per un blocco dalla distanza fra il puntatore e il suo bordo alto: così vale
  anche se la pagina scorre. La decisione è una funzione pura (`decidiRilascioAgenda` in
  `rilascio.ts`). Il bordo in basso di un blocco si tira con i pointer event, catturati sulla
  maniglia. Ogni spostamento passa da `PATCH /attivita/:id` con `data`, `ora`, `durataMin`. Un
  blocco portato fra quelle senza ora manda `ora: null`. I blocchi rimasti dopo il filtro si riaffiancano nella
  web app con `affianca`. Sull'iPhone (`useTelefono`, sotto i 700 px) la Settimana resta a elenco.
  Dalla 0.10.5 gli impegni di Outlook (`Impegni.tsx`) sono pulsanti sotto i blocchi delle attività;
  il loro riquadro è un elemento `position: fixed` accanto al blocco (sull'iPhone in basso), che si
  chiude con Esc o con un clic fuori. Lo stato del calendario si ricalcola ogni minuto con
  `calendarioVecchio`. Dalla 0.12.7 il riquadro di un impegno provvisorio ha «Togli dall'Agenda…»: la
  conferma (`FinestraTogliImpegno`) la apre l'Agenda al posto del riquadro, perché il riquadro si
  chiude al primo clic fuori. In Impostazioni la sezione `ImpegniTolti` ha «Rimetti».
- Componenti comuni come in Fjorden: `Finestra`, `useConferma`, `useRichiesta`, `Campo`.
- **Pannello di Outlook**: una seconda build (`vite.outlook.config.ts`, `npm run build` le fa
  entrambe) con pagina `outlook/pannello.html` e codice in `src/outlook/`. Usa `styles.css` dell'app
  più `src/outlook/pannello.css`, e tutti i suoi file stanno sotto `/outlook/`, fuori da Access.
  Office.js arriva dalla CDN di Microsoft. Manifest e icone sono in `public/outlook/`. Il service
  worker lascia stare `/outlook/`, nginx lo serve senza rimando a `index.html`. In sviluppo:
  `npm run dev:outlook --workspace apps/web` (porta 5175, proxy `/api` come l'app).

## Configurazione

`apps/api/.env.example`: `PORT` (3002), `DATABASE_URL`, `UTENTE_EMAIL`, `ACCESS_TEAM_DOMAIN`,
`ACCESS_AUD`, `SERVICE_TOKEN_IDS`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`,
`AUTH_DEV_BYPASS`, `DEV_UTENTE_EMAIL`, `FUSO=Europe/Rome`. Le variabili VAPID sono facoltative: senza,
l'API genera le chiavi e le conserva nel database.

In sviluppo le porte sono diverse da quelle di Fjorden, così i due progetti girano insieme:
Postgres 5433, API 3002, web 5174.

## Integrazioni fuori dal repo

Si fanno nel progetto Claude di analisi, non qui, ma il repo deve renderle possibili:

- **Skill del giro della posta**: aggiungere la chiamata a `/ingresso/posta` e a `/ingresso/thread`.
  Il `messageId` è `internetMessageId` del `.meta.json` (o l'intestazione `Message-ID` del file
  `.eml`), mai l'id interno di Outlook o il nome del file: così le mail mandate col pulsante di
  Outlook non entrano due volte. Il `threadId` è il `conversationId`.
- **Skill `aggiorna-todo`**: il testo è in `docs/skill-aggiorna-todo.md`, con le rotte reali.
- **Istruzioni globali di Claude** e **CLAUDE.md di Fjorden**: una riga che chiede di aggiornare il
  punto di ripresa.
