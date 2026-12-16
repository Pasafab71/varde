# API di ingresso

Le rotte di ingresso sono le sole che un **service token** di Cloudflare Access può chiamare. Le
usano il giro della posta (che porta in Inbox le mail da smistare), Claude, dal Mac o da Cowork
(che manda in Inbox le cose da fare trovate in trascrizioni e note, e aggiorna il punto di ripresa
delle attività in corso), e dal 1° dicembre 2026 lo script del Mac che manda il calendario di Outlook.
Ogni altra rotta risponde 403 a un service token.

## Nomi nuovi dal 1° dicembre 2026

Con la gerarchia Area › Cartella › Progetto › Attività › Task (`docs/specifica-gerarchia.md`) la
vecchia «scheda» si chiama **attività** e la vecchia «attività» si chiama **task**. L'API di ingresso
accetta già i nomi nuovi. I nomi vecchi funzionano ancora, uguali, **fino al 31 gennaio 2027**: dopo
quella data spariscono. La skill note-vocali e il giro della posta vanno aggiornati prima.

| Prima | Adesso | Note |
|---|---|---|
| `GET /ingresso/schede` | `GET /ingresso/attivita` | la risposta ha `attivita` (uguale a `schede`, che resta fino al 31 gennaio 2027) e in più `cartelle`; ogni progetto ha `cartella` e `scadenza` |
| `GET /ingresso/schede-in-corso` | `GET /ingresso/attivita-in-corso` | stessa risposta |
| `proposta.scheda` | `proposta.attivita` | in `/ingresso/claude` e nelle `cose` di `/ingresso/riunione`. Con tutti e due vale `attivita` |
| `scheda` in `/ingresso/ripresa` | `attivita` | la risposta ha `attivita` e, fino al 31 gennaio 2027, anche `scheda` |
| `scheda` in `/ingresso/riunione` | `attivita` | una riunione non sta in un'attività: il campo serve solo a ricavare Area e progetto, se mancano |

Le cartelle si leggono soltanto: una proposta non indica mai una cartella, perché una cartella
contiene solo progetti.

## Accesso

- Indirizzo: `https://varde.example.com/api`. Coolify toglie `/api` prima di passare la richiesta
  all'API, quindi `https://varde.example.com/api/ingresso/posta` arriva come `/ingresso/posta`.
- Ogni chiamata porta i due header del service token (Cloudflare Zero Trust → Access → Service
  Auth → il token `varde-mac`):
  - `CF-Access-Client-Id: <client id>`
  - `CF-Access-Client-Secret: <client secret>`
- Il client id deve essere anche in `SERVICE_TOKEN_IDS` dell'API su Coolify.
- Corpo e risposte in JSON. Un errore risponde `{"errore": "…"}` con un messaggio leggibile: 400 per
  dati non validi, 403 per una rotta non di ingresso, 404 per un'attività che non c'è.

Negli esempi le variabili sono:

```bash
export VARDE_URL=https://varde.example.com/api
export CF_ACCESS_CLIENT_ID=...       # il client id del token varde-mac
export CF_ACCESS_CLIENT_SECRET=...   # il suo secret
```

## Prova del token

```bash
curl -s "$VARDE_URL/ingresso/stato" \
  -H "CF-Access-Client-Id: $CF_ACCESS_CLIENT_ID" \
  -H "CF-Access-Client-Secret: $CF_ACCESS_CLIENT_SECRET"
# {"stato":"ok","versione":"0.12.9","chi":"<client id>","calendario":{"generato":"2026-12-01T10:15:00.000Z","ricevuto":"2026-12-01T10:16:04.000Z"}}
```

`versione` è la versione di Varde in produzione (dal 16 dicembre 2026). Dopo un deploy dice se l'API
nuova è partita.

`calendario` dice quando è stata fatta l'ultima fotografia del calendario di Outlook (`generato`) e
quando è arrivata (`ricevuto`), così il giro di Claude può controllare che lo script del Mac giri. È
`null` se non ne è mai arrivata una. Se il database non risponde il campo manca: la rotta resta una
prova del token.

## `POST /ingresso/calendario`: il calendario di Outlook

Dal 1° dicembre 2026 (`docs/specifica-calendario-outlook.md`). Lo chiama ogni 15 minuti lo script
del Mac `~/Varde-accesso/calendario-varde.sh`, che legge il file del flusso Power Automate
«Calendario verso Varde». Gli impegni entrano in Varde in sola lettura e compaiono nella vista
Agenda. Varde non scrive mai sul calendario.

Il corpo è una **fotografia** della finestra `dal`–`al`:

```json
{
  "fonte": "outlook",
  "generato": "2026-12-01T08:15:02+01:00",
  "dal": "2026-12-01T00:00:00+01:00",
  "al": "2026-12-15T00:00:00+01:00",
  "eventi": [
    {
      "id": "AAMkAG…",
      "inizio": "2026-12-01T10:00:00+01:00",
      "fine": "2026-12-01T11:00:00+01:00",
      "tuttoIlGiorno": false,
      "oggetto": "SAL Progetto Gaia",
      "luogo": "Teams",
      "stato": "occupato",
      "annullato": false,
      "organizzatore": "lorenzo.carli@nord.example",
      "categorie": ["Nordlab"]
    }
  ]
}
```

