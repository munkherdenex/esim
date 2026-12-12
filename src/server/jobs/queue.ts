import PgBoss from 'pg-boss';
import { env } from '@/lib/env';
import { ALL_QUEUES, VERIFY_PAYMENT_JOB } from './names';

let bossPromise: Promise<PgBoss> | undefined;

export async function enqueueJob(
  name: string,
  data: Record<string, unknown>,
  options?: PgBoss.SendOptions,
): Promise<string | null> {
  bossPromise ??= startBoss().catch((error: unknown) => {
    // Allow the next request to retry instead of caching a rejected promise.
    bossPromise = undefined;
    throw error;
  });
  const boss = await bossPromise;
  return options ? boss.send(name, data, options) : boss.send(name, data);
}

/** Creates all application queues. Safe to call repeatedly. */
export async function ensureQueues(boss: PgBoss): Promise<void> {
  for (const name of ALL_QUEUES) {
    await boss.createQueue(
      name,
      name === VERIFY_PAYMENT_JOB
        ? { name, retryLimit: 5, retryDelay: 10, retryBackoff: true }
        : { name },
    );
  }
}

async function startBoss(): Promise<PgBoss> {
  const boss = new PgBoss({ connectionString: env.DATABASE_URL });
  boss.on('error', (error) => {
    console.error('Web pg-boss client error:', error);
  });
  await boss.start();
  await ensureQueues(boss);
  return boss;
}
