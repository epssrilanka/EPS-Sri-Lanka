import 'dotenv/config';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
try {
  const localEnvPath = path.resolve(process.cwd(), '.env.local');
  if (fs.existsSync(localEnvPath)) {
    dotenv.config({ path: localEnvPath, override: false });
  }
} catch {}
process.env.DISABLE_HMR = 'true';
process.env.VITE_CONFIG_NATIVE_IGNORE_WARNING = 'true';

import express from 'express';
import crypto from 'crypto';
import http from 'http';
import os from 'os';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';
import zlib from 'zlib';
import JSZip from 'jszip';
import { attachSupportChatServer } from './serverChat';
import { attachDictionaryServer } from './serverDictionary';
import {
  createPayHereCheckoutSession,
  handleAdminPayHereMerchantApi,
  processPayHereNotification,
  verifyPayHerePaymentAndActivate,
} from './functions/_shared/payhere';
import {
  getSupabaseConfig,
  handleGatewayAction,
  handleGatewayBootstrap,
  resolveRequestClaims,
  type GatewayEnv,
} from './functions/_shared/gateway';
import { getSlbfeLatestNews, getSlbfeNewsArticle } from './functions/_shared/slbfeNews';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const AUDIO_EXT_REGEX = /\.(mp3|wav|ogg|m4a|aac|flac|webm|opus)$/i;
const VIDEO_EXT_REGEX = /\.(mp4|webm|mov|m4v|mkv|avi|3gp|flv)$/i;
const NON_VIDEO_EXT_REGEX = /\.(pdf|zip|rar|7z|doc|docx|txt|xls|xlsx|ppt|pptx|jpg|jpeg|png|gif|mp3|wav|ogg|m4a|aac|flac)$/i;
const MAX_FALLBACK_ZIP_BYTES = 80 * 1024 * 1024;
const MAX_CACHED_ZIPS = 14;
const MAX_CACHED_TRACK_BUFFERS = 40;
const CACHE_TTL_MS = 45 * 60 * 1000;

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

interface ZipTrackMeta {
  index: number;
  name: string;
  folder: string;
  path: string;
  ext: string;
  size: number;
  streamUrl: string;
}

interface VideoPackItem {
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

interface RangeZipEntryMeta {
  path: string;
  method: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
  localDataOffset?: number;
}

interface CachedZipEntry {
  cacheKey: string;
  rawUrl: string;
  directUrl: string;
  cookieJar: string;
  totalSize: number;
  archiveName: string;
  isZip: boolean;
  errorCode?: string;
  message?: string;
  zip?: JSZip;
  rangeEntries?: Map<string, RangeZipEntryMeta>;
  tracks: ZipTrackMeta[];
  entryBuffers: Map<string, Buffer>;
  createdAt: number;
}

interface ResolvedRemoteMeta {
  cacheKey: string;
  rawUrl: string;
  directUrl: string;
  cookieJar: string;
  totalSize: number;
  contentType: string;
  filename: string;
  acceptRanges: boolean;
  headBytes: Buffer;
  statusCode: number;
  createdAt: number;
}

interface CachedVideoPack {
  cacheKey: string;
  sourceType: 'drive_folder' | 'zip' | 'single_video' | 'youtube';
  archiveName?: string;
  totalVideos: number;
  videos: VideoPackItem[];
  errorCode?: string;
  message?: string;
  createdAt: number;
}

interface SanitizedMoovEntry {
  moovStart: number;
  moovEnd: number;
  headPrefix: Buffer;
  moovBuf: Buffer | null;
  postMoovEnd: number;
  postMoovBuf: Buffer | null;
  fixedCount: number;
  createdAt: number;
}

const zipCache = new Map<string, CachedZipEntry>();
const remoteMetaCache = new Map<string, ResolvedRemoteMeta>();
const remoteMetaInflight = new Map<string, Promise<ResolvedRemoteMeta>>();
const archiveInflight = new Map<string, Promise<CachedZipEntry>>();
const trackInflight = new Map<string, Promise<Buffer | null>>();
const videoPackCache = new Map<string, CachedVideoPack>();
const sanitizedMoovCache = new Map<string, SanitizedMoovEntry>();
const sanitizedMoovInflight = new Map<string, Promise<SanitizedMoovEntry | null>>();

const MAX_FULL_PDF_CACHE_BYTES = 24 * 1024 * 1024;
const MAX_FULL_PDF_CACHE_ENTRIES = 24;
const PDF_BLOCK_SIZE = 2 * 1024 * 1024;
const MAX_PDF_BLOCK_CACHE_ENTRIES = 80;
const PDF_CACHE_TTL_MS = 4 * 60 * 60 * 1000;
const pdfFullCache = new Map<string, { buf: Buffer; createdAt: number }>();
const pdfFullInflight = new Map<string, Promise<Buffer | null>>();
const pdfBlockCache = new Map<string, { buf: Buffer; createdAt: number }>();
const pdfBlockInflight = new Map<string, Promise<Buffer>>();
const pdfWarmInflight = new Map<string, Promise<void>>();

const naturalCollator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
});

let cachedGbkReverseMap: Map<string, [number, number]> | null = null;
const cachedEuckrFatalDecoder = new TextDecoder('euc-kr', { fatal: true });

function repairMojibakeTrackLabel(input: string): string {
  if (!input || !/[^\x00-\x7f]/.test(input)) return input;
  if (/[\uAC00-\uD7A3]/.test(input)) return input;

  try {
    if (!cachedGbkReverseMap) {
      const map = new Map<string, [number, number]>();
      const gbkDec = new TextDecoder('gb18030');
      for (let b1 = 0x81; b1 <= 0xfe; b1++) {
        for (let b2 = 0x40; b2 <= 0xfe; b2++) {
          if (b2 === 0x7f) continue;
          const ch = gbkDec.decode(Buffer.from([b1, b2]));
          if (ch && ch.length === 1 && ch !== '\ufffd' && !map.has(ch)) {
            map.set(ch, [b1, b2]);
          }
        }
      }
      cachedGbkReverseMap = map;
    }

    const bytes: number[] = [];
    for (const ch of input) {
      const code = ch.charCodeAt(0);
      if (code < 0x80) {
        bytes.push(code);
      } else {
        const pair = cachedGbkReverseMap.get(ch);
        if (!pair) return input;
        bytes.push(pair[0], pair[1]);
      }
    }

    const decoded = cachedEuckrFatalDecoder.decode(Buffer.from(bytes));
    if (/[\uAC00-\uD7A3]/.test(decoded)) {
      return decoded;
    }
  } catch {
    // Keep original if not GBK->EUC-KR mojibake
  }
  return input;
}

