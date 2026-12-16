# Design di Varde

Direzione visiva e regole di comportamento dell'interfaccia. Vale per `apps/web`. Chi lavora sul
front-end lo legge **prima** di scrivere CSS, stili inline o una schermata nuova.

Il documento riprende `../Gantt-planner/design.md` (Fjorden) e lo adatta. Il riferimento visivo resta
la bozza approvata in `docs/bozza-interfaccia/`. La bozza decide impaginazione, testi, comandi e
densità. Questo documento decide token, temi e comportamenti. Le poche differenze dalla bozza sono
elencate in §14, ognuna con la sua ragione.

---

## 1. Prodotto

Varde è l'app personale di Fabrizio per le cose da fare. Ha un solo utente e si usa da due posti:
il Mac, come app nel Dock, e l'iPhone, come web app fissata nella schermata Home da Safari.

Sul Mac è uno strumento denso, come Fjorden. La densità è una funzionalità: ogni pixel d'aria in più
è una riga in meno sullo schermo. Sull'iPhone comanda il pollice. Le aree di tocco sono di almeno
44 px e il testo base sale a 15 px (§8).

## 2. Voce

Sobria e operativa. L'interfaccia mostra le cose da fare e non le commenta. Niente emoji, niente
punti esclamativi, nessuna animazione che non spieghi un cambiamento di stato.

Le regole di scrittura di `CLAUDE.md` valgono anche per i testi dell'interfaccia:

- i titoli nominano l'argomento, senza slogan, senza domande e senza articolo iniziale;
- negli incisi si usano virgole o parentesi, mai il trattino lungo;
- negli intervalli si usa il trattino medio (8:30–20:00, lun–ven).

## 3. Tipografia

**Plus Jakarta Sans**, self-hosted con `@fontsource` (pesi 400, 500, 600, 700, 800). I file del
carattere viaggiano con l'app: niente Google Fonts. Non sostituirla con Inter o con un font di
sistema.

La scala ha **6 gradini**. Nessun valore fuori scala e niente mezzi pixel.

| Token | Mac | iPhone | Uso |
|---|---|---|---|
| `--t-micro` | 10 | 10 | glifi minimi (il triangolo delle Aree), etichetta «in uso» |
| `--t-piccolo` | 11 | 11 | badge, meta delle righe, intestazioni di sezione, conteggi, voci della barra in basso |
| `--t-compatto` | 12 | 12 | pulsanti, riga sotto il titolo della vista, celle di tabella, interruttore del contesto sul Mac |
| `--t-base` | 13 | **15** | corpo, titoli delle righe, voci di navigazione |
| `--t-titolo` | 16 | 16 | marchio, titoli delle finestre |
| `--t-cifra` | 24 | 24 | titolo della vista |

Sull'iPhone cambia un solo valore: `--t-base` passa da 13 a 15 px, in una `@media` in fondo a
`styles.css`. Gli elementi a 13 px sul Mac salgono quindi a 15 sull'iPhone.

`font-variant-numeric: tabular-nums` è impostato su tutto il corpo, come nella bozza: date, conteggi
e avanzamenti ("2/6") restano incolonnati.

Pesi: 400 per il corpo, 500 per i titoli delle righe e i pulsanti, 600 per l'enfasi e per la voce
attiva, 700 per titoli e intestazioni, 800 solo per il marchio.

## 4. Colore

### Accento

L'accento è **teal** (`--accento: #0c857a`), lo stesso di Fjorden. È l'unico colore d'accento. Non
si introduce un secondo accento, e in particolare non indaco, viola o gradienti azzurri.

Sul fondo `--accento-tenue` il testo usa `--accento-forte`, perché l'accento pieno lì resta sotto
soglia.

### Regola dei token

**Nessun colore scritto a mano nelle regole CSS e negli stili inline.** Ogni colore passa da un
token definito in uno dei due blocchi in cima a `styles.css`. Un token si chiama per ciò che
significa (`--allarme-testo`, `--corso-fondo`), non per com'è fatto (`--rosso`).

Le eccezioni sono tre:

1. i **colori delle schede**, che sono dati dell'utente (`TAVOLOZZA` in `ui/coloriDato.ts`);
2. i colori dell'**icona dell'app**, disegnata da `scripts/genera-icone.mjs`;
3. `theme_color` e `background_color` nel manifest, che non è CSS.

`npm run gesti` fallisce se trova un colore esadecimale in un componente o un colore scritto a mano
nel CSS fuori dai token.

### Superfici e testo

| Token | Significato |
|---|---|
| `--fondo` | fondo della vista |
| `--superficie` | sezioni, card, righe, pulsanti |
| `--superficie-alt` | riquadro «dove eri rimasto», richiesta riportata della mail, righe di gruppo della tabella |
| `--fondo-testata` | intestazione delle sezioni e delle tabelle |
| `--chip-fondo` | chip della scheda sulle righe |
| `--linea` / `--linea-soft` / `--linea-forte` | bordi dei contenitori / separatori fra le righe / bordo di ciò che galleggia |
| `--riga-evidenza` | riga sotto il cursore |
| `--testo` / `--testo-soffuso` | testo principale / meta, date, intestazioni |

### Badge

I badge della bozza hanno cinque significati. Ognuno è una coppia di token, fondo tenue più testo.
Il badge porta sempre una parola: **il colore non è mai l'unico veicolo**.

| Significato | Token | Esempi nella bozza |
|---|---|---|
| scaduto | `--allarme-tenue`, `--allarme-testo` | «scaduta sab 14 nov», titolo di sezione «Scaduto» |
| attenzione | `--avviso-tenue`, `--avviso-testo` | «scade ven 20 nov», «rinviata 4 volte», «ferma da 3 giorni», «nessuna risposta da 6 giorni», «da ieri» |
| arrivato o fatto | `--positivo-tenue`, `--positivo-testo` | «risposta arrivata», «fatta» |
| tipo o regola | `--info-tenue`, `--info-testo` | «da rispondere», «ogni lunedì» |
| in corso | `--accento-tenue`, `--accento-forte` | «prossima azione», «da fare» |

### Altri significati

| Token | Dove |
|---|---|
| `--filtro-acceso`, `--filtro-acceso-testo` | filtro o raggruppamento acceso (Tutte, Per persona): inchiostro, non teal (§9) |
| `--oggi-fondo`, `--oggi-testo` | il giorno di oggi nel calendario di «Scegli giorno…» |
| `--sollecito-tenue`, `--sollecito-testo`, `--sollecito-linea` | il sollecito nella Settimana: etichetta viola «sollecito · Persona» e bordo tratteggiato della card (riga 47 del §14) |
| `--nuova`, `--nuova-hover`, `--nuova-testo`, `--nuova-bottone`, `--ombra-nuova` | il pulsante + e «Aggiungi» della finestra Nuova attività: un verde voluto, diverso dal teal (riga 46 del §14) |
| `--colonna-fondo`, `--colonna-non-lavorativa` | le colonne della Settimana; più scure quelle dei giorni non lavorativi |
| `--riunione-fondo`, `--riunione-linea` | il gruppo «Dalla riunione» dell'Inbox e il riquadro «Riunioni nuove» di Oggi: un velo teal sulla testata e un bordo teal chiaro (0.10.0) |
| `--prossima-fondo` | la riga della prossima azione nella vista Scheda |
| `--avviso-linea` | il bordo della card di una scheda ferma |
| `--conteggio-urgente` | il conteggio dell'Inbox nella barra laterale |
| `--negativo` | il testo dei comandi che cancellano |
| `--bottone-primario`, `--bottone-distruttivo` | alias: il pulsante primario e il primario della conferma che cancella |

### Numeri e badge nelle righe

- «rinviata N volte» compare da 2 rinvii in su, in ambra.
- Nella colonna Rinvii di Tutte le attività il numero compare da 1 e diventa un badge ambra da 3.
- La scadenza in una riga dice «scaduta sab 14 nov» in rosso, «scade ven 20 nov» in ambra se è
  entro la soglia (3 giorni, oggi compreso), «scade lun 30 nov» senza badge se è più lontana. In
  una cella di tabella c'è solo la data, con lo stesso colore.

