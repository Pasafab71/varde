# Piano di lavoro

Si lavora una fase alla volta. A fine fase: test verdi, deploy, Fabrizio prova sull'app vera e
conferma prima di passare alla successiva. Ogni fase che va in produzione incrementa la versione
con le sue note.

L'interfaccia di ogni vista segue la bozza in `docs/bozza-interfaccia/` (vedi il README della
cartella): struttura, testi, ordine delle sezioni e comandi vanno riprodotti fedelmente, con i
token del `design.md` al posto dei colori scritti a mano nella bozza.

## Fase 0 · Fondamenta

- Monorepo npm workspaces (`packages/dominio`, `apps/api`, `apps/web`), TypeScript, Vitest,
  `docker-compose.yml` con Postgres per lo sviluppo.
- `design.md` adattato da `../Gantt-planner/design.md` (vedi CLAUDE.md, Front-end) e `styles.css`
  con i token, temi chiaro e scuro, Plus Jakarta Sans self-hosted.
- Auth Cloudflare Access (persona e service token) con bypass di sviluppo.
- Versione, note di versione e relativo test.
- Guscio della web app: barra laterale con interruttore Lavoro/Personale e voci di navigazione,
  barra in basso su iPhone, numero di versione.
- PWA installabile: manifest, icone, service worker minimo.
- Dockerfile di web e API, pronti per Coolify.
- `README.md` con comandi e, per Fabrizio, l'elenco **esatto** dei passi manuali: nuovo repo
  GitHub, applicazione su Coolify, Postgres, variabili d'ambiente, sottodominio, applicazione
  Cloudflare Access con durata della sessione lunga, service token.

Accettazione: l'app si installa su Mac (Aggiungi al Dock) e su iPhone (Aggiungi a schermata
Home), si apre dietro Access senza chiedere di nuovo il login a ogni apertura, mostra il guscio e la
versione.

Stato: chiusa il 17 novembre 2026, versione 0.1.0 in produzione.

## Fase 1 · Schede, attività e Oggi

- Dominio: calendario e festivi, `oggi`, rinvio notturno, rinvio manuale, prossima azione,
  avanzamento, proposta di chiusura, gruppi di urgenza, sezioni di Oggi. Test completi.
- DB e API: aree, schede, attività.
- Viste: **Oggi** (senza striscia In corso, deleghe e ricorrenti, che arrivano dopo), **Tutte le
  attività**, **Scheda** (senza dettaglio delega), barra laterale con schede per Area.
- Aggiunta rapida, casella fatta, Domani, Scegli giorno… (finestra con scorciatoie, calendario,
  scadenza evidenziata), Prima di tutto (massimo 3), riordino dei passi, sequenziale/parallela,
  colore, proposta di chiusura.
- Job delle 00:00.

Accettazione: Fabrizio crea "Offerta Nimbo" con i suoi passi e la usa per una giornata; a
mezzanotte le attività aperte passano a domani con il contatore aumentato.

Stato: chiusa il 17 novembre 2026, versione 0.2.0 in produzione e provata da Fabrizio.

## Fase 2 · Delega e In attesa

- Persone (elenco che cresce da solo), delega con canale e sollecito predefinito a 3 giorni
  lavorativi, Solleciti in Oggi, vista **In attesa** con i tre raggruppamenti, comandi Sollecitato
  e Ripresa in carico, dettaglio delega nella Scheda.

Stato: fatta il 17 novembre 2026 (versione 0.3.0). Le regole di dettaglio sono nell'analisi
funzionale, sotto «Delega».

## Fase 3 · In corso, ripresa e Un giorno

- Stati della scheda, **striscia In corso** (completa in Oggi, compatta nelle altre viste), punto
  di ripresa con autore e ora, scheda ferma, avviso oltre 6.
- Un giorno per schede e attività, "riguarda il" che rientra in Inbox (l'Inbox arriva in Fase 5:
  fino ad allora la voce compare in Oggi).
- Vista **Revisione settimanale**.

