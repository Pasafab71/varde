# Varde – specifica Progetti, Riunioni e posta ridotta

Data: 27 novembre 2026
Versione di partenza: 0.9.0 (proposta per Fabrizio: 0.10.0, perché aggiunge due concetti nuovi)
Mockup di riferimento: `docs/bozza-interfaccia/progetti-riunioni/progetti-riunioni.html`, pagina HTML
autonoma con sei schermate (si passa dall'una all'altra con la barra in alto). Mockup vivo, su cui
Fabrizio può commentare: https://claude.ai/artifact/YXz6qcwwi98M3t52s3jNEe. Guardala prima di
implementare: è il riferimento visivo. I dati del mockup sono d'esempio.

Questa specifica nasce dall'analisi fatta con Fabrizio il 27 novembre 2026 nel progetto Assistente
Personale. Fabrizio spegne WorkHub, la dashboard su file che usava finora per riunioni, posta e
contesto, e porta in Varde quello che gli serve, in una forma nuova. Testualmente: *«voglio spegnere
workhub del tutto. E non tutto quello che è in workhub lo voglio portare su Varde, almeno non nella
stessa modalità. Perché Workhub, fatto in questo modo, non riesco ad usarlo. Varde invece è molto
efficace per farmi vedere cosa devo fare e lo uso meglio.»*

La divisione scritta in `docs/analisi-funzionale.md`, capitolo «Posta» («l'app è l'unico posto delle
azioni, WorkHub tiene il contesto») non vale più: va riscritta con quello che decide questa
specifica.

## Sintesi delle modifiche

1. **Progetti**: un livello facoltativo fra Area e scheda.
2. **Riunioni**: un oggetto nuovo, con il resoconto, la minuta, i partecipanti, la serie e le cose da
   fare nate dalla riunione. Vista Riunioni, pagina della riunione, sezioni Riunioni nelle pagine di
   Area, progetto e scheda.
3. **Riunioni nuove** nel pannello di Oggi, finché non si aprono.
4. **Inbox raggruppata per riunione**: le voci nate dalla stessa riunione stanno insieme, sotto la
   riunione.
5. **Ingresso**: `POST /ingresso/riunione` (anche per importare una volta i resoconti di WorkHub),
   progetti e serie in `GET /ingresso/schede`, il legame con la riunione in `POST /ingresso/claude`.
6. **Posta ridotta**: il campo `motivo` sulle voci della posta e `GET /ingresso/esiti`, per misurare
   la prova di due settimane.

Prima di scrivere codice, leggi `CLAUDE.md`, `docs/analisi-funzionale.md` e `docs/design-tecnico.md`
e mappa ogni punto di questa specifica su entità, rotte e componenti esistenti. Dove la specifica
nomina un concetto che c'è già (persone, Area, scheda, voce di Inbox, attività sciolta) usa quello,
senza duplicarlo.

---

## Progetti

### Perché

Le Aree sono i clienti e gli ambiti stabili, le schede sono obiettivi a breve termine con i loro
task. In Alfa, il cliente dove si lavora di più, c'è il Progetto Gaia: dura anni e contiene molte
schede (per esempio «Onboarding Cleaning», con i task offerta, analisi, sviluppo, test, rilascio).
Messo come scheda, non si chiuderebbe mai e mescolerebbe tutto; messo come Area, si perderebbe la
pagina che mostra tutto il cliente. Serve un livello in mezzo, usato solo dove serve.

### Regole

- Un **progetto** sta sempre in un'Area. Ha nome, ordine dentro l'Area e stato: `attivo` o `chiuso`.
- È **facoltativo**: un'Area può avere progetti oppure no, e anche un'Area con progetti può avere
  schede fuori dai progetti. nimbo e SAE, per esempio, restano con le schede direttamente nell'Area.
- Dentro un progetto ci sono **schede**, **attività fuori dalle schede** e **ricorrenti**. Un progetto
  senza schede è normale: la manutenzione Alfa è un progetto con sole attività sciolte e ricorrenti.
