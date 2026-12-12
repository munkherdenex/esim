import Link from 'next/link';
import { notFound } from 'next/navigation';
import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { orderEvents, orders, packages } from '@/db/schema';
import { env } from '@/lib/env';
import { formatPriceMnt, getCountryByCode } from '@/lib/catalog';
import { requireAdmin } from '@/server/admin/session';
import { decryptAccessToken } from '@/server/orders/encrypted-token';
import { addOrderNoteAction, retryFulfillmentAction } from '../../../actions';
import { formatDateTime, StatusBadge } from '../../status-badge';

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  await requireAdmin();
  const { code } = await params;

  const [order] = await db
    .select({
      order: orders,
      packageCode: packages.providerPackageCode,
      countryCode: packages.countryCode,
      dataGb: packages.dataGb,
      validityDays: packages.validityDays,
      costUsd: packages.costUsd,
    })
    .from(orders)
    .innerJoin(packages, eq(orders.packageId, packages.id))
    .where(eq(orders.publicCode, code))
    .limit(1);
  if (!order) notFound();

  const o = order.order;
  const events = await db
    .select()
    .from(orderEvents)
    .where(eq(orderEvents.orderId, o.id))
    .orderBy(asc(orderEvents.createdAt));

  let customerLink: string | undefined;
  let customerLinkError: string | undefined;
  if (o.accessTokenEncrypted) {
    try {
      const token = decryptAccessToken(o.accessTokenEncrypted);
      const path = o.status === 'DELIVERED' ? 'order' : 'payment';
      customerLink = new URL(
        `/${path}/${encodeURIComponent(o.publicCode)}?t=${encodeURIComponent(token)}`,
        env.APP_URL,
      ).toString();
    } catch {
      customerLinkError = 'Could not decrypt the link (was ORDER_TOKEN_ENCRYPTION_KEY changed?).';
    }
  } else {
    customerLinkError =
      'Link unavailable: this order was created while ORDER_TOKEN_ENCRYPTION_KEY was not set.';
  }

  const facts: Array<[string, React.ReactNode]> = [
    ['Status', <StatusBadge key="s" status={o.status} />],
    ['Package', `${getCountryByCode(order.countryCode)?.englishName ?? order.countryCode} · ${order.dataGb} GB · ${order.validityDays} days`],
    ['Provider package code', order.packageCode],
    ['Price paid', formatPriceMnt(o.priceMnt)],
    ['Provider cost', `$${order.costUsd.toFixed(2)}`],
    ['Customer phone', o.customerPhone],
    ['Customer email', o.customerEmail ?? '—'],
    ['Created', formatDateTime(o.createdAt)],
    ['Paid', formatDateTime(o.paidAt)],
    ['Delivered', formatDateTime(o.deliveredAt)],
    ['QPay invoice', o.qpayInvoiceId ?? '—'],
    ['QPay payment', o.qpayPaymentId ?? '—'],
    ['Provider order no', o.providerOrderNo ?? '—'],
    ['ICCID', o.iccid ?? '—'],
    ['Fulfillment attempts', o.fulfillmentAttempts],
  ];

  return (
    <div className="space-y-6">
      <Link href="/admin/orders" className="text-sm font-semibold text-[#718078] hover:text-[#173b33]">
        ← All orders
      </Link>
      <h1 className="font-mono text-2xl font-bold">{o.publicCode}</h1>

      {o.errorMessage && (
        <p className="rounded-2xl bg-[#fff0ed] px-4 py-3 text-sm text-[#a54232]">
          <strong>Error:</strong> {o.errorMessage}
        </p>
      )}

      {o.status === 'FAILED' && (
        <form action={retryFulfillmentAction} className="rounded-2xl border border-[#e8b4a8] bg-white p-4">
          <input type="hidden" name="orderId" value={o.id} />
          <p className="text-sm">
            This customer has <strong>paid</strong> but did not receive an eSIM. Check the error and the
            provider dashboard, then retry. If it cannot be fulfilled, refund the customer through QPay
            and add a note below.
          </p>
          <button className="mt-3 rounded-full bg-[#173b33] px-4 py-2 text-sm font-bold text-white">
            Retry eSIM fulfillment
          </button>
        </form>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <dl className="divide-y divide-[#eef1ec] rounded-2xl border border-[#e4eae1] bg-white text-sm">
          {facts.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 px-4 py-2.5">
              <dt className="text-[#718078]">{label}</dt>
              <dd className="break-all text-right font-medium">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="space-y-4">
          <div className="rounded-2xl border border-[#e4eae1] bg-white p-4">
            <h2 className="font-bold">Customer&apos;s private link</h2>
            <p className="mt-1 text-xs text-[#718078]">
              Send this to the customer if they lost their order page. Anyone with this link can see
              the eSIM QR code, so only send it to the verified phone/email owner.
            </p>
            {customerLink ? (
              <p className="mt-3 break-all rounded-xl bg-[#f3f6f1] p-3 font-mono text-xs">{customerLink}</p>
            ) : (
              <p className="mt-3 text-xs text-[#a54232]">{customerLinkError}</p>
            )}
          </div>

          <form action={addOrderNoteAction} className="rounded-2xl border border-[#e4eae1] bg-white p-4">
            <input type="hidden" name="orderId" value={o.id} />
            <label className="block text-sm font-bold">
              Add internal note
              <textarea
                name="note"
                required
                maxLength={2000}
                rows={3}
                placeholder="e.g. Customer contacted via Messenger, refunded 21,000₮ on 12/12"
                className="mt-2 w-full rounded-xl border border-[#dce4db] p-2 text-sm font-normal"
              />
            </label>
            <button className="mt-2 rounded-full border border-[#6b8c77] px-4 py-1.5 text-sm font-bold text-[#326348]">
              Save note
            </button>
          </form>
        </div>
      </div>

      <section>
        <h2 className="mb-3 text-lg font-bold">Event log</h2>
        <ol className="divide-y divide-[#eef1ec] rounded-2xl border border-[#e4eae1] bg-white text-sm">
          {events.map((event) => (
            <li key={event.id} className="px-4 py-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className={`font-mono text-xs font-bold ${event.type === 'ADMIN_NOTE' ? 'text-[#2a4f8a]' : ''}`}>
                  {event.type}
                </span>
                <span className="text-xs text-[#718078]">{formatDateTime(event.createdAt)}</span>
              </div>
              {event.message && <p className="mt-0.5 text-[#53665d]">{event.message}</p>}
              {event.details && Object.keys(event.details).length > 0 && (
                <pre className="mt-1 overflow-x-auto rounded-lg bg-[#f6f7f4] p-2 text-[11px] text-[#53665d]">
                  {JSON.stringify(event.details, null, 2)}
                </pre>
              )}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
