import {
  jsonResponse,
  readDeviceQuotaWords,
  writeDeviceQuotaWords,
  type DictionaryEdgeEnv,
} from '../../../_shared/dictionaryEdge';

interface CfContext {
  request: Request;
  env?: DictionaryEdgeEnv;
}

export async function onRequest(context: CfContext): Promise<Response> {
  const { request, env = {} } = context;
  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405);
  }
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const deviceId = String(body.deviceId || '').trim().slice(0, 120);
    const word = String(body.word || '').trim().slice(0, 120).toLowerCase();
    const limitRaw = typeof body.limit === 'number' ? body.limit : Number(body.limit || 0);
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : undefined;

    if (!deviceId) {
      return jsonResponse({ ok: true, allowed: true, used: 0, words: [] });
    }

    const quota = await readDeviceQuotaWords(env, deviceId);
    const existing = [...quota.words];
    if (word && !existing.includes(word)) {
      if (limit && limit < 9999 && existing.length >= limit) {
        return jsonResponse(
          { ok: false, limitReached: true, allowed: false, used: existing.length, words: existing },
          429
        );
      }
      existing.push(word);
      const nextDevices = { ...quota.allDevices, [deviceId]: existing.slice(0, 150) };
      await writeDeviceQuotaWords(env, quota.date, nextDevices);
    }

    return jsonResponse({
      ok: true,
      date: quota.date,
      allowed: true,
      used: existing.length,
      words: existing,
    });
  } catch {
    return jsonResponse({ ok: false }, 400);
  }
}
