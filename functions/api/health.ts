import { CfContext, jsonResponse } from '../_shared/mediaProxy';

export async function onRequest(_context: CfContext): Promise<Response> {
  return jsonResponse({ ok: true });
}
