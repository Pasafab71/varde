# Varde

Le cose da fare di Fabrizio, di lavoro e personali, in un posto solo. Web app per il Mac (nel Dock)
e per l'iPhone (nella schermata Home), servita da Coolify su un dominio proprio, dietro
Cloudflare Access.

Negli esempi di questo file il dominio è `varde.example.com`, la zona Cloudflare è `example.com` e il
team Access è `mioteam`. Al loro posto metti i tuoi. Dominio, team e email non stanno nel codice:
stanno nelle variabili d'ambiente su Coolify (passo 6). I dati stanno solo nel database.

Per installare una Varde tua, anche su Windows, leggi `INSTALLAZIONE.md`.

Prima di lavorare sul codice leggi `CLAUDE.md` e i documenti in `docs/`. Per l'interfaccia leggi
anche `design.md`.

## Struttura

```
packages/dominio   @todo/dominio   logica pura (regole, date, urgenza), testata con Vitest
apps/api           @todo/api       Fastify, Drizzle, PostgreSQL. Rotte a root: Coolify toglie /api
apps/web           @todo/web       React e Vite, PWA con manifest e service worker
scripts/                           icone, verifica del contrasto, verifica dei gesti
```

## Comandi

Requisiti: Node 22 e Docker.

```bash
npm install
docker compose up -d                        # Postgres locale sulla porta 5433
cp apps/api/.env.example apps/api/.env      # solo la prima volta: bypass di sviluppo già attivo
npm run db:migrate --workspace apps/api     # applica le migrazioni
npm run dev:api                             # API su http://localhost:3002
npm run dev                                 # web app su http://localhost:5174
npm run dev:outlook --workspace apps/web    # pannello di Outlook su http://localhost:5175/outlook/pannello.html
```

Le porte sono diverse da quelle di Fjorden (5432, 3001, 5173), così i due progetti girano insieme.

```bash
npm test             # dominio, API, web. Senza Postgres i test sul database si saltano in silenzio
npm run typecheck
npm run contrasto    # contrasto WCAG dei token, nei due temi
npm run gesti        # niente dialoghi nativi, finestre a mano, colori fuori dai token
npm run build        # build della web app e del pannello di Outlook in apps/web/dist
npm run manifest     # valida il manifest di Outlook con lo strumento di Microsoft (serve la rete)
npm run versione     # incrementa la patch: va fatto in ogni modifica che va in produzione
npm run icone        # rigenera le icone dell'app e del componente per Outlook in apps/web/public
```

Con Postgres acceso i test dell'API non devono avere test saltati (alla 0.8.0 sono **75/75**). Se ne
vedi qualcuno saltato, il database non c'era e il livello dati non è stato provato. I test usano il
database `varde_test`, che svuotano a ogni prova: i dati di sviluppo non si toccano.

In sviluppo l'API non verifica Cloudflare Access (`AUTH_DEV_BYPASS=1` nel `.env`): la persona è
quella di `DEV_UTENTE_EMAIL`. Gli header `X-Utente-Email` e `X-Servizio-Client-Id` simulano
un'altra persona o un service token:

```bash
curl -s localhost:3002/utente
curl -s localhost:3002/ingresso/stato -H 'X-Servizio-Client-Id: prova.access'
```

## Messa in produzione: i passi a mano

Questi passi si fanno una volta sola. Dopo, ogni push su `main` ridistribuisce API e web app.

I percorsi di Coolify e del DNS sono quelli della guida di Fjorden (`../Gantt-planner/docs/Deploy-Coolify.md`),
che hai già seguito. Quelli di Cloudflare Zero Trust non li ho potuti verificare: Cloudflare ha
riorganizzato quel menu più volte. Dove il nome di una voce non torna, è la stessa schermata in cui
hai creato l'applicazione Access e il service token di Fjorden.

### 1. Repository su GitHub

1. Crea il repository privato `<utente>/varde` e caricaci il codice. Dalla cartella del progetto:
   ```bash
   gh repo create <utente>/varde --private --source . --remote origin --push
   ```
