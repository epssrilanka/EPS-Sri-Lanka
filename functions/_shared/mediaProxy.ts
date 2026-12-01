export interface CfContext {
  request: Request;
}

export const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

export const AUDIO_EXT_REGEX = /\.(mp3|wav|ogg|m4a|aac|flac|webm|opus)$/i;
export const VIDEO_EXT_REGEX = /\.(mp4|webm|mov|m4v|mkv|avi|3gp|flv)$/i;
const NON_VIDEO_EXT_REGEX =
  /\.(pdf|zip|rar|7z|doc|docx|txt|xls|xlsx|ppt|pptx|jpg|jpeg|png|gif|mp3|wav|ogg|m4a|aac|flac)$/i;
const NON_AUDIO_EXT_REGEX =
  /\.(pdf|zip|rar|7z|doc|docx|txt|xls|xlsx|ppt|pptx|jpg|jpeg|png|gif|mp4|mov|mkv|avi|webm)$/i;

const naturalCollator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
});

export interface ZipTrackMeta {
  index: number;
  name: string;
  folder: string;
  path: string;
  ext: string;
  size: number;
  streamUrl: string;
}

export interface VideoPackItem {
  index: number;
  name: string;
  folder: string;
  ext: string;
  size: number;
  streamUrl: string;
  previewUrl?: string;
  downloadUrl?: string;
  thumbnailUrl?: string;
}

export interface RangeZipEntryMeta {
  path: string;
  method: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
}

export interface ResolvedRemoteMeta {
  rawUrl: string;
  directUrl: string;
  cookieJar: string;
  totalSize: number;
  contentType: string;
  filename: string;
  acceptRanges: boolean;
  headBytes: Uint8Array;
  statusCode: number;
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function extractDriveFolderId(rawUrl: string): string | null {
  if (!rawUrl.includes('drive.google.com') && !rawUrl.includes('docs.google.com')) {
    return null;
  }
  const folderMatch = rawUrl.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch && folderMatch[1]) return folderMatch[1];

  if (/folderview/i.test(rawUrl)) {
    const idMatch = rawUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (idMatch && idMatch[1]) return idMatch[1];
  }
  return null;
}

export function extractDriveFileId(rawUrl: string): string | null {
  if (extractDriveFolderId(rawUrl)) return null;
  if (
    !rawUrl.includes('drive.google.com') &&
    !rawUrl.includes('docs.google.com') &&
    !rawUrl.includes('drive.usercontent.google.com')
  ) {
    return null;
  }
  const fileMatch = rawUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch && fileMatch[1]) return fileMatch[1];

  const idMatch = rawUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idMatch && idMatch[1]) return idMatch[1];

  return null;
}

export function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)));
}

function getExt(filePath: string): string {
  const base = filePath.split('/').pop() || '';
  const idx = base.lastIndexOf('.');
  return idx >= 0 ? base.slice(idx + 1).toLowerCase() : '';
}

function getBaseName(filePath: string): string {
  const clean = filePath.replace(/\/+$/, '');
  const idx = clean.lastIndexOf('/');
  return idx >= 0 ? clean.slice(idx + 1) : clean;
}

function getDirName(filePath: string): string {
  const clean = filePath.replace(/\/+$/, '');
  const idx = clean.lastIndexOf('/');
  return idx > 0 ? clean.slice(0, idx) : '';
}

export function getMediaMimeType(ext: string): string {
  switch (ext.toLowerCase()) {
    case 'mp3':
      return 'audio/mpeg';
    case 'wav':
      return 'audio/wav';
    case 'ogg':
      return 'audio/ogg';
    case 'm4a':
      return 'audio/mp4';
    case 'aac':
      return 'audio/aac';
    case 'flac':
      return 'audio/flac';
    case 'opus':
      return 'audio/opus';
    case 'mp4':
    case 'm4v':
      return 'video/mp4';
    case 'webm':
      return 'video/webm';
    case 'mov':
      return 'video/quicktime';
    case 'mkv':
      return 'video/x-matroska';
    case 'avi':
      return 'video/x-msvideo';
    case '3gp':
      return 'video/3gpp';
    default:
      return 'application/octet-stream';
  }
}