- Il nome di un progetto è unico nella sua Area, senza badare alle maiuscole.
- Un progetto **si chiude a mano**, con «Chiudi il progetto», dalla sua pagina. Non si chiude da solo:
  non ha un «tutti i task fatti». Si chiude solo se non ha schede aperte (in corso, attive o in un
  giorno), attività aperte o ricorrenti attive. Altrimenti la finestra dice cosa c'è ancora dentro e
  propone di andarci. Un progetto chiuso sparisce dalla barra laterale e si ritrova nella pagina
  dell'Area, in «Progetti chiusi», con «Riapri».
- Una scheda, un'attività sciolta o una ricorrente stanno in un progetto della **stessa Area**.
  Cambiando l'Area di una scheda, se il progetto non è di quell'Area il campo Progetto si svuota, e
  una riga sotto il campo lo dice.
- Il progetto **non** ha colore, scadenza, punto di ripresa o stato «in corso»: queste cose restano
  della scheda. Il progetto raggruppa e basta.

### Barra laterale

L'elenco delle Aree diventa un albero a tre livelli: **Area › Progetto › schede**.

- Dentro un'Area, prima i progetti attivi nel loro ordine, poi le schede fuori dai progetti, con le
  regole di oggi (in corso in grassetto, poi le attive).
- Un progetto ha il nome, la freccia per aprirlo e chiuderlo, e un clic sul nome apre la sua pagina.
  Un progetto senza schede non ha la freccia.
- Un progetto **parte aperto se ha una scheda in corso**, chiuso altrimenti: la stessa regola delle
  Aree. Ogni gruppo si ricorda se è aperto, su ogni dispositivo.
- Rientro: le schede di un progetto sono rientrate di un gradino rispetto alle schede dell'Area.
- Sull'iPhone l'albero sta in Altro, come oggi l'elenco delle Aree.

### Vista Aree e pagina di un'Area

- Vista Aree: per ogni Area, prima i progetti (nome, numero di schede aperte, «Apri»), poi le schede
  fuori dai progetti come oggi. Ogni Area ha anche «+ Nuovo progetto…» accanto a «+ Nuova scheda».
  I progetti si ordinano con «Su» e «Giù».
- Pagina di un'Area, in quest'ordine: **Progetti** (riquadri con nome, schede in corso, prossima
  azione della prima scheda in corso), **Schede** fuori dai progetti, **Attività fuori dalle
  schede**, **Riunioni** (vedi sotto), **Chiuse**, **Progetti chiusi**. Le sezioni vuote non si
  mostrano.

### Pagina di un progetto

Rotta `/progetti/:id`. In testata: Area (cliccabile), nome del progetto, «Rinomina…», «+ Nuova
scheda» (con Area e progetto già scelti), «Chiudi il progetto» in fondo ai comandi. Sotto, come la
pagina dell'Area:

1. **Schede** del progetto: prima quelle in corso, poi le attive, poi quelle in un giorno, con stato,
   prossima azione, avanzamento e scadenza;
2. **Attività fuori dalle schede** del progetto, nei gruppi di urgenza di Tutte le attività;
3. **Ricorrenti** del progetto, con la regola in parole;
4. **Riunioni** del progetto;
5. **Chiuse**: le schede chiuse del progetto, le più recenti in cima.

### Finestre

- **Nuova scheda** (e la modifica della scheda): dopo il campo Area, il campo **Progetto**, con i
  progetti attivi di quell'Area e «Nessuno». Si vede solo se l'Area ha almeno un progetto.
- **Nuova attività** (pulsante +): la finestra resta identica a quella della 0.9.0 (Titolo, Area, Scheda,
  Quando, Scadenza, Delega a, la riga «Invio per aggiungere · Esc per chiudere»). Restano Area e Scheda, senza un campo Progetto, perché è la finestra
  più usata e un terzo campo la appesantirebbe. Il menu Scheda raggruppa le schede per progetto
  (gruppi con il nome del progetto, poi «Fuori dai progetti»). Un'attività senza scheda in un'Area
  con progetti nasce senza progetto: il progetto lo si dà dal dettaglio.
