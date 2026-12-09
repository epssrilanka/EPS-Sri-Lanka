import {
  handleGatewayBootstrap,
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
  if (request.method !== 'GET') {
    return new Response(JSON.stringify({ ok: false, error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }
  const claims = await resolveRequestClaims(
    { get: (name: string) => request.headers.get(name) || undefined },
    env
  );
  const res = await handleGatewayBootstrap(env, claims);
  return new Response(JSON.stringify(res.body), {
    status: res.status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
};
