import {
  handleAdminPayHereMerchantApi,
  parseRequestBodyToRecord,
  payhereJsonResponse,
  PayHereCfContext,
} from '../../_shared/payhere';

export async function onRequest(context: PayHereCfContext): Promise<Response> {
  const { request, env } = context;

  if (request.method !== 'POST') {
    return payhereJsonResponse({ ok: false, error: 'Method not allowed' }, 405);
  }

  const authHeader = request.headers.get('authorization') || '';
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';

  const rawBody = await parseRequestBodyToRecord(request);
  const result = await handleAdminPayHereMerchantApi(rawBody, bearerToken, env || {});
  return payhereJsonResponse(result.body, result.status);
}
