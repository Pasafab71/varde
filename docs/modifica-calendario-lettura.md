# Varde – lettura degli impegni del calendario per Claude

Data: 1° dicembre 2026
Versione di partenza: 0.12.5
Decisione di Fabrizio, presa nel progetto Assistente Personale.

## Motivo

Quando Claude lavora una riunione registrata da Dixit o una nota vocale, il titolo deve essere il nome della riunione del calendario di Outlook che finisce vicino all'ora della registrazione. Gli impegni sono già in Varde (`POST /ingresso/calendario`), ma non c'è una rotta per leggerli. Claude li legge da Varde e non dal file del flusso, perché Varde li tiene anche per i 30 giorni passati e le attività programmate di Claude non vedono la cartella della posta.

## `GET /ingresso/calendario`

Solo service token, come le altre rotte di ingresso.

Parametri: `dal` e `al` (`YYYY-MM-DD`, estremi compresi, giorni dell'ora di Roma), facoltativo `contesto` (`lavoro` o `personale`; senza, tutti e due).

Risposta: gli impegni che toccano quei giorni, in ordine di inizio, con i campi registrati:

```json
[{"id":"AAMkAG…","inizio":"2026-12-01T17:15:00+01:00","fine":"2026-12-01T18:00:00+01:00",
  "tuttoIlGiorno":false,"oggetto":"Status Update Review","luogo":"Riunione Microsoft Teams",
  "stato":"occupato","organizzatore":"fabrizio.pasini@nord.example","categorie":[],"contesto":"lavoro"}]
```

Orari con il fuso di Roma. Un intervallo di più di 31 giorni risponde 400. Va documentata in `docs/api-ingresso.md` con un esempio `curl`.

## Criteri di accettazione

1. Dopo una fotografia, `GET /ingresso/calendario?dal=…&al=…` restituisce gli impegni di quei giorni, ordinati, con orari all'ora di Roma.
2. Un impegno a cavallo di mezzanotte compare in tutti e due i giorni.
3. `contesto` filtra; senza token di servizio la rotta risponde come le altre di ingresso.
4. Test dell'API eseguiti tutti.

## Impegni provvisori tolti dall'Agenda

Richiesta di Fabrizio del 2 dicembre 2026, sviluppata con la lettura nella stessa versione (0.12.7):
poter cancellare dall'Agenda un impegno provvisorio (quello con il bordo tratteggiato), senza che il
giro successivo lo ricrei. Le regole sono nell'analisi funzionale, «Impegni del calendario».

## Decisioni prese durante lo sviluppo (2 dicembre 2026)

- Varde tiene le categorie di Outlook, che prima non registrava: la risposta le restituisce come
  nell'esempio.
- Un impegno di tutto il giorno vale per i suoi giorni e non per il giorno della sua mezzanotte finale,
  come nell'Agenda.
- Gli impegni tolti dall'Agenda non escono dalla lettura: chi li ha tolti non ci va. Se Fabrizio poi
  ci va, l'accetta in Outlook e l'impegno torna.
- «Cancellare» un impegno provvisorio vuol dire toglierlo dall'Agenda di Varde. In Outlook resta com'è,
  perché Varde non scrive mai sul calendario.
- Il segno «tolto» cade quando l'impegno smette di essere provvisorio in Outlook. Gli impegni tolti si
  rimettono dalle Impostazioni.
