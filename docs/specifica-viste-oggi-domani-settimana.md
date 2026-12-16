# Varde – specifica viste Oggi, Domani, Settimana e pulsante +

Data: 26 novembre 2026
Versione di partenza: 0.8.3
Mockup di riferimento (canvas): https://claude.ai/artifact/Ti4T6ZJhHrUH3XV2vvKuBy
Gli screenshot dei mockup non sono più nel repo dal 16 dicembre 2026, perché mostravano dati reali. Le viste sono costruite dalla 0.9.0, quindi il riferimento visivo è l'app.
Nei mockup i dati che non vengono dallo screenshot reale sono esempi (deleghe a Gianni e Lorenzo, prossime azioni di Dispatching, Go Live, Performance, Recruiting).

## Sintesi delle modifiche

1. Vista **Oggi**: nuovo pannello laterale con **In attesa** e **Prossime azioni senza data**.
2. Eliminazione completa dei **corsi online** (tipo di attività, card, notifiche, voce di menu).
3. **Pulsante +** verde, sempre visibile in tutte le schermate, che apre la finestra **Nuova attività**. Sostituisce la riga di inserimento «Nuova attività per oggi».
4. Nuova vista **Domani**.
5. Nuova vista **Settimana**: 7 colonne giorno per giorno, spostamento delle attività con drag & drop.

Prima di scrivere codice, leggi `CLAUDE.md`, `docs/analisi-funzionale.md` e `docs/design-tecnico.md` e mappa ogni punto di questa specifica su entità, rotte e componenti esistenti. Dove la specifica nomina un concetto (delega, data di sollecito, prossima azione, rinvii) usa quello già presente nel dominio, senza duplicarlo.

---

## Navigazione

### Menu laterale
Sotto «Oggi» si aggiungono due voci, nell'ordine:

- Inbox
- Oggi (contatore)
- **Domani** (contatore delle attività di domani)
- **Settimana** (senza contatore)
- Tutte le attività
- In attesa
- Un giorno
- Revisione settimanale
- Impostazioni

Dalla sezione Aree si toglie la voce «Corso IA» (vedi Eliminazione dei corsi).

### Selettore di vista
Nell'intestazione di Oggi, Domani e Settimana, a destra del titolo, c'è un selettore a tre segmenti: **Oggi | Domani | Settimana**. Il segmento attivo è bianco su fondo grigio chiaro.

### Rotte
`/oggi`, `/domani`, `/settimana` (adatta ai nomi di rotta già in uso). Il contesto Lavoro/Personale resta quello selezionato e vale per tutte e tre.

---

## Vista Oggi

### Impaginazione
Area principale su due colonne:

- **colonna sinistra** (flessibile): striscia In corso, Prima di tutto, Solleciti, Da fare oggi, Fatte oggi, come oggi;
- **colonna destra** (pannello laterale, larghezza 300–380 px): due riquadri impilati, In attesa e Prossime azioni senza data.

Sotto i 1100 px di larghezza il pannello scende sotto la colonna principale. Su iPhone i due riquadri vanno dopo «Da fare oggi», compressi (titolo e contatore, si aprono con un tocco).

### Cosa si toglie da Oggi
- La card del corso nella striscia In corso e il relativo «Pausa corsi».
- La riga di inserimento «Nuova attività per oggi… / Oggi / Scheda» (la sostituisce il pulsante +).

### Riquadro In attesa
- Contenuto: **tutte** le deleghe aperte del contesto corrente, comprese quelle con sollecito nei giorni successivi (la sezione Solleciti della colonna principale continua a mostrare solo quelle da sollecitare oggi o scadute).
- Ordine: data di sollecito crescente.
- Intestazione: «IN ATTESA · n», sottotitolo «Deleghe aperte, per data di sollecito».
- Ogni voce mostra:
  - titolo dell'attività;
  - a destra la data di sollecito come etichetta: grigia se futura (`lun 30 nov`), arancione «sollecito scaduto» se passata, arancione «oggi» se è oggi;
  - «da **Persona** · dal 24 nov · canale»;
  - pallino colorato e nome della scheda, se c'è.
