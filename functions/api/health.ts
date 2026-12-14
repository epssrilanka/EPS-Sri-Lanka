import { jsonResponse } from '../_shared/mediaProxy';
import { getSupabaseConfig, type GatewayEnv } from '../_shared/gateway';

interface HealthCfContext {
  request: Request;
  env?: GatewayEnv;
}

export async function onRequest(context: HealthCfContext): Promise<Response> {
  const { sbUrl, sbKey } = getSupabaseConfig(context.env || {});
  return jsonResponse({ ok: true, databaseConfigured: Boolean(sbUrl && sbKey) });
}