- `id`: l'id dell'occorrenza come lo dà Outlook. Ogni occorrenza di una ricorrente ha il suo.
- `inizio`, `fine`, `generato`, `dal`, `al`: istanti ISO 8601 con il fuso. Un istante senza fuso vale
  come UTC, come lo dà il connettore di Outlook (anche con sette decimali). Un impegno di tutto il
  giorno va dalla mezzanotte di Roma alla mezzanotte del giorno dopo.
- `stato`: `occupato`, `provvisorio`, `fuori_sede`, `altrove`, `libero`. Va bene anche il «mostra
  come» di Outlook in inglese (`busy`, `tentative`, `oof`, `workingElsewhere`, `free`; `unknown` vale
  `occupato`). Senza stato vale `occupato`.
- `oggetto`, `luogo`, `organizzatore` (un indirizzo o un nome), `categorie`, `tuttoIlGiorno`,
  `annullato`: facoltativi.

Regole:

- dopo la chiamata, gli impegni di Varde che toccano la finestra `dal`–`al` sono esattamente quelli
  ricevuti. Uno spostato in Outlook si sposta, uno cancellato sparisce. Quelli fuori dalla finestra non
  si toccano;
- gli impegni annullati e quelli con stato `libero` non entrano;
- il contesto lo decide Varde: Personale se fra le categorie c'è «Personale» (senza badare alle
  maiuscole), altrimenti Lavoro;
- la stessa fotografia mandata due volte non cambia niente. Una fotografia vuota (`"eventi": []`)
  vuol dire nessun impegno nella finestra;
- una fotografia con `generato` più vecchio dell'ultima ricevuta si scarta, così due invii che si
  incrociano non tornano indietro. La risposta lo dice, con il codice 200;
- il giro notturno cancella gli impegni finiti da più di 30 giorni.

```bash
curl -s -X POST "$VARDE_URL/ingresso/calendario" \
  -H "CF-Access-Client-Id: $CF_ACCESS_CLIENT_ID" \
  -H "CF-Access-Client-Secret: $CF_ACCESS_CLIENT_SECRET" \
  -H "Content-Type: application/json" \
  --data-binary @calendario-varde.json
# {"esito":"ok","impegni":24,"scartati":1,"generato":"2026-12-01T07:15:02.000Z"}
# Con una fotografia più vecchia dell'ultima:
# {"esito":"scartata","impegni":0,"generato":"…","ultima":"…","motivo":"La fotografia è più vecchia dell'ultima ricevuta (…): non cambia niente."}
```

`impegni` conta quelli registrati, `scartati` gli annullati e i liberi. Un errore nei dati risponde 400
e dice quale evento e quale campo: `{"errore":"Evento 3, inizio: serve un istante ISO 8601, …"}`.

