# Testes de aceite

## Resultado desta entrega

- Lint, tipos, 12 testes automatizados, E2E, build e auditoria de dependências executados localmente.
- E2E usa PostgreSQL real, upload multipart real e JPEG reencodado; cobre cadastro, revisão, publicação, dashboard, histórico, reabertura e proteções de segurança.
- Gemini validado em duas chamadas manuais, fora da CI: 8/8 ofertas em página densa com quatro recortes e 3/3 em página única para validar base de preço.
- Nenhum retry automático e uma chamada de provider por tentativa, confirmado por auditoria persistida.

## Fundação

- `pnpm install`, lint, tipos, testes e build concluem sem erro.
- `docker compose config` é válido.
- Compose inicia Postgres, API, web e Caddy.
- `/api/health` confirma API e banco.
- Migration funciona em banco vazio.

## Requisição única

- Manifesto com uma página gera uma chamada ao SDK.
- Manifesto com dez mídias continua gerando uma chamada ao SDK.
- Página dividida não inclui mídia da página inteira.
- Duas páginas podem escolher estratégias diferentes.
- Conjunto acima do orçamento é rejeitado antes da chamada.
- Resposta incompatível com o schema não é persistida como oferta válida.
- `provider_request_count` registra o número real de chamadas.

## Matching

- `MANTEIGA FRIMESA C/SAL 200G` equivale a `Manteiga Frimesa com sal 200 g`.
- Com sal e sem sal não equivalem.
- 2 L e 1,5 L não equivalem.
- Marca ausente exige revisão.
- Produto a granel por 100 g converte corretamente para kg.
- Um bloco com múltiplas variantes pode gerar mais de uma oferta após revisão.

## Confirmação

- Oferta sem produto não pode ser confirmada.
- Flyer com oferta pendente não pode ser confirmado.
- Falha no meio da confirmação desfaz a transação.
- Rascunhos e ofertas rejeitadas não aparecem no histórico.

## Segurança e operação

- Arquivo com extensão falsa é rejeitado.
- EXIF não sai do preprocessador.
- Chave Gemini não aparece no bundle web ou logs.
- Banco não publica porta no Compose de produção.
- Backup contém dump e folhetos.
- Restore foi testado em ambiente descartável.
- Deploy publica o SHA solicitado e verifica healthcheck.
