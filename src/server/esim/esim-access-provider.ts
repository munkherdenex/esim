import { createHmac, randomUUID } from 'node:crypto';
import { z } from 'zod';
import type {
  EsimPackage,
  EsimProfile,
  EsimProvider,
  EsimUsage,
  PackageListQuery,
  PackageListResult,
  ProfileQuery,
  ProfileQueryResult,
  ProviderErrorKind,
  TopUpResult,
} from './types';

// Reference: eSIM Access Partner API (Postman collection behind docs.esimaccess.com).
const baseUrl = 'https://api.esimaccess.com';
// Documented rate limit: 8 requests per second.
const requestIntervalMs = 130;
const BYTES_PER_GB = 1024 ** 3;

/** Error codes from the "Error Codes" table of the eSIM Access docs. */
const PROFILE_ALLOCATING_CODE = '200010';
const TRANSIENT_CODES = new Set(['000001', '101001', '900001']);

const providerPackageSchema = z.object({
  packageCode: z.string().min(1),
  slug: z.string().optional(),
  name: z.string().min(1),
  price: z.number().int().nonnegative(),
  currencyCode: z.literal('USD'),
  volume: z.number().int().positive(),
  duration: z.number().int().positive(),
  durationUnit: z.string(),
  location: z.string().min(1),
  dataType: z.number().int().optional(),
  activeType: z.union([z.number(), z.string()]).optional().nullable(),
  ipExport: z.string().optional().nullable(),
  speed: z.string().optional().nullable(),
  supportTopUpType: z.union([z.number(), z.boolean()]).optional().nullable(),
});

const envelopeSchema = z.object({
  success: z.boolean(),
  errorCode: z.union([z.string(), z.number()]).nullable().optional(),
  errorMsg: z.string().nullable().optional(),
  errorMessage: z.string().nullable().optional(),
  obj: z.unknown().optional(),
});

const packageListSchema = z.object({ packageList: z.array(z.unknown()) });

const orderSchema = z.object({
  orderNo: z.string().min(1),
  transactionId: z.string().optional(),
});

const profileSchema = z.object({
  esimTranNo: z.string().min(1),
  orderNo: z.string().min(1),
  transactionId: z.string().optional().nullable(),
  iccid: z.string().optional().nullable(),
  ac: z.string().optional().nullable(),
  qrCodeUrl: z.string().optional().nullable(),
  smdpStatus: z.string().optional().nullable(),
  esimStatus: z.string().optional().nullable(),
  totalVolume: z.number().optional().nullable(),
  orderUsage: z.number().optional().nullable(),
  expiredTime: z.string().optional().nullable(),
});

const profileListSchema = z.object({ esimList: z.array(profileSchema) });

const topUpSchema = z.object({
  transactionId: z.string().optional(),
  iccid: z.string().optional(),
  expiredTime: z.string().optional().nullable(),
  totalVolume: z.number().optional().nullable(),
  totalDuration: z.number().optional().nullable(),
  orderUsage: z.number().optional().nullable(),
});

const usageSchema = z.object({
  esimUsageList: z.array(
    z.object({
      esimTranNo: z.string().min(1),
      dataUsage: z.number().nonnegative(),
      totalData: z.number().nonnegative(),
      lastUpdateTime: z.string().optional().nullable(),
    }),
  ),
});

const balanceSchema = z.object({ balance: z.number() });

export class EsimAccessApiError extends Error {
  constructor(
    message: string,
    readonly kind: ProviderErrorKind,
    readonly statusCode?: number,
    readonly providerCode?: string,
  ) {
    super(message);
    this.name = 'EsimAccessApiError';
  }
}

export class EsimAccessProvider implements EsimProvider {
  private requestQueue: Promise<void> = Promise.resolve();
  private lastRequestAt = 0;

  constructor(
    private readonly accessCode: string,
    private readonly secretKey: string,
    private readonly fetcher: typeof fetch = fetch,
  ) {
    if (!accessCode.trim() || !secretKey.trim()) {
      throw new Error('eSIM Access RT-AccessCode and secret key are required');
    }
  }

