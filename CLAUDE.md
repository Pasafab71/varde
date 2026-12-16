# Istruzioni per il lavoro su questo repo

**Varde** è l'app personale di Fabrizio per gestire le cose da fare (Lavoro e Personale), con
Aree, progetti e schede, deleghe, focus sulle schede in corso, ricorrenti, viste Domani e Settimana,
riunioni con resoconto e minuta e ingresso dalla posta e da Claude. PWA
installata su Mac e iPhone, servita dalla VPS tramite Coolify sul dominio scritto nella configurazione di Coolify. Comandi e passi
di messa in produzione sono nel `README.md`.

Prima di scrivere codice leggi, in quest'ordine:

1. `docs/analisi-funzionale.md`: cosa fa l'app e perché. È la fonte di verità del comportamento.
2. `docs/design-tecnico.md`: architettura, modello dei dati, API, job, notifiche, deploy.
3. `docs/piano-di-lavoro.md`: le fasi, con i criteri di accettazione. Si lavora una fase alla volta.
4. `docs/bozza-interfaccia/README.md` e le schermate in `docs/bozza-interfaccia/anteprima/`
   (HTML autonomi, si aprono nel browser). L'interfaccia va costruita **esattamente** come lì:
   struttura, sezioni, testi, comandi. Il README dice cosa è bozza e cosa va reso con i token.

Analisi e brainstorming si fanno in un progetto Claude separato. Se durante lo sviluppo emerge una
scelta funzionale che i documenti non coprono e hai una proposta valida, **decidi**: scrivi la
decisione nel documento giusto nello stesso commit e segnalala a Fabrizio nel riepilogo. Chiedi solo
quando una proposta valida non c'è. Si fa sempre in tempo a cambiare dopo averla provata (regola
data da Fabrizio il 17 novembre 2026).

## Come si lavora con Fabrizio

- Lingua: italiano per codice (nomi di dominio), commenti, commit, interfaccia e documenti.
- Una domanda alla volta, mai batterie di domande o scelte multiple.
- Stile diretto e operativo, senza imbottiture.
- Quando gli serve fare qualcosa a mano (Coolify, Cloudflare, DNS), indica esattamente cosa e
  dove, senza inventare percorsi di menu non verificati: se non sei sicuro del percorso, dillo.
- Regole di scrittura per tutti i testi (interfaccia, documenti, note di versione):
  - titoli che nominano l'argomento, senza slogan, senza «non X, ma Y», senza domande, senza
    articolo iniziale;
  - mai il trattino lungo negli incisi: virgole o parentesi; punto o due punti fra frasi autonome;
  - trattino medio negli intervalli (8:30–20:00), trattino normale nelle parole composte.

## Struttura

Monorepo npm workspaces, stesso stack di Fjorden (`../Gantt-planner`, consultabile come
riferimento per auth, Drizzle, Dockerfile, test di montaggio):

- `packages/dominio` (`@todo/dominio`): logica pura, nessuna dipendenza da browser, React o DB.
  Ordinamento per urgenza, rinvii, prossima azione, ricorrenze, solleciti, calendario lavorativo
  e festivi, collocazione per giorno di Domani e Settimana. Tutto testato con Vitest.
- `apps/api` (`@todo/api`): Fastify + Drizzle + PostgreSQL. Applica le regole del dominio, persiste,
  esegue i job (rinvio notturno, ricorrenze, notifiche).
- `apps/web` (`@todo/web`): React + Vite, PWA (manifest + service worker), Web Push.

## Versione

La versione è in **`apps/web/package.json`** ed è mostrata in fondo alla barra laterale. È l'unica
fonte.

**Ogni modifica che va in produzione incrementa la patch** (`npm run versione`), nello stesso
commit della modifica. Ogni incremento porta le sue note in
`apps/web/src/ui/versioni/noteVersioni.ts`, in cima all'elenco, scritte per chi usa l'app (cosa può
fare adesso, cosa non si rompe più), senza nomi di file o numeri di PR. Un test confronta la prima
voce con la versione del `package.json` e fallisce se mancano le note. Minor e major li decide
Fabrizio: se un lavoro merita un minor, proponilo.

L'incremento sta nel commit e non nel build, perché il Dockerfile esegue il build anche dentro
Coolify (stesso motivo spiegato nel CLAUDE.md di Fjorden).

## Front-end

- `design.md` (adattato da `../Gantt-planner/design.md`) è vincolante:
  Plus Jakarta Sans self-hosted, accento teal unico, token semantici e nessun colore scritto a mano,
  6 gradini di testo, tema chiaro e scuro, barra laterale scura in entrambi i temi.
- Differenze rispetto a Fjorden, da scrivere nel `design.md`:
  - su iPhone le aree di tocco sono almeno 44 px e il testo base sale a 15 px;
  - i colori delle schede e delle Aree sono **dati dell'utente**: tavolozza in
    `packages/dominio/src/colori.ts` (la usa anche l'API), che la web app prende da
    `apps/web/src/ui/coloriDato.ts`;
  - niente `alert`, `confirm`, `prompt`: errori accanto al campo, conferme in una finestra che dice
    cosa si perde, richieste in una finestra con i campi giusti (come i componenti di Fjorden).
- Viste nuove: monta anche il test di montaggio (`*.render.test.tsx`), perché typecheck e build non
  eseguono React.

## Test

```bash
docker compose up -d     # Postgres locale: senza, i test dell'API si saltano in silenzio
npm test
npm run typecheck
```

Con Postgres acceso i test dell'API devono essere tutti eseguiti, nessuno saltato. Girano sul
database `varde_test`, che svuotano a ogni prova: quello di sviluppo non si tocca. Prima di chiudere una modifica all'interfaccia: `npm run contrasto` e `npm run gesti`.

Il dominio va coperto per primo e meglio di tutto: ogni regola di `docs/analisi-funzionale.md`
(rinvio notturno, ordinamento, solleciti, ricorrenze, Domani e Settimana, festivi) ha i suoi test, con date
fisse e fuso Europe/Rome esplicito. Nessun test dipende dall'ora reale: il tempo si inietta.

## Produzione

- **Nel repo niente dati reali** (regola del 16 dicembre 2026). Il repo deve poter essere pubblico e
  servire anche a chi installa Varde per sé. Test, documenti e bozze usano nomi inventati per Aree,
  progetti, persone, aziende e indirizzi. Non si copiano titoli di riunioni, mail o impegni veri, e
  non si aggiungono schermate con dati veri. Dominio, team Access ed email stanno nelle variabili
  d'ambiente su Coolify. I dati veri stanno solo nel database.
- Deploy automatico su Coolify a ogni push su `main` (come Fjorden). Branch per modifica, PR, merge.
- **Coolify taglia il prefisso `/api`**: le rotte Fastify stanno a root.
- Migrazioni Drizzle solo **additive**, eseguite all'avvio dell'API.
- I job programmati girano dentro l'API con un lock su Postgres (advisory lock), così un riavvio o
  due istanze non eseguono due volte il rinvio notturno.
- Fuso orario di riferimento per tutte le regole: `Europe/Rome`, indipendente dal fuso del server.
