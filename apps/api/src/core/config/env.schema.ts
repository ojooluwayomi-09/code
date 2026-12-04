import { z } from 'zod';

const bool = z.enum(['true', 'false']).transform((v) => v === 'true');

/** Every environment variable the API reads. The app refuses to start if this fails. */
export const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  ROLE: z.enum(['http', 'worker']).default('http'),
  PORT: z.coerce.number().int().default(4000),
  WEB_ORIGIN: z.string().url(),
  /**
   * How many proxies sit in front of the API (used to find each visitor's real IP for rate limits).
   * 1 = one proxy (local dev, Caddy). Railway with the website calling the API's public address: 2.
   * Hostinger behind Cloudflare + Caddy: 2. Too high lets visitors fake their IP; too low makes everyone share one limit.
   */
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(1),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().optional(),
  /** How often domain events are delivered from the outbox, in ms. 0 turns delivery off (tests). */
  OUTBOX_POLL_MS: z.coerce.number().int().min(0).default(1000),

  JWT_ACCESS_SECRET: z.string().min(32),
  OTP_HASH_SECRET: z.string().min(32),
  COOKIE_SECURE: bool.default(false),

  STORAGE_PROVIDER: z.enum(['local', 'r2']).default('local'),
  STORAGE_LOCAL_DIR: z.string().default('.storage'),
  STORAGE_SIGNING_SECRET: z.string().min(32).optional(),
  /** Local storage only: the API's address as the browser sees it (default http://localhost:PORT). */
  STORAGE_LOCAL_UPLOAD_URL: z.string().url().optional(),
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_PUBLIC_BUCKET: z.string().default('r2t-public'),
  R2_PRIVATE_BUCKET: z.string().default('r2t-private'),
  R2_PUBLIC_BASE_URL: z.string().url().optional(),

  SMS_PROVIDER: z.enum(['console', 'termii']).default('console'),
  TERMII_API_KEY: z.string().optional(),
  TERMII_SENDER_ID: z.string().default('Ready2Teach'),
  TERMII_BASE_URL: z.string().url().default('https://api.ng.termii.com'),

  /** Sign in with Google: create an OAuth client in Google Cloud Console (see docs/playbooks/google-sign-in.md). */
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),

  EMAIL_PROVIDER: z.enum(['console', 'mailpit', 'resend']).default('console'),
  EMAIL_FROM: z.string().email().default('hello@ready2teach.ng'),
  MAILPIT_URL: z.string().url().default('http://localhost:8035'),
  RESEND_API_KEY: z.string().optional(),
});

export type AppConfig = z.infer<typeof EnvSchema>;

export function loadConfig(source: NodeJS.ProcessEnv = process.env): AppConfig {
  // Treat `KEY=` (empty) as not set, so optional values in .env files can be left blank.
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, v]) => v !== undefined && v !== ''));
  const parsed = EnvSchema.safeParse(cleaned);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  const config = parsed.data;
  if (config.NODE_ENV === 'production') {
    if (!config.COOKIE_SECURE) throw new Error('COOKIE_SECURE must be true in production');
    if (config.SMS_PROVIDER === 'console') throw new Error('SMS_PROVIDER=console is not allowed in production');
    if (config.EMAIL_PROVIDER !== 'resend') throw new Error('EMAIL_PROVIDER must be resend in production');
    if (config.STORAGE_PROVIDER === 'local') throw new Error('STORAGE_PROVIDER=local is not allowed in production');
  }
  if (config.STORAGE_PROVIDER === 'local' && !config.STORAGE_SIGNING_SECRET) {
    throw new Error('STORAGE_SIGNING_SECRET (32+ chars) is required when STORAGE_PROVIDER=local');
  }
  if (config.EMAIL_PROVIDER === 'resend' && !config.RESEND_API_KEY) throw new Error('RESEND_API_KEY is required when EMAIL_PROVIDER=resend');
  if (config.STORAGE_PROVIDER === 'r2') {
    const missing = (['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_PUBLIC_BASE_URL'] as const).filter((k) => !config[k]);
    if (missing.length) throw new Error(`STORAGE_PROVIDER=r2 needs: ${missing.join(', ')}`);
  }
  return config;
}
