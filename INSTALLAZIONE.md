# Installazione di una Varde tua

Questa guida è per chi vuole una Varde sua, partendo dal codice di Fabrizio. Spiega come fare il
fork, come lavorare al codice su Windows e come mettere l'app in produzione sul tuo server.

Varde è pensata per una persona sola e non ha utenze. Chi entra vede tutti i dati. Per questo
l'accesso è limitato a una sola email, sia in Cloudflare Access sia nell'API, e la Varde di
Fabrizio resta solo sua. Ognuno ha la sua installazione, il suo database e il suo dominio. Nel repo non ci sono dati. I tuoi dati staranno solo nel database del tuo server.

## Cosa serve

- Un account GitHub.
- Sul PC con Windows: Git per Windows, Node.js 22 e Docker Desktop. Docker Desktop su Windows usa
  WSL 2. Se l'installazione chiede di attivarlo, accetta.
- Per la produzione: un server con Coolify, un dominio gestito da Cloudflare e Cloudflare Zero Trust
  per il login. Il piano gratuito di Zero Trust basta.
- Facoltativo: Claude Code. Le istruzioni per Claude stanno in `CLAUDE.md`.

## Fork e copia sul PC

1. Apri https://github.com/Pasafab71/varde e premi **Fork**. Il fork è una copia tua. Le modifiche
   che fai lì non toccano la Varde di Fabrizio.
2. Apri PowerShell e scarica il tuo fork in una cartella con un percorso corto. Alcune cartelle di
   `node_modules` hanno nomi lunghi, e un percorso corto evita problemi.

   ```powershell
   mkdir C:\code
   cd C:\code
   git clone https://github.com/<tuo-utente>/varde.git
   cd varde
   npm install
   ```

Il repo contiene un file `.gitattributes` che tiene gli a capo in formato Linux anche su Windows.
Non serve cambiare le impostazioni di Git.

## Sviluppo in locale

Avvia Docker Desktop. Poi, nella cartella del progetto:

```powershell
docker compose up -d                            # Postgres locale sulla porta 5433
Copy-Item apps\api\.env.example apps\api\.env   # solo la prima volta
npm run db:migrate --workspace apps/api         # crea le tabelle
npm run dev:api                                 # API su http://localhost:3002
```

In un secondo terminale:

```powershell
npm run dev                                     # web app su http://localhost:5174
```

In sviluppo non c'è Cloudflare. Il file `apps\api\.env` ha `AUTH_DEV_BYPASS=1`, quindi l'API ti
riconosce come `DEV_UTENTE_EMAIL`. Puoi mettere lì la tua email.

Prima di ogni modifica che va in produzione esegui i controlli:

```powershell
npm test             # con Docker acceso girano anche tutti i test sul database
npm run typecheck
npm run contrasto
npm run gesti
```

Se Postgres non è acceso, i test sul database si saltano senza errori. Controlla che nel risultato
dei test dell'API non ci siano test saltati.

Lo script `scripts\prova-ingresso.sh` è per bash. Su Windows si lancia da Git Bash, che si installa
con Git per Windows.

## Cose da adattare a te

- **Istruzioni per Claude.** `CLAUDE.md` è scritto per Fabrizio. Nomina lui e descrive il suo
  modo di lavorare. Nel tuo fork riscrivi la parte iniziale e la sezione «Come si lavora con Fabrizio». Le
  regole tecniche (test, migrazioni, versione, niente dati reali) conviene tenerle.
- **Fuso orario.** Tutte le regole usano `Europe/Rome`. Si cambia con la variabile `FUSO`.
- **Festivi.** Il calendario lavorativo ha i festivi nazionali e il 29 giugno, patrono di Roma. Se
  lavori in un'altra città, cambia il patrono in `packages/dominio/src/calendario.ts` e aggiorna i
  test in `packages/dominio/src/calendario.test.ts`.
- **Componente per Outlook.** Nel manifest `apps/web/public/outlook/manifest.xml` metti un `<Id>`
  nuovo. Così Outlook non lo confonde con quello di Fabrizio, se lavorate nella stessa
  organizzazione. In PowerShell un identificativo nuovo si genera con `[guid]::NewGuid()`. Il
  dominio nel manifest invece non va cambiato. Lo inserisce il server quando scarichi il file da
  Varde, in **Impostazioni**.
