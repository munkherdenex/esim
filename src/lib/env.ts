import { z } from 'zod';

const optionalString = z
  .string()
  .trim()
  .transform((value) => (value === '' ? undefined : value))
  .optional();

const DEV_APP_SECRET = 'holbo-development-secret-do-not-use-in-production';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_URL: z.string().url().default('http://localhost:3000'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().url(),
  /**
   * Signs QPay callback URLs, "My eSIM" lookup sessions, and admin sessions.
   * Required (>= 32 chars) in production.
   */
  APP_SECRET: optionalString.pipe(z.string().min(32).optional()),
  /** Set to true only for staging environments that intentionally run mock providers. */
  ALLOW_MOCK_PROVIDERS: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),

  ESIM_PROVIDER: z.enum(['mock', 'esim-access']).default('mock'),
  ESIM_ACCESS_CODE: optionalString,
  ESIM_ACCESS_SECRET: optionalString,
  ESIM_WEBHOOK_SECRET: optionalString.pipe(z.string().min(32).optional()),

  USD_TO_MNT_RATE: z.coerce.number().positive().optional(),
  DEFAULT_MARKUP_PERCENT: z.coerce.number().nonnegative().optional(),
  ROUNDING_STEP_MNT: z.coerce.number().int().positive().optional(),

  QPAY_PROVIDER: z.enum(['mock', 'qpay']).default('mock'),
  QPAY_ENVIRONMENT: z.enum(['sandbox', 'production']).default('sandbox'),
  QPAY_CLIENT_ID: optionalString,
  QPAY_CLIENT_SECRET: optionalString,
  /** The merchant invoice code assigned by QPay (sandbox: TEST_INVOICE). */
  QPAY_INVOICE_CODE: optionalString,

  RESEND_API_KEY: optionalString,
  RESEND_FROM_EMAIL: optionalString.pipe(z.string().email().optional()),
  ORDER_TOKEN_ENCRYPTION_KEY: optionalString.pipe(
    z.string().regex(/^[a-fA-F0-9]{64}$/).optional(),
  ),

  ADMIN_USERNAME: optionalString,
  /** Output of `npm run admin:hash-password`. */
  ADMIN_PASSWORD_HASH: optionalString,

  SUPPORT_PHONE: optionalString,
  SUPPORT_EMAIL: optionalString.pipe(z.string().email().optional()),
});

type ParsedEnv = z.infer<typeof envSchema>;
export type Env = Omit<ParsedEnv, 'APP_SECRET'> & { APP_SECRET: string };

function requireTogether(
  value: ParsedEnv,
  context: z.RefinementCtx,
  keys: readonly (keyof ParsedEnv)[],
  reason: string,
) {
  for (const key of keys) {
    if (!value[key]) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: [key],
        message: `${key} is required ${reason}`,
      });
    }
  }
}

function parseEnv(source: NodeJS.ProcessEnv): Env {
  const parsed = envSchema
    .superRefine((value, context) => {
      if (value.ESIM_PROVIDER === 'esim-access') {
        requireTogether(
          value,
          context,
          ['ESIM_ACCESS_CODE', 'ESIM_ACCESS_SECRET'],
          'when ESIM_PROVIDER=esim-access',
        );
      }
      if (value.QPAY_PROVIDER === 'qpay') {
        requireTogether(
          value,
          context,
          ['QPAY_CLIENT_ID', 'QPAY_CLIENT_SECRET', 'QPAY_INVOICE_CODE'],
          'when QPAY_PROVIDER=qpay',
        );
      }
      if (Boolean(value.RESEND_API_KEY) !== Boolean(value.RESEND_FROM_EMAIL)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['RESEND_FROM_EMAIL'],
          message: 'RESEND_API_KEY and RESEND_FROM_EMAIL must be configured together',
        });
      }
      if (value.RESEND_API_KEY && !value.ORDER_TOKEN_ENCRYPTION_KEY) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['ORDER_TOKEN_ENCRYPTION_KEY'],
          message: 'ORDER_TOKEN_ENCRYPTION_KEY is required when delivery email is enabled',
        });
      }
      if (Boolean(value.ADMIN_USERNAME) !== Boolean(value.ADMIN_PASSWORD_HASH)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['ADMIN_PASSWORD_HASH'],
          message: 'ADMIN_USERNAME and ADMIN_PASSWORD_HASH must be configured together',
        });
      }
      // `next build` runs with NODE_ENV=production but without runtime secrets.
      const isBuildPhase = process.env.NEXT_PHASE === 'phase-production-build';
      if (value.NODE_ENV === 'production' && !isBuildPhase) {
        if (!value.APP_SECRET) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['APP_SECRET'],
            message: 'APP_SECRET (>= 32 random characters) is required in production',
          });
        }
        if (
          !value.ALLOW_MOCK_PROVIDERS &&
          (value.ESIM_PROVIDER === 'mock' || value.QPAY_PROVIDER === 'mock')
        ) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['ESIM_PROVIDER'],
            message:
              'Mock eSIM/QPay providers are refused in production; set ALLOW_MOCK_PROVIDERS=true only for staging',
          });
        }
      }
    })
    .parse(source);

  return { ...parsed, APP_SECRET: parsed.APP_SECRET ?? DEV_APP_SECRET };
}

export const env: Env = parseEnv(process.env);

export const isMockPaymentAllowed =
  env.QPAY_PROVIDER === 'mock' &&
  (env.NODE_ENV !== 'production' || env.ALLOW_MOCK_PROVIDERS);

export const isAdminConfigured = Boolean(
  env.ADMIN_USERNAME && env.ADMIN_PASSWORD_HASH,
);
