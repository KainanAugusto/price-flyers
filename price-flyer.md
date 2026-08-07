# Price Flyers — especificação da V1

## Objetivo

O Price Flyers é uma aplicação pessoal para extrair, revisar e comparar preços de folhetos de supermercados.

Ela deve responder com dados confiáveis:

1. Onde este produto exato está mais barato agora?
2. Este preço está barato, normal ou caro em relação ao histórico confirmado?

A precisão é mais importante que a cobertura. Nenhum dado extraído pela IA entra no histórico sem validação humana.

## Escopo da V1

```text
Upload de um folheto (imagem ou PDF)
  ↓
Preparação determinística das páginas e recortes necessários
  ↓
Uma única requisição multimodal contendo todo o material preparado
  ↓
Resposta JSON estruturada com todas as ofertas
  ↓
Validação, normalização e sugestões de produto
  ↓
Revisão humana
  ↓
Confirmação transacional
  ↓
Ranking atual e histórico
```

### Regra de identidade

Uma oferta somente pode ser comparada depois de vinculada a um `product_id` confirmado. Comparações nunca são feitas diretamente pelo texto extraído.

Exemplos que não são equivalentes:

- Coca-Cola Original PET 2 L
- Coca-Cola Zero PET 2 L
- Coca-Cola Zero PET 1,5 L
- Coca-Cola Zero retornável 2 L

### Entidades de negócio

- `stores`: rede, filial e localização.
- `products`: produto canônico exato.
- `flyers`: documento, validade, status e auditoria da extração.
- `offers`: preço observado e vínculo ao produto.

## Decisões técnicas

| Tema           | Decisão da V1                         |
| -------------- | ------------------------------------- |
| Monorepo       | pnpm workspaces, sem Nx/Turborepo     |
| Frontend       | Next.js 16, React 19 e Tailwind CSS 4 |
| Backend        | NestJS 11                             |
| Banco          | PostgreSQL 18                         |
| ORM            | TypeORM 0.3, migrations explícitas    |
| Validação HTTP | class-validator                       |
| Contrato da IA | Zod 4 e JSON Schema                   |
| Multimodal     | Gemini 3.5 Flash-Lite                 |
| Imagens        | Sharp                                 |
| PDFs           | Poppler (`pdftoppm`)                  |
| Deploy         | Docker Compose e Caddy                |
| CI/CD          | GitHub Actions + deploy por SSH       |
| Processamento  | Síncrono na V1                        |
| Armazenamento  | Bind mount persistente no servidor    |

As versões exatas ficam fixadas nos `package.json` e no lockfile. Atualizações devem ser feitas deliberadamente e validadas pela suíte de testes.

## Uma única requisição multimodal

Cada tentativa de extração faz exatamente uma chamada de inferência ao provider.

O preprocessador monta um `MediaManifest` antes da chamada:

1. Corrige orientação e remove metadados da imagem.
2. Rasteriza PDFs localmente.
3. Redimensiona páginas dentro dos limites configurados.
4. Envia a página inteira quando ela permanece legível.
5. Quando uma página exige divisão, envia somente seus recortes — nunca a página inteira junto com recortes redundantes.
6. Usa uma grade determinística com sobreposição nas bordas.
7. Comprime o conjunto completo para respeitar o orçamento de bytes da requisição.
8. Anexa todas as mídias selecionadas à mesma chamada.

```text
Folheto
├── página 1 inteira       → mediaId: page-1
├── página 2 / recorte A   → mediaId: page-2-crop-a
├── página 2 / recorte B   → mediaId: page-2-crop-b
└── página 3 inteira       → mediaId: page-3

Todos os mediaId + prompt + schema
                ↓
       um generateContent
                ↓
         um JSON completo
```

O limite padrão de mídia preparada é 12 MB. Isso deixa margem para Base64, prompt e schema dentro dos limites do provider. Se o conjunto não couber, o upload é rejeitado com mensagem clara; a V1 não fragmenta silenciosamente a análise em múltiplas chamadas.

### Contrato de rastreabilidade

Cada oferta retornada identifica a origem:

```json
{
  "source": {
    "mediaId": "page-2-crop-b",
    "pageNumber": 2,
    "bbox": { "x": 120, "y": 80, "width": 300, "height": 220 }
  }
}
```

As coordenadas usam escala de 0 a 1000 dentro da mídia enviada. O backend converte o `bbox` para coordenadas globais da página usando o manifesto.

### Falhas e cotas

- `429`: manter o folheto em rascunho e permitir nova tentativa explícita.
- Timeout, `5xx` ou JSON inválido: não fazer retry automático; preservar o erro e permitir nova tentativa explícita.
- O SDK é configurado com uma única tentativa HTTP (`attempts: 1`).
- Falha definitiva: preservar documento, erro e manifesto; permitir preenchimento manual.
- CI e testes nunca chamam a API real.

O free tier não é SLA. A chave e o nome do modelo são configuração, nunca código de domínio.

## Extração canônica

O provider retorna um documento com:

- mercado e validade observados;
- todas as ofertas encontradas;
- nome, marca, variante e embalagem;
- preço e base do preço;
- condições promocionais;
- origem visual;
- confiança por campo;
- warnings de ambiguidade.