- **Dettaglio di un'attività** senza scheda: campo Progetto accanto all'Area.
- **Ricorrente**: campo Progetto accanto all'Area.
- **Nuovo progetto…**: chiede nome e Area (già scelta se si parte da un'Area).
- **Trasforma in scheda…**: la scheda nuova eredita il progetto dell'attività.

### Effetti sul resto

- Chip della scheda nelle righe di Oggi, Domani, Settimana, Tutte le attività: invariato (pallino e
  titolo della scheda). Il progetto si legge nel dettaglio e nella testata della scheda, dove la
  riga sopra il titolo diventa «Alfa › Progetto Gaia · in corso».
- Tutte le attività: il filtro per Area diventa per Area o progetto (menu con i progetti rientrati
  sotto la loro Area).
- Revisione settimanale, Un giorno, In attesa: invariati.

---

## Riunioni

### Perché

Le riunioni di Fabrizio sono registrate e trascritte da Dixit (il suo programma), oppure dettate come
nota vocale. Claude ne fa due testi:

- il **resoconto**, dettagliato, per Fabrizio: contiene tutto;
- la **minuta**, schematica, da mandare per mail ai partecipanti.

Fabrizio, testualmente: *«Mi serve un modo per organizzare bene tutte le riunioni che ho fatto, con i
resoconti e le minute (i resoconti sono dettagliati per me, contengono tutto, la minuta è più
schematica e serve per essere inviata per email). Devono essere gestiti e organizzati meglio che in
workhub.»* In WorkHub i resoconti stavano sparsi nelle cartelle dei suoi «stream», si trovavano solo
sapendo dove cercare, la minuta non esisteva come testo a parte e le cose da fare nate dalla riunione
non erano collegate alla riunione.

### Riunione

Campi:

- **titolo**: nomina l'argomento, breve («SAL Progetto Gaia», «Riunione di area (backlog fase 3,
  corsi)»). La data non va nel titolo;
- **data**, **ora** facoltativa, **durata** facoltativa;
- **contesto** (Lavoro o Personale);
- **Area**, **progetto**, **scheda**: facoltativi, con le regole dei progetti (stessa Area). Una
  riunione senza Area è ammessa e si vede solo nella vista Riunioni;
- **serie** facoltativa (vedi Serie);
- **partecipanti**: persone dello stesso elenco delle deleghe. Un nome nuovo entra nell'elenco;
- **fonte**: `dixit`, `nota_vocale`, `importata` (dai resoconti di WorkHub);
- **resoconto**: HTML;
- **minuta**: HTML, facoltativa (una riunione può non averla);
- **minuta inviata il**: data facoltativa;
- **riferimento**: il percorso del file della trascrizione sul Mac (si copia, non si apre);
- **aperta il**: la prima volta che Fabrizio apre la riunione. Finché è vuoto la riunione è
  **nuova**.

Una riunione si modifica (titolo, data, ora, Area, progetto, scheda, serie, partecipanti) dalla sua
pagina, con «Modifica…». La **minuta** si modifica sul posto (vedi Pagina della riunione). Il
**resoconto** nella prima versione è in sola lettura: lo scrive Claude, e se è sbagliato si rifà.
Una riunione si elimina con «Elimina…», con la finestra che dice cosa si perde: le attività nate
dalla riunione restano, perdendo solo il collegamento; le voci di Inbox ancora da smistare nate dalla
riunione restano anche loro.

### Serie

Le riunioni ricorrenti (il SAL settimanale del Progetto Gaia, la riunione di area) formano una
**serie**: nome, contesto, Area e progetto facoltativi. La serie si sceglie o si crea nella finestra
«Modifica…» della riunione, oppure arriva da Claude (vedi Ingresso). Una serie serve a tre cose:

1. nella pagina della riunione, **‹ precedente** e **successiva ›** portano alle riunioni vicine della
   stessa serie, per data;
2. nella scheda «Cose da fare» della riunione, la sezione **Ancora aperte dalla precedente** elenca le
   attività nate dalla riunione precedente della serie che sono ancora aperte. È il controllo che si fa
   a ogni SAL: cosa era stato deciso la volta scorsa e non è chiuso;
