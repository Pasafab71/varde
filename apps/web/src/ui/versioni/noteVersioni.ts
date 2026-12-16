// Lo storico delle versioni, come lo legge chi usa Varde. Si apre dal numero di versione.
//
// ⚠️ REGOLA: ogni volta che si incrementa la versione (`npm run versione`) si aggiunge qui la sua
// voce, in cima. Una versione senza note è una modifica che nessuno saprà di aver ricevuto, e il
// test accanto fallisce. Il testo è per chi usa l'app: cosa può fare adesso, cosa non si rompe più.
// Niente nomi di file, numeri di PR o riferimenti ai documenti di analisi. Il titolo descrive, come
// la riga di un registro, senza slogan. L'unico segno ammesso nel testo è il **grassetto**.

export interface NotaVersione {
  versione: string;
  /** "YYYY-MM-DD": il giorno in cui è andata in produzione. */
  data: string;
  /** Una riga che dice di cosa si tratta. È il titolo nella finestra. */
  titolo: string;
  /** Cose che prima non si potevano fare. */
  novita?: string[];
  /** Cose che non funzionavano. */
  correzioni?: string[];
}

/** Dalla più recente alla più vecchia. */
export const NOTE_VERSIONI: NotaVersione[] = [
  {
    versione: '0.12.9',
    data: '2026-12-16',
    titolo: 'Configurazione separata dal codice, per altre installazioni di Varde',
    novita: [
      'Il dominio, il team di Cloudflare Access e la tua email non sono più scritti nel codice. Stanno nelle impostazioni del server, quindi un collega può installare Varde sul suo server con i suoi dati.',
      'Il manifest di Outlook che scarichi da **Impostazioni** porta l\'indirizzo da cui lo scarichi. Il componente già installato in Outlook non cambia.',
      'Gli esempi nelle note delle versioni passate usano nomi inventati.',
    ],
  },
  {
    versione: '0.12.8',
    data: '2026-12-03',
    titolo: 'Attività nuova dall\'Inbox, in un\'Area o in un progetto',
    novita: [
      'Da una voce dell\'Inbox nasce anche un\'**attività nuova**. In **Aggiungi a un\'attività…** il menu Attività ha la voce **+ Nuova attività**: scrivi il nome, scegli l\'Area e il progetto, e il task della voce nasce dentro l\'attività. La riga in cima dice dove è finita e ha **Apri l\'attività**.',
      'Con **Nessuna** attività il task va nell\'Area e, se vuoi, in un suo progetto.',
      'Per una voce di una riunione il progetto parte da quello della riunione, se l\'Area è la stessa.',
      'Lo stesso vale per le cose da fare ancora da smistare nella pagina della riunione.',
    ],
    correzioni: [
      'In **Aggiungi a un\'attività…** si possono scegliere anche le attività che stanno dentro un progetto. Il menu le raggruppa per Area, con il nome del progetto davanti.',
      'Nella finestra **Nuova attività** il menu Progetto mostra anche i progetti che stanno dentro una cartella.',
    ],
  },
  {
    versione: '0.12.7',
    data: '2026-12-02',
    titolo: 'Impegni provvisori tolti dall\'Agenda e calendario letto da Claude',
    novita: [
      'Un impegno **provvisorio** di Outlook, quello con il bordo tratteggiato, si toglie dall\'Agenda con **Togli dall\'Agenda…** nel suo riquadro. Dopo la conferma l\'impegno sparisce e non occupa più le fasce libere. Il giro successivo del calendario non lo rimette.',
      'In Outlook l\'impegno resta com\'è. Se lo accetti in Outlook, torna da solo nell\'Agenda. Gli impegni tolti compaiono anche nelle **Impostazioni**, dove **Rimetti** li riporta subito nell\'Agenda.',
      'Claude può leggere da Varde gli impegni del calendario. Così una riunione registrata o una nota vocale prende il nome dell\'impegno di Outlook di quell\'ora.',
    ],
  },
  {
    versione: '0.12.6',
    data: '2026-12-01',
    titolo: 'Eliminare un\'Area vuota',
    novita: [
      'Un\'Area rimasta vuota si elimina con **Elimina l\'Area…**, nella finestra **Modifica…** dell\'Area, accanto a Trasforma in progetto di….',
      'Se l\'Area contiene ancora qualcosa (cartelle, progetti, attività, task aperti, ricorrenti, riunioni o serie), la finestra dice che cosa contiene e non elimina niente.',
      'Le attività chiuse e i task fatti dell\'Area restano, senza Area. Eliminata l\'Area, si apre la vista Aree.',
    ],
  },
  {
    versione: '0.12.5',
    data: '2026-12-01',
    titolo: 'Riunioni nelle cartelle e pagina della cartella',
    novita: [
      'Una riunione si lega a un\'Area, a una **cartella** o a un progetto. Il SAL che riguarda tutto il Progetto Gaia sta nella sua cartella, e non si mescola più con le riunioni della Manutenzione. Lo stesso vale per le serie di riunioni.',
      'Ogni cartella ha la sua **pagina**: si apre dal suo nome nella barra laterale, nella pagina dell\'Area e nel percorso in testa alle pagine. A sinistra ci sono i progetti attivi e i progetti chiusi. A destra ci sono le riunioni della cartella e dei suoi progetti, dalla più recente. Da qui nasce un progetto nuovo già nella cartella, e la cartella si rinomina o si elimina. Il pulsante **+** propone il task direttamente nell\'Area della cartella.',
      'In **Modifica…** di una riunione il posto si sceglie in un solo menu **Dove**: per ogni Area ci sono le sue cartelle con i loro progetti, poi i progetti fuori dalle cartelle.',
      'Una riunione della sola cartella si legge «Alfa › Progetto Gaia» nelle righe. Una riunione di un progetto si legge ancora «Alfa › progetto».',
      'Se un progetto passa in un\'altra cartella, le sue riunioni lo seguono. Se si elimina una cartella, le sue riunioni restano nell\'Area.',
    ],
  },
  {
    versione: '0.12.4',
    data: '2026-12-01',
    titolo: 'Tavolozza di 32 colori',
    novita: [
      'La tavolozza dei colori di attività e Aree ha **32 colori**, ordinati per tinta: dai rossi ai grigi, passando per **giallo**, **celeste**, rosa, lilla, verde acqua e gli altri. I colori di prima ci sono ancora, e quello che si chiamava rosso adesso è **rosso scuro**.',
      'Passando sopra un colore se ne legge il nome.',
      'Un\'attività o un\'Area nuova prende ancora un colore a rotazione: finiti i 12 di prima, passa ai nuovi.',
    ],
  },
  {
    versione: '0.12.3',
    data: '2026-12-01',
    titolo: 'Colore dell\'attività in Modifica',
    correzioni: [
      'Il colore di un\'attività si cambia nella finestra **Modifica…** dell\'attività, con la tavolozza. Una riga dice dove si vede: il pallino della barra laterale, la striscia In corso e le etichette dei task. Il comando **Colore** separato non c\'è più.',
    ],
  },
  {
    versione: '0.12.2',
    data: '2026-12-01',
    titolo: 'Albero della barra laterale più leggibile',
    correzioni: [
      'Le **frecce** della barra laterale sono più grandi e più chiare: puntano a destra se il gruppo è chiuso, in basso se è aperto.',
      'Ogni livello dell\'albero rientra di un passo. Le attività che stanno direttamente in un\'Area non stanno più alla sua altezza: il loro pallino è sotto il segno dell\'Area.',
      'Il nome dell\'Area è in **grassetto** e il pallino delle attività è **rotondo**, così un\'Area e un\'attività non si confondono.',
    ],
  },
  {
    versione: '0.12.1',
    data: '2026-12-01',
    titolo: 'Barra laterale larga quanto i nomi',
    novita: [
      'La **barra laterale** si allarga fino al nome più lungo fra quelli aperti, così leggi per intero i nomi di Aree, cartelle, progetti e attività. Arriva al massimo a 400 px, e mai oltre un terzo della finestra: oltre, il nome si tronca con i puntini.',
    ],
    correzioni: [
      'Nella pagina dell\'Area, la card di un progetto con la scadenza non spezza più il nome parola per parola: se non c\'è spazio, la scadenza va sotto il nome.',
    ],
  },
  {
    versione: '0.12.0',
    data: '2026-12-01',
    titolo: 'Aree, cartelle, progetti, attività e task',
    novita: [
      'Cambiano i nomi: quella che era una **scheda** adesso è un\'**attività**, e quella che era un\'attività adesso è un **task**. Il pulsante verde crea un **Nuovo task**. Non cambia niente di quello che c\'era dentro.',
      'Dentro un\'Area puoi raggruppare i progetti in **cartelle**, con **+ Nuova cartella** nella pagina dell\'Area. Una cartella si rinomina e si elimina dal suo riquadro: eliminandola, i progetti tornano direttamente nell\'Area.',
      'In cima alle pagine di Area, progetto, attività e riunione c\'è il **percorso** completo, per esempio «Lavoro › Alfa › GAIA › Dispatching automatico». Ogni voce apre la sua pagina.',
      'Ogni riga di task e di attività, in tutte le viste, porta l\'etichetta **Area › Progetto › Attività**, con ogni pezzo cliccabile. La barra laterale è un albero con cartelle, progetti e attività, e il numero dell\'Area conta attività e task aperti.',
      'Le pagine dell\'**Area** e del **progetto** sono nuove: progetti in riquadri con il prossimo task, l\'avanzamento e i conteggi, poi attività e task fuori dai progetti. Un progetto ha una **scadenza** facoltativa, e da **Modifica…** cambi nome, cartella, scadenza e anche Area: il progetto si sposta con tutto quello che contiene.',
      'Nel **Nuovo task** e nel dettaglio di un task c\'è un solo campo **Dove**, con l\'albero di Aree, progetti e attività. Nel dettaglio leggi il percorso completo e lo cambi con **Sposta…**.',
      'Nuove trasformazioni: **Trasforma in progetto…** per un\'attività (i task restano nell\'attività dentro il progetto, oppure diventano task del progetto), **Trasforma in attività…** per un task, e **Trasforma in progetto di…** per un\'Area, dalla sua finestra **Modifica…**.',
      'Le riunioni si legano a un progetto o a un\'Area, non più a un\'attività: quelle che stavano in un\'attività sono passate al suo progetto, o alla sua Area.',
    ],
  },
  {
    versione: '0.11.1',
    data: '2026-12-01',
    titolo: 'Partecipanti nelle riunioni, minuta solo con gli esterni',
    novita: [
      'Nell\'elenco delle **Riunioni** sotto il titolo si legge chi c\'era, con i nomi brevi: «con Lorenzo e Gianni · nuova». Tu non compari, e i parlanti che Dixit non ha riconosciuto si dicono **partecipanti da riconoscere**. La riga dei temi non c\'è più.',
      'Ogni persona ha un **nome breve** e il segno **esterna**, che si correggono nelle **Impostazioni**. Finché non li correggi, il nome breve è il nome di battesimo, o il cognome per un esterno.',
      'La **minuta da inviare** si segnala solo se fra i partecipanti c\'è almeno una persona esterna.',
      'In **Modifica…** i partecipanti sono un elenco: li scegli fra le persone, li riordini trascinandoli (sull\'iPhone con le frecce) e li togli con la ✕. Chi sta in cima compare per primo.',
      'Una riunione si apre sulla **Minuta**, poi vengono Resoconto e Cose da fare. Il comando **Copia il percorso della trascrizione** non c\'è più.',
    ],
  },
  {
    versione: '0.11.0',
    data: '2026-12-01',
    titolo: 'Vista Agenda, con gli impegni del calendario di Outlook',
    novita: [
      'Oggi, Domani e Settimana hanno il selettore **Elenco | Agenda**. In **Agenda** le attività con l\'ora stanno in una griglia oraria, e quelle senza ora in **Da collocare** (nella Settimana, nella fascia **Senza orario**). Varde ricorda la scelta per ciascuna vista, su questo dispositivo.',
      'Un\'attività può avere un\'**ora** e una **durata**. Si danno dal dettaglio, dalla finestra Nuova attività, o trascinando l\'attività nella griglia: prende l\'ora del punto in cui cade, a passi di un quarto d\'ora, e dura mezz\'ora.',
      'Nella griglia un\'attività si sposta trascinandola, e nella Settimana anche di lato, su un altro giorno. Tirando il bordo in basso cambia la durata. Riportata in Da collocare perde l\'ora e tiene la data.',
      'L\'Agenda mostra gli impegni del calendario di Outlook come blocchi grigi, in sola lettura. Quelli provvisori, anche gli inviti senza risposta, hanno il bordo tratteggiato. Quelli di tutto il giorno stanno in una fascia sopra la griglia.',
      'Un clic su un impegno apre un riquadro con giorno e orario, luogo, chi lo organizza, stato e gli altri impegni nello stesso orario. Si accetta, si sposta o si cancella in Outlook, e Varde lo vede entro 15 minuti.',
      'Un\'attività messa sopra un impegno ha il bordo arancio e dice **si sovrappone a…**. Varde non la sposta da sola.',
      'In Agenda il selettore **Lavoro | Personale | Entrambi** mostra i due contesti insieme. Con Entrambi le attività personali hanno la sigla **P**, e gli impegni con la categoria **Personale** in Outlook hanno il fondo caldo.',
      'La riga **Libero** e la griglia mostrano le **fasce libere** di almeno mezz\'ora dentro l\'orario di lavoro, contando attività e impegni. L\'orario di lavoro si imposta nelle **Impostazioni** (9:00–18:00 se non lo cambi).',
      'In alto a destra una riga dice quando è stato aggiornato il calendario. Se sono passate più di 2 ore diventa un avviso: con il Mac spento gli impegni non si aggiornano.',
      'Nelle viste a elenco l\'ora si legge prima del titolo, e le attività con l\'ora vengono prima, in ordine di ora. L\'ora vale per un giorno solo: il rinvio di mezzanotte, **Domani** e **Scegli giorno…** la tolgono.',
    ],
  },
  {
    versione: '0.10.3',
    data: '2026-11-30',
    titolo: 'Cose da fare smistate dalla riunione, riunioni da Teams',
    novita: [
      'Nella scheda **Cose da fare** di una riunione, le voci **Ancora da smistare** hanno gli stessi comandi dell\'Inbox: **Crea l\'attività**, **Altra scheda…**, **Senza scheda**, **Un giorno** e **Scarta**. Non serve più passare dall\'Inbox.',
      'Creata l\'attività, la voce passa fra quelle **Nate da questa riunione** e sparisce dall\'Inbox. Una riga in cima dice dove è finita, con **Apri l\'attività**.',
      'Una riunione può arrivare anche da una trascrizione di Teams. Nel dettaglio la fonte si legge come **Trascrizione di Teams**.',
    ],
  },
  {
    versione: '0.10.2',
    data: '2026-11-30',
    titolo: 'Note nella finestra Nuova attività',
    novita: [
      'Nella finestra **Nuova attività** c\'è il campo **Note**, subito sotto il titolo. Le note si scrivono insieme all\'attività, senza doverla aprire dopo.',
      'Nelle note **Invio** va a capo. Per aggiungere l\'attività dalle note si usa **⌘Invio**.',
    ],
  },
  {
    versione: '0.10.1',
    data: '2026-11-27',
    titolo: 'Pagina Riunioni rifatta, con le viste Elenco e Per Area',
    novita: [
      'La pagina **Riunioni** ha due viste, scelte con **Elenco | Per Area** accanto al titolo. Varde si ricorda quella che hai scelto, su ogni dispositivo.',
      'Nell\'**Elenco** le riunioni stanno a sinistra e la riunione aperta a destra, come nella posta: un clic su una riga la apre senza cambiare pagina. Con le frecce **↑** e **↓** passi alla riunione precedente e alla successiva. Sotto i 1100 px e sull\'iPhone la riunione si apre a tutto schermo, e **‹ Riunioni** ti riporta all\'elenco nello stesso punto.',
      'Le righe sono raggruppate per giorno: **Oggi**, **Ieri**, **Martedì 24**, poi la data. Ogni riga ha a sinistra la barra del colore dell\'Area, il titolo corto con l\'ora, i temi in grigio e solo i segni che contano: nuova, la scheda, la serie, minuta da inviare.',
      'Un titolo come «Riunione di area (backlog fase 3, corsi)» si legge come titolo corto e temi. Nella riunione aperta i temi sono chip sotto la data.',
      'I filtri per Area sono **pulsanti**, con il colore e il numero di riunioni. Un clic filtra. Un secondo clic sull\'Area scelta mostra i suoi progetti. I numeri tengono conto della ricerca, così vedi dove guardare. Serie e Persona restano menu.',
      'La vista **Per Area** mostra un riquadro per ogni Area con le ultime cinque riunioni del periodo (30 giorni, 90 giorni o tutto). Le riunioni di una serie stanno in una riga. **Tutte le N →** apre l\'Elenco filtrato per quell\'Area.',
      'Ogni Area ha un **colore**, dalla stessa tavolozza delle schede. Si cambia con **Colore** nella pagina dell\'Area.',
    ],
  },
  {
    versione: '0.10.0',
    data: '2026-11-27',
    titolo: 'Progetti dentro le Aree, riunioni con resoconto e minuta, Inbox raggruppata per riunione',
    novita: [
      'Un\'Area può avere dei **progetti**, per esempio il Progetto Gaia in Alfa. Un progetto raggruppa schede, attività e ricorrenti della sua Area. Si crea con **+ Nuovo progetto…** dalla vista Aree o dalla pagina dell\'Area. Le Aree senza progetti restano come prima.',
      'Nella barra laterale l\'elenco diventa un albero: **Area › Progetto › schede**. Un progetto con una scheda in corso parte aperto. Il nome del progetto apre la sua pagina, con le schede, le attività fuori dalle schede, le ricorrenti, le riunioni e le schede chiuse.',
      'Un progetto si chiude a mano con **Chiudi il progetto**, solo quando dentro non resta niente di aperto. Se resta qualcosa, la finestra dice cosa, con i numeri. Il progetto chiuso si ritrova nella pagina dell\'Area, fra i **Progetti chiusi**, con **Riapri**.',
      'Nella finestra di una scheda c\'è il campo **Progetto**, dopo l\'Area. Se sposti la scheda in un\'Area dove il suo progetto non c\'è, il campo si svuota e una riga lo dice. Il campo c\'è anche nel dettaglio di un\'attività senza scheda e nella finestra di una ricorrente.',
      'Nella finestra **Nuova attività** il menu Scheda raggruppa le schede per progetto. In Tutte le attività il filtro è il menu **Area o progetto**, e si combina con Solo mie e Solo in attesa.',
      'Nuova vista **Riunioni**, nella barra laterale e sull\'iPhone in Altro. Le riunioni arrivano da Claude, che le elabora dalle registrazioni e dalle note vocali. L\'elenco va dalla più recente, diviso per mese. Si cerca nei resoconti e nelle minute, e si filtra per Area o progetto, persona e serie.',
      'La pagina di una riunione ha tre schede. **Resoconto** è il testo completo, per te. **Minuta** è il testo da mandare: **Copia per la mail** la copia già impaginata per Outlook, **Segna come inviata** ricorda quando l\'hai mandata, **Modifica** la corregge sul posto. **Cose da fare** mostra le attività nate dalla riunione, quelle ancora in Inbox e quelle ancora aperte dalla riunione precedente della stessa serie.',
      'Le riunioni ricorrenti formano una **serie**, come il SAL settimanale: nella pagina della riunione **‹ precedente** e **successiva ›** portano alle altre.',
      'In Oggi c\'è il riquadro **Riunioni nuove** con le riunioni arrivate e non ancora aperte. Una riunione esce dal riquadro appena la apri.',
      'In Inbox le cose da fare nate dalla stessa riunione stanno insieme, sotto **Dalla riunione**, con **Apri il resoconto**. Un\'attività nata da una riunione mostra nel dettaglio il riquadro **Dalla riunione**, che porta alla riunione.',
      'Le mail mandate dal giro della posta dicono in grigio **perché** sono arrivate, per esempio «Ti chiede una risposta da due giorni lavorativi».',
    ],
  },
  {
    versione: '0.9.0',
    data: '2026-11-26',
    titolo: 'Viste Domani e Settimana, pannello di Oggi, pulsante + in ogni schermata; corsi tolti',
    novita: [
      'Oggi ha a destra un **pannello** con due riquadri. **In attesa** mostra tutte le deleghe e le attese aperte, anche quelle da sollecitare nei prossimi giorni, in ordine di sollecito; il sollecito scaduto è in arancione. **Prossime azioni senza data** mostra i task da pianificare delle schede in corso e attive: **Oggi** li porta in Da fare oggi, e sul Mac si possono trascinare in Da fare oggi o in Prima di tutto.',
      'Nuova vista **Domani**: le scadenze, i solleciti e le attività di domani, con le ricorrenti che nasceranno stanotte. **Anticipa a oggi** sposta una riga a oggi. Nel Lavoro, di venerdì, domani è lunedì, come per il pulsante Domani.',
      'Nuova vista **Settimana**: sette colonne da oggi. Trascini una card da un giorno all\'altro per spostarla, col mouse sul Mac e tenendo premuto sull\'iPhone. Spostarla avanti conta un rinvio. Dal riquadro in basso trascini le prossime azioni senza data su un giorno; una card portata nel riquadro perde la data. Nel Lavoro sabato, domenica e festivi vuoti sono stretti.',
      'In testa a Oggi, Domani e Settimana c\'è il selettore **Oggi | Domani | Settimana**, e nella barra laterale ci sono le due voci nuove, con il numero delle cose di domani.',
      'Il **pulsante +** verde, in basso a destra, c\'è in ogni schermata e si apre anche con il tasto **N**. La finestra **Nuova attività** chiede titolo, Area e scheda, quando (Oggi, Domani, un giorno scelto, Senza data, Un giorno), scadenza e a chi la deleghi. Dalla pagina di una scheda o di un\'Area le trova già scelte. Sostituisce il campo di aggiunta in Oggi.',
      'Un\'attività senza data che scade oggi ora compare in **Da fare oggi**.',
      'I **corsi online** non ci sono più: card, promemoria, notifiche e impostazioni dei corsi sono stati tolti, con i loro dati.',
    ],
  },
  {
    versione: '0.8.9',
    data: '2026-11-24',
    titolo: 'Un task si può mettere in attesa di una risposta',
    novita: [
      'Nel dettaglio di un\'attività c\'è **Metti in attesa…**. Serve quando hai fatto la tua parte, per esempio hai scritto la mail, e prima di andare avanti aspetti la risposta. La finestra chiede chi deve rispondere, il canale (proposta la mail) e la data di sollecito.',
      'Un task in attesa esce da Oggi e torna fra i **Solleciti** alla data del sollecito, o subito se nel thread collegato arriva la risposta. Nella scheda resta al suo posto con il badge **in attesa**, e il task dopo non parte finché non lo segni fatto.',
      'Le attese stanno in **In attesa** insieme alle deleghe, con la scritta **aspetti la risposta**. Si sollecitano con **Sollecitato**. **Togli dall\'attesa** riporta il task fra le cose da fare oggi.',
      'La card della scheda in **In corso** dice se la prossima azione è in attesa, delegata o se la risposta è arrivata.',
    ],
  },
  {
    versione: '0.8.8',
    data: '2026-11-24',
    titolo: 'Le attività di una scheda si chiamano task, e una scheda si può eliminare',
    novita: [
      'Nelle schede le attività si chiamano **task**: **+ Aggiungi un task…**, **Dettaglio · task 2**, **Task, uno per riga** nei modelli e in **Trasforma in scheda…**.',
      'In fondo ai comandi della scheda c\'è **Elimina…**. Una finestra dice quanti task si cancellano e quanti sono ancora da fare. Con **Elimina la scheda** spariscono la scheda e tutti i suoi task, con date, note e deleghe. Poi si apre la pagina della sua Area, o Oggi se la scheda non ha un\'Area.',
      'Le mail da cui erano nati i task restano in Inbox fra quelle già smistate: se arrivano di nuovo, non rientrano.',
    ],
  },
  {
    versione: '0.8.7',
    data: '2026-11-24',
    titolo: 'Claude può mandare nell\'Inbox le cose da fare trovate in trascrizioni e note',
    novita: [
      'Quando Claude elabora una trascrizione, una nota vocale o una riunione, può mandare nell\'**Inbox** le cose che devi fare. Le riconosci dall\'etichetta **Claude**. Mostrano chi ha chiesto la cosa, da dove viene, la frase esatta e la proposta di scheda, titolo e scadenza. Le smisti come le mail.',
      'Il documento da cui viene la voce si apre, o se ne copia il percorso, da **Apri il documento** o **Copia il percorso del documento**.',
      'Creata l\'attività, il dettaglio mostra gli stessi dati nel riquadro **Da Claude**.',
      'Se Claude rielabora la stessa trascrizione, le voci già mandate non tornano due volte.',
    ],
  },
  {
    versione: '0.8.6',
    data: '2026-11-23',
    titolo: 'Numeretto sull\'altro contesto, «Chiudi» nel dettaglio e niente più «Attività sciolta»',
    novita: [
      'Sul pulsante **Personale**, quando sei nel Lavoro, un numeretto rosso dice quante cose hai da fare oggi lì, come i numeretti delle app su iPhone. Vale anche al contrario. A zero non compare.',
      'Il dettaglio di un\'attività ha in basso a destra **Chiudi**. **Segna come fatta** è passato fra gli altri comandi, così non lo premi più per abitudine al posto dell\'OK. Quello che scrivi si salva come prima.',
      'Accanto al titolo del dettaglio ci sono la scheda e la sua Area.',
      'La scritta «Attività sciolta» non c\'è più. Un\'attività senza scheda mostra la sua Area, se ce l\'ha, altrimenti niente. Nei menu della scheda la prima voce è **Nessuna**, e nell\'aggiunta rapida è **Scheda**. In Inbox il comando si chiama **Senza scheda**.',
    ],
  },
  {
    versione: '0.8.5',
    data: '2026-11-22',
    titolo: '«Apri la mail» sul Mac porta di nuovo a Outlook sul web',
    correzioni: [
      'Sul Mac **Apri la mail** apriva l\'app Outlook con l\'errore «Percorso sconosciuto nell\'URL». Adesso apre la mail in Outlook sul web. Outlook per Mac non accetta un link che apra una mail precisa da fuori.',
      'Su iPhone **Apri la mail** continua ad aprire l\'app Outlook, con **Apri in Outlook sul web** accanto.',
    ],
  },
  {
    versione: '0.8.4',
    data: '2026-11-22',
    titolo: 'Mail visibile nell\'attività, «Crea l\'attività» in Inbox e mail aperta nell\'app Outlook',
    novita: [
      'Il dettaglio di un\'attività nata da una mail ha il riquadro **Dalla mail**: chi l\'ha scritta, l\'oggetto, quando è arrivata e la richiesta parola per parola. Lo vedi anche nelle attività che avevi già creato.',
      '**Apri la mail** apre la mail nell\'app Outlook, sul Mac e su iPhone. Accanto c\'è **Apri in Outlook sul web**, per quando l\'app non c\'è. Vale per le mail mandate con il pulsante «Invia a Varde».',
      'In Inbox il primo comando si chiama **Crea l\'attività**. Dopo il clic una riga in cima dice dove è finita l\'attività, con **Apri l\'attività**. La riga resta in vista mentre scorri e si chiude con la ✕.',
      'In **Altra scheda…**, se scegli «Attività sciolta», scegli anche l\'**Area**.',
      'Le voci dell\'Inbox con una mail hanno **Apri la mail** in alto a destra.',
    ],
  },
  {
    versione: '0.8.3',
    data: '2026-11-22',
    titolo: 'Aggiunto il pulsante «Invia a Varde» dentro Outlook',
    novita: [
      'In Outlook, con una mail aperta, il pulsante **Invia a Varde** apre un pannello: scegli se è da fare o da rispondere, correggi il titolo, accorci la richiesta alla frase che conta, scegli la scheda e la scadenza. La mail entra subito nell\'Inbox del Lavoro, senza aspettare il giro della posta. Funziona in Outlook per Mac, sul web e su iPhone.',
      'Una mail mandata con il pulsante e poi trovata dal giro della posta entra **una volta sola**. Se l\'avevi scartata dall\'Inbox, il pulsante la rimette da smistare.',
      'In **Impostazioni**, sezione **Outlook**, generi il codice personale che il pannello chiede la prima volta, e scarichi il file per installare il pulsante. Il codice si vede solo appena generato. Generarne uno nuovo blocca quello vecchio.',
    ],
  },
  {
    versione: '0.8.2',
    data: '2026-11-20',
    titolo: 'Barra laterale ordinata per Aree, con la pagina di ogni Area',
    novita: [
      'Nella barra laterale le schede stanno sotto le loro **Aree**, nel loro ordine, anche le Aree ancora vuote. In ogni Area le schede **in corso** stanno in cima, in grassetto, e l\'Area parte aperta. Al posto di «In corso» e «Altre attive» c\'è solo questo elenco.',
      'Il **nome di un\'Area** apre la sua pagina: le schede dell\'Area, le attività dell\'Area che non stanno in una scheda e le schede chiuse. Da lì rinomini l\'Area e crei una scheda già dentro l\'Area.',
      'La **freccia** accanto a un\'Area apre e chiude le sue schede. La freccia accanto ad **Aree** apre e chiude tutto l\'elenco, e il titolo «Aree» apre la vista con tutte le Aree. La voce Aree sotto Tutte le attività non c\'è più.',
    ],
  },
  {
    versione: '0.8.1',
    data: '2026-11-20',
    titolo: 'Aggiunti il giorno nell\'aggiunta rapida, «Trasforma in scheda…» e la vista Aree',
    novita: [
      'Nell\'**aggiunta rapida** di Oggi, accanto al campo, scegli il **giorno** dell\'attività nuova: Oggi, Domani, un altro giorno dal calendario, oppure Senza data. Dopo ogni aggiunta il giorno torna a oggi. Se l\'attività è per un altro giorno, una riga sotto il campo ti dice dove trovarla. Lo stesso giorno si sceglie nel + dell\'iPhone.',
      'Nel dettaglio di un\'attività, sotto la scheda, c\'è **Trasforma in scheda…**: l\'attività diventa il primo passo di una scheda nuova e tiene date, note e delega. Gli altri passi li scrivi uno per riga.',
      'La nuova voce **Aree**, sotto Tutte le attività, elenca ogni Area con le sue schede, anche le Aree ancora vuote. Da lì crei un\'Area nuova, la rinomini, la sposti su o giù e crei una scheda già dentro l\'Area.',
    ],
    correzioni: [
      'Nell\'aggiunta rapida si possono scegliere anche le **schede in corso**: prima mancavano dall\'elenco.',
    ],
  },
  {
    versione: '0.8.0',
    data: '2026-11-18',
    titolo: 'Rifinito l\'iPhone e aggiunto il lavoro senza rete',
    novita: [
      'Sull\'iPhone, **scorrendo un\'attività verso sinistra** compaiono **Domani** e **Scegli giorno…**. Le righe sono più corte, come nella bozza: la scadenza è «14 nov», la delega è il nome e i giorni.',
      'Tutte le attività, In attesa e Un giorno sull\'iPhone si leggono come righe che vanno a capo, invece che come tabelle larghe.',
      '**Senza rete** Varde mostra i dati dell\'ultima volta. Le modifiche fatte senza rete (una casella, un rinvio, un appunto) restano in coda sul dispositivo e partono da sole appena torna la connessione. Una banda dice quante ne aspettano.',
    ],
    correzioni: [
      'Sull\'iPhone le sezioni di Oggi non si schiacciano più quando sono tante: si scorre la vista e le righe si vedono intere.',
      'Sull\'iPhone la striscia In corso non compare più in cima a Oggi: le schede in corso hanno la loro voce nella barra in basso.',
    ],
  },
  {
    versione: '0.7.0',
    data: '2026-11-18',
    titolo: 'Aggiunti i corsi con i promemoria delle lezioni, le notifiche e le impostazioni',
    novita: [
      'Una scheda di tipo **corsi** («+ Nuova scheda», Tipo «I corsi online») tiene la coda dei corsi: i suoi passi, in ordine. In corso, ha la sua card: il corso attivo, le lezioni di oggi e i comandi **Lezione avviata**, **Finita, avviata la successiva**, **Ancora 5′** e **Ancora 10′**, con il conto alla rovescia al controllo.',
      'Le **notifiche** arrivano sul Mac (Varde nel Dock) e sull\'iPhone (Varde nella schermata Home): si attivano da **Impostazioni** con «Attiva notifiche», su ogni dispositivo. Toccarle apre Varde sulla vista giusta.',
      'I promemoria dei corsi: alle 8:30 «Avvia il corso» se non hai ancora cominciato, allo scadere del controllo «è finita? Avvia la successiva», dopo 45 minuti senza lezioni un promemoria. Solo dal lunedì al venerdì nella finestra oraria, mai nei festivi e nelle ferie. **Pausa corsi** li ferma per un po\'.',
      'Alle 9:00 arriva il **riepilogo dei solleciti** del giorno, se ce ne sono.',
      'In **Impostazioni** si cambiano tutti i valori: giorni al sollecito, soglie, minuti dei corsi, finestra oraria, le **ferie** (anche un periodo intero) e i nomi e gli indirizzi delle persone delle deleghe.',
    ],
    correzioni: [
      'Un comando mandato con curl senza corpo non viene più rifiutato.',
    ],
  },
  {
    versione: '0.6.0',
    data: '2026-11-18',
    titolo: 'Aggiunta l\'Inbox, con le mail del giro della posta e gli appunti veloci',
    novita: [
      'L\'**Inbox** raccoglie le cose da smistare: le mail che il giro della posta porta da Outlook (nel Lavoro) e da Gmail (nel Personale), e gli **appunti veloci** scritti nel campo in cima. Il numero rosso nella barra laterale dice quante sono.',
      'Ogni voce mostra chi scrive, l\'oggetto e la **richiesta riportata testualmente**, poi la proposta: la scheda, il titolo dell\'attività, la scadenza. **Accetta** la mette fra le attività di oggi. **Altra scheda…**, **Attività sciolta**, **Un giorno** e **Scarta** decidono diversamente.',
      'Un\'attività nata da una mail dice «da rispondere» e quando è arrivata. Quando rispondi a quella mail, il giro della posta la segna fatta da solo.',
      'Una delega nata da una mail si accorge della risposta: quando la persona scrive nello stesso thread, la delega passa fra i Solleciti con «risposta arrivata», e il dettaglio riporta il testo della risposta.',
      'Le cose in **Un giorno** con una data «riguarda il» tornano in Inbox quel giorno, per decidere di nuovo: **Riattiva**, **Lascia in Un giorno** o **Scarta**.',
      'Claude può scrivere il punto **Dove eri rimasto** delle schede in corso mentre lavori con lui: la card dice «Claude» e l\'ora.',
    ],
  },
  {
    versione: '0.5.0',
    data: '2026-11-18',
    titolo: 'Aggiunte le attività ricorrenti e i modelli di scheda',
    novita: [
      'Le **ricorrenti** stanno nel gruppo «Ricorrenti» della barra laterale. Con **+ Nuova ricorrente** scegli che cosa si ripete e quando: ogni settimana in giorni fissi, ogni mese in un giorno fisso, oppure qualche giorno dopo l\'ultima volta che l\'hai fatta.',
      'Il giorno giusto la ricorrente compare in **Oggi**, nella sezione **Ricorrenti**, con la regola accanto. Se resta da fare, la riga dice «da ieri» o «da N giorni», e non se ne crea una seconda. Per quelle dal completamento la riga dice anche quando l\'hai fatta l\'ultima volta.',
      'Dalla testata di una scheda, **Salva come modello** la conserva come punto di partenza. Scrivi fra graffe le parti che cambiano, per esempio «Offerta {cliente}».',
      'In **+ Nuova scheda**, **Parti da** sceglie un modello: Varde chiede solo i valori fra graffe, l\'Area e la scadenza, e crea la scheda con tutti i suoi passi.',
    ],
  },
  {
    versione: '0.4.0',
    data: '2026-11-18',
    titolo: 'Aggiunte le schede in corso, il punto di ripresa, Un giorno e la revisione settimanale',
    novita: [
      'Dalla testata di una scheda, **Metti in corso** la porta fra quelle che stai portando avanti. Le schede in corso stanno in cima alla barra laterale e nella **striscia In corso**, in cima a Oggi: una card per scheda, con la prossima azione e il punto in cui eri rimasto. Nelle altre viste la striscia è una riga compatta. Con più di 6 schede in corso Varde te lo fa notare.',
      '**Dove eri rimasto**: nella scheda e nelle card, «Modifica» e «Aggiorna» scrivono il punto in cui sei, con chi l\'ha scritto e quando. Una scheda in corso non toccata da 3 giorni lavorativi dice «ferma da N giorni».',
      '**Un giorno** raccoglie le cose senza un quando. Un\'attività ci va con «Un giorno» in Scegli giorno…, una scheda con «Un giorno…» nella sua testata. La data «riguarda il» si mette nel dettaglio o nella vista Un giorno. Da lì si riattivano o si eliminano.',
      'La **revisione settimanale** mostra le schede in corso ferme, le deleghe senza risposta oltre il sollecito, le attività rinviate 5 volte o più (da fare oggi, da rimandare, da mettere in un giorno o da scartare) e Un giorno da scorrere.',
      'Sull\'iPhone la voce **In corso** della barra in basso mostra le card delle schede in corso.',
    ],
  },
  {
    versione: '0.3.0',
    data: '2026-11-18',
    titolo: 'Aggiunte le deleghe e la vista In attesa',
    novita: [
      'Dal dettaglio di un\'attività, **Delega…** la affida a una persona, con il canale (mail, Teams, a voce, altro) e la data di sollecito. Il sollecito proposto è a 3 giorni lavorativi. I nomi già usati si completano mentre scrivi.',
      'Una delegata lascia Da fare oggi e torna in **Oggi**, fra i **Solleciti delle deleghe**, il giorno del sollecito. Domani e Scegli giorno… su un sollecito spostano il sollecito, senza contare un rinvio.',
      '**In attesa** elenca le attività delegate, raggruppate per persona, per scheda o per data di sollecito. Ogni riga dice da quanto aspetti, se la persona non risponde o se la risposta è arrivata.',
      '**Sollecitato** porta il sollecito avanti di 3 giorni lavorativi. **Ripresa in carico** toglie la delega e rimette l\'attività fra quelle da fare oggi.',
      'In **Tutte le attività** i filtri **Solo mie** e **Solo delegate** separano le attività tue da quelle affidate ad altri.',
    ],
  },
  {
    versione: '0.2.0',
    data: '2026-11-17',
    titolo: 'Aggiunte le schede, le attività e le viste Oggi e Tutte le attività',
    novita: [
      'Le **schede** si creano con «+ Nuova scheda», con titolo, Area e scadenza. Nella barra laterale stanno raggruppate per Area, con l\'avanzamento accanto. Un\'Area nuova nasce scrivendone il nome. Con «Aree…» si rinominano e si riordinano.',
      'Nella **scheda** i passi si aggiungono in fondo, si riordinano trascinandoli (o con Alt+↑ e Alt+↓) e si segnano fatti. **Sequenziale** o **Parallela** dice se si fanno uno alla volta o insieme. A destra c\'è il dettaglio del passo scelto.',
      '**Oggi** mostra Prima di tutto, Scaduto, Da fare oggi e Fatte oggi. Il campo in cima aggiunge un\'attività per oggi. Invio la aggiunge e Tab porta alla scelta della scheda. In una scheda sequenziale entra come prossimo passo, così compare subito.',
      '**Prima di tutto** tiene fino a tre attività. Si trascinano dentro e fuori, oppure si sceglie cliccando il posto libero o dal dettaglio dell\'attività.',
      '**Domani** e **Scegli giorno…** rinviano un\'attività. Nel Lavoro saltano weekend e festivi, nel Personale no. Ogni rinvio in avanti conta, e da due rinvii la riga lo dice.',
      '**Tutte le attività** elenca le attività aperte per urgenza: scadute, in scadenza, pianificate e senza data, dalla più vecchia. Si filtrano per Area.',
      'Alle **00:00** le attività rimaste indietro passano a oggi (nel Lavoro al primo giorno lavorativo) con un rinvio in più, e Prima di tutto si svuota.',
      'Quando l\'ultima attività di una scheda è fatta, Varde propone di **chiuderla**. Le schede chiuse stanno nel gruppo «Chiuse» in fondo alla barra laterale e si possono riaprire.',
      'Il titolo di un\'attività apre il suo **dettaglio**: titolo, note, date, scheda, e i comandi per segnarla fatta o scartarla. Sull\'iPhone Domani e Scegli giorno… stanno lì, e il pulsante + aggiunge un\'attività per oggi.',
    ],
  },
  {
    versione: '0.1.1',
    data: '2026-11-17',
    titolo: 'Aggiornate le istruzioni di messa in produzione con la configurazione reale del server',
    correzioni: [
      'Le istruzioni per rimettere in piedi Varde descrivono il server com\'è davvero: il progetto **varde** su Coolify con le sue tre risorse, il backup notturno del database alle 3:00 e il controllo di salute dell\'API, che va fatto su **127.0.0.1** e non su localhost.',
    ],
  },
  {
    versione: '0.1.0',
    data: '2026-11-17',
    titolo: 'Creato il guscio dell\'app, installabile sul Mac e sull\'iPhone',
    novita: [
      'Varde si apre dal suo indirizzo, dietro l\'accesso di Cloudflare, e si aggiunge al Dock del Mac e alla schermata Home dell\'iPhone.',
      'In cima alla barra laterale c\'è l\'interruttore **Lavoro / Personale**. Ogni dispositivo ricorda il suo: il Mac e l\'iPhone possono stare su contesti diversi.',
      'Sul Mac le viste si raggiungono dalla barra laterale. Sull\'iPhone dalla barra in basso: **Oggi**, **In corso**, **Inbox**, **In attesa** e **Altro**.',
      'Le viste sono ancora vuote: si riempiono con le prossime versioni.',
      'Il tema chiaro o scuro segue quello del sistema.',
    ],
  },
];

export const ULTIMA_VERSIONE = NOTE_VERSIONI[0];

/** Le versioni raggruppate per famiglia (0.1, 0.2…): un minore è una funzionalità nuova. */
export function perFamiglia(note: NotaVersione[] = NOTE_VERSIONI): Array<{ famiglia: string; versioni: NotaVersione[] }> {
  const gruppi: Array<{ famiglia: string; versioni: NotaVersione[] }> = [];
  for (const n of note) {
    const famiglia = n.versione.split('.').slice(0, 2).join('.');
    const ultimo = gruppi[gruppi.length - 1];
    if (ultimo && ultimo.famiglia === famiglia) ultimo.versioni.push(n);
    else gruppi.push({ famiglia, versioni: [n] });
  }
  return gruppi;
}
