import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  CLIENT_URL: z.string().default('http://localhost:3000'),

  // Secrets used to sign JWTs. Use long random strings, different from each other.
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  ACCESS_TOKEN_TTL_MINUTES: z.coerce.number().default(15),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().default(7),

  // Performance checks
  LIGHTHOUSE_TIMEOUT_MS: z.coerce.number().default(120_000),
  CHECK_COOLDOWN_SECONDS: z.coerce.number().default(60),
  // Set to false if your MongoDB cluster doesn't support time-series collections
  MEASUREMENTS_TIME_SERIES: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),

  // Automatic checks. Off by default so development and tests never launch Chrome unexpectedly.
  SCHEDULER_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  SCHEDULER_TICK_MINUTES: z.coerce.number().positive().default(5), // how often we look for due sites
  CHECK_INTERVAL_HOURS: z.coerce.number().positive().default(24), // how often each site is measured
  RETRY_DELAY_MINUTES: z.coerce.number().positive().default(30), // wait before retrying a failure
  MAX_RETRIES: z.coerce.number().int().min(0).default(2), // retries before waiting a full interval
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const problems = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
  console.error(`Invalid environment variables:\n${problems.join('\n')}`);
  process.exit(1);
}

export const env = parsed.data;