- Clic sulla voce: apre il dettaglio dell'attività (lo stesso della vista In attesa).

### Riquadro Prossime azioni senza data
- Intestazione: «PROSSIME AZIONI SENZA DATA · n», sottotitolo «Dalle schede attive · trascinale in Oggi o pianificale».
- Contenuto: le prossime azioni delle schede in stato **In corso** o **Attiva** (escluse quelle in Un giorno) che non hanno **data pianificata**.
  - Scheda sequenziale: la prima attività aperta.
  - Scheda parallela: tutte le attività aperte senza data pianificata (vedi Punti da verificare).
  - Escluse le attività delegate (stanno in In attesa) e quelle già fatte.
- Ordine: schede In corso prima, poi Attive; dentro, dalla più vecchia.
- Ogni voce: maniglia di trascinamento, titolo, pallino e nome della scheda, pulsante **Oggi** e pulsante **…** (apre lo stesso selettore di «Scegli giorno…»).
- **Oggi** imposta la data pianificata a oggi: la voce sparisce dal pannello e compare in «Da fare oggi».
- La voce si può trascinare dentro «Da fare oggi» o «Prima di tutto» (effetto: data pianificata = oggi; in Prima di tutto vale il limite di 3).

---

## Vista Domani

- Intestazione: «Venerdì 27 novembre · Lavoro», titolo «Domani». Domani è il giorno di calendario successivo (vedi Punti da verificare per il venerdì).
- Striscia **In corso** in versione compatta (una riga con i nomi delle schede e la prossima azione), come già previsto nelle viste diverse da Oggi.
- Sezioni, mostrate solo se non vuote, ciascuna con contatore:
  1. **In scadenza domani**: attività con scadenza = domani; etichetta rossa «scade ven 27».
  2. **Solleciti**: deleghe con data di sollecito = domani, con «aspetti la risposta di Persona dal …».
  3. **Pianificate**: attività con data pianificata = domani, comprese le ricorrenti (etichetta azzurra con la regola, es. «ogni venerdì», «ogni 4 giorni»).
- Pulsanti su ogni riga: **Anticipa a oggi** (data pianificata = oggi) e **Scegli giorno…**.
- Spunta di completamento come in Oggi.
- Pannello laterale identico a quello di Oggi, con una differenza: nel riquadro Prossime azioni il pulsante è **Domani** (data pianificata = domani) e il sottotitolo è «Dalle schede attive · pianificale con un clic». In Domani **non** c'è una zona di rilascio per il trascinamento.
- Niente «Prima di tutto» in Domani.

---

## Vista Settimana

### Struttura
- Titolo «Settimana», sopra «26 novembre – 2 dicembre · Lavoro».
- Riga di aiuto: «Trascina un'attività da una colonna all'altra per spostarla di giorno. Dal riquadro in basso pianifichi le prossime azioni senza data.»
- **7 colonne**, da oggi ai 6 giorni successivi (finestra mobile, non lunedì–domenica).
- Intestazione colonna: giorno abbreviato e numero (`Gio 26`, `Mar 1 dic` al cambio di mese); a destra «Oggi» per la prima, «Domani» per la seconda, altrimenti il numero di attività.
- La colonna di oggi ha un bordo verde acqua chiaro.

### Larghezza delle colonne
- Nel contesto **Lavoro**, sabato, domenica e i festivi (stesso calendario dei festivi già usato per le notifiche) **senza attività** occupano **metà larghezza** (minimo 75 px contro 150 px); le altre colonne si allargano. Sfondo leggermente più scuro.
- Appena una di queste colonne riceve un'attività torna a larghezza piena; se si svuota torna stretta.
- Nel contesto **Personale** tutte le colonne hanno la stessa larghezza.
- Sotto la larghezza minima totale le colonne scorrono in orizzontale; su iPhone scorrimento orizzontale con aggancio a una colonna per schermata.

