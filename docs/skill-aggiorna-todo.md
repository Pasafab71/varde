# Skill `aggiorna-todo`

Questo è il testo della skill che fa scrivere a Claude il punto di ripresa delle schede in corso di
Varde. Si installa nel progetto Claude (o fra le skill personali) copiando la sezione «Testo della
skill» in un file `SKILL.md`. Le rotte sono descritte in `docs/api-ingresso.md`.

Servono due variabili d'ambiente sul Mac, con il service token `varde-mac`:
`VARDE_CF_ACCESS_CLIENT_ID` e `VARDE_CF_ACCESS_CLIENT_SECRET`. Il secret non va scritto nella skill.

Nelle istruzioni globali di Claude (e nel `CLAUDE.md` di Fjorden) basta una riga:

> Quando lavori con Fabrizio su una scheda in corso di Varde, aggiorna il punto di ripresa con la
> skill `aggiorna-todo` a ogni passaggio concluso e quando Fabrizio dice «ci fermiamo qui».

## Testo della skill

```markdown
---
name: aggiorna-todo
description: Aggiorna il punto «dove eri rimasto» di una scheda in corso di Varde (l'app delle cose da fare di Fabrizio). Usala a ogni passaggio concluso del lavoro su una scheda in corso (offerte, analisi, Fjorden, Security Suite) e quando Fabrizio dice «ci fermiamo qui».
---

# Aggiornare il punto di ripresa in Varde

Varde tiene per ogni scheda in corso il punto in cui Fabrizio è rimasto, per riprendere il filo
dopo un'interruzione. Il testo che scrivi compare nella card della scheda con «Claude» e l'ora.

## Quando

- A ogni passaggio concluso del lavoro su una scheda in corso.
- Quando Fabrizio dice «ci fermiamo qui», o chiude la sessione di lavoro.
- Non a ogni messaggio: un punto di ripresa vale se dice dove si è arrivati e cosa manca.

## Come

1. Leggi le schede in corso, per scegliere quella giusta:

   ```bash
   curl -s https://varde.example.com/api/ingresso/schede-in-corso \
     -H "CF-Access-Client-Id: $VARDE_CF_ACCESS_CLIENT_ID" \
     -H "CF-Access-Client-Secret: $VARDE_CF_ACCESS_CLIENT_SECRET"
   ```

   Se il lavoro non corrisponde a nessuna scheda in corso, chiedi a Fabrizio quale usare. Non
   inventare un titolo.

2. Scrivi il punto di ripresa, usando l'id o il titolo esatto della scheda:

   ```bash
   curl -s -X POST https://varde.example.com/api/ingresso/ripresa \
     -H "CF-Access-Client-Id: $VARDE_CF_ACCESS_CLIENT_ID" \
     -H "CF-Access-Client-Secret: $VARDE_CF_ACCESS_CLIENT_SECRET" \
     -H "Content-Type: application/json" \
     -d '{"scheda": "<id o titolo>", "testo": "<il punto di ripresa>"}'
   ```

3. Di' a Fabrizio, in una riga, che hai aggiornato il punto di ripresa e su quale scheda.

## Il testo

- Due o tre frasi, al massimo 400 caratteri.
- Dove si è arrivati, poi cosa manca o qual è il prossimo passo concreto.
- Frasi chiare: una informazione per frase, soggetto e verbo espliciti. Niente gergo.
- In italiano.

Esempio: «Bozza completa fino al capitolo 4. Mancano la tabella dei costi del secondo anno e i
livelli di servizio. I dati di consumo di ottobre arrivano giovedì.»

## Se qualcosa non va

- 401, 403 o una pagina HTML di Cloudflare: il service token non è valido o manca. Dillo a Fabrizio.
- 404 con l'elenco delle schede in corso: il titolo non corrisponde. Riprova con uno di quelli.
```
