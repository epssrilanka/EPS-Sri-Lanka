import {
  jsonResponse,
  readDeviceQuotaWords,
  type DictionaryEdgeEnv,
} from '../../_shared/dictionaryEdge';

interface CfContext {
  request: Request;
  env?: DictionaryEdgeEnv;
}

export async function onRequest(context: CfContext): Promise<Response> {
  const { request, env = {} } = context;
  const url = new URL(request.url);
  const deviceId = (url.searchParams.get('deviceId') || '').trim().slice(0, 120);
  const quota = await readDeviceQuotaWords(env, deviceId);
  return jsonResponse({
    ok: true,
    date: quota.date,
    used: quota.words.length,
    words: quota.words,
  });
}