Dal 2 dicembre 2026 (0.12.7) un impegno provvisorio che Fabrizio ha tolto dall'Agenda resta tolto
anche dopo la fotografia, finché in Outlook resta provvisorio. Se arriva con un altro stato (per
esempio perché Fabrizio l'ha accettato), torna nell'Agenda. `impegni` conta anche quelli tolti.

## `GET /ingresso/calendario`: gli impegni registrati

Dal 2 dicembre 2026 (0.12.7, `docs/modifica-calendario-lettura.md`). Serve a Claude quando lavora una
riunione registrata da Dixit o una nota vocale: il titolo della riunione è il nome dell'impegno del
calendario che finisce vicino all'ora della registrazione. Claude legge gli impegni da Varde, e non
dal file del flusso, perché Varde li tiene anche per i 30 giorni passati e le attività programmate di
Claude non vedono la cartella della posta.

Parametri:

- `dal` e `al`: giorni di Roma (`YYYY-MM-DD`), estremi compresi. Al massimo 31 giorni, altrimenti 400.
- `contesto`: facoltativo, `lavoro` o `personale`. Senza, tutti e due.

La risposta è l'elenco degli impegni che toccano quei giorni, in ordine di inizio. Gli orari hanno
l'ora di Roma e il suo scarto (`+01:00` d'inverno, `+02:00` d'estate). Un impegno a cavallo della
mezzanotte compare in tutti e due i giorni. Un impegno di tutto il giorno vale per i suoi giorni, non
per il giorno della sua mezzanotte finale. Gli impegni che Fabrizio ha tolto dall'Agenda non ci sono.

```bash
curl -s "$VARDE_URL/ingresso/calendario?dal=2026-12-01&al=2026-12-01&contesto=lavoro" \
  -H "CF-Access-Client-Id: $CF_ACCESS_CLIENT_ID" \
  -H "CF-Access-Client-Secret: $CF_ACCESS_CLIENT_SECRET"
# [{"id":"AAMkAG…","inizio":"2026-12-01T17:15:00+01:00","fine":"2026-12-01T18:00:00+01:00",
#   "tuttoIlGiorno":false,"oggetto":"Status Update Review","luogo":"Riunione Microsoft Teams",
#   "stato":"occupato","organizzatore":"Fabrizio Pasini","categorie":[],"contesto":"lavoro"}]
```

`organizzatore` è com'è arrivato con la fotografia: lo script del Mac manda il nome che Outlook
mostra, e l'indirizzo solo se il nome manca. Un dato sbagliato risponde 400 e dice quale:
`{"errore":"dal: la data non è valida (2026-12-01)."}`.

## `POST /ingresso/posta`: le mail da smistare

Il corpo è una voce, un elenco di voci, oppure `{ "fonte": "outlook", "voci": [ … ] }`. La forma con
`fonte` segna l'ora del giro anche quando l'elenco è vuoto: in Inbox si legge «ultimo giro della
posta alle 13:00». Conviene usarla sempre.

La rotta è **idempotente**: una mail con la stessa coppia (`fonte`, `messageId`) entra una volta
sola. Rimandarla risponde `doppione`, senza errori.

Il `messageId` è il Message-ID della mail: per Outlook `internetMessageId` del `.meta.json`, oppure
l'intestazione `Message-ID` del file `.eml`. Mai l'id interno di Outlook o il nome del file: la stessa
mail può arrivare anche dal pulsante «Invia a Varde» di Outlook, che usa il Message-ID
(`docs/componente-outlook.md`). Le parentesi angolari e gli spazi non contano: l'API scrive sempre
`<…@…>`. Anche il `threadId` (il `conversationId`) si salva in una forma unica, quella REST di
Graph e Power Automate.

Campi di una voce:

| Campo | | Note |
|---|---|---|
| `fonte` | obbligatorio | `outlook` (va nel contesto Lavoro) o `gmail` (Personale) |
| `messageId` | obbligatorio | il Message-ID della mail (`internetMessageId`), con o senza `<>` |
| `richiesta` | obbligatorio | la richiesta **riportata testualmente**, mai parafrasata |
| `threadId` | facoltativo | serve a chiudere le voci da rispondere e alle risposte delle deleghe |
| `mittente` | facoltativo | `"Nome <email>"`, un indirizzo, oppure `{ "nome": …, "email": … }` |
| `data` | facoltativo | istante ISO della mail, per esempio `2026-11-16T18:42:00+01:00` |
| `oggetto` | facoltativo | |
| `tipo` | facoltativo | `da_fare` o `da_rispondere` |
| `proposta.attivita` | facoltativo | titolo (o id) di un'attività attiva o in corso del contesto. Fino al 31 gennaio 2027 vale anche `proposta.scheda` |
| `proposta.area` | facoltativo | nome dell'Area, per un'attività sciolta (un nome nuovo la crea) |
| `proposta.titolo` | facoltativo | titolo proposto dell'attività. Senza, vale l'oggetto |
| `proposta.scadenza` | facoltativo | `YYYY-MM-DD` |
| `proposta.pianificata` | facoltativo | `YYYY-MM-DD`. Senza, accettando vale oggi |
| `riferimento` | facoltativo | il percorso del file della mail (Outlook), il link di Outlook sul web (`https://outlook.office365.com/owa/?ItemID=…`) o il link di Gmail |
| `casella` | facoltativo | l'indirizzo della casella di Outlook in cui è la mail. Con il link di Outlook sul web, Varde ne ricava il link che apre la mail nell'app Outlook |
| `motivo` | facoltativo | perché il giro manda la voce, in una riga (al massimo 300 caratteri), per esempio `Ti chiede una risposta da due giorni lavorativi`. L'Inbox lo mostra in grigio. Serve alla rete di sicurezza della posta (dal 27 novembre 2026) |

```bash
curl -s -X POST "$VARDE_URL/ingresso/posta" \
  -H "CF-Access-Client-Id: $CF_ACCESS_CLIENT_ID" \
  -H "CF-Access-Client-Secret: $CF_ACCESS_CLIENT_SECRET" \
  -H "Content-Type: application/json" \
  -d '{
    "fonte": "outlook",
    "voci": [{
      "fonte": "outlook",
      "messageId": "<AM6PR0102MB1234@eurprd01.prod.outlook.com>",
      "threadId": "AAQkAGI2TG93AAA=",
      "mittente": "Paolo Neri <p.neri@clientebeta.it>",
      "data": "2026-11-16T18:42:00+01:00",
      "oggetto": "Proroga termini consegna",
      "tipo": "da_rispondere",
      "richiesta": "Ci confermate entro venerdì se è possibile spostare la consegna al 15 dicembre?",
      "proposta": { "attivita": "Rinnovo contratto Cliente Beta", "scadenza": "2026-11-20" },
      "riferimento": "Posta/Outlook/2026-11-16 1842 Proroga termini consegna.eml"
    }]
  }'
# {"create":1,"doppioni":0,"voci":[{"messageId":"<AM6PR…>","esito":"creata","id":"…"}]}
```

Il giro che non trova niente lo dice così:

```bash
curl -s -X POST "$VARDE_URL/ingresso/posta" \
  -H "CF-Access-Client-Id: $CF_ACCESS_CLIENT_ID" \
  -H "CF-Access-Client-Secret: $CF_ACCESS_CLIENT_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"fonte": "gmail", "voci": []}'
```

## `POST /ingresso/claude`: le cose da fare trovate da Claude

Per tutto quello che non è una mail: trascrizioni di riunioni, note vocali, appunti. Claude ci trova
una cosa che Fabrizio deve fare e la manda nell'Inbox, dove Fabrizio la smista come le altre.

Il corpo è una voce, un elenco di voci, oppure `{ "voci": [ … ] }`. Le voci di una chiamata entrano
tutte insieme: se una è sbagliata, la risposta è 400 e non entra nessuna.

La rotta è **idempotente** sulla `chiave`: una voce con una chiave già vista risponde `doppione`,
senza errori, anche se nel frattempo Fabrizio l'ha smistata o scartata. Per questo la chiave deve
essere stabile: per esempio il nome del file della trascrizione e il numero della cosa da fare
(`2026-11-23 Riunione SAL Nimbo.txt#1`). Rielaborando lo stesso file escono le stesse chiavi.

Campi di una voce:

| Campo | | Note |
|---|---|---|
| `contesto` | obbligatorio | `lavoro` o `personale` |
| `chiave` | obbligatorio | identifica la cosa da fare, al massimo 300 caratteri |
| `richiesta` | obbligatorio | la frase della trascrizione **riportata testualmente**, mai parafrasata |
| `da` | facoltativo | chi ha chiesto la cosa: `"Nome"`, `"Nome <email>"` o `{ "nome": …, "email": … }` |
| `oggetto` | facoltativo | da dove viene, per esempio `Riunione SAL Nimbo, 23 novembre` o `Nota vocale del 23 novembre` |
| `data` | facoltativo | istante ISO della riunione o della nota, per esempio `2026-11-23T10:30:00+01:00` |
| `tipo` | facoltativo | `da_fare` (se manca) o `da_rispondere` |
| `proposta.attivita` | facoltativo | titolo (o id) di un'attività attiva o in corso del contesto. Fino al 31 gennaio 2027 vale anche `proposta.scheda` |
| `proposta.area` | facoltativo | nome dell'Area, se la cosa non va in un'attività (un nome nuovo la crea) |
| `proposta.titolo` | facoltativo | titolo proposto dell'attività, breve, con un verbo. Senza, vale l'oggetto |
| `proposta.scadenza` | facoltativo | `YYYY-MM-DD`, solo se nella trascrizione c'è una scadenza |
| `proposta.pianificata` | facoltativo | `YYYY-MM-DD`. Senza, creando l'attività vale oggi |
| `riferimento` | facoltativo | il percorso del file della trascrizione, o un link che si apre nel browser |
| `riunione` | facoltativo | la `chiave` di una riunione già mandata con `/ingresso/riunione`: la voce sta con le voci di quella riunione. Se la riunione non c'è, la voce entra senza, e `avvisi` lo dice |

```bash
curl -s -X POST "$VARDE_URL/ingresso/claude" \
  -H "CF-Access-Client-Id: $CF_ACCESS_CLIENT_ID" \
  -H "CF-Access-Client-Secret: $CF_ACCESS_CLIENT_SECRET" \
  -H "Content-Type: application/json" \
  -d '{
    "voci": [{
      "contesto": "lavoro",
      "chiave": "2026-11-23 Riunione SAL Nimbo.txt#1",
      "da": "Marco Bianchi",
      "oggetto": "Riunione SAL Nimbo, 23 novembre",
      "data": "2026-11-23T10:30:00+01:00",
      "richiesta": "Fabrizio, mi mandi entro giovedì la tabella dei costi del secondo anno?",
      "proposta": { "attivita": "Offerta Nimbo", "titolo": "Mandare a Marco la tabella dei costi del secondo anno", "scadenza": "2026-11-26" },
      "riferimento": "Trascrizioni/2026-11-23 Riunione SAL Nimbo.txt"
    }]
  }'
# {"create":1,"doppioni":0,"voci":[{"chiave":"2026-11-23 Riunione SAL Nimbo.txt#1","esito":"creata","id":"…"}],"avvisi":[]}
```

Per le cose da fare di una riunione registrata conviene `POST /ingresso/riunione`, che manda la
riunione e le sue cose insieme.

Le attività, le Aree e i progetti a cui proporre una cosa si leggono con `GET /ingresso/attivita`.
Nella proposta l'attività si indica con `attivita` (prima `scheda`, che vale fino al 31 gennaio
2027). Un'attività proposta che non lavora più si ignora: la voce entra lo stesso, senza attività.

