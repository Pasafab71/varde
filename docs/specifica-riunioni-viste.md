# Varde – specifica della pagina Riunioni: viste Elenco e Per Area

Data: 27 novembre 2026
Versione di partenza: 0.10.0
Mockup di riferimento: `docs/bozza-interfaccia/progetti-riunioni/riunioni-v2.html` (pagina HTML
autonoma, due schermate: «A · Elenco e lettura affiancati» e «B · Per Area»). Mockup vivo, su cui
Fabrizio può commentare: https://claude.ai/artifact/H1bJeEvhK2pad7NYe8GUrW. Il mockup è in tema scuro
perché Fabrizio usa quello; l'app la rende con i token in entrambi i temi. Il testo del resoconto aperto
nel mockup è d'esempio.

Questa specifica sostituisce, per la pagina Riunioni, il capitolo «Vista Riunioni» di
`docs/specifica-progetti-riunioni.md`. La pagina della singola riunione (`/riunioni/:id`) e tutto il
resto di quella specifica restano validi.

## Perché

Fabrizio, il 27 novembre 2026, sulla pagina com'è nella 0.10.0: *«così non mi piace e la vedo poco
UX»*. Problemi riscontrati sullo schermo vero, con 111 riunioni:

- i titoli sono frasi lunghe con i temi fra parentesi: ogni riga è un muro di testo uguale alle altre;
- i chip si ripetono senza informare: l'Area è quasi sempre la stessa, «importata» compare ovunque;
- per leggere una riunione bisogna aprirla e tornare indietro;
- i filtri sono menu a tendina: per scegliere un'Area servono due clic e non si vede cosa c'è.

Fabrizio ha scelto di tenere entrambe le proposte del mockup, come **due viste della stessa pagina**.

## Selettore di vista

In testa alla pagina, accanto al titolo «Riunioni», un selettore a due segmenti **Elenco | Per Area**,
con lo stesso aspetto del selettore Oggi | Domani | Settimana. La vista scelta si ricorda per
dispositivo, come il contesto. Rotte: `/riunioni` (Elenco), `/riunioni?vista=area` (Per Area),
`/riunioni/:id` (Elenco con quella riunione aperta).

La ricerca resta in testa in tutte e due le viste e vale per entrambe.

## Vista Elenco

### Impaginazione

Due colonne, come un programma di posta:

- a sinistra l'**elenco**, largo 380–440 px, che scorre da solo;
- a destra il **dettaglio** della riunione selezionata, che scorre da solo: è lo stesso contenuto della
  pagina della riunione (testata, serie con ‹ e ›, temi, schede Resoconto, Minuta, Cose da fare, comandi).

Un clic su una riga la apre a destra senza cambiare pagina; l'indirizzo diventa `/riunioni/:id`, così
il tasto indietro e un collegamento diretto funzionano. Con il fuoco nell'elenco, **↑** e **↓** passano
alla riunione precedente e successiva. All'apertura senza id è selezionata la prima riunione
dell'elenco filtrato.

Sotto i 1100 px di larghezza e sull'iPhone l'elenco occupa tutto lo schermo e il dettaglio si apre a
tutto schermo sopra, con la freccia per tornare all'elenco nella stessa posizione di scorrimento.

### Barra dei filtri

Sotto il titolo, in una riga:

- campo di ricerca (titolo, temi, resoconto, minuta), come oggi;
- un **pulsante per ogni Area** del contesto che ha almeno una riunione, nell'ordine delle Aree, con il
  pallino del colore e il numero di riunioni; in testa «Tutte», in fondo «Senza area» se ci sono
  riunioni senza Area. Un pulsante alla volta; quello attivo è pieno. Con un progetto nell'Area, un
  secondo clic sul pulsante già attivo apre un piccolo menu con i progetti dell'Area;
- **Serie ▾** e **Persona ▾**, che restano menu, perché sono molte.

I numeri sui pulsanti contano le riunioni dell'Area con gli altri filtri applicati (ricerca, serie,
persona), così dicono dove guardare.

