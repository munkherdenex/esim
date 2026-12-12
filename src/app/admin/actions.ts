'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db } from '@/db';
import { orderEvents, orders, packages, settings } from '@/db/schema';
import { env } from '@/lib/env';
import { enqueueJob } from '@/server/jobs/queue';
import { FULFILL_ORDER_JOB, PACKAGE_SYNC_JOB } from '@/server/jobs/names';
import { checkRateLimit } from '@/server/lib/rate-limit';
import { verifyAdminPassword } from '@/server/admin/password';
import {
  ADMIN_COOKIE,
  adminCookieOptions,
  createSessionValue,
  isAdminConfigured,
  requireAdmin,
} from '@/server/admin/session';
import { assertOrderTransition } from '@/server/orders/state-machine';
import { calculatePriceMnt } from '@/server/pricing/calculate-price';
import { getPricingConfig } from '@/server/pricing/get-pricing-config';

export interface LoginState {
  error?: string;
  /** Echoed back so React 19's automatic form reset keeps the username. */
  username?: string;
}

export async function loginAction(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  if (!isAdminConfigured()) return { error: 'Admin panel is not configured.' };

  const requestHeaders = await headers();
  const clientIp =
    requestHeaders.get('x-forwarded-for')?.split(',').at(-1)?.trim() ||
    requestHeaders.get('x-real-ip') ||
    'unknown';
  if (!(await checkRateLimit(`admin-login:${clientIp}`, 5, 15 * 60_000))) {
    return { error: 'Too many attempts. Try again in 15 minutes.' };
  }

  const username = String(formData.get('username') ?? '');
  const password = String(formData.get('password') ?? '');
  // Always run the password check so timing does not reveal a valid username.
  const passwordMatches = await verifyAdminPassword(
    password,
    env.ADMIN_PASSWORD_HASH ?? '',
  );
  if (username !== env.ADMIN_USERNAME || !passwordMatches) {
    return { error: 'Invalid username or password.', username: username.slice(0, 100) };
  }

  const session = createSessionValue();
  (await cookies()).set(ADMIN_COOKIE, session.value, {
    ...adminCookieOptions,
    expires: session.expires,
  });
  redirect('/admin');
}

export async function logoutAction(): Promise<void> {
  (await cookies()).delete({ name: ADMIN_COOKIE, path: adminCookieOptions.path });
  redirect('/admin/login');
}

const packageUpdateSchema = z.object({
  id: z.string().uuid(),
  isActive: z.boolean(),
  supportsChinaSocialApps: z.boolean(),
  sortOrder: z.coerce.number().int().min(-1000).max(1000),
  // Empty = use the calculated price from the pricing settings.
  priceOverrideMnt: z.union([
    z.literal(''),
    z.coerce.number().int().min(100).max(10_000_000),
  ]),
});

export async function updatePackageAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const parsed = packageUpdateSchema.parse({
    id: formData.get('id'),
    isActive: formData.get('isActive') === 'on',
    supportsChinaSocialApps: formData.get('supportsChinaSocialApps') === 'on',
    sortOrder: formData.get('sortOrder') || 0,
    priceOverrideMnt: String(formData.get('priceOverrideMnt') ?? '').trim(),
  });

  const override = parsed.priceOverrideMnt;
  let automaticPriceMnt: number | undefined;
  if (override === '') {
    // Restore the formula price immediately instead of waiting for the next sync.
    const [current] = await db
      .select({ costUsd: packages.costUsd })
      .from(packages)
      .where(eq(packages.id, parsed.id))
      .limit(1);
    if (!current) return;
    const pricing = await getPricingConfig();
    automaticPriceMnt = calculatePriceMnt({
      costUsd: current.costUsd,
      usdToMnt: pricing.usdToMnt,
      markupPercent: pricing.markupPercent,
      roundingStepMnt: pricing.roundingStepMnt,
    });
  }

  await db
    .update(packages)
    .set({
      isActive: parsed.isActive,
      supportsChinaSocialApps: parsed.supportsChinaSocialApps,
      sortOrder: parsed.sortOrder,
      ...(override === ''
        ? { priceOverridden: false, priceMnt: automaticPriceMnt }
        : { priceOverridden: true, priceMnt: override }),
      updatedAt: new Date(),
    })
    .where(eq(packages.id, parsed.id));

  revalidatePath('/admin/packages');
  revalidatePath('/', 'layout');
}

const pricingSchema = z.object({
  usd_to_mnt: z.coerce.number().positive().max(100_000),
  default_markup_percent: z.coerce.number().min(0).max(1000),
  rounding_step_mnt: z.coerce.number().int().positive().max(100_000),
});

export async function updatePricingAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const parsed = pricingSchema.parse(Object.fromEntries(formData));
  const now = new Date();
  for (const [key, value] of Object.entries(parsed)) {
    await db
      .insert(settings)
      .values({ key, value, updatedAt: now })
      .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: now } });
  }
  // New prices apply on the next sync; trigger one immediately.
  await enqueueJob(PACKAGE_SYNC_JOB, { source: 'admin-pricing-update' });
  revalidatePath('/admin/packages');
}

export async function syncPackagesAction(): Promise<void> {
  await requireAdmin();
  await enqueueJob(PACKAGE_SYNC_JOB, { source: 'admin' });
  revalidatePath('/admin/packages');
}

export async function retryFulfillmentAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const orderId = z.string().uuid().parse(formData.get('orderId'));

  const retried = await db.transaction(async (transaction) => {
    assertOrderTransition('FAILED', 'PROVISIONING');
    const [updated] = await transaction
      .update(orders)
      .set({ status: 'PROVISIONING', errorMessage: null, updatedAt: new Date() })
      .where(and(eq(orders.id, orderId), eq(orders.status, 'FAILED')))
      .returning({ id: orders.id, publicCode: orders.publicCode });
    if (!updated) return undefined;
    await transaction.insert(orderEvents).values({
      orderId,
      type: 'STATUS_CHANGED',
      message: 'FAILED → PROVISIONING (manual retry by admin)',
      details: { status: 'PROVISIONING', source: 'admin' },
    });
    return updated;
  });

  if (retried) {
    await enqueueJob(
      FULFILL_ORDER_JOB,
      { orderId },
      { retryLimit: 8, retryDelay: 15, retryBackoff: true },
    );
    revalidatePath(`/admin/orders/${retried.publicCode}`);
  }
}

export async function addOrderNoteAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const orderId = z.string().uuid().parse(formData.get('orderId'));
  const note = z.string().trim().min(1).max(2000).parse(formData.get('note'));
  const [order] = await db
    .select({ publicCode: orders.publicCode })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);
  if (!order) return;
  await db.insert(orderEvents).values({
    orderId,
    type: 'ADMIN_NOTE',
    message: note,
  });
  revalidatePath(`/admin/orders/${order.publicCode}`);
}
