FROM node:20-alpine
RUN apk add --no-cache openssl

EXPOSE 3000

WORKDIR /app

COPY package.json package-lock.json* ./

# Install ALL dependencies (including dev) for the build
RUN npm ci --legacy-peer-deps && npm cache clean --force

COPY . .

RUN npm run build

# Remove dev dependencies and CLI after build
RUN npm prune --omit=dev --legacy-peer-deps && \
    npm remove @shopify/cli --legacy-peer-deps

ENV NODE_ENV=production

CMD ["npm", "run", "docker-start"]