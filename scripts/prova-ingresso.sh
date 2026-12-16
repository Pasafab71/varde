#!/usr/bin/env bash
# Prova dell'API di ingresso: manda una voce d'esempio in Inbox e la rimanda, per controllare che
# non si duplichi. Vedi docs/api-ingresso.md.
#
# Variabili:
#   VARDE_URL                 l'indirizzo dell'API, per esempio https://varde.example.com/api (in sviluppo: http://localhost:3002)
#   CF_ACCESS_CLIENT_ID       il client id del service token (in sviluppo, con AUTH_DEV_BYPASS, basta il client id)
#   CF_ACCESS_CLIENT_SECRET   il suo secret (in sviluppo non serve)
#
# Uso:
#   VARDE_URL=... CF_ACCESS_CLIENT_ID=... CF_ACCESS_CLIENT_SECRET=... scripts/prova-ingresso.sh
set -euo pipefail

URL="${VARDE_URL:?Manca VARDE_URL: l'indirizzo dell'API, per esempio https://varde.example.com/api}"
: "${CF_ACCESS_CLIENT_ID:?Manca CF_ACCESS_CLIENT_ID: il client id del service token}"
SECRET="${CF_ACCESS_CLIENT_SECRET:-}"
ID="prova-ingresso-$(date +%Y%m%d)@varde"

intestazioni=(-H "CF-Access-Client-Id: $CF_ACCESS_CLIENT_ID" -H "Content-Type: application/json")
[ -n "$SECRET" ] && intestazioni+=(-H "CF-Access-Client-Secret: $SECRET")
# In sviluppo l'API riconosce il service token da questo header (AUTH_DEV_BYPASS=1).
intestazioni+=(-H "X-Servizio-Client-Id: $CF_ACCESS_CLIENT_ID")

voce=$(cat <<JSON
{
  "fonte": "outlook",
  "voci": [{
    "fonte": "outlook",
    "messageId": "<$ID>",
    "threadId": "prova-ingresso",
    "mittente": "Prova di Varde <prova@varde.invalid>",
    "data": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
    "oggetto": "Prova dell'API di ingresso",
    "tipo": "da_fare",
    "richiesta": "Questa è una voce di prova mandata da scripts/prova-ingresso.sh. Scartala dall'Inbox.",
    "proposta": { "titolo": "Scartare la voce di prova" }
  }]
}
JSON
)

echo "1. Il token risponde:"
curl -sS "${intestazioni[@]}" "$URL/ingresso/stato"; echo
echo "2. Prima volta (attesa: create 1):"
curl -sS -X POST "${intestazioni[@]}" -d "$voce" "$URL/ingresso/posta"; echo
echo "3. Seconda volta (attesa: doppioni 1):"
curl -sS -X POST "${intestazioni[@]}" -d "$voce" "$URL/ingresso/posta"; echo
echo "Fatto. In Varde, nel contesto Lavoro, l'Inbox ha la voce «Prova dell'API di ingresso»."
