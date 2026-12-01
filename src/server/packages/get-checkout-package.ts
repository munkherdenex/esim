import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { packages } from '@/db/schema';
import { getCountryByCode } from '@/lib/catalog';

export async function getCheckoutPackage(packageId: string) {
  if (!z.string().uuid().safeParse(packageId).success) return undefined;
  const [item] = await db
    .select({
      id: packages.id,
      countryCode: packages.countryCode,
      dataGb: packages.dataGb,
      validityDays: packages.validityDays,
      priceMnt: packages.priceMnt,
      supportsChinaSocialApps: packages.supportsChinaSocialApps,
      supportsTopUp: packages.supportsTopUp,
      validityStartsOnInstall: packages.validityStartsOnInstall,
    })
    .from(packages)
    .where(
      and(
        eq(packages.id, packageId),
        eq(packages.packageType, 'BASE'),
        eq(packages.isActive, true),
        eq(packages.providerAvailable, true),
      ),
    )
    .limit(1);

  if (!item) return undefined;
  const country = getCountryByCode(item.countryCode);
  if (!country) return undefined;

  return { ...item, country };
}
