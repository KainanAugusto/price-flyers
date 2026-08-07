# Plano de implementação

## Marco 0 — fundação

- [x] Workspace pnpm.
- [x] Aplicações web e API.
- [x] Contrato compartilhado de extração.
- [x] PostgreSQL, Docker Compose e Caddy.
- [x] Migration inicial.
- [x] CI/CD e scripts operacionais.
- [x] Healthcheck.

## Marco 1 — domínio manual

- [x] CRUD de mercados com filial/localização.
- [x] CRUD de produtos canônicos.
- [x] Criação manual de flyer e oferta.
- [x] Normalização de texto e unidades.
- [x] Confirmação transacional.
- [x] Testes de identidade de produto.

Critério: cadastrar e confirmar um folheto sem IA.

## Marco 2 — upload e preparação

- [x] Validação por MIME e magic bytes.
- [x] Persistência e SHA-256.
- [x] Rasterização de PDF com limites.
- [x] Correção de orientação e remoção de metadados.
- [x] Planejador página/recortes.
- [x] Orçamento total de bytes.
- [x] Mapeamento de bbox para o recorte e região global no manifesto.

Critério: produzir um manifesto reproduzível sem chamar modelo.

## Marco 3 — extração em chamada única

- [x] Implementar provider Gemini.
- [x] Anexar todo o manifesto a um `generateContent`.
- [x] Aplicar JSON Schema estruturado.
- [x] Validar novamente com Zod.
- [x] Persistir raw JSON, uso, custo estimado e manifesto.
- [x] Tratar cota, timeout e resposta inválida sem retry automático.
- [x] Garantir fallback manual.

Critério: cada tentativa bem-sucedida registra `provider_request_count = 1`.

## Marco 4 — matching e revisão

- [x] Canonical key.
- [x] Auto-match somente exato.
- [x] Tela lado a lado com destaque do bbox.
- [x] Criação de produto e confirmação durante revisão.
- [x] Suporte a múltiplas variantes do mesmo bloco.

Sugestões aproximadas foram deliberadamente adiadas: para uso pessoal, o seletor e a criação em um clique são mais simples e não introduzem matches arriscados.

Critério: nenhum match incorreto no dataset dourado.

## Marco 5 — análise

- [x] Ranking por mercado e data.
- [x] Histórico por produto.
- [x] Preço-base de granel.
- [x] Barato/normal/caro após seis observações anteriores.
- [x] Exclusão padrão de promoções condicionais.

## Marco 6 — endurecimento

- [ ] Dataset dourado com 20–30 páginas, a ser formado durante o uso real.
- [x] Ensaio controlado de preço, marca, quantidade, condição e base.
- [x] Scripts verificáveis de backup e restauração.
- [x] Retenção configurável de backup.
- [x] Revisão de segurança, redaction e isolamento de rede.
- [x] Teste E2E do fluxo crítico.

O dataset grande não bloqueia a V1: toda extração exige revisão humana, e exemplos corrigidos podem ser incorporados gradualmente sem infraestrutura adicional.

## Estimativa

| Área                 |    Faixa |
| -------------------- | -------: |
| Fundação             |   8–12 h |
| Domínio manual       |  16–24 h |
| Upload e mídia       |  14–22 h |
| Gemini e contrato    |  12–18 h |
| Matching e revisão   |  18–28 h |
| Analytics            |   8–12 h |
| Qualidade e operação |  12–18 h |
| Total                | 88–134 h |

A estimativa varia principalmente com a qualidade dos folhetos reais e o tempo necessário para calibrar recortes e prompt.