2. Dai accesso al repository alla GitHub App di Coolify: su GitHub, **Settings → Applications →
   Installed GitHub Apps →** la GitHub App di Coolify **→ Configure**. In **Repository access** aggiungi `varde`
   e salva.

### 2. DNS su Cloudflare

1. In **dash.cloudflare.com**, zona **example.com → DNS → Records → Add record**.
2. Copia il record di `planner`: stesso tipo e stesso valore. Nome `varde`, **Proxy status:
   Proxied** (nuvola arancione).
3. Il certificato fra Cloudflare e la VPS deve valere anche per `varde.example.com`. Se per
   `planner.example.com` usi un **Origin Certificate** di Cloudflare, controlla in **SSL/TLS →
   Origin Server** che copra `*.example.com`. Se copre solo `planner.example.com`, ne serve uno nuovo
   per `varde.example.com`, da installare come hai fatto per Fjorden. Questo passo non lo conosco nel
   dettaglio della tua VPS.

### 3. Service token

Serve al giro della posta e a Claude per scrivere nell'app dal Mac (Fase 5). Si crea adesso perché
la policy dell'applicazione Access lo nomina.

1. In **Zero Trust** (one.dash.cloudflare.com): **Access → Service auth → Service Tokens → Create
   Service Token**.
2. Nome `varde-mac`. Durata: **Non-expiring**, oppure un anno se preferisci rinnovarlo.
3. Copia **Client ID** e **Client Secret**. Il segreto si vede una volta sola: conservali entrambi
   nel Portachiavi del Mac. Il Client ID serve al passo 6.

### 4. Applicazione Cloudflare Access

1. In **Zero Trust: Access → Applications → Add an application → Self-hosted**.
2. **Application name**: `Varde`.
3. **Session Duration**: **1 month**, il valore più lungo. È quello che evita di rifare il login a
   ogni apertura dell'app dal Dock e dalla schermata Home.
4. **Domain**: sottodominio `varde`, dominio `example.com`, percorso vuoto. Così Access copre sia la
   web app sia l'API sotto `/api`.
5. Metodo di login: lo stesso di Fjorden (One-time PIN).
6. Due policy:
   - `Fabrizio`: **Action: Allow**, **Include → Emails →** la tua email di Cloudflare Access;
   - `Service token Varde`: **Action: Service Auth**, **Include → Service Token → varde-mac**.
7. Salva. Poi riapri l'applicazione e copia l'**Application Audience (AUD) Tag**: serve al passo 6.

### 5. PostgreSQL su Coolify

Su Coolify Varde ha un progetto dedicato, **varde**, con tre risorse: `varde-db` (questo passo),
`varde:api` (passo 6) e `varde:web` (passo 7).

1. Nel progetto **varde**: **+ New → Database → PostgreSQL 16**.
2. Nome `varde-db`. Utente e password li genera Coolify.
3. Attiva i **backup automatici**: giornalieri, alle 3:00.
4. Non esporre la porta pubblicamente.
5. Copia la **connection string interna**: è il `DATABASE_URL` del passo 6.

### 6. API su Coolify

1. Nel progetto **varde**: **+ New → Application → da GitHub** (con la GitHub App di Coolify),
   repository `<utente>/varde`, branch `main`. La risorsa si chiama `varde:api`.
2. **Build pack: Dockerfile**. Percorso del Dockerfile `apps/api/Dockerfile`, contesto di build la
   radice del repository (`/`).
3. **Porta: 3002**.
4. **Alias di rete: `varde-api`**.
5. **Health check**: in **Configuration → Healthcheck**, poi **Enable Healthcheck**.

   | Campo | Valore |
   |---|---|
   | Host | `127.0.0.1` |
   | Porta | `3002` |
   | Percorso | `/health` |
   | Metodo | `GET` |
   | Start period | 30 secondi |

   ⚠️ L'host è `127.0.0.1` e non `localhost`. Nel container `localhost` risolve all'indirizzo
   IPv6, mentre l'API ascolta solo su IPv4. Con `localhost` il controllo fallisce con «Connection
   refused». Nell'immagine c'è `wget` e non `curl`. Va bene così, perché Coolify usa `wget`.