export function sniffMediaMimeFromHead(
  headBytes: Uint8Array,
  contentType: string,
  filename: string,
  kind: 'audio' | 'video' | 'pdf'
): string {
  if (kind === 'pdf') return 'application/pdf';

  const ext = getExt(filename || '');
  if (ext) {
    const byExt = getMediaMimeType(ext);
    if (byExt !== 'application/octet-stream') return byExt;
  }

  const ct = (contentType || '').split(';')[0].trim().toLowerCase();
  if (ct.startsWith('audio/') || ct.startsWith('video/')) {
    return ct;
  }

  if (headBytes && headBytes.length >= 12) {
    if (
      (headBytes[0] === 0x49 && headBytes[1] === 0x44 && headBytes[2] === 0x33) ||
      (headBytes[0] === 0xff && (headBytes[1] & 0xe0) === 0xe0)
    ) {
      return 'audio/mpeg';
    }
    const ascii0 = String.fromCharCode(
      headBytes[0],
      headBytes[1],
      headBytes[2],
      headBytes[3]
    );
    const ascii4 = String.fromCharCode(
      headBytes[4],
      headBytes[5],
      headBytes[6],
      headBytes[7]
    );
    const ascii8 = String.fromCharCode(
      headBytes[8],
      headBytes[9],
      headBytes[10],
      headBytes[11]
    );
    if (ascii0 === 'OggS') return 'audio/ogg';
    if (ascii0 === 'RIFF' && ascii8 === 'WAVE') return 'audio/wav';
    if (ascii0 === 'fLaC') return 'audio/flac';
    if (ascii4 === 'ftyp') {
      if (kind === 'audio' || ascii8.toLowerCase().startsWith('m4a')) return 'audio/mp4';
      return 'video/mp4';
    }
    if (
      headBytes[0] === 0x1a &&
      headBytes[1] === 0x45 &&
      headBytes[2] === 0xdf &&
      headBytes[3] === 0xa3
    ) {
      return 'video/webm';
    }
  }

  return kind === 'audio' ? 'audio/mpeg' : 'video/mp4';
}

function mergeCookies(existing: string, setCookieHeader: string | null): string {
  if (!setCookieHeader) return existing;
  const pairs = setCookieHeader
    .split(/,(?=[^ ;]+=)/)
    .map((c) => c.split(';')[0].trim())
    .filter(Boolean);
  if (pairs.length === 0) return existing;
  return existing ? `${existing}; ${pairs.join('; ')}` : pairs.join('; ');
}

