# Modifiche alla vista Riunioni (1 dicembre 2026)

Decisioni prese con Fabrizio nel progetto di analisi. Le modifiche sono in tre gruppi: cosa cambia in Varde (Claude Code), cosa cambia nella skill note-vocali, lavori da fare una volta sola sulle riunioni già presenti.

## Varde

### Elenco delle riunioni
- Ogni riga mostra il titolo (breve) e, sotto, la riga dei partecipanti seguita dagli stati (nuova, minuta da inviare). Esempio: «con Lorenzo e Gianni · nuova».
- La riga con le parole chiave che c'è oggi sotto il titolo si toglie.

### Riga dei partecipanti
- Fabrizio non compare mai.
- Ogni persona si mostra con il suo «nome breve» (campo nuovo della persona, vedi sotto).
- Regola di composizione:
  - 1 persona: «con Lorenzo»
  - 2 persone: «con Lorenzo e Gianni»
  - 3 persone: «con Lorenzo, Gianni e Luigi»
  - più di 3: le prime due e «e altri N» («con Lorenzo, Bisi e altri 4»).
- Le prime posizioni le decide l'ordine dell'elenco dei partecipanti della riunione: chi sta in cima è un principale.
- Nessun partecipante oltre a Fabrizio (nota dettata da solo): niente riga.
- Parlanti non riconosciuti: «partecipanti da riconoscere».

### Persone
- Nuovi campi della persona: `nomeBreve` e `esterno` (sì/no).
- Valore iniziale di `nomeBreve`: il nome di battesimo per le persone interne (colleghi, persone già usate nelle deleghe), il cognome per clienti ed esterni («Bisi»).
- Due persone con lo stesso nome breve: si aggiunge l'iniziale del cognome («Gianni F.»).
- I due campi si correggono a mano dalla scheda della persona; la correzione vale per tutte le riunioni.

### Modifica della riunione
- In «Modifica…» i partecipanti sono modificabili: scelta dall'elenco delle persone con completamento automatico, aggiunta di una persona nuova, riordino trascinando (l'ordine decide i principali), rimozione.

### Dettaglio della riunione
- Si toglie il pulsante «Copia il percorso della trascrizione». Il campo `riferimento` resta nel dato e nell'API, non si mostra.
- Ordine delle schede: **Minuta**, Resoconto, Cose da fare. Si apre sulla Minuta.

### Minuta da inviare
- Ogni riunione ha la minuta.
- Lo stato «minuta da inviare» compare solo se fra i partecipanti c'è almeno una persona esterna.

### API per la copia sul Mac
- Serve una rotta di ingresso che restituisca le riunioni create o modificate dopo un istante dato, con tutti i campi (titolo, data, ora, durata, Area, progetto, scheda, serie, partecipanti con nome breve, minuta, resoconto, chiave). Se esiste già una rotta adatta, va bene quella; altrimenti per esempio `GET /ingresso/riunioni?modificate_dal=<ISO>`. Ogni riunione deve avere il campo di ultima modifica, aggiornato anche quando cambiano i partecipanti.
- Documentare la rotta in `docs/api-ingresso.md`.

## Skill note-vocali

### Titolo
- Solo gli argomenti, al massimo 6–7 parole (circa 50 caratteri), senza nomi di persone e senza due punti. Il riassunto sta in «In una riga» del resoconto.
- Esempi: «Con Lorenzo: Manutenzione, Kubernetes, Avialink Servizi» → «Manutenzione, Kubernetes, Avialink Servizi»; «Atlante: ordine di grandezza della stima e chi p…» → «Stima Atlante».

### Partecipanti
- In ordine di importanza: prima chi ha parlato di più.

### Minuta
- Sempre, per tutte le riunioni, comprese quelle interne.
- Sintetica: serve a capire al volo i punti della riunione, il resoconto è per approfondire. Al massimo una decina di righe:
  - **Punti trattati**: 3–5 righe, una per argomento;
  - **Decisioni**: elenco numerato, una riga ciascuna;
  - **Azioni**: chi, cosa, entro quando;
  - **Prossimo incontro**, se fissato.
- Niente citazioni, niente contesto, niente valutazioni interne, niente `[da verificare]`. Deve poter essere mandata così com'è ai partecipanti esterni.

### Copia dei resoconti sul Mac
- A ogni giro la skill scrive in `Assistente Personale/Riunioni/AAAA/MM/` (OneDrive) un file HTML per riunione, `AAAA-MM-GG HHMM Titolo.html`, con intestazione (data, ora, partecipanti, Area, progetto, scheda), minuta e resoconto.
- Scrive le riunioni nuove e riscrive quelle modificate in Varde dall'ultimo giro (rotta dell'API sopra). Vale sempre la versione di Varde.
- Tiene aggiornato `Assistente Personale/Riunioni/indice.json`: una voce per riunione con chiave, data, titolo, partecipanti, Area, progetto, file.
- Se il titolo cambia, il file vecchio si rinomina (la chiave nell'indice lo collega).

## Una volta sola
- Rinominare i titoli delle riunioni già presenti (circa 127) con la nuova regola.
- Generare la minuta sintetica per tutte, comprese quelle che non l'avevano, e riscrivere con il nuovo formato quelle che l'avevano.
- Esportare tutte le riunioni in `Assistente Personale/Riunioni/` con l'indice.
- Eventualmente anche i resoconti rimasti in WorkHub (prima del 27 novembre 2026), da decidere.