3. nella vista Riunioni si filtra per serie.

### Vista Riunioni

Voce nuova nella barra laterale, fra **In attesa** e **Un giorno**, senza numero. Sull'iPhone sta in
Altro. Rotta `/riunioni`.

- In testa: titolo «Riunioni», contesto, campo di **ricerca** (cerca in titolo, resoconto e minuta) e i
  filtri: Area o progetto, persona, serie. I filtri si combinano.
- Elenco dalla più recente, diviso per mese («Novembre 2026»). Ogni riga:
  - data e ora;
  - titolo, con il segno **nuova** se non è ancora stata aperta;
  - chip di Area e progetto (e della scheda, se c'è), chip della serie;
  - partecipanti, al massimo tre nomi e poi «+N»;
  - stato della minuta: «minuta da inviare» (arancione), «minuta inviata il 25 nov» (grigio), niente
    se la riunione non ha minuta;
  - le cose da fare nate dalla riunione ancora aperte, solo se ce ne sono: «2 aperte».
- Un clic sulla riga apre la riunione.
- Ricerca: indice di testo di Postgres in italiano su titolo, resoconto (testo senza tag) e minuta.

### Pagina della riunione

Rotta `/riunioni/:id`. In testata:

- riga sopra il titolo: Area › progetto › scheda, cliccabili;
- titolo, data, ora e durata;
- se c'è la serie: il suo nome, con **‹ precedente** e **successiva ›**;
- partecipanti;
- comandi: «Modifica…», «Copia il percorso della trascrizione», «Elimina…» in fondo.

Sotto, tre schede: **Resoconto**, **Minuta**, **Cose da fare**. Si apre su Resoconto. Su Mac e iPhone.

- **Resoconto**: l'HTML del resoconto, con la tipografia del design (titoli, elenchi, citazioni,
  tabelle). Largo al massimo 760 px, per leggerlo comodamente.
- **Minuta**: l'HTML della minuta, con in alto:
  - **Copia per la mail** (primario): copia negli appunti la minuta formattata (`text/html` e
    `text/plain`, con `ClipboardItem`), così si incolla in Outlook già impaginata. Una riga breve
    conferma «Minuta copiata»;
  - **Segna come inviata**: chiede la data (oggi proposto) e scrive «minuta inviata il …». Dopo,
    il comando diventa «Inviata il 25 nov · Annulla»;
  - **Modifica**: la minuta diventa modificabile sul posto (grassetto, elenchi puntati e numerati,
    titoli; niente altro). «Salva» e «Annulla». Una minuta modificata da Fabrizio non si riscrive più
    dall'ingresso (vedi Ingresso).
  Una riunione senza minuta mostra «Questa riunione non ha la minuta.».
- **Cose da fare**:
  1. **Nate da questa riunione**: le attività create da voci di Inbox della riunione, con stato
     (aperta, fatta, delegata, in attesa), scheda e data. Un clic apre il dettaglio;
  2. **Ancora da smistare**: le voci di Inbox della riunione non ancora smistate, con «Vai
     all'Inbox»;
  3. **Ancora aperte dalla precedente**: vedi Serie. Solo se la riunione è in una serie e ce ne sono.
  Le sezioni vuote non si vedono. Se non c'è niente, la scheda dice «Nessuna cosa da fare da questa
  riunione.».

Il dettaglio di un'attività nata da una riunione mostra il riquadro **Dalla riunione**: titolo e data
della riunione, cliccabili. Prende il posto del riquadro «Da Claude» per queste attività: chi l'ha
chiesta e la richiesta testuale restano, sotto.

### Riunioni nelle altre pagine

- Pagine di **Area**, **progetto** e **scheda**: sezione **Riunioni** con le ultime cinque riunioni
  collegate (stesse righe della vista Riunioni, più compatte) e «Tutte le riunioni di …», che apre la
  vista Riunioni filtrata. La pagina dell'Area mostra anche le riunioni dei suoi progetti e delle sue
  schede. Nella scheda la sezione sta sotto l'elenco dei task.
