import type {
  EsimPackage,
  EsimProvider,
  EsimUsage,
  PackageListQuery,
  PackageListResult,
  ProfileQuery,
  ProfileQueryResult,
  TopUpResult,
} from './types';

const GB = 1024 ** 3;

const basePackages: EsimPackage[] = [
  pkg('MOCK-CN-1GB-7D', 'China 1GB 7Days', 'CN', 1, 7, 1.25, 'HK'),
  pkg('MOCK-CN-3GB-15D', 'China 3GB 15Days', 'CN', 3, 15, 3.1, 'HK'),
  pkg('MOCK-CN-5GB-30D', 'China 5GB 30Days', 'CN', 5, 30, 4.5, 'CN'),
  pkg('MOCK-CN-10GB-30D', 'China 10GB 30Days', 'CN', 10, 30, 8.2, 'HK'),
  pkg('MOCK-KR-1GB-7D', 'South Korea 1GB 7Days', 'KR', 1, 7, 1.1, 'KR'),
  pkg('MOCK-KR-3GB-15D', 'South Korea 3GB 15Days', 'KR', 3, 15, 2.75, 'KR'),
  pkg('MOCK-KR-10GB-30D', 'South Korea 10GB 30Days', 'KR', 10, 30, 7.4, 'KR'),
];

const topUpPackages: EsimPackage[] = [
  pkg('MOCK-TOPUP-CN-1GB-7D', 'China 1GB 7Days Top Up', 'CN', 1, 7, 1.3, 'HK'),
  pkg('MOCK-TOPUP-CN-3GB-15D', 'China 3GB 15Days Top Up', 'CN', 3, 15, 3.2, 'HK'),
  pkg('MOCK-TOPUP-KR-1GB-7D', 'South Korea 1GB 7Days Top Up', 'KR', 1, 7, 1.15, 'KR'),
  pkg('MOCK-TOPUP-KR-3GB-15D', 'South Korea 3GB 15Days Top Up', 'KR', 3, 15, 2.9, 'KR'),
];

function pkg(
  code: string,
  name: string,
  countryCode: string,
  dataGb: number,
  validityDays: number,
  costUsd: number,
  ipExport: string,
): EsimPackage {
  return {
    providerPackageCode: code,
    providerSlug: code.toLowerCase(),
    providerName: name,
    countryCode,
    dataGb,
    validityDays,
    costUsd,
    ipExport,
    networkSpeed: '4G/5G',
    supportsTopUp: true,
    validityStartsOnInstall: false,
  };
}

/** How long the mock pretends SM-DP+ allocation takes, to exercise retries. */
const MOCK_ALLOCATION_MS = 4_000;

/**
 * Local stand-in for eSIM Access. Stateless: the order number encodes the
 * order time and our transactionId, so web and worker processes agree.
 * The profile it returns is deliberately not installable.
 */
export class MockEsimProvider implements EsimProvider {
  async listPackages(query: PackageListQuery): Promise<PackageListResult> {
    const source =
      query.type === 'BASE'
        ? basePackages.filter((item) => item.countryCode === query.locationCode)
        : topUpPackages;
    return { packages: source.map((item) => ({ ...item })), skipped: 0 };
  }

  async orderProfile(input: {
    transactionId: string;
    packageCode: string;
  }): Promise<{ orderNo: string }> {
    if (!basePackages.some((item) => item.providerPackageCode === input.packageCode)) {
      throw new Error(`Mock provider does not know package ${input.packageCode}`);
    }
    return { orderNo: `MOCK-${Date.now()}-${input.transactionId}` };
  }

  async queryProfiles(query: ProfileQuery): Promise<ProfileQueryResult> {
    const orderNo =
      'orderNo' in query ? query.orderNo : `MOCK-0-${query.esimTranNo.replace(/^MT-/, '')}`;
    const match = /^MOCK-(\d+)-(.+)$/.exec(orderNo);
    if (!match) return { status: 'ready', profiles: [] };
    const [, orderedAt, transactionId] = match;
    if (Date.now() - Number(orderedAt) < MOCK_ALLOCATION_MS) {
      return { status: 'allocating' };
    }
    return {
      status: 'ready',
      profiles: [
        {
          orderNo,
          transactionId,
          esimTranNo: `MT-${transactionId}`,
          iccid: `8900000000${transactionId.replace(/\D/g, '').slice(0, 10).padEnd(10, '0')}`,
          activationCode: 'LPA:1$mock.invalid$MOCK-NOT-INSTALLABLE',
          qrCodeUrl: '/mock-esim-qr.svg',
          smdpStatus: 'RELEASED',
          esimStatus: 'GOT_RESOURCE',
          totalVolumeBytes: 3 * GB,
          usedBytes: 0,
          expiresAt: new Date(Date.now() + 180 * 86_400_000).toISOString(),
        },
      ],
    };
  }

  async topUp(input: { packageCode: string }): Promise<TopUpResult> {
    const item = topUpPackages.find(
      (candidate) => candidate.providerPackageCode === input.packageCode,
    );
    if (!item) throw new Error(`Mock provider does not know top-up ${input.packageCode}`);
    return {
      totalVolumeBytes: item.dataGb * GB,
      totalDurationDays: item.validityDays,
      expiresAt: new Date(Date.now() + item.validityDays * 86_400_000).toISOString(),
    };
  }

  async getUsage(esimTranNos: string[]): Promise<EsimUsage[]> {
    return esimTranNos.map((esimTranNo) => ({
      esimTranNo,
      usedBytes: Math.round(1.1 * GB),
      totalBytes: 3 * GB,
      lastUpdateTime: new Date(Date.now() - 2 * 3_600_000).toISOString(),
    }));
  }

  async getBalanceUsd(): Promise<number> {
    return 250;
  }

  async cancelProfile(): Promise<void> {}

  async setWebhook(): Promise<void> {
    throw new Error('Webhook registration is unavailable with the mock provider');
  }
}
