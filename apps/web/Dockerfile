# Immagine della web app (@todo/web): build statico di Vite servito da nginx.
# Contesto di build: la RADICE del monorepo.
#   docker build -f apps/web/Dockerfile -t varde-web .
FROM node:22-alpine AS build

WORKDIR /app

# ⚠️ Ogni workspace da cui `apps/web` dipende va COPIATO e DICHIARATO qui, in tutti e tre i punti:
# il manifesto, l'elenco `--workspace` di `npm ci`, e i sorgenti. Dimenticarne uno non dà errore in
# locale, dove `node_modules` è già collegato, e fa fallire il build solo dentro il container.
COPY package.json package-lock.json ./
COPY packages/dominio/package.json packages/dominio/package.json
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
RUN npm ci --workspace apps/web --workspace packages/dominio --include-workspace-root

COPY tsconfig.base.json ./
COPY packages/dominio packages/dominio
COPY apps/web apps/web
RUN npm run build --workspace apps/web

FROM nginx:alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
