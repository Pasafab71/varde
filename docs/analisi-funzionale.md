# Analisi funzionale

Questo documento descrive cosa fa l'app. È stato scritto a partire dalle sessioni di analisi con
Fabrizio del 17 novembre 2026. L'app si chiama **Varde** e sta su un dominio proprio, dietro Cloudflare Access. Dove una regola ha un valore predefinito (3 giorni, le 9:00), il
valore va reso configurabile nelle impostazioni.

## Scopo

Fabrizio lavora su molti stream contemporaneamente, alcuni intensi e altri a bassa frequenza, e
alterna lavoro di concentrazione a riunioni, telefonate e appuntamenti. L'app deve:

- raccogliere tutte le cose da fare, da lui e dalla posta, in un posto solo;
- organizzarle in macro attività (schede) che si chiudono solo quando tutti i task sono fatti;
- tenere in evidenza le deleghe, e i task in cui aspetta una risposta;
- mostrare ogni giorno cosa fare oggi, spostando a domani quello che non è stato chiuso;
- tenere sempre davanti le 4–6 cose che sta portando avanti insieme, con il punto in cui era
  rimasto, per non perdere il filo dopo un'interruzione;
- gestire attività ricorrenti;
- far vedere domani e la settimana, e spostare le attività da un giorno all'altro.

L'app ha un solo utente. È usata da Mac (come app nel Dock) e da iPhone (come app nella schermata
Home), con gli stessi dati. Non è un'app dell'App Store: è una web app, che sull'iPhone si apre in
Safari e si fissa nella schermata Home con «Aggiungi alla schermata Home».

## Gerarchia (dal 1° dicembre 2026)

Decisa con Fabrizio il 1° dicembre 2026 (`docs/specifica-gerarchia.md`, bozza
`docs/bozza-interfaccia/gestione-livelli/gestione-livelli.html`). Questa sezione vale più delle
sezioni sotto quando dicono altro.

### Livelli e nomi

| Livello | Cos'è | Finisce? | Contiene |
|---|---|---|---|
| Area | ambito stabile: cliente, ruolo, casa | no | cartelle, progetti, attività, task |
| Cartella | facoltativa, dentro un'Area: raggruppa progetti | no | solo progetti |
| Progetto | ha un fine; ci si legano le riunioni | sì, a mano | attività, task |
| Attività | la vecchia **scheda**: un risultato che richiede più azioni | sì, quando i task sono fatti | task |
| Task | la vecchia **attività**: un'azione singola | sì | |

Nell'interfaccia «scheda» diventa «attività» e «attività» diventa «task», con gli accordi («Nuovo
task», «Segna come fatto», «Crea task», «Aggiungi a un'attività», «Modello di attività», «Prima di
tutto: al massimo 3 task»). Nei dati e nel codice i nomi restano quelli di prima: la tabella `schede`
contiene le attività, la tabella `attivita` i task. Le sezioni di questo documento scritte prima del
1° dicembre 2026 usano ancora i nomi vecchi dove descrivono regole che non cambiano: una «scheda» è
un'attività e un'«attività» è un task.

### Regole dei livelli

- **Cartella**: nome e ordine dentro l'Area, nome unico nell'Area. Contiene solo progetti, niente
  attività o task propri, e non si chiude. Si crea con «+ Nuova cartella» nella pagina dell'Area
  (nome e, facoltativi, i progetti da metterci dentro), si rinomina e si elimina dal suo riquadro
  nella stessa pagina. Eliminandola, i suoi progetti tornano direttamente nell'Area: la finestra lo
  dice con il numero dei progetti.
- **Progetto**: sta in un'Area, direttamente o in una cartella della stessa Area. In più rispetto al
  27 novembre ha una **scadenza** facoltativa e il giorno di apertura. «Modifica…» nella sua pagina
  cambia nome, Area, cartella e scadenza. Cambiando l'Area il progetto passa nell'altra Area con
  tutto quello che contiene: attività, task, ricorrenti, riunioni e serie. La cartella si sceglie fra
  quelle della nuova Area. Se nella nuova Area c'è già un progetto con lo stesso nome, la finestra lo
  dice e non sposta niente. Non ha colore, In corso o Dove eri rimasto: quelli sono delle attività.
- **Attività**: la scheda di prima, con tutto quello che aveva. Sta in un progetto, direttamente in
  un'Area, o senza Area.
- **Task**: l'attività di prima, con tutto quello che aveva. Sta in un'attività, in un progetto, in
  un'Area, oppure da nessuna parte.
- **Riunioni**: si legano a un progetto o a un'Area, mai a un'attività. La migrazione ha spostato le
  riunioni legate a una scheda sul progetto della scheda, o sulla sua Area se la scheda non aveva un
  progetto. La finestra «Modifica…» della riunione non ha più il campo Scheda. Dal 1° dicembre 2026
  una riunione si lega anche a una **cartella** (vedi «Riunioni nelle cartelle» qui sotto).
- **Ricorrenti**: generano task e si attaccano a un'Area o a un progetto, come prima.

### Percorso

- In alto in ogni pagina di dettaglio (Area, cartella, progetto, attività, riunione) c'è il percorso
  completo, con il contesto davanti e ogni voce cliccabile: «Lavoro › Alfa › GAIA › Dispatching
  automatico». Dal 1° dicembre 2026 la cartella porta alla sua pagina. Prima portava alla pagina
  dell'Area, perché una pagina sua non c'era. Sotto il percorso, il tipo del livello in un'etichetta
  grigia («AREA», «CARTELLA», «PROGETTO», «ATTIVITÀ») accanto al titolo.
- Ogni riga di task o attività, in ogni vista (Oggi, Domani, Settimana, Tutte, In attesa, Un giorno,
  Revisione, proposta dell'Inbox, riunioni nell'elenco, pannello di Outlook), porta l'etichetta
  compatta Area › Progetto › Attività, con ciascun pezzo solo se c'è. Ogni pezzo apre la sua pagina.
  La cartella si toglie solo se dopo c'è un progetto. Quindi una riunione legata alla sola cartella
  si legge «Alfa › Progetto Gaia» (decisione del 1° dicembre 2026). Nella pagina di un contenitore
  l'etichetta toglie i pezzi che la pagina dice già: nella pagina di un progetto non si ripetono Area
  e progetto, nella pagina di una cartella non si ripetono Area e cartella.
- Nel dettaglio di un task il campo **Dove** mostra il percorso completo, cartella compresa.

### Barra laterale

