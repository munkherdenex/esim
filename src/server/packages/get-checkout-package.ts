import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { packages } from '@/db/schema';
import { getCountryByCode } from '@/lib/catalog';

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getCheckoutPackage(packageId: string) {
  // Postgres rejects malformed UUIDs with an error; treat them as "not found".
  if (!uuidPattern.test(packageId)) return undefined;

  const [item] = await db
    .select({
      id: packages.id,
      countryCode: packages.countryCode,
      dataGb: packages.dataGb,
      validityDays: packages.validityDays,
      priceMnt: packages.priceMnt,
      supportsChinaSocialApps: packages.supportsChinaSocialApps,
    })
    .from(packages)
    .where(and(eq(packages.id, packageId), eq(packages.isActive, true)))
    .limit(1);

  if (!item) return undefined;
  const country = getCountryByCode(item.countryCode);
  if (!country) return undefined;

  return { ...item, country };
}