function parseFilenameFromHeaders(headers: Headers): string {
  const disp = headers.get('content-disposition') || '';
  const utfMatch = disp.match(/filename\*=UTF-8''([^;]+)/i);
  if (utfMatch && utfMatch[1]) {
    try {
      return decodeURIComponent(utfMatch[1].replace(/["']/g, '').trim());
    } catch {
      // ignore
    }
  }
  const plainMatch = disp.match(/filename="?([^";]+)"?/i);
  if (plainMatch && plainMatch[1]) {
    return plainMatch[1].trim();
  }
  return '';
}

function parseDriveConfirmUrl(html: string, baseUrl: string): string | null {
  const formMatch = html.match(/<form[^>]+action=["']([^"']+)["'][^>]*>([\s\S]*?)<\/form>/i);
  if (formMatch) {
    const actionRaw = decodeHtmlEntities(formMatch[1]);
    const formBody = formMatch[2];
    try {
      const actionUrl = new URL(actionRaw, baseUrl);
      const inputRegex = /<input[^>]+>/gi;
      let match: RegExpExecArray | null;
      while ((match = inputRegex.exec(formBody)) !== null) {
        const tag = match[0];
        const nameMatch = tag.match(/name=["']([^"']+)["']/i);
        const valueMatch = tag.match(/value=["']([^"']*)["']/i);
        if (nameMatch && nameMatch[1]) {
          actionUrl.searchParams.set(
            nameMatch[1],
            decodeHtmlEntities(valueMatch ? valueMatch[1] : '')
          );
        }
      }
      return actionUrl.toString();
    } catch {
      // fall through
    }
  }

  const hrefMatch = html.match(/href=["']([^"']*confirm=[^"']+)["']/i);
  if (hrefMatch && hrefMatch[1]) {
    try {
      return new URL(decodeHtmlEntities(hrefMatch[1]), baseUrl).toString();
    } catch {
      // ignore
    }
  }
  return null;
}

export function isBytesHtml(bytes: Uint8Array, contentType: string): boolean {
  if ((contentType || '').toLowerCase().includes('text/html')) return true;
  if (!bytes || bytes.length === 0) return false;
  const text = new TextDecoder().decode(bytes.subarray(0, Math.min(bytes.length, 64))).trim();
  return text.startsWith('<');
}

export function hasZipSignature(bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false;
  return (
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    ((bytes[2] === 0x03 && bytes[3] === 0x04) ||
      (bytes[2] === 0x05 && bytes[3] === 0x06) ||
      (bytes[2] === 0x07 && bytes[3] === 0x08))
  );
}

export async function resolveRemoteMeta(rawUrl: string): Promise<ResolvedRemoteMeta> {
  const driveId = extractDriveFileId(rawUrl);
  let currentUrl = driveId
    ? `https://drive.usercontent.google.com/download?id=${driveId}&export=download&confirm=t`
    : rawUrl;
  let cookieJar = '';

  for (let attempt = 0; attempt < 4; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14000);
    let res: Response;
    try {
      res = await fetch(currentUrl, {
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent': BROWSER_UA,
          Range: 'bytes=0-63',
          ...(cookieJar ? { Cookie: cookieJar } : {}),
        },
      });
    } finally {
      clearTimeout(timer);
    }

    cookieJar = mergeCookies(cookieJar, res.headers.get('set-cookie'));
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const filename = parseFilenameFromHeaders(res.headers);
    const contentRange = res.headers.get('content-range') || '';
    const contentLength = Number(res.headers.get('content-length') || '0');
    const acceptRangesHeader = (res.headers.get('accept-ranges') || '').toLowerCase();

    let totalSize = 0;
    const rangeMatch = contentRange.match(/bytes\s+\d+-\d+\/(\d+)/i);
    if (rangeMatch && rangeMatch[1]) {
      totalSize = Number(rangeMatch[1]);
    } else if (contentLength > 0) {
      totalSize = contentLength;
    }

    if (
      contentType.includes('text/html') &&
      (currentUrl.includes('drive.google.com') ||
        currentUrl.includes('drive.usercontent.google.com') ||
        currentUrl.includes('docs.google.com'))
    ) {
      const htmlBuf = new Uint8Array(await res.arrayBuffer());
      const htmlText = new TextDecoder().decode(
        htmlBuf.subarray(0, Math.min(htmlBuf.length, 64 * 1024))
      );
      const confirmUrl = parseDriveConfirmUrl(htmlText, res.url || currentUrl);
      if (confirmUrl && confirmUrl !== currentUrl) {
        currentUrl = confirmUrl;
        continue;
      }
      if (attempt === 0 && driveId && currentUrl.includes('drive.usercontent.google.com')) {
        currentUrl = `https://drive.google.com/uc?export=download&confirm=t&id=${driveId}`;
        continue;
      }
      if (attempt === 1 && driveId && currentUrl.includes('confirm=t')) {
        currentUrl = `https://drive.google.com/uc?export=download&id=${driveId}`;
        continue;
      }

      return {
        rawUrl,
        directUrl: res.url || currentUrl,
        cookieJar,
        totalSize: htmlBuf.length,
        contentType,
        filename,
        acceptRanges: false,
        headBytes: htmlBuf,
        statusCode: res.status,
      };
    }

    let headBytes: Uint8Array;
    if (res.status === 206 || (contentLength > 0 && contentLength <= 65536)) {
      headBytes = new Uint8Array(await res.arrayBuffer());
    } else {
      const reader = res.body?.getReader();
      if (reader) {
        const chunks: Uint8Array[] = [];
        let got = 0;
        while (got < 64) {
          const { done, value } = await reader.read();
          if (done || !value) break;
          chunks.push(value);
          got += value.length;
        }
        await reader.cancel().catch(() => {});
        const merged = new Uint8Array(Math.min(64, got));
        let off = 0;
        for (const c of chunks) {
          const slice = c.subarray(0, Math.min(c.length, merged.length - off));
          merged.set(slice, off);
          off += slice.length;
        }
        headBytes = merged;
      } else {
        headBytes = new Uint8Array(0);
      }
    }

    return {
      rawUrl,
      directUrl: res.url || currentUrl,
      cookieJar,
      totalSize,
      contentType,
      filename,
      acceptRanges: res.status === 206 || acceptRangesHeader === 'bytes',
      headBytes,
      statusCode: res.status,
    };
  }

  throw new Error('RESOLVE_FAILED');
}

export async function fetchByteRange(
  directUrl: string,
  cookieJar: string,
  start: number,
  end: number
): Promise<Uint8Array> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  try {
    const res = await fetch(directUrl, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': BROWSER_UA,
        Range: `bytes=${start}-${end}`,
        ...(cookieJar ? { Cookie: cookieJar } : {}),
      },
    });
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('text/html')) {
      throw new Error('DRIVE_HTML_EXPIRED');
    }
    if (!res.ok && res.status !== 206) {
      throw new Error(`HTTP_${res.status}`);
    }
    return new Uint8Array(await res.arrayBuffer());
  } finally {
    clearTimeout(timeout);
  }
}

