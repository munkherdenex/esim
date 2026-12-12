import Link from 'next/link';
import { formatPriceMnt, getCountryByCode } from '@/lib/catalog';
import { formatMongolianPhone } from '@/lib/phone';
import type { listOrders } from '@/server/admin/queries';
import { formatDateTime, StatusBadge } from './ui';

export function OrdersTable({
  rows,
}: {
  rows: Awaited<ReturnType<typeof listOrders>>['rows'];
}) {
  if (rows.length === 0) return <p className="text-sm text-slate-500">No orders yet.</p>;
  return (
    <div className="-mx-4 overflow-x-auto sm:mx-0">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-2 font-medium sm:px-2">Code</th>
            <th className="px-2 py-2 font-medium">Kind</th>
            <th className="px-2 py-2 font-medium">Created</th>
            <th className="px-2 py-2 font-medium">Phone</th>
            <th className="px-2 py-2 font-medium">Package</th>
            <th className="px-2 py-2 text-right font-medium">Price</th>
            <th className="px-2 py-2 font-medium">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => (
            <tr key={row.id} className="hover:bg-slate-50">
              <td className="whitespace-nowrap px-4 py-2 font-mono text-xs sm:px-2">
                <Link href={`/admin/orders/${row.id}`} className="font-semibold text-slate-900 hover:underline">
                  {row.publicCode}
                </Link>
              </td>
              <td className="px-2 py-2 text-xs text-slate-600">{row.kind === 'TOPUP' ? 'Top-up' : 'eSIM'}</td>
              <td className="whitespace-nowrap px-2 py-2 text-slate-600">{formatDateTime(row.createdAt)}</td>
              <td className="whitespace-nowrap px-2 py-2">{formatMongolianPhone(row.customerPhone)}</td>
              <td className="whitespace-nowrap px-2 py-2 text-slate-600">
                {getCountryByCode(row.countryCode)?.englishName ?? row.countryCode} · {row.dataGb} GB · {row.validityDays}d
              </td>
              <td className="whitespace-nowrap px-2 py-2 text-right">{formatPriceMnt(row.priceMnt)}</td>
              <td className="px-2 py-2">
                <StatusBadge status={row.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
