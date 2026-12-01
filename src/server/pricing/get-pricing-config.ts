import { inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { env } from '@/lib/env';
import { db } from '@/db';
import { settings } from '@/db/schema';

export const SETTING_KEYS = {
  usdToMnt: 'usd_to_mnt',
  markupPercent: 'default_markup_percent',
  roundingStepMnt: 'rounding_step_mnt',
  lowBalanceUsd: 'low_balance_usd',
  providerBalance: 'esim_provider_balance',
} as const;

export interface PricingConfig {
  usdToMnt: number;
  markupPercent: number;
  roundingStepMnt: number;
}

export const pricingConfigSchema = z.object({
  usdToMnt: z.number().positive().max(100_000),
  markupPercent: z.number().nonnegative().max(1000),
  roundingStepMnt: z.number().int().positive().max(100_000),
});

async function readSettings(keys: string[]): Promise<Map<string, unknown>> {
  const rows = await db.select().from(settings).where(inArray(settings.key, keys));
  return new Map(rows.map((row) => [row.key, row.value]));
}

/** Pricing settings from the admin-editable table, falling back to env vars. */
export async function getPricingConfig(): Promise<PricingConfig> {
  const stored = await readSettings([
    SETTING_KEYS.usdToMnt,
    SETTING_KEYS.markupPercent,
    SETTING_KEYS.roundingStepMnt,
  ]);
  const parsed = pricingConfigSchema.safeParse({
    usdToMnt: stored.get(SETTING_KEYS.usdToMnt) ?? env.USD_TO_MNT_RATE,
    markupPercent: stored.get(SETTING_KEYS.markupPercent) ?? env.DEFAULT_MARKUP_PERCENT,
    roundingStepMnt: stored.get(SETTING_KEYS.roundingStepMnt) ?? env.ROUNDING_STEP_MNT,
  });
  if (!parsed.success) {
    throw new Error(
      'Pricing is not configured: set the USD→MNT rate, markup % and rounding step in /admin/settings (or USD_TO_MNT_RATE, DEFAULT_MARKUP_PERCENT, ROUNDING_STEP_MNT)',
    );
  }
  return parsed.data;
}

export async function getPricingConfigOrNull(): Promise<PricingConfig | null> {
  try {
    return await getPricingConfig();
  } catch {
    return null;
  }
}

export async function writeSetting(key: string, value: unknown): Promise<void> {
  await db
    .insert(settings)
    .values({ key, value, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value: sql`EXCLUDED.value`, updatedAt: new Date() },
    });
}

export async function savePricingConfig(config: PricingConfig): Promise<void> {
  const valid = pricingConfigSchema.parse(config);
  await db.transaction(async (transaction) => {
    for (const [key, value] of [
      [SETTING_KEYS.usdToMnt, valid.usdToMnt],
      [SETTING_KEYS.markupPercent, valid.markupPercent],
      [SETTING_KEYS.roundingStepMnt, valid.roundingStepMnt],
    ] as const) {
      await transaction
        .insert(settings)
        .values({ key, value, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: settings.key,
          set: { value: sql`EXCLUDED.value`, updatedAt: new Date() },
        });
    }
  });
}

export interface ProviderBalanceSnapshot {
  balanceUsd: number;
  checkedAt: string;
}

const balanceSnapshotSchema = z.object({
  balanceUsd: z.number(),
  checkedAt: z.string(),
});

export async function getBalanceSettings(): Promise<{
  lowBalanceUsd: number;
  snapshot: ProviderBalanceSnapshot | null;
}> {
  const stored = await readSettings([SETTING_KEYS.lowBalanceUsd, SETTING_KEYS.providerBalance]);
  const lowBalance = z.number().nonnegative().safeParse(stored.get(SETTING_KEYS.lowBalanceUsd));
  const snapshot = balanceSnapshotSchema.safeParse(stored.get(SETTING_KEYS.providerBalance));
  return {
    lowBalanceUsd: lowBalance.success ? lowBalance.data : 50,
    snapshot: snapshot.success ? snapshot.data : null,
  };
}
