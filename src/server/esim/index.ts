import { env } from '@/lib/env';
import { EsimAccessApiError, EsimAccessProvider } from './esim-access-provider';
import { MockEsimProvider } from './mock-provider';
import type { EsimProvider, ProviderErrorKind } from './types';

let provider: EsimProvider | undefined;

/** One instance per process so the client-side rate limiter is shared. */
export function getEsimProvider(): EsimProvider {
  if (provider) return provider;
  if (env.ESIM_PROVIDER === 'esim-access') {
    if (!env.ESIM_ACCESS_CODE || !env.ESIM_ACCESS_SECRET) {
      throw new Error(
        'ESIM_ACCESS_CODE and ESIM_ACCESS_SECRET are required for the live provider',
      );
    }
    provider = new EsimAccessProvider(env.ESIM_ACCESS_CODE, env.ESIM_ACCESS_SECRET);
  } else {
    provider = new MockEsimProvider();
  }
  return provider;
}

/** Unknown errors (bugs, DB hiccups) are treated as transient. */
export function classifyProviderError(error: unknown): ProviderErrorKind {
  return error instanceof EsimAccessApiError ? error.kind : 'transient';
}

export { EsimAccessApiError } from './esim-access-provider';
export type * from './types';
export { usdToProviderUnits } from './types';