  async listPackages(query: PackageListQuery): Promise<PackageListResult> {
    const body =
      query.type === 'BASE'
        ? { locationCode: query.locationCode, type: 'BASE' }
        : { type: 'TOPUP', iccid: query.iccid };
    const result = await this.call('/api/v1/open/package/list', body);
    const { packageList } = this.parseObj(
      '/api/v1/open/package/list',
      packageListSchema,
      result,
    );

    const packages: EsimPackage[] = [];
    let skipped = 0;
    for (const raw of packageList) {
      const parsed = providerPackageSchema.safeParse(raw);
      // Only fixed-volume plans measured in days are sold. Day-pass plans
      // (dataType 2-4) need `periodNum` and per-day pricing we do not offer.
      if (
        !parsed.success ||
        parsed.data.durationUnit !== 'DAY' ||
        (parsed.data.dataType !== undefined && parsed.data.dataType !== 1)
      ) {
        skipped += 1;
        continue;
      }
      const item = parsed.data;
      const topUpType =
        typeof item.supportTopUpType === 'boolean'
          ? item.supportTopUpType
            ? 2
            : 1
          : item.supportTopUpType;
      packages.push({
        providerPackageCode: item.packageCode,
        providerSlug: item.slug || undefined,
        providerName: item.name,
        countryCode: item.location,
        dataGb: Number((item.volume / BYTES_PER_GB).toFixed(3)),
        validityDays: item.duration,
        costUsd: item.price / 10_000,
        ipExport: item.ipExport || undefined,
        networkSpeed: item.speed || undefined,
        // Docs: supportTopUpType 1 = no, 2 = yes, 3 = yes with periodNum.
        supportsTopUp: topUpType === 2,
        validityStartsOnInstall: Number(item.activeType) === 1,
      });
    }
    return { packages, skipped };
  }

  async orderProfile(input: {
    transactionId: string;
    packageCode: string;
    expectedPriceUnits?: number;
  }): Promise<{ orderNo: string }> {
    const path = '/api/v1/open/esim/order';
    const packageInfo: Record<string, unknown> = {
      packageCode: input.packageCode,
      count: 1,
    };
    const body: Record<string, unknown> = {
      transactionId: input.transactionId,
      packageInfoList: [packageInfo],
    };
    if (input.expectedPriceUnits !== undefined) {
      packageInfo.price = input.expectedPriceUnits;
      body.amount = input.expectedPriceUnits;
    }

    // Duplicate transactionIds are treated by the provider as the same request,
    // so network failures here are safe to retry.
    const result = this.parseObj(path, orderSchema, await this.call(path, body));
    if (result.transactionId && result.transactionId !== input.transactionId) {
      throw new EsimAccessApiError(
        'eSIM Access returned a different transactionId for the profile order',
        'permanent',
      );
    }
    return { orderNo: result.orderNo };
  }

  async queryProfiles(query: ProfileQuery): Promise<ProfileQueryResult> {
    const path = '/api/v1/open/esim/query';
    let result: unknown;
    try {
      result = await this.call(path, {
        ...('orderNo' in query
          ? { orderNo: query.orderNo }
          : { esimTranNo: query.esimTranNo }),
        iccid: '',
        pager: { pageNum: 1, pageSize: 20 },
      });
    } catch (error) {
      if (
        error instanceof EsimAccessApiError &&
        error.providerCode === PROFILE_ALLOCATING_CODE
      ) {
        return { status: 'allocating' };
      }
      throw error;
    }

    const { esimList } = this.parseObj(path, profileListSchema, result);
    return {
      status: 'ready',
      profiles: esimList.map(
        (profile): EsimProfile => ({
          orderNo: profile.orderNo,
          transactionId: profile.transactionId ?? undefined,
          esimTranNo: profile.esimTranNo,
          iccid: profile.iccid ?? '',
          activationCode: profile.ac ?? '',
          qrCodeUrl: profile.qrCodeUrl ?? '',
          smdpStatus: profile.smdpStatus ?? '',
          esimStatus: profile.esimStatus ?? '',
          totalVolumeBytes: profile.totalVolume ?? undefined,
          usedBytes: profile.orderUsage ?? undefined,
          expiresAt: profile.expiredTime ?? undefined,
        }),
      ),
    };
  }

  async topUp(input: {
    esimTranNo: string;
    packageCode: string;
    transactionId: string;
    expectedPriceUnits?: number;
  }): Promise<TopUpResult> {
    const path = '/api/v1/open/esim/topup';
    const body: Record<string, unknown> = {
      esimTranNo: input.esimTranNo,
      packageCode: input.packageCode,
      transactionId: input.transactionId,
    };
    if (input.expectedPriceUnits !== undefined) {
      body.amount = String(input.expectedPriceUnits);
    }
    // The docs do not promise transactionId de-duplication for top-ups, so a
    // request whose outcome is unknown must not be blindly retried.
    const result = this.parseObj(
      path,
      topUpSchema,
      await this.call(path, body, { idempotent: false }),
    );
    return {
      iccid: result.iccid,
      expiresAt: result.expiredTime ?? undefined,
      totalVolumeBytes: result.totalVolume ?? undefined,
      totalDurationDays: result.totalDuration ?? undefined,
      usedBytes: result.orderUsage ?? undefined,
    };
  }