function getMediaMimeType(ext: string): string {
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

function sniffMediaMimeFromHead(
  headBytes: Buffer,
  contentType: string,
  filename: string,
  kind: 'audio' | 'video'
): string {
  const ext = (path.posix.extname(filename || '').replace('.', '') || '').toLowerCase();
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
    if (headBytes.toString('ascii', 0, 4) === 'OggS') {
      return 'audio/ogg';
    }
    if (
      headBytes.toString('ascii', 0, 4) === 'RIFF' &&
      headBytes.toString('ascii', 8, 12) === 'WAVE'
    ) {
      return 'audio/wav';
    }
    if (headBytes.toString('ascii', 0, 4) === 'fLaC') {
      return 'audio/flac';
    }
    if (headBytes.toString('ascii', 4, 8) === 'ftyp') {
      const brand = headBytes.toString('ascii', 8, 12).toLowerCase();
      if (kind === 'audio' || brand.startsWith('m4a')) return 'audio/mp4';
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

function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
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

function extractDriveFolderId(rawUrl: string): string | null {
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

function extractDriveFileId(rawUrl: string): string | null {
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

function getCanonicalCacheKey(rawUrl: string, kind: 'audio' | 'video' = 'audio'): string {
  const driveId = extractDriveFileId(rawUrl);
  const folderId = extractDriveFolderId(rawUrl);
  if (folderId) return `folder:${kind}:${folderId}`;
  if (driveId) return `drive:${kind}:${driveId}`;
  return `url:${kind}:${rawUrl}`;
}

function hasZipSignature(buf: Buffer): boolean {
  if (buf.length < 4) return false;
  return (
    buf[0] === 0x50 &&
    buf[1] === 0x4b &&
    ((buf[2] === 0x03 && buf[3] === 0x04) ||
      (buf[2] === 0x05 && buf[3] === 0x06) ||
      (buf[2] === 0x07 && buf[3] === 0x08))
  );
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)));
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

function parseFilenameFromHeaders(headers: Headers): string {
  const disp = headers.get('content-disposition') || '';
  const utfMatch = disp.match(/filename\*=UTF-8''([^;]+)/i);
  if (utfMatch && utfMatch[1]) {
    try {
      return decodeURIComponent(utfMatch[1].replace(/["']/g, '').trim());
    } catch {
      // fall back
    }
  }
  const plainMatch = disp.match(/filename="?([^";]+)"?/i);
  if (plainMatch && plainMatch[1]) {
    const raw = plainMatch[1].trim();
    try {
      const decoded = Buffer.from(raw, 'latin1').toString('utf8');
      if (!decoded.includes('\ufffd')) return decoded;
    } catch {}
    return raw;
  }
  return '';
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

async function resolveRemoteMeta(rawUrl: string, forceRefresh = false): Promise<ResolvedRemoteMeta> {
  const cacheKey = getCanonicalCacheKey(rawUrl, 'audio');
  if (forceRefresh) {
    remoteMetaCache.delete(cacheKey);
  } else {
    const existing = remoteMetaCache.get(cacheKey);
    if (existing && Date.now() - existing.createdAt < CACHE_TTL_MS) {
      return existing;
    }
  }

  const inflightKey = forceRefresh ? `${cacheKey}:refresh` : cacheKey;
  const inflight = remoteMetaInflight.get(inflightKey);
  if (inflight) {
    return inflight;
  }

  const job = resolveRemoteMetaUncached(rawUrl, cacheKey);
  remoteMetaInflight.set(inflightKey, job);
  try {
    return await job;
  } finally {
    remoteMetaInflight.delete(inflightKey);
  }
}

async function resolveRemoteMetaUncached(
  rawUrl: string,
  cacheKey: string
): Promise<ResolvedRemoteMeta> {

  const driveId = extractDriveFileId(rawUrl);
  let currentUrl = driveId
    ? `https://drive.usercontent.google.com/download?id=${driveId}&export=download&confirm=t`
    : rawUrl;
  let cookieJar = '';

  for (let attempt = 0; attempt < 4; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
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
      clearTimeout(timeout);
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
      const htmlBuf = Buffer.from(await res.arrayBuffer());
      const htmlText = htmlBuf.toString('utf8', 0, Math.min(htmlBuf.length, 64 * 1024));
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
        cacheKey,
        rawUrl,
        directUrl: res.url || currentUrl,
        cookieJar,
        totalSize: htmlBuf.length,
        contentType,
        filename,
        acceptRanges: false,
        headBytes: htmlBuf,
        statusCode: res.status,
        createdAt: Date.now(),
      };
    }

    let headBytes: Buffer;
    if (res.status === 206 || (contentLength > 0 && contentLength <= 65536)) {
      headBytes = Buffer.from(await res.arrayBuffer());
    } else {
      const reader = res.body?.getReader();
      if (reader) {
        const chunks: Buffer[] = [];
        let collected = 0;
        while (collected < 64) {
          const { done, value } = await reader.read();
          if (done || !value) break;
          chunks.push(Buffer.from(value));
          collected += value.length;
        }
        await reader.cancel().catch(() => {});
        headBytes = chunks.length > 0 ? Buffer.concat(chunks).subarray(0, 64) : Buffer.alloc(0);
      } else {
        headBytes = Buffer.alloc(0);
      }
    }

    const meta: ResolvedRemoteMeta = {
      cacheKey,
      rawUrl,
      directUrl: res.url || currentUrl,
      cookieJar,
      totalSize,
      contentType,
      filename,
      acceptRanges: res.status === 206 || acceptRangesHeader === 'bytes',
      headBytes,
      statusCode: res.status,
      createdAt: Date.now(),
    };
    if (res.ok && (headBytes.length >= 4 || totalSize > 0)) {
      remoteMetaCache.set(cacheKey, meta);
    }
    return meta;
  }

  throw new Error('RESOLVE_FAILED');
}

async function fetchByteRange(
  directUrl: string,
  cookieJar: string,
  start: number,
  end: number
): Promise<Buffer> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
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
    return Buffer.from(await res.arrayBuffer());
  } finally {
    clearTimeout(timeout);
  }
}

function readUInt64AsNumber(buf: Buffer, offset: number): number {
  const low = buf.readUInt32LE(offset);
  const high = buf.readUInt32LE(offset + 4);
  return high * 4294967296 + low;
}

function parseCentralDirectoryEntries(
  cdBuf: Buffer,
  rawUrl: string,
  extRegex: RegExp,
  streamEndpoint: '/api/zip-track' | '/api/zip-video'
): { tracks: ZipTrackMeta[]; rangeEntries: Map<string, RangeZipEntryMeta> } {
  const rangeEntries = new Map<string, RangeZipEntryMeta>();
  const rawList: {
    path: string;
    name: string;
    folder: string;
    ext: string;
    size: number;
    method: number;
    compressedSize: number;
    uncompressedSize: number;
    localHeaderOffset: number;
  }[] = [];

  let pos = 0;
  while (pos + 46 <= cdBuf.length) {
    const sig = cdBuf.readUInt32LE(pos);
    if (sig !== 0x02014b50) break;

    const flags = cdBuf.readUInt16LE(pos + 8);
    const method = cdBuf.readUInt16LE(pos + 10);
    let compressedSize = cdBuf.readUInt32LE(pos + 20);
    let uncompressedSize = cdBuf.readUInt32LE(pos + 24);
    const nameLen = cdBuf.readUInt16LE(pos + 28);
    const extraLen = cdBuf.readUInt16LE(pos + 30);
    const commentLen = cdBuf.readUInt16LE(pos + 32);
    let localHeaderOffset = cdBuf.readUInt32LE(pos + 42);

    const nextPos = pos + 46 + nameLen + extraLen + commentLen;
    if (nextPos > cdBuf.length) break;

    const nameBytes = cdBuf.subarray(pos + 46, pos + 46 + nameLen);
    const isUtf8 = (flags & 0x0800) !== 0;
    const relativePath = nameBytes.toString(isUtf8 ? 'utf8' : 'latin1');

    if (
      uncompressedSize === 0xffffffff ||
      compressedSize === 0xffffffff ||
      localHeaderOffset === 0xffffffff
    ) {
      let exPos = pos + 46 + nameLen;
      const exEnd = exPos + extraLen;
      while (exPos + 4 <= exEnd) {
        const headerId = cdBuf.readUInt16LE(exPos);
        const dataSize = cdBuf.readUInt16LE(exPos + 2);
        if (headerId === 0x0001) {
          let cursor = exPos + 4;
          if (uncompressedSize === 0xffffffff && cursor + 8 <= exPos + 4 + dataSize) {
            uncompressedSize = readUInt64AsNumber(cdBuf, cursor);
            cursor += 8;
          }
          if (compressedSize === 0xffffffff && cursor + 8 <= exPos + 4 + dataSize) {
            compressedSize = readUInt64AsNumber(cdBuf, cursor);
            cursor += 8;
          }
          if (localHeaderOffset === 0xffffffff && cursor + 8 <= exPos + 4 + dataSize) {
            localHeaderOffset = readUInt64AsNumber(cdBuf, cursor);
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

    const baseName = path.posix.basename(relativePath);
    if (!baseName || baseName.startsWith('._')) continue;

    const extMatch = baseName.match(extRegex);
    if (!extMatch) continue;

    const dirName = path.posix.dirname(relativePath);
    rawList.push({
      path: relativePath,
      name: baseName,
      folder: dirName === '.' ? '' : dirName,
      ext: extMatch[1].toLowerCase(),
      size: uncompressedSize,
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
      name: repairMojibakeTrackLabel(item.name),
      folder: repairMojibakeTrackLabel(item.folder),
      path: item.path,
      ext: item.ext,
      size: item.uncompressedSize,
      streamUrl: `${streamEndpoint}?url=${encodeURIComponent(rawUrl)}&idx=${idx + 1}&entry=${encodeURIComponent(item.path)}`,
    };
  });

  return { tracks, rangeEntries };
}

async function inspectZipViaHttpRange(
  meta: ResolvedRemoteMeta,
  kind: 'audio' | 'video'
): Promise<CachedZipEntry | null> {
  if (!meta.acceptRanges || meta.totalSize < 22) return null;

  const tailSize = Math.min(meta.totalSize, 65558);
  const tailStart = meta.totalSize - tailSize;
  const tailBuf = await fetchByteRange(
    meta.directUrl,
    meta.cookieJar,
    tailStart,
    meta.totalSize - 1
  );

  let eocdOffset = -1;
  for (let i = tailBuf.length - 22; i >= 0; i--) {
    if (
      tailBuf[i] === 0x50 &&
      tailBuf[i + 1] === 0x4b &&
      tailBuf[i + 2] === 0x05 &&
      tailBuf[i + 3] === 0x06
    ) {
      const commentLen = tailBuf.readUInt16LE(i + 20);
      if (i + 22 + commentLen === tailBuf.length) {
        eocdOffset = i;
        break;
      }
      if (eocdOffset === -1) eocdOffset = i;
    }
  }
  if (eocdOffset === -1) return null;

  let cdSize = tailBuf.readUInt32LE(eocdOffset + 12);
  let cdOffset = tailBuf.readUInt32LE(eocdOffset + 16);

  if ((cdSize === 0xffffffff || cdOffset === 0xffffffff) && eocdOffset >= 20) {
    const locPos = eocdOffset - 20;
    if (tailBuf.readUInt32LE(locPos) === 0x07064b50) {
      const zip64EocdOffset = readUInt64AsNumber(tailBuf, locPos + 8);
      const zip64Buf = await fetchByteRange(
        meta.directUrl,
        meta.cookieJar,
        zip64EocdOffset,
        zip64EocdOffset + 55
      );
      if (zip64Buf.length >= 56 && zip64Buf.readUInt32LE(0) === 0x06064b50) {
        cdSize = readUInt64AsNumber(zip64Buf, 40);
        cdOffset = readUInt64AsNumber(zip64Buf, 48);
      }
    }
  }

  if (cdSize <= 0 || cdSize > 25 * 1024 * 1024 || cdOffset + cdSize > meta.totalSize) {
    return null;
  }

  let cdBuf: Buffer;
  if (cdOffset >= tailStart && cdOffset + cdSize <= meta.totalSize) {
    cdBuf = tailBuf.subarray(cdOffset - tailStart, cdOffset - tailStart + cdSize);
  } else {
    cdBuf = await fetchByteRange(meta.directUrl, meta.cookieJar, cdOffset, cdOffset + cdSize - 1);
  }

  const extRegex = kind === 'video' ? VIDEO_EXT_REGEX : AUDIO_EXT_REGEX;
  const endpoint = kind === 'video' ? '/api/zip-video' : '/api/zip-track';
  const { tracks, rangeEntries } = parseCentralDirectoryEntries(cdBuf, meta.rawUrl, extRegex, endpoint);

  return {
    cacheKey: getCanonicalCacheKey(meta.rawUrl, kind),
    rawUrl: meta.rawUrl,
    directUrl: meta.directUrl,
    cookieJar: meta.cookieJar,
    totalSize: meta.totalSize,
    archiveName: meta.filename || (kind === 'video' ? 'Video Pack.zip' : 'Listening Audio Pack.zip'),
    isZip: true,
    rangeEntries,
    tracks,
    entryBuffers: new Map(),
    createdAt: Date.now(),
  };
}

function evictExpiredAndOverflowCache() {
  const now = Date.now();
  for (const [key, entry] of zipCache.entries()) {
    if (now - entry.createdAt > CACHE_TTL_MS) {
      zipCache.delete(key);
    }
  }
  while (zipCache.size >= MAX_CACHED_ZIPS) {
    const oldestKey = zipCache.keys().next().value;
    if (!oldestKey) break;
    zipCache.delete(oldestKey);
  }
}

async function getOrInspectArchive(
  rawUrl: string,
  kind: 'audio' | 'video' = 'audio',
  forceRefresh = false
): Promise<CachedZipEntry> {
  const cacheKey = getCanonicalCacheKey(rawUrl, kind);
  if (forceRefresh) {
    zipCache.delete(cacheKey);
    remoteMetaCache.delete(getCanonicalCacheKey(rawUrl, 'audio'));
  } else {
    const existing = zipCache.get(cacheKey);
    if (existing && Date.now() - existing.createdAt < CACHE_TTL_MS) {
      zipCache.delete(cacheKey);
      zipCache.set(cacheKey, existing);
      return existing;
    }
  }

  const pending = archiveInflight.get(cacheKey);
  if (pending) {
    return pending;
  }

  const job = (async (): Promise<CachedZipEntry> => {
    let meta = await resolveRemoteMeta(rawUrl, forceRefresh);

    const looksLikeZip =
      hasZipSignature(meta.headBytes) ||
      meta.contentType.includes('application/zip') ||
      meta.contentType.includes('application/x-zip') ||
      /\.zip$/i.test(meta.filename);

    if (!looksLikeZip) {
      const isHtml =
        meta.contentType.includes('text/html') ||
        meta.headBytes.toString('utf8', 0, Math.min(meta.headBytes.length, 256)).trim().startsWith('<');

      if (isHtml) {
        const htmlPreview = meta.headBytes
          .toString('utf8', 0, Math.min(meta.headBytes.length, 8192))
          .toLowerCase();
        const isPrivateOrLogin =
          htmlPreview.includes('accounts.google.com') ||
          htmlPreview.includes('request access') ||
          htmlPreview.includes('sign in') ||
          htmlPreview.includes('quota');

        return {
          cacheKey,
          rawUrl,
          directUrl: meta.directUrl,
          cookieJar: meta.cookieJar,
          totalSize: meta.totalSize,
          archiveName: meta.filename || 'Google Drive File',
          isZip: false,
          errorCode: isPrivateOrLogin ? 'DRIVE_PRIVATE_OR_HTML' : 'HTML_NOT_ARCHIVE',
          message: isPrivateOrLogin
            ? 'මෙම Google Drive ගොනුව "Anyone with the link" ලෙස Public Share කර නොමැත හෝ Quota සීමාවට පැමිණ ඇත.'
            : 'මෙම ලින්ක් එක සෘජු ZIP ගොනුවක් වෙත යොමු නොවේ.',
          tracks: [],
          entryBuffers: new Map(),
          createdAt: Date.now(),
        };
      }

      const isSingleMediaFile =
        meta.statusCode >= 200 &&
        meta.statusCode < 300 &&
        (meta.contentType.startsWith('audio/') ||
          meta.contentType.startsWith('video/') ||
          /\.(mp3|wav|ogg|m4a|aac|flac|mp4|webm|mov)$/i.test(meta.filename));

      return {
        cacheKey,
        rawUrl,
        directUrl: meta.directUrl,
        cookieJar: meta.cookieJar,
        totalSize: meta.totalSize,
        archiveName: meta.filename || 'Media File',
        isZip: false,
        ...(isSingleMediaFile
          ? {}
          : {
              errorCode: 'ARCHIVE_FETCH_RETRY',
              message:
                'Google Drive වෙතින් ZIP ගොනුව කියවීමේදී තාවකාලික බාධාවක් ඇතිවිය. කරුණාකර "නැවත උත්සාහ" ඔබන්න.',
            }),
        tracks: [],
        entryBuffers: new Map(),
        createdAt: Date.now(),
      };
    }

    let rangeResult: CachedZipEntry | null = null;
    try {
      rangeResult = await inspectZipViaHttpRange(meta, kind);
    } catch {
      meta = await resolveRemoteMeta(rawUrl, true);
      rangeResult = await inspectZipViaHttpRange(meta, kind);
    }
    if (rangeResult) {
      evictExpiredAndOverflowCache();
      zipCache.set(cacheKey, rangeResult);
      return rangeResult;
    }

    if (meta.totalSize > MAX_FALLBACK_ZIP_BYTES) {
      return {
        cacheKey,
        rawUrl,
        directUrl: meta.directUrl,
        cookieJar: meta.cookieJar,
        totalSize: meta.totalSize,
        archiveName: meta.filename || 'Media Pack.zip',
        isZip: false,
        errorCode: 'ARCHIVE_TOO_LARGE',
        message: 'ZIP ගොනුව ඉතා විශාල බැවින් කරුණාකර Download බොත්තමෙන් බාගත කරන්න.',
        tracks: [],
        entryBuffers: new Map(),
        createdAt: Date.now(),
      };
    }

    const fullRes = await fetch(meta.directUrl, {
      redirect: 'follow',
      headers: {
        'User-Agent': BROWSER_UA,
        ...(meta.cookieJar ? { Cookie: meta.cookieJar } : {}),
      },
    });
    const fullBuffer = Buffer.from(await fullRes.arrayBuffer());
    const zip = await JSZip.loadAsync(fullBuffer);
    const extRegex = kind === 'video' ? VIDEO_EXT_REGEX : AUDIO_EXT_REGEX;
    const endpoint = kind === 'video' ? '/api/zip-video' : '/api/zip-track';
    const rawEntries: { path: string; name: string; folder: string; ext: string; size: number }[] = [];

    zip.forEach((relativePath, file) => {
      if (file.dir) return;
      if (relativePath.startsWith('__MACOSX/') || relativePath.includes('/__MACOSX/')) return;
      const baseName = path.posix.basename(relativePath);
      if (!baseName || baseName.startsWith('._')) return;
      const extMatch = baseName.match(extRegex);
      if (!extMatch) return;
      const dirName = path.posix.dirname(relativePath);
      const internalData = file as unknown as { _data?: { uncompressedSize?: number } };
      rawEntries.push({
        path: relativePath,
        name: baseName,
        folder: dirName === '.' ? '' : dirName,
        ext: extMatch[1].toLowerCase(),
        size: internalData._data?.uncompressedSize || 0,
      });
    });

    rawEntries.sort((a, b) => naturalCollator.compare(a.path, b.path));
    const tracks: ZipTrackMeta[] = rawEntries.map((item, idx) => ({
      index: idx + 1,
      name: repairMojibakeTrackLabel(item.name),
      folder: repairMojibakeTrackLabel(item.folder),
      path: item.path,
      ext: item.ext,
      size: item.size,
      streamUrl: `${endpoint}?url=${encodeURIComponent(rawUrl)}&idx=${idx + 1}&entry=${encodeURIComponent(item.path)}`,
    }));

    evictExpiredAndOverflowCache();
    const cached: CachedZipEntry = {
      cacheKey,
      rawUrl,
      directUrl: meta.directUrl,
      cookieJar: meta.cookieJar,
      totalSize: fullBuffer.length,
      archiveName: meta.filename || 'Media Pack.zip',
      isZip: true,
      zip,
      tracks,
      entryBuffers: new Map(),
      createdAt: Date.now(),
    };
    zipCache.set(cacheKey, cached);
    return cached;
  })();

  archiveInflight.set(cacheKey, job);
  try {
    return await job;
  } finally {
    archiveInflight.delete(cacheKey);
  }
}

async function extractTrackBufferFromCache(
  inspected: CachedZipEntry,
  entryPath: string
): Promise<Buffer | null> {
  const existing = inspected.entryBuffers.get(entryPath);
  if (existing) {
    inspected.entryBuffers.delete(entryPath);
    inspected.entryBuffers.set(entryPath, existing);
    return existing;
  }

  const inflightKey = `${inspected.cacheKey}::${entryPath}`;
  const pending = trackInflight.get(inflightKey);
  if (pending) {
    return pending;
  }

  const job = (async (): Promise<Buffer | null> => {
    let extracted: Buffer | null = null;

    if (inspected.rangeEntries) {
      const entryMeta = inspected.rangeEntries.get(entryPath);
      if (!entryMeta) return null;

      let lastErr: unknown = null;
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const start = entryMeta.localHeaderOffset;
          const maxEnd = Math.min(
            inspected.totalSize - 1,
            start + 30 + 1024 + entryMeta.compressedSize
          );
          const slice = await fetchByteRange(
            inspected.directUrl,
            inspected.cookieJar,
            start,
            maxEnd
          );
          if (slice.length < 30 || slice.readUInt32LE(0) !== 0x04034b50) {
            throw new Error('INVALID_LOCAL_HEADER');
          }
          const nameLen = slice.readUInt16LE(26);
          const extraLen = slice.readUInt16LE(28);
          const dataStart = 30 + nameLen + extraLen;
          let compressedSlice = slice.subarray(dataStart, dataStart + entryMeta.compressedSize);

          if (compressedSlice.length < entryMeta.compressedSize) {
            const exactStart = start + dataStart;
            const exactEnd = Math.min(
              inspected.totalSize - 1,
              exactStart + entryMeta.compressedSize - 1
            );
            compressedSlice = await fetchByteRange(
              inspected.directUrl,
              inspected.cookieJar,
              exactStart,
              exactEnd
            );
          }

          if (entryMeta.method === 0) {
            extracted = Buffer.from(compressedSlice);
          } else if (entryMeta.method === 8) {
            extracted = zlib.inflateRawSync(compressedSlice);
          } else {
            throw new Error(`UNSUPPORTED_COMPRESSION_${entryMeta.method}`);
          }
          lastErr = null;
          break;
        } catch (err) {
          lastErr = err;
          if (attempt < 3) {
            await new Promise((r) => setTimeout(r, 300 * attempt));
            try {
              const freshMeta = await resolveRemoteMeta(inspected.rawUrl, true);
              if (freshMeta.directUrl) inspected.directUrl = freshMeta.directUrl;
              if (freshMeta.cookieJar) inspected.cookieJar = freshMeta.cookieJar;
            } catch {
              // ignore resolve retry error; next iteration will try again
            }
          }
        }
      }

      if (lastErr) {
        throw lastErr;
      }
    } else if (inspected.zip) {
      const zipFile = inspected.zip.file(entryPath);
      if (!zipFile) return null;
      extracted = await zipFile.async('nodebuffer');
    }

    if (extracted) {
      while (inspected.entryBuffers.size >= MAX_CACHED_TRACK_BUFFERS) {
        const oldest = inspected.entryBuffers.keys().next().value;
        if (!oldest) break;
        inspected.entryBuffers.delete(oldest);
      }
      inspected.entryBuffers.set(entryPath, extracted);
    }
    return extracted;
  })();

  trackInflight.set(inflightKey, job);
  try {
    return await job;
  } finally {
    trackInflight.delete(inflightKey);
  }
}

/**
 * Inspects a public Google Drive folder (and up to 1 level of subfolders) for all Video files.
 */
async function inspectDriveFolderVideos(
  folderId: string,
  folderLabel = '',
  depth = 0
): Promise<{
  files: { name: string; folder: string; fileId: string; ext: string; thumbnailUrl?: string }[];
  isPrivate: boolean;
}> {
  const url = `https://drive.google.com/embeddedfolderview?id=${folderId}#grid`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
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
    clearTimeout(timeout);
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

  // Parse Google Drive embeddedfolderview entry blocks
  const entryRegex = /id=["']entry-([a-zA-Z0-9_-]+)["'][^>]*>([\s\S]*?)(?=<div[^>]+id=["']entry-|<footer>|<\/body>|$)/gi;
  let match: RegExpExecArray | null;
  while ((match = entryRegex.exec(html)) !== null) {
    const entryId = match[1];
    const block = match[2];
    const titleMatch = block.match(/class=["'][^"']*flip-entry-title[^"']*["'][^>]*>([^<]+)</i);
    const rawName = titleMatch ? decodeHtmlEntities(titleMatch[1].trim()) : `Lesson_${entryId}`;
    const isFolder = /\/folders\/|folderview/i.test(block);

    if (isFolder) {
      if (depth === 0 && subfolders.length < 10) {
        subfolders.push({ id: entryId, name: rawName });
      }
      continue;
    }

    if (NON_VIDEO_EXT_REGEX.test(rawName)) {
      continue;
    }

    // Extract Google Drive storage preview thumbnail if present in block
    const thumbMatch = block.match(
      /https:\/\/lh3\.googleusercontent\.com\/drive-storage\/[^"'\s<>]+/i
    );
    const thumbnailUrl = thumbMatch
      ? decodeHtmlEntities(thumbMatch[0]).replace(/=s\d+$/, '=s480')
      : undefined;

    const extMatch = rawName.match(VIDEO_EXT_REGEX);
    collected.push({
      name: rawName,
      folder: folderLabel,
      fileId: entryId,
      ext: extMatch ? extMatch[1].toLowerCase() : 'mp4',
      thumbnailUrl,
    });
  }

  if (depth === 0 && subfolders.length > 0) {
    const subResults = await Promise.all(
      subfolders.map((sf) =>
        inspectDriveFolderVideos(sf.id, sf.name, 1).catch(() => ({ files: [], isPrivate: false }))
      )
    );
    for (const sr of subResults) {
      collected.push(...sr.files);
    }
  }

  return { files: collected, isPrivate: false };
}

/**
 * Inspects a public Google Drive folder (and up to 1 level of subfolders) for Audio files.
 */
async function inspectDriveFolderAudio(
  folderId: string,
  folderLabel = '',
  depth = 0
): Promise<{
  files: { name: string; folder: string; fileId: string; ext: string }[];
  isPrivate: boolean;
}> {
  const url = `https://drive.google.com/embeddedfolderview?id=${folderId}#list`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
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
    clearTimeout(timeout);
  }

  if (
    finalUrl.includes('accounts.google.com') ||
    /accounts\.google\.com\/ServiceLogin|request access|sign in/i.test(html)
  ) {
    return { files: [], isPrivate: true };
  }

  const collected: { name: string; folder: string; fileId: string; ext: string }[] = [];
  const subfolders: { id: string; name: string }[] = [];

  const entryRegex =
    /id=["']entry-([a-zA-Z0-9_-]+)["'][^>]*>([\s\S]*?)(?=<div[^>]+id=["']entry-|<footer>|<\/body>|$)/gi;
  let match: RegExpExecArray | null;
  while ((match = entryRegex.exec(html)) !== null) {
    const entryId = match[1];
    const block = match[2];
    const titleMatch = block.match(/class=["'][^"']*flip-entry-title[^"']*["'][^>]*>([^<]+)</i);
    const rawName = titleMatch ? decodeHtmlEntities(titleMatch[1].trim()) : `Audio_${entryId}`;
    const isFolder = /\/folders\/|folderview/i.test(block);

    if (isFolder) {
      if (depth === 0 && subfolders.length < 10) {
        subfolders.push({ id: entryId, name: rawName });
      }
      continue;
    }

    const isNonAudio = /\.(pdf|zip|rar|7z|doc|docx|txt|xls|xlsx|ppt|pptx|jpg|jpeg|png|gif|mp4|mov|mkv|avi)$/i.test(
      rawName
    );
    if (isNonAudio) continue;

    const extMatch = rawName.match(AUDIO_EXT_REGEX);
    collected.push({
      name: rawName,
      folder: folderLabel,
      fileId: entryId,
      ext: extMatch ? extMatch[1].toLowerCase() : 'mp3',
    });
  }

  if (depth === 0 && subfolders.length > 0) {
    const subResults = await Promise.all(
      subfolders.map((sf) =>
        inspectDriveFolderAudio(sf.id, sf.name, 1).catch(() => ({ files: [], isPrivate: false }))
      )
    );
    for (const sr of subResults) {
      collected.push(...sr.files);
    }
  }

  return { files: collected, isPrivate: false };
}

async function getOrInspectVideoPack(rawUrl: string): Promise<CachedVideoPack> {
  const cacheKey = getCanonicalCacheKey(rawUrl, 'video');
  const existing = videoPackCache.get(cacheKey);
  if (existing && Date.now() - existing.createdAt < CACHE_TTL_MS) {
    return existing;
  }

  // 1. Google Drive Folder URL -> list all videos inside folder (+ subfolders)
  const folderId = extractDriveFolderId(rawUrl);
  if (folderId) {
    const { files, isPrivate } = await inspectDriveFolderVideos(folderId);
    if (isPrivate) {
      return {
        cacheKey,
        sourceType: 'drive_folder',
        totalVideos: 0,
        videos: [],
        errorCode: 'DRIVE_PRIVATE_OR_HTML',
        message: 'මෙම Google Drive Folder එක "Anyone with the link" ලෙස Public Share කර නොමැත.',
        createdAt: Date.now(),
      };
    }

    files.sort((a, b) => naturalCollator.compare(`${a.folder}/${a.name}`, `${b.folder}/${b.name}`));
    const videos: VideoPackItem[] = files.map((f, idx) => {
      const fileUrl = `https://drive.google.com/file/d/${f.fileId}/view`;
      return {
        index: idx + 1,
        name: f.name,
        folder: f.folder,
        ext: f.ext,
        size: 0,
        streamUrl: `/api/video-proxy?url=${encodeURIComponent(fileUrl)}`,
        previewUrl: `https://drive.google.com/file/d/${f.fileId}/preview`,
        downloadUrl: `https://drive.google.com/uc?export=download&id=${f.fileId}`,
        thumbnailUrl: f.thumbnailUrl,
      };
    });

    const packed: CachedVideoPack = {
      cacheKey,
      sourceType: 'drive_folder',
      archiveName: 'Google Drive Video Folder',
      totalVideos: videos.length,
      videos,
      createdAt: Date.now(),
    };
    videoPackCache.set(cacheKey, packed);
    return packed;
  }

  // 2. YouTube Video or Playlist
  if (/youtube\.com|youtu\.be/i.test(rawUrl)) {
    const listMatch = rawUrl.match(/[?&]list=([a-zA-Z0-9_-]+)/);
    const vidMatch = rawUrl.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([a-zA-Z0-9_-]{6,})/);
    const embedSrc = listMatch
      ? `https://www.youtube.com/embed/videoseries?list=${listMatch[1]}`
      : vidMatch
      ? `https://www.youtube.com/embed/${vidMatch[1]}`
      : rawUrl;

    return {
      cacheKey,
      sourceType: 'youtube',
      totalVideos: 1,
      videos: [
        {
          index: 1,
          name: listMatch ? 'YouTube 60-Lesson Video Playlist' : 'YouTube Video Lesson',
          folder: '',
          ext: 'youtube',
          size: 0,
          streamUrl: '',
          previewUrl: embedSrc,
          thumbnailUrl: vidMatch ? `https://i.ytimg.com/vi/${vidMatch[1]}/hqdefault.jpg` : undefined,
        },
      ],
      createdAt: Date.now(),
    };
  }

  // 3. Google Drive ZIP or Single Video File or Direct MP4
  const inspectedArchive = await getOrInspectArchive(rawUrl, 'video');
  if (inspectedArchive.isZip) {
    const videos: VideoPackItem[] = inspectedArchive.tracks.map((t) => ({
      index: t.index,
      name: t.name,
      folder: t.folder,
      ext: t.ext,
      size: t.size,
      streamUrl: t.streamUrl,
      downloadUrl: `${t.streamUrl}&download=1`,
    }));

    const packed: CachedVideoPack = {
      cacheKey,
      sourceType: 'zip',
      archiveName: inspectedArchive.archiveName,
      totalVideos: videos.length,
      videos,
      createdAt: Date.now(),
    };
    videoPackCache.set(cacheKey, packed);
    return packed;
  }

  if (inspectedArchive.errorCode) {
    return {
      cacheKey,
      sourceType: 'single_video',
      totalVideos: 0,
      videos: [],
      errorCode: inspectedArchive.errorCode,
      message: inspectedArchive.message,
      createdAt: Date.now(),
    };
  }

  // Single Video file (Drive or Direct .mp4)
  const driveId = extractDriveFileId(rawUrl);
  return {
    cacheKey,
    sourceType: 'single_video',
    archiveName: inspectedArchive.archiveName,
    totalVideos: 1,
    videos: [
      {
        index: 1,
        name: inspectedArchive.archiveName || 'Video Lesson',
        folder: '',
        ext: (path.posix.extname(inspectedArchive.archiveName || '').replace('.', '') || 'mp4').toLowerCase(),
        size: inspectedArchive.totalSize,
        streamUrl: `/api/video-proxy?url=${encodeURIComponent(rawUrl)}`,
        previewUrl: driveId ? `https://drive.google.com/file/d/${driveId}/preview` : undefined,
        downloadUrl: driveId
          ? `https://drive.google.com/uc?export=download&id=${driveId}`
          : rawUrl,
      },
    ],
    createdAt: Date.now(),
  };
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Enforce standard cross-browser security headers (preserving iframe preview compatibility)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(self), usb=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.setHeader('X-DNS-Prefetch-Control', 'on');

    const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
    const isHttps = req.secure || forwardedProto === 'https';
    if (isHttps) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      res.setHeader(
        'Content-Security-Policy',
        "base-uri 'self'; object-src 'none'; form-action 'self' https://www.payhere.lk https://sandbox.payhere.lk; upgrade-insecure-requests"
      );
    }
    next();
  });

  app.get('/favicon.ico', (_req, res) => {
    res.redirect(301, '/favicon.svg');
  });

  // Serve pdf.js CMaps & Standard Fonts locally so Korean Hangul / CJK PDFs render 100% cleanly
  app.use(
    '/pdfjs/cmaps',
    express.static(path.join(__dirname, 'node_modules/pdfjs-dist/cmaps'), {
      maxAge: '7d',
    })
  );
  app.use(
    '/pdfjs/standard_fonts',
    express.static(path.join(__dirname, 'node_modules/pdfjs-dist/standard_fonts'), {
      maxAge: '7d',
    })
  );

  app.get('/api/health', (_req, res) => {
    const { sbUrl, sbKey } = getSupabaseConfig(buildGatewayEnv());
    res.json({ ok: true, databaseConfigured: Boolean(sbUrl && sbKey) });
  });

  app.get('/api/slbfe-news', async (req, res) => {
    try {
      const articleParam = String(req.query.article || '').trim();
      if (articleParam) {
        const result = await getSlbfeNewsArticle(articleParam);
        res.setHeader('Cache-Control', 'public, max-age=300');
        res.status(result.status).json(result.body);
        return;
      }
      const refresh = String(req.query.refresh || '') === '1';
      const feed = await getSlbfeLatestNews(refresh);
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.json(feed);
    } catch {
      res.status(502).json({ ok: false, error: 'Failed to load SLBFE NEWS feed' });
    }
  });

  const resolveRuntimeFallbackSecret = (): string => {
    const existing = (
      process.env.GATEWAY_SESSION_SECRET ||
      process.env.ADMIN_PAYMENT_SECRET ||
      process.env.PAYHERE_MERCHANT_SECRET ||
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_SERVICE_KEY ||
      process.env.SUPABASE_SECRET_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY ||
      ''
    ).trim();
    if (existing.length >= 16) return '';
    try {
      const secretFile = path.join(os.tmpdir(), '.eps_sri_lanka_gw_secret');
      if (fs.existsSync(secretFile)) {
        const stored = fs.readFileSync(secretFile, 'utf8').trim();
        if (stored.length >= 32) return stored;
      }
      const generated = crypto.randomBytes(32).toString('hex');
      fs.writeFileSync(secretFile, generated, { encoding: 'utf8', mode: 0o600 });
      return generated;
    } catch {
      return '';
    }
  };
  const runtimeFallbackGwSecret = resolveRuntimeFallbackSecret();

  const buildGatewayEnv = (): GatewayEnv => ({
    VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
    SUPABASE_URL: process.env.SUPABASE_URL,
    PUBLIC_SUPABASE_URL: process.env.PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    SUPABASE_PROJECT_URL: process.env.SUPABASE_PROJECT_URL,
    VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY,
    SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY,
    PUBLIC_SUPABASE_ANON_KEY: process.env.PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY,
    VITE_SUPABASE_PUBLISHABLE_KEY: process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    SUPABASE_SERVICE_KEY: process.env.SUPABASE_SERVICE_KEY,
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
    GATEWAY_SESSION_SECRET: process.env.GATEWAY_SESSION_SECRET || runtimeFallbackGwSecret || undefined,
    ADMIN_PAYMENT_SECRET: process.env.ADMIN_PAYMENT_SECRET,
    PAYHERE_MERCHANT_SECRET: process.env.PAYHERE_MERCHANT_SECRET,
    CLOUDFLARE_ACCOUNT_ID: process.env.CLOUDFLARE_ACCOUNT_ID,
    CLOUDFLARE_EMAIL_API_TOKEN: process.env.CLOUDFLARE_EMAIL_API_TOKEN,
    CLOUDFLARE_EMAIL_FROM: process.env.CLOUDFLARE_EMAIL_FROM,
    CLOUDFLARE_EMAIL_FROM_NAME: process.env.CLOUDFLARE_EMAIL_FROM_NAME,
    CLOUDFLARE_EMAIL_REPLY_TO: process.env.CLOUDFLARE_EMAIL_REPLY_TO,
  });

  app.get('/api/bootstrap', async (req, res) => {
    try {
      const env = buildGatewayEnv();
      const claims = await resolveRequestClaims(req, env);
      const result = await handleGatewayBootstrap(env, claims);
      res.setHeader('Cache-Control', 'no-store');
      res.status(result.status).json(result.body);
    } catch {
      res.status(500).json({ ok: false, error: 'Failed to load portal data' });
    }
  });

  app.post('/api/gateway', express.json({ limit: '15mb' }), async (req, res) => {
    try {
      const env = buildGatewayEnv();
      const claims = await resolveRequestClaims(req, env);
      const body =
        req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
        .split(',')[0]
        .trim()
        .toLowerCase();
      const originHeader = String(req.headers.origin || '').toLowerCase();
      const refererHeader = String(req.headers.referer || '').toLowerCase();
      const isHttps =
        req.secure ||
        forwardedProto === 'https' ||
        originHeader.startsWith('https://') ||
        refererHeader.startsWith('https://');
      const secFetchDest = String(req.headers['sec-fetch-dest'] || '').toLowerCase();
      const secFetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
      const isCrossSiteIframe = secFetchDest === 'iframe' || secFetchSite === 'cross-site';

      const result = await handleGatewayAction(body, env, claims, isHttps, isCrossSiteIframe);
      res.setHeader('Cache-Control', 'no-store');
      if (Array.isArray(result.setCookies) && result.setCookies.length > 0) {
        res.setHeader('Set-Cookie', result.setCookies);
      } else if (result.setCookie) {
        res.setHeader('Set-Cookie', result.setCookie);
      }
      res.status(result.status).json(result.body);
    } catch {
      res.status(500).json({ ok: false, error: 'Gateway request failed' });
    }
  });

  // PayHere Notify URL endpoints (/api/payhere/notify and alias /notify)
  const payHereParsers = [express.urlencoded({ extended: false }), express.json()];
  const handlePayHereNotify = async (req: express.Request, res: express.Response) => {
    if (req.method === 'GET' || req.method === 'HEAD') {
      res.status(200).json({
        ok: true,
        service: 'EPS Sri Lanka PayHere Notify Endpoint',
        method: 'POST',
        status: 'ready',
      });
      return;
    }

    if (req.method !== 'POST') {
      res.status(405).json({ ok: false, error: 'Method not allowed' });
      return;
    }

    const payhereEnv = {
      PAYHERE_MERCHANT_ID: process.env.PAYHERE_MERCHANT_ID,
      PAYHERE_MERCHANT_SECRET: process.env.PAYHERE_MERCHANT_SECRET,
      PAYHERE_WWW_MERCHANT_SECRET: process.env.PAYHERE_WWW_MERCHANT_SECRET,
      PAYHERE_APP_ID: process.env.PAYHERE_APP_ID,
      PAYHERE_APP_SECRET: process.env.PAYHERE_APP_SECRET,
      PAYHERE_ENV: process.env.PAYHERE_ENV,
      VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
      SUPABASE_URL: process.env.SUPABASE_URL,
      VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY,
      SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY,
      SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    };

    try {
      const rawBody =
        req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const result = await processPayHereNotification(rawBody, payhereEnv);
      res.setHeader('Cache-Control', 'no-store');
      res.status(result.status).json(result.body);
    } catch {
      res.status(500).json({ ok: false, error: 'Internal notification handler error' });
    }
  };

  app.all('/api/payhere/notify', payHereParsers, handlePayHereNotify);
  app.all('/notify', payHereParsers, handlePayHereNotify);

  app.post(
    '/api/payhere/verify-payment',
    payHereParsers,
    async (req: express.Request, res: express.Response) => {
      try {
        const rawBody =
          req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
        const result = await verifyPayHerePaymentAndActivate(rawBody, {
          PAYHERE_MERCHANT_ID: process.env.PAYHERE_MERCHANT_ID,
          PAYHERE_MERCHANT_SECRET: process.env.PAYHERE_MERCHANT_SECRET,
          PAYHERE_APP_ID: process.env.PAYHERE_APP_ID,
          PAYHERE_APP_SECRET: process.env.PAYHERE_APP_SECRET,
          PAYHERE_ENV: process.env.PAYHERE_ENV,
          VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
          SUPABASE_URL: process.env.SUPABASE_URL,
          VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY,
          SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY,
          SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
        });
        res.setHeader('Cache-Control', 'no-store');
        res.status(result.status).json(result.body);
      } catch {
        res.status(500).json({ ok: false, error: 'Failed to verify PayHere payment' });
      }
    }
  );

  app.post(
    '/api/payhere/merchant-api',
    express.json(),
    async (req: express.Request, res: express.Response) => {
    try {
      const gwEnv = buildGatewayEnv();
      const claims = await resolveRequestClaims(req, gwEnv);
      const authHeader = req.headers.authorization || '';
      const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
        ? authHeader.slice(7).trim()
        : '';
      const effectiveToken =
        claims?.role === 'admin' && claims.adminPaymentToken
          ? claims.adminPaymentToken
          : bearerToken;
      const rawBody =
        req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const result = await handleAdminPayHereMerchantApi(rawBody, effectiveToken, {
        PAYHERE_MERCHANT_ID: process.env.PAYHERE_MERCHANT_ID,
        PAYHERE_MERCHANT_SECRET: process.env.PAYHERE_MERCHANT_SECRET,
        PAYHERE_WWW_MERCHANT_SECRET: process.env.PAYHERE_WWW_MERCHANT_SECRET,
        PAYHERE_APP_ID: process.env.PAYHERE_APP_ID,
        PAYHERE_APP_SECRET: process.env.PAYHERE_APP_SECRET,
        PAYHERE_ENV: process.env.PAYHERE_ENV,
        PAYHERE_REGISTERED_DOMAIN: process.env.PAYHERE_REGISTERED_DOMAIN,
        PAYHERE_ALLOWED_DOMAINS: process.env.PAYHERE_ALLOWED_DOMAINS,
        VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
        SUPABASE_URL: process.env.SUPABASE_URL,
        VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY,
        SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY,
        SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
      });
      res.setHeader('Cache-Control', 'no-store');
      res.status(result.status).json(result.body);
    } catch {
      res.status(500).json({ ok: false, error: 'PayHere Merchant API proxy error' });
    }
  });

  app.post(
    '/api/payhere/create-checkout-session',
    payHereParsers,
    async (req: express.Request, res: express.Response) => {
      try {
        const rawBody =
          req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
        const result = await createPayHereCheckoutSession(
          rawBody,
          {
            PAYHERE_MERCHANT_ID: process.env.PAYHERE_MERCHANT_ID,
            PAYHERE_MERCHANT_SECRET: process.env.PAYHERE_MERCHANT_SECRET,
            PAYHERE_WWW_MERCHANT_SECRET: process.env.PAYHERE_WWW_MERCHANT_SECRET,
            PAYHERE_APP_ID: process.env.PAYHERE_APP_ID,
            PAYHERE_APP_SECRET: process.env.PAYHERE_APP_SECRET,
            PAYHERE_ENV: process.env.PAYHERE_ENV,
            PAYHERE_REGISTERED_DOMAIN: process.env.PAYHERE_REGISTERED_DOMAIN,
            PAYHERE_ALLOWED_DOMAINS: process.env.PAYHERE_ALLOWED_DOMAINS,
            VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
            SUPABASE_URL: process.env.SUPABASE_URL,
            VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY,
            SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY,
            SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
          },
          {
            originHeader: typeof req.headers.origin === 'string' ? req.headers.origin : undefined,
            refererHeader: typeof req.headers.referer === 'string' ? req.headers.referer : undefined,
            hostHeader:
              (typeof req.headers['x-forwarded-host'] === 'string' &&
                req.headers['x-forwarded-host']) ||
              (typeof req.headers.host === 'string' ? req.headers.host : undefined),
            protoHeader:
              typeof req.headers['x-forwarded-proto'] === 'string'
                ? req.headers['x-forwarded-proto']
                : req.protocol,
          }
        );
        res.setHeader('Cache-Control', 'no-store');
        res.status(result.status).json(result.body);
      } catch {
        res.status(500).json({ ok: false, error: 'Failed to create PayHere checkout session' });
      }
    }
  );

  // 1. Inspect Google Drive ZIP, Drive Folder, or direct ZIP archive via HTTP Range (Audio Clips)
  app.get('/api/zip-tracks', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const forceRefresh = req.query.refresh === '1';
    if (!rawUrl || !isSafeExternalUrl(rawUrl)) {
      res.status(400).json({
        isZip: false,
        errorCode: 'INVALID_URL',
        message: 'වලංගු නොවන URL එකකි.',
      });
      return;
    }

    try {
      const folderId = extractDriveFolderId(rawUrl);
      if (folderId) {
        const { files, isPrivate } = await inspectDriveFolderAudio(folderId);
        if (isPrivate) {
          res.json({
            isZip: false,
            errorCode: 'DRIVE_PRIVATE_OR_HTML',
            message: 'මෙම Google Drive Folder එක "Anyone with the link" ලෙස Public Share කර නොමැත.',
          });
          return;
        }
        files.sort((a, b) => naturalCollator.compare(`${a.folder}/${a.name}`, `${b.folder}/${b.name}`));
        const tracks: ZipTrackMeta[] = files.map((f, idx) => {
          const fileUrl = `https://drive.google.com/file/d/${f.fileId}/view`;
          return {
            index: idx + 1,
            name: repairMojibakeTrackLabel(f.name),
            folder: repairMojibakeTrackLabel(f.folder),
            path: f.fileId,
            ext: f.ext,
            size: 0,
            streamUrl: `/api/audio-proxy?url=${encodeURIComponent(fileUrl)}`,
          };
        });
        res.json({
          isZip: tracks.length > 0,
          sourceType: 'drive_folder',
          archiveName: 'Google Drive Audio Folder',
          totalTracks: tracks.length,
          tracks,
        });
        return;
      }

      const inspected = await getOrInspectArchive(rawUrl, 'audio', forceRefresh);
      res.json({
        isZip: inspected.isZip,
        archiveName: inspected.archiveName,
        totalTracks: inspected.tracks.length,
        tracks: inspected.tracks,
        errorCode: inspected.errorCode,
        message: inspected.message,
      });
    } catch {
      res.json({
        isZip: false,
        errorCode: 'FETCH_FAILED',
        message:
          'ZIP ගොනුව කියවීමේදී දෝෂයක් ඇතිවිය. Google Drive ගොනුව "Anyone with the link" ලෙස Share කර ඇත්දැයි පරීක්ෂා කරන්න.',
      });
    }
  });

  // 2. Stream single Audio track from ZIP with HTTP 206 Range support & auto Drive session refresh
  app.get('/api/zip-track', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const entryQuery = typeof req.query.entry === 'string' ? req.query.entry : '';
    const idxQuery = req.query.idx ? Number(req.query.idx) : NaN;
    const forceDownload = req.query.download === '1';
    const forceRefresh = req.query.refresh === '1';

    if (!rawUrl || (!entryQuery && Number.isNaN(idxQuery)) || !isSafeExternalUrl(rawUrl)) {
      res.status(400).send('Invalid track request');
      return;
    }

    try {
      const inspected = await getOrInspectArchive(rawUrl, 'audio', forceRefresh);
      if (!inspected.isZip) {
        res.status(404).send('Archive not found');
        return;
      }

      let resolvedEntryPath = entryQuery;
      if (!resolvedEntryPath || (inspected.rangeEntries && !inspected.rangeEntries.has(resolvedEntryPath))) {
        if (!Number.isNaN(idxQuery) && idxQuery >= 1 && idxQuery <= inspected.tracks.length) {
          resolvedEntryPath = inspected.tracks[idxQuery - 1].path;
        }
      }

      if (!resolvedEntryPath) {
        res.status(404).send('Audio clip not found inside ZIP');
        return;
      }

      const audioBuffer = await extractTrackBufferFromCache(inspected, resolvedEntryPath);
      if (!audioBuffer) {
        res.status(404).send('Audio clip not found inside ZIP');
        return;
      }

      const ext = (path.posix.extname(resolvedEntryPath).replace('.', '') || 'mp3').toLowerCase();
      const mimeType = getMediaMimeType(ext);
      const totalLength = audioBuffer.length;
      const baseFilename = path.posix.basename(resolvedEntryPath);

      res.setHeader('Content-Type', mimeType);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', forceRefresh ? 'no-store' : 'public, max-age=3600');
      if (forceDownload) {
        res.setHeader(
          'Content-Disposition',
          `attachment; filename*=UTF-8''${encodeURIComponent(baseFilename)}`
        );
      }

      const rangeHeader = req.headers.range;
      if (rangeHeader) {
        const match = rangeHeader.match(/bytes=(\d*)-(\d*)/);
        if (match) {
          let start = 0;
          let end = totalLength - 1;
          if (!match[1] && match[2]) {
            const suffixLen = parseInt(match[2], 10);
            start = Math.max(0, totalLength - suffixLen);
          } else {
            start = match[1] ? parseInt(match[1], 10) : 0;
            end = match[2] ? Math.min(parseInt(match[2], 10), totalLength - 1) : totalLength - 1;
          }
          if (start >= totalLength || start > end) {
            res.status(416).setHeader('Content-Range', `bytes */${totalLength}`).end();
            return;
          }
          const chunk = audioBuffer.subarray(start, end + 1);
          res.status(206);
          res.setHeader('Content-Range', `bytes ${start}-${end}/${totalLength}`);
          res.setHeader('Content-Length', chunk.length);
          res.end(chunk);
          return;
        }
      }

      res.status(200);
      res.setHeader('Content-Length', totalLength);
      res.end(audioBuffer);
    } catch {
      res.status(500).send('Failed to stream audio clip from ZIP');
    }
  });

  // 2b. Single Audio File HTTP Range Proxy (with iOS Safari 206 Range probe support & ?download=1)
  app.all('/api/audio-proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const forceDownload = req.query.download === '1';
    if (!rawUrl || !isSafeExternalUrl(rawUrl)) {
      res.status(400).send('Invalid Audio URL');
      return;
    }

    try {
      const rangeHeader = req.headers.range;
      let meta = await resolveRemoteMeta(rawUrl, req.query.refresh === '1');
      const mimeType = sniffMediaMimeFromHead(
        meta.headBytes,
        meta.contentType,
        meta.filename,
        'audio'
      );
      const safeName = meta.filename || 'EPS_Listening_Audio.mp3';

      const fetchAudioUpstream = (m: ResolvedRemoteMeta) =>
        fetch(m.directUrl, {
          method: req.method === 'HEAD' ? 'HEAD' : 'GET',
          redirect: 'follow',
          headers: {
            'User-Agent': BROWSER_UA,
            ...(rangeHeader ? { Range: rangeHeader } : {}),
            ...(m.cookieJar ? { Cookie: m.cookieJar } : {}),
          },
        });

      let upstream = await fetchAudioUpstream(meta);
      let upstreamCt = (upstream.headers.get('content-type') || '').toLowerCase();
      if (upstream.status === 401 || upstream.status === 403 || upstreamCt.includes('text/html')) {
        await upstream.body?.cancel().catch(() => {});
        meta = await resolveRemoteMeta(rawUrl, true);
        upstream = await fetchAudioUpstream(meta);
        upstreamCt = (upstream.headers.get('content-type') || '').toLowerCase();
      }

      if (upstreamCt.includes('text/html') || (!upstream.ok && upstream.status !== 206)) {
        await upstream.body?.cancel().catch(() => {});
        res.status(502).send('Google Drive audio unavailable');
        return;
      }

      const upstreamLen = upstream.headers.get('content-length');
      const upstreamRange = upstream.headers.get('content-range');

      // iOS Safari REQUIRES HTTP 206 when sending Range: bytes=0-1
      if (rangeHeader && upstream.status === 200 && upstream.body && req.method !== 'HEAD') {
        const rm = rangeHeader.match(/bytes=(\d+)-(\d*)/);
        const start = rm ? parseInt(rm[1], 10) : 0;
        const reqEnd = rm && rm[2] ? parseInt(rm[2], 10) : start;
        if (start === 0 && reqEnd <= 65536) {
          const reader = upstream.body.getReader();
          const chunks: Buffer[] = [];
          let got = 0;
          const targetLen = reqEnd + 1;
          while (got < targetLen) {
            const { done, value } = await reader.read();
            if (done || !value) break;
            chunks.push(Buffer.from(value));
            got += value.length;
          }
          await reader.cancel().catch(() => {});
          const slice = Buffer.concat(chunks).subarray(0, targetLen);
          const totalLabel = upstreamLen || (meta.totalSize > 0 ? String(meta.totalSize) : '*');
          res.status(206);
          res.setHeader('Content-Type', mimeType);
          res.setHeader('Accept-Ranges', 'bytes');
          res.setHeader('Content-Range', `bytes 0-${Math.max(0, slice.length - 1)}/${totalLabel}`);
          res.setHeader('Content-Length', slice.length);
          res.setHeader('Cache-Control', 'public, max-age=3600');
          res.end(slice);
          return;
        }
      }

      res.status(upstream.status);
      res.setHeader('Content-Type', mimeType);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      if (forceDownload) {
        res.setHeader(
          'Content-Disposition',
          `attachment; filename*=UTF-8''${encodeURIComponent(safeName)}`
        );
      }
      if (upstreamLen) res.setHeader('Content-Length', upstreamLen);
      if (upstreamRange) res.setHeader('Content-Range', upstreamRange);

      if (req.method === 'HEAD' || !upstream.body) {
        res.end();
        return;
      }

      const nodeStream = Readable.fromWeb(
        upstream.body as unknown as import('stream/web').ReadableStream
      );
      req.on('close', () => nodeStream.destroy());
      await pipeline(nodeStream, res).catch(() => {});
    } catch {
      if (!res.headersSent) {
        res.status(502).send('Failed to stream audio');
      }
    }
  });

  // 3. Inspect Video Package (Google Drive Folder, Google Drive ZIP, Single Video, or YouTube)
  app.get('/api/video-pack', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || !isSafeExternalUrl(rawUrl)) {
      res.status(400).json({
        sourceType: 'single_video',
        totalVideos: 0,
        videos: [],
        errorCode: 'INVALID_URL',
        message: 'වලංගු නොවන වීඩියෝ URL එකකි.',
      });
      return;
    }

    try {
      const pack = await getOrInspectVideoPack(rawUrl);
      res.json({
        sourceType: pack.sourceType,
        archiveName: pack.archiveName,
        totalVideos: pack.totalVideos,
        videos: pack.videos,
        errorCode: pack.errorCode,
        message: pack.message,
      });
    } catch {
      res.json({
        sourceType: 'single_video',
        totalVideos: 0,
        videos: [],
        errorCode: 'FETCH_FAILED',
        message:
          'වීඩියෝ පැකේජය කියවීමේදී දෝෂයක් ඇතිවිය. Google Drive Folder/File එක "Anyone with the link" ලෙස Share කර ඇත්දැයි පරීක්ෂා කරන්න.',
      });
    }
  });

  // 4. Stream a Video entry directly from a Google Drive / direct ZIP (zero RAM buffering for Stored MP4s!)
  app.get('/api/zip-video', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const entryPath = typeof req.query.entry === 'string' ? req.query.entry : '';
    const forceDownload = req.query.download === '1';

    if (!rawUrl || !entryPath || !isSafeExternalUrl(rawUrl)) {
      res.status(400).send('Invalid video request');
      return;
    }

    try {
      const inspected = await getOrInspectArchive(rawUrl, 'video');
      if (!inspected.isZip) {
        res.status(404).send('Video archive not found');
        return;
      }

      const ext = (path.posix.extname(entryPath).replace('.', '') || 'mp4').toLowerCase();
      const mimeType = getMediaMimeType(ext);
      const baseFilename = path.posix.basename(entryPath);

      if (inspected.rangeEntries) {
        const entryMeta = inspected.rangeEntries.get(entryPath);
        if (!entryMeta) {
          res.status(404).send('Video not found in ZIP');
          return;
        }

        // Resolve exact data start offset once
        if (entryMeta.localDataOffset === undefined) {
          const headSlice = await fetchByteRange(
            inspected.directUrl,
            inspected.cookieJar,
            entryMeta.localHeaderOffset,
            Math.min(inspected.totalSize - 1, entryMeta.localHeaderOffset + 63)
          );
          if (headSlice.length < 30 || headSlice.readUInt32LE(0) !== 0x04034b50) {
            res.status(500).send('Corrupt ZIP local header');
            return;
          }
          const nameLen = headSlice.readUInt16LE(26);
          const extraLen = headSlice.readUInt16LE(28);
          entryMeta.localDataOffset = entryMeta.localHeaderOffset + 30 + nameLen + extraLen;
        }

        // Fast direct streaming passthrough when Stored (method === 0)
        if (entryMeta.method === 0) {
          const totalLength = entryMeta.uncompressedSize;
          const rangeHeader = req.headers.range;
          let start = 0;
          let end = totalLength - 1;
          let statusCode = 200;

          if (rangeHeader) {
            const match = rangeHeader.match(/bytes=(\d*)-(\d*)/);
            if (match) {
              start = match[1] ? parseInt(match[1], 10) : 0;
              end = match[2] ? Math.min(parseInt(match[2], 10), totalLength - 1) : totalLength - 1;
              if (start >= totalLength || start > end) {
                res.status(416).setHeader('Content-Range', `bytes */${totalLength}`).end();
                return;
              }
              statusCode = 206;
            }
          }

          const remoteStart = entryMeta.localDataOffset + start;
          const remoteEnd = entryMeta.localDataOffset + end;

          const upstream = await fetch(inspected.directUrl, {
            redirect: 'follow',
            headers: {
              'User-Agent': BROWSER_UA,
              Range: `bytes=${remoteStart}-${remoteEnd}`,
              ...(inspected.cookieJar ? { Cookie: inspected.cookieJar } : {}),
            },
          });

          res.status(statusCode);
          res.setHeader('Content-Type', mimeType);
          res.setHeader('Accept-Ranges', 'bytes');
          res.setHeader('Cache-Control', 'public, max-age=3600');
          res.setHeader('Content-Length', end - start + 1);
          if (statusCode === 206) {
            res.setHeader('Content-Range', `bytes ${start}-${end}/${totalLength}`);
          }
          if (forceDownload) {
            res.setHeader(
              'Content-Disposition',
              `attachment; filename*=UTF-8''${encodeURIComponent(baseFilename)}`
            );
          }

          if (!upstream.body) {
            res.end();
            return;
          }
          const nodeStream = Readable.fromWeb(
            upstream.body as unknown as import('stream/web').ReadableStream
          );
          req.on('close', () => nodeStream.destroy());
          await pipeline(nodeStream, res).catch(() => {});
          return;
        }
      }

      // Fallback for deflated/small ZIP video entry
      const videoBuf = await extractTrackBufferFromCache(inspected, entryPath);
      if (!videoBuf) {
        res.status(404).send('Video not found in archive');
        return;
      }

      res.setHeader('Content-Type', mimeType);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Length', videoBuf.length);
      if (forceDownload) {
        res.setHeader(
          'Content-Disposition',
          `attachment; filename*=UTF-8''${encodeURIComponent(baseFilename)}`
        );
      }
      res.end(videoBuf);
    } catch {
      if (!res.headersSent) {
        res.status(500).send('Failed to stream video from archive');
      }
    }
  });

  // Helper: Walk child MP4 boxes safely by box boundaries inside [start, end)
  function listMp4ChildBoxes(
    buf: Buffer,
    start: number,
    end: number
  ): { offset: number; size: number; type: string; dataOffset: number; dataEnd: number }[] {
    const boxes: { offset: number; size: number; type: string; dataOffset: number; dataEnd: number }[] = [];
    let pos = start;
    while (pos + 8 <= end && pos + 8 <= buf.length) {
      let size = buf.readUInt32BE(pos);
      const type = buf.toString('ascii', pos + 4, pos + 8);
      let headerLen = 8;
      if (size === 0) {
        size = end - pos;
      } else if (size === 1) {
        if (pos + 16 > end) break;
        const hi = buf.readUInt32BE(pos + 8);
        const lo = buf.readUInt32BE(pos + 12);
        size = hi * 4294967296 + lo;
        headerLen = 16;
      }
      if (size < headerLen || pos + size > end) break;
      boxes.push({
        offset: pos,
        size,
        type,
        dataOffset: pos + headerLen,
        dataEnd: pos + size,
      });
      pos += size;
    }
    return boxes;
  }

  // Helper: Inspect & repair genuinely bit-corrupted MP4 moov boxes & mdat tag typos in memory
  async function getOrSanitizeMp4Moov(
    rawUrl: string,
    meta: ResolvedRemoteMeta
  ): Promise<SanitizedMoovEntry | null> {
    const cacheKey = getCanonicalCacheKey(rawUrl, 'video');
    const cached = sanitizedMoovCache.get(cacheKey);
    if (cached && Date.now() - cached.createdAt < CACHE_TTL_MS) {
      return cached;
    }

    const inflight = sanitizedMoovInflight.get(cacheKey);
    if (inflight) return inflight;

    const job = (async (): Promise<SanitizedMoovEntry | null> => {
      try {
        if (!meta.acceptRanges || meta.totalSize < 1024 || meta.headBytes.length < 24) {
          return null;
        }
        if (meta.headBytes.toString('ascii', 4, 8) !== 'ftyp') {
          return null;
        }
        const ftypSize = meta.headBytes.readUInt32BE(0);
        if (ftypSize < 8 || ftypSize + 8 > meta.headBytes.length) {
          return null;
        }
        if (meta.headBytes.toString('ascii', ftypSize + 4, ftypSize + 8) !== 'moov') {
          return null;
        }
        const moovSize = meta.headBytes.readUInt32BE(ftypSize);
        if (moovSize < 128 || moovSize > 16 * 1024 * 1024 || ftypSize + moovSize > meta.totalSize) {
          return null;
        }

        const moovEnd = ftypSize + moovSize;
        const postFetchLen = Math.min(16, Math.max(0, meta.totalSize - moovEnd));
        const combinedBuf = await fetchByteRange(
          meta.directUrl,
          meta.cookieJar,
          ftypSize,
          moovEnd + postFetchLen - 1
        );
        const moovBuf = Buffer.from(combinedBuf.subarray(0, moovSize));
        let postMoovBuf: Buffer | null =
          postFetchLen >= 8 ? Buffer.from(combinedBuf.subarray(moovSize, moovSize + postFetchLen)) : null;

        let fixedCount = 0;

        // 0) Repair top-level 'mtat' or bit-flipped 4-char 'mdat' tag immediately following moov
        if (postMoovBuf && postMoovBuf.length >= 8) {
          const postTag = postMoovBuf.toString('ascii', 4, 8);
          if (postTag !== 'mdat' && postTag !== 'free' && postTag !== 'wide' && postTag !== 'skip') {
            if (/^m[a-z]at$/i.test(postTag) || postTag === 'mtat') {
              postMoovBuf.write('mdat', 4, 'ascii');
              fixedCount++;
            } else {
              postMoovBuf = null;
            }
          } else {
            postMoovBuf = null;
          }
        } else {
          postMoovBuf = null;
        }

        // Walk each 'trak' cleanly inside moov using exact MP4 box boundaries
        const moovChildren = listMp4ChildBoxes(moovBuf, 8, moovBuf.length);
        const trakBoxes = moovChildren.filter((b) => b.type === 'trak');

        for (const trak of trakBoxes) {
          const trakChildren = listMp4ChildBoxes(moovBuf, trak.dataOffset, trak.dataEnd);
          const mdia = trakChildren.find((b) => b.type === 'mdia');
          if (!mdia) continue;

          const mdiaChildren = listMp4ChildBoxes(moovBuf, mdia.dataOffset, mdia.dataEnd);
          const hdlr = mdiaChildren.find((b) => b.type === 'hdlr');
          const handlerType =
            hdlr && hdlr.offset + 20 <= hdlr.dataEnd
              ? moovBuf.toString('ascii', hdlr.offset + 16, hdlr.offset + 20)
              : 'vide';

          const minf = mdiaChildren.find((b) => b.type === 'minf');
          if (!minf) continue;

          const minfChildren = listMp4ChildBoxes(moovBuf, minf.dataOffset, minf.dataEnd);
          const stbl = minfChildren.find((b) => b.type === 'stbl');
          if (!stbl) continue;

          const stblChildren = listMp4ChildBoxes(moovBuf, stbl.dataOffset, stbl.dataEnd);

          // Determine exact chunk count for this track from stco / co64
          let trackChunkCount = 500_000;
          const stcoBox = stblChildren.find((b) => b.type === 'stco');
          const co64Box = stblChildren.find((b) => b.type === 'co64');
          if (stcoBox && stcoBox.offset + 16 <= stcoBox.dataEnd) {
            const c = moovBuf.readUInt32BE(stcoBox.offset + 12);
            if (c > 0) trackChunkCount = c;
          } else if (co64Box && co64Box.offset + 16 <= co64Box.dataEnd) {
            const c = moovBuf.readUInt32BE(co64Box.offset + 12);
            if (c > 0) trackChunkCount = c;
          }

          // 1) Repair stsz (Sample Sizes) safely per handlerType ('vide' vs 'soun')
          const stszBox = stblChildren.find((b) => b.type === 'stsz');
          if (stszBox && stszBox.size >= 20) {
            const boxOffset = stszBox.offset;
            const boxSize = stszBox.size;
            const versionFlags = moovBuf.readUInt32BE(boxOffset + 8);
            const constSampleSize = moovBuf.readUInt32BE(boxOffset + 12);
            const sampleCount = moovBuf.readUInt32BE(boxOffset + 16);

            if (versionFlags === 0 && constSampleSize === 0 && sampleCount > 0 && boxSize === 20 + sampleCount * 4) {
              const entriesStart = boxOffset + 20;
              const upperReasonable = handlerType === 'soun' ? 65536 : 32 * 1024 * 1024;
              const normals: number[] = [];
              const step = Math.max(1, Math.floor(sampleCount / 256));
              for (let i = 0; i < sampleCount && normals.length < 256; i += step) {
                const v = moovBuf.readUInt32BE(entriesStart + i * 4);
                if (v > 0 && v < upperReasonable) normals.push(v);
              }

              if (normals.length > 0) {
                normals.sort((a, b) => a - b);
                const median = normals[Math.floor(normals.length / 2)];
                const p95 = normals[Math.min(normals.length - 1, Math.floor(normals.length * 0.95))];

                if (handlerType === 'soun') {
                  const maxAudioSample = Math.max(p95 * 16, 32768);
                  for (let i = 0; i < sampleCount; i++) {
                    const off = entriesStart + i * 4;
                    const v = moovBuf.readUInt32BE(off);
                    if (v === 0 || v >= 0x80000000 || v > maxAudioSample || v > meta.totalSize) {
                      const candidate = v & 0x07ff;
                      moovBuf.writeUInt32BE(
                        candidate >= 32 && candidate <= maxAudioSample ? candidate : median || 360,
                        off
                      );
                      fixedCount++;
                    }
                  }
                } else if (handlerType === 'vide') {
                  // NEVER clamp valid video keyframes (4KB-32MB) even on screen recordings with tiny P-frames!
                  const maxVideoSample = Math.min(meta.totalSize, 32 * 1024 * 1024);
                  for (let i = 0; i < sampleCount; i++) {
                    const off = entriesStart + i * 4;
                    const v = moovBuf.readUInt32BE(off);
                    if (v === 0 || v >= 0x80000000 || v > maxVideoSample) {
                      const candidate = v & 0x000fffff;
                      moovBuf.writeUInt32BE(
                        candidate >= 64 && candidate <= maxVideoSample ? candidate : median || 4096,
                        off
                      );
                      fixedCount++;
                    }
                  }
                }
              }
            }
          }

          // 2) Repair stsc (Sample-to-Chunk: only truly invalid out-of-range entries)
          const stscBox = stblChildren.find((b) => b.type === 'stsc');
          if (stscBox && stscBox.size >= 16) {
            const boxOffset = stscBox.offset;
            const versionFlags = moovBuf.readUInt32BE(boxOffset + 8);
            const entryCount = moovBuf.readUInt32BE(boxOffset + 12);
            if (versionFlags === 0 && entryCount > 0 && stscBox.size === 16 + entryCount * 12) {
              const entriesStart = boxOffset + 16;
              const spcNormals: number[] = [];
              const spcStep = Math.max(1, Math.floor(entryCount / 256));
              for (let i = 0; i < entryCount && spcNormals.length < 256; i += spcStep) {
                const spc = moovBuf.readUInt32BE(entriesStart + i * 12 + 4);
                if (spc >= 1 && spc <= 4096) spcNormals.push(spc);
              }
              spcNormals.sort((a, b) => a - b);
              const medianSpc = spcNormals.length > 0 ? spcNormals[Math.floor(spcNormals.length / 2)] : 1;

              const rawFirsts: number[] = new Array(entryCount);
              for (let i = 0; i < entryCount; i++) {
                rawFirsts[i] = moovBuf.readUInt32BE(entriesStart + i * 12);
              }

              let prevFc = 0;
              for (let i = 0; i < entryCount; i++) {
                const off = entriesStart + i * 12;
                const fc = rawFirsts[i];
                const spc = moovBuf.readUInt32BE(off + 4);
                const sdi = moovBuf.readUInt32BE(off + 8);
                const remainingEntries = entryCount - 1 - i;
                const maxAllowedHere = Math.max(prevFc + 1, trackChunkCount - remainingEntries);

                let nextAnchor = -1;
                let nextAnchorDist = 0;
                for (let j = i + 1; j < Math.min(entryCount, i + 12); j++) {
                  const cand = rawFirsts[j];
                  if (cand > prevFc && cand <= prevFc + (j - i) * 64 && cand <= trackChunkCount) {
                    nextAnchor = cand;
                    nextAnchorDist = j - i;
                    break;
                  }
                }

                const fcValid =
                  i === 0
                    ? fc === 1
                    : fc > prevFc &&
                      fc <= maxAllowedHere &&
                      (nextAnchor === -1 || fc < nextAnchor);

                if (!fcValid) {
                  const targetEnd = nextAnchor !== -1 ? nextAnchor : trackChunkCount + 1;
                  const spanCount = nextAnchor !== -1 ? nextAnchorDist + 1 : remainingEntries + 2;
                  const step = Math.max(1, Math.floor((targetEnd - prevFc) / Math.max(1, spanCount)));
                  const repairedFc =
                    i === 0
                      ? 1
                      : Math.min(
                          maxAllowedHere,
                          nextAnchor !== -1 ? Math.min(nextAnchor - 1, prevFc + step) : prevFc + step
                        );
                  moovBuf.writeUInt32BE(Math.max(1, repairedFc), off);
                  prevFc = Math.max(1, repairedFc);
                  fixedCount++;
                } else {
                  prevFc = fc;
                }

                if (spc === 0 || spc > 8192) {
                  const candSpc = spc & 0x00ff;
                  moovBuf.writeUInt32BE(
                    candSpc >= 1 && candSpc <= 512 ? candSpc : medianSpc,
                    off + 4
                  );
                  fixedCount++;
                }
                if (sdi === 0 || sdi > 64) {
                  moovBuf.writeUInt32BE(1, off + 8);
                  fixedCount++;
                }
              }
            }
          }

          // 3) Repair ctts (Composition Time-to-Sample)
          const cttsBox = stblChildren.find((b) => b.type === 'ctts');
          if (cttsBox && cttsBox.size >= 16) {
            const boxOffset = cttsBox.offset;
            const entryCount = moovBuf.readUInt32BE(boxOffset + 12);
            if (entryCount > 0 && cttsBox.size === 16 + entryCount * 8) {
              const entriesStart = boxOffset + 16;
              const offNormals: number[] = [];
              const step = Math.max(1, Math.floor(entryCount / 256));
              for (let i = 0; i < entryCount && offNormals.length < 256; i += step) {
                const c = moovBuf.readUInt32BE(entriesStart + i * 8);
                const d = moovBuf.readInt32BE(entriesStart + i * 8 + 4);
                if (c >= 1 && c <= 1000 && d >= -100000 && d <= 500000) offNormals.push(d);
              }
              offNormals.sort((a, b) => a - b);
              const medianOffset = offNormals.length > 0 ? offNormals[Math.floor(offNormals.length / 2)] : 0;

              for (let i = 0; i < entryCount; i++) {
                const eo = entriesStart + i * 8;
                const c = moovBuf.readUInt32BE(eo);
                const d = moovBuf.readInt32BE(eo + 4);
                if (c === 0 || c > 100_000) {
                  moovBuf.writeUInt32BE(1, eo);
                  fixedCount++;
                }
                if (d < -500_000 || d > 2_000_000) {
                  moovBuf.writeInt32BE(medianOffset, eo + 4);
                  fixedCount++;
                }
              }
            }
          }

          // 4) Repair stts (Time-to-Sample: only absurd bit-flipped deltas)
          const sttsBox = stblChildren.find((b) => b.type === 'stts');
          if (sttsBox && sttsBox.size >= 16) {
            const boxOffset = sttsBox.offset;
            const entryCount = moovBuf.readUInt32BE(boxOffset + 12);
            if (entryCount > 0 && sttsBox.size === 16 + entryCount * 8) {
              const entriesStart = boxOffset + 16;
              const deltaNormals: number[] = [];
              const step = Math.max(1, Math.floor(entryCount / 256));
              for (let i = 0; i < entryCount && deltaNormals.length < 256; i += step) {
                const d = moovBuf.readUInt32BE(entriesStart + i * 8 + 4);
                if (d > 0 && d < 2_000_000) deltaNormals.push(d);
              }
              deltaNormals.sort((a, b) => a - b);
              const medianDelta =
                deltaNormals.length > 0 ? deltaNormals[Math.floor(deltaNormals.length / 2)] : 1024;
              const maxAllowedDelta = Math.max(medianDelta * 200, 10_000_000);
              for (let i = 0; i < entryCount; i++) {
                const eo = entriesStart + i * 8;
                const c = moovBuf.readUInt32BE(eo);
                const d = moovBuf.readUInt32BE(eo + 4);
                if (c === 0 || c >= 0x80000000) {
                  moovBuf.writeUInt32BE(1, eo);
                  fixedCount++;
                }
                if (d === 0 || d >= 0x80000000 || d > maxAllowedDelta) {
                  moovBuf.writeUInt32BE(medianDelta, eo + 4);
                  fixedCount++;
                }
              }
            }
          }
        }

        while (sanitizedMoovCache.size >= 16) {
          const oldest = sanitizedMoovCache.keys().next().value;
          if (!oldest) break;
          sanitizedMoovCache.delete(oldest);
        }

        const entry: SanitizedMoovEntry = {
          moovStart: ftypSize,
          moovEnd,
          headPrefix: Buffer.from(meta.headBytes.subarray(0, ftypSize)),
          moovBuf: fixedCount > 0 ? moovBuf : null,
          postMoovEnd: postMoovBuf ? moovEnd + postMoovBuf.length : moovEnd,
          postMoovBuf,
          fixedCount,
          createdAt: Date.now(),
        };
        sanitizedMoovCache.set(cacheKey, entry);
        return entry;
      } catch {
        return null;
      } finally {
        sanitizedMoovInflight.delete(cacheKey);
      }
    })();

    sanitizedMoovInflight.set(cacheKey, job);
    return job;
  }

  // 5. Streaming HTTP Range Video Proxy for Google Drive or Direct Video URLs
  app.all('/api/video-proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || !isSafeExternalUrl(rawUrl)) {
      res.status(400).send('Invalid Video URL');
      return;
    }

    const upstreamAbort = new AbortController();
    let activeStream: Readable | null = null;
    res.on('close', () => {
      if (!res.writableEnded) {
        upstreamAbort.abort();
        activeStream?.destroy();
      }
    });

    try {
      const rangeHeader = req.headers.range;
      let meta = await resolveRemoteMeta(rawUrl);
      const mimeType = sniffMediaMimeFromHead(
        meta.headBytes,
        meta.contentType,
        meta.filename,
        'video'
      );

      // Inspect & repair only genuinely bit-flipped MP4 moov entries in memory
      const moovEntry = await getOrSanitizeMp4Moov(rawUrl, meta);

      const fetchUpstream = (m: ResolvedRemoteMeta, customRange?: string) =>
        fetch(m.directUrl, {
          method: req.method === 'HEAD' ? 'HEAD' : 'GET',
          redirect: 'follow',
          signal: upstreamAbort.signal,
          headers: {
            'User-Agent': BROWSER_UA,
            ...(customRange ? { Range: customRange } : {}),
            ...(m.cookieJar ? { Cookie: m.cookieJar } : {}),
          },
        });

      const patchedEnd = moovEntry?.postMoovBuf ? moovEntry.postMoovEnd : moovEntry?.moovEnd ?? 0;

      // If this MP4 has a repaired moov/postMoov header and requested range overlaps [moovStart, patchedEnd)
      if ((moovEntry?.moovBuf || moovEntry?.postMoovBuf) && meta.totalSize > 0) {
        const totalLength = meta.totalSize;
        let reqStart = 0;
        let reqEnd = totalLength - 1;
        let isRange = false;

        if (rangeHeader) {
          const match = rangeHeader.match(/bytes=(\d*)-(\d*)/);
          if (match) {
            isRange = true;
            if (!match[1] && match[2]) {
              const suffixLen = parseInt(match[2], 10);
              reqStart = Math.max(0, totalLength - suffixLen);
              reqEnd = totalLength - 1;
            } else {
              reqStart = match[1] ? parseInt(match[1], 10) : 0;
              reqEnd = match[2]
                ? Math.min(parseInt(match[2], 10), totalLength - 1)
                : totalLength - 1;
            }
          }
        }

        if (reqStart >= totalLength || reqStart > reqEnd) {
          res.status(416).setHeader('Content-Range', `bytes */${totalLength}`).end();
          return;
        }

        if (reqStart < patchedEnd && reqEnd >= moovEntry!.moovStart) {
          res.status(isRange ? 206 : 200);
          res.setHeader('Content-Type', mimeType);
          res.setHeader('Accept-Ranges', 'bytes');
          res.setHeader('Cache-Control', 'public, max-age=3600');
          res.setHeader('Content-Length', reqEnd - reqStart + 1);
          if (isRange) {
            res.setHeader('Content-Range', `bytes ${reqStart}-${reqEnd}/${totalLength}`);
          }

          if (req.method === 'HEAD') {
            res.end();
            return;
          }

          if (reqStart < moovEntry!.moovStart) {
            const pEnd = Math.min(moovEntry!.moovStart, reqEnd + 1);
            res.write(moovEntry!.headPrefix.subarray(reqStart, pEnd));
          }

          if (moovEntry!.moovBuf && reqStart < moovEntry!.moovEnd && reqEnd >= moovEntry!.moovStart) {
            const mStart = Math.max(reqStart, moovEntry!.moovStart) - moovEntry!.moovStart;
            const mEnd = Math.min(reqEnd + 1, moovEntry!.moovEnd) - moovEntry!.moovStart;
            if (mEnd > mStart) {
              res.write(moovEntry!.moovBuf.subarray(mStart, mEnd));
            }
          }

          if (
            moovEntry!.postMoovBuf &&
            reqStart < moovEntry!.postMoovEnd &&
            reqEnd >= moovEntry!.moovEnd
          ) {
            const pmStart = Math.max(reqStart, moovEntry!.moovEnd) - moovEntry!.moovEnd;
            const pmEnd = Math.min(reqEnd + 1, moovEntry!.postMoovEnd) - moovEntry!.moovEnd;
            if (pmEnd > pmStart) {
              res.write(moovEntry!.postMoovBuf.subarray(pmStart, pmEnd));
            }
          }

          if (reqEnd >= patchedEnd) {
            const tailRange = `bytes=${patchedEnd}-${reqEnd}`;
            let upstream = await fetchUpstream(meta, tailRange);
            let upstreamCt = (upstream.headers.get('content-type') || '').toLowerCase();
            if (upstream.status === 401 || upstream.status === 403 || upstreamCt.includes('text/html')) {
              await upstream.body?.cancel().catch(() => {});
              remoteMetaCache.delete(getCanonicalCacheKey(rawUrl, 'audio'));
              meta = await resolveRemoteMeta(rawUrl);
              upstream = await fetchUpstream(meta, tailRange);
              upstreamCt = (upstream.headers.get('content-type') || '').toLowerCase();
            }
            if (upstream.body && !upstreamCt.includes('text/html')) {
              activeStream = Readable.fromWeb(
                upstream.body as unknown as import('stream/web').ReadableStream
              );
              await pipeline(activeStream, res).catch(() => {});
              return;
            }
          }

          res.end();
          return;
        }
      }

      let upstream = await fetchUpstream(meta, rangeHeader);
      let upstreamCt = (upstream.headers.get('content-type') || '').toLowerCase();

      if (upstream.status === 401 || upstream.status === 403 || upstreamCt.includes('text/html')) {
        await upstream.body?.cancel().catch(() => {});
        remoteMetaCache.delete(getCanonicalCacheKey(rawUrl, 'audio'));
        meta = await resolveRemoteMeta(rawUrl);
        upstream = await fetchUpstream(meta, rangeHeader);
        upstreamCt = (upstream.headers.get('content-type') || '').toLowerCase();
      }

      if (upstreamCt.includes('text/html') || (!upstream.ok && upstream.status !== 206)) {
        await upstream.body?.cancel().catch(() => {});
        res.status(502).send('Google Drive video stream unavailable');
        return;
      }

      const upstreamLen = upstream.headers.get('content-length');
      const upstreamRange = upstream.headers.get('content-range');

      // iOS Safari REQUIRES 206 Partial Content for its initial Range: bytes=0-1 probe
      if (rangeHeader && upstream.status === 200 && upstream.body && req.method !== 'HEAD') {
        const rm = rangeHeader.match(/bytes=(\d+)-(\d*)/);
        const start = rm ? parseInt(rm[1], 10) : 0;
        const reqEnd = rm && rm[2] ? parseInt(rm[2], 10) : start;
        if (start === 0 && reqEnd <= 65536) {
          const reader = upstream.body.getReader();
          const chunks: Buffer[] = [];
          let got = 0;
          const targetLen = reqEnd + 1;
          while (got < targetLen) {
            const { done, value } = await reader.read();
            if (done || !value) break;
            chunks.push(Buffer.from(value));
            got += value.length;
          }
          await reader.cancel().catch(() => {});
          const slice = Buffer.concat(chunks).subarray(0, targetLen);
          const totalLabel = upstreamLen || (meta.totalSize > 0 ? String(meta.totalSize) : '*');
          res.status(206);
          res.setHeader('Content-Type', mimeType);
          res.setHeader('Accept-Ranges', 'bytes');
          res.setHeader('Content-Range', `bytes 0-${Math.max(0, slice.length - 1)}/${totalLabel}`);
          res.setHeader('Content-Length', slice.length);
          res.setHeader('Cache-Control', 'public, max-age=3600');
          res.end(slice);
          return;
        }
      }

      res.status(upstream.status);
      res.setHeader('Content-Type', mimeType);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      if (upstreamLen) res.setHeader('Content-Length', upstreamLen);
      if (upstreamRange) res.setHeader('Content-Range', upstreamRange);

      if (req.method === 'HEAD' || !upstream.body) {
        res.end();
        return;
      }

      activeStream = Readable.fromWeb(
        upstream.body as unknown as import('stream/web').ReadableStream
      );
      await pipeline(activeStream, res).catch(() => {});
    } catch {
      if (!res.headersSent) {
        res.status(502).send('Failed to stream video');
      }
    }
  });

  // 5b. Transcoded / Repaired Fragmented MP4 Stream (fallback for corrupted mdat video codecs)
  app.get('/api/video-repair', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const seekSec = Math.max(0, Math.min(36000, Number(req.query.ss || '0') || 0));
    const transcode = req.query.transcode === '1';

    if (!rawUrl || !isSafeExternalUrl(rawUrl)) {
      res.status(400).send('Invalid Video URL');
      return;
    }

    const proxyInput = `http://127.0.0.1:${PORT}/api/video-proxy?url=${encodeURIComponent(rawUrl)}`;
    const args: string[] = [
      '-v', 'error',
      '-err_detect', 'ignore_err',
      '-fflags', '+discardcorrupt+genpts',
      ...(seekSec > 0 ? ['-ss', String(seekSec)] : []),
      '-i', proxyInput,
      ...(transcode
        ? [
            '-c:v', 'libx264',
            '-preset', 'ultrafast',
            '-tune', 'zerolatency',
            '-pix_fmt', 'yuv420p',
            '-g', '48',
            '-crf', '25',
            '-c:a', 'aac',
            '-ac', '2',
            '-b:a', '128k',
          ]
        : ['-c', 'copy']),
      '-f', 'mp4',
      '-movflags', 'frag_keyframe+empty_moov+default_base_moof',
      'pipe:1',
    ];

    res.status(200);
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Cache-Control', 'no-store');

    const child = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let closed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        closed = true;
        if (!child.killed) child.kill('SIGKILL');
      }
    });

    child.stdout.on('data', (chunk) => {
      if (!closed && !res.writableEnded) {
        res.write(chunk);
      }
    });

    child.on('error', () => {
      if (!res.headersSent) {
        res.status(500).send('Video repair stream unavailable');
      } else if (!res.writableEnded) {
        res.end();
      }
    });

    child.on('close', () => {
      if (!res.writableEnded) {
        res.end();
      }
    });
  });

  // 6. Lightweight PDF metadata probe (for instant 150MB-300MB+ PDF viewing)
  app.get('/api/pdf-info', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || !isSafeExternalUrl(rawUrl)) {
      res.status(400).json({ ok: false, message: 'වලංගු නොවන PDF ලින්ක් එකකි.' });
      return;
    }

    try {
      const meta = await resolveRemoteMeta(rawUrl);
      const isHtml =
        meta.contentType.includes('text/html') ||
        meta.headBytes.toString('utf8', 0, Math.min(meta.headBytes.length, 64)).trim().startsWith('<');
      if (isHtml) {
        res.json({
          ok: false,
          errorCode: 'DRIVE_PRIVATE_OR_HTML',
          message:
            'මෙම Google Drive PDF ගොනුව "Anyone with the link" ලෙස Public Share කර ඇත්දැයි පරීක්ෂා කරන්න.',
        });
        return;
      }

      res.json({
        ok: true,
        length: meta.totalSize,
        filename: meta.filename || 'EPS_Book.pdf',
        acceptRanges: meta.acceptRanges,
      });
    } catch {
      res.json({
        ok: false,
        errorCode: 'PDF_PROBE_FAILED',
        message: 'PDF ගොනුව විවෘත කිරීමට නොහැකි විය.',
      });
    }
  });

  function sendBufferWithRange(
    req: express.Request,
    res: express.Response,
    buf: Buffer,
    totalLength: number,
    baseOffset: number,
    safeName: string,
    rangeHeader?: string
  ) {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader(
      'Access-Control-Expose-Headers',
      'Accept-Ranges, Content-Range, Content-Length'
    );
    res.setHeader(
      'Content-Disposition',
      `inline; filename*=UTF-8''${encodeURIComponent(safeName)}`
    );

    if (rangeHeader) {
      const match = rangeHeader.match(/bytes=(\d*)-(\d*)/);
      if (match) {
        let start = match[1] ? parseInt(match[1], 10) : 0;
        let end = match[2] ? Math.min(parseInt(match[2], 10), totalLength - 1) : totalLength - 1;
        if (!match[1] && match[2]) {
          start = Math.max(0, totalLength - parseInt(match[2], 10));
          end = totalLength - 1;
        }
        if (start >= totalLength || start > end || start < baseOffset || end >= baseOffset + buf.length) {
          res.status(416).setHeader('Content-Range', `bytes */${totalLength}`).end();
          return;
        }
        const slice = buf.subarray(start - baseOffset, end - baseOffset + 1);
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${totalLength}`);
        res.setHeader('Content-Length', slice.length);
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        res.end(slice);
        return;
      }
    }

    res.status(200);
    res.setHeader('Content-Length', buf.length);
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    res.end(buf);
  }

  async function getOrFetchFullPdfBuffer(rawUrl: string, initialMeta: ResolvedRemoteMeta): Promise<Buffer | null> {
    const cacheKey = initialMeta.cacheKey;
    const cached = pdfFullCache.get(cacheKey);
    if (cached && Date.now() - cached.createdAt < PDF_CACHE_TTL_MS) {
      pdfFullCache.delete(cacheKey);
      pdfFullCache.set(cacheKey, cached);
      return cached.buf;
    }

    const pending = pdfFullInflight.get(cacheKey);
    if (pending) return pending;

    const job = (async (): Promise<Buffer | null> => {
      let meta = initialMeta;
      for (let attempt = 1; attempt <= 3; attempt++) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 30000);
        try {
          const upstream = await fetch(meta.directUrl, {
            redirect: 'follow',
            signal: controller.signal,
            headers: {
              'User-Agent': BROWSER_UA,
              ...(meta.cookieJar ? { Cookie: meta.cookieJar } : {}),
            },
          });
          const ct = (upstream.headers.get('content-type') || '').toLowerCase();
          if (ct.includes('text/html') || (!upstream.ok && upstream.status !== 206)) {
            await upstream.body?.cancel().catch(() => {});
            meta = await resolveRemoteMeta(rawUrl, true);
            continue;
          }
          const buf = Buffer.from(await upstream.arrayBuffer());
          if (buf.length > 0 && !buf.subarray(0, 64).toString('utf8').trim().startsWith('<')) {
            while (pdfFullCache.size >= MAX_FULL_PDF_CACHE_ENTRIES) {
              const oldestKey = pdfFullCache.keys().next().value;
              if (!oldestKey) break;
              pdfFullCache.delete(oldestKey);
            }
            pdfFullCache.set(cacheKey, { buf, createdAt: Date.now() });
            return buf;
          }
        } catch {
          if (attempt < 3) {
            meta = await resolveRemoteMeta(rawUrl, true).catch(() => meta);
          }
        } finally {
          clearTimeout(timeout);
        }
      }
      return null;
    })();

    pdfFullInflight.set(cacheKey, job);
    try {
      return await job;
    } finally {
      pdfFullInflight.delete(cacheKey);
    }
  }

  async function getOrFetchPdfBlock(
    rawUrl: string,
    initialMeta: ResolvedRemoteMeta,
    blockIndex: number
  ): Promise<Buffer> {
    const blockStart = blockIndex * PDF_BLOCK_SIZE;
    const blockEnd = Math.min(initialMeta.totalSize - 1, blockStart + PDF_BLOCK_SIZE - 1);
    const blockKey = `${initialMeta.cacheKey}::${blockIndex}`;

    const cached = pdfBlockCache.get(blockKey);
    if (cached && Date.now() - cached.createdAt < PDF_CACHE_TTL_MS) {
      pdfBlockCache.delete(blockKey);
      pdfBlockCache.set(blockKey, cached);
      return cached.buf;
    }

    const pending = pdfBlockInflight.get(blockKey);
    if (pending) return pending;

    const job = (async (): Promise<Buffer> => {
      let meta = initialMeta;
      let lastErr: unknown = null;
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const buf = await fetchByteRange(meta.directUrl, meta.cookieJar, blockStart, blockEnd);
          while (pdfBlockCache.size >= MAX_PDF_BLOCK_CACHE_ENTRIES) {
            const oldestKey = pdfBlockCache.keys().next().value;
            if (!oldestKey) break;
            pdfBlockCache.delete(oldestKey);
          }
          pdfBlockCache.set(blockKey, { buf, createdAt: Date.now() });
          return buf;
        } catch (err) {
          lastErr = err;
          if (attempt < 3) {
            await new Promise((r) => setTimeout(r, 250 * attempt));
            meta = await resolveRemoteMeta(rawUrl, true).catch(() => meta);
          }
        }
      }
      throw lastErr || new Error('PDF_BLOCK_FETCH_FAILED');
    })();

    pdfBlockInflight.set(blockKey, job);
    try {
      return await job;
    } finally {
      pdfBlockInflight.delete(blockKey);
    }
  }

  async function warmSinglePdfUrl(rawUrl: string): Promise<void> {
    const cacheKey = getCanonicalCacheKey(rawUrl, 'audio');
    const existingWarm = pdfWarmInflight.get(cacheKey);
    if (existingWarm) return existingWarm;

    const job = (async () => {
      try {
        const meta = await resolveRemoteMeta(rawUrl);
        const isHtml =
          meta.contentType.includes('text/html') ||
          meta.headBytes.toString('utf8', 0, Math.min(meta.headBytes.length, 64)).trim().startsWith('<');
        if (isHtml || meta.totalSize <= 0) return;

        if (meta.totalSize <= MAX_FULL_PDF_CACHE_BYTES) {
          await getOrFetchFullPdfBuffer(rawUrl, meta);
        } else if (meta.acceptRanges) {
          const lastBlock = Math.floor((meta.totalSize - 1) / PDF_BLOCK_SIZE);
          const blocksToWarm = Array.from(
            new Set([0, 1, Math.max(0, lastBlock - 1), lastBlock].filter((b) => b >= 0 && b <= lastBlock))
          );
          await Promise.all(
            blocksToWarm.map((bIdx) => getOrFetchPdfBlock(rawUrl, meta, bIdx).catch(() => null))
          );
        }
      } catch {
        // Ignore silent background warm failures
      }
    })();

    pdfWarmInflight.set(cacheKey, job);
    try {
      await job;
    } finally {
      pdfWarmInflight.delete(cacheKey);
    }
  }

  function warmPdfUrlsInBackground(urls: string[], concurrency = 3) {
    const queue = Array.from(new Set(urls.filter((u) => u && isSafeExternalUrl(u))));
    if (queue.length === 0) return;
    const workerCount = Math.min(concurrency, queue.length);
    for (let i = 0; i < workerCount; i++) {
      (async () => {
        while (queue.length > 0) {
          const nextUrl = queue.shift();
          if (nextUrl) await warmSinglePdfUrl(nextUrl);
        }
      })();
    }
  }

  // 6b. Background PDF Warmer + Cached Metadata Manifest
  app.post('/api/pdf-warm', express.json({ limit: '64kb' }), (req, res) => {
    const rawList: unknown[] = Array.isArray(req.body?.urls) ? req.body.urls : [];
    const safeUrls = rawList
      .filter((u): u is string => typeof u === 'string' && isSafeExternalUrl(u.trim()))
      .map((u) => u.trim())
      .slice(0, 30);

    const metaMap: Record<
      string,
      { ok: boolean; length: number; filename: string; acceptRanges: boolean }
    > = {};

    for (const u of safeUrls) {
      const ck = getCanonicalCacheKey(u, 'audio');
      const cached = remoteMetaCache.get(ck);
      if (cached && Date.now() - cached.createdAt < CACHE_TTL_MS) {
        const isHtml =
          cached.contentType.includes('text/html') ||
          cached.headBytes.toString('utf8', 0, Math.min(cached.headBytes.length, 64)).trim().startsWith('<');
        if (!isHtml && cached.totalSize > 0) {
          metaMap[u] = {
            ok: true,
            length: cached.totalSize,
            filename: cached.filename || 'EPS_Book.pdf',
            acceptRanges: cached.acceptRanges,
          };
        }
      }
    }

    warmPdfUrlsInBackground(safeUrls, 4);
    res.json({ ok: true, meta: metaMap });
  });

  // 7. Streaming HTTP Range PDF proxy (with RAM caching for <=24MB PDFs & 2MB block caching for large PDFs)
  app.all('/api/pdf-proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || !isSafeExternalUrl(rawUrl)) {
      res.status(400).send('Invalid PDF URL');
      return;
    }

    try {
      let meta = await resolveRemoteMeta(rawUrl);
      const rangeHeader = req.headers.range;
      const safeName = meta.filename || 'EPS_Study_Book.pdf';

      // Fast path 1: Instant RAM hit for already-cached small/medium PDFs (<= 24 MB), or fetch full immediately if <= 4 MB / non-Range
      const cachedFull = pdfFullCache.get(meta.cacheKey);
      if (cachedFull && Date.now() - cachedFull.createdAt < PDF_CACHE_TTL_MS) {
        pdfFullCache.delete(meta.cacheKey);
        pdfFullCache.set(meta.cacheKey, cachedFull);
        sendBufferWithRange(req, res, cachedFull.buf, cachedFull.buf.length, 0, safeName, rangeHeader);
        return;
      }

      if (
        meta.totalSize > 0 &&
        meta.totalSize <= MAX_FULL_PDF_CACHE_BYTES &&
        (!rangeHeader || !meta.acceptRanges || meta.totalSize <= 4 * 1024 * 1024)
      ) {
        const fullBuf = await getOrFetchFullPdfBuffer(rawUrl, meta);
        if (fullBuf) {
          sendBufferWithRange(req, res, fullBuf, fullBuf.length, 0, safeName, rangeHeader);
          return;
        }
      } else if (meta.totalSize > 4 * 1024 * 1024 && meta.totalSize <= MAX_FULL_PDF_CACHE_BYTES) {
        void getOrFetchFullPdfBuffer(rawUrl, meta).catch(() => {});
      }

      // Fast path 2: Coalesced 2 MB block cache for HTTP Range requests on massive 100-300+ MB PDFs
      if (meta.acceptRanges && meta.totalSize > 0 && rangeHeader && req.method !== 'HEAD') {
        const match = rangeHeader.match(/bytes=(\d*)-(\d*)/);
        if (match) {
          let reqStart = match[1] ? parseInt(match[1], 10) : 0;
          let reqEnd = match[2]
            ? Math.min(parseInt(match[2], 10), meta.totalSize - 1)
            : Math.min(meta.totalSize - 1, reqStart + PDF_BLOCK_SIZE - 1);
          if (!match[1] && match[2]) {
            reqStart = Math.max(0, meta.totalSize - parseInt(match[2], 10));
            reqEnd = meta.totalSize - 1;
          }
          if (reqStart >= meta.totalSize || reqStart > reqEnd) {
            res.status(416).setHeader('Content-Range', `bytes */${meta.totalSize}`).end();
            return;
          }
          if (reqEnd - reqStart + 1 <= PDF_BLOCK_SIZE * 2) {
            const firstBlock = Math.floor(reqStart / PDF_BLOCK_SIZE);
            const lastBlock = Math.floor(reqEnd / PDF_BLOCK_SIZE);
            const blockBuffers = await Promise.all(
              Array.from({ length: lastBlock - firstBlock + 1 }, (_, i) =>
                getOrFetchPdfBlock(rawUrl, meta, firstBlock + i)
              )
            );
            const combined = blockBuffers.length === 1 ? blockBuffers[0] : Buffer.concat(blockBuffers);
            const baseOffset = firstBlock * PDF_BLOCK_SIZE;
            sendBufferWithRange(req, res, combined, meta.totalSize, baseOffset, safeName, rangeHeader);
            return;
          }
        }
      }

      const fetchPdfUpstream = (m: ResolvedRemoteMeta) =>
        fetch(m.directUrl, {
          method: req.method === 'HEAD' ? 'HEAD' : 'GET',
          redirect: 'follow',
          headers: {
            'User-Agent': BROWSER_UA,
            ...(rangeHeader ? { Range: rangeHeader } : {}),
            ...(m.cookieJar ? { Cookie: m.cookieJar } : {}),
          },
        });

      let upstream = await fetchPdfUpstream(meta);
      let upstreamCt = (upstream.headers.get('content-type') || '').toLowerCase();
      if (upstream.status === 401 || upstream.status === 403 || upstreamCt.includes('text/html')) {
        await upstream.body?.cancel().catch(() => {});
        meta = await resolveRemoteMeta(rawUrl, true);
        upstream = await fetchPdfUpstream(meta);
        upstreamCt = (upstream.headers.get('content-type') || '').toLowerCase();
      }

      if (upstreamCt.includes('text/html') || (!upstream.ok && upstream.status !== 206)) {
        await upstream.body?.cancel().catch(() => {});
        res.status(502).send('Google Drive PDF unavailable');
        return;
      }

      const upstreamLen = upstream.headers.get('content-length');
      const upstreamRange = upstream.headers.get('content-range');

      res.status(upstream.status);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.setHeader(
        'Access-Control-Expose-Headers',
        'Accept-Ranges, Content-Range, Content-Length'
      );
      res.setHeader(
        'Content-Disposition',
        `inline; filename*=UTF-8''${encodeURIComponent(safeName)}`
      );
      if (upstreamLen) res.setHeader('Content-Length', upstreamLen);
      if (upstreamRange) res.setHeader('Content-Range', upstreamRange);

      if (req.method === 'HEAD' || !upstream.body) {
        res.end();
        return;
      }

      const nodeStream = Readable.fromWeb(
        upstream.body as unknown as import('stream/web').ReadableStream
      );
      req.on('close', () => {
        nodeStream.destroy();
      });
      await pipeline(nodeStream, res).catch(() => {});
    } catch {
      if (!res.headersSent) {
        res.status(502).send('Failed to stream PDF');
      }
    }
  });

  const httpServer = http.createServer(app);
  attachDictionaryServer(app);
  attachSupportChatServer(app, httpServer);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });

    // Strip Vite HMR WebSocket connect call when HMR is disabled so browsers never log WS connection errors
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) return next();
        const patched = result.code.replace(
          /transport\.connect\(createHMRHandler\([^)]*\)\);?/g,
          '/* HMR WebSocket disabled */'
        );
        res
          .status(200)
          .setHeader('Content-Type', 'application/javascript; charset=utf-8')
          .send(patched);
      } catch {
        next();
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);

    // Silently pre-warm Supabase study PDFs shortly after boot so even the first student click is instant (< 1s)
    setTimeout(async () => {
      try {
        const { sbUrl, sbKey } = getSupabaseConfig(buildGatewayEnv());
        if (!sbUrl || !sbKey) return;
        const r = await fetch(
          `${sbUrl}/rest/v1/study_resources?select=pdf_url&is_active=eq.true`,
          {
            headers: {
              apikey: sbKey,
              Authorization: `Bearer ${sbKey}`,
            },
          }
        );
        if (r.ok) {
          const rows = (await r.json()) as Array<{ pdf_url?: string | null }>;
          const urls = rows
            .map((row) => (typeof row.pdf_url === 'string' ? row.pdf_url.trim() : ''))
            .filter(Boolean);
          warmPdfUrlsInBackground(urls, 4);
        }
      } catch {
        // Ignore boot warm errors silently
      }
    }, 1200);

    // Server-side 3-day payment slip auto-deletion sweep (boot + every 30 minutes; omits slip_url from scan to save egress)
    const sweepExpiredPaymentSlips = async () => {
      try {
        const { sbUrl, sbKey } = getSupabaseConfig(buildGatewayEnv());
        if (!sbUrl || !sbKey) return;
        const headers = {
          apikey: sbKey,
          Authorization: `Bearer ${sbKey}`,
          'Content-Type': 'application/json',
        };
        const res = await fetch(
          `${sbUrl}/rest/v1/payment_orders?select=id,status,slip_storage_path,reviewed_at,approved_at,slip_delete_at&slip_url=not.is.null`,
          { headers }
        );
        if (!res.ok) return;
        const rows = (await res.json()) as Array<{
          id: string;
          status?: string | null;
          slip_storage_path?: string | null;
          reviewed_at?: string | null;
          approved_at?: string | null;
          slip_delete_at?: string | null;
        }>;
        const nowMs = Date.now();
        const THREE_DAYS_MS = 3 * 86400000;
        const expired = rows.filter((row) => {
          const delMs = row.slip_delete_at ? new Date(row.slip_delete_at).getTime() : NaN;
          if (!Number.isNaN(delMs) && delMs <= nowMs) return true;
          const revMs = row.reviewed_at ? new Date(row.reviewed_at).getTime() : NaN;
          if (!Number.isNaN(revMs) && revMs + THREE_DAYS_MS <= nowMs) return true;
          if (
            (row.status === 'approved' || row.status === 'rejected') &&
            Number.isNaN(delMs) &&
            Number.isNaN(revMs) &&
            row.approved_at
          ) {
            const appMs = new Date(row.approved_at).getTime();
            if (!Number.isNaN(appMs) && appMs + THREE_DAYS_MS <= nowMs) return true;
          }
          return false;
        });

        if (expired.length === 0) return;

        const storagePathSet = new Set<string>();
        const missingPathIds: string[] = [];
        for (const row of expired) {
          if (row.slip_storage_path) {
            storagePathSet.add(row.slip_storage_path);
          } else {
            missingPathIds.push(row.id);
          }
        }
        if (missingPathIds.length > 0) {
          const idList = missingPathIds.map((id) => encodeURIComponent(id)).join(',');
          const slipRes = await fetch(
            `${sbUrl}/rest/v1/payment_orders?select=id,slip_url&id=in.(${idList})`,
            { headers }
          ).catch(() => null);
          if (slipRes?.ok) {
            const slipRows = (await slipRes.json()) as Array<{ id: string; slip_url?: string | null }>;
            for (const sr of slipRows) {
              const match = (sr.slip_url || '').match(
                /\/storage\/v1\/object\/public\/payment-slips\/(.+)$/
              );
              if (match?.[1]) {
                storagePathSet.add(decodeURIComponent(match[1].split('?')[0]));
              }
            }
          }
        }
        const storagePaths = Array.from(storagePathSet);
        if (storagePaths.length > 0) {
          await fetch(`${sbUrl}/storage/v1/object/payment-slips`, {
            method: 'DELETE',
            headers,
            body: JSON.stringify({ prefixes: storagePaths }),
          }).catch(() => {});
        }

        const expiredIds = expired.map((r) => encodeURIComponent(r.id)).join(',');
        await fetch(`${sbUrl}/rest/v1/payment_orders?id=in.(${expiredIds})`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({ slip_url: null, slip_storage_path: null }),
        }).catch(() => {});
      } catch {
        // Ignore transient cleanup failures
      }
    };

    setTimeout(() => {
      void sweepExpiredPaymentSlips();
    }, 10000);
    setInterval(() => {
      void sweepExpiredPaymentSlips();
    }, 30 * 60 * 1000);
  });
}

createApp();
