import {
  createPayHereCheckoutSession,
  parseRequestBodyToRecord,
  payhereJsonResponse,
  PayHereCfContext,
} from '../../_shared/payhere';

export async function onRequest(context: PayHereCfContext): Promise<Response> {
  const { request, env } = context;

  if (request.method === 'GET' || request.method === 'HEAD') {
    return payhereJsonResponse({
      ok: true,
      service: 'EPS Sri Lanka PayHere Checkout Session Endpoint',
      method: 'POST',
      status: 'ready',
    });
  }

  if (request.method !== 'POST') {
    return payhereJsonResponse({ ok: false, error: 'Method not allowed' }, 405);
  }

  const rawBody = await parseRequestBodyToRecord(request);
  const result = await createPayHereCheckoutSession(rawBody, env || {}, {
    originHeader: request.headers.get('origin') || undefined,
    refererHeader: request.headers.get('referer') || undefined,
    hostHeader:
      request.headers.get('x-forwarded-host') || request.headers.get('host') || undefined,
    protoHeader: request.headers.get('x-forwarded-proto') || undefined,
  });
  return payhereJsonResponse(result.body, result.status);
}