## `POST /ingresso/riunione`: una riunione con le sue cose da fare

Dal 27 novembre 2026. Claude manda una riunione registrata da Dixit, dettata come nota vocale o
scaricata da Teams come trascrizione, con
il resoconto (dettagliato, per Fabrizio), la minuta (schematica, da mandare ai partecipanti) e le
cose da fare nate dalla riunione. La riunione compare nella vista Riunioni e nel riquadro «Riunioni
nuove» di Oggi. Le cose da fare entrano in Inbox, raggruppate sotto la riunione.

La rotta è **idempotente** sulla `chiave`: rimandata, la riunione si aggiorna (titolo, data, ora,
durata, collocazione, serie, partecipanti, resoconto e minuta) e risponde `aggiornata`. Se la
chiamata porta la `fonte`, anche la fonte si aggiorna: così una riunione entrata con la fonte
sbagliata si corregge rimandandola. Senza `fonte`, la riunione tiene quella che aveva. Non riscrive
la minuta se Fabrizio l'ha modificata nell'app, e non tocca la prima apertura né il giorno in cui la
minuta è stata inviata. Le `cose` seguono le regole di `/ingresso/claude`: una chiave già vista è un
doppione, anche se Fabrizio l'ha già smistata.

| Campo | | Note |
|---|---|---|
| `contesto` | obbligatorio | `lavoro` o `personale` |
| `chiave` | obbligatorio | identifica la riunione, al massimo 300 caratteri, per esempio `dixit/2026-11-25 SAL Progetto Gaia` |
| `titolo` | obbligatorio | l'argomento, breve, senza la data: `SAL Progetto Gaia` |
| `data` | obbligatorio | `YYYY-MM-DD` |
| `ora` | facoltativo | `HH:MM` |
| `durataMin` | facoltativo | minuti, un intero da 1 a 1440 |
| `fonte` | facoltativo | `dixit` (se manca), `nota_vocale`, `teams` (una trascrizione di Teams scaricata a mano, dalla 0.10.3) o `importata` |
| `area`, `progetto`, `attivita` | facoltativi | per nome (o id). Un'Area o un progetto che non esistono **non** si creano: il campo resta vuoto e `avvisi` lo dice. Dal 1° dicembre 2026 una riunione si lega a un progetto, a una cartella o a un'Area, mai a un'attività: con la sola `attivita` (prima `scheda`, che vale fino al 31 gennaio 2027) la riunione prende l'Area e il progetto dell'attività. Un progetto o un'attività di un'altra Area restano fuori, con un avviso |
| `cartella` | facoltativo | dal 1° dicembre 2026: la cartella, per nome (o id), insieme ad `area`. Si cerca nell'Area. Senza `area` si cerca fra le cartelle di tutte le Aree, e la riunione prende l'Area della cartella. Una cartella che non esiste **non** si crea: la riunione resta direttamente nell'Area e `avvisi` lo dice. Con `cartella` e `progetto` insieme vale il progetto, se sta nella cartella. Se il progetto non sta nella cartella, vale la cartella e un avviso lo dice. Una cartella di un'altra Area resta fuori. Rimandata con un'altra cartella, la riunione si sposta |
| `serie` | facoltativo | il nome della serie (per esempio `SAL Progetto Gaia`). Una serie che non c'è si crea, nel posto della riunione (anche nella sua cartella) |
| `partecipanti` | facoltativo | elenco di nomi, nell'ordine in cui si mostrano. Un nome nuovo entra nell'elenco delle persone, lo stesso delle deleghe. Rimandando la riunione senza questo campo, restano i partecipanti di prima |
| `resoconto` | obbligatorio | HTML. Si pulisce: restano solo titoli, paragrafi, a capo, elenchi, grassetto, corsivo, citazioni, tabelle e link `https`, senza stili né script |
| `minuta` | facoltativo | HTML, pulito come il resoconto. Senza, la riunione non ha la minuta |
| `riferimento` | facoltativo | il percorso del file della trascrizione sul Mac: nell'app si copia |
| `cose` | facoltativo | elenco di voci come quelle di `/ingresso/claude`, senza `contesto` (vale quello della riunione) |
| `importata` | facoltativo | `true` per i resoconti già fatti in WorkHub, importati una volta: la riunione nasce già aperta, con la fonte `importata`, e `cose` si ignora |