### Righe dell'elenco

Raggruppate per giorno, dalla più recente. L'intestazione del gruppo dà un nome al giorno: «Oggi»,
«Ieri», il giorno della settimana per i sette giorni prima («Martedì 24»), poi la data
(«Lunedì 16 novembre»); dall'anno prima l'anno compare («12 dicembre 2025»). L'intestazione resta
ferma in cima mentre si scorre.

Ogni riga:

1. a sinistra una **barra verticale del colore dell'Area** (grigia senza Area); niente chip dell'Area;
2. **titolo corto** in grassetto, una riga, con l'ora a destra (niente se l'ora non c'è);
3. **temi** in grigio, una riga, separati da « · », tagliati con i puntini se non ci stanno;
4. riga piccola con, solo se ci sono e in quest'ordine: il pallino e la parola **nuova**, il nome della
   **scheda** (o del progetto, se non c'è la scheda), **↻ e il nome della serie**, **minuta da
   inviare** in arancione.

Non compaiono più nell'elenco: il chip «importata» (la fonte si legge nel dettaglio, accanto alla data),
il chip dell'Area, il numero delle cose aperte (si legge nella scheda «Cose da fare» del dettaglio).

### Titolo e temi

Molti titoli sono scritti come «Titolo (tema, tema, tema)». Il dominio li divide con una funzione
`dividiTitolo(titolo)`:

- se il titolo finisce con una parentesi chiusa e contiene una parentesi aperta, il **titolo corto** è
  il testo prima dell'ultima parentesi aperta, senza spazi in coda; i **temi** sono il testo fra le
  parentesi, diviso sulle virgole che non stanno dentro altre parentesi, ognuno senza spazi ai lati;
- altrimenti il titolo resta intero e i temi sono vuoti.

Il titolo intero resta nei dati com'è: la divisione è solo di presentazione. Nel dettaglio il titolo
corto è il titolo della testata e i temi sono chip sotto la riga della data. La ricerca cerca anche nei
temi. Test con i casi veri: «Status Update Review del 25 novembre (proposte di Claude accettate nello
sprint 3, pilota OpenSpec nello sprint 4, stop and go automatico)», «Riunione di area (Capuano, backlog
fase 3, corsi FNC)», un titolo senza parentesi, un titolo con una parentesi in mezzo e non in fondo.

## Vista Per Area

Una griglia di riquadri, uno per Area del contesto che ha riunioni nel periodo scelto, nell'ordine
delle Aree; in fondo «Senza area» se ce ne sono. Larghezza minima del riquadro 300 px, quanti ne stanno
per riga; sull'iPhone uno sotto l'altro.

- Testata del riquadro: pallino e nome dell'Area, a destra «ultima: oggi» / «ultima: mar 24» /
  «ultima: 17 nov».
- Dentro, le **ultime cinque riunioni** dell'Area nel periodo, dalla più recente: titolo corto in
  grassetto e una riga grigia con il giorno e, se ci sono, la scheda, «nuova», «minuta da inviare» e,
  per una serie, «↻ serie, N nel periodo». Le riunioni della stessa serie nel riquadro si mostrano una
  volta sola, con la più recente.
- In fondo, se ce ne sono di più, «Tutte le N →», che passa alla vista Elenco con il filtro di
  quell'Area.
- Un clic su una riunione passa alla vista Elenco con quella riunione aperta e il filtro dell'Area
  attivo.

Accanto al selettore di vista, un menu del **periodo**: «Ultimi 30 giorni» (predefinito), «Ultimi 90
giorni», «Tutto». Un'Area senza riunioni nel periodo non ha il riquadro. Se non ce n'è nessuna, la
pagina lo dice in una riga e propone «Ultimi 90 giorni».

## Cose da fare della riunione: creare il task senza passare dall'Inbox

Fabrizio, il 28 novembre 2026, guardando la riunione del dispatching del 27: *«Questa cosa dovrebbe
andare tra le cose da fare e devo potere farla diventare un task»*.

Nella scheda **Cose da fare** del dettaglio (in tutte e due le viste e sulla pagina `/riunioni/:id`),
la sezione **Ancora da smistare** mostra ogni voce come in Inbox: chi l'ha chiesta, la richiesta, la
proposta di scheda, titolo e scadenza, e gli stessi comandi **Crea l'attività**, **Altra scheda…**,
**Senza scheda**, **Un giorno**, **Scarta**, con le stesse rotte (`POST /inbox/:id/accetta`,
`/scarta`). Creata l'attività, la voce passa da «Ancora da smistare» a «Nate da questa riunione» senza
ricaricare la pagina, e la riga di conferma dice dove è finita, con **Apri l'attività**. Il
collegamento «Vai all'Inbox» resta, in fondo alla sezione.

Criterio di accettazione: dalla riunione «Dispatching automatico con Alfa» del 27 novembre si crea
l'attività «Aggiornare il cronoprogramma del dispatching…» nella scheda Dispatching Automatico senza
aprire l'Inbox, e la voce sparisce dall'Inbox.

## API e dominio

- `GET /viste/riunioni` aggiunge a ogni riga `titoloCorto` e `temi` (da `dividiTitolo`), `colore`
  dell'Area e `giorno` (l'intestazione del gruppo, calcolata dal dominio con il fuso Europe/Rome), e
  nella risposta `contiPerArea` con gli stessi filtri tranne l'Area.
