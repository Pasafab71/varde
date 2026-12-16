# Bozza dell'interfaccia

Questa cartella contiene le schermate approvate da Fabrizio il 17 novembre 2026. L'app va
costruita **riproducendole**: stessa struttura, stesse sezioni nello stesso ordine, stessi testi,
stessi comandi, stessa densità. I dati (nomi, schede, mail) sono d'esempio.

- `anteprima/`: le schermate come pagine HTML autonome. Si aprono direttamente nel browser
  (`open docs/bozza-interfaccia/anteprima/oggi.html`); i collegamenti della barra laterale portano
  da una all'altra. Sono il riferimento visivo da confrontare con l'app durante lo sviluppo.
- `sorgenti-canvas/`: gli stessi file nel formato del canvas di design di Claude (`.dc.html`).
  Servono solo come sorgente; per guardarli usare `anteprima/`.
- Bozza viva, con eventuali modifiche successive: https://claude.ai/artifact/E3PNYndt5ik6LKAjWiy39h

## Schermate

| File | Vista | Note per lo sviluppo |
|---|---|---|
| `oggi.html` | Oggi (Mac) | Striscia In corso completa, aggiunta rapida, Prima di tutto (2 di 3, posto libero), Scaduto, Solleciti, Ricorrenti, Da fare oggi con un esempio della finestra **Scegli giorno…** aperta, Fatte oggi |
| `tutte-le-attivita.html` | Tutte le attività | Striscia compatta, filtri, tabella a gruppi di urgenza |
| `in-attesa.html` | In attesa | Raggruppamento per persona, stati e comandi |
| `scheda.html` | Scheda "Offerta Nimbo" | Sequenziale, Dove eri rimasto, passi con stati, Un giorno, dettaglio delega con la risposta riportata testualmente |
| `inbox.html` | Inbox | Appunto veloce, voci con mittente, oggetto, richiesta testuale, proposta, comandi |
| `iphone-oggi.html` | Oggi su iPhone (390×844) | Barra in basso, pulsante +, sezioni compatte |
| `iphone-in-corso.html` | In corso su iPhone | Notifica d'esempio, card dei corsi in cima (i corsi sono stati tolti nella 0.9.0: la card non c'è più) |

### Viste Oggi, Domani, Settimana e pulsante + (26 novembre 2026)

Le schermate della specifica `docs/specifica-viste-oggi-domani-settimana.md` non sono più nel repo dal
16 dicembre 2026, perché mostravano dati reali. Le viste sono costruite dalla 0.9.0, quindi il
riferimento è l'app (mockup vivo: https://claude.ai/artifact/Ti4T6ZJhHrUH3XV2vvKuBy). Valgono più della bozza del 17
novembre per le parti che cambiano: il pannello di Oggi, Domani, Settimana, il pulsante + e la
finestra «Nuova attività». In Oggi l'aggiunta rapida non c'è più. Le differenze dai mockup, con le
ragioni, sono nel `design.md` §14 (righe 46 e 47).

| File | Vista |
|---|---|
| `oggi.png` | Oggi con il pannello In attesa e Prossime azioni senza data |
| `domani.png` | Domani |
| `settimana.png` | Settimana |
| `nuova-attivita.png` | La finestra «Nuova attività» |

### Progetti e Riunioni (27 novembre 2026)

In `progetti-riunioni/` la bozza della specifica `docs/specifica-progetti-riunioni.md`: una pagina
HTML autonoma, `progetti-riunioni.html`, con sei schermate scelte dalla barra in alto (mockup vivo:
https://claude.ai/artifact/YXz6qcwwi98M3t52s3jNEe). I riquadri gialli sono note per lo sviluppo, non
parti dell'app. Vale più della bozza del 17 novembre per le parti che cambiano. Le differenze, con le
ragioni, sono nel `design.md` §14 (dalla riga 48).

| Schermata | Vista |
|---|---|
| 1 · Pagina del progetto | La pagina di un progetto, con la barra laterale ad albero |
| 2 · Riunioni | La vista Riunioni, con ricerca e filtri |
| 3 · Riunione | La pagina di una riunione, con Resoconto, Minuta e Cose da fare |
| 4 · Inbox per riunione | Il gruppo «Dalla riunione» e il motivo delle voci della posta |
| 5 · Oggi, riunioni nuove | Il riquadro «Riunioni nuove» del pannello |
| 6 · Finestre | Nuova scheda con il campo Progetto, Nuova attività con il menu raggruppato, Chiudere il progetto |

Nella stessa cartella `riunioni-v2.html`, la bozza della specifica `docs/specifica-riunioni-viste.md`
(27 novembre 2026, mockup vivo: https://claude.ai/artifact/H1bJeEvhK2pad7NYe8GUrW): la pagina Riunioni
con le viste «A · Elenco e lettura affiancati» e «B · Per Area». È in tema scuro, come lo usa Fabrizio:
l'app la rende con i token in entrambi i temi. Sostituisce, per la pagina Riunioni, le schermate 2 e 3
di `progetti-riunioni.html`. Le differenze sono nel `design.md` §14 (dalla riga 59).

## Cosa è bozza e cosa no

- **Da riprodurre**: impaginazione, gerarchia, testi delle etichette e dei comandi, badge e loro
  significato, ordine delle sezioni, comportamento descritto in `docs/analisi-funzionale.md`.
- **Da sistemare nel codice vero**:
  - i colori nella bozza sono scritti a mano: nell'app passano dai token del `design.md`
    (i valori della bozza coincidono con i token chiari di Fjorden);
  - la bozza è statica: stati, conteggi, date e notifiche vengono dai dati;
  - la finestra Scegli giorno… nella bozza è disegnata dentro l'elenco: nell'app è un popover
    ancorato al pulsante;
  - accessibilità: elementi interattivi veri (`button`, `input`, `label`), focus visibile, contrasto
    verificato con lo script di contrasto come in Fjorden.
- Il marchio della bozza ("Cose da fare" con il quadrato teal) era provvisorio. Il 17 novembre 2026
  Fabrizio ha scelto il nome **Varde** e l'icona: una tessera teal con tre pietre bianche impilate
  (`design.md` §12).
- Le due schermate iPhone hanno la barra in basso in ordine diverso: `iphone-oggi.html` mette Inbox
  prima di In corso. Vale l'ordine dell'analisi funzionale, uguale a `iphone-in-corso.html`: Oggi,
  In corso, Inbox, In attesa, Altro.
- Tutte le differenze fra l'app e la bozza, con le ragioni, sono in `design.md` §14.
