import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { formatPriceMnt, getCountryByCode } from '@/lib/catalog';
import { formatMongolianPhone } from '@/lib/phone';
import { getOrderDetail } from '@/server/admin/queries';
import { requireAdmin } from '@/server/admin/session';
import { markRefundedAction, recheckPaymentAction, retryOrderAction } from '../../../actions';
import { ActionButton } from '../../../_components/action-button';
import { RefundForm } from '../../../_components/refund-form';
import { Card, DefinitionList, formatDateTime, PageHeader, StatusBadge } from '../../../_components/ui';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Order' };

export default async function AdminOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const detail = await getOrderDetail(id);
  if (!detail) notFound();
  const { order, events, children } = detail;
  const country = getCountryByCode(order.countryCode);

  return (
    <>
      <Link href="/admin/orders" className="text-sm text-slate-600 hover:underline">
        ← Orders
      </Link>
      <div className="mt-2">
        <PageHeader
          title={`${order.kind === 'TOPUP' ? 'Top-up' : 'eSIM order'} ${order.publicCode}`}
          description={`Created ${formatDateTime(order.createdAt)} · updated ${formatDateTime(order.updatedAt)}`}
          actions={<StatusBadge status={order.status} />}
        />
      </div>

      {order.errorMessage && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <strong>Last error:</strong> {order.errorMessage}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Card title="Customer & package">
            <DefinitionList
              items={[
                ['Phone', formatMongolianPhone(order.customerPhone)],
                ['Email', order.customerEmail ?? '—'],
                [
                  'Package',
                  `${country?.englishName ?? order.countryCode} · ${order.dataGb} GB · ${order.validityDays} days`,
                ],
                ['Provider package', `${order.packageCode} (${order.packageName})`],
                ['Price charged', formatPriceMnt(order.priceMnt)],
                ['Provider cost', `$${order.costUsd.toFixed(2)}`],
                ...(order.kind === 'TOPUP'
                  ? ([
                      [
                        'Tops up eSIM',
                        order.parentOrderId ? (
                          <Link href={`/admin/orders/${order.parentOrderId}`} className="font-mono underline">
                            {order.parentPublicCode ?? order.parentOrderId}
                          </Link>
                        ) : (
                          '—'
                        ),
                      ],
                    ] as [string, React.ReactNode][])
                  : []),
              ]}
            />
          </Card>

          <Card title="Payment (QPay)">
            <DefinitionList
              items={[
                ['Invoice ID', order.qpayInvoiceId ?? '—'],
                ['Payment ID', order.qpayPaymentId ?? '—'],
                ['Paid amount', order.qpayPaidAmount !== null ? formatPriceMnt(order.qpayPaidAmount) : '—'],
                ['Invoice expires', formatDateTime(order.expiresAt)],
                ['Last payment check', formatDateTime(order.paymentCheckedAt)],
                ['Paid at', formatDateTime(order.paidAt)],
              ]}
            />
          </Card>

          <Card title="eSIM (eSIM Access)">
            <DefinitionList
              items={[
                ['Transaction ID', order.providerTransactionId],
                ['Provider order no', order.providerOrderNo ?? '—'],
                ['esimTranNo', order.esimTranNo ?? '—'],
                ['ICCID', order.iccid ?? '—'],
                [
                  'eSIM / SM-DP+ status',
                  order.esimStatus || order.smdpStatus
                    ? `${order.esimStatus ?? '—'} / ${order.smdpStatus ?? '—'} (${formatDateTime(order.esimStatusUpdatedAt)})`
                    : '—',
                ],
                ['LPA code', order.lpaActivationCode ? <code className="text-xs">{order.lpaActivationCode}</code> : '—'],
                [
                  'QR',
                  order.qrUrl ? (
                    <a href={order.qrUrl} target="_blank" rel="noreferrer" className="underline">
                      Open QR image
                    </a>
                  ) : (
                    '—'
                  ),
                ],
                ['Fulfillment attempts', String(order.fulfillmentAttempts)],
                ['Fulfillment started', formatDateTime(order.fulfillmentStartedAt)],
                ['Delivered at', formatDateTime(order.deliveredAt)],
                ['Delivery email', order.customerEmail ? formatDateTime(order.deliveryEmailCompletedAt) : 'No email given'],
              ]}
            />
          </Card>

          {children.length > 0 && (
            <Card title="Top-ups on this eSIM">
              <ul className="divide-y divide-slate-100 text-sm">
                {children.map((child) => (
                  <li key={child.id} className="flex items-center justify-between gap-3 py-2">
                    <Link href={`/admin/orders/${child.id}`} className="font-mono text-xs font-semibold hover:underline">
                      {child.publicCode}
                    </Link>
                    <span className="text-slate-500">{formatDateTime(child.createdAt)}</span>
                    <span>{formatPriceMnt(child.priceMnt)}</span>
                    <StatusBadge status={child.status} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="space-y-4">
          <Card title="Actions">
            <div className="space-y-4">
              {order.status === 'FAILED' && (
                <>
                  {order.kind === 'TOPUP' && (
                    <p className="rounded-md bg-amber-50 p-2 text-xs text-amber-900">
                      Before retrying a top-up, check this eSIM in the eSIM Access console: if the data was already added,
                      a retry would add it twice. Mark it refunded or leave it instead.
                    </p>
                  )}
                  <ActionButton
                    action={retryOrderAction.bind(null, order.id)}
                    label="Retry fulfillment"
                    pendingLabel="Restarting…"
                    variant="primary"
                    confirmMessage="Restart fulfillment for this order? The same provider transaction ID is reused."
                  />
                  <RefundForm action={markRefundedAction.bind(null, order.id)} />
                </>
              )}
              {(order.status === 'PENDING_PAYMENT' || order.status === 'EXPIRED') && order.qpayInvoiceId && (
                <ActionButton
                  action={recheckPaymentAction.bind(null, order.id)}
                  label="Re-check payment with QPay"
                  pendingLabel="Checking…"
                />
              )}
              {!['FAILED', 'PENDING_PAYMENT', 'EXPIRED'].includes(order.status) && (
                <p className="text-sm text-slate-500">No actions available for {order.status} orders.</p>
              )}
            </div>
          </Card>
        </div>
      </div>

      <Card title={`Event log (${events.length})`} className="mt-4">
        <div className="-mx-4 overflow-x-auto sm:mx-0">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2 font-medium sm:px-2">Time</th>
                <th className="px-2 py-2 font-medium">Type</th>
                <th className="px-2 py-2 font-medium">Message</th>
                <th className="px-2 py-2 font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 align-top">
              {events.map((event) => (
                <tr key={event.id}>
                  <td className="whitespace-nowrap px-4 py-2 text-xs text-slate-500 sm:px-2">
                    {formatDateTime(event.createdAt)}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2 font-mono text-xs">{event.type}</td>
                  <td className="px-2 py-2">{event.message}</td>
                  <td className="px-2 py-2">
                    {event.details && Object.keys(event.details).length > 0 ? (
                      <pre className="max-w-md overflow-x-auto whitespace-pre-wrap break-all rounded bg-slate-50 p-2 text-[11px] leading-4 text-slate-700">
                        {JSON.stringify(event.details, null, 2)}
                      </pre>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
