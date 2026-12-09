import {
  handleAdminPayHereMerchantApi,
  parseRequestBodyToRecord,
  payhereJsonResponse,
  PayHereCfContext,
} from '../../_shared/payhere';
import { resolveRequestClaims, type GatewayEnv } from '../../_shared/gateway';

export async function onRequest(context: PayHereCfContext & { env?: PayHereCfContext['env'] & GatewayEnv }): Promise<Response> {
  const { request, env } = context;

  if (request.method !== 'POST') {
    return payhereJsonResponse({ ok: false, error: 'Method not allowed' }, 405);
  }

  const claims = await resolveRequestClaims(
    { get: (name: string) => request.headers.get(name) || undefined },
    env || {}
  );
  const authHeader = request.headers.get('authorization') || '';
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const effectiveToken =
    claims?.role === 'admin' && claims.adminPaymentToken
      ? claims.adminPaymentToken
      : bearerToken;

  const rawBody = await parseRequestBodyToRecord(request);
  const result = await handleAdminPayHereMerchantApi(rawBody, effectiveToken, env || {});
  return payhereJsonResponse(result.body, result.status);
}
