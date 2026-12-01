import type { Metadata } from 'next';
import { env } from '@/lib/env';
import { requireAdmin } from '@/server/admin/session';
import { getBalanceSettings, getPricingConfigOrNull } from '@/server/pricing/get-pricing-config';
import { SettingsForm } from '../../_components/settings-form';
import { Card, DefinitionList, PageHeader } from '../../_components/ui';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Settings' };

export default async function AdminSettingsPage() {
  await requireAdmin();
  const [pricing, balance] = await Promise.all([getPricingConfigOrNull(), getBalanceSettings()]);

  return (
    <>
      <PageHeader
        title="Settings"
        description="price = roundUp(cost USD × rate × (1 + markup %), step), unless a package has a price override."
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <Card title="Pricing & alerts">
          {!pricing && (
            <p className="mb-4 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
              Pricing is not configured. Package sync and top-ups need these values.
            </p>
          )}
          <SettingsForm
            initial={{
              usdToMnt: pricing ? String(pricing.usdToMnt) : '',
              markupPercent: pricing ? String(pricing.markupPercent) : '',
              roundingStepMnt: pricing ? String(pricing.roundingStepMnt) : '500',
              lowBalanceUsd: String(balance.lowBalanceUsd),
            }}
          />
        </Card>
        <Card title="Environment (read-only)">
          <DefinitionList
            items={[
              ['eSIM provider', env.ESIM_PROVIDER],
              ['Payments', `${env.QPAY_PROVIDER}${env.QPAY_PROVIDER === 'qpay' ? ` (${env.QPAY_ENVIRONMENT})` : ''}`],
              ['Delivery email', env.RESEND_API_KEY ? 'Resend configured' : 'Disabled'],
              ['eSIM webhook', env.ESIM_WEBHOOK_SECRET ? 'Secret set' : 'Not configured'],
              ['Public URL', env.APP_URL],
            ]}
          />
        </Card>
      </div>
    </>
  );
}
