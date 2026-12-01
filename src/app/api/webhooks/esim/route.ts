import { createHash } from 'node:crypto';
import { env } from '@/lib/env';
import { handleEsimWebhook, webhookEnvelopeSchema } from '@/server/esim/webhook';
import { readJsonBody } from '@/server/lib/request';
import { verifySignedValue, signValue } from '@/server/lib/signing';

export const runtime = 'nodejs';

function secretMatches(provided: string): boolean {
  if (!env.ESIM_WEBHOOK_SECRET) return false;
  // Compare via HMAC so the comparison is constant-time regardless of length.
  return verifySignedValue(
    'esim-webhook',
    provided,
    signValue('esim-webhook', env.ESIM_WEBHOOK_SECRET),
  );
}

export async function POST(request: Request): Promise<Response> {
  if (!secretMatches(new URL(request.url).searchParams.get('secret') ?? '')) {
    return Response.json({ error: 'Not found' }, { status: 404 });
  }

  const body = await readJsonBody(request, 65_536);
  if (!body.ok) return Response.json({ error: 'Invalid JSON payload' }, { status: 400 });
  if (!webhookEnvelopeSchema.safeParse(body.body).success) {
    // Acknowledge unknown shapes so the provider does not retry forever.
    console.warn('Unrecognised eSIM Access webhook payload', {
      payloadHash: createHash('sha256').update(JSON.stringify(body.body)).digest('hex'),
    });
    return Response.json({ received: true });
  }

  try {
    const result = await handleEsimWebhook(body.body);
    return Response.json({ received: true, result });
  } catch (error) {
    console.error('Failed to process eSIM Access webhook:', error);
    // Non-2xx asks the provider to redeliver; scheduled checks are the fallback.
    return Response.json({ error: 'Webhook could not be processed' }, { status: 503 });
  }
}
