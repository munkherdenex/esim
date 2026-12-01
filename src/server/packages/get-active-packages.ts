import { and, asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { packages } from '@/db/schema';

/** Packages a customer can buy for a destination. */
export async function getActivePackages(countryCode: string) {
  return db
    .select({
      id: packages.id,
      countryCode: packages.countryCode,
      dataGb: packages.dataGb,
      validityDays: packages.validityDays,
      priceMnt: packages.priceMnt,
      supportsChinaSocialApps: packages.supportsChinaSocialApps,
      supportsTopUp: packages.supportsTopUp,
      validityStartsOnInstall: packages.validityStartsOnInstall,
      networkSpeed: packages.networkSpeed,
    })
    .from(packages)
    .where(
      and(
        eq(packages.countryCode, countryCode),
        eq(packages.packageType, 'BASE'),
        eq(packages.isActive, true),
        eq(packages.providerAvailable, true),
      ),
    )
    .orderBy(asc(packages.sortOrder), asc(packages.priceMnt));
}

/** Lowest active price per country, for the home page cards. */
export async function getStartingPrices(): Promise<Record<string, number>> {
  const rows = await db
    .select({ countryCode: packages.countryCode, priceMnt: packages.priceMnt })
    .from(packages)
    .where(
      and(
        eq(packages.packageType, 'BASE'),
        eq(packages.isActive, true),
        eq(packages.providerAvailable, true),
      ),
    );
  const result: Record<string, number> = {};
  for (const row of rows) {
    if (result[row.countryCode] === undefined || row.priceMnt < result[row.countryCode]) {
      result[row.countryCode] = row.priceMnt;
    }
  }
  return result;
}