Regras obrigatórias do prompt:

- não inventar texto ilegível;
- usar `null` quando não houver evidência;
- associar preço somente ao mesmo bloco visual;
- diferenciar embalagem e venda a granel;
- preservar marca, variante e quantidade;
- registrar clube, quantidade mínima e promoções condicionais;
- reduzir confiança e emitir warning em caso de dúvida;
- retornar exclusivamente o schema solicitado.

## Matching

Identidade canônica:

```text
marca + nome + variante + quantidade-base + unidade-base + tipo de embalagem
```

Exemplos:

```text
FRIMESA|MANTEIGA|COM SAL|200|G|PACKAGE
FRIMESA|MANTEIGA|SEM SAL|200|G|PACKAGE
COCA COLA|REFRIGERANTE|ZERO|2000|ML|PACKAGE
NULL|BANANA NANICA|NULL|NULL|NULL|BULK
```

Somente chave canônica idêntica pode gerar auto-match. Campos ausentes geram sugestões; divergência de marca, variante, quantidade ou embalagem bloqueia o vínculo automático.

Ofertas que anunciam múltiplas variantes podem originar mais de um registro após revisão. `source_hash` é uma pista de deduplicação, não uma restrição única que impeça essa representação.

## Histórico e classificação

Somente folhetos e ofertas confirmados entram nas consultas.

Produtos embalados são comparados pela embalagem exata. Produtos a granel podem ser convertidos para `kg`, `l` ou `un`.

Classificação inicial:

```text
menos de 6 observações anteriores → histórico insuficiente
preço atual <= 90% da média       → barato
preço atual >= 110% da média      → caro
demais casos                      → normal
```

A interface sempre mostra quantidade de observações, média, mínimo e máximo. A classificação é uma heurística transparente, não uma previsão.

Promoções condicionadas ou exclusivas de clube são destacadas e ficam fora do ranking padrão, salvo quando o usuário pede sua inclusão.

## Interface mínima

1. Home com busca, ofertas atuais e classificação.
2. Upload de folheto.
3. Revisão lado a lado com a mídia de origem.
4. Detalhe do produto com ranking e histórico.

O fluxo manual permanece disponível quando a IA falha.

## Segurança

- API e banco não são expostos diretamente à internet.
- Caddy termina TLS e protege toda a aplicação.
- A chave Gemini existe somente no ambiente da API.
- Uploads validam MIME, magic bytes, tamanho, páginas e dimensões.
- Imagens são reencodadas sem EXIF antes de sair do servidor.
- O banco usa usuário próprio e senha forte.
- Segredos não entram em imagens Docker, logs ou repositório.
- O deploy público exige autenticação perimetral ou acesso por VPN.

No free tier do Gemini, conteúdo pode ser usado pelo fornecedor para melhoria de produtos e revisão humana. A V1 aceita apenas folhetos comerciais públicos; conteúdo pessoal, confidencial ou sensível é proibido.

Referências que devem ser revistas antes de cada mudança de modelo ou plano:

- [preços e disponibilidade do free tier](https://ai.google.dev/gemini-api/docs/pricing);
- [termos e tratamento de dados](https://ai.google.dev/gemini-api/terms).

## Operação

O ambiente de produção possui:

```text
Caddy → web / API
API   → PostgreSQL, arquivos e Gemini
```

O deploy:

1. executa lint, tipos, testes e builds;
2. conecta por SSH com usuário restrito;
3. faz backup;
4. fixa o commit exato;
5. constrói as imagens;
6. executa migrations;
7. sobe os containers;
8. verifica `/api/health`.

Os folhetos usam bind mount em `data/flyers`; backups usam `data/backups`. Uma cópia periódica precisa sair do servidor.

## Fora da V1

- microserviços;
- Redis, RabbitMQ, Kafka ou SQS;
- processamento concorrente de múltiplos folhetos;
- embeddings ou banco vetorial;
- modelo próprio;
- engine genérica de promoções;
- estatísticas pré-calculadas;
- aplicativo móvel nativo;
- autenticação multiusuário;
- alertas e lista de compras;
- múltiplas chamadas automáticas para completar um único folheto.

## Critérios de conclusão

- ambiente local sobe por Docker Compose;
- banco vazio é provisionado por migration;
- JPG, PNG, WebP e PDF válidos podem ser enviados;
- uma tentativa usa uma única requisição multimodal;
- resposta externa é validada antes da persistência;
- falha da IA permite entrada manual;
- nenhuma oferta ambígua é confirmada automaticamente;
- comparação usa somente `product_id`;
- ranking, histórico e classificação ignoram rascunhos;
- backup e restauração são testados;
- pipeline de CI/CD publica um commit identificável;
- aplicação pública fica protegida por TLS e autenticação perimetral.

## Documentos relacionados

- [README.md](README.md): instalação e comandos.
- [docs/architecture.md](docs/architecture.md): componentes e contrato da requisição única.
- [docs/implementation-plan.md](docs/implementation-plan.md): sequência de entrega.
- [docs/deployment.md](docs/deployment.md): servidor, Docker e CI/CD.
- [docs/acceptance-tests.md](docs/acceptance-tests.md): critérios verificáveis.
- [docs/decisions.md](docs/decisions.md): decisões arquiteturais.
