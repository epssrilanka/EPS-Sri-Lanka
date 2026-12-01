import {
  CfContext,
  extractZipEntryBytes,
  getMediaMimeType,
  inspectZipViaHttpRange,
  isSafeExternalUrl,
  resolveRemoteMeta,
  serveBytesWithRange,
} from '../_shared/mediaProxy';

export async function onRequest(context: CfContext): Promise<Response> {
  const { request } = context;
  const urlObj = new URL(request.url);
  const rawUrl = (urlObj.searchParams.get('url') || '').trim();
  const entryQuery = urlObj.searchParams.get('entry') || '';
  const idxQuery = urlObj.searchParams.get('idx') ? Number(urlObj.searchParams.get('idx')) : NaN;
  const forceDownload = urlObj.searchParams.get('download') === '1';

  if (!rawUrl || (!entryQuery && Number.isNaN(idxQuery)) || !isSafeExternalUrl(rawUrl)) {
    return new Response('Invalid track request', { status: 400 });
  }

  try {
    const meta = await resolveRemoteMeta(rawUrl);
    const inspected = await inspectZipViaHttpRange(meta, 'audio');
    if (!inspected) {
      return new Response('Archive not found', { status: 404 });
    }

    let resolvedPath = entryQuery;
    if (!resolvedPath || !inspected.rangeEntries.has(resolvedPath)) {
      if (!Number.isNaN(idxQuery) && idxQuery >= 1 && idxQuery <= inspected.tracks.length) {
        resolvedPath = inspected.tracks[idxQuery - 1].path;
      }
    }

    const entryMeta = resolvedPath ? inspected.rangeEntries.get(resolvedPath) : undefined;
    if (!entryMeta) {
      return new Response('Audio clip not found inside ZIP', { status: 404 });
    }

    const bytes = await extractZipEntryBytes(meta, entryMeta);
    const baseName = resolvedPath.split('/').pop() || 'track.mp3';
    const extIdx = baseName.lastIndexOf('.');
    const ext = extIdx >= 0 ? baseName.slice(extIdx + 1).toLowerCase() : 'mp3';
    const mimeType = getMediaMimeType(ext);

    return serveBytesWithRange(request, bytes, mimeType, baseName, forceDownload);
  } catch {
    return new Response('Failed to stream audio clip from ZIP', { status: 500 });
  }
}
