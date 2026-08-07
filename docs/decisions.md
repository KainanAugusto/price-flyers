# Decisões arquiteturais

## ADR-001 — monólito modular em dois executáveis

**Decisão:** Next.js e NestJS no mesmo repositório, PostgreSQL na mesma VPS.

**Motivo:** o backend possui upload, Poppler, Sharp, chamadas longas e segredos; separar a UI mantém fronteiras claras sem criar microserviços.

## ADR-002 — pnpm workspaces sem Turborepo

**Decisão:** workspaces nativos.

**Motivo:** duas aplicações e um pacote não justificam outra camada de orquestração. O grafo de dependências do pnpm é suficiente.

## ADR-003 — TypeORM 0.3

**Decisão:** linha madura 0.3 com migrations, apesar da existência de uma linha principal mais nova.

**Motivo:** integração oficialmente suportada pelo NestJS e menor risco de adoção precoce. Reavaliar após compatibilidade comprovada.

## ADR-004 — uma chamada multimodal por tentativa

**Decisão:** todo o manifesto preparado entra em uma única inferência.

**Motivo:** reduz requisições, simplifica auditoria e permite ao modelo raciocinar sobre o documento inteiro.

**Consequência:** uploads que não couberem no orçamento configurado são recusados; não há divisão silenciosa em múltiplas chamadas.

Falhas não recebem retry automático, inclusive no SDK (`attempts: 1`). Uma nova chamada só acontece quando o usuário inicia explicitamente outra tentativa.

## ADR-005 — página inteira XOR recortes

**Decisão:** para cada página, enviar uma representação ou outra.

**Motivo:** recortes redundantes desperdiçam tokens e aumentam deduplicação.

## ADR-006 — provider externo antes de modelo local

**Decisão:** Gemini 3.5 Flash-Lite gratuito na V1.

**Motivo:** não requer GPU e oferece imagem/PDF e saída estruturada. Modelo local só será avaliado com o dataset dourado e hardware conhecido.

## ADR-007 — IA não é fonte de verdade

**Decisão:** extração cria rascunhos; humano confirma.

**Motivo:** um único preço ou produto incorreto contamina ranking e histórico.

## ADR-008 — build no servidor

**Decisão:** GitHub Actions valida, e o servidor constrói o commit por SSH.

**Motivo:** evita registry e armazenamento pagos na fase pessoal. Se builds afetarem produção, migrar para imagens imutáveis em registry.
