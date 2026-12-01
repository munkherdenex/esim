import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { EsimAccessApiError, EsimAccessProvider } from './esim-access-provider';

const ok = (obj: unknown) =>
  new Response(JSON.stringify({ success: true, errorCode: null, errorMsg: null, obj }), {
    status: 200,
  });
const rejected = (errorCode: string, errorMsg: string) =>
  new Response(JSON.stringify({ success: false, errorCode, errorMsg, obj: null }), {
    status: 200,
  });

function provider(fetcher: typeof fetch) {
  return new EsimAccessProvider('test-access-code', 'test-secret', fetcher);
}

function body(fetcher: ReturnType<typeof vi.fn<typeof fetch>>, call = 0) {
  return JSON.parse(String(fetcher.mock.calls[call]?.[1]?.body));
}

const basePackage = {
  packageCode: 'CKH001',
  slug: 'CN_1_7',
  name: 'China 1GB 7Days',
  price: 12_500,
  currencyCode: 'USD',
  volume: 1_073_741_824,
  duration: 7,
  durationUnit: 'DAY',
  location: 'CN',
  dataType: 1,
  activeType: 2,
  ipExport: 'HK',
  speed: '4G/5G',
  supportTopUpType: 2,
};

describe('EsimAccessProvider', () => {
  it('signs requests as documented and maps package fields', async () => {
    const fetcher = vi.fn<typeof fetch>(async () => ok({ packageList: [basePackage] }));

    const result = await provider(fetcher).listPackages({ type: 'BASE', locationCode: 'CN' });

    expect(result).toEqual({
      skipped: 0,
      packages: [
        {
          providerPackageCode: 'CKH001',
          providerSlug: 'CN_1_7',
          providerName: 'China 1GB 7Days',
          countryCode: 'CN',
          dataGb: 1,
          validityDays: 7,
          costUsd: 1.25,
          ipExport: 'HK',
          networkSpeed: '4G/5G',
          supportsTopUp: true,
          validityStartsOnInstall: false,
        },
      ],
    });
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe('https://api.esimaccess.com/api/v1/open/package/list');
    expect(body(fetcher)).toEqual({ locationCode: 'CN', type: 'BASE' });
    const headers = new Headers(init?.headers);
    const signed = `${headers.get('RT-Timestamp')}${headers.get('RT-RequestID')}test-access-code${String(init?.body)}`;
    expect(headers.get('RT-AccessCode')).toBe('test-access-code');
    expect(headers.get('RT-Signature')).toBe(
      createHmac('sha256', 'test-secret').update(signed).digest('hex'),
    );
  });

  it('skips day-pass plans, non-DAY units and malformed items instead of failing the sync', async () => {
    const fetcher = vi.fn<typeof fetch>(async () =>
      ok({
        packageList: [
          basePackage,
          { ...basePackage, packageCode: 'DAYPASS', dataType: 2 },
          { ...basePackage, packageCode: 'MONTHS', durationUnit: 'MONTH' },
          { packageCode: 'BROKEN' },
        ],
      }),
    );
    const result = await provider(fetcher).listPackages({ type: 'BASE', locationCode: 'CN' });
    expect(result.packages.map((item) => item.providerPackageCode)).toEqual(['CKH001']);
    expect(result.skipped).toBe(3);
  });

  it('maps activeType 1 to validity starting on install', async () => {
    const fetcher = vi.fn<typeof fetch>(async () =>
      ok({ packageList: [{ ...basePackage, activeType: 1 }] }),
    );
    const result = await provider(fetcher).listPackages({ type: 'TOPUP', iccid: '8986' });
    expect(result.packages[0].validityStartsOnInstall).toBe(true);
    expect(body(fetcher)).toEqual({ type: 'TOPUP', iccid: '8986' });
  });

  it('orders with our transactionId and a price check', async () => {
    const fetcher = vi.fn<typeof fetch>(async () =>
      ok({ orderNo: 'B23051616050537', transactionId: 'holbo-1' }),
    );
    await expect(
      provider(fetcher).orderProfile({
        transactionId: 'holbo-1',
        packageCode: 'CKH001',
        expectedPriceUnits: 12_500,
      }),
    ).resolves.toEqual({ orderNo: 'B23051616050537' });
    expect(body(fetcher)).toEqual({
      transactionId: 'holbo-1',
      amount: 12_500,
      packageInfoList: [{ packageCode: 'CKH001', count: 1, price: 12_500 }],
    });
  });

  it('reports profile allocation in progress (200010) as allocating', async () => {
    const fetcher = vi.fn<typeof fetch>(async () =>
      rejected('200010', 'Profile is being downloaded for the order.'),
    );
    await expect(provider(fetcher).queryProfiles({ orderNo: 'B1' })).resolves.toEqual({
      status: 'allocating',
    });
  });

  it('maps allocated profiles', async () => {
    const fetcher = vi.fn<typeof fetch>(async () =>
      ok({
        esimList: [
          {
            esimTranNo: '23120118156818',
            orderNo: 'B1',
            transactionId: 'holbo-1',
            iccid: '8943108170000775671',
            ac: 'LPA:1$rsp.example.com$ABC',
            qrCodeUrl: 'https://p.qrsim.net/x.png',
            smdpStatus: 'RELEASED',
            esimStatus: 'GOT_RESOURCE',
            totalVolume: 1_073_741_824,
            orderUsage: 0,
            expiredTime: '2026-05-29T18:34:17+0000',
          },
        ],
        pager: { pageSize: 20, pageNum: 1, total: 1 },
      }),
    );
    const result = await provider(fetcher).queryProfiles({ orderNo: 'B1' });
    expect(result).toEqual({
      status: 'ready',
      profiles: [
        expect.objectContaining({
          esimTranNo: '23120118156818',
          activationCode: 'LPA:1$rsp.example.com$ABC',
          qrCodeUrl: 'https://p.qrsim.net/x.png',
          totalVolumeBytes: 1_073_741_824,
        }),
      ],
    });
    expect(body(fetcher)).toEqual({ orderNo: 'B1', iccid: '', pager: { pageNum: 1, pageSize: 20 } });
  });

  it('classifies provider errors', async () => {
    const balance = vi.fn<typeof fetch>(async () => rejected('200007', 'Insufficient account balance'));
    await expect(
      provider(balance).orderProfile({ transactionId: 't', packageCode: 'p' }),
    ).rejects.toMatchObject({ kind: 'permanent', providerCode: '200007' });

    const busy = vi.fn<typeof fetch>(async () => rejected('900001', 'busy'));
    await expect(provider(busy).getBalanceUsd()).rejects.toMatchObject({ kind: 'transient' });

    const network = vi.fn<typeof fetch>(async () => {
      throw new TypeError('fetch failed');
    });
    // Top-ups are not documented as idempotent, so a lost response is ambiguous.
    await expect(
      provider(network).topUp({ esimTranNo: 'e', packageCode: 'p', transactionId: 't' }),
    ).rejects.toMatchObject({ kind: 'ambiguous' });
    await expect(
      provider(network).orderProfile({ transactionId: 't', packageCode: 'p' }),
    ).rejects.toBeInstanceOf(EsimAccessApiError);
  });

  it('reads usage and balance in documented units', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        ok({
          esimUsageList: [
            { esimTranNo: 'e1', dataUsage: 100, totalData: 1000, lastUpdateTime: '2025-03-19T18:00:00+0000' },
          ],
        }),
      )
      .mockResolvedValueOnce(ok({ balance: 940_000 }));
    const client = provider(fetcher);
    await expect(client.getUsage(['e1'])).resolves.toEqual([
      { esimTranNo: 'e1', usedBytes: 100, totalBytes: 1000, lastUpdateTime: '2025-03-19T18:00:00+0000' },
    ]);
    await expect(client.getBalanceUsd()).resolves.toBe(94);
    expect(body(fetcher)).toEqual({ esimTranNoList: ['e1'] });
  });

  it('registers the webhook with the documented body', async () => {
    const fetcher = vi.fn<typeof fetch>(async () => ok({}));
    await provider(fetcher).setWebhook('https://holbo.test/api/webhooks/esim?secret=s');
    expect(fetcher.mock.calls[0][0]).toBe('https://api.esimaccess.com/api/v1/open/webhook/save');
    expect(body(fetcher)).toEqual({ webhook: 'https://holbo.test/api/webhooks/esim?secret=s' });
  });
});
