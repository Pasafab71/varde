# Componente aggiuntivo per Outlook

Analisi del 22 novembre 2026, realizzata lo stesso giorno nella versione 0.8.3. Un pulsante
**Invia a Varde** dentro Outlook manda la mail aperta nell'Inbox di Varde, subito, senza aspettare
il giro programmato della posta. Le scelte prese durante lo sviluppo sono in fondo, in «Decisioni
prese durante lo sviluppo».

## Perché

Il giro della posta (due volte al giorno) raccoglie da solo le mail che chiedono un'azione. Il
pulsante copre l'altro caso: Fabrizio legge una mail, decide che è una cosa da fare e la vuole in
Varde adesso, con le sue parole. I due canali convivono: una mail mandata con il pulsante e poi
trovata dal giro entra una volta sola, perché la chiave è la stessa (`fonte` = `outlook`,
`messageId`).

## Vincoli verificati

- Il tenant Nordlab consente i **componenti aggiuntivi personalizzati**: in Outlook sul web
  (https://aka.ms/olksideload → Miei componenti aggiuntivi → Componenti aggiuntivi personalizzati)
  c'è **Aggiungi da file**. **Aggiungi da URL** è disattivato: si installa caricando il file
  manifest.
- Un componente installato da Outlook sul web compare anche in Outlook per Mac, perché è legato
  all'account. Su iPhone compare solo se il manifest dichiara il telefono (`MobileFormFactor`). Il
  manifest di Varde lo dichiara (deciso con Fabrizio il 22 novembre 2026).
- Il client principale è **Outlook per Mac** (la nuova interfaccia). Il componente deve funzionare
  anche in Outlook sul web.

## Comportamento

### Pulsante

In lettura di una mail, nella barra dei comandi (e nel menu «…» quando la barra è piena), il
pulsante **Invia a Varde** con l'icona di Varde apre un pannello laterale.

### Pannello

Il pannello segue il `design.md` di Varde (token, Plus Jakarta Sans, densità), adattato alla
larghezza del pannello di Outlook (circa 320–350 px). Contenuto, dall'alto:

1. **Da:** mittente con indirizzo e **Oggetto:**, letti dalla mail, non modificabili.
2. **Tipo**: interruttore a scelte affiancate `Da fare` / `Da rispondere` (default `Da fare`).
3. **Titolo dell'attività**: campo di testo, precompilato con l'oggetto.
4. **Richiesta**: area di testo precompilata con l'inizio del corpo della mail (i primi 600
   caratteri circa, senza la parte citata delle risposte precedenti quando si riconosce).
   Fabrizio la accorcia alla frase che conta. Nota: in lettura Outlook non espone il testo
   selezionato, quindi non si può partire dalla selezione.
5. **Scheda**: elenco delle schede in corso e attive del contesto Lavoro, più «Attività sciolta»
   (default). Facoltativo.
6. **Scadenza**: data facoltativa.
7. Pulsante primario **Invia a Varde**.

Esito, nello stesso pannello, senza dialoghi, al posto del pulsante (è lì che si guarda dopo il
clic). I campi restano visibili ma non si modificano più:

- «Aggiunta all'Inbox di Varde» con un link **Apri Varde**;
- «Di nuovo nell'Inbox di Varde» se la mail era stata scartata (risposta `riaperta`);
- «Questa mail è già in Varde» se il Message-ID c'era già (risposta `doppione`), con dove si trova:
  «È nell'Inbox del Lavoro, da smistare» oppure «L'hai già smistata»;
- un errore leggibile accanto al campo (richiesta vuota) o in un riquadro sopra il pulsante se la
  chiamata fallisce. Il pulsante resta, e si può riprovare.

In fondo al pannello **Cambia il codice** riapre il campo del codice personale.

Una mail senza `internetMessageId` (bozze, alcune mail di sistema) non si può mandare: il pannello
lo dice e il pulsante è spento.

Le voci arrivano sempre nel contesto **Lavoro** e nell'**Inbox**, da smistare come le altre (la
scheda scelta nel pannello diventa la proposta, e «Crea l'attività» la accetta con un clic).

### Dati letti dalla mail (Office.js, `Office.context.mailbox.item`)

| Dato | Campo di Varde |
|---|---|
| `internetMessageId` | `messageId` |
| `conversationId` | `threadId` |
| `from.displayName`, `from.emailAddress` | `mittente` |
| `dateTimeCreated` | `data` |
| `subject` | `oggetto` |
| `body.getAsync(Text)` | base per `richiesta` |
| link per riaprire la mail in Outlook sul web, costruito dall'id dell'elemento | `riferimento` |
| `userProfile.emailAddress` | `casella` |

