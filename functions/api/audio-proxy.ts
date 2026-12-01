import { CfContext, isSafeExternalUrl, proxyRangeMedia } from '../_shared/mediaProxy';

export async function onRequest(context: CfContext): Promise<Response> {
  const { request } = context;
  const urlObj = new URL(request.url);
  const rawUrl = (urlObj.searchParams.get('url') || '').trim();
  const forceDownload = urlObj.searchParams.get('download') === '1';

  if (!rawUrl || !isSafeExternalUrl(rawUrl)) {
    return new Response('Invalid Audio URL', { status: 400 });
  }

  try {
    return await proxyRangeMedia(request, rawUrl, 'audio', { forceDownload });
  } catch {
    return new Response('Failed to stream audio', { status: 502 });
  }
}
