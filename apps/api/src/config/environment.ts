import { z } from 'zod';

const booleanString = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true');

export const EnvironmentSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  APP_ORIGIN: z.string().url().default('http://localhost:3000'),
  API_PORT: z.coerce.number().int().positive().default(3001),
  DATABASE_URL: z
    .string()
    .min(1)
    .default('postgresql://price_flyers:change-me@localhost:5432/price_flyers'),
  FILE_STORAGE_PATH: z.string().min(1).default('./data/flyers'),
  MAX_UPLOAD_MB: z.coerce.number().int().positive().max(100).default(20),
  MAX_PDF_PAGES: z.coerce.number().int().positive().max(100).default(10),
  EXTRACTION_PROVIDER: z.enum(['gemini', 'disabled']).default('disabled'),
  GEMINI_API_KEY: z.string().default(''),
  GEMINI_MODEL: z.string().min(1).default('gemini-3.5-flash-lite'),
  EXTRACTION_TIMEOUT_MS: z.coerce.number().int().positive().default(120_000),
  EXTRACTION_MAX_MEDIA_BYTES: z.coerce
    .number()
    .int()
    .positive()
    .max(16_000_000)
    .default(12_000_000),
  CHEAP_THRESHOLD_PERCENT: z.coerce.number().positive().default(10),
  EXPENSIVE_THRESHOLD_PERCENT: z.coerce.number().positive().default(10),
  MIN_HISTORY_OBSERVATIONS: z.coerce.number().int().min(2).default(6),
  HISTORY_WINDOW_DAYS: z.coerce.number().int().positive().default(90),
  SWAGGER_ENABLED: booleanString.default(true),
});

export type Environment = z.infer<typeof EnvironmentSchema>;

export function validateEnvironment(
  config: Record<string, unknown>,
): Environment {
  return EnvironmentSchema.parse(config);
}