Stato: fatta il 17 novembre 2026 (versione 0.4.0). «Riguarda il» riporta la voce in Inbox con la
Fase 5, fatta nella stessa notte: il passo intermedio in Oggi non è servito.

## Fase 4 · Ricorrenti e modelli

- Ricorrenze a data fissa e dal completamento, sezione Ricorrenti in Oggi, gruppo Ricorrenti nella
  barra laterale.
- Modelli di scheda: salva come modello, crea da modello con segnaposto.

Stato: fatta il 17 novembre 2026 (versione 0.5.0).

## Fase 5 · Inbox e ingresso

- Vista **Inbox** con appunto veloce, voci con richiesta testuale, proposta e comandi.
- API di ingresso `/ingresso/posta`, `/ingresso/thread`, `/ingresso/ripresa`,
  `/ingresso/schede-in-corso`, idempotenti, solo service token.
- `docs/api-ingresso.md` con esempi `curl`.
- `docs/skill-aggiorna-todo.md`: testo della skill per Claude, con le rotte reali.
- Script `scripts/prova-ingresso.sh` che manda una voce d'esempio.

Accettazione: con lo script, una voce compare in Inbox; rimandandola non si duplica; un evento
`risposta_ricevuta` sul thread segna "risposta arrivata" sulla delega collegata.

Stato: fatta il 18 novembre 2026 (versione 0.6.0). I tre punti dell'accettazione sono provati dai
test dell'API (`apps/api/src/routes/fase5.test.ts`) e lo script è stato provato sull'API di
sviluppo. Resta da provarlo sulla produzione con il service token.

## Fase 6 · Notifiche e corsi

- Web Push (VAPID, iscrizione da pulsante, più dispositivi).
- Scheda di tipo corso, card dei corsi nella striscia, comandi Lezione avviata, Finita e avviata
  la successiva, Ancora 5′/10′, Pausa corsi, coda dei corsi.
- Job delle notifiche: avvio delle 8:30, controllo lezione, inattività, riepilogo dei solleciti
  delle 9:00. Finestra, festivi, ferie, pausa.
- Impostazioni modificabili per tutti i valori.

Accettazione: una giornata di prova reale con i corsi; Fabrizio dice cosa cambiare.

Stato: fatta il 18 novembre 2026 (versione 0.7.0). La giornata di prova reale dei corsi non c'è
stata: il 26 novembre 2026 Fabrizio ha deciso di togliere i corsi (Fase 8).

## Fase 7 · iPhone e offline

- Rifinitura delle schermate iPhone (Oggi, **In corso** con la card dei corsi in cima, Inbox, In
  attesa, Altro), scorrimento a sinistra per rinviare, pulsante + fluttuante.
- Coda delle modifiche fatte offline.
- Tema scuro verificato su tutte le viste.

Stato: fatta il 18 novembre 2026 (versione 0.8.0). Il tema scuro è verificato con lo script di
contrasto (tutte le coppie dei due temi) e a vista su tutte le viste, al Mac e a larghezza di
telefono.

## Fase 8 · Oggi, Domani, Settimana e pulsante +

Dalla specifica del 26 novembre 2026 (`docs/specifica-viste-oggi-domani-settimana.md`).

- Oggi su due colonne: a destra il pannello con In attesa (tutte le deleghe e le attese aperte, per
  sollecito) e le Prossime azioni senza data, con «Oggi», «…» e il trascinamento in Da fare oggi e
  in Prima di tutto.
- Vista Domani: In scadenza domani, Solleciti, Pianificate (con le ricorrenti previste), «Anticipa a
  oggi», lo stesso pannello con «Domani».
- Vista Settimana: sette colonne da oggi, giorni non lavorativi vuoti stretti nel Lavoro,
  trascinamento con il mouse e col tocco (`@dnd-kit/core`), riquadro in basso delle prossime azioni.
