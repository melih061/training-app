# node:sqlite is built in from Node 22.5 — no native module to compile.
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci

COPY . .
RUN npm run build


FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8080
# the database lives on the mounted volume, never in the image
ENV DATA_DIR=/data
# Default Kelly knowledge base shipped in the image.
# To persist/edit docs across deploys, mount a volume (e.g. /data/kelly-context)
# and set KELLY_CONTEXT_DIR=/data/kelly-context.
ENV KELLY_CONTEXT_DIR=/app/server/kelly-context

COPY package.json package-lock.json ./
COPY server/package.json server/
RUN npm ci --omit=dev --workspace server

COPY server/ ./server/
COPY shared/ ./shared/
COPY --from=build /app/client/dist ./client/dist

RUN mkdir -p /data && chown -R node:node /data /app
USER node

EXPOSE 8080
CMD ["node", "server/index.js"]
