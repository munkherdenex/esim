import { asc, desc, max } from 'drizzle-orm';
import { db } from '@/db';
import { packages } from '@/db/schema';
import { formatPriceMnt, getCountryByCode } from '@/lib/catalog';
import { requireAdmin } from '@/server/admin/session';
import { getPricingConfig } from '@/server/pricing/get-pricing-config';
import { syncPackagesAction, updatePackageAction, updatePricingAction } from '../../actions';
import { formatDateTime } from '../status-badge';

const input = 'min-h-9 rounded-lg border border-[#dce4db] bg-white px-2 text-sm';

export default async function AdminPackagesPage() {
  await requireAdmin();

  const [rows, [lastSync], pricing] = await Promise.all([
    db
      .select()
      .from(packages)
      .orderBy(desc(packages.isActive), asc(packages.countryCode), asc(packages.sortOrder), asc(packages.priceMnt)),
    db.select({ at: max(packages.lastSyncedAt) }).from(packages),
    getPricingConfig().catch(() => undefined),
  ]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Packages &amp; pricing</h1>
          <p className="mt-1 text-sm text-[#718078]">
            Last provider sync: {formatDateTime(lastSync?.at ?? null)}. New packages from the provider
            are hidden until you activate them.
          </p>
        </div>
        <form action={syncPackagesAction}>
          <button className="rounded-full border border-[#6b8c77] px-4 py-2 text-sm font-bold text-[#326348] hover:bg-[#eef7f0]">
            Sync from provider now
          </button>
        </form>
      </div>

      <form action={updatePricingAction} className="rounded-2xl border border-[#e4eae1] bg-white p-4">
        <h2 className="font-bold">Pricing formula</h2>
        <p className="mt-1 text-xs text-[#718078]">
          Price = provider cost (USD) × exchange rate × (1 + markup%), rounded up to the step. Saving
          re-syncs packages; manually overridden prices are kept.
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-3 text-sm">
          <label className="font-semibold">
            USD → MNT rate
            <input name="usd_to_mnt" type="number" step="0.01" min="1" required defaultValue={pricing?.usdToMnt} className={`mt-1 block w-32 ${input}`} />
          </label>
          <label className="font-semibold">
            Markup %
            <input name="default_markup_percent" type="number" step="0.1" min="0" required defaultValue={pricing?.markupPercent} className={`mt-1 block w-28 ${input}`} />
          </label>
          <label className="font-semibold">
            Round up to (₮)
            <input name="rounding_step_mnt" type="number" step="1" min="1" required defaultValue={pricing?.roundingStepMnt} className={`mt-1 block w-28 ${input}`} />
          </label>
          <button className="min-h-9 rounded-full bg-[#173b33] px-4 text-sm font-bold text-white">
            Save &amp; re-sync
          </button>
        </div>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-[#e4eae1] bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#eef1ec] text-xs uppercase tracking-wide text-[#829087]">
            <tr>
              <th className="px-3 py-3">Package</th>
              <th className="px-3 py-3">Cost</th>
              <th className="px-3 py-3">Price</th>
              <th className="px-3 py-3">Margin</th>
              <th className="px-3 py-3">Settings</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-[#718078]">No packages yet. Click “Sync from provider now”.</td></tr>
            )}
            {rows.map((item) => {
              const costMnt = pricing ? item.costUsd * pricing.usdToMnt : undefined;
              const marginMnt = costMnt !== undefined ? item.priceMnt - costMnt : undefined;
              const country = getCountryByCode(item.countryCode);
              return (
                <tr key={item.id} className={`border-b border-[#eef1ec] align-top last:border-0 ${item.isActive ? '' : 'opacity-70'}`}>
                  <td className="px-3 py-3">
                    <p className="font-semibold">
                      {country?.englishName ?? item.countryCode} · {item.dataGb} GB · {item.validityDays}d
                    </p>
                    <p className="font-mono text-xs text-[#718078]">{item.providerPackageCode}</p>
                    {!country && (
                      <p className="mt-1 text-xs text-[#a54232]">No storefront page for this country yet</p>
                    )}
                  </td>
                  <td className="px-3 py-3">${item.costUsd.toFixed(2)}</td>
                  <td className="px-3 py-3 font-semibold">
                    {formatPriceMnt(item.priceMnt)}
                    {item.priceOverridden && <span className="block text-xs font-normal text-[#2a4f8a]">manual</span>}
                  </td>
                  <td className={`px-3 py-3 ${marginMnt !== undefined && marginMnt <= 0 ? 'font-bold text-[#a54232]' : ''}`}>
                    {marginMnt !== undefined ? formatPriceMnt(Math.round(marginMnt)) : '—'}
                  </td>
                  <td className="px-3 py-3">
                    <form action={updatePackageAction} className="flex flex-wrap items-center gap-3">
                      <input type="hidden" name="id" value={item.id} />
                      <label className="flex items-center gap-1.5">
                        <input type="checkbox" name="isActive" defaultChecked={item.isActive} className="size-4 accent-[#173b33]" />
                        Active
                      </label>
                      {item.countryCode === 'CN' && (
                        <label className="flex items-center gap-1.5" title="Only tick if the provider confirms Google/Facebook/Instagram work without VPN">
                          <input type="checkbox" name="supportsChinaSocialApps" defaultChecked={item.supportsChinaSocialApps} className="size-4 accent-[#173b33]" />
                          Social apps OK
                        </label>
                      )}
                      <label className="flex items-center gap-1.5">
                        Sort
                        <input name="sortOrder" type="number" defaultValue={item.sortOrder} className={`w-16 ${input}`} />
                      </label>
                      <label className="flex items-center gap-1.5">
                        Price override ₮
                        <input
                          name="priceOverrideMnt"
                          type="number"
                          min="100"
                          step="100"
                          placeholder="auto"
                          defaultValue={item.priceOverridden ? item.priceMnt : ''}
                          className={`w-28 ${input}`}
                        />
                      </label>
                      <button className="rounded-full bg-[#173b33] px-3 py-1.5 text-xs font-bold text-white">Save</button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
