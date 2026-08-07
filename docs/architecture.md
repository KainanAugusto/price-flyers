# Arquitetura

## Componentes

```mermaid
flowchart LR
    U["Usuário"] --> C["Caddy: TLS e autenticação"]
    C --> W["Next.js"]
    C --> A["NestJS API"]
    A --> P[("PostgreSQL")]
    A --> F["Arquivos persistentes"]
    A --> G["Gemini API"]
```

O sistema é um monólito modular implantado como serviços separados por responsabilidade operacional. Não existem microserviços nem comunicação assíncrona na V1.

## Fronteiras

- `web`: renderização e interação; não acessa banco ou segredo Gemini.
- `api`: regras, upload, mídia, extração, matching, confirmação e analytics.
- `contracts`: schemas externos estáveis e tipos compartilhados.
- `postgres`: fonte de verdade dos dados confirmados.
- `data/flyers`: originais e derivados necessários à revisão.

## Pipeline de mídia

### Entrada

- JPEG, PNG, WebP ou PDF.
- Até 20 MB e 10 páginas por padrão.
- MIME e assinatura precisam concordar.
- SHA-256 bloqueia reprocessamento acidental do mesmo arquivo.

### Manifesto determinístico

Antes da IA, a API constrói:

```ts
type MediaManifestItem = {
  mediaId: string;
  pageNumber: number;
  kind: 'page' | 'crop';
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  width: number;
  height: number;
  pageRegion: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
};
```

`pageRegion` usa pixels da página rasterizada. Isso permite transformar o `bbox` normalizado retornado pelo modelo em coordenadas globais.

### Página inteira ou recortes

Para cada página, o planejador toma uma decisão única:

```text
legível dentro dos limites → página inteira
exige divisão             → somente recortes sobrepostos
```

Não são enviados página inteira e recortes da mesma página. O orçamento padrão de mídia é 12 MB, considerando o aumento do Base64 dentro do limite de request.

### Uma chamada de inferência

A interface aceita o conjunto completo:

```ts
interface ExtractionProvider {
  extract(input: ExtractionInput): Promise<ExtractionResult>;
}

type ExtractionInput = {
  documentId: string;
  media: PreparedMedia[];
  hints: ExtractionHints;
};
```

O provider Gemini deve chamar `generateContent` uma única vez. A ordem das partes é:

1. instruções e contexto global;
2. rótulo textual do `mediaId`;
3. mídia correspondente;
4. próximo rótulo/mídia;
5. pedido final de JSON.

O schema compartilhado valida a resposta completa. Um teste unitário deve assegurar uma chamada ao SDK mesmo quando o manifesto contém múltiplos itens.

## Estados

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> PROCESSING
    PROCESSING --> REVIEW: extração válida
    PROCESSING --> DRAFT: falha ou cota
    REVIEW --> CONFIRMED: revisão completa
    CONFIRMED --> REVIEW: reabrir para corrigir
    CONFIRMED --> [*]: permanece publicado
```

`FAILED` é reservado para documento tecnicamente inválido ou erro irrecuperável; indisponibilidade do provider não destrói o rascunho.

## Dados

### Store

Inclui rede, filial, cidade e uma chave normalizada composta. Nomes iguais em locais diferentes são permitidos.

### Product

Produto canônico exato. Quantidades são armazenadas na unidade-base (`g`, `ml`, `un`). A chave canônica é única.

### Flyer

Possui original, hash, validade, estado, manifesto e auditoria da extração. `provider_request_count` permite verificar a regra de uma chamada por tentativa.

### Offer

Guarda texto observado, preço, base, condição, confiança, origem e vínculo opcional durante revisão. `source_hash` não é único porque um bloco pode anunciar várias variantes.

## Consistência

- Confirmação ocorre em transação.
- Reabrir retira imediatamente o folheto de rankings até a republicação.
- Flyer confirmado exige mercado, validade e ausência de ofertas pendentes.
- Oferta confirmada exige `product_id`.
- Analytics filtra flyer e oferta confirmados.
- Promoções de clube, quantidade mínima ou outra condição ficam fora do ranking padrão.
- `synchronize` do TypeORM permanece desabilitado.

## Evolução permitida

Fila somente entra após timeouts ou necessidade de retomar jobs. Modelo local somente entra depois de medição com o dataset dourado. Aliases somente entram após correções repetidas observadas.
