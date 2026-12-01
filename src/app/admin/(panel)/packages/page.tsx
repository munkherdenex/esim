import type { Metadata } from 'next';
import Link from 'next/link';
import { countries } from '@/lib/catalog';
import { listPackages } from '@/server/admin/queries';
import { requireAdmin } from '@/server/admin/session';
import { getPricingConfigOrNull } from '@/server/pricing/get-pricing-config';
import { syncPackagesAction, updatePackageAction } from '../../actions';
import { ActionButton } from '../../_components/action-button';
import { PackageRow } from '../../_components/package-row';
import { Card, formatDateTime, PageHeader } from '../../_components/ui';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Packages' };

type SearchParams = Promise<{ country?: string; type?: string }>;

export default async function AdminPackagesPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const country = countries.some((item) => item.code === params.country) ? params.country : undefined;
  const type = params.type === 'TOPUP' ? 'TOPUP' : 'BASE';
  const [rows, pricing] = await Promise.all([listPackages({ country, type }), getPricingConfigOrNull()]);

  const lastSynced = rows.reduce<Date | null>(
    (latest, row) => (row.lastSyncedAt && (!latest || row.lastSyncedAt > latest) ? row.lastSyncedAt : latest),
    null,
  );
  const activeCount = rows.filter((row) => row.isActive && row.providerAvailable).length;

  const filterHref = (next: { country?: string; type?: string }) => {
    const query = new URLSearchParams();
    const nextCountry = 'country' in next ? next.country : country;
    const nextType = next.type ?? type;
    if (nextCountry) query.set('country', nextCountry);
    if (nextType !== 'BASE') query.set('type', nextType);
    const text = query.toString();
    return text ? `/admin/packages?${text}` : '/admin/packages';
  };
  const chip = (active: boolean) =>
    `rounded-md px-3 py-1.5 text-sm font-medium ${active ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`;

  return (
    <>
      <PageHeader
        title="Packages"
        description={`${rows.length} ${type === 'BASE' ? 'eSIM' : 'top-up'} packages · ${activeCount} on sale · last synced ${formatDateTime(lastSynced)}`}
        actions={<ActionButton action={syncPackagesAction} label="Sync from eSIM Access" pendingLabel="Queuing…" variant="primary" />}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Link href={filterHref({ type: 'BASE' })} className={chip(type === 'BASE')}>
          eSIM packages
        </Link>
        <Link href={filterHref({ type: 'TOPUP' })} className={chip(type === 'TOPUP')}>
          Top-ups
        </Link>
        <span className="mx-2 h-5 w-px bg-slate-200" />
        <Link href={filterHref({ country: undefined })} className={chip(!country)}>
          All countries
        </Link>
        {countries.map((item) => (
          <Link key={item.code} href={filterHref({ country: item.code })} className={chip(country === item.code)}>
            {item.englishName}
          </Link>
        ))}
      </div>

      <Card className="mb-4">
        <ul className="list-disc space-y-1 pl-5 text-xs leading-5 text-slate-600">
          <li>
            New packages arrive <strong>inactive</strong>. Tick “Active” and Save to put a package on sale. Packages the
            provider stopped listing are greyed out and never sold.
          </li>
          <li>
            Price override: enter a whole ₮ amount to fix the price; leave blank to use the formula
            {pricing
              ? ` (cost × ${pricing.usdToMnt} ₮/$ × ${1 + pricing.markupPercent / 100}, rounded up to ₮${pricing.roundingStepMnt})`
              : ' (pricing is not configured yet — set it in Settings)'}
            .
          </li>
          <li>
            China: <strong>IP export</strong> outside CN (e.g. HK, highlighted) usually means traffic leaves mainland
            China, so Google/Facebook/Instagram work. Verify before ticking “Social apps” — customers rely on it.
          </li>
          <li>Starts on install = validity begins when the eSIM is installed (otherwise on first network connection).</li>
          {type === 'TOPUP' && (
            <li>Top-up packages are imported when a customer opens “My eSIM”; they are on sale by default.</li>
          )}
        </ul>
      </Card>

      <Card>
        {rows.length === 0 ? (
          <p className="text-sm text-slate-500">
            No packages yet. {type === 'BASE' ? 'Run a sync from eSIM Access.' : 'Top-ups appear after customers check their eSIM.'}
          </p>
        ) : (
          <div className="-mx-4 overflow-x-auto sm:mx-0">
            <table className="w-full min-w-[1100px] text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-2 py-2 pl-4 font-medium sm:pl-2">Active</th>
                  <th className="px-2 py-2 font-medium">Package</th>
                  <th className="px-2 py-2 font-medium">Plan</th>
                  <th className="px-2 py-2 text-right font-medium">Cost</th>
                  <th className="px-2 py-2 text-right font-medium">Price</th>
                  <th className="px-2 py-2 font-medium">Override ₮</th>
                  <th className="px-2 py-2 font-medium">IP export</th>
                  <th className="px-2 py-2 font-medium">Starts on install</th>
                  <th className="px-2 py-2 font-medium">Top-up</th>
                  <th className="px-2 py-2 font-medium">Social apps</th>
                  <th className="px-2 py-2 font-medium">Sort</th>
                  <th className="px-2 py-2 pr-4 font-medium sm:pr-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => {
                  const costMnt = pricing ? row.costUsd * pricing.usdToMnt : undefined;
                  const marginPreview =
                    costMnt && row.priceMnt > 0
                      ? `${Math.round(((row.priceMnt - costMnt) / row.priceMnt) * 100)}% margin`
                      : undefined;
                  return (
                    <PackageRow
                      key={row.id}
                      item={row}
                      action={updatePackageAction.bind(null, row.id)}
                      marginPreview={marginPreview}
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