`dateTimeCreated` è l'ora in cui la mail è entrata nella casella, cioè l'ora di ricezione. Il link
è quello che Graph chiama `webLink`:
`https://outlook.office365.com/owa/?ItemID=<id REST>&exvsurl=1&viewmodel=ReadMessageItem`. L'id
REST viene da `convertToRestId`. Su iPhone l'id è già REST.

### Aprire la mail dall'app

Sull'iPhone «Apri la mail» apre l'app Outlook con `ms-outlook://emails/message/<id REST>?account=<casella>`,
e accanto c'è «Apri in Outlook sul web». Microsoft non documenta il link. È il formato che il
codice comune delle app di Microsoft (la scheda contatto) usa per aprire una mail. Varde ricava l'id
dal `riferimento` e l'indirizzo da `casella`. Le voci arrivate prima della 0.8.4 non hanno la
casella, e il link parte senza `account`. Il 22 novembre 2026 Fabrizio l'ha provato sull'iPhone, con
una mail mandata dalla 0.8.4: l'app Outlook apre la mail giusta.

Sul Mac «Apri la mail» apre Outlook sul web (dalla 0.8.5). La 0.8.4 usava il link dell'iPhone, e
Outlook per Mac rispondeva «Percorso sconosciuto nell'URL». Il 22 novembre 2026 ho letto il codice
di Outlook per Mac 16.112 e ho provato i link sul Mac di Fabrizio, leggendo l'esito nei log di
diagnostica di Outlook (`~/Library/Containers/com.microsoft.Outlook/Data/Library/Logs/Diagnostics`).
Risultati:

- Outlook per Mac accetta solo gli host `emails` ed `events`. Una mail si apre solo con
  `ms-outlook://emails/open/message?immutableID=<id>&account=<numero>`;
- `account` deve essere un numero, il codice interno dell'account in Outlook. Con l'indirizzo
  email la risposta è «No account in URL». Con 1, 2, 3 e 73 è «Failed to find account in URL». Il
  numero non compare nei dati di Outlook leggibili (il nuovo Outlook tiene gli account in un
  archivio proprietario) né nei log;
