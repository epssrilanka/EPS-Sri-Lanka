import { CfContext, jsonResponse } from '../_shared/mediaProxy';

export async function onRequestPost(context: CfContext): Promise<Response> {
  try {
    await context.request.text().catch(() => {});
  } catch {
    // ignore body read failures
  }
  return jsonResponse({ ok: true, meta: {} });
}
