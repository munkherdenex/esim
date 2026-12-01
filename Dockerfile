# syntax=docker/dockerfile:1.7
# One image runs three roles, picked by the container command:
#   web     -> npm run start          (Next.js server)
#   worker  -> npm run worker         (pg-boss jobs + cron)
#   migrate -> npm run db:migrate     (one-off, before web/worker start)

FROM node:22-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Build-time placeholders only: no request is made to the database while
# building, and runtime env (docker compose env_file) overrides these.
ENV DATABASE_URL=postgres://build:build@127.0.0.1:5432/build \
    APP_URL=https://build.invalid
RUN npm run build

FROM base AS prod-deps
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000
RUN addgroup -S holbo && adduser -S holbo -G holbo
COPY --from=prod-deps --chown=holbo:holbo /app/node_modules ./node_modules
COPY --from=build --chown=holbo:holbo /app/.next ./.next
COPY --chown=holbo:holbo package.json package-lock.json next.config.ts tsconfig.json ./
COPY --chown=holbo:holbo public ./public
COPY --chown=holbo:holbo src ./src
COPY --chown=holbo:holbo worker ./worker
COPY --chown=holbo:holbo scripts ./scripts
COPY --chown=holbo:holbo migrations ./migrations
USER holbo
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/api/health" >/dev/null || exit 1
CMD ["npm", "run", "start"]
