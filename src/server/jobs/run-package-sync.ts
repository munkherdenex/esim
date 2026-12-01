import { pool } from '@/db';
import { getEsimProvider } from '@/server/esim';
import { syncPackages } from '@/server/packages/sync-packages';
import { getPricingConfig } from '@/server/pricing/get-pricing-config';

async function main() {
  try {
    const summary = await syncPackages(getEsimProvider(), await getPricingConfig());
    console.info('Package sync finished', summary);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error('Failed to sync eSIM packages:', error);
  process.exitCode = 1;
});