### Barra laterale

La barra laterale è **scura in entrambi i temi**. I suoi token (`--superficie-scura`, `--marchio`,
`--su-scuro-*`, `--seg-scuro-*`) stanno nel blocco chiaro e il blocco scuro non li tocca.

### Colori delle schede

Ogni scheda ha un colore scelto da Fabrizio dalla `TAVOLOZZA` (in `packages/dominio/src/colori.ts`,
ripresa da `ui/coloriDato.ts`). Dalla 0.10.1 anche ogni Area ha il suo colore, dalla stessa tavolozza:
compare come barra da 4 px a sinistra delle righe della pagina Riunioni e come pallino da 8 px nei
suoi pulsanti e riquadri. Dal 1° dicembre 2026 i colori sono 32, per tinta, otto per riga (quattro
sull'iPhone, con tasselli alti 44 px): ci sono ancora i 12 di prima, e in più giallo, celeste, rosa,
lilla e altri colori comuni chiesti da Fabrizio. I colori chiari, sul bianco del tema chiaro, hanno
meno contrasto: restano riconoscibili per la tinta, e la scelta è di Fabrizio. Il colore compare come pallino da 10 px nella barra laterale, come barra
da 4 px a sinistra della card In corso e come quadratino da 8 px nel chip della scheda. È un dato:
non cambia col tema e non si usa per altro.

### Contrasto

Testo su fondo: **almeno 4,5:1** (WCAG AA), anche per il testo soffuso e per i badge. Non si giudica
a occhio:

```bash
npm run contrasto
```

Lo script legge i token da `styles.css`, compone i colori translucidi sul loro fondo reale e
verifica ogni coppia in entrambi i temi. Esce con 1 se una scende sotto soglia. **Se aggiungi una
coppia testo/fondo, aggiungila anche lì.**

## 5. Misure, raggi, ombre

Le misure dei componenti sono quelle della bozza, e si scrivono esplicite nella regola del
componente. Sono dimensioni strutturali, come in Fjorden la larghezza della sidebar:

| Componente | Misura |
|---|---|
| barra laterale | larga quanto la riga più lunga fra quelle aperte, da 248 px a 400 px e al massimo un terzo della finestra; padding 16 px 10 px, 16 px fra i blocchi |
| vista sul Mac | padding 20 px 28 px 32 px, 18 px fra i blocchi |
| voce di navigazione | padding 7 px 10 px |
| riga di una sezione | padding 9 px 14 px (sull'iPhone 12 px, altezza minima 56 px) |
| intestazione di sezione | padding 9 px 14 px |
| pulsante | padding 5 px 10 px |
| barra in basso | 8 px sopra, 44 px di voci, 26 px sotto (o l'area dell'indicatore Home, se è più alta) |
| albero della barra laterale | righe con padding 6 px 10 px; ogni livello rientra di 18 px (20 px in Altro); posto della freccia di 28 px (44 px in Altro) anche nelle righe senza freccia; freccia di 12 px che ruota quando il gruppo si apre; segni in un riquadro di 14 px; pallino dell'attività rotondo da 9 px |
| aggiunta rapida | padding 8 px 12 px |
| testata della scheda | pallino 14 px, barra di avanzamento 220 × 6 px (120 sull'iPhone) |
| colonne della scheda | passi `flex: 999 1 520px`, dettaglio `flex: 1 1 320px`, 18 px fra le due |
| «Scegli giorno…» | 300 px (sull'iPhone tutta la larghezza meno 16), padding 12 px |
| pulsante + | 60 px, verde, a 32 px dai bordi sul Mac; sull'iPhone a 18 px dal bordo destro e sopra la barra in basso |
| pannello di Oggi e Domani | 300–380 px, 18 px dalla colonna principale; sotto i 1100 px scende sotto |
| colonne della Settimana | almeno 150 px, 75 px quelle strette (metà larghezza); 10 px fra le colonne, card con padding 9 px 10 px |

Fra blocchi che la bozza non misura si usa la scala `--s1`…`--s7` (2, 4, 6, 8, 12, 16, 24 px).

Raggi:

| Token | px | Uso |
|---|---|---|
| `--r-micro` | 2 | quadratino del colore nel chip |
| `--r-sm` | 6 | voci di navigazione, chip, voce dell'interruttore |
| `--r-md` | 8 | pulsanti, campi, aggiunta rapida, riquadri interni |
| `--r-lg` | 12 | sezioni, card, finestre |
| `--r-pill` | 999 | badge, filtri, pulsante + |

Ombre: quattro, ciascuna con il suo posto. `--ombra` per le superfici, `--ombra-galleggiante` per il
riquadro di «Scegli giorno…», `--ombra-modale` per le finestre, `--ombra-tasto` per il pulsante + e
la notifica sull'iPhone. La gerarchia si fa con le linee, non con altre ombre.

## 6. Temi

Due temi, stessi token: **chiaro** e **scuro**. I valori del tema scuro stanno in **un solo
blocco**, `:root[data-tema="scuro"]`. Non si duplicano dentro una `@media (prefers-color-scheme)`.

L'attributo `data-tema` è sempre presente sulla radice. Lo imposta `index.html` prima del primo
disegno, così in scuro non c'è il lampo bianco, e poi lo aggiorna `ui/tema.ts`. Per ora il tema
**segue quello del sistema**, anche ad app aperta. La scelta manuale arriverà con le Impostazioni.

`color-scheme` è dichiarato sulla radice: così barre di scorrimento e controlli nativi seguono il
tema.

## 7. Stati interattivi

- **Riga sotto il cursore**: `--riga-evidenza`.
- **Pulsante sotto il cursore**: bordo e testo in accento.
- **Focus**: sempre visibile. Nei pulsanti è bordo in accento più anello `--accento-tenue`. Non si
  toglie mai l'outline senza sostituirlo.
- **Voce accesa di un interruttore**: non reagisce al passaggio del mouse, perché suggerirebbe che
  cliccandola succeda qualcosa.
- **Disabilitato**: opacità 0,45. Il primario non ha uno stato disabilitato: si preme sempre, e
  compaiono gli errori accanto ai campi, con il fuoco sul primo.
- **Campo in errore**: bordo in `--negativo` **e** messaggio a 11 px sotto il campo, in uno spazio
  riservato nel layout, così la comparsa non sposta i campi sotto.

Transizioni: 120 ms su colore, bordo e ombra. Mai su larghezza, altezza o posizione.

## 8. iPhone

L'impaginazione del telefono vale **sotto i 700 px** di larghezza. La decide il CSS, non il codice:
una finestra stretta sul Mac si comporta come il telefono.

- **Aree di tocco di almeno 44 px**: interruttore del contesto, voci della barra in basso, ✕ delle
  finestre, numero di versione. Le righe sono alte almeno 56 px.
- **Testo base a 15 px** (§3).
- **In cima** l'interruttore Lavoro / Personale, poi la testata della vista. Scorre solo il corpo
  della vista: interruttore, testata e barra in basso restano fermi.
- **Barra in basso**: Oggi, In corso, Inbox, In attesa, Altro, con le icone della bozza. La voce
  attiva è in `--accento-forte` e in grassetto. Sotto le voci resta libera l'area dell'indicatore
  Home (`env(safe-area-inset-bottom)`, con `viewport-fit=cover`).
- **Altro** elenca le viste che non stanno nella barra in basso. In fondo c'è il numero di versione.
- Niente che dipenda dal passaggio del mouse: sul telefono non esiste.
- Le finestre prendono tutta la larghezza, con 8 px di margine.

## 9. Comandi

Due livelli di enfasi e un terzo ruolo, come in Fjorden.

| Forma | Cosa | Esempi |
|---|---|---|
| **primario** | pieno, `--bottone-primario`. Uno per superficie | «Crea l'attività» in Inbox, «Chiudi» nel dettaglio, «Elimina la scheda» (rosso) |
| **normale** | contornato | «Domani», «Scegli giorno…», «Sollecitato», «Riduci» |
| **comando testuale** | testo teal a 11 px, senza cornice, dentro una card | «Aggiorna» |

**Filtri e raggruppamenti** («Tutte», «Clienti», «Per persona») sono pillole. Quella accesa è in
inchiostro (`--filtro-acceso`), non in teal, come nella bozza. In Fjorden invece la voce accesa
dell'interruttore è teal. In Varde il teal pieno resta al primario e all'interruttore del contesto.

**Voce attiva della barra laterale**: fondo bianco al 12 % e testo bianco in grassetto, non il teal
pieno di Fjorden. È quello che fa la bozza.

**La ✕ chiude, non cancella.** «Elimina» si scrive sempre a parole. **Ogni cancellazione di un
dato salvato chiede conferma**, in una finestra S che dice cosa si perde, con i numeri: «Si
cancellano la scheda «Offerta Nimbo» e i suoi 6 task.», non «Sei sicuro?». Il rosso pieno compare solo lì, sul
primario della conferma. Il comando che cancella ha il testo in `--negativo`, sempre, non solo al
passaggio del mouse.

**Niente dialoghi nativi** (`alert`, `confirm`, `prompt`):

- un errore va accanto al suo campo (`Campo`);
- una conferma va in una finestra che dice cosa si perde (`useConferma`);
- una richiesta di valori va in una finestra con i campi del tipo giusto (`useRichiesta`).

I tre componenti si riprendono da Fjorden quando serve la prima volta (Fase 1). I test di montaggio
falliscono se un componente chiama un dialogo nativo, e `npm run gesti` li cerca nel codice.

**Pulsanti di sola icona**: solo la ✕ delle finestre e il pulsante + dell'iPhone. Le voci della
barra in basso hanno l'icona **e** la parola.

## 10. Finestre e riquadri

Le finestre si costruiscono **solo** con `ui/comuni/Finestra.tsx`, ripreso da Fjorden.

```
.overlay                     velo, chiude al clic
  └ .modale[.f-s|.f-m|.f-l]
      ├ .modale-header (fisso)   titolo + dati identificativi + ✕
      ├ .modale-body   (scorre)  l'unico contenitore che scorre
      └ .modale-piede  (fisso)   [Elimina] ····· [Annulla] [Primario]
```

| Formato | Larghezza | Quando |
|---|---|---|
| **S** | 420 px | da 1 a 3 campi, o solo testo. Tutte le conferme |
| **M** | 720 px | un form su una o due colonne. È il predefinito |
| **L** | 1100 px | il contenuto include un elenco o un sotto-form (lo storico delle versioni) |

Le azioni stanno nel piede, mai nel corpo. Nel piede non c'è «Chiudi»: si esce con la ✕, con Esc o
con il velo. Se c'è qualcosa da perdere, i tre chiedono conferma. Esc chiude solo la finestra più
interna. Al massimo due livelli di annidamento.

**«Scegli giorno…» non è una finestra.** È un riquadro ancorato al pulsante, con bordo
`--linea-forte` e `--ombra-galleggiante`. Nella bozza è disegnato dentro l'elenco solo per mostrarlo.
Si disegna in un portale con posizione fissa, perché le sezioni hanno `overflow: hidden` e lo
taglierebbero. Sta sotto il pulsante se c'è posto, altrimenti sopra. Si chiude con Esc, con un clic
fuori e quando la vista scorre, perché resterebbe staccato dal pulsante.

**Il dettaglio di un'attività** è una finestra M dappertutto, tranne nella vista Scheda, dove è la
colonna di destra. I campi si salvano da soli uscendo dal campo: sono pochi e si cambiano uno alla
volta. I comandi stanno nel piede: «Scarta» a sinistra, in `--negativo`, poi «Metti in Prima di
tutto» e «Segna come fatta», il primario.

## 11. Scorrimento

Il documento non scorre (`html, body { overflow: hidden }`). Sul Mac scorre la vista, testata
compresa, come nella bozza. Sull'iPhone la testata resta ferma e scorre il corpo.

Le altezze non si calcolano a mano. Nessun `calc(100vh − n)` e nessun `NNvh`: l'altezza viene dalla
catena flex, con `min-height: 0` su ogni anello. L'unica altezza dichiarata è `--finestra-h-max`,
perché il velo delle finestre non partecipa alla catena.

## 12. Marchio e icona

Il nome è **Varde**. La varde è il mucchio di pietre che segna il sentiero in montagna: da una si
vede la successiva. Il marchio è una tessera teal con tre pietre bianche impilate.

- Nella barra laterale: tessera da 22 px (`ui/guscio/Marchio.tsx`) e il nome a 16 px, peso 800,
  in `--marchio`.
- Le icone dell'app si generano con `npm run icone` dalla stessa geometria. Se cambia la geometria,
  si cambia in entrambi i posti.

| File | Dove | Forma |
|---|---|---|
| `icone/apple-touch-icon.png` (180) | schermata Home dell'iPhone, Dock di Safari | quadrata e piena: gli angoli li arrotonda il sistema |
| `icone/icona-192.png`, `icona-512.png` | manifest, `any` | tessera con gli angoli e il margine delle icone del Mac |
| `icone/icona-maskable-512.png` | manifest, `maskable` | piena: le pietre stanno nella zona sicura |
| `favicon.svg`, `icone/favicon-32.png` | scheda del browser | tessera con gli angoli |

## 13. Da non fare

- Un secondo colore d'accento, o indaco e viola come colore informativo.
- Colori esadecimali nelle regole CSS o negli stili inline, invece dei token.
- Font fuori dai 6 gradini, o mezzi pixel.
- Informazione portata dal solo colore.
- Aria in più a spese della densità, sul Mac.
- Aree di tocco sotto i 44 px, sull'iPhone.
- Animazioni decorative, o transizioni su posizione e dimensione.
- Ombre nuove per creare gerarchia.
- Dialoghi nativi del browser.
- Altezze calcolate a mano.
- Un glifo (cestino, ✕) su un comando che cancella un dato salvato.

## 14. Differenze dalla bozza, con le ragioni

Questa sezione fa parte delle regole. Una differenza scritta con la sua ragione è una regola. Una
scoperta dopo è un'incoerenza. **Nessun'altra differenza è ammessa senza finire qui.**

| # | Cosa | Bozza | App | Ragione |
|---|---|---|---|---|
| 1 | Interruttore del contesto sull'iPhone | 36 px, testo a 13 px | 44 px, testo base (15 px) | aree di tocco di almeno 44 px (`CLAUDE.md`) |
| 2 | Numero di versione | assente | in fondo alla barra laterale, e in fondo ad Altro sull'iPhone | `CLAUDE.md`: la versione si vede in fondo alla barra laterale |
| 3 | Ordine della barra in basso | `iphone-oggi.html` mette Inbox prima di In corso | Oggi, In corso, Inbox, In attesa, Altro | le due schermate della bozza non sono uguali: vale l'analisi funzionale, che coincide con `iphone-in-corso.html` |
| 4 | Icona di Oggi | due varianti del sole | il sole a otto raggi di `iphone-oggi.html` | una sola icona per una sola vista |
| 5 | Marchio | quadrato teal pieno, «Cose da fare» | tessera con le pietre, «Varde» | nome e icona decisi da Fabrizio il 17 novembre 2026 |
| 6 | Parti che arrivano con le fasi successive | nessuna | tutte le parti della bozza ci sono | dalla 0.7.0 | arrivano con le fasi che portano i dati: un comando che non fa niente è peggio di nessun comando |
| 7 | Clic sul titolo di un'attività | è l'etichetta della casella | apre il dettaglio | il dettaglio è il posto dove si modifica un'attività (analisi funzionale, «Attività»). La casella ha la sua etichetta per i lettori di schermo |
| 8 | Schede nella barra laterale | «In corso» sopra, «Altre attive» per Area, gruppi chiusi | dalla 0.8.2 un solo elenco, «Aree · N»: tutte le Aree nel loro ordine, anche vuote, poi «Senza area», poi Ricorrenti e Chiuse. In ogni Area le schede in corso stanno in cima, in grassetto, poi le attive. Un'Area parte aperta se ha una scheda in corso, le altre chiuse. Il nome di un'Area apre la sua pagina (riga 33), la freccia accanto apre e chiude il gruppo. Il titolo «Aree» apre la vista Aree, la sua freccia apre e chiude l'elenco. Sull'iPhone, in Altro, le righe e le frecce sono alte e larghe 44 px | Fabrizio voleva le Aree nel menu, ognuna con la sua pagina, senza ripetere le schede in due elenchi (20 novembre 2026). Le schede in corso restano in evidenza nella loro Area e nella striscia In corso |
| 9 | Comandi in più | assenti | «Modifica…» e «Chiudi la scheda» nella testata della scheda, il gruppo «Chiuse», «Riapri». Fino alla 0.8.0 c'era anche «Aree…» accanto all'etichetta delle schede: dalla 0.8.1 è la vista Aree (riga 30) | servono a creare, modificare e ritrovare schede e Aree, che la bozza non mostra (analisi funzionale, «Scheda» e «Area») |
| 10 | Aggiunta rapida in Oggi | il campo e il suggerimento «Invio per aggiungere · Tab per scegliere la scheda» | dalla 0.9.0 non c'è più: la sostituisce il pulsante + con la finestra «Nuova attività» (riga 46). Fino alla 0.8 aveva anche la scelta del giorno e della scheda | la specifica del 26 novembre 2026 toglie il campo da Oggi. Il campo resta, con lo stesso aspetto, per «+ Nuova Area…», per l'appunto veloce di Inbox e per «+ Aggiungi un task…» della scheda |
| 11 | Posto libero di Prima di tutto | solo il testo «Trascina qui…» | si può cliccare. Sull'iPhone dice «Scegli un'attività da fare per prima» | trascinare non funziona sull'iPhone né da tastiera (analisi funzionale, «Prima di tutto») |
| 12 | Sezioni di Oggi vuote | la bozza le mostra tutte piene | Scaduto, Solleciti, Ricorrenti e Fatte oggi spariscono se sono vuote. Prima di tutto resta, e dalla 0.9.0 resta anche Da fare oggi, con «Niente da fare oggi…» | una sezione vuota è rumore. Prima di tutto ha il posto libero da offrire, Da fare oggi è il posto dove si trascinano le prossime azioni del pannello |
| 13 | «+» del pulsante | 28 px | dalla 0.9.0 un segno disegnato (SVG, 28 px, tratto 2,4), non un carattere | un segno disegnato non dipende dalla scala del testo, e sta al centro del pulsante tondo |
| 14 | Passi scartati | non mostrati | in fondo alla loro posizione, barrati, con «scartata» | si possono rileggere e riaprire dal dettaglio |
| 15 | Comandi della delega nel dettaglio | «Segna come fatta», «Sposta il sollecito», «Apri la mail» | anche «Delega…» sulle attività non delegate, «Modifica la delega…» e «Ripresa in carico». «Apri la mail» compare quando c'è una mail collegata: dalla 0.8.4 sta nel riquadro «Dalla mail» (riga 37) e non più fra i comandi in fondo | la bozza non mostra dove nasce una delega. «Ripresa in carico» è il comando di In attesa, e serve anche dove si guarda la delega |
| 16 | Riga di un sollecito sull'iPhone | «Marco Bianchi» e il badge «6 giorni» | uguale. Sul Mac la riga dice «delegata a Marco Bianchi il 12 nov · mail» | nessuna differenza dalla bozza: la riga è scritta qui perché le due forme vengono dallo stesso componente |
| 17 | Striscia In corso ridotta | «Riduci» senza mostrare il risultato | la striscia ridotta è la riga di chip delle altre viste, con «Espandi» | è la stessa informazione in forma compatta, già disegnata dalla bozza |
| 18 | Card In corso senza punto di ripresa | non mostrata | «Nessun appunto su dove eri rimasto.» e, al posto di autore e ora, l'avanzamento | la card deve avere la stessa forma anche prima del primo appunto |
| 19 | Comandi della testata della scheda | «Togli da In corso», «Colore», «Salva come modello» | anche «Metti in corso», «Un giorno…» e «Riattiva» (per una scheda in un giorno); dal 1° dicembre 2026 il colore sta nella finestra «Modifica…», con la tavolozza | sono i comandi che cambiano lo stato della scheda (analisi funzionale, «Scheda» e «Un giorno»); il colore Fabrizio lo cercava in «Modifica…» |
| 20 | Viste Un giorno e Revisione settimanale | non disegnate | tabelle e sezioni come Tutte le attività e Oggi, con «Attiva», «Lascia», «Elimina», «Falla oggi», «Dalle una data…» | la bozza le nomina soltanto: usano i componenti delle viste disegnate |
| 21 | Gruppo Ricorrenti nella barra laterale | il gruppo chiuso con il conteggio | aperto mostra le ricorrenti con la regola in parole e, in fondo, «+ Nuova ricorrente» | la bozza non mostra il gruppo aperto. Ogni ricorrente si apre nella sua finestra |
| 22 | «+ Nuova scheda» | titolo, Area, scadenza | se ci sono modelli, sopra c'è «Parti da», che li elenca | «creare da modello» (analisi funzionale, «Modelli») ha bisogno di un punto di partenza, e la nuova scheda è quello naturale |
| 23 | Voci di Inbox tornate da Un giorno | non disegnate | badge «Da riguardare», «Da: Un giorno», comandi «Riattiva», «Lascia in Un giorno», «Scarta» | la stessa card delle mail: cambiano solo i comandi, perché la voce esiste già |
| 24 | «Apri la mail» per Outlook | un pulsante | per una mail del giro, «Copia il percorso della mail». Per una mail mandata con il pulsante di Outlook, sull'iPhone «Apri la mail» apre l'app Outlook e accanto c'è «Apri in Outlook sul web». Sul Mac «Apri la mail» apre Outlook sul web | il browser non apre i file della cartella di iCloud: il percorso copiato si incolla nel Finder. Il link all'app è in `docs/componente-outlook.md` |
| 25 | Voce «Impostazioni» | non c'è nella barra laterale; sull'iPhone sta in Altro | in fondo alle voci della barra laterale, e in Altro | i valori dell'analisi vanno resi modificabili, e la voce deve stare dove la si cerca anche sul Mac |
| 26 | Card dei corsi | nella striscia In corso, in cima alla schermata In corso dell'iPhone | tolta nella 0.9.0, con tutti i corsi | i corsi non servivano (specifica del 26 novembre 2026) |
| 27 | Nota in fondo a Oggi sull'iPhone | «Scorri un'attività verso sinistra per rinviarla a domani o dopodomani» | «Scorri un'attività verso sinistra per rinviarla a domani o a un altro giorno» | lo scorrimento mostra «Domani» e «Scegli giorno…» (analisi funzionale, «iPhone»): il testo dice quello che succede |
| 28 | Tutte le attività, In attesa e Un giorno sull'iPhone | non disegnate | righe che vanno a capo, senza intestazione, con l'etichetta accanto ai valori («sollecito mar 17 nov») | una tabella larga non si legge su 390 px |
| 29 | Banda delle modifiche in coda | non disegnata | banda ambra sotto l'interruttore, con quante modifiche aspettano la rete | la coda offline (Fase 7) deve essere visibile: una modifica che non si vede partire sembra persa |
| 30 | Vista Aree | non disegnata | si apre dal titolo «Aree» dell'elenco della barra laterale e di Altro (nella 0.8.1 era una voce sotto «Tutte le attività»). La vista ha «+ Nuova Area…» come l'aggiunta rapida, poi una sezione per Area con la tabella delle schede (come Tutte le attività) e in testata «Su», «Giù», «Rinomina…», «+ Nuova scheda». Il nome dell'Area apre la sua pagina | Fabrizio non trovava l'elenco delle Aree con le loro schede (20 novembre 2026). Dalla 0.8.2 la voce separata non serve più: l'elenco delle Aree della barra porta già lì |
| 31 | «Trasforma in scheda…» nel dettaglio | assente | sotto la scelta della scheda, nel dettaglio di un'attività aperta | il comando sta dove si decide in quale scheda sta l'attività (analisi funzionale, «Attività») |
| 32 | Pulsante + dell'iPhone | apre l'aggiunta | dalla 0.9.0 è il pulsante + di ogni schermata (riga 46) | un solo modo di aggiungere, uguale su Mac e iPhone |
| 33 | Pagina di un'Area | non disegnata | titolo dell'Area, in testata «Rinomina…» e «+ Nuova scheda». Sotto le sezioni «Schede» (la tabella della vista Aree), «Attività fuori dalle schede» (la tabella di Tutte le attività senza la colonna Scheda) e «Chiuse», le ultime due solo se hanno qualcosa | usa i componenti delle viste già fatte: la pagina è la vista Aree ristretta a un'Area, più quello che di un'Area non si vedeva altrove |
| 34 | Pannello «Invia a Varde» dentro Outlook | non disegnato | marchio e titolo, riquadro «Da:» e «Oggetto:» su `--superficie-alt`, «Tipo» con l'interruttore a due scelte, «Titolo dell'attività», «Richiesta», «Scheda», «Scadenza (facoltativa)», «Invia a Varde» a tutta larghezza; l'esito (verde, o ardesia se la mail c'era già) al posto del pulsante; «Cambia il codice» in fondo | segue `docs/componente-outlook.md`. Usa `styles.css` e i suoi componenti. Le misure le decide il puntatore e non la larghezza: il pannello sul Mac è largo circa 320 px, e con la regola dei 700 px sarebbe «iPhone». Al tocco testo a 15 px e comandi a 44 px |
| 35 | Sezione «Outlook» nelle Impostazioni | non disegnata | testo che spiega il pulsante, stato del codice («Nessun codice generato.» o «Codice attivo, generato …»), il codice appena generato in un campo di sola lettura con «Copia», «Genera codice» o «Genera un codice nuovo…» (con la finestra che dice cosa smette di funzionare) e «Scarica il manifest» | il codice personale si genera e si vede una volta sola (`docs/componente-outlook.md`) |
| 36 | Primo comando delle voci di Inbox | «Accetta» | «Crea l'attività», anche nella finestra «Altra scheda…». Dopo il clic, una riga su `--accento-tenue` sotto l'appunto veloce dice dove è finita l'attività, con «Apri l'attività» e la ✕. La riga resta ferma in cima mentre si scorre. In «Altra scheda…», con la scheda «Nessuna», c'è anche il campo Area | «Accetta» non diceva che cosa succede, e la voce spariva senza dire dove era andata (Fabrizio, 22 novembre 2026). La voce poteva essere in fondo all'Inbox, quindi la riga dell'esito non può scorrere via |
| 37 | Riquadro «Dalla mail» nel dettaglio di un'attività | non disegnato | sotto il titolo: «Dalla mail · Outlook, ricevuta …» in `.sotto`, «Da:» e «Oggetto:», la richiesta fra virgolette basse su `--superficie-alt`, «Apri la mail» e, sull'iPhone, «Apri in Outlook sul web». Gli stessi elementi della voce di Inbox e della risposta arrivata in una delega | senza, nell'attività sparivano la richiesta e la mail da cui era nata (Fabrizio, 22 novembre 2026) |
| 38 | «Apri la mail» sulle voci di Inbox | non disegnato | in alto a destra della voce, sulla riga di fonte, tipo e ora. Solo il primo comando, senza «Apri in Outlook sul web» | i comandi della voce in fondo sono già cinque. La mail si legge prima di decidere |
| 39 | «Attività sciolta» | chip, menu e comando dell'Inbox | la parola non compare più. Un'attività senza scheda mostra il chip dell'Area, se ce l'ha, altrimenti niente. La prima voce dei menu della scheda è «Nessuna» (come per l'Area). Il comando dell'Inbox è «Senza scheda». Il gruppo di In attesa si chiama «Senza scheda» | «Attività sciolta» non diceva niente a Fabrizio (23 novembre 2026) |
| 40 | Piede della finestra del dettaglio | la bozza disegna il dettaglio come colonna della scheda, con «Segna come fatta» primario | nella finestra, in fondo a destra, «Chiudi» primario. «Segna come fatta» diventa un pulsante normale. Accanto al titolo «scheda · Area». Nella colonna della vista Scheda non cambia niente | in basso a destra di una finestra ci si aspetta l'«OK», e lì «Segna come fatta» veniva premuto per abitudine. I campi si salvano uscendo dal campo, quindi «Chiudi» basta |
| 41 | Numeretto sull'interruttore Lavoro/Personale | non disegnato | sul pulsante dell'altro contesto, a cavallo dell'angolo in alto a destra: pillola rossa `--conteggio-urgente` con testo `--conteggio-urgente-testo`, 18 px, `--t-piccolo` in grassetto. Dice le cose da fare oggi in quel contesto. A zero non c'è. Il numero si legge anche nel titolo del pulsante | come i numeretti delle app sull'iPhone (Fabrizio, 23 novembre 2026). Stessi colori del conteggio dell'Inbox, già controllati dal contrasto |
| 42 | Voci di Inbox mandate da Claude | non disegnate | la stessa card delle mail: badge «Claude», «Da:» chi ha chiesto la cosa (o «Claude»), «Oggetto:» da dove viene, la richiesta fra virgolette basse. In alto a destra «Apri il documento» o «Copia il percorso del documento». Nel dettaglio dell'attività il riquadro si intitola «Da Claude» | sono cose da fare trovate in trascrizioni e note: si smistano come le mail, e il documento d'origine resta a portata di mano |
| 43 | «Passo» nella scheda | «Dettaglio · passo 2», «+ Aggiungi un passo…» | «task» dappertutto nella scheda: «Dettaglio · task 2», «+ Aggiungi un task…», «Nessun task aperto» nella striscia, «Task, uno per riga» nelle finestre dei modelli e di «Trasforma in scheda…». La sezione resta «Attività» | Fabrizio chiama così le attività di una scheda (24 novembre 2026) |
| 44 | «Elimina…» nella testata della scheda | assente | ultimo comando della testata, con il testo in `--negativo`. Apre una finestra S «Elimina la scheda» che dice quanti task si cancellano e quanti sono ancora da fare, con «Annulla» e il primario rosso «Elimina la scheda» | è la conferma descritta al §9, con i numeri: la cancellazione non si annulla |
| 45 | Attesa di una risposta | assente | nel dettaglio «Metti in attesa…» prima di «Delega…». Finestra S «Metti in attesa» con «Chi deve rispondere», «Canale» (proposta la mail) e «Sollecito». Poi, al posto della delega: «Chi deve rispondere», «In attesa dal», «Modifica l'attesa…», «Togli dall'attesa». Nella scheda la meta «aspetti la risposta di …» e il badge `info` «in attesa» al posto di «prossima azione» (lo stesso con «delegata» per una delega). In In attesa la colonna «Delegata il» diventa «Dal» e un'attesa ha il badge neutro «aspetti la risposta». La sezione di Oggi e il gruppo di Tutte si chiamano «Solleciti», il filtro «Solo in attesa». La card In corso ha il badge accanto alla prossima azione | Fabrizio scrive la mail e aspetta la risposta: il task non tocca più a lui, ma la scheda non può andare avanti (24 novembre 2026). Sono le regole della delega con le parole giuste |
| 46 | Pulsante + e finestra «Nuova attività» (mockup `nuova-attivita.png`) | tondo, 60 px, verde `#16a34a`, «Aggiungi» verde, finestra di 560 px senza ✕, scheda «Nessuna (attività sciolta)» | il pulsante come nel mockup, con i token `--nuova*`. «Aggiungi» usa il verde più scuro `--nuova-bottone` (`#15803d`): con `#16a34a` il testo bianco si ferma a 3,3:1. La finestra è la `Finestra` comune, formato M (720 px), con la ✕ e il contesto a destra del titolo; sull'iPhone a tutto schermo. La prima voce della scheda è «Nessuna» (riga 39). La pillola accesa di «Quando» è teal, come i pulsanti primari. Con «Delega a» le pillole si spengono e una nota dice quando torna il sollecito | il verde è un'eccezione all'accento unico, voluta da Fabrizio perché il pulsante si stacchi (26 novembre 2026). Il §10 ammette tre larghezze e chiede la ✕. Il contrasto del testo vale per tutti i pulsanti |
| 47 | Oggi, Domani, Settimana (mockup `oggi.png`, `domani.png`, `settimana.png`) | pannello «Deleghe aperte, per data di sollecito», maniglie anche in Domani, «rinviata» da 1, il sollecito in fondo alla colonna, «scade» rosso in Domani | il sottotitolo dice «Deleghe e attese aperte, per data di sollecito», e il pannello ha anche «risposta arrivata» in verde. In Domani le voci del pannello non hanno la maniglia. Nella Settimana «rinviata N volte» da 2, e in ogni colonna: scadute, in scadenza, solleciti, pianificate (come dice il testo della specifica). Nelle righe di Domani la scadenza vicina resta ambra, come in Oggi; nelle card della Settimana è rossa. Le etichette lunghe delle card vanno a capo. Il sollecito è viola (`--sollecito-*`), con il bordo tratteggiato, come chiede la specifica: è un colore nuovo con un significato solo. La nota «Alle 24:00 le attività aperte passano a domani» lascia il posto al selettore. La Settimana non ha la striscia In corso, come nel mockup | dalla 0.8.9 In attesa ha anche le attese. In Domani non si trascina: una maniglia prometterebbe un gesto che non c'è. «rinviata N volte» da 2 è la regola di tutta l'app. Il testo della specifica è più preciso del mockup |

| 48 | Pagina del progetto (bozza `progetti-riunioni.html`, schermata 1) | sopra il titolo «Alfa › Progetto», sotto «Lavoro · 3 schede aperte» | una riga sola sopra il titolo: «Alfa › Progetto · Lavoro · 3 schede aperte», con Alfa cliccabile in `--accento-forte`. I comandi sono «+ Nuova scheda» (primario), «Rinomina…», «Chiudi il progetto». Le Attività fuori dalle schede sono la tabella di Tutte le attività senza la colonna Scheda, come nella pagina dell'Area | la struttura comune delle viste ha una riga sola sopra il titolo. La specifica chiede «i gruppi di urgenza di Tutte le attività», che sono quella tabella |
| 49 | Albero della barra laterale | il progetto con l'icona a riquadro, senza numero; le sue schede rientrate | uguale sul Mac (le schede di un progetto rientrano a 48 px). Sull'iPhone, in Altro, righe e frecce restano di 44 px, e le schede di un progetto rientrano a 64 px | la bozza non disegna l'albero in Altro: vale la regola delle aree di tocco di 44 px (`CLAUDE.md`) |
| 50 | Chip della serie e segno «nuova» | serie su indaco (`#eef2ff`), «nuova» su teal pieno | la serie usa i token `--info-*`, come i badge di tipo e di regola. «nuova» usa `--accento` con `--accento-testo` | il §4 vieta un secondo accento, e in particolare l'indaco. «nuova» è il primario: lo stesso teal dei pulsanti primari |
| 51 | Partecipanti nelle righe delle riunioni | i nomi di battesimo («Lorenzo, Gianni, Donata») | i nomi come stanno nell'elenco delle persone, tre al massimo, poi «+N» | dal nome completo non si ricava il nome di battesimo («Gianni Fabbri») |
| 52 | «senza minuta» nella vista Riunioni | scritto in grigio | niente | la specifica dice «niente se la riunione non ha minuta» |
| 53 | Pagina della riunione sull'iPhone | non disegnata | la testata scorre con la pagina, le tre schede restano in cima e si dividono la larghezza, i comandi sono alti 44 px | la testata è alta: ferma, lascerebbe poco spazio al resoconto |
| 54 | Pagina dell'Area | non disegnata | in quest'ordine: Progetti (riquadri come le card di In corso, con il nome, «2 in corso» e la prossima azione della prima scheda in corso), Schede, Attività fuori dalle schede, Riunioni, Chiuse, Progetti chiusi (con «Riapri»). «+ Nuovo progetto…» in testata | l'ordine è quello della specifica. I riquadri riusano la forma delle card della striscia In corso |
| 55 | Vista Aree | non disegnata | sotto la testata di ogni Area, i progetti in righe (icona, nome, schede aperte, «Apri», «Su», «Giù»), poi la tabella delle schede fuori dai progetti. «+ Nuovo progetto…» accanto a «+ Nuova scheda» | è la stessa forma delle Aree, che si riordinano con «Su» e «Giù» |
| 56 | Menu Scheda di «Nuova attività» | «Nessuna» in fondo, dentro «Fuori dai progetti» | «Nessuna» resta la prima voce, fuori dai gruppi, come prima | è la scelta di partenza della finestra: in cima si trova subito, e la finestra resta come nella 0.9.0 |
| 57 | Filtri di Tutte le attività | pillole per ogni Area, esclusive con Solo mie e Solo in attesa | il menu «Area o progetto» con l'etichetta dentro (come i filtri della vista Riunioni), e le pillole Tutte, Solo mie, Solo in attesa. I due filtri si combinano | la specifica chiede il menu con i progetti rientrati sotto la loro Area |
| 58 | Riga sopra il titolo della scheda | «Area · stato» | «Alfa › Progetto Gaia · in corso», con Area e progetto cliccabili in `--accento-forte` | la specifica chiede il progetto nella testata della scheda |

| 59 | Pagina Riunioni, Elenco (bozza `riunioni-v2.html`, schermata A) | la ricerca nella riga dei pulsanti; nel dettaglio «Modifica» e «⋯»; il riquadro «In una riga» sopra il resoconto | uguale per la riga dei filtri. Nel dettaglio restano i comandi della 0.10.0: «Modifica…», «Copia il percorso della trascrizione», «Elimina…». Il riquadro «In una riga» non c'è | la specifica chiede lo stesso contenuto della pagina della riunione. Una riunione non ha un riassunto in una riga: lo dovrebbe scrivere Claude, e la specifica non lo prevede |
| 60 | Serie nelle righe e nel dettaglio | viola chiaro (`#a5b4fc`) | i token di testo soffuso (nelle righe) e `--info-*` (il chip del dettaglio) | il §4 vieta un secondo accento, e in particolare indaco e viola fuori dal sollecito |
| 61 | Menu Serie e Persona | pillole «Serie ▾», «Persona ▾» | menu nativi a forma di pillola, con «Tutte le serie» e «Tutte le persone» | il menu nativo funziona da tastiera e sull'iPhone senza codice in più. La prima voce dice che cosa si sta filtrando |
| 62 | Pulsanti delle Aree sull'iPhone | non disegnati | in una riga che scorre di lato, alti 44 px; il menu dei progetti si apre sotto il pulsante, posizionato rispetto allo schermo | su tre righe mangerebbero metà dello schermo |
| 63 | Riga dei segni nell'elenco | «nuova · scheda · minuta da inviare» | uguale, su una riga sola tagliata con i puntini | la specifica vuole righe di tre righe al massimo |
| 64 | Striscia In corso nella pagina Riunioni | assente | assente | le due colonne hanno bisogno di tutta l'altezza |
| 65 | Riquadri della vista Per Area (schermata B) | testata su `#131a1f` | testata su `--fondo-testata`, come le intestazioni di sezione; il periodo è un menu a pillola accanto al selettore | gli stessi token delle sezioni, nei due temi |
| 66 | «Colore» nella pagina dell'Area | non disegnato | comando in testata con il pallino del colore attuale; apre la finestra S con la tavolozza delle schede | il colore dell'Area è un dato nuovo (0.10.1): serve un posto dove cambiarlo, e la pagina dell'Area è quello naturale |
| 67 | Note nella finestra «Nuova attività» (mockup `nuova-attivita.png`) | assenti | campo «Note (facoltative)» di tre righe, largo, subito sotto il titolo; il suggerimento in fondo diventa «Invio per aggiungere (⌘Invio dalle note) · Esc per chiudere» | richiesta di Fabrizio del 30 novembre 2026 (0.10.2). Il posto è quello del dettaglio, dove le note seguono il titolo |
| 68 | «Ancora da smistare» nelle Cose da fare della riunione | non disegnato | ogni voce come nel gruppo di una riunione in Inbox (`Voce` con `nelGruppo`), con il numero delle voci nella testata; «Vai all'Inbox →» passa dalla testata al piede della sezione; la riga «Attività creata…» in cima alla scheda, come sotto l'appunto veloce | la specifica del 28 novembre 2026 chiede la voce come in Inbox e il collegamento in fondo. Lo stesso componente tiene uguali le due viste |
| 69 | Selettori della testata in Oggi, Domani e Settimana (mockup `agenda-calendario.html`) | tre segmenti grigi con il segmento acceso bianco, da sinistra Lavoro · Personale · Entrambi, Elenco · Agenda, Oggi · Domani · Settimana | uguale, con `.segmenti` sui token del selettore dei giorni (`--linea`, `--superficie`, `--ombra`). Il filtro c'è solo in Agenda. Sull'iPhone i selettori vanno a capo, e nella Settimana manca Elenco · Agenda | sono gli stessi segmenti del selettore dei giorni, in piccolo (`.piccoli`). Sull'iPhone la Settimana non ha l'Agenda |
| 70 | Griglia dell'Agenda | ore e righe in grigi scritti a mano, fuori orario tratteggiato `#f7f8f9`/`#f1f3f5`, fasce libere `#ecf8f5` con bordo `#9fd9cd`, linea di adesso `#e11d48` | 72 px l'ora. Token nuovi `--fuori-orario-a`, `--fuori-orario-b`, `--libero-fondo`, `--libero-linea`, `--libero-testo`, nei due temi. Le righe delle ore sono `--linea`, le mezz'ore `--linea-soft` tratteggiate, la linea di adesso `--allarme`. I giorni non lavorativi hanno il fondo `--superficie-alt` | il §4 vuole i colori nei token. «libero 13:00–14:00» su `--libero-fondo` fa 6,98:1 in chiaro e 10,34:1 in scuro |
| 71 | Blocco di un'attività | bianco, bordo `#cfe9e4`, bordo sinistro del colore dell'Area, casella in alto a destra, Area in basso | bordo `--blocco-linea`, bordo sinistro del colore dell'Area (un dato, inline). In basso la scheda con il suo pallino, come nelle righe, solo se il blocco è alto almeno 64 px. Fino a 20 minuti una riga sola («9:15 Titolo»); fino a 40 ora e titolo di seguito, sulle righe che ci stanno. La maniglia del bordo in basso compare al passaggio del mouse | nel mockup i nomi d'esempio delle Aree sono nomi di schede, e la specifica dice «la scheda se il blocco è abbastanza alto». Un blocco di mezz'ora è alto 36 px: con due righe separate il titolo si tagliava |
| 72 | Sigla P e attività personali con Entrambi | P `#c2410c` su `#fdeadc` | token `--personale-testo` su `--personale-tenue` (6,26:1 in chiaro, 7,45:1 in scuro) | il colore caldo dice «personale» solo con Entrambi. Gli impegni personali di Outlook useranno gli stessi token |
| 73 | «Da collocare» | righe con la maniglia, titolo in grassetto, Area con il quadratino, etichetta | la voce del pannello (`.voce-pannello`), con la maniglia sul Mac, la scheda con il suo pallino e le etichette delle card della Settimana. Sull'iPhone niente maniglia, e il sottotitolo dice «tienile premute per trascinarle, o aprile per dare l'ora» | stessa forma di In attesa, che le sta sotto. Sull'iPhone il gesto è la pressione lunga |
| 74 | Fascia «Senza orario» della Settimana | chip con il bordo sinistro del colore | `.chip-agenda`: bordo sinistro del colore dell'Area, tratteggiato viola per un sollecito (come le card della Settimana) e tratteggiato grigio per un'occorrenza prevista. Sabato e domenica stretti 72 px, solo con il filtro Lavoro e senza niente da vedere | gli stessi segni della Settimana a elenco |
| 75 | Impegno di Outlook nella griglia | grigio `#e4e7eb` con bordo `#cfd5db`, provvisorio `#f2f4f6` tratteggiato `#b8c1ca`, personale `#fbeee4`/`#efc9a8`/`#7a3e12`, segno `#0a64ad` | token `--impegno-*` e `--segno-outlook`, nei due temi (testo 8,16:1 in chiaro, 9,31:1 in scuro). È un pulsante, sotto i blocchi delle attività. Fino a 20 minuti una riga sola, fino a 40 ora e oggetto di seguito, come i blocchi delle attività. Fuori sede e altrove hanno un'etichetta breve su `--superficie` | il §4 vuole i colori nei token. La stessa forma dei blocchi tiene leggibili gli impegni di mezz'ora |
| 76 | Attività sopra un impegno | bordo `#f0a35e`, alone `#fbd9b5`, riga `#b45309` «si sovrappone a…», a destra del 30% (14% nella Settimana) | token `--conflitto-linea` e `--conflitto-alone`; la riga in `--avviso-testo`; scostamento del 30% nel giorno e del 18% nella Settimana, dove le colonne sono più larghe del mockup | l'arancio dice «attenzione» come l'ambra degli avvisi, che dà già il colore del testo |
| 77 | Riquadro di un impegno (schermata 3) | 300 px accanto al blocco, «×» in alto a destra, badge di stato, «Nello stesso orario» in arancio | uguale, con la `✕` delle finestre, `--linea-forte` e `--ombra-galleggiante`. Sull'iPhone in basso, largo quanto lo schermo, con la ✕ di 44 px. Lo stato provvisorio dice «in forse, o non hai ancora risposto» | Outlook dà solo «tentative», che vale per i due casi. Sull'iPhone un riquadro accanto a un blocco uscirebbe dallo schermo |
| 78 | Stato del calendario (schermata 4) | riga grigia con il segno di Outlook; avviso ambra `#fff7e6`/`#f5d9a8`/`#9a5b00` | `--avviso-tenue`, `--avviso-linea`, `--avviso-testo` (6,65:1). Nella Settimana sta a destra della riga di aiuto, sopra la griglia | gli stessi colori degli altri avvisi dell'app |
| 79 | Fascia «Tutto il giorno» | non disegnata | sopra la griglia di Oggi e Domani, con l'etichetta «Tutto il giorno» e gli impegni come pillole grigie; nella Settimana una riga in più sopra «Senza orario», solo se c'è almeno un impegno di tutto il giorno | la specifica la chiede e il mockup non la disegna |
| 80 | Riga dell'elenco delle riunioni | titolo corto, temi in grigio, riga dei segni con scheda e serie | titolo corto e ora; sotto la riga dei partecipanti («con Lorenzo e Gianni») seguita da «nuova» e «minuta da inviare», con la stessa classe dei segni di prima | decisione di Fabrizio del 1° dicembre 2026: i temi e i nomi completi non servivano, chi c'era sì |
| 81 | Partecipanti in «Modifica…» | un campo di testo, un nome per riga | un elenco con la maniglia ⋮⋮, il nome, «principale» sul primo, ↑ ↓ e ✕; sotto un campo con il completamento delle persone e «Aggiungi». Sull'iPhone i pulsanti sono di 44 px e si riordina con le frecce | il trascinamento nativo non funziona col tocco di Safari: le frecce servono anche da tastiera |
| 82 | Persone nelle Impostazioni | nome e indirizzi | in più «Nome breve, nelle riunioni» (vuoto, mostra in grigio quello proposto) ed «Esterna» (Come dicono gli indirizzi, Sì, No) | il valore proposto si vede senza doverlo scrivere: si corregge solo quando serve |
| 83 | Percorso in testa alle pagine (gerarchia, schermate 1-4) | `.path` sopra `.head`, link teal `#0f766e`, separatore `#a3acb6` | `.briciole-percorso` con `--accento-forte` e il separatore in `--testo-soffuso`; il quadratino dell'Area e il pallino dell'attività nel loro colore (dato dell'utente). Sull'iPhone sta nella testata ferma, con 16 px di margine | il grigio chiaro del mockup non passa il contrasto: il separatore usa il testo soffuso |
| 84 | Tipo del livello accanto al titolo | `.kind` `#eceff4` maiuscolo | `.etichetta-tipo` su `--chip-fondo` con `--testo-soffuso`, maiuscoletto 11 px | gli stessi token dei chip |
| 85 | Etichetta compatta nelle righe | `.loc` `#f0f2f5`, testo `#334155` | `.etichetta-percorso` su `--chip-fondo` con `--testo`; ogni pezzo è un link, sottolineato al passaggio | i colori fissi del mockup diventano i token dei chip, nei due temi |
| 86 | Riquadro di una cartella nella pagina dell'Area | `.cart` `#fafbfc`, testata con icona e conteggio | `.riquadro-cartella` su `--fondo-testata` con `--linea`; nella testata anche «Rinomina…» ed «Elimina…», piccoli, di 44 px sull'iPhone | la bozza non dice dove si rinomina o si elimina una cartella: il posto più vicino è il suo riquadro |
| 87 | Card dei progetti e delle attività | `.card` con barra di 80 px e, per le attività, la striscia del colore a sinistra | `.card-progetto` (anche `.card-attivita` con `.striscia-colore`), `.barretta` in `--accento`; la scadenza con i badge di sempre (ambra vicina, rossa passata) | la striscia è il colore dell'attività, un dato dell'utente come il pallino |
| 88 | Legenda dei livelli nella pagina dell'Area | riga di quattro voci con le icone | `.legenda-livelli` in `--testo`, icone in `--testo-soffuso`, il pallino nel colore dell'Area | il colore dell'Area è un dato dell'utente, non un colore scritto a mano |
| 89 | Finestre delle trasformazioni (schermata 7) | `.opt` con bordo, accesa `#effaf7` e bordo teal | `.opzione` con `--linea`, accesa `--accento-tenue` e `--accento`; testo piccolo in `--testo-soffuso`. Il menu «Dove» è un `select` nativo, con le Aree come gruppi e il rientro per livello | un menu nativo funziona da tastiera e sull'iPhone senza codice in più |
| 90 | Pagina del progetto su due colonne | sinistra flessibile, destra 320 px | `.due-colonne-livello` con la destra di 380 px per le righe delle riunioni; sotto i 700 px la destra va sotto | le righe delle riunioni hanno la data a sinistra e lo stato a destra: con 320 px il titolo andava a capo troppo presto |
| 91 | Larghezza della barra laterale | 248 px fissi | `width: max-content` fra 248 e 400 px, al massimo un terzo della finestra; oltre, i nomi si troncano con i puntini | Fabrizio vuole leggere i nomi interi di Aree, cartelle, progetti e attività (1° dicembre 2026). Il limite evita che un nome lunghissimo schiacci la vista |
| 92 | Albero della barra laterale | rientri di 24, 40 e 56 px; triangoli ▸ ▾ da 9 px; le attività senza il posto della freccia | ogni livello rientra di 18 px e ogni riga tiene il posto della freccia, così il segno di un figlio sta un passo a destra di quello del genitore; freccia disegnata da 12 px che ruota; Area in grassetto e pallino dell'attività rotondo, come nella bozza | Fabrizio non capiva se un gruppo era aperto e non distingueva le attività di un'Area dall'Area, perché stavano alla stessa altezza (1° dicembre 2026) |
| 93 | Pagina della cartella (1° dicembre 2026, `docs/modifica-riunioni-cartella.md`) | non disegnata | `TestaLivello` come le altre pagine: percorso contesto › Area, tipo «Cartella», riga «N progetti attivi · M riunioni», «+ Nuovo progetto» (primario), «Rinomina…» ed «Elimina…». Sotto `.due-colonne-livello` come il progetto: a sinistra le `.card-progetto` della pagina dell'Area e «Progetti chiusi (n)» (`.collegamento-testa`), a destra le riunioni. Il nome della cartella diventa un link: nel riquadro della pagina dell'Area (`.nome-cartella`, `--testo` in grassetto, sottolineato al passaggio, 44 px sull'iPhone) e nella barra laterale, dove la riga ha la freccia e il nome come quella del progetto. In «Modifica…» della riunione il menu «Dove» è lo stesso `select` nativo della riga 89, con le cartelle che si scelgono | la specifica chiede le riunioni della cartella in una pagina sua, che la bozza non disegna: la pagina usa i componenti già fatti per il progetto e per l'Area, senza colori o misure nuove |
| 94 | «Elimina l'Area…» e «Trasforma in progetto di…» | non disegnati | nella finestra «Modifica l'Area», nel corpo sotto il colore e separati da una riga, non in fondo accanto ad Annulla e Salva; «Elimina l'Area…» in `button.pericolo` | in una finestra S quattro pulsanti in fondo non stanno su una riga, e Salva andrebbe a capo (1° dicembre 2026) |
| 95 | «Togli dall'Agenda…» nel riquadro di un impegno provvisorio | non disegnato: il riquadro della bozza non ha comandi | `button.pericolo` in fondo al riquadro, a destra, sotto la riga della sola lettura (`.comandi-impegno`); 44 px sull'iPhone. La conferma è una `Finestra` S con Annulla e il primario `distruttivo` | toglie qualcosa dalla vista, come «Elimina l'Area…»; la riga della sola lettura resta, perché in Outlook non cambia niente (2 dicembre 2026) |
| 96 | Sezione «Impegni tolti dall'Agenda» nelle Impostazioni | non disegnata | `Sezione` dopo «Agenda», solo se c'è almeno un impegno tolto; righe in `.elenco-tolti` (bordo `--linea`, righe divise da `--linea-soft`), oggetto in grassetto, giorno e orario in `.sotto`, «Rimetti» a destra, 44 px sull'iPhone | stessi componenti delle altre sezioni, nessun colore nuovo (2 dicembre 2026) |
| 97 | «+ Nuova attività» in «Aggiungi a un'attività…» | non disegnato | seconda voce del menu Attività, dopo «Nessuna»; sotto compaiono «Nome dell'attività», Area e Progetto come nella finestra «Nuova attività»; il primario diventa «Crea attività e task». Il menu raggruppa le attività con `optgroup` nativi («In corso», poi le Aree, poi «Senza Area») e scrive «Progetto › Attività» per quelle dei progetti | la finestra S c'era già e ha i campi del task: un sesto pulsante nella riga della voce non starebbe sull'iPhone (3 dicembre 2026) |

## 15. Verifiche

```bash
npm run contrasto    # WCAG su ogni coppia testo/fondo, nei due temi
npm run gesti        # dialoghi nativi, finestre a mano, colori fuori dai token, altezze in vh
npm test             # compresi i test di montaggio *.render.test.tsx
```

Typecheck e build non eseguono React: un errore nel disegno di una vista passa da entrambi. Per
questo **ogni vista nuova ha il suo test di montaggio** (`*.render.test.tsx`), che la monta davvero
in jsdom. In jsdom non c'è layout: ciò che dipende dalle misure si prova con una funzione pura.

## 16. Manutenzione

Quando aggiungi un colore, chiediti che cosa significa. Se la risposta è «sta bene», non è un token
ed è probabilmente un errore. Se la risposta è «segnala che la delega è senza risposta», allora ha
un nome e un posto in questo file.

Il `design.md` si aggiorna **insieme** al CSS. Un documento che descrive un design che non esiste
più è peggio di nessun documento.
