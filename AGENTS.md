# Project instructions

- Preserve the core rule: comparisons are only between confirmed records sharing the same exact `product_id`.
- One extraction attempt must perform exactly one multimodal inference request containing the entire prepared media manifest.
- For a tiled page, send the necessary crops only; do not also send a redundant full-page image.
- Treat model output as untrusted and validate it with the shared Zod schema.
- Never make live Gemini calls in automated tests or CI.
- Keep manual offer entry available when extraction is unavailable.
- Use migrations for every database change; never enable TypeORM schema synchronization.
- Keep secrets server-side and out of logs, fixtures, images and source control.
- Do not add queues, caches, vector databases or additional infrastructure without measured evidence and an ADR.
- Use `numeric` for monetary database values and strings at JSON boundaries.
- Add focused tests for normalization, matching, unit conversion and confirmation rules.
