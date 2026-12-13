import { BROWSER_UA } from '../../_shared/dictionaryEdge';

interface CfContext {
  request: Request;
}

async function fetchGoogleTtsAudio(lang: 'si' | 'ko', text: string): Promise<ArrayBuffer | null> {
  const clients = ['tw-ob', 'gtx'];
  for (const client of clients) {
    try {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${lang}&client=${client}&ttsspeed=0.95&q=${encodeURIComponent(
        text
      )}`;
      const upstream = await fetch(url, {
        headers: {
          'User-Agent': BROWSER_UA,
          Referer: 'https://translate.google.com/',
        },
        signal: AbortSignal.timeout(7000),
      });
      if (!upstream.ok) continue;
      const buf = await upstream.arrayBuffer();
      if (buf.byteLength >= 100) {
        return buf;
      }
    } catch {
      // try next client
    }
  }
  return null;
}

export async function onRequest(context: CfContext): Promise<Response> {
  const { request } = context;
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  const urlObj = new URL(request.url);
  const rawLang = (urlObj.searchParams.get('lang') || 'ko').trim().toLowerCase();
  const ttsLang: 'si' | 'ko' = rawLang === 'si' ? 'si' : 'ko';
  const rawText = (urlObj.searchParams.get('text') || '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, 220);

  if (!rawText) {
    return new Response('Missing text parameter', { status: 400 });
  }

  // Check Cloudflare Edge Cache first
  const cacheStorage = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
  const cacheKeyUrl = new URL(request.url);
  cacheKeyUrl.search = `?lang=${ttsLang}&text=${encodeURIComponent(rawText)}`;
  const cacheReq = new Request(cacheKeyUrl.toString(), { method: 'GET' });

  if (cacheStorage) {
    try {
      const cached = await cacheStorage.match(cacheReq);
      if (cached) return cached;
    } catch {
      // ignore cache lookup errors
    }
  }

  const audioBuf = await fetchGoogleTtsAudio(ttsLang, rawText);
  if (!audioBuf) {
    return new Response('Audio unavailable', { status: 502 });
  }

  const resp = new Response(audioBuf, {
    status: 200,
    headers: {
      'Content-Type': 'audio/mpeg',
      'Content-Length': String(audioBuf.byteLength),
      'Cache-Control': 'public, max-age=86400',
    },
  });

  if (cacheStorage) {
    try {
      await cacheStorage.put(cacheReq, resp.clone());
    } catch {
      // ignore cache write errors
    }
  }

  return resp;
}
