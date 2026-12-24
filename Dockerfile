FROM node:22-alpine AS base
RUN apk add --no-cache openssl
WORKDIR /app


# Full install + build. Only build/ and the source leave this stage: its
# node_modules (dev dependencies included) is dropped, and so is public/,
# which the build already copied into build/client (~90 MB of game assets).
FROM base AS builder
COPY package.json package-lock.json* ./
RUN npm ci --legacy-peer-deps && npm cache clean --force
COPY . .
RUN npm run build && rm -rf node_modules public


# Production dependencies on their own, so they are reinstalled only when the
# lockfile changes (pruning the full install after every code change took ~4 min).
FROM base AS prod-deps
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev --legacy-peer-deps && npm cache clean --force


# Just the Playwright version from the lockfile. The runner copies this one
# file, so its Chromium layer is rebuilt only when Playwright itself changes,
# not on every code or dependency change.
FROM node:22-alpine AS playwright-version
WORKDIR /v
COPY package-lock.json ./
RUN node -p "require('./package-lock.json').packages['node_modules/playwright'].version" > version


FROM node:22-bookworm-slim AS runner

# Playwright's install step needs these present to run cleanly on Debian.
RUN apt-get update && apt-get install -y --no-install-recommends \
    openssl \
    ca-certificates \
    wget \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Actual Chromium binary + its OS-level dependencies (fonts, shared libs) for
# the preview-generation worker. Installed before the app is copied in, so
# code changes reuse this (slow) layer from the build cache. The version must
# match the playwright package in node_modules, hence the lockfile lookup.
COPY --from=playwright-version /v/version /tmp/playwright-version
RUN npx -y "playwright@$(cat /tmp/playwright-version)" install --with-deps chromium && \
    rm -rf /root/.npm /tmp/playwright-version

COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=builder /app ./

# Put the generated Prisma client in the image. Otherwise it only exists after
# the app or worker start command has run, and one-off scripts fail in a fresh
# `fly console` machine.
RUN npx prisma generate

EXPOSE 3000
ENV NODE_ENV=production
# Lets `prisma` and `tsx` run by name in a console.
ENV PATH="/app/node_modules/.bin:${PATH}"

CMD ["npm", "run", "docker-start"]