- Selettore Oggi | Domani | Settimana, voci Domani (con il numero) e Settimana nella barra laterale.
- Pulsante + verde in ogni schermata, tasto N, finestra «Nuova attività» con Area, scheda, quando,
  scadenza e delega (dalla 0.10.2 anche le note). Sostituisce l'aggiunta rapida di Oggi e il + dell'iPhone.
- Corsi tolti del tutto: card, comandi, impostazioni, notifiche, rotte, dati (migrazione 0011).

Accettazione: i nove criteri della specifica. Tre scelte sono state fatte con Fabrizio il 26
novembre 2026: nelle schede parallele tutti i task senza data sono prossime azioni; nel Lavoro, di
venerdì, Domani è lunedì; il pulsante + è verde, come token.

Stato: fatta il 26 novembre 2026 (versione 0.9.0). I test di dominio coprono collocazione per
giorno, prossime azioni, occorrenze previste, rinvii e larghezza delle colonne; il trascinamento è
provato nel browser con il mouse e con il tocco. Da provare sull'app vera, Mac e iPhone.

## Fase 9 · Progetti, riunioni e posta ridotta

Dalla specifica del 27 novembre 2026 (`docs/specifica-progetti-riunioni.md`, mockup in
`docs/bozza-interfaccia/progetti-riunioni/`). Fabrizio spegne WorkHub e porta in Varde quello che gli
serve.

- Progetti, un livello facoltativo fra Area e scheda: barra laterale ad albero Area › Progetto ›
  schede, vista Aree e pagina dell'Area con i progetti, pagina del progetto, chiusura a mano solo con
  niente di aperto dentro, campo Progetto nelle finestre di scheda, attività senza scheda e
  ricorrente, menu Scheda raggruppato in «Nuova attività», filtro «Area o progetto» in Tutte.
- Riunioni con resoconto, minuta, partecipanti e serie: vista Riunioni con ricerca e filtri, pagina
  della riunione con Resoconto, Minuta (copia per la mail, inviata, modifica sul posto) e Cose da
  fare, sezioni Riunioni nelle pagine di Area, progetto e scheda, riquadro «Riunioni nuove» in Oggi.
- Inbox raggruppata per riunione; riquadro «Dalla riunione» nel dettaglio dell'attività.
- Ingresso: `POST /ingresso/riunione`, `GET /ingresso/riunioni`, `GET /ingresso/esiti`, il motivo
  delle voci della posta, `riunione` in `/ingresso/claude`, progetti e serie in `GET /ingresso/schede`.
- Migrazione `0012_progetti_e_riunioni.sql`, solo additiva.

Accettazione: i dodici criteri della specifica. I criteri dall'1 all'11 sono provati dai test
dell'API (`apps/api/src/routes/fase9.test.ts`), del dominio (`progetti.test.ts`, `riunioni.test.ts`) e
di montaggio (`fase9.render.test.tsx`). Le schermate sono state guardate nel browser, Mac e iPhone,
in chiaro e in scuro. Resta da provare sull'app vera il criterio 6 (la minuta incollata in Outlook per
Mac e in Outlook sul web) e il 12 sull'iPhone vero.

Decisioni prese durante lo sviluppo, scritte nell'analisi funzionale: dalla pagina di un progetto
un'attività senza scheda nasce nel progetto; un'attività creata senza scheda da una voce di una
riunione, nell'Area della riunione, nasce nel progetto della riunione; in Tutte le attività il filtro
«Area o progetto» e Solo mie o Solo in attesa si combinano.

Stato: fatta il 27 novembre 2026 (versione 0.10.0).

Lo stesso giorno, dalla specifica `docs/specifica-riunioni-viste.md` (bozza `riunioni-v2.html`), la
pagina Riunioni rifatta con due viste, Elenco (elenco e lettura affiancati, filtri a pulsanti per
Area, righe per giorno con titolo corto e temi) e Per Area (un riquadro per Area). Le Aree hanno un
colore (migrazione `0013_colore_aree.sql`). Versione 0.10.1. I criteri dall'1 al 7 sono provati dai
test di dominio (`riunioni.test.ts`), dell'API (`riunioni-viste.test.ts`) e di montaggio
(`riunioni.render.test.tsx`), e le due viste sono state guardate nel browser, Mac, 900 px e iPhone, in
chiaro e in scuro. Resta da provare con le 111 riunioni vere.

