> 🇧🇷 [Leia em português](README.pt-BR.md)

# Price Flyers

Extracts offers from supermarket flyers with a single multimodal AI request, puts every offer through human review, and compares prices for the exact same product.

**Case study:** https://kainan.site/projects/price-flyers

![Price Flyers review screen: extracted offers next to the original flyer (fictional demo data)](docs/screenshot.webp)

## What it does

- Takes supermarket flyers as JPEG, PNG, WebP or PDF.
- Extracts the offers with one Gemini call and validates the structured output with Zod.
- Shows each extracted offer next to its crop of the original flyer, so a person can fix it, link it to an exact product, confirm it or reject it.
- Publishes only reviewed offers. The AI never publishes prices on its own.
- Lists current prices on the home page and keeps per-product price history in the catalog.
- If the AI quota runs out, the whole flow still works through manual entry.

## Engineering highlights

- **One-request rule:** an extraction attempt prepares every page and crop, then makes exactly one call to the model. See [docs/architecture.md](docs/architecture.md).
- **Real trials:** a dense flyer with four crops returned 8/8 offers in a single request. A second, shorter trial confirmed the model tells a per-unit price apart from a per-100 g price.
- **Schema-validated output:** model responses are checked with Zod schemas shared through `packages/contracts`.
- **Human in the loop:** side-by-side review against the original crop before anything is published.
- **Manual fallback:** every step is available without the AI.
- **Image and PDF preparation** with Sharp and Poppler.
- **Tests and CI never call the external API.**

## Tech stack

- Next.js 16 + React 19 + Tailwind CSS 4
- NestJS 11
- PostgreSQL 18 + TypeORM
- Gemini 3.5 Flash-Lite + Zod
- Sharp + Poppler
- Docker Compose + Caddy
- GitHub Actions

```text
apps/
├── api/              NestJS, database, upload and extraction
└── web/              Next.js
packages/
└── contracts/        shared schemas and types
docs/                 architecture and operations
infra/                Caddy
scripts/              deploy, backup and restore
```

## Status

V1 is implemented: sign-up, upload, image/PDF preparation, single-call Gemini extraction, visual review, manual mode, publishing, search, ranking and history.

## Free-tier data warning

The Gemini free tier may use inputs and responses to improve Google's products. Upload only public commercial flyers. Do not upload personal, confidential or sensitive data.

## Running locally

Prerequisites: Node.js 24+, pnpm 9.15+, Docker 29+ and Docker Compose v2+.

### Quick development setup

```bash
cp .env.example .env
pnpm install
docker compose -f compose.dev.yaml up -d
DATABASE_URL=postgresql://price_flyers:change-me@localhost:55432/price_flyers pnpm migration:run
pnpm dev
```

- Web: `http://localhost:3000`
- API: `http://localhost:3001/api`
- Health: `http://localhost:3001/api/health`

For local runs, also adjust storage in `.env`, because the filtered pnpm scripts run from `apps/api`:

```env
DATABASE_URL=postgresql://price_flyers:change-me@localhost:55432/price_flyers
FILE_STORAGE_PATH=../../data/flyers
```

### Full stack in Docker

```bash
cp .env.example .env
docker compose up --build -d
docker compose run --rm api node dist/database/migrate.js
docker compose ps
```

To serve it through Caddy, set `BASIC_AUTH_HASH` and configure `APP_HOST`/`APP_ORIGIN`.

### Usage

1. Register the store, or let the AI detect its name.
2. Upload a JPEG, PNG, WebP or PDF under **Folhetos** (Flyers).
3. Enter the validity dates if they aren't legible, then click **Extrair com IA** (Extract with AI).
4. Review each offer next to its original crop. Create or select the exact product.
5. Confirm the useful offers, reject the rest and publish the flyer.
6. Check current prices on the home page and price history in the product catalog.

## Tests / CI

| Command                                    | Purpose                            |
| ------------------------------------------ | ---------------------------------- |
| `pnpm dev`                                 | Web and API in watch mode          |
| `pnpm build`                               | Full build                         |
| `pnpm lint`                                | Lint all workspaces                |
| `pnpm typecheck`                           | TypeScript type check              |
| `pnpm security:audit`                      | Dependency audit                   |
| `pnpm test`                                | Automated tests                    |
| `pnpm --filter @price-flyers/api test:e2e` | End-to-end flow against PostgreSQL |
| `pnpm format`                              | Formatting                         |
| `pnpm migration:run`                       | Run migrations locally             |

The GitHub Actions pipeline ([.github/workflows/pipeline.yml](.github/workflows/pipeline.yml)) runs format check, lint, typecheck, dependency audit, migrations, unit tests, the end-to-end suite against a PostgreSQL service and the build, with the extraction provider disabled. Pushes to `main` then build the Docker images and deploy the exact commit over SSH. Tests and CI never call the Gemini API.

## Docs

Detailed docs are in Portuguese:

- [V1 specification](price-flyer.md)
- [Architecture](docs/architecture.md)
- [Implementation plan](docs/implementation-plan.md)
- [Deployment and CI/CD](docs/deployment.md)
- [Acceptance tests](docs/acceptance-tests.md)
- [Decisions](docs/decisions.md)
