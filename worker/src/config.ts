import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  SUPABASE_URL: z.string().url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  ANTHROPIC_API_KEY: z.string().min(1),
  POLL_INTERVAL_MS: z.coerce.number().int().positive().default(2000),
  MAX_JOB_DURATION_MS: z.coerce.number().int().positive().default(120000),
  // Ingestion worker
  BOOTS_BRAIN_URL: z.string().url().optional(),
  BRAIN_API_SECRET: z.string().min(1).optional(),
  EMBEDDING_BATCH_SIZE: z.coerce.number().int().positive().default(32),
  INTEGRATIONS_USE_FIXTURES: z.enum(['true', 'false']).default('false').transform(v => v === 'true'),
  TOKEN_REFRESH_SKEW_SECONDS: z.coerce.number().int().nonneg().default(60),
  INGESTION_POLL_INTERVAL_MS: z.coerce.number().int().positive().default(5000),
  GMAIL_INITIAL_SYNC_MAX_THREADS: z.coerce.number().int().positive().default(500),
  DRIVE_INITIAL_SYNC_MAX_FILES: z.coerce.number().int().positive().default(200),
});

export type Config = z.infer<typeof envSchema>;

let _config: Config | null = null;

export function getConfig(): Config {
  if (!_config) {
    const result = envSchema.safeParse(process.env);
    if (!result.success) {
      console.error('Invalid environment variables:', result.error.format());
      process.exit(1);
    }
    _config = result.data;
  }
  return _config;
}