```bash
curl -s -X POST "$VARDE_URL/ingresso/riunione" \
  -H "CF-Access-Client-Id: $CF_ACCESS_CLIENT_ID" \
  -H "CF-Access-Client-Secret: $CF_ACCESS_CLIENT_SECRET" \
  -H "Content-Type: application/json" \
  -d '{
    "contesto": "lavoro",
    "chiave": "dixit/2026-11-25 SAL Progetto Gaia",
    "titolo": "SAL Progetto Gaia",
    "data": "2026-11-25", "ora": "10:00", "durataMin": 55,
    "fonte": "dixit",
    "area": "Alfa", "progetto": "Progetto Gaia",
    "serie": "SAL Progetto Gaia",
    "partecipanti": ["Lorenzo Carli", "Gianni Fabbri", "Donata Gatti"],
    "resoconto": "<h2>Stato generale</h2><p>La fase 3 procede secondo il piano.</p>",
    "minuta": "<h3>Decisioni</h3><ol><li>Le regole si congelano il 4 dicembre.</li></ol>",
    "riferimento": "~/Documents/Dixit/2026-11-25 SAL Progetto Gaia/Trascrizione.md",
    "cose": [{
      "chiave": "dixit/2026-11-25 SAL Progetto Gaia#1",
      "da": "Gianni Fabbri",
      "richiesta": "Fabrizio, la data del prototipo ad Alfa la comunichi tu?",
      "proposta": { "attivita": "Onboarding Cleaning", "titolo": "Comunicare ad Alfa la data del prototipo", "scadenza": "2026-11-27" }
    }],
    "importata": false
  }'
# {"esito":"creata","id":"…","voci":[{"chiave":"dixit/2026-11-25 SAL Progetto Gaia#1","esito":"creata","id":"…"}],"avvisi":[]}
```

Una riunione che riguarda tutta una cartella, per esempio lo Steering Committee del progetto GAIA:

```bash
curl -s -X POST "$VARDE_URL/ingresso/riunione" \
  -H "CF-Access-Client-Id: $CF_ACCESS_CLIENT_ID" \
  -H "CF-Access-Client-Secret: $CF_ACCESS_CLIENT_SECRET" \
  -H "Content-Type: application/json" \
  -d '{
    "contesto": "lavoro",
    "chiave": "dixit/2026-12-02 Steering Committee GAIA",
    "titolo": "Steering Committee GAIA",
    "data": "2026-12-02", "ora": "15:00",
    "area": "Alfa", "cartella": "Progetto Gaia",
    "serie": "Steering Committee",
    "resoconto": "<h2>Stato del programma</h2><p>Le tre fasi sono in linea.</p>"
  }'
# {"esito":"creata","id":"…","voci":[],"avvisi":[]}
# Con un progetto che non sta nella cartella:
# {"esito":"creata","id":"…","voci":[],"avvisi":["Il progetto «Listino 2027» non sta nella cartella «Progetto Gaia». Resta fuori."]}
```

