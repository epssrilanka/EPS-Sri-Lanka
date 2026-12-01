import { CfContext, isSafeExternalUrl, proxyRangeMedia } from '../_shared/mediaProxy';

export async function onRequest(context: CfContext): Promise<Response> {
  const { request } = context;
  const urlObj = new URL(request.url);
  const rawUrl = (urlObj.searchParams.get('url') || '').trim();

  if (!rawUrl || !isSafeExternalUrl(rawUrl)) {
    return new Response('Invalid Video URL', { status: 400 });
  }

  try {
    return await proxyRangeMedia(request, rawUrl, 'video');
  } catch {
    return new Response('Failed to stream video', { status: 502 });
  }
}