Il 30 novembre 2026, dalle aggiunte del 28 novembre alla stessa specifica, la 0.10.3: le voci ancora
da smistare si smistano dalla scheda Cose da fare della riunione, con i comandi dell'Inbox (la voce è
un componente comune, `apps/web/src/ui/inbox/Voce.tsx`), e la fonte `teams` per le trascrizioni di
Teams (migrazione `0014_fonte_teams.sql`). Il criterio di accettazione è provato dai test dell'API e
di montaggio (`riunioni-viste.test.ts`, `riunioni.render.test.tsx`).

## Fase 10 · Agenda e impegni di Outlook

Dalla specifica del 30 novembre 2026 (`docs/specifica-calendario-outlook.md`, mockup
`docs/bozza-interfaccia/agenda-calendario.html`, approvato da Fabrizio il 1° dicembre 2026). Due parti,
in quest'ordine.

**Prima parte, la vista Agenda (0.10.4).**

- Orario delle attività: `ora` e `durata_min` (migrazione `0015_orario_attivita.sql`, additiva),
  campo Ora e Durata nel dettaglio e nella finestra Nuova attività, l'ora prima del titolo nelle viste
  a elenco, il rinvio notturno che toglie l'ora.
- Selettore Elenco | Agenda in Oggi, Domani e Settimana, ricordato per vista; filtro Lavoro |
  Personale | Entrambi; griglia oraria, Da collocare, fascia Senza orario; trascinamento, spostamento,
  allungamento; fasce libere; orario di lavoro in Impostazioni.
- `GET /viste/agenda`, e `PATCH /attivita/:id` con `data`, `ora`, `durataMin`.

Accettazione: i criteri 1–4 della specifica e la parte del 12 sulle fasce libere e sul rinvio. Li
provano i test del dominio (`agenda.test.ts`), dell'API (`agenda.test.ts`) e di montaggio
(`agenda.render.test.tsx`, Oggi e Settimana in Agenda). Il trascinamento vero (collocare, spostare,
allungare, riportare fra quelle senza ora, di lato nella Settimana) è stato provato nel browser con il
mouse; le schermate sono state guardate sul Mac e sull'iPhone, in chiaro e in scuro.

Decisioni prese durante lo sviluppo, scritte nell'analisi funzionale (sezione Agenda): l'ora vale per
il giorno dell'attività, anche per il sollecito di una delega; ogni comando che cambia il giorno toglie
l'ora, tranne il trascinamento nell'Agenda e il campo Pianificata del dettaglio; il filtro si ricorda
per contesto della barra; in Oggi le fasce libere partono da adesso; nei giorni di ferie niente fasce
libere; un'attività fatta esce dalla griglia.

Stato: prima parte fatta il 1° dicembre 2026 (versione 0.10.4).

**Seconda parte, gli impegni di Outlook (0.10.5).**

- `POST /ingresso/calendario` con le fotografie dello script del Mac, tabelle `impegni_calendario` e
  `sincronie_calendario` (migrazione `0016_impegni_calendario.sql`, additiva), `calendario` in
  `GET /ingresso/stato`, cancellazione notturna degli impegni passati da più di 30 giorni.
- Nell'Agenda: impegni grigi in sola lettura (provvisori tratteggiati, fuori sede e altrove con
  l'etichetta, personali caldi), fascia «Tutto il giorno», riquadro del dettaglio, attività sopra un
  impegno con il bordo arancio e «si sovrappone a…», stato del calendario con l'avviso dopo 2 ore,
  fasce libere che contano gli impegni.