### Contenuto di ogni colonna
Una card per attività, in quest'ordine: scadute (solo nella colonna di oggi), in scadenza, solleciti, pianificate.

| Tipo | Regola di collocazione | Aspetto della card |
|---|---|---|
| Pianificata | data pianificata = quel giorno | bordo grigio |
| Solo scadenza | nessuna data pianificata, scadenza = quel giorno | etichetta rossa «scade …» |
| Sollecito di delega | data di sollecito = quel giorno | bordo tratteggiato viola, etichetta viola «sollecito · Persona» |
| Ricorrente | occorrenza in quel giorno | etichetta azzurra con la regola |
| Rinviata | contatore rinvii > 0 | etichetta arancione «rinviata n volte» |

La colonna di oggi contiene esattamente le attività aperte della vista Oggi (comprese quelle passate a oggi a mezzanotte). Le fatte non si mostrano.

Ogni card: titolo (va a capo), pallino e nome della scheda, eventuale etichetta. Clic sulla card apre il dettaglio.

### Ricorrenti
- **A data fissa**: le occorrenze future che cadono nella finestra si mostrano come previste. Trascinarne una sposta solo quell'occorrenza.
- **Dal completamento**: compare solo l'occorrenza già generata (la successiva dipende da quando si completa la corrente).

### Drag & drop
- Si trascina una card da una colonna all'altra.
- Durante il trascinamento la colonna sotto il puntatore si evidenzia (sfondo verde acqua chiaro, bordo verde acqua).
- Effetto del rilascio:
  - attività pianificata o con sola scadenza: **data pianificata** = giorno di destinazione (la scadenza non cambia; se la destinazione è oltre la scadenza, avviso non bloccante «oltre la scadenza del …»);
  - sollecito di delega: cambia la **data di sollecito**;
  - occorrenza ricorrente a data fissa: sposta solo quell'occorrenza.
- Spostare un'attività in avanti incrementa il contatore dei rinvii, come il pulsante «Domani». Spostarla indietro no.
- Aggiornamento ottimistico, con ripristino e messaggio d'errore se la chiamata API fallisce.
- Implementazione: usa una libreria che gestisca anche il tocco su iPhone (es. `@dnd-kit/core`). L'API Drag and Drop nativa di HTML5 su iOS Safari non basta. Su iPhone il trascinamento parte dopo una pressione prolungata, per non confliggere con lo scorrimento.

### Riquadro in basso «Prossime azioni senza data»
- Sotto le colonne, stesso contenuto del riquadro del pannello laterale di Oggi, mostrato come chip orizzontali (pallino, titolo, «· scheda»).
- Trascinare un chip su una colonna imposta la data pianificata a quel giorno.
- Trascinare una card dalle colonne sul riquadro **toglie la data pianificata** (solo per attività che appartengono a una scheda; per le attività sciolte il rilascio non è ammesso).
- Il riquadro si evidenzia quando ci passa sopra una card.

---

## Pulsante + e finestra Nuova attività

### Pulsante
- Tondo, 60 px, verde `#16a34a`, segno + bianco, ombra verde leggera.
- Fisso in basso a destra (32 px dai bordi), sopra tutto il resto, in **tutte** le schermate: Inbox, Oggi, Domani, Settimana, Tutte le attività, In attesa, Un giorno, Revisione settimanale, Aree, schede, Impostazioni.
- Su iPhone rispetta la safe area in basso (`env(safe-area-inset-bottom)`) e resta raggiungibile col pollice.
- `aria-label="Nuova attività"`, tooltip «Nuova attività (N)».
- Scorciatoia da tastiera **N**, attiva quando il fuoco non è in un campo di testo.
- Il verde è volutamente diverso dal verde acqua dell'app, per staccarsi.

### Finestra
Finestra modale centrata (larghezza 560 px; a tutto schermo su iPhone), fondo scurito.

