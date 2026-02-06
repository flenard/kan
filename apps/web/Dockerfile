ARG NODE_VERSION=20
ARG APP_DIRNAME=web
ARG PROJECT=@kan/web

# 1. Alpine image
FROM node:${NODE_VERSION}-alpine AS alpine
RUN apk update && \
    apk add --no-cache --virtual .build-deps libc6-compat python3 make g++ && \
    rm -rf /var/cache/apk/* /tmp/* || true

# Setup pnpm and turbo on the alpine base
FROM alpine AS base
RUN corepack enable
RUN npm install turbo@2.3.1 --global
RUN pnpm config set store-dir ~/.pnpm-store

# 2. Prune projects (no git needed — version passed via APP_VERSION build arg)
FROM base AS pruner
ARG PROJECT

WORKDIR /app
COPY . .
RUN turbo prune --scope=${PROJECT} --scope=@kan/db --docker

# 3. Build the project
FROM base AS builder
ARG PROJECT
ARG APP_VERSION=unknown

WORKDIR /app

# Copy dependency manifests first (cached unless deps change)
COPY --from=pruner /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
COPY --from=pruner /app/out/pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY --from=pruner /app/out/json/ .

ENV CI=true

# Install dependencies (this layer is cached when only source code changes)
RUN --mount=type=cache,id=pnpm,target=~/.pnpm-store pnpm install --frozen-lockfile

# Copy source code (changes here do NOT invalidate the install layer above)
COPY --from=pruner /app/out/full/ .

RUN NEXT_PUBLIC_APP_VERSION="${APP_VERSION}" pnpm build --filter=${PROJECT}

# 4. Final image
FROM base AS runner
ARG APP_DIRNAME

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs
USER nextjs

WORKDIR /app

ENV NODE_ENV=production

COPY --chown=nextjs:nodejs --from=builder /app/ ./
WORKDIR /app/apps/${APP_DIRNAME}

ARG PORT=3000
ENV PORT=${PORT}
EXPOSE ${PORT}

CMD ["sh", "-c", "if [ -n \"$POSTGRES_URL\" ]; then cd /app && pnpm db:migrate && cd /app/apps/web; fi && pnpm start"]