- `GET /viste/riunioni/per-area?contesto=&periodo=30|90|tutto`: i riquadri della vista Per Area già
  composti dal dominio (Aree in ordine, ultima data, ultime cinque con le serie raccolte, totale).
- Dominio, con test a date fisse: `dividiTitolo`, `intestazioneGiorno(data, oggi)`, `riquadriPerArea`.

## Criteri di accettazione

1. Con le 111 riunioni vere, la vista Elenco mostra righe di tre righe al massimo, senza «importata»
   e senza chip dell'Area; i titoli con le parentesi si leggono come titolo corto più temi.
2. Un clic su una riga apre la riunione a destra senza ricaricare la pagina; ↑ e ↓ cambiano riunione;
   l'indirizzo segue la riunione aperta e il tasto indietro torna alla precedente.
3. I pulsanti delle Aree filtrano con un clic e mostrano il numero giusto anche con una ricerca attiva.
4. Sotto i 1100 px e sull'iPhone il dettaglio si apre a tutto schermo e la freccia riporta all'elenco
   nella stessa posizione.
5. La vista Per Area mostra un riquadro per ogni Area con riunioni negli ultimi 30 giorni, con le
   serie raccolte in una riga; «Tutte le N →» porta all'Elenco filtrato.
6. La vista scelta si ricorda su ogni dispositivo.
7. Test di montaggio per le due viste; `npm run contrasto` e `npm run gesti` verdi.

## Note

- **Fonte Teams.** Le riunioni possono arrivare anche da una trascrizione di Teams scaricata a mano (caso del 28 novembre 2026: la demo della Security Suite con Impulso del 12 ottobre). Il campo `fonte` di `/ingresso/riunione` accetta solo `dixit`, `nota_vocale` e `importata`: va aggiunto `teams`, con l'etichetta «Trascrizione di Teams» nel dettaglio. Quella riunione è entrata come `nota_vocale` e va corretta rimandandola con la stessa chiave.

- Le riunioni importate da WorkHub non hanno l'ora: per quelle la riga non mostra l'ora.
- Alcuni titoli contengono la data («del 24 novembre»). La pulizia dei titoli la fa Claude dal progetto
  Assistente Personale, rimandando le riunioni con la stessa chiave: non serve codice.
- Documenti da aggiornare nello stesso lavoro: `docs/analisi-funzionale.md` (vista Riunioni),
  `docs/design-tecnico.md` (rotte e dominio), `docs/bozza-interfaccia/README.md`.
