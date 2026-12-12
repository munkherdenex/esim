import Link from 'next/link';
import { and, desc, eq, ilike, or, type SQL } from 'drizzle-orm';
import { db } from '@/db';
import { orders, orderStatus, packages } from '@/db/schema';
import { formatPriceMnt, getCountryByCode } from '@/lib/catalog';
import { requireAdmin } from '@/server/admin/session';
import { formatDateTime, StatusBadge } from '../status-badge';

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  await requireAdmin();
  const { q = '', status = '' } = await searchParams;
  const query = q.trim().slice(0, 100);
  const statusFilter = (orderStatus.enumValues as readonly string[]).includes(status)
    ? (status as (typeof orderStatus.enumValues)[number])
    : undefined;

  const conditions: SQL[] = [];
  if (statusFilter) conditions.push(eq(orders.status, statusFilter));
  if (query) {
    const pattern = `%${query.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    conditions.push(
      or(
        ilike(orders.publicCode, pattern),
        ilike(orders.customerPhone, pattern),
        ilike(orders.customerEmail, pattern),
      )!,
    );
  }

  const rows = await db
    .select({
      publicCode: orders.publicCode,
      status: orders.status,
      priceMnt: orders.priceMnt,
      customerPhone: orders.customerPhone,
      customerEmail: orders.customerEmail,
      createdAt: orders.createdAt,
      countryCode: packages.countryCode,
      dataGb: packages.dataGb,
      validityDays: packages.validityDays,
    })
    .from(orders)
    .innerJoin(packages, eq(orders.packageId, packages.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(orders.createdAt))
    .limit(200);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold tracking-tight">Orders</h1>
      <form className="flex flex-wrap gap-2">
        <input
          name="q"
          defaultValue={query}
          placeholder="Search order code, phone or email"
          className="min-h-10 min-w-64 flex-1 rounded-xl border border-[#dce4db] bg-white px-3 text-sm"
        />
        <select
          name="status"
          defaultValue={statusFilter ?? ''}
          className="min-h-10 rounded-xl border border-[#dce4db] bg-white px-3 text-sm"
        >
          <option value="">All statuses</option>
          {orderStatus.enumValues.map((value) => (
            <option key={value} value={value}>{value}</option>
          ))}
        </select>
        <button className="min-h-10 rounded-full bg-[#173b33] px-5 text-sm font-bold text-white">
          Search
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-[#e4eae1] bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[#eef1ec] text-xs uppercase tracking-wide text-[#829087]">
            <tr>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Package</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Created</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-[#718078]">No orders found.</td></tr>
            )}
            {rows.map((row) => (
              <tr key={row.publicCode} className="border-b border-[#eef1ec] last:border-0">
                <td className="px-4 py-3 font-mono font-semibold">
                  <Link href={`/admin/orders/${row.publicCode}`} className="hover:underline">
                    {row.publicCode}
                  </Link>
                </td>
                <td className="px-4 py-3"><StatusBadge status={row.status} /></td>
                <td className="px-4 py-3">
                  {getCountryByCode(row.countryCode)?.englishName ?? row.countryCode} · {row.dataGb} GB ·{' '}
                  {row.validityDays}d
                </td>
                <td className="px-4 py-3">{formatPriceMnt(row.priceMnt)}</td>
                <td className="px-4 py-3">
                  {row.customerPhone}
                  {row.customerEmail && (
                    <span className="block text-xs text-[#718078]">{row.customerEmail}</span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-[#718078]">{formatDateTime(row.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length === 200 && (
        <p className="text-xs text-[#718078]">Showing the latest 200 matches. Narrow your search to see older orders.</p>
      )}
    </div>
  );
}