function readUint64LE(view: DataView, offset: number): number {
  const low = view.getUint32(offset, true);
  const high = view.getUint32(offset + 4, true);
  return high * 4294967296 + low;
}

export function parseCentralDirectoryEntries(
  cdBuf: Uint8Array,
  rawUrl: string,
  extRegex: RegExp,
  streamEndpoint: '/api/zip-track' | '/api/zip-video'
): { tracks: ZipTrackMeta[]; rangeEntries: Map<string, RangeZipEntryMeta> } {
  const view = new DataView(cdBuf.buffer, cdBuf.byteOffset, cdBuf.byteLength);
  const utf8Dec = new TextDecoder('utf-8');
  let latin1Dec: TextDecoder;
  try {
    latin1Dec = new TextDecoder('latin1');
  } catch {
    latin1Dec = utf8Dec;
  }

  const rangeEntries = new Map<string, RangeZipEntryMeta>();
  const rawList: {
    path: string;
    name: string;
    folder: string;
    ext: string;
    method: number;
    compressedSize: number;
    uncompressedSize: number;
    localHeaderOffset: number;
  }[] = [];

  let pos = 0;
  while (pos + 46 <= cdBuf.length) {
    const sig = view.getUint32(pos, true);
    if (sig !== 0x02014b50) break;

    const flags = view.getUint16(pos + 8, true);
    const method = view.getUint16(pos + 10, true);
    let compressedSize = view.getUint32(pos + 20, true);
    let uncompressedSize = view.getUint32(pos + 24, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    let localHeaderOffset = view.getUint32(pos + 42, true);

    const nextPos = pos + 46 + nameLen + extraLen + commentLen;
    if (nextPos > cdBuf.length) break;

    const nameBytes = cdBuf.subarray(pos + 46, pos + 46 + nameLen);
    const isUtf8 = (flags & 0x0800) !== 0;
    const relativePath = (isUtf8 ? utf8Dec : latin1Dec).decode(nameBytes);

    if (
      uncompressedSize === 0xffffffff ||
      compressedSize === 0xffffffff ||
      localHeaderOffset === 0xffffffff
    ) {
      let exPos = pos + 46 + nameLen;
      const exEnd = exPos + extraLen;
      while (exPos + 4 <= exEnd) {
        const headerId = view.getUint16(exPos, true);
        const dataSize = view.getUint16(exPos + 2, true);
        if (headerId === 0x0001) {
          let cursor = exPos + 4;
          if (uncompressedSize === 0xffffffff && cursor + 8 <= exPos + 4 + dataSize) {
            uncompressedSize = readUint64LE(view, cursor);
            cursor += 8;
          }
          if (compressedSize === 0xffffffff && cursor + 8 <= exPos + 4 + dataSize) {
            compressedSize = readUint64LE(view, cursor);
            cursor += 8;
          }
          if (localHeaderOffset === 0xffffffff && cursor + 8 <= exPos + 4 + dataSize) {
            localHeaderOffset = readUint64LE(view, cursor);
            cursor += 8;
          }
          break;
        }
        exPos += 4 + dataSize;
      }
    }

    pos = nextPos;

    if (relativePath.endsWith('/')) continue;
    if (relativePath.startsWith('__MACOSX/') || relativePath.includes('/__MACOSX/')) continue;

    const baseName = getBaseName(relativePath);
    if (!baseName || baseName.startsWith('._')) continue;

    const extMatch = baseName.match(extRegex);
    if (!extMatch) continue;

    const dirName = getDirName(relativePath);
    rawList.push({
      path: relativePath,
      name: baseName,
      folder: dirName === '.' ? '' : dirName,
      ext: extMatch[1].toLowerCase(),
      method,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
    });
  }

  rawList.sort((a, b) => naturalCollator.compare(a.path, b.path));

  const tracks: ZipTrackMeta[] = rawList.map((item, idx) => {
    rangeEntries.set(item.path, {
      path: item.path,
      method: item.method,
      compressedSize: item.compressedSize,
      uncompressedSize: item.uncompressedSize,
      localHeaderOffset: item.localHeaderOffset,
    });
    return {
      index: idx + 1,
      name: item.name,
      folder: item.folder,
      path: item.path,
      ext: item.ext,
      size: item.uncompressedSize,
      streamUrl: `${streamEndpoint}?url=${encodeURIComponent(rawUrl)}&idx=${idx + 1}&entry=${encodeURIComponent(item.path)}`,
    };
  });

  return { tracks, rangeEntries };
}

export async function inspectZipViaHttpRange(
  meta: ResolvedRemoteMeta,
  kind: 'audio' | 'video'
): Promise<{
  tracks: ZipTrackMeta[];
  rangeEntries: Map<string, RangeZipEntryMeta>;
} | null> {
  if (!meta.acceptRanges || meta.totalSize < 22) return null;

  const tailSize = Math.min(meta.totalSize, 65558);
  const tailStart = meta.totalSize - tailSize;
  const tailBuf = await fetchByteRange(
    meta.directUrl,
    meta.cookieJar,
    tailStart,
    meta.totalSize - 1
  );
  const tailView = new DataView(tailBuf.buffer, tailBuf.byteOffset, tailBuf.byteLength);

  let eocdOffset = -1;
  for (let i = tailBuf.length - 22; i >= 0; i--) {
    if (
      tailBuf[i] === 0x50 &&
      tailBuf[i + 1] === 0x4b &&
      tailBuf[i + 2] === 0x05 &&
      tailBuf[i + 3] === 0x06
    ) {
      const commentLen = tailView.getUint16(i + 20, true);
      if (i + 22 + commentLen === tailBuf.length) {
        eocdOffset = i;
        break;
      }
      if (eocdOffset === -1) eocdOffset = i;
    }
  }
  if (eocdOffset === -1) return null;

  let cdSize = tailView.getUint32(eocdOffset + 12, true);
  let cdOffset = tailView.getUint32(eocdOffset + 16, true);

  if ((cdSize === 0xffffffff || cdOffset === 0xffffffff) && eocdOffset >= 20) {
    const locPos = eocdOffset - 20;
    if (tailView.getUint32(locPos, true) === 0x07064b50) {
      const zip64EocdOffset = readUint64LE(tailView, locPos + 8);
      const zip64Buf = await fetchByteRange(
        meta.directUrl,
        meta.cookieJar,
        zip64EocdOffset,
        zip64EocdOffset + 55
      );
      const zView = new DataView(zip64Buf.buffer, zip64Buf.byteOffset, zip64Buf.byteLength);
      if (zip64Buf.length >= 56 && zView.getUint32(0, true) === 0x06064b50) {
        cdSize = readUint64LE(zView, 40);
        cdOffset = readUint64LE(zView, 48);
      }
    }
  }

  if (cdSize <= 0 || cdSize > 25 * 1024 * 1024 || cdOffset + cdSize > meta.totalSize) {
    return null;
  }

  let cdBuf: Uint8Array;
  if (cdOffset >= tailStart && cdOffset + cdSize <= meta.totalSize) {
    cdBuf = tailBuf.subarray(cdOffset - tailStart, cdOffset - tailStart + cdSize);
  } else {
    cdBuf = await fetchByteRange(meta.directUrl, meta.cookieJar, cdOffset, cdOffset + cdSize - 1);
  }

  const extRegex = kind === 'video' ? VIDEO_EXT_REGEX : AUDIO_EXT_REGEX;
  const endpoint = kind === 'video' ? '/api/zip-video' : '/api/zip-track';
  return parseCentralDirectoryEntries(cdBuf, meta.rawUrl, extRegex, endpoint);
}

export async function inflateRawBytes(compressed: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  const copy = new Uint8Array(compressed.byteLength);
  copy.set(compressed);
  const writePromise = writer.write(copy).then(() => writer.close());
  const chunks: Uint8Array[] = [];
  const reader = ds.readable.getReader();
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    chunks.push(value);
    total += value.length;
  }
  await writePromise;
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return out;
}