Il corpo può arrivare fino a 5 MB: un resoconto lungo ci sta. Se un dato è sbagliato (per esempio la
data), la risposta è 400 e non entra niente. Una voce di `cose` sbagliata fa fallire tutta la
chiamata, come in `/ingresso/claude`.

Per importare una volta i resoconti di WorkHub si usa la stessa rotta, una chiamata per resoconto,
con `"importata": true`, `"fonte": "importata"` e una chiave stabile (per esempio il percorso del file
in WorkHub).

## `GET /ingresso/riunioni`

Le riunioni già mandate, dalla più vecchia: servono a Claude per sapere quali ha già mandato e quale
è la precedente di una serie. Parametri facoltativi: `contesto` (`lavoro` o `personale`) e `dal`
(`YYYY-MM-DD`). Dal 1° dicembre 2026 ogni riunione dice anche dove sta: `area`, `cartella` e
`progetto`, per nome. `cartella` è quella effettiva: la sua, o quella del progetto.

```bash
curl -s "$VARDE_URL/ingresso/riunioni?contesto=lavoro&dal=2026-11-01" \
  -H "CF-Access-Client-Id: $CF_ACCESS_CLIENT_ID" \
  -H "CF-Access-Client-Secret: $CF_ACCESS_CLIENT_SECRET"
# [{"chiave":"dixit/2026-11-25 SAL Progetto Gaia","titolo":"SAL Progetto Gaia","data":"2026-11-25","ora":"10:00","contesto":"lavoro","serie":"SAL Progetto Gaia",
#   "modificata":"2026-11-25T11:02:00.000Z","area":"Alfa","cartella":"Progetto Gaia","progetto":null}, …]
```

`modificata` è l'istante dell'ultima modifica della riunione (dal 1° dicembre 2026). Cambia quando
cambiano i suoi dati, la minuta, i partecipanti, o il nome, il nome breve o il segno esterna di uno di
loro. Non cambia quando Fabrizio la apre.

### Le riunioni modificate, per la copia sul Mac

Con `modificate_dal` (un istante ISO 8601) la rotta dà le riunioni create o modificate da allora, dalla
meno recente, con tutti i campi. Serve alla skill note-vocali, che a ogni giro copia i resoconti in
`Assistente Personale/Riunioni/` (`docs/modifiche-riunioni.md`): scrive le riunioni nuove e riscrive
quelle modificate in Varde dall'ultimo giro. Vale sempre la versione di Varde. Con `modificate_dal`
gli altri parametri non contano.

```bash
curl -s "$VARDE_URL/ingresso/riunioni?modificate_dal=2026-12-01T07:00:00Z" \
  -H "CF-Access-Client-Id: $CF_ACCESS_CLIENT_ID" \
  -H "CF-Access-Client-Secret: $CF_ACCESS_CLIENT_SECRET"
# [{"chiave":"dixit/2026-12-01 Stima Atlante","contesto":"lavoro","titolo":"Stima Atlante","data":"2026-12-01","ora":"10:00",
#   "durataMin":45,"fonte":"dixit","area":"AVT","cartella":null,"progetto":null,"scheda":null,"serie":null,
#   "partecipanti":[{"nome":"Pasini Fabrizio","nomeBreve":"Fabrizio","esterno":false},{"nome":"Mario Bisi","nomeBreve":"Bisi","esterno":true}],
#   "rigaPartecipanti":"con Bisi","minuta":"<h3>Punti trattati</h3>…","resoconto":"<h3>In una riga</h3>…",
#   "riferimento":"~/Documents/Dixit/…","creata":"2026-12-01T10:12:00.000Z","modificata":"2026-12-01T10:40:00.000Z"}]
```

- `partecipanti`: nell'ordine della riunione, Fabrizio compreso, ognuno con il nome breve degli
  elenchi e il segno esterno;
- `rigaPartecipanti`: la riga degli elenchi di Varde («con Lorenzo e Gianni», senza Fabrizio), o
  `null` se c'era solo Fabrizio;
- `minuta` e `resoconto`: l'HTML già pulito da Varde. `minuta` è `null` se la riunione non ce l'ha;
- `area`, `cartella`, `progetto`, `scheda`, `serie`: i nomi, o `null`. `cartella` c'è dal 1° dicembre 2026 ed è quella effettiva: la sua, o quella del progetto. Dal 1° dicembre 2026 `scheda` è sempre `null`, perché una riunione non sta in un'attività; il campo sparisce il 31 gennaio 2027;
- una riunione spostata (anche con `POST /ingresso/collocazione`), o il cui progetto cambia cartella, o la cui cartella si elimina, risulta modificata: torna nel giro dopo con il posto nuovo;
- conviene ricordare la `modificata` più recente ricevuta e usarla come `modificate_dal` del giro
  dopo: una riunione modificata in quell'istante torna una seconda volta, e riscriverla non fa danni.

