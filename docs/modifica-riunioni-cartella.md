# Varde – riunioni collocate in una cartella

Data: 1° dicembre 2026
Versione di partenza: 0.12.1
Decisione di Fabrizio, presa nel progetto Assistente Personale.

## Motivo

Con la gerarchia Area › Cartella › Progetto (0.12.0) una riunione si lega a un'Area o a un progetto. Mancano le riunioni che riguardano tutta una cartella: nell'Area Alfa, la cartella «Progetto Gaia» contiene i progetti Fase 3, Dispatching Automatico, Ottimizzatori e CR Cleaning per On Boarding, ma il SAL con Alfa, lo Steering Committee, lo standup di management e lo Status Update Review riguardano il progetto GAIA nel suo insieme, non uno dei quattro. Messe nell'Area si mescolano con quelle della cartella Manutenzione; messe in un progetto finiscono nel posto sbagliato.

## Regola

Una riunione si lega a **uno** fra: Area, cartella, progetto. La cartella porta con sé la sua Area; il progetto porta la sua cartella (se ce l'ha) e la sua Area. Lo stesso vale per le **serie** di riunioni.

## Dati

- Migrazione additiva: `riunioni.cartella_id` e `serie_riunioni.cartella_id`, riferimento a `cartelle`, `on delete set null` (eliminata la cartella, la riunione resta nell'Area, come per i progetti).
- Una riunione con un progetto ha la cartella del progetto: la colonna si riempie solo per le riunioni legate alla sola cartella, oppure si ricava sempre dal progetto; la scelta la fa chi sviluppa, purché i due casi diano lo stesso risultato in lettura.
- Spostando un progetto in un'altra cartella, le sue riunioni lo seguono.

## Interfaccia

- **Pagina della cartella**: oltre alle card dei progetti, la sezione Riunioni con le riunioni della cartella e quelle dei suoi progetti, dalla più recente, come nella pagina del progetto.
- **Pagina dell'Area**: le riunioni restano quelle di tutta l'Area, comprese cartelle e progetti, come oggi.
- **Vista Riunioni, Per Area**: dentro il riquadro dell'Area, un filtro o un raggruppamento per cartella non serve in questa modifica; basta che le riunioni di una cartella compaiano nell'Area.
- **Modifica di una riunione**: il campo di collocazione offre Area, cartelle e progetti in un solo menu ad albero (Area, poi le sue cartelle, poi i progetti), come nella finestra Nuova attività.
- **Etichetta compatta** (Area › Progetto): per una riunione legata alla sola cartella mostra Area › Cartella; la regola di omettere la cartella vale solo quando c'è il progetto.
- Percorso in testa al dettaglio della riunione: Lavoro › Alfa › Progetto Gaia › (progetto, se c'è).

## API di ingresso

- `POST /ingresso/riunione` accetta `cartella`, per nome (o id), insieme ad `area`. Una cartella che non esiste non si crea: il campo resta vuoto e `avvisi` lo dice. Con `cartella` e `progetto` insieme vale il progetto, se è della cartella; altrimenti avviso e vale la cartella.
- `GET /ingresso/riunioni` (anche con `modificate_dal`) restituisce `cartella`.
- `GET /ingresso/schede`: le serie riportano anche `cartella`.
- Documentare in `docs/api-ingresso.md`.

## Criteri di accettazione

1. Una riunione mandata con `area: "Alfa", cartella: "Progetto Gaia"` compare nella pagina della cartella e nella pagina dell'Area Alfa, con l'etichetta Alfa › Progetto Gaia.
2. Una riunione del progetto Fase 3 compare nella pagina del progetto, in quella della cartella Progetto Gaia e in quella dell'Area.
3. Rimandata con la stessa chiave e una cartella diversa, la riunione si sposta.
4. Eliminata la cartella, la riunione resta nell'Area.
5. Test dell'API eseguiti tutti, test di montaggio della pagina della cartella con le riunioni.

## Dopo il rilascio

Claude sposta le riunioni dell'Area «Alfa Progetto Gaia»: quelle su un tema solo nel progetto giusto (Fase 3, Dispatching Automatico, Ottimizzatori, CR Cleaning per On Boarding), le altre nella cartella Progetto Gaia dell'Area Alfa. Le serie dell'Area «Alfa Progetto Gaia» vanno nella cartella.
