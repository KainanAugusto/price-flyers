# syntax=docker/dockerfile:1.7
FROM node:24.14.1-bookworm-slim AS builder

ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable

WORKDIR /workspace

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/package.json
COPY packages/contracts/package.json packages/contracts/package.json
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

COPY apps/api apps/api
COPY packages/contracts packages/contracts
RUN pnpm --filter @price-flyers/contracts build \
  && pnpm --filter @price-flyers/api build \
  && pnpm --filter @price-flyers/api deploy --prod /opt/api

FROM node:24.14.1-bookworm-slim AS runner

ENV NODE_ENV=production
RUN apt-get update \
  && apt-get install --no-install-recommends -y dumb-init poppler-utils \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY --from=builder --chown=node:node /opt/api ./
RUN mkdir -p /data/flyers && chown -R node:node /data

USER node
EXPOSE 3001
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/main.js"]