Un istante non valido risponde 400: `{"errore":"modificate_dal: serve un istante ISO 8601, …"}`.

## `GET /ingresso/esiti`: che fine hanno fatto le voci

Per ogni voce di una fonte arrivata dal giorno `dal` (a Roma) in poi: `messageId` (per Claude è la
chiave), quando è arrivata, lo stato (`da_smistare`, `smistata`, `scartata`) e il motivo. Serve a fine
prova della rete di sicurezza della posta, per dire a Fabrizio quante voci sono diventate attività.
`fonte` è `outlook`, `gmail` o `claude`, ed è obbligatoria come `dal`.

```bash
curl -s "$VARDE_URL/ingresso/esiti?fonte=outlook&dal=2026-11-27" \
  -H "CF-Access-Client-Id: $CF_ACCESS_CLIENT_ID" \
  -H "CF-Access-Client-Secret: $CF_ACCESS_CLIENT_SECRET"
# {"voci":[{"messageId":"<listino@nordlab.example>","arrivata":"2026-11-27T09:00:00.000Z","stato":"smistata","motivo":"Ti chiede una risposta da due giorni lavorativi"}, …]}
```

## `GET /ingresso/attivita`

Le attività che lavorano (in corso e attive), le Aree non archiviate, le cartelle, i progetti
(attivi e chiusi, con la loro Area e la cartella) e le serie di riunioni, di Lavoro e Personale. Le
attività in corso vengono prima, e ognuna porta Area e progetto: Claude può proporre «Alfa ›
Dispatching automatico › Presentare piano progetto». Fino al 31 gennaio 2027 la stessa risposta
arriva da `GET /ingresso/schede`, e l'elenco `schede` è uguale ad `attivita`.

```bash
curl -s "$VARDE_URL/ingresso/attivita" \
  -H "CF-Access-Client-Id: $CF_ACCESS_CLIENT_ID" \
  -H "CF-Access-Client-Secret: $CF_ACCESS_CLIENT_SECRET"
# {"attivita":[{"id":"…","titolo":"Presentare piano progetto","contesto":"lavoro","stato":"in_corso","area":"Alfa","progetto":"Dispatching automatico"}, …],
#  "schede":[…uguale ad attivita…],
#  "aree":[{"nome":"Alfa","contesto":"lavoro"}, …],
#  "cartelle":[{"id":"…","nome":"GAIA","area":"Alfa","contesto":"lavoro"}, …],
#  "progetti":[{"id":"…","nome":"Dispatching automatico","area":"Alfa","cartella":"GAIA","contesto":"lavoro","stato":"attivo","scadenza":"2027-01-31"}, …],
#  "serie":[{"id":"…","nome":"SAL Progetto Gaia","contesto":"lavoro","area":"Alfa","cartella":"GAIA","progetto":"Dispatching automatico"}, …]}
```

Dal 1° dicembre 2026 ogni serie ha anche `cartella`: la sua, se la serie è legata alla sola cartella,
o quella del suo progetto.

## `POST /ingresso/collocazione`: sposta riunioni e serie già in Varde

Dal 1° dicembre 2026 (`docs/modifica-riunioni-cartella.md`). Serve a spostare le riunioni e le serie
già in Varde, per esempio nelle cartelle, senza rimandarle con tutto il resoconto. Il corpo ha due
elenchi facoltativi, ma almeno uno deve avere una voce:

| Campo | | Note |
|---|---|---|
| `riunioni[].chiave` | obbligatorio | la chiave con cui la riunione è stata mandata |
| `serie[].nome` | obbligatorio | il nome della serie, senza badare alle maiuscole |
| `serie[].contesto` | facoltativo | `lavoro` o `personale`. Serve solo se la stessa serie c'è nei due contesti |
| `area` | obbligatorio | per nome (o id), in ogni voce |
| `cartella`, `progetto` | facoltativi | per nome (o id), in ogni voce |

Valgono le regole e gli avvisi di `/ingresso/riunione`. Un'Area, una cartella o un progetto che non
esistono non si creano: il campo resta vuoto e un avviso lo dice. Con cartella e progetto insieme vale
il progetto, se sta nella cartella. Altrimenti vale la cartella e un avviso lo dice. Ogni avviso
comincia con la voce a cui si riferisce: `Riunione «…»:` o `Serie «…»:`.

Una riunione spostata risulta modificata: la copia dei resoconti sul Mac la riscrive al giro dopo. Il
contesto non cambia mai. Una chiave o una serie che non c'è **non** è un errore: la sua voce ha
l'esito `non_trovata` e le altre si spostano lo stesso. Un dato sbagliato (una voce senza `area`, un
elenco che non è un elenco) risponde 400 e non sposta niente. La chiamata si può ripetere: rimandata,
una voce già al suo posto ha di nuovo l'esito `spostata`.