- la mail si indica con l'id «immutabile» di Exchange, che Office.js non dà. Senza un accesso a
  Microsoft Graph (registrazione dell'app nel tenant aziendale) Varde non lo può ottenere;
- Outlook per Mac accetta anche il collegamento universale
  `https://outlook.office.com/mail/MBX:<casella>/applink/read/<id>/?ai=…`, con l'indirizzo email
  (file `apple-app-site-association` di Microsoft). Aperto dal Mac però finisce nel browser
  predefinito (Brave) e non nell'app. Chrome e Brave non passano i collegamenti universali alle
  app. Con Safari come browser predefinito potrebbe funzionare, ma resta la questione dell'id
  immutabile.

Se un giorno servisse davvero l'app sul Mac, le strade sono due: Safari come browser predefinito
più una prova del collegamento universale con l'id REST, oppure l'accesso a Graph per avere l'id
immutabile.

### Message-ID e thread in forma unica

La stessa mail può arrivare dal pulsante e dal giro, e deve entrare una volta sola. Il 22 novembre
2026 non è stato possibile verificare dal codice che i due canali scrivano il Message-ID allo
stesso modo:

- il giro della posta non chiama ancora Varde, quindi nessun codice decide quale campo diventa il
  `messageId`;
- la procedura del giro (`WorkHub/email-analyzer.md`) dice solo che l'archivio ha coppie `.eml` +
  `.meta.json`, senza i campi;
- la cartella OneDrive dell'archivio non è leggibile dal terminale di sviluppo (blocco di macOS).

Per questo l'API riscrive gli identificativi in una forma unica, prima di salvarli e di
confrontarli, per tutte le rotte (`/ingresso/posta`, `/ingresso/thread`, `/outlook/voce`). Le
funzioni sono nel dominio (`packages/dominio/src/posta.ts`):

- `messageId`: senza spazi ai lati e sempre fra parentesi angolari (`<…@…>`). Un identificativo senza
  `@` (Gmail) resta com'è;
- `threadId`: nella forma REST di Exchange. Office.js può dare il `conversationId` nella forma EWS,
  che differisce solo per due caratteri (`/` al posto di `-`, `+` al posto di `_`). Graph e Power
  Automate usano la forma REST. Senza questa riscrittura una risposta inviata non chiuderebbe
  l'attività «da rispondere» nata dal pulsante.

Resta un rischio che la forma unica non copre. Se il giro usasse un identificativo diverso dal
Message-ID (per esempio l'id interno di Outlook, o il nome del file), la stessa mail entrerebbe due
volte. Il testo del giro deve quindi dire di usare `internetMessageId` del `.meta.json`, oppure
l'intestazione `Message-ID` del file `.eml`. Il primo giro che scrive in Varde lo controlla sui file
veri.

## Accesso e sicurezza

Il pannello gira dentro Outlook, in una vista web dove il login di Cloudflare Access è scomodo o
impossibile. Scelta:

- **Statici del componente pubblici**: manifest, pagina del pannello, script e icone sotto
  `https://varde.example.com/outlook/`. Su Cloudflare Access serve un'applicazione separata per il
  percorso `varde.example.com/outlook` con policy **Bypass** (tutti). Non contengono dati.
- **Due rotte dell'API raggiungibili senza Access**, protette da un **codice personale**:
  - `GET /outlook/schede`: titoli e id delle schede in corso e attive del contesto Lavoro;
  - `POST /outlook/voce`: crea la voce in Inbox, con le stesse regole di `/ingresso/posta`
    (idempotenza su `fonte` + `messageId`, `fonte` fissa a `outlook`).
  Su Cloudflare Access: applicazione separata per `varde.example.com/api/outlook` con policy
  **Bypass**. Tutte le altre rotte restano dietro Access come oggi.
- **Codice personale**: si genera in Varde, in **Impostazioni → Outlook** («Genera codice»;
  quando c'è già, «Genera un codice nuovo…» con una finestra che dice che il codice di adesso smette
  di funzionare). Varde lo mostra una volta sola e ne salva solo l'impronta SHA-256, nella tabella
  `codice_outlook` (una riga). Rigenerarlo invalida il precedente. Il codice è `varde_` più 32
  caratteri casuali (192 bit). Rotte: `GET /impostazioni/outlook` (`{generatoAt}`) e
  `POST /impostazioni/outlook/codice` (`{codice, generatoAt}`), dietro Access come le altre. Il pannello lo chiede al primo uso e lo salva in
  `Office.context.roamingSettings`, che Outlook sincronizza fra Mac, web e iPhone. Header:
  `Authorization: Bearer <codice>`.
- L'API accetta il codice **solo** sulle due rotte `/outlook/*`, e queste rotte accettano **solo**
  il codice (non i cookie di Access, anche in sviluppo). Il controllo sta in `apps/api/src/auth.ts`,
  sul modello della rotta riconosciuta da Fastify. Limite: 60 richieste al minuto per indirizzo IP
  (`CF-Connecting-IP`), contato prima del codice, con risposta 429. Risposta 401 generica («Codice
  non valido.») se il codice manca o è sbagliato.
- `POST /outlook/voce` non segna l'ora del giro della posta: il pulsante non è il giro.
- Le rotte di ingresso esistenti (`/ingresso/*`, service token) non cambiano.

Nota per Fabrizio: con il pulsante, testo di mail aziendali arriva sulla VPS personale, come già
avviene con il giro della posta.

## Manifest

- Manifest **XML** «solo componente aggiuntivo» (il formato che «Aggiungi da file» accetta e che
  Outlook per Mac supporta senza riserve). Il manifest JSON unificato è più recente ma meno sicuro
  da installare da file.
- Requisito minimo `Mailbox` 1.5 (le funzioni usate esistono da prima; 1.5 basta per Mac nuovo).
- Permessi: `ReadItem`.
- Punto di estensione: `MessageReadCommandSurface`, un solo pulsante che apre il pannello.
- `AppDomains`: `https://varde.example.com`, che è un segnaposto. Il dominio vero non sta nel repo.
  Quando il manifest si scarica dal sito, nginx sostituisce `https://varde.example.com` con
  `https://` più l'host della richiesta (`apps/web/nginx.conf`). Così lo stesso file vale per ogni
  installazione di Varde (decisione del 16 dicembre 2026).
- Icone 16, 25, 32, 48, 50, 64, 75, 80, 96, 128 e 144 px ricavate dall'icona di Varde
  (`npm run icone`), in `apps/web/public/outlook/`.
- Il file servito sta in `apps/web/public/outlook/manifest.xml` e si scarica da
  `https://varde.example.com/outlook/manifest.xml`; il README spiega come installarlo.
- La versione del manifest **non** segue quella dell'app. Outlook conserva il manifest caricato da
  file e non lo rilegge dal sito. Il pannello invece è una pagina web e si aggiorna da solo a ogni
  deploy. Il manifest cambia versione solo quando cambia lui (pulsanti, icone, permessi), e solo
  allora va ricaricato in Outlook. Prima versione: `1.0.0.0`.
- Il manifest dichiara anche l'iPhone: `VersionOverridesV1_1` con `MobileFormFactor` e
  `MobileMessageReadCommandSurface`, icone 25, 32 e 48 px nelle scale 1, 2 e 3.
- Il pannello ha una build a parte (`apps/web/vite.outlook.config.ts`, sorgente in
  `apps/web/outlook/` e `apps/web/src/outlook/`), con tutti i suoi file sotto `/outlook/`. La build
  dell'app mette script e caratteri sotto `/assets/`, che resta dietro Access: dentro Outlook il
  pannello non li vedrebbe. Il service worker dell'app non tocca `/outlook/`, e nginx serve
  `/outlook/` senza rimando a `index.html`.

## Installazione (passi di Fabrizio)

1. Scaricare `https://varde.example.com/outlook/manifest.xml`.
2. Aprire https://aka.ms/olksideload con l'account aziendale, **Miei componenti aggiuntivi →
   Componenti aggiuntivi personalizzati → + Aggiungi un componente aggiuntivo personalizzato →
   Aggiungi da file**, scegliere il file e confermare.
3. In Varde, **Impostazioni → Outlook → Genera codice**, e copiarlo.
4. In Outlook per Mac aprire una mail, **Invia a Varde**, incollare il codice al primo uso.

Il pannello si può aprire anche nel browser (`https://varde.example.com/outlook/pannello.html`): fuori
da Outlook dice cos'è e offre il manifest da scaricare. Lo stesso link c'è in Varde, in
Impostazioni → Outlook, «Scarica il manifest».

## Test

- Dominio/API: costruzione della voce dai dati di Office.js (pulizia del corpo, taglio, citazioni),
  idempotenza, rifiuto senza codice o con codice sbagliato, codice accettato solo su `/outlook/*`.
- Web: test di montaggio del pannello con un `Office` finto (dati della mail, invio riuscito,
  doppione, errore).
- Il manifest va validato con lo strumento ufficiale di Microsoft: `npm run manifest`. Il 22 novembre
  2026 risponde «The manifest is valid», con Outlook su iOS fra le piattaforme. Un test controlla
  anche che ogni file nominato dal manifest esista sotto `/outlook/` con la misura giusta.

Dove sono: `packages/dominio/src/posta.test.ts`, `apps/api/src/routes/outlook.test.ts`,
`apps/web/src/outlook/pannello.render.test.tsx`, `apps/web/src/outlook/manifest.test.ts`,
`apps/web/src/ui/viste/outlook.render.test.tsx`.

## Fuori da questo lavoro

- Componente per Gmail: per la posta personale resta il giro programmato.
- Indirizzo di inoltro via Cloudflare Email Routing: alternativa non necessaria finché il
  componente funziona.

## Decisioni prese durante lo sviluppo

Prese il 22 novembre 2026. Si cambiano dopo averle provate.

- **iPhone**: il manifest dichiara il telefono (scelta di Fabrizio). Sul telefono il pannello è a
  schermo intero. Le misure le decide il puntatore e non la larghezza: il pannello di Outlook sul Mac
  è largo circa 320 px, meno dei 700 px che nell'app vogliono dire «iPhone». Al tocco il testo sale
  a 15 px e i comandi a 44 px, con il mouse restano le misure del Mac.
- **Mail scartata**: se il giro aveva portato la mail e Fabrizio l'aveva scartata, il pulsante la
  rimette in Inbox, da smistare, con i dati del pannello e in cima alle voci. Altrimenti il pannello
  direbbe «già in Varde» per una voce che non si vede da nessuna parte. Una mail ancora da
  smistare, o già smistata, resta com'è.
- **Ora del giro**: una mail mandata con il pulsante non cambia «ultimo giro della posta» in Inbox.
- **Versione del manifest**: indipendente da quella dell'app (vedi «Manifest»).
- **Esito**: compare al posto del pulsante, non in cima al pannello.
