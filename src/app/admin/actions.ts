'use server';

import { timingSafeEqual, createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db } from '@/db';
import { packages } from '@/db/schema';
import { env, isAdminConfigured } from '@/lib/env';
import { verifyPassword } from '@/server/admin/password';
import {
  ADMIN_COOKIE,
  adminCookieOptions,
  createAdminSessionToken,
  requireAdmin,
} from '@/server/admin/session';
import { enqueuePackageSync } from '@/server/jobs/client';
import { checkProviderBalance } from '@/server/jobs/register';
import { checkRateLimit } from '@/server/lib/rate-limit';
import { getClientIp } from '@/server/lib/request';
import { errorMessage, logOrderEvent, transitionOrder } from '@/server/orders/events';
import { retryFailedOrder } from '@/server/orders/fulfill-order';
import { verifyOrderPayment } from '@/server/orders/verify-payment';
import { repriceAllPackages } from '@/server/packages/sync-packages';
import { calculatePriceMnt } from '@/server/pricing/calculate-price';
import {
  getPricingConfigOrNull,
  pricingConfigSchema,
  savePricingConfig,
  SETTING_KEYS,
  writeSetting,
} from '@/server/pricing/get-pricing-config';
import type { ActionState } from './_components/action-state';

const uuid = z.string().uuid();

// A valid hash of a random password, so failed logins cost the same time
// whether or not the username exists.
const DUMMY_HASH =
  'scrypt:32768:8:1:AAAAAAAAAAAAAAAAAAAAAA:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

function sameText(a: string, b: string): boolean {
  const left = createHash('sha256').update(a).digest();
  const right = createHash('sha256').update(b).digest();
  return timingSafeEqual(left, right);
}

export async function loginAction(_previous: ActionState, formData: FormData): Promise<ActionState> {
  if (!isAdminConfigured || !env.ADMIN_USERNAME || !env.ADMIN_PASSWORD_HASH) {
    return { error: 'Admin login is not configured on this server.' };
  }
  const username = String(formData.get('username') ?? '').trim().slice(0, 100);
  const password = String(formData.get('password') ?? '').slice(0, 200);
  const ip = getClientIp(await headers());

  const ipAllowed = await checkRateLimit(`admin-login-ip:${ip}`, 5, 15 * 60_000);
  // Looser per-username limit: a strict one would let anyone lock the owner out.
  const userAllowed = await checkRateLimit(
    `admin-login-user:${username.toLowerCase()}`,
    30,
    15 * 60_000,
  );
  if (!ipAllowed || !userAllowed) {
    return { error: 'Too many login attempts. Wait 15 minutes and try again.', username };
  }

  const usernameMatches = sameText(username, env.ADMIN_USERNAME);
  // Always run the password hash so timing does not reveal whether the username exists.
  const passwordMatches = await verifyPassword(
    password,
    usernameMatches ? env.ADMIN_PASSWORD_HASH : DUMMY_HASH,
  ).catch(() => false);
  if (!usernameMatches || !passwordMatches) {
    console.warn(`Failed admin login attempt from ${ip}`);
    return { error: 'Invalid username or password.', username };
  }

  (await cookies()).set(ADMIN_COOKIE, createAdminSessionToken(env.ADMIN_USERNAME), adminCookieOptions());
  redirect('/admin');
}

export async function logoutAction(): Promise<void> {
  (await cookies()).set(ADMIN_COOKIE, '', { ...adminCookieOptions(), maxAge: 0 });
  redirect('/admin/login');
}

export async function refreshBalanceAction(): Promise<ActionState> {
  await requireAdmin();
  try {
    const balance = await checkProviderBalance();
    revalidatePath('/admin');
    return { ok: true, message: `Balance updated: $${balance.toFixed(2)}` };
  } catch (error) {
    return { error: `Balance check failed: ${errorMessage(error)}` };
  }
}

export async function retryOrderAction(orderId: string): Promise<ActionState> {
  const { username } = await requireAdmin();
  if (!uuid.safeParse(orderId).success) return { error: 'Invalid order id.' };
  try {
    const restarted = await retryFailedOrder(orderId, username);
    revalidatePath(`/admin/orders/${orderId}`);
    return restarted
      ? { ok: true, message: 'Fulfillment restarted. Refresh in a minute to see progress.' }
      : { error: 'Only FAILED orders can be retried.' };
  } catch (error) {
    return { error: `Retry failed: ${errorMessage(error)}` };
  }
}

export async function markRefundedAction(
  orderId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { username } = await requireAdmin();
  if (!uuid.safeParse(orderId).success) return { error: 'Invalid order id.' };
  const note = z.string().trim().min(3).max(500).safeParse(formData.get('note'));
  if (!note.success) {
    return { error: 'Describe how the refund was made (3–500 characters).' };
  }
  const changed = await db.transaction((transaction) =>
    transitionOrder(transaction, {
      orderId,
      to: 'REFUNDED',
      from: ['FAILED'],
      details: { actor: username, note: note.data },
      message: 'FAILED → REFUNDED (manual refund recorded by admin)',
    }),
  );
  revalidatePath(`/admin/orders/${orderId}`);
  return changed
    ? { ok: true, message: 'Order marked as refunded.' }
    : { error: 'Only FAILED orders can be marked refunded.' };
}

