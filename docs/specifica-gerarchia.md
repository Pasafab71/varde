# Gerarchia Area › Cartella › Progetto › Attività › Task (1 dicembre 2026)

Decisione presa con Fabrizio nel progetto di analisi. Mockup: `docs/bozza-interfaccia/gestione-livelli/gestione-livelli.html` (mockup vivo: https://claude.ai/artifact/5E9MU3zBzUbqftvnhKzvPT). Vale più della bozza del 17 novembre e di `progetti-riunioni.html` per le parti che cambiano.

## Motivo

I nomi di oggi non corrispondono a come Fabrizio pensa il lavoro. Il progetto attuale raggruppa soltanto e dura anni (Progetto Gaia), mentre per Fabrizio un progetto ha un fine e si chiude. La scheda è in realtà un'attività che per chiudersi richiede più azioni. Molte Aree attuali sono progetti travestiti (Alfa Progetto Gaia, Alfa Manutenzione, AVT).

## Livelli

| Livello | Cos'è | Finisce? | Contiene | Esempio |
|---|---|---|---|---|
| Area | Ambito stabile: cliente, ruolo, casa | No | cartelle, progetti, attività, task | Alfa |
| Cartella | Facoltativa, solo dentro un'Area grande: raggruppa progetti | No | solo progetti | GAIA |
| Progetto | Ha un fine; ci si legano le riunioni | Sì, a mano | attività, task | Dispatching automatico |
| Attività | Risultato che richiede più azioni (la scheda di oggi) | Sì, quando i task sono fatti | task | Presentare piano progetto |
| Task | Azione singola, ovunque si trovi | Sì | | Inviare il piano a Bisi |

Contesto Lavoro/Personale invariato, sopra a tutto.

### Regole
- **Area**: nome e colore come oggi.
- **Cartella**: nome, ordine dentro l'Area. Contiene solo progetti, niente attività o task propri. Non si chiude. Eliminandola, i progetti tornano direttamente nell'Area (finestra di conferma che lo dice).
- **Progetto**: sta in un'Area, direttamente o in una cartella della stessa Area. Nome, ordine, scadenza facoltativa, stato attivo/chiuso, chiusura a mano come oggi. Non ha colore, In corso, Dove eri rimasto.
- **Attività**: è la scheda di oggi rinominata, con tutto quello che ha (colore, stato In corso/Attiva/Un giorno, sequenziale o parallela, Dove eri rimasto, prossima azione, segnale di ferma da 3 giorni, modelli, chiusura proposta all'ultimo task). Sta in un progetto o direttamente in un'Area (o, come le schede di oggi, senza Area).
- **Task**: è l'attività di oggi rinominata, con tutto quello che ha (date, rinvii, delega, sollecito, Un giorno, note). Sta in un'attività, in un progetto, in un'Area, oppure è sciolto.
- Ricorrenti: generano task; si attaccano a un'Area o a un progetto, mai a un'attività (come oggi con la scheda).
- Riunioni: si legano a un progetto o a un'Area, non alle attività. Le voci «cose da fare» delle riunioni diventano task.
- Cambiando l'Area di qualcosa, valgono le regole di oggi sui progetti: il progetto (e la cartella) restano solo se sono della nuova Area.

## Visibilità del percorso

- **Ogni pagina di dettaglio** (Area, progetto, attività, task, riunione) ha in alto il percorso completo, con ogni voce cliccabile: Lavoro › Alfa › GAIA › Dispatching automatico › Presentare piano progetto.
- **Ogni riga di task o attività in ogni vista** (Oggi, Domani, Settimana, Tutte, In attesa, Un giorno, striscia In corso, proposta dell'Inbox, riunioni nell'elenco) porta l'etichetta compatta Area › Progetto › Attività, con ciascun pezzo solo se c'è. La cartella nell'etichetta compatta si omette. Ogni pezzo è cliccabile.
- Nella pagina di un contenitore, l'etichetta omette i livelli già impliciti (nella pagina del progetto non si ripete il progetto).

## Barra laterale

Albero Area › Cartella › Progetto › Attività in corso e attive, con icone diverse per livello: quadratino del colore dell'Area, icona cartella, quadrato vuoto del progetto, pallino del colore dell'attività. Dentro ogni contenitore: prima cartelle, poi progetti, poi attività fuori dai progetti. Il numero accanto all'Area conta attività e task aperti.

## Pagine

- **Area**: progetti (cartelle come riquadri che contengono le card dei progetti), attività fuori dai progetti, task fuori dai progetti, «Progetti chiusi». Comandi: + Nuovo task, + Nuova attività, + Nuovo progetto, + Nuova cartella, Modifica.
- **Progetto**: attività (card con barra di avanzamento e prossimo task), task del progetto, riunioni. Comandi: + Nuovo task, + Nuova attività, Modifica, Chiudi il progetto.
- **Attività**: Dove eri rimasto, task in ordine (con «prossimo» se sequenziale). Comandi: + Nuovo task, Modifica, Trasforma in progetto…, Un giorno.
- **Task**: campo «Dove» con il percorso e «Sposta…». Comandi: Fatto, Domani, Scegli giorno…, Delega…, Trasforma in attività….

## Trasformazioni

- **Attività → progetto** («Trasforma in progetto…» nella pagina dell'attività). Nasce un progetto con lo stesso nome nell'Area dell'attività; campo Cartella facoltativo. Le riunioni legate passano al progetto. Due scelte per i task:
  1. **preimpostata**: l'attività si sposta dentro il nuovo progetto con i suoi task, la sequenza, In corso e Dove eri rimasto;
  2. i task diventano task del progetto e l'attività sparisce (si perdono sequenza, colore, In corso, Dove eri rimasto; date, deleghe e note restano).
  Un'attività senza Area: prima di trasformarla si sceglie l'Area nella finestra.
- **Task → attività** («Trasforma in attività…»). Nasce un'attività con lo stesso nome nello stesso posto del task; il task diventa il suo primo task. Campi: ordine (sequenziale/parallela), colore. Un task che sta già dentro un'attività non si trasforma (il comando non c'è).

## Testi dell'interfaccia

Tutti i testi passano da «scheda» ad «attività» e da «attività» a «task», compresi: pulsante + verde («Nuovo task»), finestre, notifiche, Inbox («Crea task», «Aggiungi a un'attività»), Revisione settimanale, modelli («Modello di attività»). «Prima di tutto» in Oggi: al massimo 3 task.

## Migrazione dei dati

Migrazione additiva, all'avvio come le altre:
- schede → attività (stessi campi);
- attività → task;
- progetti di oggi → progetti (restano dove sono; Fabrizio deciderà a mano quali diventano cartelle);
- nuova tabella cartelle, vuota;
- riunioni legate a una scheda → legate al progetto della scheda, o all'Area se la scheda non ne ha uno.

Il riordino delle Aree attuali (per esempio Alfa Progetto Gaia e Alfa Manutenzione che diventano progetti dentro l'Area Alfa) lo decide Fabrizio dopo, dall'app: serve poter spostare un progetto in un'altra Area con tutto il contenuto, e trasformare un'Area in progetto di un'altra Area («Trasforma in progetto di…» nella pagina dell'Area: tutto il contenuto segue, le riunioni compresi).

## API di ingresso

Le rotte usate dalla skill note-vocali e dal giro della posta (`/ingresso/schede`, campo `scheda` nelle proposte e nelle riunioni) devono continuare a funzionare durante il passaggio: accettare `scheda` come sinonimo di `attivita`, e restituire nell'elenco anche cartelle e progetti. Documentare in `docs/api-ingresso.md` i nomi nuovi (`attivita`, `cartella`) e indicare la data dopo cui i vecchi spariscono; le skill vanno aggiornate prima.