  async getUsage(esimTranNos: string[]): Promise<EsimUsage[]> {
    if (esimTranNos.length === 0) return [];
    if (esimTranNos.length > 10) {
      throw new Error('eSIM Access usage checks accept at most 10 eSIMs per call');
    }
    const path = '/api/v1/open/esim/usage/query';
    const { esimUsageList } = this.parseObj(
      path,
      usageSchema,
      await this.call(path, { esimTranNoList: esimTranNos }),
    );
    return esimUsageList.map((item) => ({
      esimTranNo: item.esimTranNo,
      usedBytes: item.dataUsage,
      totalBytes: item.totalData,
      lastUpdateTime: item.lastUpdateTime ?? undefined,
    }));
  }

  async getBalanceUsd(): Promise<number> {
    const path = '/api/v1/open/balance/query';
    const { balance } = this.parseObj(path, balanceSchema, await this.call(path, {}));
    return balance / 10_000;
  }

  async cancelProfile(esimTranNo: string): Promise<void> {
    await this.call('/api/v1/open/esim/cancel', { esimTranNo }, { idempotent: false });
  }

  async setWebhook(webhookUrl: string): Promise<void> {
    const validatedUrl = z.string().url().parse(webhookUrl);
    await this.call('/api/v1/open/webhook/save', { webhook: validatedUrl });
  }

  private parseObj<T>(path: string, schema: z.ZodType<T>, obj: unknown): T {
    const parsed = schema.safeParse(obj);
    if (!parsed.success) {
      throw new EsimAccessApiError(
        `eSIM Access response for ${path} did not match the documented schema: ${parsed.error.message}`,
        'permanent',
      );
    }
    return parsed.data;
  }

  /** Signs and sends a request; returns `obj` of a successful envelope. */
  private async call(
    path: string,
    body: unknown,
    options: { idempotent?: boolean } = {},
  ): Promise<unknown> {
    const failureKind: ProviderErrorKind =
      options.idempotent === false ? 'ambiguous' : 'transient';
    await this.waitForRateLimit();
    const requestBody = JSON.stringify(body);
    const timestamp = Date.now().toString();
    const requestId = randomUUID();
    const signature = createHmac('sha256', this.secretKey)
      .update(`${timestamp}${requestId}${this.accessCode}${requestBody}`)
      .digest('hex');

    let response: Response;
    try {
      response = await this.fetcher(`${baseUrl}${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'RT-AccessCode': this.accessCode,
          'RT-Timestamp': timestamp,
          'RT-RequestID': requestId,
          'RT-Signature': signature,
        },
        body: requestBody,
        signal: AbortSignal.timeout(20_000),
      });
    } catch (error) {
      throw new EsimAccessApiError(
        `eSIM Access request to ${path} failed: ${
          error instanceof Error ? error.message : 'network error'
        }`,
        failureKind,
      );
    }

    if (!response.ok) {
      throw new EsimAccessApiError(
        `eSIM Access request to ${path} failed with HTTP ${response.status}`,
        response.status >= 500 ? failureKind : 'permanent',
        response.status,
      );
    }

    let responseBody: unknown;
    try {
      responseBody = await response.json();
    } catch (error) {
      throw new EsimAccessApiError(
        `eSIM Access returned invalid JSON for ${path}: ${
          error instanceof Error ? error.message : 'unknown parse error'
        }`,
        failureKind,
        response.status,
      );
    }

    const envelope = envelopeSchema.safeParse(responseBody);
    if (!envelope.success) {
      throw new EsimAccessApiError(
        `eSIM Access response envelope for ${path} was not recognised`,
        failureKind,
        response.status,
      );
    }
    if (!envelope.data.success) {
      const code =
        envelope.data.errorCode === null || envelope.data.errorCode === undefined
          ? undefined
          : String(envelope.data.errorCode);
      const message =
        envelope.data.errorMsg ??
        envelope.data.errorMessage ??
        'provider returned success=false';
      throw new EsimAccessApiError(
        `eSIM Access rejected ${path}: ${code ? `[${code}] ` : ''}${message}`,
        code && TRANSIENT_CODES.has(code) ? 'transient' : 'permanent',
        response.status,
        code,
      );
    }
    return envelope.data.obj ?? {};
  }

  private async waitForRateLimit(): Promise<void> {
    const previousRequest = this.requestQueue;
    let releaseQueue: () => void = () => undefined;
    this.requestQueue = new Promise<void>((resolve) => {
      releaseQueue = resolve;
    });

    await previousRequest;
    const delay = Math.max(0, this.lastRequestAt + requestIntervalMs - Date.now());
    if (delay > 0) {
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
    this.lastRequestAt = Date.now();
    releaseQueue();
  }
}
