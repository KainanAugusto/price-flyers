# Price Flyers

> **In English** — Price Flyers extracts offers from supermarket flyers (images or PDFs) with a single multimodal Gemini call, validates the structured output with Zod and puts a human review step before anything is published: the AI never publishes prices on its own. Reviewed offers feed exact-product price comparison and history.
>
> **Engineering highlights:** one-request rule (every page and crop goes in a single model call) · schema-validated structured output · side-by-side review against the original crop · full manual mode when the AI quota runs out · Next.js 16 + NestJS 11 + PostgreSQL 18 (TypeORM) · Sharp and Poppler for image/PDF preparation · Docker Compose + Caddy · GitHub Actions. In real trials, a dense flyer with four crops returned 8/8 offers in one request.


Aplicação pessoal para extrair ofertas de folhetos com uma única requisição multimodal, revisar os dados e comparar preços do mesmo produto exato.

## Estado da V1

A V1 está implementada: cadastro, upload, preparação de imagens/PDFs, extração Gemini em chamada única, revisão visual, modo manual, publicação, busca, ranking e histórico. A IA nunca publica preços automaticamente.

## Stack

- Next.js 16 + React 19 + Tailwind CSS 4
- NestJS 11
- PostgreSQL 18 + TypeORM
- Gemini 3.5 Flash-Lite + Zod
- Sharp + Poppler
- Docker Compose + Caddy
- GitHub Actions

## Pré-requisitos

- Node.js 24+
- pnpm 9.15+
- Docker 29+ e Docker Compose v2+

## Desenvolvimento rápido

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

No ambiente local, ajuste também o armazenamento, porque os scripts filtrados do pnpm executam a partir de `apps/api`:

```env
DATABASE_URL=postgresql://price_flyers:change-me@localhost:55432/price_flyers
FILE_STORAGE_PATH=../../data/flyers
```

## Ambiente completo em Docker

```bash
cp .env.example .env
docker compose up --build -d
docker compose run --rm api node dist/database/migrate.js
docker compose ps
```

Para acesso por Caddy, preencha `BASIC_AUTH_HASH` e configure `APP_HOST`/`APP_ORIGIN`.

## Fluxo de uso

1. Cadastre o mercado ou deixe a IA detectar o nome.
2. Envie JPEG, PNG, WebP ou PDF em **Folhetos**.
3. Informe a validade se ela não estiver legível e clique em **Extrair com IA**.
4. Revise cada oferta ao lado do recorte original. Crie ou selecione o produto exato.
5. Confirme todas as ofertas úteis, rejeite as demais e publique o folheto.
6. Consulte preços vigentes na home e o histórico no catálogo de produtos.

Se a cota acabar, todo o fluxo continua disponível por entrada manual.

## Comandos

| Comando                                    | Finalidade                     |
| ------------------------------------------ | ------------------------------ |
| `pnpm dev`                                 | Web e API em watch mode        |
| `pnpm build`                               | Build completo                 |
| `pnpm lint`                                | Lint de todos os workspaces    |
| `pnpm typecheck`                           | Verificação TypeScript         |
| `pnpm security:audit`                      | Auditoria de dependências      |
| `pnpm test`                                | Testes automatizados           |
| `pnpm --filter @price-flyers/api test:e2e` | Fluxo integrado com PostgreSQL |
| `pnpm format`                              | Formatação                     |
| `pnpm migration:run`                       | Executar migrations localmente |

## Estrutura

```text
apps/
├── api/              NestJS, banco, upload e extração
└── web/              Next.js
packages/
└── contracts/        schemas e tipos compartilhados
docs/                 arquitetura e operação
infra/                Caddy
scripts/              deploy, backup e restore
```

## Regra da requisição única

Uma tentativa de extração prepara todas as páginas/recortes e realiza exatamente uma chamada ao modelo. Veja [docs/architecture.md](docs/architecture.md).

Nos ensaios reais da integração, um folheto denso com quatro recortes retornou 8/8 ofertas usando uma requisição; um segundo ensaio curto validou a diferença entre preço por unidade e preço a cada 100 g. Testes automatizados e CI não usam a API externa.

## Segurança do free tier

O free tier do Gemini pode usar entradas e respostas para melhoria dos produtos. Envie apenas folhetos comerciais públicos. Não envie dados pessoais, confidenciais ou sensíveis.

## Documentação

- [Especificação da V1](price-flyer.md)
- [Arquitetura](docs/architecture.md)
- [Plano de implementação](docs/implementation-plan.md)
- [Deploy e CI/CD](docs/deployment.md)
- [Testes de aceite](docs/acceptance-tests.md)
- [Decisões](docs/decisions.md)
