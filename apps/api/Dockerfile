# Immagine dell'API (@todo/api). Contesto di build: la RADICE del monorepo.
#   docker build -f apps/api/Dockerfile -t varde-api .
# Esegue TypeScript con tsx (nessun passo di build) e applica le migrazioni all'avvio.
FROM node:22-alpine

WORKDIR /app

# ⚠️ Ogni workspace da cui `apps/api` dipende va COPIATO e DICHIARATO qui, in tutti e tre i punti:
# il manifesto, l'elenco `--workspace` di `npm ci`, e i sorgenti. Dimenticarne uno non dà errore in
# locale, dove `node_modules` è già collegato, e fa fallire il build solo dentro il container.
# I manifesti di tutti i workspace servono comunque: `npm ci` li confronta con il lockfile.
COPY package.json package-lock.json ./
COPY packages/dominio/package.json packages/dominio/package.json
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
RUN npm ci --workspace apps/api --workspace packages/dominio --include-workspace-root --omit=dev

COPY tsconfig.base.json ./
COPY packages/dominio packages/dominio
COPY apps/api apps/api

ENV NODE_ENV=production
ENV PORT=3002
EXPOSE 3002

# Prima le migrazioni, poi l'avvio. Le variabili arrivano dall'ambiente (Coolify).
CMD ["sh", "-c", "npm run db:migrate --workspace apps/api && npm run start --workspace apps/api"]
