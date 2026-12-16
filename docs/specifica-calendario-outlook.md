# Varde – specifica vista Agenda e impegni dal calendario di Outlook

Data: 30 novembre 2026
Versione di partenza: quella in produzione al momento dello sviluppo (0.10.x o successiva)
Mockup di riferimento: `docs/bozza-interfaccia/agenda-calendario.html` (HTML autonomo, si apre nel browser; pubblicato anche su https://claude.ai/artifact/WQKD4DS54YJW9UKQ1TuoJu). Cinque schermate: Oggi in vista Agenda, Settimana in vista Agenda, dettaglio di un impegno, calendario non aggiornato, lavoro e personale insieme. Gli impegni di Outlook nel mockup sono veri, le attività di Varde sono esempi. Fabrizio l'ha approvato il 1° dicembre 2026. Si costruisce come lì: struttura, testi, comandi; colori e misure con i token di `design.md`.

La specifica ha due parti, da sviluppare in quest'ordine: la **vista Agenda** (le attività di Varde collocate in un orario) e gli **impegni di Outlook** dentro la vista Agenda.

Prima di scrivere codice leggi `CLAUDE.md`, `docs/analisi-funzionale.md`, `docs/design-tecnico.md` e `docs/api-ingresso.md`, e mappa ogni punto su entità, rotte e componenti esistenti.

## Scopo

Quando Fabrizio decide a che ora fare un'attività deve vedere dove ha già riunioni. Oggi le riunioni stanno solo nel calendario di Outlook (account Nordlab) e deve aprirlo ogni volta. Gli impegni del calendario entrano in Varde **in sola lettura**, si aggiornano da soli e compaiono nella vista agenda come blocchi occupati, accanto alle attività che ha collocato in un orario.

Varde **non scrive mai** sul calendario di Outlook: niente inviti, niente blocchi creati da Varde, niente risposte. Il calendario resta la fonte, Varde è una finestra.

## Come arrivano gli impegni

1. Un flusso **Power Automate** di Fabrizio, nel suo account Nordlab, con i soli connettori standard (Office 365 Outlook e OneDrive), come il flusso che salva la posta. Ogni 15 minuti legge la vista calendario dei prossimi 14 giorni (la vista calendario espande le ricorrenze in singole occorrenze, ed è questo che serve) e produce l'elenco degli impegni.
2. L'elenco arriva a Varde con `POST /ingresso/calendario`. Fabrizio ha scelto lo script sul Mac (30 novembre 2026); le due possibilità erano:
   - direttamente dal flusso, con un'azione HTTP che porta le intestazioni del service token di Cloudflare Access (richiede una licenza Power Automate premium);
   - dal Mac: il flusso scrive un file `calendario.json` nella cartella sincronizzata, e uno script locale ogni 15 minuti lo manda a Varde con il token di `~/Varde-accesso`.

In entrambi i casi Varde riceve lo stesso corpo e non sa da dove arriva.

## `POST /ingresso/calendario`

Accesso: service token, come le altre rotte di ingresso (Coolify taglia il prefisso `/api`, la rotta Fastify sta a `/ingresso/calendario`).

Corpo:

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

- `id`: l'id dell'occorrenza come lo dà Outlook (ogni occorrenza di una ricorrente ha il suo).
- `inizio` e `fine`: ISO 8601 con fuso. Varde ragiona in `Europe/Rome`, come per tutte le regole.
- `stato`: `occupato`, `provvisorio`, `fuori_sede`, `altrove`, `libero` (dal campo «mostra come» di Outlook: busy, tentative, oof, workingElsewhere, free).
- `oggetto`, `luogo`, `organizzatore` (indirizzo email), `categorie` (le categorie di Outlook, elenco di testi): facoltativi.

Regole:

- **Il corpo è una fotografia della finestra `dal`–`al`**: dopo la chiamata, gli impegni di Varde che cadono in quella finestra sono esattamente quelli ricevuti. Un impegno spostato in Outlook si sposta, uno cancellato sparisce. Gli impegni fuori dalla finestra non si toccano.
- Si scartano in ingresso gli impegni `annullato: true` e quelli con stato `libero`.
- La chiamata è idempotente: la stessa fotografia mandata due volte non cambia nulla.
- Gli impegni passati da più di 30 giorni si cancellano (lo fa il job notturno esistente).
- Una fotografia vuota (`eventi: []`) con finestra valida è legittima: vuol dire nessun impegno.
- Una fotografia più vecchia dell'ultima ricevuta (`generato` precedente) si scarta, per non tornare indietro se due invii si incrociano.
- Risposta: `{"esito":"ok","impegni":N,"generato":"…"}`, dove N serve solo a chi chiama per controllare l'invio.

Va documentata in `docs/api-ingresso.md` con un esempio `curl`, come le altre.

## Modello dei dati

Tabella nuova `impegni_calendario` (migrazione additiva): `id` (dell'occorrenza, chiave con `fonte`), `fonte`, `inizio`, `fine`, `tutto_il_giorno`, `oggetto`, `luogo`, `stato`, `organizzatore`, `aggiornato`.

Più un record dello stato della sincronizzazione per fonte: `generato` dell'ultima fotografia e momento in cui è arrivata.

Il **contesto** di un impegno lo decide Varde all'ingresso: `personale` se fra le categorie c'è «Personale» (senza distinguere maiuscole), altrimenti `lavoro`. Fabrizio marca in Outlook con la categoria Personale gli impegni personali. Colonna `contesto` sulla tabella. Gli impegni non sono attività: non hanno scheda, non entrano in Oggi, Inbox, ricerca o revisione settimanale, e non si rinviano.

## Vista Agenda

### Dove sta
Oggi, Domani e Settimana hanno, a sinistra del selettore Oggi | Domani | Settimana, un secondo selettore **Elenco | Agenda**. Elenco è la vista di adesso, invariata. Varde ricorda l'ultima scelta per ciascuna delle tre viste, sul dispositivo (come il contesto). Su iPhone la vista Agenda c'è per Oggi e Domani; per la Settimana su iPhone resta l'Elenco.

### Un solo calendario per Lavoro e Personale
La vista Agenda è unica per i due contesti. Accanto a Elenco | Agenda c'è un terzo selettore **Lavoro | Personale | Entrambi**, che vale solo in vista Agenda:

- all'apertura parte dal contesto in cui si è (Lavoro o Personale); dopo, Varde ricorda la scelta sul dispositivo;
- filtra insieme le attività di Varde e gli impegni di Outlook, per contesto;
- con Entrambi le cose personali hanno il colore caldo (impegni di Outlook personali con fondo caldo, attività personali con la sigla P accanto al titolo); il sottotitolo della pagina dice «Lavoro e Personale»;
- con Personale o Entrambi sabato e domenica hanno la stessa larghezza degli altri giorni; solo con Lavoro restano stretti;
- le fasce libere contano **tutto**, anche quello che il selettore nasconde: un impegno personale occupa anche la vista Lavoro;
- nel fine settimana e nei festivi (dal calendario dei festivi che Varde ha già) non si calcolano fasce libere e non c'è il fondo tratteggiato fuori orario; la testata del giorno festivo porta il nome della festa; gli impegni di quel giorno si vedono lo stesso.

### Orario delle attività
Un'attività può avere, oltre alla data, un **orario**: ora di inizio e durata in minuti. Migrazione additiva su `attivita`: `ora` (time, facoltativa) e `durata_min` (intero, facoltativo, predefinito 30 quando c'è l'ora). L'ora ha senso solo con la data: togliere la data toglie anche l'ora. Il rinvio notturno sposta la data e **toglie l'ora** (l'orario di ieri non vale per oggi). Una ricorrente genera le occorrenze senza ora.

Nella finestra di un'attività e nella Nuova attività l'orario si imposta con un campo ora facoltativo accanto alla data; la durata compare solo quando c'è l'ora. Nelle viste a elenco l'ora, se c'è, si mostra prima del titolo («14:00 · Inviare PO firmato»), e le attività di un giorno con l'ora stanno in ordine di ora prima di quelle senza ora, dentro l'ordinamento per urgenza esistente.

### Oggi e Domani in vista Agenda
- A sinistra la **griglia del giorno** dalle 8 alle 19, a passi di mezz'ora; fuori dall'orario di lavoro il fondo è tratteggiato. Linea rossa sull'ora attuale, solo in Oggi.
- Le attività con l'ora sono blocchi bianchi con il bordo sinistro del colore dell'Area, la casella per completarle, ora, titolo, e la scheda se il blocco è abbastanza alto.
- Sopra la griglia la riga **Libero** con le fasce libere del giorno (vedi Fasce libere) e, a destra, lo stato del calendario di Outlook.
- A destra il riquadro **Da collocare**: le attività del giorno senza ora, con le loro etichette (rinviata N volte, sollecito). Sotto, il riquadro In attesa della vista Elenco resta com'è.

### Settimana in vista Agenda
- Stessa struttura della Settimana di adesso: sette giorni da oggi, sabato e domenica stretti, il riquadro «Prossime azioni senza data» sotto la griglia.
- Sotto le intestazioni dei giorni una fascia **Senza orario** con le attività del giorno senza ora, come piccole schede.
- Sotto, la griglia oraria per tutti i giorni.

### Spostare, collocare, allungare
- Trascinare un'attività da Da collocare (o dalla fascia Senza orario) nella griglia le dà l'ora del punto in cui cade, a passi di 15 minuti, e durata 30 minuti.
- Trascinare un'attività che ha già l'ora la sposta a un altro orario, a passi di 15 minuti, con la stessa durata; l'ora sul blocco si aggiorna mentre si trascina. Nella Settimana il trascinamento di lato la sposta in un altro giorno (cambia la data, tiene l'ora).
- Tirare il bordo in basso cambia la durata, a passi di 15 minuti, minimo 15.
- Trascinare un'attività con l'ora su Da collocare (o sulla fascia Senza orario) toglie l'ora e lascia la data.
- Fra due attività che si sovrappongono la seconda si affianca alla prima.
- Su iPhone il trascinamento parte con una pressione lunga; in alternativa l'ora si imposta dalla finestra dell'attività.
- Ogni spostamento passa dalla stessa API che oggi cambia la data (`PATCH /attivita/:id` con `data`, `ora`, `durataMin`), senza rotte nuove.

### Impegni di Outlook nella vista Agenda
Secondo il selettore Lavoro | Personale | Entrambi:

- ogni impegno è un **blocco grigio di sola lettura** nella sua fascia oraria, con orario e oggetto e un piccolo segno di Outlook nell'angolo; un impegno di 15–20 minuti sta su una riga sola («9:15 Stand up meeting - Sprint 1A»);
- `provvisorio` (compresi gli inviti senza risposta): fondo più chiaro e bordo tratteggiato. Conta comunque come occupato;
- `fuori_sede` e `altrove`: blocco con un'etichetta breve («fuori sede», «altrove»);
- impegni di tutto il giorno: in una fascia sopra la griglia;
- impegni sovrapposti fra loro si affiancano, come in Outlook;
- un clic sul blocco apre un riquadro con oggetto, giorno e orario, luogo, organizzatore, stato («provvisorio · non hai ancora risposto»), gli altri impegni nello stesso orario se ce ne sono, e la riga «In sola lettura. Si accetta, si sposta o si cancella in Outlook; Varde lo vede al giro successivo, entro 15 minuti.». Nessun comando di modifica;
- l'**organizzatore** arriva come indirizzo email: se l'indirizzo è di una persona nota a Varde (gli indirizzi delle persone si imparano già dalla posta) si mostra il nome, altrimenti l'indirizzo; se l'organizzatore è Fabrizio, «tu»;
- le attività stanno sopra gli impegni. Un'attività che si sovrappone a un impegno si sposta a destra quel tanto che lascia leggere l'impegno sotto, ha il bordo arancio e la riga «si sovrappone a «Status Update Review»». Varde non sposta niente da solo: trascinandola su una fascia occupata la colloca lo stesso;
- le riunioni di Varde (resoconti e minute) non compaiono nella griglia: la griglia mostra il futuro dal calendario, le riunioni di Varde sono il passato.

Colori, bordi e tratteggi con i token di `design.md`, nessun colore scritto a mano, in tema chiaro e scuro.

## Fasce libere

Nel dominio (`packages/dominio`) una funzione pura che, dati gli impegni di un giorno, l'orario di lavoro e le attività già collocate, restituisce le fasce libere di almeno 30 minuti. La vista Agenda le mostra in due modi: nella griglia come fasce con fondo chiaro e bordo tratteggiato e la scritta «libero 13:00–14:00»; sopra la griglia di Oggi e Domani come riga «Libero» con le stesse fasce. Test con date fisse e fuso `Europe/Rome`: impegni sovrapposti, impegni a cavallo di mezzanotte, tutto il giorno, provvisori (contano come occupati), giorno senza impegni.

L'orario di lavoro si imposta in Impostazioni (predefinito 9:00–18:00). Fuori orario la griglia resta visibile ma non si calcolano fasce libere.

## Calendario non aggiornato

Lo stato normale è una riga grigia in alto a destra, «Outlook · aggiornato alle 11:15». Se l'ultima fotografia è arrivata da più di 2 ore, la riga diventa un avviso su fondo ambra: «Calendario di Outlook aggiornato alle 18:40 di ieri. Gli impegni potrebbero essere cambiati.». Gli impegni restano visibili. Se non è mai arrivata nessuna fotografia, la riga dice «Calendario di Outlook non collegato» e nient'altro.

Lo stato si legge anche da `GET /ingresso/stato`, che aggiunge `calendario: {generato, ricevuto}`, così il giro di Claude può controllarlo.

## Documenti da aggiornare

- `docs/analisi-funzionale.md`: una sezione «Impegni del calendario» con le regole di questa specifica.
- `docs/design-tecnico.md`: tabella, rotta, funzione delle fasce libere.
- `docs/api-ingresso.md`: la rotta nuova e il campo `calendario` di `/ingresso/stato`.
- Note di versione in `noteVersioni.ts`, scritte per chi usa l'app.

## Criteri di accettazione

1. Il selettore Elenco | Agenda compare in Oggi, Domani e Settimana, e Varde ricorda la scelta per ciascuna vista.
1. Il selettore Lavoro | Personale | Entrambi filtra attività e impegni; un impegno con categoria «Personale» è personale; le fasce libere non cambiano cambiando filtro; nel fine settimana e nei festivi non ci sono fasce libere.
1. Un'attività trascinata da Da collocare prende l'ora del punto di rilascio (passi di 15 minuti) e durata 30; trascinata di nuovo cambia ora; nella Settimana cambia anche giorno; il bordo in basso cambia la durata; riportata in Da collocare perde l'ora e tiene la data.
1. Il rinvio notturno toglie l'ora alle attività che sposta; le occorrenze delle ricorrenti nascono senza ora.
1. Una fotografia con tre impegni crea tre blocchi nella vista agenda dei giorni giusti, all'ora di Roma.
2. Una seconda fotografia senza uno dei tre lo fa sparire; con un orario diverso lo sposta.
3. Impegni annullati e liberi non compaiono.
4. Una fotografia con `generato` più vecchio dell'ultima è scartata e lo dice nella risposta.
5. Gli impegni non compaiono in Oggi, Inbox, ricerca, Personale.
6. Un'attività collocata sopra un impegno mostra il conflitto e non viene spostata.
7. Con l'ultima fotografia più vecchia di 2 ore compare la riga di avviso.
8. Test del dominio per le fasce libere e per il rinvio che toglie l'ora; test di montaggio della vista Agenda di Oggi e della Settimana, con impegni e attività.
9. Con Postgres acceso i test dell'API girano tutti, nessuno saltato.

## Decisioni del 30 novembre 2026

- Il calendario di Outlook entra in Varde in sola lettura, oggetto compreso. Fabrizio: Varde è protetto dall'accesso a due fattori di Cloudflare, gli impegni non escono da lì.
- Varde non scrive mai sul calendario.
- Finestra di 14 giorni, aggiornamento ogni 15 minuti.
- Flusso Power Automate «Calendario verso Varde» creato e verificato il 1° dicembre 2026: il file arriva e lo script lo legge.
- Trasporto: script sul Mac (`~/Varde-accesso/calendario-varde.sh`, avviato da launchd ogni 15 minuti), che legge `OneDrive › Email › calendario.json` e manda la fotografia. Gli impegni si aggiornano solo a Mac acceso; con il Mac spento vale la riga «Calendario di Outlook aggiornato alle…».

## Decisioni del 1° dicembre 2026

- Mockup approvato da Fabrizio, con lo spostamento delle attività a un altro orario e a un altro giorno (suo commento sul mockup).
- La vista Agenda è un secondo modo di vedere Oggi, Domani e Settimana, con il selettore Elenco | Agenda.
- Un solo calendario per lavoro e personale, con il selettore Lavoro | Personale | Entrambi (Fabrizio). Un impegno di Outlook è personale se ha la categoria Personale.

## Punti da verificare con Fabrizio


- L'orario di lavoro predefinito.