Accettazione: i criteri 5–11 e 13 della specifica, e il 12 per le fasce libere con gli impegni. Li
provano i test del dominio (`impegni.test.ts`), dell'API (`calendario.test.ts`) e di montaggio
(`agenda.render.test.tsx`, Oggi e Settimana con impegni e attività). Una fotografia con gli impegni
del mockup è stata mandata all'API di prova e guardata nel browser, Mac e iPhone, in chiaro e in
scuro. Lo script del Mac (`~/Varde-accesso/calendario-varde.sh`) è stato letto: il formato combacia.
Manda il nome dell'organizzatore, e Varde lo accetta.

Decisioni prese durante lo sviluppo, scritte nell'analisi funzionale: un impegno di tutto il giorno
«altrove» non toglie le fasce libere; il calendario è vecchio dopo 2 ore dal momento della fotografia
(`generato`); lo stato provvisorio si legge «in forse, o non hai ancora risposto», perché Outlook non
distingue i due casi; l'organizzatore si riconosce anche per nome.

Stato: seconda parte fatta il 1° dicembre 2026 (versione 0.10.5). Resta da vedere con gli impegni veri
in produzione, appena lo script del Mac manda la prima fotografia.

Le due parti sono andate in produzione come 0.10.4 e 0.10.5. Lo stesso giorno Fabrizio ha scelto di
chiamare il lavoro 0.11.0: le note delle due versioni sono diventate la voce della 0.11.0.

## Modifiche alle Riunioni (0.11.1)

Dalle decisioni del 1° dicembre 2026 (`docs/modifiche-riunioni.md`, parte «Varde»). Le parti della
skill note-vocali e i lavori da fare una volta sola sulle riunioni esistenti stanno fuori dal repo.

- Elenco: sotto il titolo la riga dei partecipanti con i nomi brevi, seguita da «nuova» e «minuta da
  inviare»; niente riga dei temi.
- Persone: nome breve ed esterna (migrazione `0017_persone_riunioni.sql`, additiva), proposti finché
  non si correggono dalle Impostazioni.
- «Modifica…» della riunione: partecipanti come elenco, con completamento, aggiunta, riordino e
  rimozione.
- Dettaglio: schede Minuta (si apre qui), Resoconto, Cose da fare; niente «Copia il percorso della
  trascrizione».
- «minuta da inviare» solo con almeno un partecipante esterno.
- `GET /ingresso/riunioni?modificate_dal=` per la copia dei resoconti sul Mac, e `modificata` in ogni
  riunione.

Accettazione: test del dominio (`persone.test.ts`), dell'API (`riunioni-persone.test.ts`) e di
montaggio (`riunioni.render.test.tsx`, `fase9.render.test.tsx`).

Decisioni prese durante lo sviluppo, scritte nell'analisi funzionale (Riunione): come si ricavano
esterna e nome breve proposti, come si riconosce Fabrizio, come si scrivono i parlanti da riconoscere
insieme alle persone note, e la riga senza scheda e serie.

Stato: fatta il 1° dicembre 2026 (versione 0.11.1).


## Fase 11 · Gerarchia Area › Cartella › Progetto › Attività › Task (0.12.0)

Dalla decisione del 1° dicembre 2026 (`docs/specifica-gerarchia.md`, bozza
`docs/bozza-interfaccia/gestione-livelli/gestione-livelli.html`).

- Dati: tabella `cartelle`, `cartella_id` e `scadenza` nei progetti, riunioni spostate dalle schede
  al loro progetto o alla loro Area (migrazione `0018_gerarchia.sql`, additiva).
- Barra laterale ad albero con le cartelle; numero dell'Area con attività e task aperti fuori dalle
  attività.
- Percorso in testa alle pagine di Area, progetto, attività e riunione; etichetta compatta Area ›
  Progetto › Attività in ogni riga di task, attività e riunione.
- Pagine di Area, progetto e attività come nella bozza; il dettaglio del task fa da pagina del task,
  con «Dove» e «Sposta…».
