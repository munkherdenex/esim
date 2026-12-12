import Link from 'next/link';
import { desc, eq, gte, sql } from 'drizzle-orm';
import { db } from '@/db';
import { orders, packages } from '@/db/schema';
import { formatPriceMnt } from '@/lib/catalog';
import { requireAdmin } from '@/server/admin/session';
import { formatDateTime, StatusBadge } from './status-badge';

export default async function AdminDashboardPage() {
  await requireAdmin();
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [statusCounts, [revenue], [activePackages], needsAttention, recent] =
    await Promise.all([
      db
        .select({ status: orders.status, count: sql<number>`count(*)::int` })
        .from(orders)
        .groupBy(orders.status),
      db
        .select({
          total: sql<number>`coalesce(sum(${orders.priceMnt}), 0)::int`,
          count: sql<number>`count(*)::int`,
        })
        .from(orders)
        .where(
          sql`${orders.status} = 'DELIVERED' and ${orders.paidAt} >= ${since}`,
        ),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(packages)
        .where(eq(packages.isActive, true)),
      db
        .select({
          publicCode: orders.publicCode,
          status: orders.status,
          customerPhone: orders.customerPhone,
          updatedAt: orders.updatedAt,
          errorMessage: orders.errorMessage,
        })
        .from(orders)
        .where(
          sql`${orders.status} = 'FAILED' or (${orders.status} in ('PAID','PROVISIONING') and ${orders.paidAt} < now() - interval '10 minutes') or ${orders.errorMessage} is not null and ${orders.status} = 'PENDING_PAYMENT'`,
        )
        .orderBy(desc(orders.updatedAt))
        .limit(20),
      db
        .select({
          publicCode: orders.publicCode,
          status: orders.status,
          priceMnt: orders.priceMnt,
          customerPhone: orders.customerPhone,
          createdAt: orders.createdAt,
        })
        .from(orders)
        .where(gte(orders.createdAt, since))
        .orderBy(desc(orders.createdAt))
        .limit(10),
    ]);

  const countFor = (status: string) =>
    statusCounts.find((row) => row.status === status)?.count ?? 0;

  const cards = [
    { label: 'Revenue (delivered, 30d)', value: formatPriceMnt(revenue.total) },
    { label: 'Delivered orders (30d)', value: revenue.count },
    { label: 'Failed — needs action', value: countFor('FAILED'), alert: countFor('FAILED') > 0 },
    { label: 'Active packages', value: activePackages.count, alert: activePackages.count === 0 },
  ];

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <div
            key={card.label}
            className={`rounded-2xl border bg-white p-4 ${card.alert ? 'border-[#e8b4a8]' : 'border-[#e4eae1]'}`}
          >
            <p className="text-xs font-semibold text-[#718078]">{card.label}</p>
            <p className={`mt-1 text-2xl font-bold ${card.alert ? 'text-[#a54232]' : ''}`}>
              {card.value}
            </p>
          </div>
        ))}
      </div>

      <section>
        <h2 className="mb-3 text-lg font-bold">Needs attention</h2>
        {needsAttention.length === 0 ? (
          <p className="rounded-2xl border border-[#e4eae1] bg-white p-4 text-sm text-[#718078]">
            Nothing needs attention. Paid orders stuck for over 10 minutes, failed orders, and
            invoices that failed to create will show up here.
          </p>
        ) : (
          <OrderTable rows={needsAttention.map((row) => ({ ...row, date: row.updatedAt }))} showError />
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">Recent orders</h2>
          <Link href="/admin/orders" className="text-sm font-semibold text-[#326348]">
            All orders →
          </Link>
        </div>
        <OrderTable rows={recent.map((row) => ({ ...row, date: row.createdAt }))} />
      </section>
    </div>
  );
}

function OrderTable({
  rows,
  showError = false,
}: {
  rows: Array<{
    publicCode: string;
    status: string;
    customerPhone: string;
    date: Date;
    priceMnt?: number;
    errorMessage?: string | null;
  }>;
  showError?: boolean;
}) {
  if (rows.length === 0) {
    return (
      <p className="rounded-2xl border border-[#e4eae1] bg-white p-4 text-sm text-[#718078]">
        No orders yet.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto rounded-2xl border border-[#e4eae1] bg-white">
      <table className="w-full text-left text-sm">
        <tbody>
          {rows.map((row) => (
            <tr key={row.publicCode} className="border-b border-[#eef1ec] last:border-0">
              <td className="px-4 py-3 font-mono font-semibold">
                <Link href={`/admin/orders/${row.publicCode}`} className="hover:underline">
                  {row.publicCode}
                </Link>
              </td>
              <td className="px-4 py-3"><StatusBadge status={row.status} /></td>
              <td className="px-4 py-3">{row.customerPhone}</td>
              {row.priceMnt !== undefined && (
                <td className="px-4 py-3">{formatPriceMnt(row.priceMnt)}</td>
              )}
              {showError && (
                <td className="max-w-xs truncate px-4 py-3 text-xs text-[#a54232]">
                  {row.errorMessage ?? ''}
                </td>
              )}
              <td className="px-4 py-3 text-right text-xs text-[#718078]">{formatDateTime(row.date)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