- **Automatismi.** Fabrizio usa alcuni automatismi che non stanno nel repo: il giro della posta, lo
  script che manda il calendario di Outlook dal Mac, le note vocali e alcune skill di Claude. Nel
  repo c'è solo l'API che li riceve, descritta in `docs/api-ingresso.md`. Su Windows vanno rifatti
  con strumenti tuoi.

## Messa in produzione

Segui la sezione «Messa in produzione: i passi a mano» del `README.md`, dal passo 1 al passo 12.
Negli esempi il dominio è `varde.example.com`, la zona Cloudflare è `example.com` e il team Access è
`mioteam`. Al loro posto metti i tuoi valori.

Il README è scritto per il server di Fabrizio, dove Coolify e Cloudflare erano già pronti. Per te
cambiano questi punti:

- **Coolify.** Va installato sul server prima di tutto. Segui la documentazione di Coolify.
- **Passo 1.** Il repository ce l'hai già, ed è il tuo fork. Dai alla GitHub App di Coolify l'accesso
  al fork.
- **Passo 2.** Il README copia un record DNS che Fabrizio aveva già. Tu crea un record nuovo che
  punta al tuo server, con il proxy di Cloudflare attivo (nuvola arancione).
- **Passi 3, 4 e 12.** L'applicazione Access, il service token e le due eccezioni per Outlook
  stanno nel tuo team di Zero Trust. Nella policy metti la tua email.
- **Passo 6.** Sull'API servono queste variabili d'ambiente. Senza `UTENTE_EMAIL`,
  `ACCESS_TEAM_DOMAIN` o `ACCESS_AUD` l'API non parte, e il log dice quale variabile manca.

  | Variabile | Valore |
  |---|---|
  | `DATABASE_URL` | la connection string interna del database su Coolify |
  | `UTENTE_EMAIL` | la tua email, la stessa del login su Cloudflare Access |
  | `ACCESS_TEAM_DOMAIN` | il tuo team, per esempio `mioteam.cloudflareaccess.com` |
  | `ACCESS_AUD` | l'AUD dell'applicazione Access di Varde |
  | `SERVICE_TOKEN_IDS` | il Client ID del service token |
  | `FUSO` | `Europe/Rome`, oppure il tuo fuso |

- **Passi 9 e 10.** Il README parla di Mac e iPhone. Su Windows apri Varde in Edge o in Chrome e
  installala come app, dalla voce del menu del browser che installa il sito come app. Le notifiche
  si attivano da Varde, in **Impostazioni → Attiva notifiche**.
- **Passo 11.** Lo script di prova si lancia da Git Bash, con l'indirizzo della tua API:

  ```bash
  VARDE_URL=https://<tuo-dominio>/api CF_ACCESS_CLIENT_ID=<Client ID> CF_ACCESS_CLIENT_SECRET=<Client Secret> scripts/prova-ingresso.sh
  ```

Su Coolify attiva i backup automatici del database (passo 5). I tuoi dati stanno solo lì.

Dopo questi passi, ogni push sul `main` del tuo fork va in produzione sul tuo server.

## Aggiornamenti dalla Varde di Fabrizio

Nella pagina del tuo fork su GitHub il pulsante **Sync fork** porta da te le modifiche di Fabrizio.
Se tu hai cambiato gli stessi file, GitHub non riesce a unirli da solo. In quel caso uniscili sul
PC:

```powershell
git remote add upstream https://github.com/Pasafab71/varde.git   # solo la prima volta
git fetch upstream
git merge upstream/main
```

Fai attenzione al database. Le migrazioni stanno in `apps/api/drizzle/`, con un registro numerato.
Se tu e Fabrizio aggiungete migrazioni ciascuno per conto suo, i numeri si scontrano e unire le
modifiche diventa difficile. Per cambiare le tabelle conviene proporre la modifica a Fabrizio con
una pull request. Così la migrazione nasce in un posto solo e arriva a tutti e due.

## Proposte di modifica a Fabrizio

Se una modifica serve anche a Fabrizio, apri una pull request dal tuo fork verso
`Pasafab71/varde`. Il `main` di Fabrizio è protetto. Una modifica entra solo con una pull request, e
decide lui se unirla.

Per una pull request valgono le regole del repo, descritte in `CLAUDE.md`:

- Testi, nomi nel codice e commit sono in italiano.
- Nel repo niente dati reali. Nei test e nei documenti si usano solo nomi inventati.
- Test, typecheck, contrasto e gesti devono passare.
- Una modifica che va in produzione incrementa la versione con `npm run versione` e aggiunge le
  sue note in `apps/web/src/ui/versioni/noteVersioni.ts`.