- Finestra «Nuovo task» con il campo «Dove».
- Trasformazioni: attività in progetto, task in attività, Area in progetto di un'altra Area, progetto
  in un'altra Area.
- Testi dell'interfaccia: «scheda» diventa «attività», «attività» diventa «task».
- API di ingresso: nomi nuovi accanto ai vecchi, che restano fino al 31 gennaio 2027.

Accettazione: test del dominio (`percorso.test.ts`), dell'API (`gerarchia.test.ts`, anche la
migrazione delle riunioni) e di montaggio (pagine di Area e progetto, finestre, Nuovo task); `npm run
contrasto` e `npm run gesti` puliti.

Decisioni prese durante lo sviluppo, scritte nell'analisi funzionale (sezione «Gerarchia»): il numero
dell'Area, le sezioni Riunioni e Attività chiuse che restano nella pagina dell'Area, il dettaglio che
fa da pagina del task, «Trasforma in progetto di…» dentro «Modifica…» dell'Area, che cosa succede ai
progetti e alle cartelle di un'Area trasformata, e le riunioni che non passano più dall'attività al
progetto.

Stato: fatta il 1° dicembre 2026. È andata in produzione come 0.11.2. Lo stesso giorno Fabrizio ha
scelto di chiamare il lavoro 0.12.0: la voce della 0.11.2 è diventata la voce della 0.12.0.

## Fase 12 · Riunioni nelle cartelle (0.12.5)

Dalla decisione di Fabrizio del 1° dicembre 2026 (`docs/modifica-riunioni-cartella.md`). Una riunione,
o una serie, si lega a uno fra Area, cartella e progetto.

- Dati: `cartella_id` in `riunioni` e in `serie_riunioni`, con `on delete set null` (migrazione
  `0019_riunioni_cartelle.sql`, additiva). La colonna è piena solo senza progetto: con un progetto la
  cartella si ricava dal progetto.
- Dominio: la collocazione con la cartella, il percorso e l'etichetta compatta (la cartella si toglie
  solo se dopo c'è un progetto), la pagina della cartella (`vistaCartella`) e il menu ad albero delle
  riunioni (`alberoCollocazione`).
- Pagina della cartella (`/cartelle/:id`), come quella del progetto: progetti attivi e chiusi a
  sinistra, riunioni della cartella e dei suoi progetti a destra. Si apre dalla barra laterale, dalla
  pagina dell'Area e dal percorso.
- «Modifica…» della riunione con un solo menu ad albero, «Dove».
- Trasformazioni: un'Area che diventa progetto porta le riunioni di una cartella con la cartella.
- API di ingresso: `cartella` in `POST /ingresso/riunione`, in `GET /ingresso/riunioni` e nelle serie
  di `GET /ingresso/attivita`.
- API di ingresso: la rotta nuova `POST /ingresso/collocazione`, per spostare le riunioni già in Varde.

Criteri di accettazione (dalla specifica):

1. Una riunione mandata con `area: "Alfa", cartella: "Progetto Gaia"` compare nella pagina della
   cartella e nella pagina dell'Area Alfa, con l'etichetta Alfa › Progetto Gaia.
2. Una riunione del progetto Fase 3 compare nella pagina del progetto, in quella della cartella
   Progetto Gaia e in quella dell'Area.
3. Rimandata con la stessa chiave e una cartella diversa, la riunione si sposta.
4. Eliminata la cartella, la riunione resta nell'Area.
5. Test dell'API eseguiti tutti, test di montaggio della pagina della cartella con le riunioni.

Accettazione: test del dominio (`riunioni.test.ts`, `percorso.test.ts`), dell'API
(`riunioni-cartelle.test.ts`: i cinque criteri, `/ingresso/collocazione`, la migrazione, l'Area
trasformata e il progetto spostato) e di montaggio (`ui/cartelle/cartella.render.test.tsx`: pagina
della cartella con le riunioni, menu ad albero in «Modifica…», nome della cartella nella barra e
nella pagina dell'Area). `npm run contrasto` e `npm run gesti` puliti.

Decisioni prese durante lo sviluppo, scritte nell'analisi funzionale (sezione «Riunioni nelle
cartelle» e «Riunione»):

