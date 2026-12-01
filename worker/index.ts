import PgBoss from 'pg-boss';
import { pool } from '../src/db';
import { env } from '../src/lib/env';
import { setSharedBoss } from '../src/server/jobs/client';
import { ensureQueues } from '../src/server/jobs/queues';
import { registerWorkers } from '../src/server/jobs/register';

async function main() {
  const boss = new PgBoss({ connectionString: env.DATABASE_URL, max: 8 });
  boss.on('error', (error) => console.error('pg-boss error:', error));

  await boss.start();
  await ensureQueues(boss);
  // Jobs enqueued from inside handlers reuse this instance instead of opening another pool.
  setSharedBoss(boss);
  await registerWorkers(boss);
  console.info(
    `Holbo worker started (eSIM: ${env.ESIM_PROVIDER}, payments: ${env.QPAY_PROVIDER})`,
  );

  let stopping = false;
  const shutdown = async (signal: NodeJS.Signals) => {
    if (stopping) return;
    stopping = true;
    console.info(`Received ${signal}; stopping worker`);
    try {
      await boss.stop({ graceful: true, timeout: 20_000, wait: true });
    } catch (error) {
      console.error('Failed to stop pg-boss cleanly:', error);
      process.exitCode = 1;
    } finally {
      await pool.end();
    }
  };

  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.once('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((error: unknown) => {
  console.error('Failed to start Holbo worker:', error);
  process.exit(1);
});