- Titolo «Nuova attività», a destra il contesto corrente (Lavoro/Personale).
- Campi, in quest'ordine:
  1. **Titolo**: obbligatorio, con il fuoco all'apertura.
  2. **Area** e **Scheda** sulla stessa riga, Area a sinistra.
     - Area: elenco delle aree del contesto più «Senza area».
     - Scheda: solo le schede attive dell'area scelta più «Nessuna (attività sciolta)». Con «Senza area» solo le schede senza area più «Nessuna».
     - Se la finestra si apre dalla pagina di un'area o di una scheda, i due campi sono già compilati con quelle.
  3. **Quando**: pulsanti a pillola, uno solo attivo: Oggi, Domani, Scegli giorno…, Senza data, Un giorno.
     - Predefinito: Oggi (da Oggi e dalle altre schermate), Domani (dalla vista Domani).
     - «Scegli giorno…» apre lo stesso selettore del pulsante di rinvio.
     - «Senza data» è ammesso solo se c'è una scheda; per le attività sciolte diventa Oggi.
  4. **Scadenza (facoltativa)** e **Delega a (facoltativa)** sulla stessa riga. Delega a usa l'elenco delle persone che cresce da solo; se compilato, l'attività nasce come delega con data delega = oggi e data di sollecito predefinita (3 giorni lavorativi).
- In basso: «Invio per aggiungere · Esc per chiudere», pulsanti **Annulla** e **Aggiungi** (verde).
- Dopo il salvataggio la finestra si chiude e compare una conferma breve con «Apri».

---

## Eliminazione dei corsi online

I corsi non servono e vanno tolti del tutto. Cerca nel repo ogni riferimento (tipo di attività corso, «Lezione avviata», controllo dopo 15′, «Ancora 5′ / 10′», «Pausa corsi», promemoria 8:30 lun–ven e dopo 45 minuti, card nella striscia In corso, scheda/area «Corso IA», conteggio «oggi n lezioni») e rimuovi:

- interfaccia: card, pulsanti, voce nelle aree, impostazioni dei corsi;
- dominio e API: tipo di attività corso, rotte e logica delle lezioni;
- notifiche e job programmati dei corsi;
- dati: migrazione Drizzle che cancella le attività di tipo corso e le relative tabelle o colonne. La migrazione gira dopo il backup giornaliero del database; se non è possibile, fai prima un dump manuale e dimmelo.
- documentazione: togli la sezione Corsi da `docs/analisi-funzionale.md` e dagli altri documenti.

Le notifiche diverse dai corsi (solleciti, ricorrenti, Web Push in generale) restano invariate.

---

## API e dominio

Adatta alle rotte esistenti; questo è il fabbisogno minimo.

