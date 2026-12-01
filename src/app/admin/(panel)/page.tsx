import type { Metadata } from 'next';
import Link from 'next/link';
import { formatPriceMnt } from '@/lib/catalog';
import { getDashboardStats, getRecentOrders, ORDER_STATUSES } from '@/server/admin/queries';
import { requireAdmin } from '@/server/admin/session';
import { getBalanceSettings } from '@/server/pricing/get-pricing-config';
import { refreshBalanceAction } from '../actions';
import { ActionButton } from '../_components/action-button';
import { OrdersTable } from '../_components/orders-table';
import { Card, formatDateTime, PageHeader, StatusBadge } from '../_components/ui';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Dashboard' };

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card>
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </Card>
  );
}

export default async function AdminDashboardPage() {
  await requireAdmin();
  const [stats, balance, recent] = await Promise.all([
    getDashboardStats(),
    getBalanceSettings(),
    getRecentOrders(10),
  ]);
  const failed = stats.byStatus.FAILED;
  const balanceUsd = balance.snapshot?.balanceUsd;
  const lowBalance = balanceUsd !== undefined && balanceUsd < balance.lowBalanceUsd;

  return (
    <>
      <PageHeader title="Dashboard" description="All times in Ulaanbaatar time." />

      {failed > 0 && (
        <Link
          href="/admin/orders?status=FAILED"
          className="mb-4 block rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800 hover:bg-red-100"
        >
          {failed} paid order{failed === 1 ? '' : 's'} failed fulfillment and need action (retry or refund) →
        </Link>
      )}
      {lowBalance && (
        <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>Low eSIM Access balance:</strong> ${balanceUsd.toFixed(2)} is below your ${balance.lowBalanceUsd}{' '}
          threshold. New orders will fail with “insufficient balance” once it runs out — top up the eSIM Access account.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Revenue today"
          value={formatPriceMnt(stats.today.revenue)}
          hint={`${stats.today.orderCount} paid order${stats.today.orderCount === 1 ? '' : 's'}`}
        />
        <Stat
          label="Revenue this month"
          value={formatPriceMnt(stats.month.revenue)}
          hint={`${stats.month.orderCount} paid order${stats.month.orderCount === 1 ? '' : 's'}`}
        />
        <Card>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">eSIM Access balance</p>
          <p className={`mt-1 text-2xl font-semibold ${lowBalance ? 'text-amber-700' : 'text-slate-900'}`}>
            {balanceUsd === undefined ? '—' : `$${balanceUsd.toFixed(2)}`}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {balance.snapshot ? `Checked ${formatDateTime(balance.snapshot.checkedAt)}` : 'Not checked yet'} · warn
            below ${balance.lowBalanceUsd}
          </p>
          <div className="mt-2">
            <ActionButton action={refreshBalanceAction} label="Refresh" pendingLabel="Checking…" />
          </div>
        </Card>
        <Stat
          label="Last package sync"
          value={stats.lastPackageSyncAt ? formatDateTime(stats.lastPackageSyncAt).split(',')[0] : 'Never'}
          hint={stats.lastPackageSyncAt ? formatDateTime(stats.lastPackageSyncAt) : 'Run a sync from Packages'}
        />
      </div>

      <Card title="Orders by status" className="mt-4">
        <div className="flex flex-wrap gap-2">
          {ORDER_STATUSES.map((status) => (
            <Link
              key={status}
              href={`/admin/orders?status=${status}`}
              className="flex items-center gap-2 rounded-md border border-slate-200 px-3 py-2 hover:bg-slate-50"
            >
              <StatusBadge status={status} />
              <span className="text-sm font-semibold">{stats.byStatus[status]}</span>
            </Link>
          ))}
        </div>
      </Card>

      <Card
        title="Recent orders"
        className="mt-4"
        actions={
          <Link href="/admin/orders" className="text-sm text-slate-600 hover:underline">
            View all →
          </Link>
        }
      >
        <OrdersTable rows={recent} />
      </Card>
    </>
  );
}
