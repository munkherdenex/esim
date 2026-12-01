import { and, eq, inArray, notInArray, sql } from 'drizzle-orm';
import { db } from '@/db';
import { packages } from '@/db/schema';
import { countries } from '@/lib/catalog';
import type { EsimPackage, EsimProvider } from '@/server/esim';
import { calculatePriceMnt } from '@/server/pricing/calculate-price';
import type { PricingConfig } from '@/server/pricing/get-pricing-config';

export interface SyncSummary {
  byCountry: Record<string, number>;
  skipped: number;
  markedUnavailable: number;
}

/**
 * Imports single-country, fixed-volume BASE packages for every country in the
 * catalog. New packages arrive inactive so an admin decides what is sold.
 * Admin choices (active flag, price override, social-apps flag, sort order)
 * survive re-syncs; packages the provider stopped listing are marked
 * unavailable rather than deleted, because orders reference them.
 */
export async function syncPackages(
  provider: EsimProvider,
  pricing: PricingConfig,
): Promise<SyncSummary> {
  const summary: SyncSummary = { byCountry: {}, skipped: 0, markedUnavailable: 0 };
  const syncedAt = new Date();

  for (const country of countries) {
    const result = await provider.listPackages({ type: 'BASE', locationCode: country.code });
    const singleCountry = result.packages.filter(
      (item) => item.countryCode === country.code,
    );
    summary.skipped += result.skipped + (result.packages.length - singleCountry.length);
    summary.byCountry[country.code] = singleCountry.length;

    await db.transaction(async (transaction) => {
      for (const item of singleCountry) {
        await upsertPackage(transaction, item, 'BASE', pricing, syncedAt, country.name);
      }
      const seenCodes = singleCountry.map((item) => item.providerPackageCode);
      const missing = await transaction
        .update(packages)
        .set({ providerAvailable: false, updatedAt: syncedAt })
        .where(
          and(
            eq(packages.countryCode, country.code),
            eq(packages.packageType, 'BASE'),
            eq(packages.providerAvailable, true),
            seenCodes.length
              ? notInArray(packages.providerPackageCode, seenCodes)
              : undefined,
          ),
        )
        .returning({ id: packages.id });
      summary.markedUnavailable += missing.length;
    });
  }

  return summary;
}

type Executor = Parameters<Parameters<typeof db.transaction>[0]>[0] | typeof db;

export async function upsertPackage(
  executor: Executor,
  item: EsimPackage,
  type: 'BASE' | 'TOPUP',
  pricing: PricingConfig,
  syncedAt: Date,
  countryNameMn?: string,
): Promise<void> {
  const priceMnt = calculatePriceMnt({
    costUsd: item.costUsd,
    usdToMnt: pricing.usdToMnt,
    markupPercent: pricing.markupPercent,
    roundingStepMnt: pricing.roundingStepMnt,
  });

  await executor
    .insert(packages)
    .values({
      providerPackageCode: item.providerPackageCode,
      providerSlug: item.providerSlug ?? null,
      providerName: item.providerName,
      packageType: type,
      countryCode: item.countryCode,
      countryNameMn: countryNameMn ?? null,
      dataGb: item.dataGb,
      validityDays: item.validityDays,
      costUsd: item.costUsd,
      priceMnt,
      ipExport: item.ipExport ?? null,
      networkSpeed: item.networkSpeed ?? null,
      supportsTopUp: item.supportsTopUp,
      validityStartsOnInstall: item.validityStartsOnInstall,
      // Top-ups are only offered for the eSIM they were listed for, so they are
      // sellable by default; BASE packages wait for an admin to curate them.
      isActive: type === 'TOPUP',
      providerAvailable: true,
      lastSyncedAt: syncedAt,
      updatedAt: syncedAt,
    })
    .onConflictDoUpdate({
      target: packages.providerPackageCode,
      set: {
        providerSlug: item.providerSlug ?? null,
        providerName: item.providerName,
        countryCode: item.countryCode,
        countryNameMn: sql`COALESCE(${packages.countryNameMn}, EXCLUDED.country_name_mn)`,
        dataGb: item.dataGb,
        validityDays: item.validityDays,
        costUsd: item.costUsd,
        priceMnt: sql`CASE WHEN ${packages.priceOverridden} THEN ${packages.priceMnt} ELSE EXCLUDED.price_mnt END`,
        ipExport: item.ipExport ?? null,
        networkSpeed: item.networkSpeed ?? null,
        supportsTopUp: item.supportsTopUp,
        validityStartsOnInstall: item.validityStartsOnInstall,
        providerAvailable: true,
        lastSyncedAt: syncedAt,
        updatedAt: syncedAt,
      },
    });
}

/** Re-applies the pricing formula to every package without an admin override. */
export async function repriceAllPackages(pricing: PricingConfig): Promise<number> {
  const rows = await db
    .select({ id: packages.id, costUsd: packages.costUsd })
    .from(packages)
    .where(eq(packages.priceOverridden, false));
  const now = new Date();
  await db.transaction(async (transaction) => {
    for (const row of rows) {
      await transaction
        .update(packages)
        .set({ priceMnt: calculatePriceMnt({ costUsd: row.costUsd, ...pricing }), updatedAt: now })
        .where(eq(packages.id, row.id));
    }
  });
  return rows.length;
}

export async function setPackagesActive(ids: string[], isActive: boolean) {
  if (ids.length === 0) return;
  await db
    .update(packages)
    .set({ isActive, updatedAt: new Date() })
    .where(inArray(packages.id, ids));
}
