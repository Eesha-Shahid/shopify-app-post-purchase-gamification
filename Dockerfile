FROM node:20-alpine AS builder
RUN apk add --no-cache openssl

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci --legacy-peer-deps && npm cache clean --force

COPY . .
RUN npm run build

# public/ is copied into build/client by the build, and that copy is what the
# server serves; dropping the original keeps ~90 MB of game assets out of the
# final image a second time.
RUN npm prune --omit=dev --legacy-peer-deps && \
    npm remove @shopify/cli --legacy-peer-deps && \
    rm -rf public


# Just the Playwright version from the lockfile. The runner copies this one
# file, so its Chromium layer is rebuilt only when Playwright itself changes,
# not on every code or dependency change.
FROM node:20-alpine AS playwright-version
WORKDIR /v
COPY package-lock.json ./
RUN node -p "require('./package-lock.json').packages['node_modules/playwright'].version" > version


FROM node:20-bookworm-slim AS runner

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

COPY --from=builder /app ./

EXPOSE 3000
ENV NODE_ENV=production

CMD ["npm", "run", "docker-start"]
