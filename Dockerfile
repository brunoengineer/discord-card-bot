# ---------- build stage ----------
FROM node:24-bookworm-slim AS build
WORKDIR /app

# Build tools only in case better-sqlite3 has no prebuilt binary for this platform.
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ \
 && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci

COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

# ---------- runtime stage ----------
FROM node:24-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app

# Fonts for the collection images (the cards themselves are vector-drawn).
RUN apt-get update \
 && apt-get install -y --no-install-recommends fonts-dejavu-core ca-certificates \
 && rm -rf /var/lib/apt/lists/*

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json prisma.config.ts ./
COPY prisma ./prisma
COPY config ./config
COPY assets ./assets

RUN mkdir -p /app/data && chown -R node:node /app/data
USER node

# Only used when VERIFICATION_PROVIDER is turnstile or both.
EXPOSE 3000

# Apply pending database migrations, then start the bot.
CMD ["sh", "-c", "npx prisma migrate deploy && exec node dist/index.js"]