export async function extractZipEntryBytes(
  meta: ResolvedRemoteMeta,
  entryMeta: RangeZipEntryMeta
): Promise<Uint8Array> {
  const start = entryMeta.localHeaderOffset;
  const maxEnd = Math.min(meta.totalSize - 1, start + 30 + 1024 + entryMeta.compressedSize);
  const slice = await fetchByteRange(meta.directUrl, meta.cookieJar, start, maxEnd);
  const view = new DataView(slice.buffer, slice.byteOffset, slice.byteLength);

  if (slice.length < 30 || view.getUint32(0, true) !== 0x04034b50) {
    throw new Error('INVALID_LOCAL_HEADER');
  }
  const nameLen = view.getUint16(26, true);
  const extraLen = view.getUint16(28, true);
  const dataStart = 30 + nameLen + extraLen;
  let compressedSlice = slice.subarray(dataStart, dataStart + entryMeta.compressedSize);

  if (compressedSlice.length < entryMeta.compressedSize) {
    const exactStart = start + dataStart;
    const exactEnd = Math.min(meta.totalSize - 1, exactStart + entryMeta.compressedSize - 1);
    compressedSlice = await fetchByteRange(meta.directUrl, meta.cookieJar, exactStart, exactEnd);
  }

  if (entryMeta.method === 0) {
    return compressedSlice;
  }
  if (entryMeta.method === 8) {
    return inflateRawBytes(compressedSlice);
  }
  throw new Error(`UNSUPPORTED_COMPRESSION_${entryMeta.method}`);
}

