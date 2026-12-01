import { CfContext, isSafeExternalUrl, proxyRangeMedia } from '../_shared/mediaProxy';

export async function onRequest(context: CfContext): Promise<Response> {
  const { request } = context;
  const urlObj = new URL(request.url);
  const rawUrl = (urlObj.searchParams.get('url') || '').trim();

  if (!rawUrl || !isSafeExternalUrl(rawUrl)) {
    return new Response('Invalid PDF URL', { status: 400 });
  }

  try {
    return await proxyRangeMedia(request, rawUrl, 'pdf');
  } catch {
    return new Response('Failed to stream PDF', { status: 502 });
  }
}
