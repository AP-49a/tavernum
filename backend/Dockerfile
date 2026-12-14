FROM node:22-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/* \
    && npm install --global pnpm@11.25.0

WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY backend/package.json backend/package.json
RUN pnpm --filter @tavernum/backend... install --frozen-lockfile

COPY backend backend
RUN pnpm --filter @tavernum/backend build

USER node
EXPOSE 3000
CMD ["pnpm", "--filter", "@tavernum/backend", "start"]