export async function inspectDriveFolderMedia(
  folderId: string,
  kind: 'audio' | 'video',
  folderLabel = '',
  depth = 0
): Promise<{
  files: { name: string; folder: string; fileId: string; ext: string; thumbnailUrl?: string }[];
  isPrivate: boolean;
}> {
  const url =
    kind === 'audio'
      ? `https://drive.google.com/embeddedfolderview?id=${folderId}#list`
      : `https://drive.google.com/embeddedfolderview?id=${folderId}#grid`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14000);
  let html = '';
  let finalUrl = '';
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': BROWSER_UA },
    });
    finalUrl = res.url || '';
    html = await res.text();
  } finally {
    clearTimeout(timer);
  }

  if (
    finalUrl.includes('accounts.google.com') ||
    /accounts\.google\.com\/ServiceLogin|request access|sign in/i.test(html)
  ) {
    return { files: [], isPrivate: true };
  }

  const collected: {
    name: string;
    folder: string;
    fileId: string;
    ext: string;
    thumbnailUrl?: string;
  }[] = [];
  const subfolders: { id: string; name: string }[] = [];

  const entryRegex =
    /id=["']entry-([a-zA-Z0-9_-]+)["'][^>]*>([\s\S]*?)(?=<div[^>]+id=["']entry-|<footer>|<\/body>|$)/gi;
  let match: RegExpExecArray | null;
  while ((match = entryRegex.exec(html)) !== null) {
    const entryId = match[1];
    const block = match[2];
    const titleMatch = block.match(/class=["'][^"']*flip-entry-title[^"']*["'][^>]*>([^<]+)</i);
    const rawName = titleMatch
      ? decodeHtmlEntities(titleMatch[1].trim())
      : `${kind === 'audio' ? 'Audio' : 'Lesson'}_${entryId}`;
    const isFolder = /\/folders\/|folderview/i.test(block);

    if (isFolder) {
      if (depth === 0 && subfolders.length < 10) {
        subfolders.push({ id: entryId, name: rawName });
      }
      continue;
    }

    if (kind === 'video' && NON_VIDEO_EXT_REGEX.test(rawName)) continue;
    if (kind === 'audio' && NON_AUDIO_EXT_REGEX.test(rawName)) continue;

    const thumbMatch =
      kind === 'video'
        ? block.match(/https:\/\/lh3\.googleusercontent\.com\/drive-storage\/[^"'\s<>]+/i)
        : null;
    const thumbnailUrl = thumbMatch
      ? decodeHtmlEntities(thumbMatch[0]).replace(/=s\d+$/, '=s480')
      : undefined;

    const extMatch = rawName.match(kind === 'video' ? VIDEO_EXT_REGEX : AUDIO_EXT_REGEX);
    collected.push({
      name: rawName,
      folder: folderLabel,
      fileId: entryId,
      ext: extMatch ? extMatch[1].toLowerCase() : kind === 'video' ? 'mp4' : 'mp3',
      thumbnailUrl,
    });
  }

  if (depth === 0 && subfolders.length > 0) {
    const subResults = await Promise.all(
      subfolders.map((sf) =>
        inspectDriveFolderMedia(sf.id, kind, sf.name, 1).catch(() => ({
          files: [],
          isPrivate: false,
        }))
      )
    );
    for (const sr of subResults) {
      collected.push(...sr.files);
    }
  }

  return { files: collected, isPrivate: false };
}

export function sortNaturallyByFolderAndName<T extends { folder: string; name: string }>(
  arr: T[]
): T[] {
  return [...arr].sort((a, b) =>
    naturalCollator.compare(`${a.folder}/${a.name}`, `${b.folder}/${b.name}`)
  );
}

export async function proxyRangeMedia(
  request: Request,
  rawUrl: string,
  kind: 'audio' | 'video' | 'pdf',
  options?: { forceDownload?: boolean }
): Promise<Response> {
  const rangeHeader = request.headers.get('range');
  let meta = await resolveRemoteMeta(rawUrl);
  const mimeType = sniffMediaMimeFromHead(
    meta.headBytes,
    meta.contentType,
    meta.filename,
    kind
  );
  const fallbackName =
    kind === 'pdf' ? 'EPS_Study_Book.pdf' : kind === 'video' ? 'EPS_Lesson.mp4' : 'EPS_Audio.mp3';
  const safeName = meta.filename || fallbackName;

  const doFetch = (m: ResolvedRemoteMeta) =>
    fetch(m.directUrl, {
      method: request.method === 'HEAD' ? 'HEAD' : 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent': BROWSER_UA,
        ...(rangeHeader ? { Range: rangeHeader } : {}),
        ...(m.cookieJar ? { Cookie: m.cookieJar } : {}),
      },
    });

  let upstream = await doFetch(meta);
  let upstreamCt = (upstream.headers.get('content-type') || '').toLowerCase();
  if (upstream.status === 401 || upstream.status === 403 || upstreamCt.includes('text/html')) {
    await upstream.body?.cancel().catch(() => {});
    meta = await resolveRemoteMeta(rawUrl);
    upstream = await doFetch(meta);
    upstreamCt = (upstream.headers.get('content-type') || '').toLowerCase();
  }

  if (upstreamCt.includes('text/html') || (!upstream.ok && upstream.status !== 206)) {
    await upstream.body?.cancel().catch(() => {});
    return new Response(`Google Drive ${kind} unavailable`, { status: 502 });
  }

  const upstreamLen = upstream.headers.get('content-length');
  const upstreamRange = upstream.headers.get('content-range');

  // iOS Safari strictly requires 206 Partial Content for its Range: bytes=0-1 probe
  if (rangeHeader && upstream.status === 200 && upstream.body && request.method !== 'HEAD') {
    const rm = rangeHeader.match(/bytes=(\d+)-(\d*)/);
    const start = rm ? parseInt(rm[1], 10) : 0;
    const reqEnd = rm && rm[2] ? parseInt(rm[2], 10) : start;
    if (start === 0 && reqEnd <= 65536) {
      const reader = upstream.body.getReader();
      const chunks: Uint8Array[] = [];
      let got = 0;
      const targetLen = reqEnd + 1;
      while (got < targetLen) {
        const { done, value } = await reader.read();
        if (done || !value) break;
        chunks.push(value);
        got += value.length;
      }
      await reader.cancel().catch(() => {});
      const slice = new Uint8Array(Math.min(got, targetLen));
      let off = 0;
      for (const c of chunks) {
        const sub = c.subarray(0, Math.min(c.length, slice.length - off));
        slice.set(sub, off);
        off += sub.length;
      }
      const totalLabel = upstreamLen || (meta.totalSize > 0 ? String(meta.totalSize) : '*');
      return new Response(slice as unknown as BodyInit, {
        status: 206,
        headers: {
          'Content-Type': mimeType,
          'Accept-Ranges': 'bytes',
          'Content-Range': `bytes 0-${Math.max(0, slice.length - 1)}/${totalLabel}`,
          'Content-Length': String(slice.length),
          'Cache-Control': 'public, max-age=3600',
          'Access-Control-Expose-Headers': 'Accept-Ranges, Content-Range, Content-Length',
        },
      });
    }
  }

  const headers = new Headers();
  headers.set('Content-Type', mimeType);
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Cache-Control', 'public, max-age=3600');
  headers.set('Access-Control-Expose-Headers', 'Accept-Ranges, Content-Range, Content-Length');
  if (options?.forceDownload) {
    headers.set(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(safeName)}`
    );
  } else if (kind === 'pdf') {
    headers.set('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(safeName)}`);
  }
  if (upstreamLen) headers.set('Content-Length', upstreamLen);
  if (upstreamRange) headers.set('Content-Range', upstreamRange);

  return new Response(request.method === 'HEAD' ? null : upstream.body, {
    status: upstream.status,
    headers,
  });
}

export function serveBytesWithRange(
  request: Request,
  data: Uint8Array,
  mimeType: string,
  filename: string,
  forceDownload = false
): Response {
  const totalLength = data.length;
  const headers = new Headers();
  headers.set('Content-Type', mimeType);
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Cache-Control', 'public, max-age=3600');
  headers.set('Access-Control-Expose-Headers', 'Accept-Ranges, Content-Range, Content-Length');
  if (forceDownload) {
    headers.set(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`
    );
  }

  const rangeHeader = request.headers.get('range');
  if (rangeHeader) {
    const match = rangeHeader.match(/bytes=(\d*)-(\d*)/);
    if (match) {
      let start = 0;
      let end = totalLength - 1;
      if (!match[1] && match[2]) {
        start = Math.max(0, totalLength - parseInt(match[2], 10));
      } else {
        start = match[1] ? parseInt(match[1], 10) : 0;
        end = match[2] ? Math.min(parseInt(match[2], 10), totalLength - 1) : totalLength - 1;
      }
      if (start >= totalLength || start > end) {
        return new Response(null, {
          status: 416,
          headers: { 'Content-Range': `bytes */${totalLength}` },
        });
      }
      const chunk = data.subarray(start, end + 1);
      headers.set('Content-Range', `bytes ${start}-${end}/${totalLength}`);
      headers.set('Content-Length', String(chunk.length));
      return new Response(request.method === 'HEAD' ? null : (chunk as unknown as BodyInit), {
        status: 206,
        headers,
      });
    }
  }

  headers.set('Content-Length', String(totalLength));
  return new Response(request.method === 'HEAD' ? null : (data as unknown as BodyInit), {
    status: 200,
    headers,
  });
}