- **Attività per intervallo di date**: tutte le attività aperte del contesto con data pianificata, scadenza o data di sollecito comprese tra `da` e `a`, più le occorrenze previste delle ricorrenti a data fissa. Serve a Domani (`da = a = domani`) e a Settimana (`da = oggi`, `a = oggi + 6`).
- **Deleghe aperte**: tutte, ordinate per data di sollecito (probabilmente esiste già per la vista In attesa).
- **Prossime azioni senza data**: secondo le regole del riquadro omonimo.
- **Spostamento**: aggiornamento della data pianificata (o della data di sollecito, o dell'occorrenza ricorrente) con incremento dei rinvii se lo spostamento va in avanti. Valori ammessi: una data o `null` (togli la data).
- **Creazione** dalla finestra Nuova attività: titolo, area, scheda, quando, scadenza, delega.
- Le regole di calcolo (collocazione per giorno, prossime azioni, rinvii, larghezza dei weekend in base al calendario festivi) vanno in `packages/dominio`, con test.

---

## Documenti da aggiornare

- `docs/analisi-funzionale.md`: nuove viste Domani e Settimana, pannello laterale di Oggi, pulsante +, rimozione dei corsi.
- `docs/design-tecnico.md`: rotte nuove o modificate, libreria per il drag & drop, migrazione.
- `docs/piano-di-lavoro.md`: nuova fase per questo lavoro.
- Versione: 0.9.0.

---

## Criteri di accettazione

1. In Oggi il pannello laterale mostra tutte le deleghe aperte, anche con sollecito futuro, ordinate per data di sollecito, con il sollecito scaduto in arancione.
2. In Oggi il pannello mostra le prossime azioni senza data delle schede In corso e Attive; «Oggi» le sposta in «Da fare oggi» e il trascinamento in Oggi fa lo stesso.
3. Nell'app non resta traccia dei corsi: niente card, menu, notifiche, rotte, dati.
4. Il pulsante + è visibile in ogni schermata su Mac e iPhone, si apre anche con N, e crea l'attività con area, scheda, quando, scadenza e delega.
5. La vista Domani mostra scadenze, solleciti e pianificate di domani; «Anticipa a oggi» funziona.
6. La vista Settimana mostra 7 colonne da oggi; trascinare una card cambia la data e incrementa i rinvii se in avanti; funziona col mouse su Mac e col tocco su iPhone.
7. In Lavoro, sabato, domenica e festivi vuoti sono larghi la metà e tornano pieni quando ricevono un'attività.
8. Trascinare una card sul riquadro in basso toglie la data pianificata; trascinare un chip su un giorno la imposta.
9. Test di dominio per collocazione per giorno, prossime azioni, rinvii e larghezza delle colonne.

---

## Punti da verificare con Fabrizio

Prima di implementarli chiedimeli uno alla volta; nel frattempo applica la scelta indicata.

1. **Schede parallele** nelle Prossime azioni: tutte le attività aperte senza data, oppure solo la prima? Scelta provvisoria: tutte.
2. **Domani di venerdì** nel contesto Lavoro: sabato (giorno di calendario) o lunedì (prossimo giorno lavorativo)? Scelta provvisoria: giorno di calendario.
3. **Colore del pulsante +**: verde `#16a34a` distinto dall'accento dell'app. Scelta provvisoria: verde.

### Decisioni del 26 novembre 2026

Chieste una alla volta prima di implementarle.

1. **Schede parallele**: tutte le attività aperte senza data (come la scelta provvisoria).
2. **Domani di venerdì** nel Lavoro: il prossimo giorno lavorativo, cioè lunedì, come il pulsante
   «Domani» di una riga. La vista mostra anche quello che cade nel fine settimana in mezzo. Diverso
   dalla scelta provvisoria: con il sabato, un'attività spostata con «Domani» non sarebbe comparsa
   nella vista Domani.
3. **Colore del pulsante +**: verde `#16a34a`, come token (`--nuova`). «Aggiungi» usa il verde più
   scuro `#15803d`, perché il testo bianco su `#16a34a` non arriva al contrasto minimo.

Altre scelte fatte durante lo sviluppo, scritte nei documenti (`docs/analisi-funzionale.md`,
`design.md` §14, righe 46 e 47):

- In attesa comprende anche le attese di una risposta (dalla 0.8.9), e il sottotitolo lo dice;
- in Oggi compaiono anche le attività senza data pianificata che scadono oggi: la Settimana le mette
  nel giorno della scadenza, e la colonna di oggi deve essere Oggi;
- le prossime azioni senza data escludono quelle con la scadenza entro i 7 giorni della Settimana,
  che hanno già il loro giorno;
- le occorrenze previste si mostrano solo se la ricorrente non ha un'occorrenza ancora aperta, e si
  sposta solo la prossima;
- «rinviata N volte» da 2, come nel resto dell'app; dare una data a un'attività senza data non conta
  un rinvio;
- la migrazione cancella i dati dei corsi e lascia tabelle e colonne vuote, perché le migrazioni sono
  solo additive. Prima di cancellare copia ogni riga tolta o cambiata in tabelle `copia_corsi_*`,
  nello stesso database. Prima del rilascio Fabrizio ha fatto un backup manuale da Coolify.