export async function recheckPaymentAction(orderId: string): Promise<ActionState> {
  const { username } = await requireAdmin();
  if (!uuid.safeParse(orderId).success) return { error: 'Invalid order id.' };
  try {
    await logOrderEvent(db, orderId, 'ADMIN_PAYMENT_RECHECK', 'Admin requested a payment check', {
      actor: username,
    });
    const outcome = await verifyOrderPayment(orderId, 'admin');
    revalidatePath(`/admin/orders/${orderId}`);
    const messages = {
      paid: 'Payment confirmed — the order is now PAID and fulfillment was queued.',
      'not-paid': 'QPay reports no settled payment for this invoice.',
      skipped: 'Nothing to check (order is not awaiting payment or has no invoice).',
    } as const;
    return { ok: outcome !== 'not-paid', message: messages[outcome] };
  } catch (error) {
    return { error: `Payment check failed: ${errorMessage(error)}` };
  }
}

export async function syncPackagesAction(): Promise<ActionState> {
  await requireAdmin();
  try {
    const jobId = await enqueuePackageSync();
    return {
      ok: true,
      message: jobId
        ? 'Sync queued. The worker imports packages within a minute — refresh to see them.'
        : 'A sync was queued moments ago; refresh shortly.',
    };
  } catch (error) {
    return { error: `Could not queue sync: ${errorMessage(error)}` };
  }
}

const packageUpdateSchema = z.object({
  sortOrder: z.coerce.number().int().min(-10_000).max(10_000),
  priceOverride: z
    .string()
    .trim()
    .transform((value) => value.replace(/[,\s₮]/g, ''))
    .pipe(
      z.union([
        z.literal(''),
        z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().positive().max(100_000_000)),
      ]),
    ),
});

export async function updatePackageAction(
  packageId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();
  if (!uuid.safeParse(packageId).success) return { error: 'Invalid package id.' };
  const parsed = packageUpdateSchema.safeParse({
    sortOrder: formData.get('sortOrder') || 0,
    priceOverride: formData.get('priceOverride') ?? '',
  });
  if (!parsed.success) return { error: 'Sort order must be an integer; price must be a positive whole ₮ amount or blank.' };

  const [item] = await db
    .select({ costUsd: packages.costUsd, priceMnt: packages.priceMnt })
    .from(packages)
    .where(eq(packages.id, packageId))
    .limit(1);
  if (!item) return { error: 'Package not found.' };

  let priceMnt = item.priceMnt;
  let priceOverridden = false;
  if (parsed.data.priceOverride !== '') {
    priceMnt = parsed.data.priceOverride;
    priceOverridden = true;
  } else {
    const pricing = await getPricingConfigOrNull();
    if (!pricing) return { error: 'Configure pricing in Settings before clearing an override.' };
    priceMnt = calculatePriceMnt({ costUsd: item.costUsd, ...pricing });
  }

  await db
    .update(packages)
    .set({
      isActive: formData.get('isActive') === 'on',
      supportsChinaSocialApps: formData.get('supportsChinaSocialApps') === 'on',
      sortOrder: parsed.data.sortOrder,
      priceMnt,
      priceOverridden,
      updatedAt: new Date(),
    })
    .where(eq(packages.id, packageId));
  revalidatePath('/admin/packages');
  return { ok: true, message: 'Saved' };
}

const settingsSchema = pricingConfigSchema.extend({
  lowBalanceUsd: z.number().nonnegative().max(1_000_000),
});

export async function saveSettingsAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const parsed = settingsSchema.safeParse({
    usdToMnt: Number(formData.get('usdToMnt')),
    markupPercent: Number(formData.get('markupPercent')),
    roundingStepMnt: Number(formData.get('roundingStepMnt')),
    lowBalanceUsd: Number(formData.get('lowBalanceUsd')),
  });
  if (!parsed.success) {
    return {
      error:
        'Check the values: rate > 0, markup ≥ 0, rounding step a positive whole number, threshold ≥ 0.',
    };
  }
  const { lowBalanceUsd, ...pricing } = parsed.data;
  try {
    await savePricingConfig(pricing);
    await writeSetting(SETTING_KEYS.lowBalanceUsd, lowBalanceUsd);
    const repriced = await repriceAllPackages(pricing);
    revalidatePath('/admin', 'layout');
    return {
      ok: true,
      message: `Settings saved. ${repriced} package prices recalculated (admin overrides kept).`,
    };
  } catch (error) {
    return { error: `Could not save settings: ${errorMessage(error)}` };
  }
}
