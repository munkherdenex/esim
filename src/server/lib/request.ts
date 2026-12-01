/**
 * Best-effort client IP for rate limiting. Behind Traefik the right-most
 * X-Forwarded-For entry is the address Traefik itself observed, which a client
 * cannot spoof by sending its own X-Forwarded-For header.
 */
export function getClientIp(headers: Headers): string {
  const forwardedFor = headers.get('x-forwarded-for');
  return (
    forwardedFor?.split(',').at(-1)?.trim() ||
    headers.get('x-real-ip') ||
    'unknown'
  );
}

export async function readJsonBody(
  request: Request,
  maxBytes = 16_384,
): Promise<{ ok: true; body: unknown } | { ok: false }> {
  const declaredLength = Number(request.headers.get('content-length') ?? 0);
  if (declaredLength > maxBytes) return { ok: false };
  try {
    const text = await request.text();
    if (Buffer.byteLength(text, 'utf8') > maxBytes) return { ok: false };
    return { ok: true, body: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}
