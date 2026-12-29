FROM node:24-bookworm-slim AS base
WORKDIR /srv/briefcove
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

FROM base AS build
COPY package*.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev --ignore-scripts

FROM base AS runtime
ENV NODE_ENV=production BIND_HOST=0.0.0.0 PORT=5173
COPY --from=build /srv/briefcove/node_modules ./node_modules
COPY --from=build /srv/briefcove/.generated ./.generated
COPY --from=build /srv/briefcove/dist ./dist
COPY api ./api
COPY shared ./shared
COPY package.json ./
USER node
EXPOSE 5173
CMD ["node", "--import", "tsx", "api/index.ts", "--production"]