- il filtro della cartella nella vista Riunioni arriva solo da «Tutte (n)» della pagina della
  cartella;
- le riunioni risultano modificate quando cambia la loro cartella, così la copia sul Mac le riscrive;
- l'elenco semplice di `GET /ingresso/riunioni` dà anche Area, cartella e progetto;
- il progetto chiuso in cui sta una riunione resta fra le scelte del menu «Dove».

Stato: sviluppata il 1° dicembre 2026, da portare in produzione. Dopo il rilascio Claude sposta con
`POST /ingresso/collocazione` le riunioni e le serie dell'Area «Alfa Progetto Gaia» nella cartella
Progetto Gaia dell'Area Alfa, o nel progetto giusto.

Il rilascio è la 0.12.5, il 1° dicembre 2026. Lo stesso giorno Claude ha spostato le 66 riunioni e le
6 serie dell'Area «Alfa Progetto Gaia»: 16 nei progetti (Fase 3, Dispatching Automatico, Ottimizzatori,
CR Cleaning per On Boarding) e le altre nella cartella Progetto Gaia.

Subito dopo, nella 0.12.6, Fabrizio ha chiesto di poter eliminare un'Area rimasta vuota:
«Elimina l'Area…» nella finestra «Modifica…» dell'Area (analisi funzionale, «Area»).

## Lettura del calendario e impegni provvisori tolti (0.12.7)

Dalla decisione di Fabrizio del 1° dicembre 2026 (`docs/modifica-calendario-lettura.md`) e dalla sua
richiesta del 2 dicembre 2026.

- `GET /ingresso/calendario`: gli impegni dei giorni chiesti, per Claude, con l'ora di Roma.
- Un impegno provvisorio si toglie dall'Agenda dal suo riquadro, dopo una finestra di conferma. Il
  giro successivo del calendario non lo rimette. Torna se in Outlook smette di essere provvisorio, o
  con «Rimetti» nelle Impostazioni.
- Dati: `categorie` e `tolto` in `impegni_calendario` (migrazione `0020_impegni_tolti.sql`, additiva).

Accettazione: test del dominio (`impegni.test.ts`: giorni toccati, segno dopo la fotografia, solo i
provvisori; `tempo.test.ts`: orari con lo scarto di Roma), dell'API (`calendario.test.ts`: i quattro
criteri della specifica, togli e rimetti, il giro successivo, l'impegno accettato che torna, il 409 e
il 404) e di montaggio (`agenda.render.test.tsx`: comando nel riquadro solo per i provvisori,
conferma, impegno che sparisce, «Rimetti» nelle Impostazioni). `npm run contrasto` e `npm run gesti`
puliti.

Stato: sviluppata il 2 dicembre 2026.

## Attività nuova dall'Inbox (0.12.8)

Richiesta di Fabrizio del 3 dicembre 2026: dall'Inbox nasceva solo un task, e mancava il modo di
creare un'attività da zero in un'Area o in un progetto.

- «+ Nuova attività» nella finestra «Aggiungi a un'attività…», con nome, Area e Progetto. Il task della
  voce nasce dentro l'attività nuova, nella stessa transazione.
- Il Progetto anche per un task fuori dalle attività.
- Il menu delle attività mostra anche quelle dei progetti. I menu dei progetti mostrano anche quelli
  delle cartelle (anche in «Nuova attività»).

Accettazione: test del dominio (`barra.test.ts`), dell'API (`inbox-nuova-attivita.test.ts`: Area e
progetto, solo Area, senza Area, Un giorno, gli errori che non creano niente, il progetto della
riunione, il task fuori dalle attività in un progetto) e di montaggio (`fase5.render.test.tsx`,
`riunioni.render.test.tsx`). `npm run contrasto` e `npm run gesti` puliti.

Stato: sviluppata il 3 dicembre 2026.

