import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { env } from '@/lib/env';
import * as schema from './schema';

// Reuse one pool across Next.js dev hot reloads instead of leaking connections.
const globalForDb = globalThis as unknown as { holboPool?: Pool };

export const pool =
  globalForDb.holboPool ??
  new Pool({ connectionString: env.DATABASE_URL, max: 10 });
if (env.NODE_ENV !== 'production') globalForDb.holboPool = pool;

export const db = drizzle(pool, { schema });
