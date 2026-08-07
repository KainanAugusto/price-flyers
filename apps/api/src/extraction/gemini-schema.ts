const unsupportedKeywords = new Set([
  '$schema',
  'default',
  'exclusiveMaximum',
  'exclusiveMinimum',
  'maxLength',
  'minLength',
  'pattern',
]);

export function toGeminiJsonSchema(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(toGeminiJsonSchema);
  if (!value || typeof value !== 'object') return value;

  const source = value as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(source)) {
    if (unsupportedKeywords.has(key)) continue;
    if (key === 'const') {
      result.enum = [toGeminiJsonSchema(child)];
      continue;
    }
    result[key] = toGeminiJsonSchema(child);
  }
  return result;
}