```bash
curl -s -X POST "$VARDE_URL/ingresso/collocazione" \
  -H "CF-Access-Client-Id: $CF_ACCESS_CLIENT_ID" \
  -H "CF-Access-Client-Secret: $CF_ACCESS_CLIENT_SECRET" \
  -H "Content-Type: application/json" \
  -d '{
    "riunioni": [
      { "chiave": "dixit/2026-11-25 SAL Progetto Gaia", "area": "Alfa", "cartella": "Progetto Gaia" },
      { "chiave": "dixit/2026-11-20 Regole di assegnazione", "area": "Alfa", "cartella": "Progetto Gaia", "progetto": "Fase 3" },
      { "chiave": "dixit/2026-11-02 Riunione che non c'''è", "area": "Alfa" }
    ],
    "serie": [
      { "nome": "SAL Progetto Gaia", "area": "Alfa", "cartella": "Progetto Gaia" }
    ]
  }'
# {"riunioni":[
#    {"chiave":"dixit/2026-11-25 SAL Progetto Gaia","esito":"spostata","area":"Alfa","cartella":"Progetto Gaia","progetto":null},
#    {"chiave":"dixit/2026-11-20 Regole di assegnazione","esito":"spostata","area":"Alfa","cartella":"Progetto Gaia","progetto":"Fase 3"},
#    {"chiave":"dixit/2026-11-02 Riunione che non c'è","esito":"non_trovata"}],
#  "serie":[{"nome":"SAL Progetto Gaia","esito":"spostata","area":"Alfa","cartella":"Progetto Gaia","progetto":null}],
#  "avvisi":[]}
```

Nella risposta `area`, `cartella` e `progetto` dicono dove sta adesso ogni voce spostata. `cartella` è
quella effettiva: con un progetto è la cartella del progetto.

## `POST /ingresso/thread`: gli eventi sui thread

Il corpo è un evento, un elenco, oppure `{ "eventi": [ … ] }`.

- `risposta_inviata`: Fabrizio ha risposto nel thread. Le attività **da rispondere** nate da quel
  thread si segnano fatte, e le voci da rispondere ancora in Inbox escono da sole.
- `risposta_ricevuta`: qualcuno ha scritto nel thread. Se è la persona di una **delega** collegata
  a quel thread, la delega si segna «risposta arrivata» e compare subito fra i Solleciti di Oggi,
  con mittente, data, oggetto e testo riportati nel dettaglio. La persona si riconosce
  dall'indirizzo. Se la persona non ha ancora indirizzi, si riconosce dal nome e l'indirizzo si
  impara.

Un thread è collegato a un'attività quando l'attività nasce accettando una voce dell'Inbox con quel
`threadId`.

```bash
curl -s -X POST "$VARDE_URL/ingresso/thread" \
  -H "CF-Access-Client-Id: $CF_ACCESS_CLIENT_ID" \
  -H "CF-Access-Client-Secret: $CF_ACCESS_CLIENT_SECRET" \
  -H "Content-Type: application/json" \
  -d '{
    "eventi": [
      { "tipo": "risposta_inviata", "fonte": "outlook", "threadId": "AAQkAGI2TG93AAA=" },
      {
        "tipo": "risposta_ricevuta", "fonte": "outlook", "threadId": "AAQkAGI2TG94BBB=",
        "mittente": { "nome": "Marco Bianchi", "email": "m.bianchi@nordlab.example" },
        "data": "2026-11-16T17:05:00+01:00",
        "oggetto": "R: Dati di consumo per offerta Nimbo",
        "testo": "Ti allego i consumi degli ultimi 12 mesi. Mancano solo quelli di ottobre, che ti mando entro giovedì."
      }
    ]
  }'
# {"chiuse":1,"risposte":1}
```

## `GET /ingresso/attivita-in-corso`

Le attività in corso di Lavoro e Personale, con la prossima azione e il punto di ripresa. A Claude
serve per sapere a quale attività attribuire il lavoro. Fino al 31 gennaio 2027 risponde uguale anche
`GET /ingresso/schede-in-corso`.

```bash
curl -s "$VARDE_URL/ingresso/attivita-in-corso" \
  -H "CF-Access-Client-Id: $CF_ACCESS_CLIENT_ID" \
  -H "CF-Access-Client-Secret: $CF_ACCESS_CLIENT_SECRET"
# [{"id":"…","titolo":"Offerta Nimbo","contesto":"lavoro","prossimaAzione":"Far visionare la bozza a Giulia Verdi",
#   "ripresa":{"testo":"…","autore":"claude","at":"2026-11-17T08:00:00.000Z"}}]
```

## `POST /ingresso/ripresa`: il punto di ripresa scritto da Claude

`attivita` è l'id o il titolo (senza badare alle maiuscole); fino al 31 gennaio 2027 vale anche
`scheda`. Fra più attività con lo stesso titolo vale quella in corso. Il punto si scrive con autore
«Claude» e l'ora: l'app li mostra nella card e nella pagina dell'attività. Un'attività che non c'è
risponde 404, con l'elenco delle attività in corso.

```bash
curl -s -X POST "$VARDE_URL/ingresso/ripresa" \
  -H "CF-Access-Client-Id: $CF_ACCESS_CLIENT_ID" \
  -H "CF-Access-Client-Secret: $CF_ACCESS_CLIENT_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"attivita": "Offerta Nimbo", "testo": "Bozza completa fino al capitolo 4. Mancano la tabella dei costi del secondo anno e i livelli di servizio."}'
# {"ok":true,"attivita":{"id":"…","titolo":"Offerta Nimbo"},"scheda":{"id":"…","titolo":"Offerta Nimbo"}}
```

## Prova completa

`scripts/prova-ingresso.sh` manda una voce d'esempio, la rimanda per controllare che non si
duplichi e stampa le risposte. Vedi l'intestazione dello script per le variabili.
