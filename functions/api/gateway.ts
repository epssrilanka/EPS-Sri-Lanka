import {
  handleGatewayAction,
  resolveRequestClaims,
  type GatewayEnv,
} from '../_shared/gateway';

interface CfContext {
  request: Request;
  env?: GatewayEnv;
}

export const onRequest = async (context: CfContext): Promise<Response> => {
  const { request, env = {} } = context;
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ ok: false, error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  let body: Record<string, unknown> = {};
  try {
    const parsed = await request.json();
    if (parsed && typeof parsed === 'object') body = parsed as Record<string, unknown>;
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid JSON body' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  const claims = await resolveRequestClaims(
    { get: (name: string) => request.headers.get(name) || undefined },
    env
  );
  const url = new URL(request.url);
  const originHeader = (request.headers.get('origin') || '').toLowerCase();
  const refererHeader = (request.headers.get('referer') || '').toLowerCase();
  const isHttps =
    url.protocol === 'https:' ||
    request.headers.get('x-forwarded-proto') === 'https' ||
    originHeader.startsWith('https://') ||
    refererHeader.startsWith('https://');
  const secFetchDest = (request.headers.get('sec-fetch-dest') || '').toLowerCase();
  const secFetchSite = (request.headers.get('sec-fetch-site') || '').toLowerCase();
  const isCrossSiteIframe = secFetchDest === 'iframe' || secFetchSite === 'cross-site';
  const result = await handleGatewayAction(body, env, claims, isHttps, isCrossSiteIframe);

  const headers = new Headers({
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  });
  if (Array.isArray(result.setCookies) && result.setCookies.length > 0) {
    for (const c of result.setCookies) {
      if (c) headers.append('Set-Cookie', c);
    }
  } else if (result.setCookie) {
    headers.set('Set-Cookie', result.setCookie);
  }
  return new Response(JSON.stringify(result.body), {
    status: result.status,
    headers,
  });
};
