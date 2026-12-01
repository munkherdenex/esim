import type { Metadata } from 'next';
import Link from 'next/link';
import { listOrders, ORDER_STATUSES, ORDERS_PAGE_SIZE } from '@/server/admin/queries';
import { requireAdmin } from '@/server/admin/session';
import type { OrderStatus } from '@/server/orders/state-machine';
import { OrdersTable } from '../../_components/orders-table';
import { Card, inputClass, PageHeader } from '../../_components/ui';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Orders' };

type SearchParams = Promise<{ status?: string; kind?: string; q?: string; page?: string }>;

export default async function AdminOrdersPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const status = ORDER_STATUSES.includes(params.status as OrderStatus)
    ? (params.status as OrderStatus)
    : undefined;
  const kind = params.kind === 'ESIM' || params.kind === 'TOPUP' ? params.kind : undefined;
  const q = params.q?.slice(0, 100) || undefined;
  const page = Math.max(1, Math.min(10_000, Number.parseInt(params.page ?? '1', 10) || 1));

  const { rows, total } = await listOrders({ status, kind, q, page });
  const pageCount = Math.max(1, Math.ceil(total / ORDERS_PAGE_SIZE));

  const pageHref = (target: number) => {
    const query = new URLSearchParams();
    if (status) query.set('status', status);
    if (kind) query.set('kind', kind);
    if (q) query.set('q', q);
    if (target > 1) query.set('page', String(target));
    const text = query.toString();
    return text ? `/admin/orders?${text}` : '/admin/orders';
  };

  return (
    <>
      <PageHeader title="Orders" description={`${total} order${total === 1 ? '' : 's'} match`} />
      <Card className="mb-4">
        <form className="flex flex-wrap items-end gap-3" action="/admin/orders">
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
            Search
            <input
              name="q"
              defaultValue={q}
              placeholder="Code, phone, ICCID, esimTranNo"
              className={`${inputClass} w-64`}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
            Status
            <select name="status" defaultValue={status ?? ''} className={inputClass}>
              <option value="">All</option>
              {ORDER_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
            Kind
            <select name="kind" defaultValue={kind ?? ''} className={inputClass}>
              <option value="">All</option>
              <option value="ESIM">eSIM</option>
              <option value="TOPUP">Top-up</option>
            </select>
          </label>
          <button type="submit" className="h-9 rounded-md bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-700">
            Filter
          </button>
          {(status || kind || q) && (
            <Link href="/admin/orders" className="h-9 px-2 text-sm leading-9 text-slate-600 hover:underline">
              Clear
            </Link>
          )}
        </form>
      </Card>

      <Card>
        <OrdersTable rows={rows} />
        {pageCount > 1 && (
          <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
            {page > 1 ? (
              <Link href={pageHref(page - 1)} className="hover:underline">
                ← Previous
              </Link>
            ) : (
              <span />
            )}
            <span>
              Page {page} of {pageCount}
            </span>
            {page < pageCount ? (
              <Link href={pageHref(page + 1)} className="hover:underline">
                Next →
              </Link>
            ) : (
              <span />
            )}
          </div>
        )}
      </Card>
    </>
  );
}
