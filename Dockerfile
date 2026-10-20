FROM node:20-alpine AS builder
RUN apk add --no-cache openssl

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci --legacy-peer-deps && npm cache clean --force

COPY . .
RUN npm run build

RUN npm prune --omit=dev --legacy-peer-deps && \
    npm remove @shopify/cli --legacy-peer-deps


FROM node:20-bookworm-slim AS runner

# Playwright's install step needs these present to run cleanly on Debian.
RUN apt-get update && apt-get install -y --no-install-recommends \
    openssl \
    ca-certificates \
    wget \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY --from=builder /app ./

# Actual Chromium binary + its OS-level dependencies (fonts, shared
# libs) — this step was entirely missing before, which is why the
# worker could find the npm package locally but never had a real
# browser to launch in any deployed environment.
RUN npx playwright install --with-deps chromium

EXPOSE 3000
ENV NODE_ENV=production

CMD ["npm", "run", "docker-start"]