Albero Area › Cartella › Progetto › Attività in corso e attive, con un segno per livello: il
quadratino del colore dell'Area, l'icona della cartella, il quadrato vuoto del progetto, il pallino
del colore dell'attività. In ogni contenitore prima le cartelle, poi i progetti, poi le attività fuori
dai progetti. Dal 1° dicembre 2026 la riga della cartella è come quella del progetto: la freccia apre
e chiude i suoi progetti, e il nome apre la pagina della cartella. Una cartella senza progetti non ha
la freccia, ma ne tiene il posto. Il numero accanto all'Area conta le attività aperte e i task aperti fuori dalle attività
(decisione del 1° dicembre 2026: i task dentro un'attività sono già contati dalla loro attività).

### Pagine

- **Area** (bozza, schermata 1). Testata: tipo «Area», nome, riga con quante cartelle, quanti
  progetti attivi e quante attività e task stanno fuori dai progetti; comandi «+ Nuovo task»
  (primario), «+ Nuova attività», «+ Nuovo progetto», «+ Nuova cartella», «Modifica…» (nome e
  colore). Sotto la legenda dei livelli, poi le sezioni, vuote nascoste:
  1. **Progetti**: le cartelle come riquadri con dentro le card dei loro progetti, poi le card dei
     progetti fuori dalle cartelle. Ogni card ha il nome, «N in corso», la scadenza (in ambra se è
     vicina, in rosso se è passata), «Prossimo: …» (la prossima azione della prima attività in corso, oppure il primo task
     aperto del progetto), la barra dei task fatti e i conteggi «3 attività · 4 task · 2 riunioni».
     Nella testata della sezione «Progetti chiusi (n)» apre l'elenco dei chiusi, con «Riapri»;
  2. **Attività fuori dai progetti**, con stato, «2 di 6 task · prossimo: …», scadenza e
     «Trasforma in progetto…»;
  3. **Task fuori dai progetti**, nei gruppi di urgenza di Tutte;
  4. **Riunioni** (le ultime cinque) e **Attività chiuse**. Decisione del 1° dicembre 2026: la bozza
     non le mostra, ma la pagina dell'Area le tiene, perché sono l'unico posto da cui si ritrovano le
     riunioni dell'Area senza progetto e le attività chiuse fuori dai progetti.
- **Progetto** (schermata 2). Testata: percorso (contesto › Area › cartella), tipo «Progetto»,
  nome, riga «Aperto il … · scadenza … · 3 attività, 4 task, 2 riunioni»; comandi «+ Nuovo task»,
  «+ Nuova attività», «Modifica…», «Chiudi il progetto…». A sinistra le **Attività** in card con la
  striscia del colore, lo stato, «Prossimo: …» e la barra «2 di 6 · sequenziale», poi i **Task del
  progetto**, le **Ricorrenti** e le **Attività chiuse**; a destra le **Riunioni**. Un progetto
  chiuso ha «Riapri» al posto dei comandi.
- **Cartella** (indirizzo `/cartelle/:id`, decisione del 1° dicembre 2026, `docs/modifica-riunioni-cartella.md`).
  La bozza non la disegna. È costruita come la pagina del progetto. Testata: percorso (contesto ›
  Area), tipo «Cartella», nome, riga «N progetti attivi · M riunioni». Comandi: «+ Nuovo progetto»
  (primario, il progetto nasce nella cartella), «Rinomina…» ed «Elimina…», le stesse finestre del
  riquadro della cartella nella pagina dell'Area. Eliminata la cartella, si apre la pagina dell'Area.
  Il pulsante + propone il task «Direttamente in» Area della cartella, perché un task non sta in una
  cartella. Su due colonne. A sinistra i riquadri dei progetti attivi, gli stessi della pagina dell'Area, e
  sotto «Progetti chiusi (n)», che apre l'elenco dei chiusi con «Riapri». A destra le **Riunioni**:
  quelle della cartella e quelle dei suoi progetti, anche chiusi, dalla più recente, con «Tutte (n)».
  «Tutte (n)» apre la vista Riunioni filtrata per la cartella. Il nome della cartella apre la pagina
  dalla barra laterale, dal riquadro della cartella nella pagina dell'Area e dal percorso.
- **Attività** (schermata 3). Testata: percorso, tipo «Attività», pallino del colore e titolo, riga
  con stato, ordine dei task e scadenza; comandi «+ Nuovo task», «Modifica…», «Trasforma in
  progetto…», «Un giorno…». Sotto la testata restano i comandi di prima: avanzamento, Sequenziale e
  Parallela, Metti in corso o Togli da In corso, Salva come modello, Chiudi l'attività, Elimina….
  La sezione Riunioni non c'è più, perché le riunioni non stanno nelle attività. Il colore si cambia
  in «Modifica…», con la tavolozza e una riga che dice dove si vede (decisione del 1° dicembre 2026:
  Fabrizio lo cercava lì, e un comando a parte nella seconda riga non si trovava).
- **Task** (schermata 4). Decisione del 1° dicembre 2026: il task non ha una pagina a sé. Il suo
  dettaglio (la colonna di destra nella pagina dell'attività, altrove la finestra) fa da pagina: in
  testa alla finestra il percorso, nei campi **Dove** con il percorso completo e «Sposta…», e
  accanto «Trasforma in attività…». I comandi Fatto, Domani, Scegli giorno… e Delega… restano quelli
  del dettaglio.

### Dove e Sposta…

Il campo «Dove» sostituisce i campi Scheda, Area e Progetto, sia nella finestra «Nuovo task» sia nel
dettaglio. È un solo menu con l'albero del contesto: per ogni Area «Direttamente in …», le cartelle
(che non si scelgono) con i loro progetti e le attività di ogni progetto, i progetti fuori dalle
cartelle, le attività fuori dai progetti; in fondo «Senza area», con «Da nessuna parte» e le attività
senza Area. Nel dettaglio il percorso si legge sempre, e «Sposta…» apre il menu: scegliendo una voce
il task si sposta subito. Nella finestra «Nuovo task» il posto parte da quello della pagina da cui la
si apre (Area, progetto o attività), altrimenti da «Da nessuna parte». «Senza data» vale solo dentro
un'attività, come prima.

### Trasformazioni

- **Attività → progetto** («Trasforma in progetto…» nella pagina dell'attività e nelle righe delle
  attività fuori dai progetti della pagina dell'Area). Nasce un progetto con il nome dell'attività
  nell'Area dell'attività, con la sua scadenza; la cartella è facoltativa. Un'attività senza Area
  sceglie l'Area nella finestra. Due scelte per i task: **restano in un'attività dentro il progetto**
  (preimpostata: l'attività entra nel progetto con tutto quello che ha) oppure **diventano task del
  progetto** (l'attività sparisce; si perdono sequenza, colore, In corso e Dove eri rimasto, e date,
  deleghe e note dei task restano). Un'attività che stava già in un progetto ne esce, e la finestra lo
  dice. Dopo si apre il progetto. Decisione del 1° dicembre 2026: la bozza dice che le riunioni
  dell'attività passano al progetto, ma dopo la migrazione nessuna riunione sta più in un'attività,
  quindi la finestra non ne parla.
- **Task → attività** («Trasforma in attività…» nel dettaglio). Nasce un'attività con il nome del
  task nello stesso posto (Area e progetto); il task diventa il suo primo task, con date, note,
  delega e mail. La finestra chiede l'ordine dei task (sequenziale o parallela) e il colore. Il
  comando non c'è per un task dentro un'attività, per un task fatto, scartato o in un giorno e per le
  occorrenze delle ricorrenti. Dopo si apre l'attività.
- **Area → progetto di un'altra Area** («Trasforma in progetto di…», in basso a sinistra nella
  finestra «Modifica…» dell'Area; decisione del 1° dicembre 2026, così la testata resta quella della
  bozza). Si sceglie l'Area di destinazione e, facoltativa, una sua cartella. Nasce lì un progetto con
  il nome dell'Area, e ci entra tutto quello che stava direttamente nell'Area: attività, task,
  ricorrenti, riunioni e serie. Decisione del 1° dicembre 2026 per quello che un progetto non può
  contenere: i progetti dell'Area passano all'Area di destinazione con il loro contenuto, e le
  cartelle con loro; una cartella con lo stesso nome di una che c'è già si unisce a quella. Se un
  progetto ha lo stesso nome di uno dell'Area di destinazione, la finestra lo dice e non cambia
  niente. L'Area, rimasta vuota, si elimina. Dopo si apre il progetto nuovo.
- **Progetto in un'altra Area**: con il campo Area di «Modifica…» del progetto (vedi sopra).

Dal 1° dicembre 2026 le trasformazioni tengono conto delle riunioni nelle cartelle. Quando un'Area
diventa progetto di un'altra Area, le riunioni e le serie legate a una sua cartella seguono la
cartella nella nuova Area. Se la cartella si unisce a una con lo stesso nome, passano a quella. Nel
progetto nuovo entrano solo le riunioni e le serie dirette dell'Area, senza cartella e senza
progetto. Quando un progetto passa in un'altra Area, le sue riunioni cambiano Area con lui.

### Riunioni nelle cartelle

Decisione di Fabrizio del 1° dicembre 2026 (`docs/modifica-riunioni-cartella.md`). Nell'Area Alfa la
cartella «Progetto Gaia» contiene i progetti della fase 3, del dispatching e degli ottimizzatori. Il
SAL con Alfa, lo Steering Committee e lo Status Update Review riguardano tutto il progetto GAIA e non
uno solo dei progetti. Messe nell'Area si mescolano con le riunioni della Manutenzione. Messe in un
progetto stanno nel posto sbagliato.

- Una riunione si lega a **uno** fra Area, cartella e progetto. La cartella porta con sé la sua Area.
  Il progetto porta la sua cartella, se ce l'ha, e la sua Area. Lo stesso vale per le **serie**.
- Nei dati la cartella di una riunione si scrive solo quando la riunione è legata alla cartella e non
  a un progetto. Con un progetto la cartella si ricava sempre dal progetto. Così, se un progetto
  passa in un'altra cartella, le sue riunioni lo seguono senza riscriverle. L'Area resta sempre
  scritta, anche per una riunione legata a una cartella.
- Una cartella di un'altra Area non vale, e cade. Con cartella e progetto insieme vale il progetto, se
  sta nella cartella. Se il progetto non sta nella cartella, vale la cartella e il progetto resta
  fuori. L'ingresso lo scrive negli avvisi. «Modifica…» non può arrivarci, perché offre solo voci
  coerenti.
- Eliminata la cartella, le sue riunioni e le sue serie restano nell'Area.
- La pagina della cartella mostra le riunioni della cartella e dei suoi progetti. La pagina dell'Area
  mostra quelle di tutta l'Area, cartelle comprese. Nella vista Riunioni una riunione della cartella
  sta nel pulsante e nel riquadro della sua Area. Un filtro per cartella dentro la vista non c'è: la
  specifica non lo chiede. La vista accetta però il filtro della cartella nell'indirizzo, che arriva
  da «Tutte (n)» della pagina della cartella. Il pulsante dell'Area lo dice: «Alfa › Progetto Gaia».
- Nella vista Per Area la riga grigia di una riunione dice il progetto o, senza progetto, la cartella.
- Una riunione o un progetto che cambiano cartella risultano modificati. Lo stesso vale per le
  riunioni di una cartella eliminata. Così la copia dei resoconti sul Mac le riscrive con il posto
  nuovo (decisione del 1° dicembre 2026).

### API di ingresso

Le rotte usate dalla skill note-vocali e dal giro della posta accettano i nomi nuovi (`attivita` al
posto di `scheda`, `/ingresso/attivita` al posto di `/ingresso/schede`) e danno anche le cartelle. I
nomi vecchi funzionano fino al 31 gennaio 2027. I dettagli sono in `docs/api-ingresso.md`.

Dal 1° dicembre 2026 `POST /ingresso/riunione` accetta `cartella`, per nome o per id, insieme ad
`area`. Una cartella che non c'è non si crea. `GET /ingresso/riunioni` dà Area, cartella e progetto
di ogni riunione, e le serie di `GET /ingresso/attivita` danno la cartella. La rotta nuova `POST
/ingresso/collocazione` sposta riunioni e serie già in Varde, per nome, senza rimandarle: serve a
Claude per spostare nelle cartelle le riunioni di prima (decisione del 1° dicembre 2026).

## Concetti

### Contesto

Due contesti separati: **Lavoro** e **Personale**. Un interruttore in cima alla barra laterale (e
in cima alle schermate dell'iPhone) passa dall'uno all'altro. Ogni area, scheda, attività,
ricorrenza e voce di Inbox appartiene a un solo contesto. Tutte le viste mostrano solo il contesto
attivo. Le notifiche arrivano per entrambi i contesti.

Sul pulsante dell'altro contesto un **numeretto** rosso dice quante cose ci sono da fare oggi lì: è
il numero di Oggi di quel contesto, come i numeretti delle app sull'iPhone. A zero non compare. Sul
contesto attivo non c'è, perché quel numero è già accanto a Oggi. (Chiesto da Fabrizio il 23
novembre 2026.)

Il contesto scelto si ricorda **per dispositivo**: il Mac e l'iPhone possono stare su contesti
diversi. Un dispositivo che non ha ancora scelto parte da Lavoro. (Deciso con Fabrizio il 17
novembre 2026.)

La posta decide il contesto da sola: Outlook è sempre Lavoro, Gmail è sempre Personale.

### Area

Raggruppa le schede: un cliente o un ambito stabile (Alfa, nimbo, Prodotto, Team, Formazione…).
Ha un nome, un ordine e, dal 27 novembre 2026, un **colore**, dalla stessa tavolozza delle schede: si
vede nella pagina Riunioni (la barra a sinistra delle righe, il pallino dei pulsanti e dei riquadri).
Un'Area nuova prende il colore successivo della tavolozza, e le Aree che c'erano l'hanno preso a
rotazione nel loro ordine. Si cambia con «Colore» nella pagina dell'Area (decisione del 27 novembre
2026: la specifica chiede il colore dell'Area, che prima non c'era). Le ricorrenti si possono attaccare
a un'Area. Dentro un'Area possono esserci dei progetti (vedi «Progetto»).

Un'Area si crea nella vista **Aree** con «+ Nuova Area…», oppure scrivendo un nome nuovo nel campo
Area di «+ Nuova scheda» (o della modifica di una scheda). Nome e ordine si cambiano nella vista
Aree. (Vista decisa il 20 novembre 2026: prima nome e ordine stavano in una finestra «Aree…».)

**Eliminare un'Area** (richiesta di Fabrizio del 1° dicembre 2026). «Elimina l'Area…» sta nella
finestra «Modifica…» dell'Area, sotto il colore, accanto a «Trasforma in progetto di…». Un'Area si
elimina solo se è vuota: niente cartelle, niente progetti (anche chiusi), nessuna attività che non
sia chiusa, nessun task aperto o in un giorno, nessuna ricorrente, nessuna riunione e nessuna serie.
Se non è vuota, la finestra dice che cosa contiene e non elimina niente. Se è vuota, la finestra dice
che cosa resta: le attività chiuse e i task fatti o scartati restano, senza Area. Si perdono il nome e
il colore. Eliminata l'Area, si apre la vista Aree.

### Progetto

Un livello facoltativo fra Area e scheda (specifica del 27 novembre 2026,
`docs/specifica-progetti-riunioni.md`). Le Aree sono i clienti e gli ambiti stabili, le schede gli
obiettivi a breve termine. In Alfa c'è il Progetto Gaia: dura anni e contiene molte schede. Come
scheda non si chiuderebbe mai, come Area si perderebbe la pagina che mostra tutto il cliente.

- Un progetto sta sempre in un'Area. Ha nome, ordine dentro l'Area e stato: attivo o chiuso. Il nome
  è unico nella sua Area, senza badare alle maiuscole.
- È facoltativo. Un'Area può avere progetti oppure no. Anche un'Area con progetti può avere schede
  fuori dai progetti.
- Dentro un progetto ci sono schede, attività fuori dalle schede e ricorrenti, tutte della stessa
  Area. Un progetto senza schede è normale: la manutenzione Alfa è un progetto con sole attività e
  ricorrenti. Un'attività dentro una scheda sta nel progetto della scheda.
- Cambiando l'Area di una scheda, di un'attività o di una ricorrente, il progetto resta solo se è
  della nuova Area. Altrimenti il campo Progetto si svuota, e nella finestra una riga sotto il campo
  lo dice.
- Un progetto si chiude a mano, con «Chiudi il progetto» dalla sua pagina. Non si chiude da solo.
  Si chiude solo se non ha schede aperte (in corso, attive o in un giorno), attività aperte o in un
  giorno, o ricorrenti attive. Altrimenti la finestra dice cosa c'è ancora dentro, con i numeri, e
  le sezioni della pagina mostrano dove. Un progetto chiuso sparisce dalla barra laterale e si
  ritrova nella pagina dell'Area, in «Progetti chiusi», con «Riapri».
- Il progetto non ha colore, punto di ripresa o stato «in corso»: quelle cose restano della scheda.
  Dal 1° dicembre 2026 ha una scadenza facoltativa e può stare in una cartella (vedi «Gerarchia»).

Un progetto si crea con «+ Nuovo progetto…» dalla vista Aree o dalla pagina dell'Area: la finestra
chiede il nome e l'Area. Si rinomina dalla sua pagina e si riordina dentro l'Area con «Su» e «Giù»
nella vista Aree.

### Scheda

È la macro attività (per esempio "Offerta Nimbo"). Campi:

- titolo, Area (facoltativa), progetto (facoltativo, fra quelli attivi della sua Area), **colore**
  scelto da una tavolozza;
- **stato**: `in corso`, `attiva`, `un giorno`, `chiusa`;
- **modalità**: `sequenziale` (i task hanno un ordine e si fanno uno alla volta) oppure
  `parallela`;
- scadenza facoltativa;
- **dove eri rimasto**: una riga di testo, con chi l'ha scritta (`tu` o `Claude`) e quando;
- data facoltativa "riguarda il" (per le schede in un giorno).

Regole:

- **Chiusura**: una scheda si chiude quando tutte le sue attività (escluse quelle in un giorno e
  quelle scartate) sono fatte. Quando l'ultima viene segnata fatta, l'app **propone** di chiudere
  la scheda e non la chiude da sola, perché spesso si aggiunge un task all'ultimo momento.
- **Prossima azione**: in una scheda sequenziale è la prima attività aperta nell'ordine dei task.
  Nelle viste generali (Oggi, Tutte le attività) di una scheda sequenziale compare **solo** la
  prossima azione. In una scheda parallela compaiono tutte.
- **Avanzamento**: fatte su totale (escluse un giorno e scartate), mostrato come "2/6" e come barra.
- **In corso**: le schede su cui Fabrizio lavora in questo periodo. Le sceglie **sempre lui a
  mano**, con un comando ("Metti in corso" / "Togli da In corso"). Nessun limite rigido; oltre 6
  l'app mostra un avviso discreto.
- **Ferma**: una scheda in corso non toccata da 3 giorni lavorativi mostra "ferma da N giorni".
  Toccata significa: un'attività creata, modificata o chiusa, oppure il punto di ripresa
  aggiornato. N conta i giorni lavorativi dopo l'ultima modifica, oggi compreso. Nel Personale si contano
  i giorni di calendario. (Deciso il 17 novembre 2026.)
- **Creazione**: «+ Nuova scheda» chiede titolo, Area e scadenza facoltativa. La modalità parte
  da sequenziale e il colore è proposto a rotazione dalla tavolozza. Modalità, colore, titolo, Area
  e scadenza si cambiano poi dalla scheda: la modalità con l'interruttore, gli altri in «Modifica…».
- **Chiusura proposta**: quando l'ultima attività aperta viene segnata fatta si apre una finestra
  «Tutte le attività di … sono fatte. Chiudere la scheda?», con «Lascia aperta» e «Chiudi la
  scheda». Se la si lascia aperta, la scheda mostra «Chiudi la scheda» in testata. Una scheda con
  attività ancora aperte non si chiude. Prima quelle si fanno o si scartano.
- **Schede chiuse**: spariscono dalle viste e dai gruppi della barra laterale. Si ritrovano nel
  gruppo «Chiuse» in fondo alla barra laterale, chiuso per default, con le più recenti in cima
  (sull'iPhone in Altro), e nella pagina della loro Area. Una scheda chiusa si apre e si legge come
  le altre, e in testata ha «Riapri».
- **Modelli**: una scheda si può salvare come modello (titolo con segnaposto, task, modalità).
  Creare da modello chiede solo i valori dei segnaposto (per esempio il cliente) e le date.
  I segnaposto si scrivono fra graffe («Offerta {cliente}») nel titolo e nei task. «Salva come
  modello» propone il titolo e i task della scheda, uno per riga, da ritoccare. In «+ Nuova
  scheda» il campo «Parti da» sceglie il modello: allora si chiedono i valori dei segnaposto, l'Area
  e la scadenza, e la finestra mostra il titolo che avrà la scheda. Un modello si elimina da lì.
  (Deciso il 17 novembre 2026.)
- **Task**: nell'interfaccia le attività di una scheda si chiamano «task»: «Dettaglio · task 2»,
  «+ Aggiungi un task…», «Task, uno per riga». Fuori dalle schede restano «attività». (Deciso da
  Fabrizio il 24 novembre 2026, al posto di «passo».)
- **Eliminare**: «Elimina…», in fondo ai comandi della testata, cancella davvero la scheda e tutti
  i suoi task, con le loro date, note e deleghe. Prima si apre una finestra che dice cosa si perde:
  la scheda, quanti task ha e quanti sono ancora da fare. Il comando che cancella è «Elimina la
  scheda», accanto c'è «Annulla». Dopo si apre la pagina dell'Area della scheda, o Oggi se la
  scheda non ha un'Area. Le mail da cui erano nati i task restano in Inbox fra quelle già
  smistate, così la stessa mail non rientra. Una voce tornata in Inbox da Un giorno per la scheda o
  per un suo task sparisce con lei. (Deciso il 24 novembre 2026.)

### Attività

Campi:

- titolo, note facoltative;
- scheda (facoltativa) oppure **sciolta**; le sciolte possono avere un'Area. «Sciolta» è solo una
  parola dei documenti: l'interfaccia non la usa. Un'attività senza scheda mostra la sua Area, se ce
  l'ha, altrimenti niente. Nei menu della scheda la prima voce è «Nessuna». In In attesa il gruppo
  delle deleghe senza scheda si chiama «Senza scheda». (Fabrizio, 23 novembre 2026: «Attività
  sciolta» era rumore.)
- **data pianificata** (quando pensa di farla) e **scadenza** (facoltativa, la scadenza vera);
- **orario** facoltativo, cioè ora di inizio e durata, nel giorno dell'attività (vedi Agenda);
- **contatore dei rinvii**;
- stato: `aperta`, `fatta`, `un giorno`, `scartata`;
- **prima di tutto** (vedi Oggi);
- delega (vedi Delega);
- origine: `manuale`, `outlook`, `gmail`, `appunto`, `claude` (anche le voci di Inbox mandate da
  Claude), `ricorrenza`;
- collegamento a un thread di posta, se nasce da una mail o se la delega è partita con una mail.

Un'attività si modifica (titolo, note, data pianificata, scadenza, scheda) nel suo **dettaglio**,
che si apre cliccando il titolo: nella vista Scheda è la colonna di destra, altrove una finestra.
Un'attività non si cancella. Si **scarta**, dal dettaglio.

I campi del dettaglio si salvano da soli, uscendo dal campo. La finestra ha in basso a destra
**Chiudi**, il pulsante primario, al posto dell'«OK» che ci si aspetta lì. «Segna come fatta» resta
fra gli altri comandi, come pulsante normale: in quella posizione veniva premuto per abitudine.
Accanto al titolo della finestra ci sono la scheda e la sua Area, oppure solo l'Area, oppure niente.
(Fabrizio, 23 novembre 2026.)

**Trasforma in scheda…**: quando un'attività si rivela un piccolo progetto, dal suo dettaglio
(accanto al campo Scheda) diventa una scheda. Regole, decise il 20 novembre 2026:

- la finestra chiede il titolo della scheda (proposto: il titolo dell'attività), l'Area (quella
  dell'attività o della sua scheda), la scadenza (quella dell'attività) e i task, uno per riga;
- la prima riga è l'attività stessa, con il titolo eventualmente cambiato. Tiene date, note, delega,
  mail collegata e posto in Prima di tutto, e diventa la prossima azione della scheda. Le altre
  righe diventano i task dopo, senza data;
- la scheda nasce sequenziale e attiva, con il colore proposto a rotazione, e si apre;
- se l'attività stava in un'altra scheda, ne esce;
- non si trasformano le attività fatte, scartate o in un giorno, e le occorrenze delle ricorrenti
  (la ricorrenza ne creerebbe un'altra alla data successiva).

Non esiste un campo priorità. È una scelta voluta: Fabrizio ha dichiarato che con le priorità
manuali tutto finisce per sembrare urgente. L'urgenza la ricava l'app dalle date.

### Un giorno

Contenitore per cose da fare senza un quando (Someday/Maybe di GTD). Vale per schede e attività.
Le schede in un giorno non compaiono fra quelle in corso o attive, e le loro attività restano
fuori da Oggi e da Tutte le attività. Un'attività in un giorno dentro una scheda attiva resta
visibile solo nella scheda, in una sezione separata.

Data facoltativa **riguarda il**: in quella data la voce rientra in Inbox per essere ridecisa.
Senza data, la voce aspetta la revisione settimanale.

Regole di dettaglio, decise il 17 novembre 2026:

- un'attività va in Un giorno da «Scegli giorno…» (il pulsante «Un giorno») o dalla revisione. La
  data «riguarda il» si mette poi nel suo dettaglio. Una scheda ci va con «Un giorno…» nella sua
  testata, che chiede la data facoltativa;
- la vista **Un giorno** elenca le schede in un giorno, le attività sciolte in un giorno e anche
  quelle in un giorno dentro una scheda attiva, con la scheda accanto. Ognuna ha «Attiva» ed
  «Elimina», e la data «riguarda il» si cambia sul posto;
- «Attiva» rimette un'attività fra le aperte senza data (la si ritrova in Tutte le attività) e una
  scheda fra le attive;
- «Elimina» scarta un'attività. Per una scheda scarta le attività ancora aperte e la chiude: si
  ritrova fra le chiuse e si può riaprire. Così niente si cancella davvero. Per cancellare davvero
  una scheda c'è «Elimina…» nella sua testata (vedi «Scheda»).

### Riunione

Le riunioni di Fabrizio sono registrate e trascritte da Dixit, oppure dettate come nota vocale. Dal
28 novembre 2026 possono arrivare anche da una trascrizione di Teams scaricata a mano.
Claude ne fa due testi e le manda a Varde con le cose da fare nate dalla riunione (specifica del 27
novembre 2026). Il **resoconto** è dettagliato, per Fabrizio, e contiene tutto. La **minuta** è
schematica e si manda per mail ai partecipanti. In WorkHub i resoconti erano sparsi nelle cartelle,
la minuta non esisteva come testo a parte e le cose da fare non erano collegate alla riunione.

Una riunione ha titolo (l'argomento, senza la data), data, ora e durata facoltative, contesto, Area,
cartella (dal 1° dicembre 2026), progetto e scheda facoltativi (con le regole dei progetti: stessa Area), serie facoltativa,
partecipanti (persone dello stesso elenco delle deleghe: un nome nuovo entra nell'elenco), fonte
(Dixit, nota vocale, trascrizione di Teams, importata da WorkHub), resoconto, minuta facoltativa, il giorno in cui la
minuta è stata inviata e il percorso del file della trascrizione sul Mac. Finché Fabrizio non la
apre la prima volta, la riunione è **nuova**. Senza Area si vede solo nella vista Riunioni. Con una
scheda, la riunione prende l'Area della scheda e, se non ne ha uno, il suo progetto.

Titolo, data, ora, durata, Area, progetto, scheda, serie e partecipanti si cambiano con «Modifica…».
Dal 1° dicembre 2026 Area, cartella e progetto si scelgono in un solo menu ad albero, «Dove», come
nella finestra «Nuovo task». Per ogni Area c'è «Direttamente in …», poi le cartelle con i loro
progetti rientrati, poi i progetti fuori dalle cartelle. In fondo c'è «Senza area», con «Da nessuna
parte». Le cartelle si scelgono. Il progetto chiuso in cui sta la riunione resta fra le scelte, con
«(chiuso)». Se il posto di adesso non è nel menu, per esempio in un'Area archiviata, la finestra non
lo cambia.
La minuta si modifica sul posto. Una minuta modificata da Fabrizio non si riscrive più quando Claude
rimanda la riunione. Il resoconto è in sola lettura: lo scrive Claude, e se è sbagliato si rifà.
«Elimina…» cancella la riunione: le attività nate dalla riunione restano, senza il collegamento, e
così le voci di Inbox ancora da smistare. Le minute da inviare non diventano attività: basta il segno
«minuta da inviare», perché non tutte le minute vanno mandate.

Dal 1° dicembre 2026 (`docs/modifiche-riunioni.md`) ogni riunione ha la minuta: la scrive sempre
Claude, anche per le riunioni interne. La minuta è **da inviare** solo se fra i partecipanti c'è almeno
una persona esterna: senza esterni il segno «minuta da inviare» non c'è. «Segna come inviata» resta
anche per le riunioni interne.

**Persone nelle riunioni.** Ogni persona ha un **nome breve** e il segno **esterna**, che si correggono
a mano dalle Impostazioni e valgono per tutte le riunioni. Finché non li si corregge valgono quelli
proposti, decisi durante lo sviluppo:

- una persona è esterna se ha indirizzi e nessuno è di un dominio di Fabrizio (quelli delle sue caselle
  di Outlook). Senza indirizzi è interna;
- il nome breve è il nome di battesimo per un interno (tutto il nome tranne l'ultima parola: «Gian
  Luca»), il cognome per un esterno («Bisi»). Un nome di una parola sola resta com'è;
- due persone con lo stesso nome breve proposto prendono anche l'iniziale del cognome: «Gianni F.».
  Un nome breve scritto a mano resta com'è;
- Fabrizio si riconosce dai suoi indirizzi e da un nome fatto solo di parole del suo nome: «Pasini
  Fabrizio» (come lo scrive Dixit), «Fabrizio Pasini», «Fabrizio». Un collega che si chiama Fabrizio
  Rossi no;
- un parlante che Dixit non ha riconosciuto («Parlante A», «Speaker 2») è un partecipante da
  riconoscere.

La **riga dei partecipanti** degli elenchi segue l'ordine della riunione, perché chi sta in cima è un
principale. Fabrizio non compare mai, e ogni persona si mostra con il nome breve: «con Lorenzo», «con
Lorenzo e Gianni», «con Lorenzo, Gianni e Luigi», oltre tre «con Lorenzo, Bisi e altri 4». I
parlanti non riconosciuti si dicono «partecipanti da riconoscere» («con Lorenzo e partecipanti da
riconoscere»; oltre tre persone contano fra gli «altri»). Con il solo Fabrizio (una nota dettata da
solo) la riga non c'è.

In «Modifica…» i partecipanti sono un elenco: si aggiungono scegliendo dalle persone, con il
completamento, o scrivendo un nome nuovo, che entra nell'elenco delle persone; si riordinano
trascinandoli (sull'iPhone con le frecce ↑ ↓); si tolgono con la ✕. Il primo è segnato «principale».

Ogni riunione ha l'istante dell'ultima modifica. Cambia quando cambiano i suoi dati, la minuta, i
partecipanti, o il nome, il nome breve o il segno esterna di uno di loro. Serve alla copia dei
resoconti sul Mac (`GET /ingresso/riunioni?modificate_dal=`, in `docs/api-ingresso.md`).

Le riunioni ricorrenti (il SAL settimanale del Progetto Gaia, la riunione di area) formano una
**serie**: nome, contesto, Area, cartella e progetto facoltativi. Una serie nuova nasce nel posto
della riunione che la crea. La serie si sceglie o si crea scrivendone il
nome in «Modifica…», oppure arriva da Claude. Serve a tre cose: «‹ precedente» e «successiva ›» nella
pagina della riunione; la sezione «Ancora aperte dalla precedente» nelle cose da fare, cioè le
attività nate dalla riunione precedente della serie ancora aperte; il filtro per serie nella vista
Riunioni.

## Viste

La bozza dell'interfaccia (`docs/bozza-interfaccia/`) mostra ogni vista. Domani, Settimana, il
pannello di Oggi e la finestra «Nuova attività» sono nei mockup della specifica del 26 novembre 2026
(`docs/specifica-viste-oggi-domani-settimana.md`). Sul Mac c'è una barra laterale scura con:
interruttore Lavoro/Personale, voci di navigazione con i conteggi (Inbox, Oggi, **Domani** con il suo
numero, **Settimana** senza numero, Tutte le attività, In attesa, **Riunioni** senza numero, Un
giorno, Revisione settimanale, Impostazioni), l'elenco delle **Aree** con i loro progetti e le loro
schede, il gruppo Ricorrenti e il gruppo Chiuse. In
fondo "+ Nuova scheda" e il numero di versione. In ogni schermata, in basso a destra, c'è il
**pulsante +** (vedi «Pulsante + e Nuova attività»).

L'elenco delle Aree, deciso il 20 novembre 2026 su richiesta di Fabrizio, prende il posto degli
elenchi **In corso** e **Altre attive** della bozza, così le schede non si ripetono:

- il titolo «Aree · N» apre la vista Aree. La freccia accanto apre e chiude tutto l'elenco;
- ci sono tutte le Aree del contesto, nel loro ordine, anche quelle senza schede. In fondo «Senza
  area», se ci sono schede senza Area;
- il nome di un'Area apre la **pagina dell'Area**. La freccia accanto apre e chiude le sue schede.
  Un'Area senza schede non ha la freccia;
- in ogni Area le schede **in corso** stanno in cima, in grassetto, poi le attive, ognuna con
  pallino colore, titolo e avanzamento. Le schede in un giorno stanno nella vista Un giorno, le
  chiuse nel gruppo «Chiuse»;
- un'Area parte aperta se ha una scheda in corso, così le schede su cui si lavora si vedono subito.
  Le altre partono chiuse. Ogni gruppo si ricorda se è aperto, su ogni dispositivo;
- dal 27 novembre 2026 l'elenco è un albero **Area › Progetto › schede**. Dentro un'Area vengono
  prima i progetti attivi nel loro ordine, poi le schede fuori dai progetti. Un progetto ha il nome
  (che apre la sua pagina) e la freccia che apre e chiude le sue schede, rientrate di un gradino. Un
  progetto senza schede non ha la freccia. Un progetto parte aperto se ha una scheda in corso, come le
  Aree. Il numero accanto all'Area conta anche le schede dei suoi progetti.

### Striscia In corso

In cima a ogni vista. In **Oggi** è completa: una card per scheda in corso, in griglia da 3
colonne, con barra del colore a sinistra, titolo, eventuale "ferma da N giorni", prossima
azione, riquadro "dove eri rimasto", autore e ora dell'appunto e un comando "Aggiorna". Si può
ridurre. Nelle **altre viste** è compatta: una riga di chip (colore, titolo, prossima azione
abbreviata).

### Oggi

Data del giorno e contesto. A destra del titolo il selettore **Oggi | Domani | Settimana**, a tre
segmenti, che c'è anche in Domani e in Settimana. Sotto, due colonne (dal 26 novembre 2026):

- a sinistra, nell'ordine:
  1. striscia In corso completa;
  2. **Prima di tutto**: al massimo 3 attività, numerate 1–3, che Fabrizio sceglie come da fare per
     prime. Il limite di 3 è voluto. Un posto libero mostra "Trascina qui una terza attività,
     oppure lascia il posto libero". La scelta vale per il giorno: a mezzanotte si azzera.
     Sul Mac si trascina dentro la sezione, fuori dalla sezione e per cambiare l'ordine. Si può fare
     anche senza trascinare. Il posto libero si può cliccare, e apre l'elenco delle attività di oggi
     fra cui sceglierne una. Il dettaglio di ogni attività ha «Metti in Prima di tutto» e «Togli da
     Prima di tutto», ed è il modo che si usa sull'iPhone. Un'attività segnata fatta passa in «Fatte
     oggi» e libera il suo posto. Lo stesso succede se viene rinviata a un altro giorno. (Deciso con
     Fabrizio il 17 novembre 2026.);
  3. **Scaduto** (titolo in rosso): attività con scadenza passata;
  4. **Solleciti**: deleghe e attese di una risposta con data di sollecito oggi o passata, oppure
     con risposta arrivata. Il titolo era «Solleciti delle deleghe»: è diventato «Solleciti» il 24
     novembre 2026, quando sono arrivate le attese;
  5. **Ricorrenti**: occorrenze dovute oggi o arretrate ("da ieri");
  6. **Da fare oggi**: attività con data pianificata oggi, e quelle senza data pianificata che
     scadono oggi (26 novembre 2026: la Settimana mette queste ultime nel giorno della scadenza, e
     la colonna di oggi deve essere Oggi). La sezione c'è anche vuota, perché ci si trascinano le
     prossime azioni;
  7. **Fatte oggi**: barrate, per dare il senso del lavoro fatto.
- a destra, il **pannello** (largo 300–380 px), con i riquadri impilati:
  - **Riunioni nuove** (27 novembre 2026), sopra gli altri, solo quando ce ne sono: le riunioni del
    contesto arrivate e non ancora aperte, dalla più recente, con titolo, data, il chip della scheda
    o del progetto e «minuta da inviare» se c'è. Un clic apre la riunione, che esce dal riquadro;
  - **In attesa**: tutte le deleghe e le attese di una risposta aperte del contesto, anche quelle
    con il sollecito nei giorni dopo, per data di sollecito. Ogni voce ha il titolo, a destra il
    sollecito (la data in grigio se è più avanti, «oggi» o «sollecito scaduto» in arancione, «risposta
    arrivata» in verde), «da Persona · dal 24 nov · canale» e la scheda con il suo pallino. Un clic
    apre il dettaglio. La sezione Solleciti, a sinistra, continua a mostrare solo quelle da
    sollecitare oggi o prima;
  - **Prossime azioni senza data**: i task da pianificare delle schede in corso e attive (non di
    quelle in un giorno). Di una scheda sequenziale la prima attività aperta, se non ha data; di una
    parallela tutte le attività aperte senza data (deciso con Fabrizio il 26 novembre 2026). Fuori
    le deleghe e le attese, quelle già in Prima di tutto e quelle con la scadenza nei prossimi 7
    giorni, che hanno già il loro giorno nella Settimana. Prima le schede in corso, poi le attive;
    dentro, dalla più vecchia. Ogni voce ha la maniglia per trascinarla, il titolo, la scheda, il
    pulsante **Oggi** (la data pianificata diventa oggi) e **…**, che apre lo stesso riquadro di
    «Scegli giorno…». Sul Mac la voce si trascina in «Da fare oggi» (diventa di oggi) o in «Prima di
    tutto» (diventa di oggi e prende un posto, se ce n'è uno libero).

Sotto i 1100 px di larghezza il pannello scende sotto la colonna principale. Sull'iPhone i riquadri
stanno dopo «Da fare oggi», chiusi: si vedono titolo e numero, e si aprono con un tocco.

Le attività nuove si aggiungono con il pulsante +. Fino alla 0.8 c'erano il campo di aggiunta rapida
in Oggi e il + del solo iPhone: dal 26 novembre 2026 li sostituisce la finestra «Nuova attività».

Ogni attività aperta mostra: casella per segnarla fatta, titolo, meta (chip della scheda con
colore, badge scadenza, "rinviata N volte" da 2 in su, tipo da rispondere, origine) e due comandi:
**Domani** e **Scegli giorno…**. "Scegli giorno…" apre una piccola finestra con scorciatoie per i
prossimi giorni lavorativi, un calendario del mese con oggi evidenziato e la scadenza
dell'attività segnata in teal, e "Un giorno".

### Domani

L'Oggi di domani: quello che domani si troverà in Oggi, se nessuno lo tocca. Nel Lavoro domani è il
prossimo giorno lavorativo, come per il pulsante «Domani» di una riga: di venerdì la vista mostra
lunedì, e ci mette anche quello che cade nel fine settimana in mezzo (deciso con Fabrizio il 26
novembre 2026). Nel Personale è il giorno dopo.

- in testa «Venerdì 27 novembre · Lavoro» e il titolo «Domani», con il selettore a destra;
- la striscia In corso compatta, come nelle altre viste;
- le sezioni, solo se non vuote, ognuna con il numero: **In scadenza domani**, **Solleciti**
  (deleghe e attese con il sollecito domani, con «aspetti la risposta di Persona dal…»),
  **Pianificate** (con le occorrenze delle ricorrenti, anche quelle che nasceranno stanotte, con la
  regola: «ogni venerdì»). Niente Prima di tutto;
- ogni riga ha la casella, **Anticipa a oggi** (la data diventa oggi) e **Scegli giorno…**;
- a destra lo stesso pannello di Oggi. Nelle prossime azioni il pulsante è **Domani** e il
  sottotitolo «Dalle schede attive · pianificale con un clic». In Domani non si trascina, e le voci
  non hanno la maniglia.

Il numero accanto a «Domani» nella barra laterale conta le righe della vista.

### Settimana

Sette colonne, da oggi ai sei giorni dopo: una finestra che si sposta ogni giorno, non lunedì–
domenica. In testa «26 novembre – 2 dicembre · Lavoro», il titolo e il selettore, poi la riga «Trascina
un'attività da una colonna all'altra per spostarla di giorno. Dal riquadro in basso pianifichi le
prossime azioni senza data.»

- intestazione di colonna: giorno e numero («Gio 26», «Mar 1 dic» al cambio di mese); a destra «Oggi»
  nella colonna di oggi, «Domani» nella colonna del giorno di Domani, altrimenti il numero di
  attività. La colonna di oggi ha il bordo verde acqua;
- ogni attività sta nel giorno in cui la si troverà in Oggi: la colonna di oggi è esattamente Oggi
  (le aperte), le altre sono le pianificate di quel giorno, le delegate al giorno del sollecito, le
  attività senza data pianificata al giorno della scadenza, e le occorrenze delle ricorrenti che
  nasceranno quel giorno. Nelle schede sequenziali c'è solo la prossima azione, come nelle altre
  viste. Le fatte non ci sono;
- in ogni colonna: scadute (solo oggi), in scadenza, solleciti, pianificate. La card ha il titolo, che
  va a capo, la scheda con il pallino e le etichette: «scaduta…» e «scade…» in rosso, «sollecito ·
  Persona» in viola con il bordo tratteggiato, la regola di una ricorrente, «rinviata N volte» in
  arancione (da 2 in su, come nelle altre viste). Un clic apre il dettaglio;
- nel Lavoro sabato, domenica, festivi e ferie **senza attività** sono larghi la metà (75 px invece
  di 150 px), con il fondo più scuro. Appena ricevono un'attività tornano larghi. Nel Personale tutte
  le colonne sono larghe uguali. Se lo spazio non basta, le colonne scorrono di lato; sull'iPhone
  c'è una colonna per schermata, che si aggancia scorrendo;
- sotto, il riquadro **Prossime azioni senza data**, con le stesse voci del pannello di Oggi, come
  chip (pallino, titolo, «· scheda»).

Trascinamento (con il mouse sul Mac, con una pressione prolungata sull'iPhone):

- una card su un altro giorno: cambia la data pianificata (la scadenza resta; se il giorno nuovo è
  oltre la scadenza, una riga lo dice, senza fermare niente). Una delega o un'attesa cambia la data
  di sollecito. Un'occorrenza prevista nasce subito, al giorno scelto: si sposta solo lei;
- in avanti conta un rinvio, come il pulsante «Domani»; indietro no. Come sempre, dare la data a
  un'attività che non l'aveva non è un rinvio;
- una card sul riquadro in basso: perde la data pianificata. Vale solo per i task di una scheda con
  la data pianificata: per le attività sciolte, le deleghe e le ricorrenti il riquadro non si accende;
- un chip su un giorno: prende quella data;
- durante il trascinamento la colonna sotto il puntatore si accende (fondo e bordo verde acqua);
- lo spostamento si vede subito. Se il server lo rifiuta, la card torna al suo posto e la banda in
  cima dice perché.

### Agenda

Dal 1° dicembre 2026 (specifica `docs/specifica-calendario-outlook.md`, mockup
`docs/bozza-interfaccia/agenda-calendario.html`). Oggi, Domani e Settimana si vedono in due modi:
**Elenco**, la vista di sempre, e **Agenda**, con le attività collocate in un orario. Il selettore
Elenco | Agenda sta a sinistra di Oggi | Domani | Settimana. Varde ricorda la scelta per ciascuna
delle tre viste, sul dispositivo. Sull'iPhone l'Agenda c'è per Oggi e Domani. La Settimana
sull'iPhone resta a elenco.

**Orario di un'attività.** Un'attività può avere, oltre alla data, un'ora di inizio e una durata (30
minuti se non si sceglie). L'ora vale per il giorno dell'attività. Per un'attività normale è la data
pianificata. Per una delega o un'attesa è il giorno del sollecito. Senza giorno non c'è ora. Le
regole, decise durante lo sviluppo il 1° dicembre 2026:

- l'ora si dà dal dettaglio e dalla finestra Nuova attività, con un campo accanto alla data. La
  durata compare quando c'è l'ora. Nella finestra Nuova attività l'ora non c'è se l'attività nasce
  delegata, in Un giorno o senza data;
- ogni comando che cambia il giorno toglie l'ora, perché l'orario di un giorno non vale per un
  altro. Vale per Domani, Scegli giorno…, Anticipa a oggi, lo spostamento di giorno nella Settimana
  a elenco, la delega, «Sollecitato», «Ripresa in carico», Un giorno e la risposta arrivata che
  porta il sollecito a oggi;
- l'ora resta in due casi. Il primo è il trascinamento nell'Agenda, che porta sempre l'ora. Il
  secondo è il campo Pianificata del dettaglio, dove data e ora si vedono insieme;
- il rinvio notturno toglie l'ora alle attività che sposta. Toglie l'ora anche alle attività aperte
  il cui giorno è passato, comprese le deleghe con il sollecito di ieri. Una ricorrente fa nascere le
  occorrenze senza ora;
- nelle viste a elenco l'ora si legge prima del titolo («14:00 · Inviare PO firmato»). Nello stesso
  giorno le attività con l'ora vengono prima, in ordine di ora, dentro l'ordine per urgenza di ogni
  vista.

**Lavoro, Personale o Entrambi.** L'Agenda mostra i due contesti insieme. Accanto a Elenco | Agenda,
solo in Agenda, c'è un terzo selettore: Lavoro | Personale | Entrambi. All'inizio vale il contesto in
cui si è. Varde ricorda la scelta sul dispositivo, per ciascun contesto della barra: da Lavoro si
passa a Entrambi, e il Personale resta com'era. Con Entrambi le attività personali hanno la sigla P
accanto al titolo, e il sottotitolo della pagina dice «Lavoro e Personale».

**Oggi e Domani in Agenda.**

- sopra la griglia c'è la riga **Libero**, con le fasce libere del giorno;
- a sinistra c'è la griglia del giorno, dalle 8 alle 19, a passi di mezz'ora. Se un'attività esce da
  quell'orario la griglia si allarga quanto serve. Fuori dall'orario di lavoro il fondo è
  tratteggiato. In Oggi una linea rossa segna l'ora attuale;
- le attività con l'ora sono blocchi bianchi, con il bordo sinistro del colore dell'Area. Il blocco ha
  la casella per segnarla fatta, l'orario, il titolo e, se è alto almeno un'ora, la scheda. Un blocco
  fino a 20 minuti sta su una riga sola («9:15 Stand up»). Un blocco fino a 40 minuti ha ora e titolo
  di seguito. Un clic apre il dettaglio. Un'attività fatta esce dalla griglia;
- a destra c'è **Da collocare**, con le attività del giorno senza ora e le loro etichette (scaduta,
  sollecito, ricorrente, rinviata N volte). Sotto resta In attesa, come nella vista a elenco;
- Domani è il giorno della vista a elenco, cioè quello del contesto della barra. Del contesto della
  barra ci sono anche le attività dei giorni in mezzo (di venerdì, nel Lavoro, quelle del fine
  settimana). Dell'altro contesto ci sono solo quelle del giorno.

**Settimana in Agenda.** Sette giorni da oggi, come la Settimana a elenco. Sotto le intestazioni dei
giorni c'è la fascia **Senza orario**, con le attività del giorno senza ora. Sotto ancora c'è la
griglia oraria. Più in basso resta il riquadro Prossime azioni senza data. Sabato e domenica sono
stretti solo con il filtro Lavoro, e solo se non c'è niente da vedere. Con Personale o Entrambi
hanno la larghezza degli altri giorni. La testata di un festivo porta il nome della festa, e quella
di un giorno di ferie la parola «ferie».

**Spostare, collocare, allungare.** Il trascinamento è quello della Settimana: con il mouse sul Mac,
con una pressione prolungata sull'iPhone.

- un'attività da Da collocare (o dalla fascia Senza orario, o dal riquadro delle prossime azioni)
  nella griglia prende l'ora del punto in cui cade, a passi di 15 minuti, e 30 minuti di durata. Nella
  Settimana prende anche il giorno della colonna;
- un blocco trascinato cambia orario, a passi di 15 minuti, con la stessa durata. L'ora sul blocco si
  aggiorna mentre si trascina. Nella Settimana, di lato, cambia giorno e tiene l'ora. In avanti conta
  un rinvio, come sempre;
- tirando il bordo in basso di un blocco cambia la durata, a passi di 15 minuti, da 15 minuti in su;
- un blocco portato su Da collocare, o sulla fascia Senza orario del suo giorno, perde l'ora e tiene
  la data. Portato sulla fascia di un altro giorno, si rinvia a quel giorno senza ora;
- un'occorrenza prevista di una ricorrente portata nella griglia nasce al giorno scelto, e poi prende
  l'ora. Si sposta solo la prossima, come nella Settimana a elenco;
- due attività che si sovrappongono si affiancano: la prima a sinistra;
- lo spostamento si vede subito. Se il server lo rifiuta, il blocco torna al suo posto e la banda in
  cima dice perché.

**Fasce libere.** Una fascia libera è un tratto dell'orario di lavoro, di almeno 30 minuti, che
nessuna attività occupa. Le fasce contano tutto, anche quello che il filtro nasconde: un'attività
personale con l'ora occupa anche l'Agenda del Lavoro. Nel fine settimana, nei festivi e nei giorni di
ferie non ci sono fasce libere. In Oggi le fasce partono dall'ora attuale, arrotondata al quarto
d'ora dopo, perché quelle passate non servono più (decisione del 1° dicembre 2026). Nella griglia una
fascia ha il fondo chiaro, il bordo tratteggiato e la scritta «libero 13:00–14:00».

**Orario di lavoro.** Si imposta in Impostazioni, nella sezione Agenda: predefinito 9:00–18:00, come
proponeva la specifica.

**Impegni di Outlook nell'Agenda.** Vedi «Impegni del calendario». Gli impegni stanno nella griglia
sotto le attività, secondo il filtro Lavoro | Personale | Entrambi:

- ogni impegno è un blocco grigio di sola lettura, con orario, oggetto e un piccolo segno di Outlook
  nell'angolo. Uno fino a 20 minuti sta su una riga sola («9:15 Stand up meeting - Sprint 1A»), uno
  fino a 40 minuti ha ora e oggetto di seguito;
- un impegno provvisorio (anche un invito senza risposta) ha il fondo più chiaro e il bordo
  tratteggiato. Conta comunque come occupato. Fuori sede e altrove hanno un'etichetta breve. Un
  impegno personale ha il fondo caldo;
- gli impegni di tutto il giorno stanno in una fascia sopra la griglia, «Tutto il giorno»;
- impegni sovrapposti si affiancano, come in Outlook;
- un clic su un impegno apre un riquadro con oggetto, giorno e orario, luogo, chi lo organizza, stato
  («provvisorio · in forse, o non hai ancora risposto»), gli altri impegni visibili nello stesso orario
  e la riga «In sola lettura. Si accetta, si sposta o si cancella in Outlook; Varde lo vede al giro
  successivo, entro 15 minuti.». Nessun comando di modifica, tranne «Togli dall'Agenda…» per un
  impegno provvisorio (dalla 0.12.7, vedi «Impegni del calendario»). Si chiude con la ✕, con Esc o con
  un clic fuori. Sull'iPhone sta in basso, largo quanto lo schermo;
- chi organizza si legge «tu» se è Fabrizio, il nome se è una persona nota a Varde, altrimenti com'è
  arrivato. Lo script del Mac manda il nome che Outlook mostra, e l'indirizzo solo se il nome manca:
  Varde riconosce Fabrizio dai suoi indirizzi (quello dell'accesso e le caselle di Outlook della
  posta) e dal nome che ne ha la prima parte («fabrizio.pasini@…» è «Fabrizio Pasini»);
- le attività stanno sopra gli impegni. Un'attività che copre un impegno visibile si sposta a destra
  quel tanto che lascia leggere l'impegno, ha il bordo arancio e la riga «si sovrappone a «Status
  Update Review»». Varde non la sposta d'orario: trascinata su una fascia occupata, la colloca lo
  stesso;
- le riunioni di Varde (resoconti e minute) non compaiono nella griglia: la griglia mostra il futuro
  dal calendario, le riunioni di Varde sono il passato.

**Stato del calendario.** A destra della riga Libero (nella Settimana, sopra la griglia) una riga
grigia dice «Outlook · aggiornato alle 11:15». Se l'ultima fotografia è stata fatta più di 2 ore fa,
la riga diventa un avviso su fondo ambra: «Calendario di Outlook aggiornato alle 18:40 di ieri. Gli
impegni potrebbero essere cambiati.». Gli impegni restano visibili. Se non è mai arrivata una
fotografia, la riga dice «Calendario di Outlook non collegato». L'ora è quella in cui il flusso ha
scritto il calendario (`generato`), non quella in cui la fotografia è arrivata: una fotografia
vecchia mandata in ritardo dal Mac è comunque vecchia (decisione del 1° dicembre 2026).

### Pulsante + e Nuova attività

Il pulsante + è tondo, verde, in basso a destra, in ogni schermata. È un verde diverso da quello
dell'app, apposta, per staccarsi (deciso con Fabrizio il 26 novembre 2026). Sull'iPhone sta sopra la
barra in basso, raggiungibile con il pollice. Sul Mac si apre anche con il tasto **N**, quando il
fuoco non è in un campo di testo e non c'è un'altra finestra aperta.

La finestra «Nuova attività», con il contesto a destra del titolo, a tutto schermo sull'iPhone:

1. **Titolo**, obbligatorio, con il cursore dentro all'apertura, e sotto le **Note**, facoltative,
   come nel dettaglio. Prima del 30 novembre 2026 le note si potevano scrivere solo dopo, aprendo
   l'attività (richiesta di Fabrizio). Nelle note Invio va a capo, e ⌘Invio aggiunge l'attività;
2. **Area** e **Scheda** sulla stessa riga. L'Area è una delle Aree del contesto oppure «Senza
   area». La scheda è una delle schede in corso o attive di quell'Area (con «Senza area», quelle
   senza Area), oppure «Nessuna». Dalla pagina di un'Area o di una scheda i due campi sono già
   scelti. Se l'Area ha progetti, il menu Scheda raggruppa le schede per progetto, con il nome del
   progetto, e poi «Fuori dai progetti». La finestra non ha un campo Progetto, perché è la più usata:
   un'attività senza scheda nasce senza progetto, e il progetto si dà dal dettaglio. Partendo dalla
   pagina di un progetto, invece, l'Area è già quella del progetto, e un'attività senza scheda nasce
   nel progetto, così resta nella pagina da cui la si crea (decisione del 27 novembre 2026);
3. **Quando**, un solo pulsante acceso fra Oggi, Domani, Scegli giorno… (lo stesso riquadro del
   rinvio), Senza data e Un giorno. Parte da Oggi, e da Domani nella vista Domani. «Senza data» vale
   solo dentro una scheda: un'attività sciolta senza data non starebbe in nessuna vista. Sotto,
   **Ora** facoltativa e, quando c'è l'ora, **Durata** (dal 1° dicembre 2026, vedi Agenda). La
   conferma dice anche l'ora: «aggiunta per oggi alle 9:30»;
4. **Scadenza** e **Delega a**, facoltative, sulla stessa riga. Con «Delega a» l'attività nasce
   delegata oggi, con il sollecito predefinito (3 giorni lavorativi), e il giorno non conta: la
   finestra lo dice. Le persone si scrivono per nome, e l'elenco cresce da solo.

In fondo «Invio per aggiungere (⌘Invio dalle note) · Esc per chiudere», **Annulla** e **Aggiungi**. Dopo l'aggiunta la
finestra si chiude e una conferma breve dice dove è finita l'attività, con **Apri**. Un'attività per
oggi in una scheda sequenziale entra come prossimo task, così compare subito in Oggi; per un altro
giorno, o senza data, va in coda.

### Tutte le attività

Tabella densa di tutte le attività aperte del contesto, ordinate per urgenza in gruppi:

1. **Scadute**;
2. **In scadenza nei prossimi 3 giorni**;
3. **Solleciti** (deleghe e attese);
4. **Pianificate**, per data;
5. **Senza data**, dalla più vecchia ("aperta da N giorni"), così quelle dimenticate risalgono.

Colonne: casella, attività, scheda, pianificata, scadenza, rinvii. Due filtri, che si combinano: il
menu **Area o progetto** (le Aree con i loro progetti rientrati sotto, dal 27 novembre 2026), e tutte,
solo mie o solo in attesa (delegate o in attesa di una risposta). Nelle schede sequenziali compare
solo la prossima azione.

### Aree

Tutte le Aree del contesto nel loro ordine, anche quelle ancora senza schede. In fondo «Senza
area», se ci sono schede senza Area. Per ogni Area le sue schede: prima quelle in corso, poi le
attive, poi quelle in un giorno. Ogni scheda mostra stato, prossima azione, avanzamento e scadenza,
e si apre cliccandone il titolo. Le chiuse restano nel loro gruppo della barra laterale.

In cima «+ Nuova Area…». Ogni Area ha «Su» e «Giù» per l'ordine, «Rinomina…» e «+ Nuova scheda», che
apre la finestra con l'Area già scritta. Dal 27 novembre 2026 ogni Area ha anche «+ Nuovo progetto…»,
e mostra prima i suoi progetti attivi (nome, numero di schede aperte, «Apri», «Su» e «Giù»), poi le
schede fuori dai progetti. Il nome di un'Area apre la sua pagina. La vista si apre dal
titolo «Aree» dell'elenco delle Aree, nella barra laterale e sull'iPhone in Altro. (Chiesta da
Fabrizio e decisa il 20 novembre 2026.)

### Pagina di un'Area

Si apre dal nome dell'Area, nella barra laterale e nella vista Aree. In testata il nome dell'Area,
«Rinomina…», «Colore» (con il pallino del colore attuale), «+ Nuova scheda», che apre la finestra con
l'Area già scritta, e «+ Nuovo progetto…».
Sotto, in quest'ordine (27 novembre 2026). Le sezioni vuote non si mostrano:

1. **Progetti**: un riquadro per progetto attivo, con il nome, le schede in corso e la prossima
   azione della prima scheda in corso;
2. **Schede**: le schede dell'Area fuori dai progetti, come nella vista Aree, prima quelle in corso,
   poi le attive, poi quelle in un giorno. Senza progetti la sezione c'è anche vuota, con l'invito a
   crearne una;
3. **Attività fuori dalle schede**: le attività aperte dell'Area che non stanno in una scheda né in
   un progetto, nei gruppi di urgenza di Tutte le attività, con la casella per segnarle fatte;
4. **Riunioni**: le ultime cinque riunioni dell'Area, dei suoi progetti e delle sue schede, e «Tutte
   le riunioni di …», che apre la vista Riunioni filtrata;
5. **Chiuse**: le schede chiuse dell'Area fuori dai progetti, le più recenti in cima, con il giorno
   della chiusura. Le chiuse di un progetto stanno nella pagina del progetto;
6. **Progetti chiusi**: con il giorno della chiusura e «Riapri».

Un'Area appartiene a un contesto. Cambiando contesto dalla pagina di un'Area si passa alla vista
Aree dell'altro contesto. Se la pagina si apre da un indirizzo, il contesto diventa quello
dell'Area. (Decisa il 20 novembre 2026.)

### Pagina di un progetto

Si apre dal nome del progetto, nella barra laterale, nella vista Aree e nella pagina dell'Area
(indirizzo `/progetti/:id`). Sopra il titolo l'Area, cliccabile, con il contesto e quante schede
aperte ha il progetto. In testata il nome del progetto, «+ Nuova scheda» (con Area e progetto già
scelti), «Rinomina…» e, in fondo, «Chiudi il progetto». Sotto, come nella pagina dell'Area:

1. **Schede** del progetto: prima quelle in corso, poi le attive, poi quelle in un giorno, con
   stato, prossima azione, scadenza e avanzamento;
2. **Attività fuori dalle schede** del progetto, nei gruppi di urgenza di Tutte le attività;
3. **Ricorrenti** del progetto, con la regola in parole e la prossima volta;
4. **Riunioni** del progetto e delle sue schede, le ultime cinque, con «Tutte le riunioni di …»;
5. **Chiuse**: le schede chiuse del progetto, le più recenti in cima.

Anche un progetto chiuso ha la sua pagina: al posto dei comandi c'è «Riapri».

### Riunioni

Voce della barra laterale fra In attesa e Un giorno, senza numero. Sull'iPhone sta in Altro. Dal 27
novembre 2026 (versione 0.10.1, `docs/specifica-riunioni-viste.md`) la pagina ha due viste, scelte da
un selettore **Elenco | Per Area** accanto al titolo, con l'aspetto del selettore Oggi | Domani |
Settimana. La vista scelta si ricorda per dispositivo, come il contesto. Indirizzi: `/riunioni`
(Elenco, o la vista ricordata), `/riunioni?vista=area` (Per Area), `/riunioni/:id` (Elenco con quella
riunione aperta). Un indirizzo con un filtro apre l'Elenco. Il campo di ricerca sta in testa ai
filtri in tutte e due le viste, e vale per entrambe: cerca nel titolo (temi compresi), nel resoconto e
nella minuta, anche a metà parola. La 0.10.0 aveva un elenco solo, diviso per mese, con i filtri a
menu: con 111 riunioni vere ogni riga era un muro di testo uguale alle altre (Fabrizio, 27 novembre
2026).

**Elenco.** Due colonne, come un programma di posta. A sinistra l'elenco (380–440 px), a destra il
dettaglio della riunione scelta (vedi «Dettaglio di una riunione»), ognuno con il suo scorrimento. Un
clic su una riga la apre a destra senza cambiare pagina, e l'indirizzo diventa `/riunioni/:id`: il
tasto indietro torna alla riunione di prima. Con il fuoco nell'elenco, **↑** e **↓** passano alla
riunione precedente e successiva; le frecce non aggiungono passi alla cronologia, così il tasto
indietro non deve ripercorrerle una a una (decisione del 27 novembre 2026). Aprendo la pagina senza
una riunione, a schermo largo si apre la prima dell'elenco filtrato. Sotto i 1100 px e sull'iPhone
l'elenco occupa lo schermo e il dettaglio si apre a tutto schermo sopra, con «‹ Riunioni» che
riporta all'elenco nella stessa posizione di scorrimento.

Sopra l'elenco, in una riga: la ricerca, un **pulsante per ogni Area** del contesto che ha almeno una
riunione, nell'ordine delle Aree, con il pallino del colore dell'Area e il numero di riunioni (in
testa «Tutte», in fondo «Senza area» se ce ne sono), e i menu **Serie** e **Persona**. Un pulsante
alla volta, quello attivo è pieno. Se l'Area attiva ha progetti, un secondo clic sul suo pulsante
apre un piccolo menu con i progetti (e «Tutta l'Area»); scelto un progetto, il pulsante dice «Alfa ›
Progetto Gaia». I numeri sui pulsanti contano le riunioni con gli altri filtri (ricerca, serie,
persona), così dicono dove guardare. Arrivando da «Tutte le riunioni di …» il filtro è già scelto;
quello di una scheda, che non sta nei pulsanti, si vede come un chip con la ✕. Sull'iPhone i
pulsanti stanno in una riga che scorre di lato.

Le righe sono raggruppate per giorno, dalla più recente. L'intestazione del giorno resta ferma in
cima mentre si scorre, e dà un nome al giorno: «Oggi» e «Ieri» (con la data accanto), il giorno della
settimana per i sette giorni prima («Martedì 24»), poi la data («Lunedì 16 novembre»); dall'anno prima
compare l'anno («12 dicembre 2025»). Dal 1° dicembre 2026 ogni riga ha due righe:

1. a sinistra una barra verticale del colore dell'Area (grigia senza Area);
2. il **titolo corto** in grassetto, con l'ora a destra (niente senza ora, come le riunioni
   importate da WorkHub);
3. una riga piccola con la **riga dei partecipanti**, seguita dagli stati: il pallino e la parola
   **nuova**, «minuta da inviare» in arancione. Per esempio «con Lorenzo e Gianni · nuova».

La riga dei temi, il nome della scheda e la serie non ci sono più (prima del 1° dicembre 2026 c'erano):
la serie e la collocazione si leggono nel dettaglio, e si scelgono con i filtri.

Non compaiono più nell'elenco il chip dell'Area (c'è la barra), «importata» (la fonte si legge nel
dettaglio, accanto alla data) e il numero delle cose aperte (si legge nella scheda «Cose da fare»).

Molti titoli sono scritti come «Titolo (tema, tema, tema)». Se il titolo finisce con una parentesi
chiusa, il **titolo corto** è il testo prima della parentesi che la apre, e i **temi** sono il testo
fra le due, diviso sulle virgole che non stanno dentro altre parentesi. Altrimenti il titolo resta
intero, senza temi. Il titolo nei dati non cambia: la divisione è solo di presentazione. I titoli con
la data dentro («del 24 novembre») li pulisce Claude, rimandando le riunioni con la stessa chiave.

**Per Area.** Una griglia di riquadri, uno per Area con riunioni nel periodo, nell'ordine delle Aree,
e in fondo «Senza area». Accanto al selettore il menu del periodo: «Ultimi 30 giorni» (predefinito),
«Ultimi 90 giorni», «Tutto». Ogni riquadro ha in testata il pallino e il nome dell'Area e, a destra,
«ultima: oggi», «ultima: mar 24» o «ultima: 17 nov». Dentro le ultime cinque riunioni, dalla più
recente: titolo corto e una riga grigia con il giorno e, se ci sono, la scheda (o il progetto),
«nuova», «minuta da inviare» e, per una serie, «↻ serie, N nel periodo». Le riunioni della stessa serie
si mostrano una volta, con la più recente. In fondo, se ce ne sono di più, «Tutte le N →», che apre
l'Elenco con il filtro di quell'Area. Un clic su una riunione apre l'Elenco con quella riunione aperta
e il filtro dell'Area. Senza riunioni nel periodo la pagina lo dice e propone il periodo più lungo.
Serve prima di un incontro con un cliente: un colpo d'occhio su cosa si è detto di recente.

### Dettaglio di una riunione

Sta a destra dell'elenco (e, sotto i 1100 px, sopra l'elenco a tutto schermo). In testa, sopra il
titolo, Area › progetto › scheda, cliccabili. Poi il **titolo corto**, data, ora, durata e fonte, e i
comandi «Modifica…» ed «Elimina…». Dal 1° dicembre 2026 «Copia il percorso della trascrizione» non c'è
più: il percorso resta nei dati e nell'API, non si mostra. Sotto, i **temi** in chip, la serie con
«‹ precedente» e «successiva ›» (la data della riunione vicina, oppure la parola in grigio se non c'è)
e i partecipanti.

Sotto ancora tre schede, in quest'ordine dal 1° dicembre 2026: **Minuta**, che si apre per prima,
**Resoconto** e **Cose da fare**. La minuta è il colpo d'occhio sulla riunione; il resoconto serve per
approfondire.

- **Resoconto**: il testo del resoconto, con titoli, elenchi, citazioni e tabelle, largo al
  massimo 760 px;
- **Minuta**: il testo della minuta, con in alto «Copia per la mail» (copia la minuta negli appunti
  già impaginata, in HTML e in testo semplice, così si incolla in Outlook con titoli ed elenchi; una
  riga conferma «Minuta copiata»), «Segna come inviata» (chiede il giorno, oggi proposto; poi il
  comando diventa «Inviata il 25 nov · Annulla») e «Modifica» (la minuta diventa modificabile sul
  posto, con grassetto, elenchi puntati e numerati e titoli, e «Salva» e «Annulla»). Una riunione
  senza minuta lo dice: «Questa riunione non ha la minuta.»;
- **Cose da fare**: «Nate da questa riunione» (le attività create dalle sue voci di Inbox, con stato,
  scheda e data; un clic apre il dettaglio), «Ancora da smistare» (le sue voci ancora in Inbox) e
  «Ancora aperte dalla precedente», se la riunione è in una serie. Le sezioni vuote non si vedono.
  Senza niente, la scheda dice «Nessuna cosa da fare da questa riunione.».

  Dal 28 novembre 2026 le voci di «Ancora da smistare» si smistano dalla riunione, senza passare
  dall'Inbox (richiesta di Fabrizio). Ogni voce si mostra come in Inbox: chi l'ha chiesta, la
  richiesta, la proposta di scheda, titolo e scadenza, e gli stessi comandi **Crea l'attività**,
  **Altra scheda…**, **Senza scheda**, **Un giorno** e **Scarta**. Creata l'attività, la voce passa
  in «Nate da questa riunione» senza ricaricare la pagina e sparisce dall'Inbox. Una riga in cima alla
  scheda dice dove è finita l'attività, con **Apri l'attività**, come in Inbox. «Vai all'Inbox» resta,
  in fondo alla sezione. Vale nelle due viste della pagina Riunioni e nella pagina della riunione.

La prima apertura segna la riunione come aperta: esce da «Riunioni nuove» e perde il segno «nuova»
anche nell'elenco. Anche la prima riunione aperta da sola, a schermo largo, conta come aperta: il suo
resoconto è a schermo.

Il dettaglio di un'attività nata da una riunione mostra il riquadro **Dalla riunione**, al posto di
«Da Claude»: titolo e data della riunione, cliccabili, poi chi ha chiesto la cosa e la richiesta
riportata testualmente.

### In attesa

Le attività delegate, e quelle in attesa di una risposta (vedi «Attesa di una risposta», sotto
Delega). Raggruppabili per persona (default), per scheda, per data di sollecito.
Colonne: attività, scheda, dal (il giorno della delega o dell'attesa), canale, sollecito, stato
("risposta arrivata ieri", "in attesa da N giorni", "nessuna risposta da N giorni" quando il sollecito
è passato) e i comandi "Sollecitato" (sposta il sollecito in avanti) e "Ripresa in carico" (toglie la
delega). Per un'attesa, accanto al titolo c'è «aspetti la risposta», e il secondo comando è «Togli
dall'attesa».

### Scheda

Intestazione: Area (e progetto, se c'è) e stato, per esempio «Alfa › Progetto Gaia · in corso», con
Area e progetto cliccabili, pallino colore, titolo, badge scadenza, barra di avanzamento con
"N di M fatte", interruttore Sequenziale/Parallela, comandi "Togli da In corso" (o "Metti in
corso"), "Salva come modello" e, in fondo, "Elimina…". Il colore si cambia in «Modifica…» (dal 1°
dicembre 2026).

Corpo, su due colonne che vanno a capo su schermi stretti:

- a sinistra: riquadro **Dove eri rimasto** (testo, autore e ora, "Modifica"); elenco
  **Attività** numerate nell'ordine, riordinabili trascinando, con lo stato di ognuna (fatta,
  prossima azione evidenziata, delegata o in attesa con "risposta arrivata"); campo "+ Aggiungi un
  task". Se la prossima azione è delegata o in attesa, il suo badge dice «delegata» o «in attesa»
  invece di «prossima azione», perché non tocca a Fabrizio;
  sotto i task la sezione **Riunioni** (le ultime cinque della scheda, se ce ne sono);
  sezione **Un giorno**; nota sulla chiusura;
- a destra: **dettaglio** dell'attività selezionata. Per una delega: persona, delegata il,
  canale, sollecito e, se c'è, la risposta arrivata nel thread collegato con mittente, data,
  oggetto e **testo riportato testualmente**; comandi "Segna come fatta", "Sposta il sollecito",
  "Apri la mail".

### Inbox

Voci da smistare del contesto, in ordine di arrivo. In cima: "N da smistare · ultimo giro della
posta alle HH:MM" e un campo **Appunto veloce**. Ogni voce mostra:

- fonte (Outlook, Gmail, Appunto, Claude), tipo (`da rispondere` / `da fare`), quando, e per le voci
  del giro della posta il **motivo** per cui sono arrivate, in grigio («Ti chiede una risposta da due
  giorni lavorativi»). Le voci mandate con il pulsante di Outlook non hanno motivo;
- **Da:** mittente con indirizzo, **Oggetto:**;
- la **richiesta riportata testualmente** fra virgolette basse, mai parafrasata (è un requisito
  esplicito di Fabrizio);
- la **proposta**: scheda (o Area, o niente), titolo proposto dell'attività, scadenza proposta;
- comandi: **Crea l'attività**, **Altra scheda…**, **Senza scheda**, **Un giorno**, **Scarta**;
- per una mail con il link, **Apri la mail** in alto a destra.

«Crea l'attività» crea l'attività con la proposta e con il collegamento al thread della mail. Fino
alla 0.8.3 il comando si chiamava «Accetta». Il nome nuovo dice che cosa fa. Dopo il clic la voce
esce dall'Inbox, quindi una riga in cima dice dove è finita l'attività, per esempio «Attività
creata. «Confermare le date» è nell'Area «Formazione», per oggi.», con **Apri l'attività**. La
riga resta ferma in cima mentre si scorre e si chiude con la ✕. (Deciso con Fabrizio il 22 novembre
2026.)

Le voci nate dalla stessa riunione (27 novembre 2026) stanno insieme sotto una testata di gruppo:
«Dalla riunione», titolo e data della riunione, chip di Area e progetto, e **Apri il resoconto**. Sotto
le voci come le altre, ognuna con la sua proposta e i suoi comandi: in una riunione si parla di più
cose, quindi ogni voce può proporre un'Area o una scheda diversa da quella della riunione. Il gruppo
sta nella posizione della sua voce più vecchia, e sparisce quando l'ultima voce è smistata. Le voci
di Claude senza oggetto non hanno la riga «Oggetto:». Un'attività creata senza scheda da una voce di
una riunione, nell'Area della riunione, nasce nel progetto della riunione, se è attivo (decisione del
27 novembre 2026: le cose decise al SAL del Progetto Gaia restano nel Progetto Gaia).

Regole di dettaglio, decise il 17 novembre 2026:

- l'attività accettata è pianificata per oggi, se la proposta non dice un altro giorno. In una
  scheda sequenziale, per oggi, entra come prossimo task, come un'attività nuova del pulsante +;
- se la scheda proposta nel frattempo è chiusa o in un giorno, l'attività nasce sciolta;
- «Altra scheda…» (oggi «Aggiungi a un'attività…») apre una finestra con scheda, titolo, data
  pianificata e scadenza. Se la scheda è «Nessuna», c'è anche l'Area, che parte da quella proposta
  (22 novembre 2026). Dal 3 dicembre 2026 la finestra ha anche «+ Nuova attività» e il Progetto: vedi
  sotto;
- «Un giorno» crea l'attività direttamente in Un giorno;
- l'appunto veloce dice da dove è stato scritto («tu, da iPhone» o «tu, da Mac»);
- le voci tornate da Un giorno alla loro data «riguarda il» hanno i comandi «Riattiva», «Lascia in
  Un giorno» (senza data, fino alla revisione) e «Scarta». La data si toglie appena la voce torna in
  Inbox, così non torna due volte;
- «Apri la mail» apre il link di Gmail. Per una mail mandata con il pulsante di Outlook, sull'iPhone
  apre la mail nell'app Outlook, e accanto c'è «Apri in Outlook sul web». Sul Mac apre Outlook sul
  web: Outlook per Mac non accetta un link che Varde possa costruire (`docs/componente-outlook.md`,
  «Aprire la mail dall'app»). Per una mail del giro di Outlook il riferimento è il percorso del file
  nella cartella di iCloud, che il browser non può aprire: il comando diventa «Copia il percorso
  della mail»;
- un'attività nata da una mail mostra «da rispondere» (se lo è) e «Outlook · ricevuta ieri 18:42».
  Nel dettaglio, sotto il titolo, c'è il riquadro **Dalla mail**: mittente, oggetto, quando è
  arrivata, la richiesta riportata testualmente e «Apri la mail». Il riquadro non si modifica, così
  la richiesta resta parola per parola. Le parole di Fabrizio vanno nelle Note. (Deciso con Fabrizio
  il 22 novembre 2026: prima della 0.8.4 i dati della mail restavano salvati ma il dettaglio non li
  mostrava.)

**Attività nuova dall'Inbox** (richiesta di Fabrizio del 3 dicembre 2026, 0.12.8). Fino alla 0.12.7
una voce diventava solo un task: in un'attività che c'era già, o fuori dalle attività. Adesso la
finestra «Aggiungi a un'attività…» fa nascere anche un'attività nuova.

- Il menu Attività ha, dopo «Nessuna», la voce «+ Nuova attività». Poi le attività in corso e quelle
  attive, raggruppate per Area come nella barra laterale. Le attività di un progetto hanno il nome del
  progetto davanti («Manutenzione › Ticket»). Prima della 0.12.8 il menu non mostrava le attività
  dentro i progetti, se non erano in corso.
- Con «+ Nuova attività» compaiono il nome dell'attività, l'Area e il Progetto. Il nome parte
  dall'oggetto della voce ed è obbligatorio: senza, l'errore sta accanto al campo. L'Area parte da
  quella proposta. Il Progetto c'è solo se l'Area ha progetti attivi, anche dentro le cartelle
  («Progetto Gaia › Fase 3»).
- Il comando diventa «Crea attività e task». L'attività nasce attiva, con il colore proposto a
  rotazione come dal pulsante «+ Nuova attività» dell'Area, e il task della voce è il suo primo task,
  con il giorno e la scadenza della finestra e il collegamento alla mail.
- Con «Nessuna» attività ci sono Area e Progetto: il task fuori dalle attività può stare in un
  progetto, come quelli nati dalla pagina del progetto.
- Per una voce di una riunione il Progetto parte da quello della riunione, se l'Area scelta è la sua
  (stessa regola del 27 novembre 2026 per i task fuori dalle attività). Cambiando l'Area il progetto
  si perde.
- La riga dell'esito dice «Attività «Offerta Delta» creata nel progetto «Fase 3», con il task
  «Preparare l'offerta» per oggi.» e ha «Apri l'attività» accanto a «Apri il task».
- Decisioni prese durante lo sviluppo: la nuova attività sta nella stessa finestra e non in un sesto
  pulsante della voce, che sull'iPhone non starebbe nella riga; non si parte da un modello (la
  finestra «Nuova attività» dell'Area lo permette ancora).

### Revisione settimanale

Vista guidata da percorrere una volta a settimana:

- schede in corso ferme;
- deleghe e attese senza risposta oltre il sollecito;
- attività rinviate 5 volte o più: per ognuna una decisione (farla oggi, darle una data, un
  giorno, scartarla);
- sezione Un giorno da scorrere: attivare, lasciare, eliminare.

«Lascia» toglie una voce dalla revisione di adesso senza cambiarla: serve a scorrere l'elenco. Per
le rinviate le decisioni sono «Falla oggi», «Dalle una data…», «Un giorno» e «Scarta». Per le schede
ferme ci sono «Aggiorna» (il punto di ripresa, che le toglie dalle ferme) e «Togli da In corso».
(Deciso il 17 novembre 2026.)

### iPhone

Stesse funzioni, impaginate per il telefono. Fino alla Fase 7, che porta lo scorrimento, «Domani» e
«Scegli giorno…» stanno nel dettaglio dell'attività, che si apre toccandone il titolo. Barra in basso con: **Oggi**, **In corso**, **Inbox**,
**In attesa**, **Altro** (Tutte le attività, Riunioni, Un giorno, revisione, impostazioni, poi
l'elenco delle Aree con i progetti e le schede, come nella barra laterale). Domani e Settimana si aprono dal selettore in testa a
Oggi. Il pulsante + è quello di ogni schermata. Su un'attività, scorrere verso sinistra mostra Domani
e Scegli giorno (in Domani: Anticipa a oggi e Scegli giorno).

Regole di dettaglio, decise il 18 novembre 2026:

- scorrendo una riga verso sinistra compaiono «Domani» e «Scegli giorno…» (che ha anche «Un
  giorno»). Uno scorrimento corto torna indietro, uno più verticale che orizzontale fa scorrere la
  vista. La riga aperta si chiude toccando altrove. I due comandi restano anche nel dettaglio;
- sull'iPhone le righe sono più corte, come nella bozza: la scadenza senza il giorno della
  settimana («14 nov»), la delega con il solo nome e i giorni («Giulia Verdi», «7 giorni»), senza
  l'origine della mail;
- le tabelle (Tutte le attività, In attesa, Un giorno) sull'iPhone diventano righe che vanno a
  capo, con l'etichetta accanto ai valori che ne hanno bisogno («sollecito mar 17 nov»);
- senza rete, ogni vista mostra i dati dell'ultima volta e una banda lo dice. Una modifica fatta
  senza rete va in coda nella memoria del dispositivo e parte da sola appena torna la connessione,
  nello stesso ordine. Una banda dice quante modifiche aspettano. Se al ritorno il server ne rifiuta
  una (per esempio perché nel frattempo è cambiata dall'altro dispositivo), si scarta e la banda lo
  dice.

## Delega

Nell'app la delega **si registra soltanto**: il messaggio alla persona lo prepara Fabrizio con i
suoi strumenti. Campi:

- persona, scelta da un elenco che si forma da solo (completamento sulle prime lettere);
- data della delega (automatica);
- canale facoltativo: mail, Teams, a voce, altro;
- **data di sollecito**: per default 3 giorni lavorativi dopo la delega, modificabile.

Alla data di sollecito l'attività compare in Oggi fra i Solleciti. Se la delega è collegata a un
thread di posta e in quel thread arriva una mail della persona, l'attività si segna **risposta
arrivata** e compare subito fra i Solleciti, senza aspettare la data.

Regole di dettaglio, decise il 17 novembre 2026:

- si delega dal dettaglio dell'attività, con «Delega…». La finestra chiede persona, canale e data
  di sollecito. La persona si scrive per nome: un nome nuovo entra nell'elenco, uno già usato si
  riconosce anche scritto con maiuscole diverse. L'elenco vale per Lavoro e Personale;
- un'attività delegata non ha data pianificata e non è in Prima di tutto: per lei conta il
  sollecito. Il rinvio notturno non la tocca. «Domani» e «Scegli giorno…» su un sollecito spostano
  la data di sollecito, senza contare un rinvio;
- nel Lavoro il sollecito predefinito si conta in giorni lavorativi, nel Personale in giorni di
  calendario, come «Domani»;
- «Sollecitato» porta il sollecito a 3 giorni lavorativi da oggi e toglie il segno della risposta
  arrivata: la risposta non bastava, e si aspetta la prossima;
- «Ripresa in carico» toglie la delega e pianifica l'attività per oggi;
- la risposta arrivata porta la data di sollecito a oggi, se era più avanti. Così «Domani» la
  sposta come ogni altro sollecito, e il giorno dopo la riga dice ancora «risposta arrivata»;
- in Tutte le attività una delegata sta fra i Solleciti quando la data di sollecito è arrivata,
  altrimenti fra le Pianificate alla data del sollecito («sollecito gio 19 nov»). I filtri «Solo
  mie» e «Solo in attesa» si scelgono come le Aree: uno alla volta.

### Attesa di una risposta

Deciso il 24 novembre 2026, su richiesta di Fabrizio. In un task come «Mail a Legal» Fabrizio scrive
la mail e poi aspetta la risposta. Per lui il task è fatto, ma finché la risposta non arriva non può
andare avanti. Lasciato aperto, il task resta fra le cose da fare come se toccasse ancora a lui.

Si gestisce con **«Metti in attesa…»**, nel dettaglio dell'attività accanto a «Delega…». È una delega
con altre parole, e valgono tutte le regole della delega:

- la finestra «Metti in attesa» chiede chi deve rispondere (dallo stesso elenco delle persone),
  il canale e la data di sollecito. Per un'attesa nuova il canale proposto è la mail;
- il task esce da Oggi e da Prima di tutto, e non ha data pianificata. Torna fra i Solleciti alla
  data di sollecito, o subito quando nel thread collegato arriva la risposta;
- nella scheda il task resta al suo posto. In una sequenziale resta la prossima azione, quindi il
  task dopo non parte. La meta dice «aspetti la risposta di Legal dal 24 nov · mail · sollecito ven
  27 nov» e il badge «in attesa». La card In corso dice «in attesa» accanto alla prossima azione;
- arrivata la risposta, Fabrizio segna il task fatto e la scheda va avanti. Se la risposta chiede
  altro lavoro, lo scrive come task nuovo;
- «Sollecitato» funziona come per la delega. «Togli dall'attesa» fa quello che fa «Ripresa in
  carico»: toglie l'attesa e pianifica il task per oggi;
- un'attesa resta un'attesa quando la si modifica («Modifica l'attesa…»). Per trasformarla in una
  delega si toglie l'attesa e si delega.

Nei dati è il campo `tipoAttesa` dell'attività: `delega` oppure `risposta`.

## Ricorrenti

Una ricorrenza genera occorrenze (attività con origine `ricorrenza`). Due regole:

- **a data fissa**: per esempio ogni lunedì, ogni primo del mese. La prossima occorrenza arriva
  alla sua data, che la precedente sia stata fatta o no. Se la precedente è ancora aperta non se ne
  crea una seconda: resta quella, marcata "da N giorni";
- **dal completamento**: per esempio 4 giorni dopo l'ultima. La prossima data si calcola da quando
  l'occorrenza precedente viene segnata fatta.

Una ricorrente si attacca a un'Area o resta sciolta, mai a una scheda (la scheda non si
chiuderebbe mai). Esempi reali: "Aggiornare il piano settimanale" ogni lunedì; "Verificare il
lavoro di Gianni" 4 giorni dopo l'ultima verifica.

Regole di dettaglio, decise il 17 novembre 2026:

- le ricorrenti stanno nel gruppo «Ricorrenti» della barra laterale (sull'iPhone in Altro), con la
  regola scritta in parole. «+ Nuova ricorrente» e un clic su una di loro aprono la sua finestra:
  che cosa, Area, quando (ogni settimana in giorni fissi, ogni mese in un giorno fisso, oppure
  qualche giorno dopo l'ultima fatta) e la prima o prossima volta;
- a data fissa, la prima volta proposta è la prima data della regola da oggi. Dal completamento è
  oggi. Se la prima volta è oggi, l'occorrenza nasce subito;
- il giorno 31 di ogni mese, nei mesi più corti, vale l'ultimo giorno del mese;
- le occorrenze non passano dal rinvio notturno: tengono la loro data, e la riga dice «da ieri» o
  «da N giorni». «Domani» e «Scegli giorno…» le spostano come le altre attività;
- scartare un'occorrenza vuol dire saltare questa volta: per le ricorrenti dal completamento la
  prossima si conta da oggi, come per una fatta;
- «Elimina» rende la ricorrente non attiva: non nascono più occorrenze, quelle già nate restano.
  Il titolo e l'Area cambiati valgono anche per l'occorrenza ancora aperta.

Le occorrenze previste, decise il 26 novembre 2026 per Domani e Settimana:

- le occorrenze che nasceranno nei giorni mostrati compaiono «come previste», con la regola. A data
  fissa sono tutte le date della regola; dal completamento è una sola, alla data già decisa
  dall'ultima fatta. Una ricorrente con un'occorrenza ancora aperta non ne prevede altre, perché
  finché quella resta aperta non ne nasce una seconda;
- si sposta, si anticipa o si segna fatta solo la prossima occorrenza prevista: nasce subito, al
  giorno scelto (o già fatta). A data fissa la ricorrenza passa alla data dopo, così quel giorno non
  ne nasce una seconda. Le altre previste aspettano che nasca la precedente;
- il titolo di un'occorrenza prevista apre la finestra della ricorrente.

## Notifiche

Le notifiche arrivano con Web Push su ogni dispositivo dove sono attivate (Impostazioni, «Attiva
notifiche»). Oggi c'è il riepilogo dei solleciti:

- «Solleciti di oggi» («2 solleciti: Marco Bianchi, Legal», contando deleghe e attese). Toccarlo apre
  Oggi;
- arriva nel Lavoro nei giorni lavorativi, nel Personale tutti i giorni, all'ora delle Impostazioni
  (9:00), solo se ci sono solleciti.

I corsi online, con la loro card, le lezioni, i promemoria e le loro notifiche, sono stati tolti il 26
novembre 2026 (versione 0.9.0): non servivano. I loro dati sono stati cancellati.

## Date, urgenza e rinvii

- **Rinvio notturno**: alle 00:00 (Europe/Rome) ogni attività aperta con data pianificata
  precedente a oggi passa a oggi e il suo contatore dei rinvii aumenta di 1. "Prima di tutto" si
  azzera. L'attività rinviata perde l'ora (vedi Agenda).
- **Rinvio manuale**: Domani e Scegli giorno… spostano la data pianificata; se la nuova data è
  successiva alla precedente il contatore aumenta di 1. Lo stesso vale per una card trascinata su
  un altro giorno nella Settimana, e per un blocco trascinato di lato nella Settimana in Agenda.
  Domani e Scegli giorno… tolgono l'ora; il trascinamento nell'Agenda la tiene.
- **In scadenza**: scadenza entro 3 giorni (configurabile), oggi compreso.
- "rinviata N volte" si mostra da 2 in su; da 5 in su l'attività entra nella revisione settimanale.
- Giorni lavorativi: lunedì–venerdì esclusi i festivi italiani (Capodanno, Epifania, Pasqua e
  Lunedì dell'Angelo, 25 aprile, 1 maggio, 2 giugno, 29 giugno per Roma, 15 agosto, 1 novembre,
  8 dicembre, 25 e 26 dicembre) e le ferie impostate.
- **Weekend e festivi nel Lavoro**: nel contesto Lavoro i giorni non lavorativi (weekend, festivi,
  ferie) si saltano. «Domani» porta al prossimo giorno lavorativo, e le scorciatoie di «Scegli
  giorno…» sono i prossimi giorni lavorativi. Il rinvio notturno porta le attività aperte rimaste
  indietro al primo giorno lavorativo da oggi in poi e conta un solo rinvio. Per esempio,
  un'attività di venerdì non chiusa passa a lunedì con il contatore aumentato di 1. Nel contesto
  Personale tutto resta a giorni di calendario. (Deciso con Fabrizio il 17 novembre 2026.)

## Impegni del calendario

Dal 1° dicembre 2026 (specifica `docs/specifica-calendario-outlook.md`). Gli impegni del calendario di
Outlook (account Nordlab) entrano in Varde **in sola lettura**, si aggiornano da soli e compaiono
nell'Agenda come blocchi occupati. Varde non scrive mai sul calendario: niente inviti, niente blocchi
creati da Varde, niente risposte.

- Un flusso Power Automate di Fabrizio, «Calendario verso Varde», legge ogni 15 minuti la vista
  calendario dei prossimi 14 giorni (che espande le ricorrenze) e la scrive in OneDrive › Email ›
  `calendario.json`. Uno script sul Mac (`~/Varde-accesso/calendario-varde.sh`, avviato da launchd
  ogni 15 minuti) la manda a Varde con il service token. Con il Mac spento gli impegni non si
  aggiornano, e la riga dello stato lo dice.
- Ogni invio è una fotografia della finestra: dopo, gli impegni di quella finestra sono esattamente
  quelli ricevuti. Gli annullati, i rifiutati e quelli con stato «libero» non entrano. Una fotografia
  più vecchia dell'ultima si scarta. Gli impegni passati da più di 30 giorni si cancellano di notte.
- Un impegno è personale se in Outlook ha la categoria «Personale». Tutti gli altri sono di lavoro.
- Gli impegni non sono attività: non hanno scheda, non entrano in Oggi, Inbox, ricerca o revisione
  settimanale, e non si rinviano.
- Le fasce libere contano tutti gli impegni, i provvisori compresi e i personali anche nel Lavoro. Un
  impegno di tutto il giorno occupa la giornata, tranne uno «altrove»: dice dove si lavora, non che si
  è occupati (decisione del 1° dicembre 2026). Un impegno a cavallo della mezzanotte occupa i due
  giorni.

**Impegni provvisori tolti dall'Agenda** (richiesta di Fabrizio del 2 dicembre 2026, 0.12.7). Un
impegno provvisorio (bordo tratteggiato, anche un invito senza risposta) si toglie dall'Agenda: nel
suo riquadro c'è «Togli dall'Agenda…», che apre una finestra di conferma. La finestra dice che
l'impegno sparisce dall'Agenda, che non occupa più le fasce libere, che il giro del calendario non lo
rimette e che in Outlook resta com'è. Varde non scrive sul calendario neanche qui.

- Un impegno tolto non compare nell'Agenda, non conta per le fasce libere e non esce dalla lettura di
  Claude (`GET /ingresso/calendario`).
- Il segno resta finché l'impegno, in Outlook, è provvisorio: le fotografie successive non lo
  rimettono, anche se l'organizzatore lo sposta. Se arriva con un altro stato (Fabrizio l'ha
  accettato), il segno cade e l'impegno torna da solo. Se torna provvisorio dopo, si vede di nuovo
  (decisione presa durante lo sviluppo: accettarlo vuol dire che ci si va).
- Gli impegni tolti e non ancora finiti stanno in Impostazioni, nella sezione «Impegni tolti
  dall'Agenda», che c'è solo se ce n'è almeno uno. Ogni riga ha oggetto, giorno e orario e il
  pulsante «Rimetti», che riporta subito l'impegno nell'Agenda.
- Gli impegni occupati, fuori sede o altrove non si tolgono: si cancellano o si rifiutano in Outlook.
- Un impegno cancellato in Outlook sparisce con la fotografia, anche se era tolto. Il giro notturno
  cancella gli impegni finiti da più di 30 giorni, tolti compresi.

**Lettura del calendario per Claude** (decisione di Fabrizio del 1° dicembre 2026, 0.12.7). Quando
Claude lavora una riunione registrata da Dixit o una nota vocale, il titolo è il nome della riunione
del calendario che finisce vicino all'ora della registrazione. Claude legge gli impegni da Varde con
`GET /ingresso/calendario`, per giorni di Roma, al massimo 31 per volta. Varde li tiene anche per i 30
giorni passati.

Il formato della fotografia e le regole della rotta sono in `docs/api-ingresso.md`.

## Posta

La posta non la legge l'app. La legge il **giro programmato di Claude**, che esiste già e oggi
aggiorna WorkHub due volte al giorno:

- **Outlook** (Lavoro): un flusso Power Automate salva tutte le mail ricevute e inviate in una
  cartella iCloud sincronizzata sul Mac. Il giro analizza le nuove.
- **Gmail** (Personale): il giro legge tutte le mail nuove con il connettore Gmail; esclude in
  partenza Promozioni, Social, Aggiornamenti e newsletter riconoscibili, ma una scadenza vera
  (bolletta, rinnovo) viene comunque raccolta. Dopo l'analisi applica l'etichetta
  `ToDo/analizzata`.

Per ogni mail che richiede un'azione o una risposta, il giro chiama l'API di ingresso dell'app
con: fonte, Message-ID, thread, mittente, data, oggetto, **richiesta testuale**, tipo, proposta di
Area/scheda/titolo/scadenza, riferimento alla mail. L'API scarta i doppioni (stesso Message-ID).

Per Outlook c'è anche un secondo canale, il pulsante **Invia a Varde** dentro Outlook (Mac, web e
iPhone). Fabrizio legge una mail, decide che è una cosa da fare e la manda subito nell'Inbox del
Lavoro, con le sue parole: tipo, titolo, richiesta accorciata alla frase che conta, scheda e
scadenza. Le regole sono quelle del giro, e una mail entra una volta sola anche se arriva dai due
canali: Message-ID e thread si confrontano in una forma unica. Una mail che Fabrizio aveva scartato
torna in Inbox se la manda con il pulsante. Il pannello entra in Varde con un codice personale
generato in Impostazioni, sezione Outlook. Analisi completa e decisioni in
`docs/componente-outlook.md` (22 novembre 2026).

Il giro usa anche la posta inviata:

- una risposta di Fabrizio nello stesso thread di una voce `da rispondere` la segna fatta;
- una mail della persona delegata in un thread collegato a una delega, o a un'attesa, segna
  "risposta arrivata".

La persona si riconosce dall'indirizzo del mittente. Se la persona non ha ancora indirizzi, vale il
nome, e l'indirizzo si impara per le volte successive. Gli indirizzi si correggono a mano. Una
risposta di Fabrizio fa uscire dall'Inbox anche le voci da rispondere dello stesso thread non
ancora smistate. (Deciso il 17 novembre 2026.)

Fino al 27 novembre 2026 la divisione era: l'app è l'unico posto delle azioni, WorkHub tiene il
contesto (stream, resoconti, storia). Non vale più. Fabrizio spegne WorkHub del tutto, perché fatto
così non riusciva a usarlo, e porta in Varde quello che gli serve, in una forma nuova: i progetti e le
riunioni con resoconto e minuta (vedi «Progetto» e «Riunione»). Le altre funzioni di WorkHub (cose da
discutere in una riunione, agenda personale, voci ferme, passaggio dei punti aperti) arriveranno con
una specifica a parte.

### Posta ridotta

Dal 27 novembre 2026, per una prova di due settimane, il giro automatico della posta (lo fa Claude,
fuori da questo repo) fa solo due cose:

1. gli **eventi sui thread**, come prima (`/ingresso/thread`);
2. una **rete di sicurezza** stretta: al massimo tre voci per giro, solo mail in cui Fabrizio è
   destinatario diretto, gli si chiede qualcosa per nome, sono passati due giorni lavorativi e non ha
   risposto né l'ha mandata con «Invia a Varde».

Il canale principale diventa il pulsante «Invia a Varde» di Outlook. Ogni voce della rete di
sicurezza porta il **motivo** per cui il giro la manda, che l'Inbox mostra in grigio.
`GET /ingresso/esiti` dice a Claude, per ogni voce di una fonte arrivata da un giorno in poi, se è
ancora da smistare, smistata o scartata. A fine prova Claude dice a Fabrizio quante voci della rete
di sicurezza sono diventate attività. Se le ha scartate tutte, la rete di sicurezza si spegne.

Le modifiche al giro della posta si fanno fuori da questo repo (nella skill del giro): qui si
costruisce l'API che le riceve.

## Cose da fare trovate da Claude

Claude elabora anche trascrizioni, note vocali e riunioni (per esempio in Cowork). Quando ci trova
una cosa da fare per Fabrizio, la manda nell'Inbox con `POST /ingresso/claude`
(`docs/api-ingresso.md`). La voce ha la fonte **Claude** e il contesto che Claude sceglie (Lavoro o
Personale). Mostra, come una mail, chi ha chiesto la cosa («Da:»), da dove viene («Oggetto:», per
esempio «Riunione SAL Nimbo, 23 novembre»), la richiesta riportata testualmente e la proposta di
scheda o Area, titolo e scadenza. Il documento d'origine si apre o se ne copia il percorso. Ogni
voce ha una chiave scelta da Claude, così rimandarla non la duplica. Creata l'attività, il dettaglio
mostra gli stessi dati nel riquadro **Da Claude**. (Chiesto da Fabrizio il 24 novembre 2026.)

Dal 27 novembre 2026 una riunione arriva intera con `POST /ingresso/riunione`: resoconto, minuta,
partecipanti, collocazione e le sue cose da fare, che entrano in Inbox raggruppate sotto la riunione
(vedi «Riunione» e «Inbox»). Rimandata con la stessa chiave, la riunione si aggiorna e non si
duplica. Una voce mandata a parte con `/ingresso/claude` sta con la sua riunione se ne porta la
chiave. Con la stessa rotta, una volta, Claude importa i resoconti già fatti in WorkHub: arrivano
come già aperti e senza cose da fare.

## Punto di ripresa scritto da Claude

Il riquadro "dove eri rimasto" lo aggiorna anche Claude quando Fabrizio lavora con lui su una
scheda in corso (offerte, analisi, Fjorden, Security Suite). Una skill `aggiorna-todo` e una riga
nelle istruzioni globali chiedono a Claude di aggiornarlo a ogni passaggio concluso e quando
Fabrizio dice "ci fermiamo qui". La chiamata avviene dal Mac verso l'API con un service token.
L'app mostra sempre chi l'ha scritto e quando, così un appunto vecchio si riconosce e si corregge a
mano.