6. **Dominio: `https://varde.example.com/api`**. Coolify inoltra `/api/*` all'API togliendo il
   prefisso, e l'API ha le rotte a root.
7. **Variabili d'ambiente**:

   | Variabile | Valore |
   |---|---|
   | `DATABASE_URL` | la connection string interna del passo 5 |
   | `UTENTE_EMAIL` | la tua email di Cloudflare Access, la stessa della policy `Fabrizio` |
   | `ACCESS_TEAM_DOMAIN` | `mioteam.cloudflareaccess.com` |
   | `ACCESS_AUD` | l'AUD del passo 4 |
   | `SERVICE_TOKEN_IDS` | il Client ID del passo 3 |
   | `FUSO` | `Europe/Rome` |

   **Non** impostare `AUTH_DEV_BYPASS`. Senza `UTENTE_EMAIL`, `ACCESS_TEAM_DOMAIN` o `ACCESS_AUD` l'API non parte, e il
   log dice quale variabile manca.
8. **Deploy**. Nel log devono comparire «Migrazioni applicate.» e poi l'avvio del server.

### 7. Web app su Coolify

1. Nel progetto **varde**: **+ New → Application → da GitHub**, stesso repository, branch `main`.
   La risorsa si chiama `varde:web`.
2. **Build pack: Dockerfile**. Percorso `apps/web/Dockerfile`, contesto di build la radice (`/`).
3. **Porta: 80**. Nessuna variabile d'ambiente.
4. **Dominio: `https://varde.example.com`**.
5. **Deploy**.

### 8. Verifica

1. Sul Mac apri **https://varde.example.com** in Safari. Cloudflare chiede il login, poi compare
   Varde: barra laterale scura, interruttore Lavoro / Personale, in fondo «Varde versione 0.1.0».
   In cima alla vista non deve esserci nessuna banda rossa.
   - «Questo account non è autorizzato a usare Varde»: `UTENTE_EMAIL` è diversa dall'email del login.
   - «Il server non risponde» o un errore del server: l'API non è raggiungibile su `/api`. Controlla
     dominio e log dell'API su Coolify.
2. Dal Terminale del Mac, con i valori del passo 3:
   ```bash
   curl -s https://varde.example.com/api/ingresso/stato \
     -H "CF-Access-Client-Id: <Client ID>" -H "CF-Access-Client-Secret: <Client Secret>"
   ```
   Deve rispondere `{"stato":"ok","versione":"<versione>","chi":"<Client ID>",…}`. Con gli stessi header,
   `https://varde.example.com/api/utente` deve rispondere 403: il service token entra solo sulle
   rotte di ingresso.

### 9. Installazione su Mac e iPhone

- **Mac**: in Safari, con Varde aperta, **Archivio → Aggiungi al Dock…**, poi **Aggiungi**. Al primo
  avvio dal Dock Cloudflare chiede di nuovo il login, perché l'app del Dock ha i suoi cookie,
  separati da Safari. Poi non lo chiede più fino alla scadenza della sessione (un mese).
- **iPhone**: in Safari apri **varde.example.com** e fai il login. Tocca **Condividi**, poi
  **Aggiungi alla schermata Home**. Il nome proposto è «Varde»: tocca **Aggiungi**. Se compare
  l'opzione per aprirla come app web, lasciala attiva. Al primo avvio dall'icona Cloudflare chiede
  il login ancora una volta, per lo stesso motivo del Mac.

