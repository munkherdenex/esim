export interface EsimPackage {
  providerPackageCode: string;
  providerSlug?: string;
  providerName: string;
  /** Alpha-2 country code; multi-country packages are filtered out by callers. */
  countryCode: string;
  dataGb: number;
  validityDays: number;
  costUsd: number;
  ipExport?: string;
  networkSpeed?: string;
  supportsTopUp: boolean;
  /** activeType 1 = validity starts when installed; 2 = on first network connection. */
  validityStartsOnInstall: boolean;
}

export interface PackageListResult {
  packages: EsimPackage[];
  /** Items the provider returned that we cannot sell (daily plans, non-DAY units, malformed). */
  skipped: number;
}

export type PackageListQuery =
  | { type: 'BASE'; locationCode: string }
  | { type: 'TOPUP'; iccid: string };

export interface EsimProfile {
  orderNo: string;
  transactionId?: string;
  esimTranNo: string;
  iccid: string;
  activationCode: string;
  qrCodeUrl: string;
  smdpStatus: string;
  esimStatus: string;
  totalVolumeBytes?: number;
  usedBytes?: number;
  expiresAt?: string;
}

export type ProfileQuery = { orderNo: string } | { esimTranNo: string };

export type ProfileQueryResult =
  | { status: 'ready'; profiles: EsimProfile[] }
  /** eSIM Access error 200010: SM-DP+ is still allocating profiles for the order. */
  | { status: 'allocating' };

export interface TopUpResult {
  iccid?: string;
  expiresAt?: string;
  totalVolumeBytes?: number;
  totalDurationDays?: number;
  usedBytes?: number;
}

export interface EsimUsage {
  esimTranNo: string;
  usedBytes: number;
  totalBytes: number;
  lastUpdateTime?: string;
}

export interface EsimProvider {
  listPackages(query: PackageListQuery): Promise<PackageListResult>;
  orderProfile(input: {
    transactionId: string;
    packageCode: string;
    /** Expected cost in provider units (USD × 10,000); the provider rejects the order if it changed. */
    expectedPriceUnits?: number;
  }): Promise<{ orderNo: string }>;
  queryProfiles(query: ProfileQuery): Promise<ProfileQueryResult>;
  topUp(input: {
    esimTranNo: string;
    packageCode: string;
    transactionId: string;
    expectedPriceUnits?: number;
  }): Promise<TopUpResult>;
  getUsage(esimTranNos: string[]): Promise<EsimUsage[]>;
  getBalanceUsd(): Promise<number>;
  cancelProfile(esimTranNo: string): Promise<void>;
  setWebhook(webhookUrl: string): Promise<void>;
}

/**
 * - permanent: retrying will not help (insufficient balance, unknown package,
 *   price changed); needs an admin.
 * - transient: safe to retry (provider busy, 5xx, network errors on idempotent calls).
 * - ambiguous: the request may or may not have taken effect (timeout on a
 *   non-idempotent call such as top-up); needs an admin to check the console.
 */
export type ProviderErrorKind = 'permanent' | 'transient' | 'ambiguous';

export function usdToProviderUnits(costUsd: number): number {
  return Math.round(costUsd * 10_000);
}