- **Pannello di Oggi**: un terzo riquadro, **Riunioni nuove**, sopra In attesa, con le riunioni non
  ancora aperte del contesto (titolo, data, chip, «minuta da inviare» se c'è). Sparisce quando non ce
  ne sono. Una riunione esce dal riquadro appena la si apre. Sull'iPhone il riquadro sta con gli
  altri due, chiuso, con il titolo e il numero.

Le minute da inviare **non** diventano attività: il segno «minuta da inviare» nella vista Riunioni e
nel riquadro basta, e non tutte le minute vanno mandate.

---

## Inbox raggruppata per riunione

Le voci di Inbox nate dalla stessa riunione (con `riunione_id`, vedi Ingresso) si mostrano **insieme,
sotto una testata di gruppo**:

- testata: «Dalla riunione» · titolo · data · chip di Area e progetto, con **Apri il resoconto**;
- sotto, le voci come oggi, ognuna con la sua proposta e i suoi comandi. Ogni voce può proporre
  un'Area o una scheda diversa da quella della riunione: in una riunione si parla di più cose;
- il gruppo sta nella posizione della sua voce più vecchia, nell'ordine di arrivo dell'Inbox;
- quando l'ultima voce del gruppo è smistata, il gruppo sparisce.

Le voci senza riunione restano come sono.

---

## Posta ridotta

Decisione di Fabrizio del 27 novembre 2026: il giro automatico della posta (lo fa Claude, fuori da
questo repo) si riduce a due compiti, per una prova di due settimane:

1. gli **eventi sui thread**, come oggi (`/ingresso/thread`);
2. una **rete di sicurezza** stretta: al massimo tre voci per giro, solo mail dove Fabrizio è
   destinatario diretto, gli si chiede qualcosa per nome, sono passati due giorni lavorativi e non ha
   risposto né l'ha mandata con «Invia a Varde».

Il canale principale diventa il pulsante «Invia a Varde» di Outlook. Lato Varde servono due cose
piccole:

- **`motivo`** sulle voci di `POST /ingresso/posta` (testo facoltativo, una riga): perché il giro la
  manda, per esempio «Ti chiede una risposta da due giorni lavorativi». L'Inbox lo mostra sotto la
  fonte, in grigio. Le voci mandate con il pulsante di Outlook non hanno motivo;
- **`GET /ingresso/esiti?fonte=&dal=`** (solo service token): per ogni voce di quella fonte arrivata
  da quella data, `messageId`, `arrivata`, `stato` (`da_smistare`, `smistata`, `scartata`) e
  `motivo`. Serve a Claude per dire a Fabrizio, a fine prova, quante voci della rete di sicurezza sono
  diventate attività. Se le ha scartate tutte, la rete di sicurezza si spegne.

---

## Ingresso

Tutte solo con service token, documentate in `docs/api-ingresso.md` con esempi `curl` completi.

### `POST /ingresso/riunione`

Una riunione, con le sue cose da fare. Corpo:

```json
{
  "contesto": "lavoro",
  "chiave": "dixit/2026-11-25 SAL Progetto Gaia",
  "titolo": "SAL Progetto Gaia",
  "data": "2026-11-25", "ora": "10:00", "durataMin": 55,
  "fonte": "dixit",
  "area": "Alfa", "progetto": "Progetto Gaia", "scheda": null,
  "serie": "SAL Progetto Gaia",
  "partecipanti": ["Lorenzo Carli", "Gianni Fabbri", "Donata Gatti"],
  "resoconto": "<h2>…</h2><p>…</p>",
  "minuta": "<h2>…</h2><ul>…</ul>",
  "riferimento": "~/Documents/Dixit/2026-11-25 SAL Progetto Gaia/Trascrizione.md",
  "cose": [ { …voce come in /ingresso/claude, senza contesto… } ],
  "importata": false
}
```

Regole:

- **Idempotente sulla chiave.** Una seconda chiamata con la stessa chiave aggiorna titolo, data,
  collocazione, partecipanti, resoconto e minuta (Claude può rifare l'elaborazione). Non riscrive la
  minuta se Fabrizio l'ha modificata, e non tocca `aperta il`, `minuta inviata il` né le voci già
  smistate. Le `cose` seguono le regole di `/ingresso/claude` (idempotenti sulla loro chiave).
- Area, progetto, scheda e serie si danno **per nome** (o per id). Un'Area o un progetto che non
  esistono **non** si creano: il campo resta vuoto e la risposta lo dice in `avvisi`. Una serie che
  non esiste si crea.
- Le persone si riconoscono per nome come nelle deleghe; un nome nuovo entra nell'elenco.
- `resoconto` e `minuta` si **puliscono** lato server con un elenco chiuso di tag (titoli, paragrafi,
  elenchi, grassetto, corsivo, citazioni, tabelle, link `https`) e nessun attributo di stile o
  script.
- Le `cose` diventano voci di Inbox con fonte `claude` e `riunione_id`.
- **`importata: true`**: per i resoconti già fatti in WorkHub, importati una volta. La riunione nasce
  con fonte `importata` e `aperta il` valorizzato (non è nuova), e `cose` si ignora.
- Risponde `{esito: "creata" | "aggiornata", id, voci: […], avvisi: […]}`.

### Le altre rotte

- `POST /ingresso/claude`: accetta `riunione` (la chiave della riunione) su ogni voce. Se la riunione
  c'è, la voce prende `riunione_id`; altrimenti la voce entra senza, e un avviso lo dice.
- `GET /ingresso/schede`: aggiunge `progetti` (id, nome, Area, contesto, stato) e `serie` (id, nome,
  contesto, Area, progetto); ogni scheda porta anche il suo progetto. Serve a Claude per proporre
  «Alfa › Progetto Gaia › Onboarding Cleaning».
- `GET /ingresso/riunioni?contesto=&dal=`: chiave, titolo, data e serie delle riunioni, perché Claude
  sappia quali ha già mandato e quale è la precedente di una serie.

---

## Modello dei dati

Migrazioni solo additive.

| Tabella | Campi |
|---|---|
| `progetti` (nuova) | contesto, area_id, nome, ordine, stato (`attivo`/`chiuso`), chiuso_at?. Indice unico su (area_id, lower(nome)) |
| `schede` | + progetto_id? |
| `attivita` | + progetto_id? (solo per le attività senza scheda), + riunione_id? |
| `ricorrenze` | + progetto_id? |
| `serie_riunioni` (nuova) | contesto, nome, area_id?, progetto_id?. Indice unico su (contesto, lower(nome)) |
| `riunioni` (nuova) | contesto, chiave (unica), titolo, data, ora?, durata_min?, area_id?, progetto_id?, scheda_id?, serie_id?, fonte (`dixit`/`nota_vocale`/`importata`), resoconto (html), minuta? (html), minuta_modificata (bool), minuta_inviata_il?, riferimento?, aperta_at?, testo_ricerca (tsvector, italiano) |
| `riunioni_persone` (nuova) | riunione_id, persona_id |
| `inbox_voci` | + riunione_id?, + motivo? |

Coerenza da far rispettare dall'API: un progetto ha la stessa Area e lo stesso contesto della scheda,
dell'attività, della ricorrente o della riunione che lo usa. La scheda di una riunione ha la stessa
Area.

## Dominio

Funzioni pure, con test, in `packages/dominio`:

- `progetti.ts`: `progettoCompatibile(progetto, area)`, `motivoNonChiudibile(progetto, schede,
  attivita, ricorrenze)`, `gruppiBarra` esteso ad Area › Progetto › schede, `apertoDiPartenza`
  esteso ai progetti;
- `riunioni.ts`: `vicineNellaSerie(riunione, riunioni)` (precedente e successiva per data e ora),
  `ancoraAperteDallaPrecedente(...)`, `statoMinuta(riunione)` (`assente`, `da_inviare`, `inviata`),
  `riunioniNuove(riunioni)`, `raggruppaPerMese(riunioni)`;
- `inbox`: `gruppiInbox(voci)` con i gruppi per riunione e la posizione della voce più vecchia;
- `risposte.ts`: `vistaRiunioni`, `vistaRiunione`, `vistaProgetto`, pannello con `riunioniNuove`.

La pulizia dell'HTML sta nell'API (libreria di sanificazione con elenco chiuso), con test sui casi:
script, stile in linea, attributi `on…`, link `javascript:`.

## Rotte nuove dell'app

- `GET /viste/progetti/:id`, `POST /progetti` (`{contesto, areaId, nome}`), `PATCH /progetti/:id`
  (`{nome}`), `POST /progetti/:id/chiudi` (409 con il motivo), `/riapri`, `POST /aree/:id/progetti/riordina`.
- `progettoId` in `POST/PATCH /schede`, `PATCH /attivita/:id`, `POST/PATCH /ricorrenze`.
- `GET /viste/riunioni?contesto=&area=&progetto=&scheda=&persona=&serie=&q=`, `GET /viste/riunioni/:id`
  (segna `aperta_at` alla prima lettura), `PATCH /riunioni/:id`, `PUT /riunioni/:id/minuta`
  (`{html}`, segna `minuta_modificata`), `POST /riunioni/:id/minuta-inviata` (`{il}` oppure `null`
  per annullare), `DELETE /riunioni/:id`, `GET /serie?contesto=`, `POST /serie`.
- `GET /viste/barra`: gruppi con i progetti; voce Riunioni senza numero.
- `GET /viste/pannello`: + `riunioniNuove`.

## Criteri di accettazione

1. Nell'Area Alfa si crea il progetto «Progetto Gaia», ci si crea la scheda «Onboarding Cleaning» e
   la barra laterale mostra Alfa › Progetto Gaia › Onboarding Cleaning; il progetto parte aperto perché
   la scheda è in corso.
2. Un progetto con una scheda attiva non si chiude, e la finestra dice perché. Spostata o chiusa la
   scheda, si chiude e compare in «Progetti chiusi» della pagina dell'Area.
3. Cambiando l'Area di una scheda in un'Area dove il suo progetto non esiste, il progetto si svuota e
   la riga lo dice.
4. Una chiamata a `/ingresso/riunione` con tre cose da fare crea la riunione, la mette nel riquadro
   Riunioni nuove di Oggi e crea in Inbox un gruppo «Dalla riunione» con tre voci. Una seconda
   chiamata con la stessa chiave non crea niente di nuovo.
5. Aperta la riunione, esce dal riquadro Riunioni nuove e perde il segno «nuova» nella vista Riunioni.
6. «Copia per la mail», incollato in Outlook per Mac e in Outlook sul web, dà la minuta con titoli ed
   elenchi.
7. Una minuta modificata a mano non viene riscritta da una nuova chiamata di ingresso con la stessa
   chiave.
8. Nella seconda riunione di una serie, la scheda Cose da fare mostra le attività nate dalla prima
   ancora aperte, e ‹ precedente porta alla prima.
9. La ricerca nella vista Riunioni trova una parola presente solo nel resoconto.
10. Un'importazione con `importata: true` non mette la riunione fra le nuove e non crea voci.
11. `GET /ingresso/esiti` restituisce le voci della posta con stato e motivo.
12. Tutto funziona sull'iPhone: Riunioni in Altro, pagina della riunione a tutto schermo con le tre
    schede, «Copia per la mail» incluso.

## Fuori da questa specifica

- Le modifiche alle procedure di Claude (giro di Dixit, note vocali, giro della posta) e l'importazione
  dei resoconti di WorkHub: le fa Claude nel progetto Assistente Personale, dopo il rilascio.
- Le altre funzioni di WorkHub ancora da decidere con Fabrizio (cose da discutere in una riunione,
  agenda personale, voci ferme per mancanza di metodo, passaggio dei punti aperti): arriveranno con
  una specifica a parte.

## Documenti da aggiornare nello stesso lavoro

`docs/analisi-funzionale.md` (concetti Progetto e Riunione, viste, capitolo Posta riscritto),
`docs/design-tecnico.md` (tabelle, dominio, rotte), `docs/api-ingresso.md`, `docs/piano-di-lavoro.md`
(Fase 9), `docs/bozza-interfaccia/README.md` (la cartella `progetti-riunioni/`).