Criterio di accettazione della Fase 0: chiudi e riapri l'app, sul Mac e sull'iPhone. Si apre senza
chiedere il login, mostra il guscio e la versione (sull'iPhone la versione è in fondo ad **Altro**).

### 10. Notifiche su Mac e iPhone

Le chiavi del Web Push non richiedono passi su Coolify: l'API le genera al primo avvio e le
conserva nel database.

1. Sul Mac apri Varde **dal Dock** (non da una scheda di Safari), vai in **Impostazioni** (in fondo
   alle voci della barra laterale) e premi **Attiva notifiche**. macOS chiede il permesso: consenti.
   Poi **Manda una prova**: deve arrivare la notifica «Le notifiche funzionano su questo
   dispositivo».
2. Sull'iPhone apri Varde **dall'icona nella schermata Home** (serve iOS 16.4 o successivo), poi
   **Altro → Impostazioni → Attiva notifiche** e consenti. Da Safari le notifiche non funzionano: la
   vista lo dice.
3. Le notifiche arrivano su tutti i dispositivi attivati: alle 9:00 il riepilogo dei solleciti.

### 11. Giro della posta e punto di ripresa di Claude

Il giro della posta e Claude entrano dalle rotte di ingresso con il service token del passo 3. Le
rotte, con gli esempi `curl`, sono in `docs/api-ingresso.md`.

1. Prova l'ingresso sulla produzione, dal Terminale del Mac:
   ```bash
   VARDE_URL=https://varde.example.com/api CF_ACCESS_CLIENT_ID=<Client ID> CF_ACCESS_CLIENT_SECRET=<Client Secret> scripts/prova-ingresso.sh
   ```
   La prima volta risponde `"create":1`, la seconda `"doppioni":1`. In Varde, nel contesto Lavoro,
   l'Inbox ha la voce «Prova dell'API di ingresso»: scartala.
2. Nella skill del giro della posta (fuori da questo repo) aggiungi le chiamate a `/ingresso/posta`
   e `/ingresso/thread`, come descritto in `docs/api-ingresso.md`.
3. Per il punto di ripresa scritto da Claude, installa la skill di `docs/skill-aggiorna-todo.md` e
   metti sul Mac le variabili `VARDE_CF_ACCESS_CLIENT_ID` e `VARDE_CF_ACCESS_CLIENT_SECRET`.

### 12. Componente per Outlook «Invia a Varde»

Il pulsante dentro Outlook manda la mail aperta nell'Inbox del Lavoro. Analisi e decisioni sono in
`docs/componente-outlook.md`. Il pannello gira dentro Outlook, dove il login di Cloudflare Access
non si può fare: per questo due percorsi stanno fuori da Access. Le rotte dell'API su quel percorso
accettano solo il codice personale generato in Varde.

1. In **Zero Trust: Access → Applications**, due applicazioni nuove di tipo **Self-hosted**, come al
   passo 4. Ognuna ha una sola policy, con **Action: Bypass** e **Include → Everyone**:
   - `Varde Outlook`: sottodominio `varde`, dominio `example.com`, percorso `outlook`. Contiene
     pannello, manifest e icone, nessun dato;
   - `Varde API Outlook`: sottodominio `varde`, dominio `example.com`, percorso `api/outlook`.
   L'applicazione `Varde` del passo 4 resta com'è. Access applica l'applicazione con il percorso
   più specifico, quindi tutto il resto resta dietro il login.
2. Prova dal Terminale del Mac. Tutte e tre le righe devono rispondere come indicato:
   ```bash
   curl -s -o /dev/null -w "%{http_code}\n" https://varde.example.com/outlook/manifest.xml   # 200
   curl -s https://varde.example.com/api/outlook/schede                                     # {"errore":"Codice non valido."}
   curl -s -o /dev/null -w "%{http_code}\n" https://varde.example.com/api/utente            # 302 o 403: resta dietro Access
   ```
3. In Varde, **Impostazioni → Outlook → Genera codice**, poi **Copia**. Lo stesso riquadro ha
   **Scarica il manifest**, che salva `varde-outlook.xml`.
4. Apri https://aka.ms/olksideload con l'account aziendale, **Miei componenti aggiuntivi →
   Componenti aggiuntivi personalizzati → + Aggiungi un componente aggiuntivo personalizzato →
   Aggiungi da file**, scegli il file del manifest e conferma.
5. In Outlook per Mac apri una mail e premi **Invia a Varde** (nella barra dei comandi, o nel menu
   «…» se la barra è piena). Al primo uso il pannello chiede il codice: incollalo. Outlook lo ricorda
   anche sul web e su iPhone.

Il pannello si aggiorna da solo a ogni deploy. Il manifest va ricaricato in Outlook solo quando
cambia la sua `<Version>` (oggi `1.0.0.0`): prima si toglie il componente vecchio, poi si aggiunge il
file nuovo.
