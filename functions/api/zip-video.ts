import {
  BROWSER_UA,
  CfContext,
  extractZipEntryBytes,
  fetchByteRange,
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
  const entryPath = urlObj.searchParams.get('entry') || '';
  const forceDownload = urlObj.searchParams.get('download') === '1';

  if (!rawUrl || !entryPath || !isSafeExternalUrl(rawUrl)) {
    return new Response('Invalid video request', { status: 400 });
  }

  try {
    const meta = await resolveRemoteMeta(rawUrl);
    const inspected = await inspectZipViaHttpRange(meta, 'video');
    if (!inspected) {
      return new Response('Video archive not found', { status: 404 });
    }

    const entryMeta = inspected.rangeEntries.get(entryPath);
    if (!entryMeta) {
      return new Response('Video not found in ZIP', { status: 404 });
    }

    const baseName = entryPath.split('/').pop() || 'lesson.mp4';
    const extIdx = baseName.lastIndexOf('.');
    const ext = extIdx >= 0 ? baseName.slice(extIdx + 1).toLowerCase() : 'mp4';
    const mimeType = getMediaMimeType(ext);

    if (entryMeta.method === 0) {
      const headSlice = await fetchByteRange(
        meta.directUrl,
        meta.cookieJar,
        entryMeta.localHeaderOffset,
        Math.min(meta.totalSize - 1, entryMeta.localHeaderOffset + 63)
      );
      const view = new DataView(headSlice.buffer, headSlice.byteOffset, headSlice.byteLength);
      if (headSlice.length < 30 || view.getUint32(0, true) !== 0x04034b50) {
        return new Response('Corrupt ZIP local header', { status: 500 });
      }
      const nameLen = view.getUint16(26, true);
      const extraLen = view.getUint16(28, true);
      const localDataOffset = entryMeta.localHeaderOffset + 30 + nameLen + extraLen;

      const totalLength = entryMeta.uncompressedSize;
      const rangeHeader = request.headers.get('range');
      let start = 0;
      let end = totalLength - 1;
      let status = 200;

      if (rangeHeader) {
        const m = rangeHeader.match(/bytes=(\d*)-(\d*)/);
        if (m) {
          if (!m[1] && m[2]) {
            start = Math.max(0, totalLength - parseInt(m[2], 10));
          } else {
            start = m[1] ? parseInt(m[1], 10) : 0;
            end = m[2] ? Math.min(parseInt(m[2], 10), totalLength - 1) : totalLength - 1;
          }
          if (start >= totalLength || start > end) {
            return new Response(null, {
              status: 416,
              headers: { 'Content-Range': `bytes */${totalLength}` },
            });
          }
          status = 206;
        }
      }

      const upstream = await fetch(meta.directUrl, {
        redirect: 'follow',
        headers: {
          'User-Agent': BROWSER_UA,
          Range: `bytes=${localDataOffset + start}-${localDataOffset + end}`,
          ...(meta.cookieJar ? { Cookie: meta.cookieJar } : {}),
        },
      });

      const headers = new Headers();
      headers.set('Content-Type', mimeType);
      headers.set('Accept-Ranges', 'bytes');
      headers.set('Cache-Control', 'public, max-age=3600');
      headers.set('Content-Length', String(end - start + 1));
      if (status === 206) {
        headers.set('Content-Range', `bytes ${start}-${end}/${totalLength}`);
      }
      if (forceDownload) {
        headers.set(
          'Content-Disposition',
          `attachment; filename*=UTF-8''${encodeURIComponent(baseName)}`
        );
      }

      return new Response(request.method === 'HEAD' ? null : upstream.body, { status, headers });
    }

    const bytes = await extractZipEntryBytes(meta, entryMeta);
    return serveBytesWithRange(request, bytes, mimeType, baseName, forceDownload);
  } catch {
    return new Response('Failed to stream video from archive', { status: 500 });
  }
}
