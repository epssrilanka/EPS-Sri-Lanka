import type { LegalPolicyKey } from '../../src/data/legalPoliciesData';
import {
  getPublicCloudflareEmailStatus,
  isValidBareEmail,
  resolveCloudflareEmailConfig,
  sanitizeBareEmail,
  sanitizeHeaderText,
  sendCloudflareEmail,
  verifyCloudflareEmailConfig,
} from './cloudflareEmail';

export interface GatewayEnv {
  VITE_SUPABASE_URL?: string;
  SUPABASE_URL?: string;
  PUBLIC_SUPABASE_URL?: string;
  NEXT_PUBLIC_SUPABASE_URL?: string;
  SUPABASE_PROJECT_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  SUPABASE_ANON_KEY?: string;
  PUBLIC_SUPABASE_ANON_KEY?: string;
  NEXT_PUBLIC_SUPABASE_ANON_KEY?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  SUPABASE_SERVICE_KEY?: string;
  SUPABASE_SECRET_KEY?: string;
  GATEWAY_SESSION_SECRET?: string;
  ADMIN_PAYMENT_SECRET?: string;
  PAYHERE_MERCHANT_SECRET?: string;
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_EMAIL_API_TOKEN?: string;
  CLOUDFLARE_EMAIL_FROM?: string;
  CLOUDFLARE_EMAIL_FROM_NAME?: string;
  CLOUDFLARE_EMAIL_REPLY_TO?: string;
}

export interface GatewayClaims {
  role: 'guest' | 'student' | 'admin';
  userId?: string;
  username?: string;
  adminPaymentToken?: string;
  publisherToken?: string;
  lecturerId?: string;
  exp: number;
}

function cleanEnvValue(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let s = raw.trim();
  if (
    s.length >= 2 &&
    ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))
  ) {
    s = s.slice(1, -1).trim();
  }
  return s;
}

function readRuntimeEnv(key: string): string {
  if (typeof process !== 'undefined' && process.env && typeof process.env[key] === 'string') {
    return cleanEnvValue(process.env[key]);
  }
  return '';
}

function pickFirstEnvValue(env: GatewayEnv, keys: Array<keyof GatewayEnv | string>): string {
  const rec = env as Record<string, unknown>;
  for (const key of keys) {
    const fromEnv = cleanEnvValue(rec[String(key)]);
    if (fromEnv) return fromEnv;
  }
  for (const key of keys) {
    const fromRuntime = readRuntimeEnv(String(key));
    if (fromRuntime) return fromRuntime;
  }
  return '';
}

const SESSION_COOKIE_NAME = 'eps_gw_session';
const SESSION_TTL_SECONDS = 72 * 60 * 60;
let ephemeralFallbackSecretBytes: Uint8Array | null = null;

function getEphemeralFallbackSecretBytes(): Uint8Array {
  if (!ephemeralFallbackSecretBytes) {
    ephemeralFallbackSecretBytes = globalThis.crypto.getRandomValues(new Uint8Array(32));
  }
  return ephemeralFallbackSecretBytes;
}

export function getSupabaseConfig(env: GatewayEnv = {}) {
  let sbUrl = pickFirstEnvValue(env, [
    'SUPABASE_URL',
    'VITE_SUPABASE_URL',
    'PUBLIC_SUPABASE_URL',
    'NEXT_PUBLIC_SUPABASE_URL',
    'SUPABASE_PROJECT_URL',
  ]).replace(/\/+$/, '');
  if (sbUrl && !/^https?:\/\//i.test(sbUrl)) {
    sbUrl = `https://${sbUrl}`;
  }

  const sbKey = pickFirstEnvValue(env, [
    'SUPABASE_SERVICE_ROLE_KEY',
    'SUPABASE_SERVICE_KEY',
    'SUPABASE_SECRET_KEY',
    'SUPABASE_ANON_KEY',
    'VITE_SUPABASE_ANON_KEY',
    'PUBLIC_SUPABASE_ANON_KEY',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    'SUPABASE_PUBLISHABLE_KEY',
    'VITE_SUPABASE_PUBLISHABLE_KEY',
  ]);
  return { sbUrl, sbKey };
}

async function resolveSigningSecretBytes(env: GatewayEnv = {}): Promise<Uint8Array> {
  const raw = (
    env.GATEWAY_SESSION_SECRET ||
    env.ADMIN_PAYMENT_SECRET ||
    env.PAYHERE_MERCHANT_SECRET ||
    readRuntimeEnv('GATEWAY_SESSION_SECRET') ||
    readRuntimeEnv('ADMIN_PAYMENT_SECRET') ||
    readRuntimeEnv('PAYHERE_MERCHANT_SECRET')
  ).trim();
  if (raw.length >= 16) {
    return new TextEncoder().encode(raw);
  }
  const derivedSeed = (
    env.SUPABASE_SERVICE_ROLE_KEY ||
    readRuntimeEnv('SUPABASE_SERVICE_ROLE_KEY') ||
    env.SUPABASE_ANON_KEY ||
    env.VITE_SUPABASE_ANON_KEY ||
    readRuntimeEnv('SUPABASE_ANON_KEY') ||
    readRuntimeEnv('VITE_SUPABASE_ANON_KEY')
  ).trim();
  if (derivedSeed.length >= 16) {
    const digest = await globalThis.crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(`eps-sri-lanka-gw-session-v1:${derivedSeed}`) as unknown as BufferSource
    );
    return new Uint8Array(digest);
  }
  return getEphemeralFallbackSecretBytes();
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64Url: string): Uint8Array {
  const padLen = (4 - (b64Url.length % 4)) % 4;
  const b64 = b64Url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

async function importHmacKey(secretBytes: Uint8Array): Promise<CryptoKey> {
  return globalThis.crypto.subtle.importKey(
    'raw',
    secretBytes as unknown as BufferSource,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export async function signGatewayToken(
  claims: Omit<GatewayClaims, 'exp'>,
  env: GatewayEnv = {}
): Promise<string> {
  const fullClaims: GatewayClaims = {
    ...claims,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const payloadB64 = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(fullClaims)));
  const key = await importHmacKey(await resolveSigningSecretBytes(env));
  const sigBuf = await globalThis.crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(payloadB64) as unknown as BufferSource
  );
  const sigB64 = bytesToBase64Url(new Uint8Array(sigBuf));
  return `${payloadB64}.${sigB64}`;
}

export async function verifyGatewayToken(
  token: string | null | undefined,
  env: GatewayEnv = {}
): Promise<GatewayClaims | null> {
  if (!token || typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;
  try {
    const key = await importHmacKey(await resolveSigningSecretBytes(env));
    const sigBytes = base64UrlToBytes(sigB64);
    const valid = await globalThis.crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes as unknown as BufferSource,
      new TextEncoder().encode(payloadB64) as unknown as BufferSource
    );
    if (!valid) return null;
    const json = new TextDecoder().decode(base64UrlToBytes(payloadB64));
    const parsed = JSON.parse(json) as GatewayClaims;
    if (!parsed || typeof parsed.exp !== 'number') return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function extractCookieValue(cookieHeader: string | null | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return part.slice(idx + 1).trim();
      }
    }
  }
  return null;
}

export async function resolveRequestClaims(
  req: { headers?: Record<string, string | string[] | undefined>; get?: (n: string) => string | undefined },
  env: GatewayEnv = {}
): Promise<GatewayClaims | null> {
  const authHeader =
    (typeof req.get === 'function' ? req.get('authorization') : req.headers?.authorization) || '';
  const authStr = Array.isArray(authHeader) ? authHeader[0] : String(authHeader);
  const bearer = authStr.toLowerCase().startsWith('bearer ') ? authStr.slice(7).trim() : '';

  const customHeader =
    (typeof req.get === 'function'
      ? req.get('x-eps-gateway-token')
      : req.headers?.['x-eps-gateway-token']) || '';
  const customToken = (Array.isArray(customHeader) ? customHeader[0] : String(customHeader)).trim();

  const cookieHeader =
    (typeof req.get === 'function' ? req.get('cookie') : req.headers?.cookie) || '';
  const cookieStr = Array.isArray(cookieHeader) ? cookieHeader[0] : String(cookieHeader);
  const cookieToken = extractCookieValue(cookieStr, SESSION_COOKIE_NAME);

  for (const candidate of [bearer, customToken, cookieToken]) {
    if (!candidate) continue;
    const verified = await verifyGatewayToken(candidate, env);
    if (verified) return verified;
  }
  return null;
}

export function buildSessionSetCookieHeader(
  token: string | null,
  isHttps: boolean,
  isCrossSiteIframe = false
): string {
  const policyAttrs = isHttps
    ? isCrossSiteIframe
      ? 'HttpOnly; SameSite=None; Secure; Partitioned'
      : 'HttpOnly; SameSite=Lax; Secure'
    : 'HttpOnly; SameSite=Lax';
  if (!token) {
    return `${SESSION_COOKIE_NAME}=; Path=/; ${policyAttrs}; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`;
  }
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; ${policyAttrs}; Max-Age=${SESSION_TTL_SECONDS}`;
}

export function buildAllSessionClearCookieHeaders(isHttps: boolean): string[] {
  const expireSuffix = 'Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT';
  const variants = [
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; ${expireSuffix}`,
  ];
  if (isHttps) {
    variants.push(
      `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Secure; ${expireSuffix}`,
      `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=None; Secure; ${expireSuffix}`,
      `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=None; Secure; Partitioned; ${expireSuffix}`
    );
  }
  return variants;
}

// ==================== SUPABASE SERVER HTTP HELPERS ====================

interface SbQueryOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  prefer?: string;
}

async function sbRest<T = unknown>(
  env: GatewayEnv,
  pathWithQuery: string,
  options: SbQueryOptions = {}
): Promise<{ ok: boolean; status: number; data: T | null; error?: string }> {
  const { sbUrl, sbKey } = getSupabaseConfig(env);
  if (!sbUrl || !sbKey) {
    return { ok: false, status: 503, data: null, error: 'Database environment variables are not configured.' };
  }
  const headers: Record<string, string> = {
    apikey: sbKey,
    Authorization: `Bearer ${sbKey}`,
    'Content-Type': 'application/json',
  };
  if (options.prefer) {
    headers.Prefer = options.prefer;
  }
  try {
    const res = await fetch(`${sbUrl}/rest/v1/${pathWithQuery}`, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    const text = await res.text();
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = text || null;
    }
    if (!res.ok) {
      const errObj = parsed as { message?: string; details?: string; hint?: string } | null;
      return {
        ok: false,
        status: res.status,
        data: null,
        error: errObj?.message || errObj?.details || `Supabase HTTP ${res.status}`,
      };
    }
    return { ok: true, status: res.status, data: parsed as T };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      data: null,
      error: err instanceof Error ? err.message : 'Supabase connection error',
    };
  }
}

async function sbRpc<T = unknown>(
  env: GatewayEnv,
  fnName: string,
  params: Record<string, unknown> = {}
): Promise<{ ok: boolean; status: number; data: T | null; error?: string }> {
  const { sbUrl, sbKey } = getSupabaseConfig(env);
  if (!sbUrl || !sbKey) {
    return { ok: false, status: 503, data: null, error: 'Database environment variables are not configured.' };
  }
  try {
    const res = await fetch(`${sbUrl}/rest/v1/rpc/${fnName}`, {
      method: 'POST',
      headers: {
        apikey: sbKey,
        Authorization: `Bearer ${sbKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
    });
    const text = await res.text();
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = text || null;
    }
    if (!res.ok) {
      const errObj = parsed as { message?: string; error?: string } | null;
      return {
        ok: false,
        status: res.status,
        data: null,
        error: errObj?.message || errObj?.error || `RPC ${fnName} failed (${res.status})`,
      };
    }
    return { ok: true, status: res.status, data: parsed as T };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      data: null,
      error: err instanceof Error ? err.message : `RPC ${fnName} network error`,
    };
  }
}

async function sbRestPaginated<T = Record<string, unknown>>(
  env: GatewayEnv,
  table: string,
  orderBy = 'id.asc',
  pageSize = 1000
): Promise<{ ok: boolean; data: T[]; error?: string }> {
  const all: T[] = [];
  let offset = 0;
  for (let page = 0; page < 25; page++) {
    const { sbUrl, sbKey } = getSupabaseConfig(env);
    if (!sbUrl || !sbKey) {
      return { ok: false, data: all, error: 'Database environment variables are not configured.' };
    }
    try {
      const res = await fetch(
        `${sbUrl}/rest/v1/${table}?select=*&order=${encodeURIComponent(orderBy)}`,
        {
          method: 'GET',
          headers: {
            apikey: sbKey,
            Authorization: `Bearer ${sbKey}`,
            Range: `${offset}-${offset + pageSize - 1}`,
          },
        }
      );
      if (!res.ok) {
        return { ok: false, data: all, error: `HTTP ${res.status}` };
      }
      const chunk = (await res.json()) as T[];
      if (Array.isArray(chunk) && chunk.length > 0) {
        all.push(...chunk);
      }
      if (!Array.isArray(chunk) || chunk.length < pageSize) break;
      offset += pageSize;
    } catch (err) {
      return { ok: false, data: all, error: err instanceof Error ? err.message : 'Fetch error' };
    }
  }
  return { ok: true, data: all };
}

function decodeBase64DataUrl(dataUrl: string): { contentType: string; bytes: Uint8Array } | null {
  const match = dataUrl.match(/^data:([^;]+);base64,(.*)$/);
  if (!match) return null;
  const contentType = match[1] || 'application/octet-stream';
  const bin = atob(match[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return { contentType, bytes };
}

async function sbStorageUpload(
  env: GatewayEnv,
  bucket: string,
  storagePath: string,
  bytes: Uint8Array,
  contentType: string
): Promise<{ ok: boolean; publicUrl?: string; storagePath?: string; error?: string }> {
  const { sbUrl, sbKey } = getSupabaseConfig(env);
  if (!sbUrl || !sbKey) {
    return { ok: false, error: 'Database environment variables are not configured.' };
  }
  const safePath = storagePath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  try {
    const res = await fetch(`${sbUrl}/storage/v1/object/${bucket}/${safePath}`, {
      method: 'POST',
      headers: {
        apikey: sbKey,
        Authorization: `Bearer ${sbKey}`,
        'Content-Type': contentType,
        'x-upsert': 'true',
      },
      body: new Blob([bytes as unknown as BlobPart], { type: contentType }),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      return { ok: false, error: txt || `Storage upload failed (${res.status})` };
    }
    return {
      ok: true,
      storagePath,
      publicUrl: `${sbUrl}/storage/v1/object/public/${bucket}/${safePath}`,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Storage upload failed' };
  }
}

async function sbStorageDelete(env: GatewayEnv, bucket: string, prefixes: string[]): Promise<void> {
  const clean = prefixes.filter((p) => Boolean(p && !p.includes('..')));
  if (clean.length === 0) return;
  const { sbUrl, sbKey } = getSupabaseConfig(env);
  if (!sbUrl || !sbKey) return;
  await fetch(`${sbUrl}/storage/v1/object/${bucket}`, {
    method: 'DELETE',
    headers: {
      apikey: sbKey,
      Authorization: `Bearer ${sbKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ prefixes: clean }),
  }).catch(() => {});
}

// ==================== SANITIZERS & STRICT OWNERSHIP ====================

function sanitizeAuthInput(val?: string | null): string {
  return String(val || '')
    .normalize('NFKC')
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u061C\u180E]/g, '')
    .replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, ' ')
    .trim();
}

function normalizeFullPhone(val?: string | null): string {
  const digits = String(val || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 13 && digits.startsWith('0094')) return `0${digits.slice(4)}`;
  if (digits.length === 12 && digits.startsWith('940')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('94')) return `0${digits.slice(2)}`;
  if (digits.length === 9 && digits.startsWith('7')) return `0${digits}`;
  return digits;
}

function unwrapRpcData<T extends Record<string, unknown>>(data: unknown): T | null {
  if (!data) return null;
  if (Array.isArray(data)) {
    const first = data[0];
    return first && typeof first === 'object' ? (first as T) : null;
  }
  return typeof data === 'object' ? (data as T) : null;
}

function dedupeStrings(items: Array<string | null | undefined>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const s = String(item || '').trim();
    if (!s || seen.has(s)) continue;
    seen.add(s);
    out.push(s);
  }
  return out;
}

function buildPhoneCandidates(raw: string): string[] {
  const clean = sanitizeAuthInput(raw);
  const noSpace = clean.replace(/[\s()-]/g, '');
  const digits = clean.replace(/\D/g, '');
  const out: string[] = [clean, noSpace];
  if (digits) {
    let local10 = '';
    if (digits.length === 13 && digits.startsWith('0094')) {
      local10 = `0${digits.slice(4)}`;
    } else if (digits.length === 12 && digits.startsWith('940')) {
      local10 = digits.slice(2);
    } else if (digits.length === 11 && digits.startsWith('94')) {
      local10 = `0${digits.slice(2)}`;
    } else if (digits.length === 10 && digits.startsWith('0')) {
      local10 = digits;
    } else if (digits.length === 9 && /^[1-9]/.test(digits)) {
      local10 = `0${digits}`;
    }
    if (local10 && local10.length === 10 && local10.startsWith('0')) {
      const core9 = local10.slice(1);
      out.push(local10, `+94${core9}`, `94${core9}`, core9, `+94${local10}`);
    } else {
      out.push(digits);
    }
  }
  return dedupeStrings(out);
}

function buildNicAndPasswordCandidates(raw: string): string[] {
  const clean = sanitizeAuthInput(raw);
  const noSpace = clean.replace(/\s+/g, '');
  const noHyphen = clean.replace(/[\s-]+/g, '');
  const out: string[] = [clean, noSpace];
  if (/[vx]$/i.test(noSpace) || /^[0-9]{9}[vx]$/i.test(noHyphen) || /^[0-9]{12}$/.test(noHyphen)) {
    out.push(
      noSpace.toUpperCase(),
      noSpace.toLowerCase(),
      noHyphen.toUpperCase(),
      noHyphen.toLowerCase()
    );
  }
  out.push(...buildPhoneCandidates(clean));
  return dedupeStrings(out);
}

function normalizeSecretCompare(val?: string | null): string {
  return sanitizeAuthInput(val).replace(/[\s-]+/g, '').toUpperCase();
}

function mapLecturerRowToClient(row: Record<string, unknown>): Record<string, unknown> {
  const approvalStatus =
    row.approvalStatus ||
    row.approval_status ||
    (row.isActive === false || row.is_active === false ? 'rejected' : 'approved');
  const isActive =
    typeof row.isActive === 'boolean'
      ? row.isActive
      : typeof row.is_active === 'boolean'
      ? row.is_active
      : approvalStatus === 'approved';
  return {
    id: row.id,
    fullName: row.fullName ?? row.full_name ?? '',
    photoUrl: row.photoUrl ?? row.photo_url ?? undefined,
    coverBannerUrl: row.coverBannerUrl ?? row.cover_banner_url ?? undefined,
    qualification: row.qualification ?? undefined,
    subject: row.subject ?? undefined,
    batchYear: row.batchYear ?? row.batch_year ?? undefined,
    whatsapp: row.whatsapp ?? '',
    email: row.email ?? '',
    bio: row.bio ?? undefined,
    bankName: row.bankName ?? row.bank_name ?? '',
    bankBranch: row.bankBranch ?? row.bank_branch ?? '',
    bankAccountHolder: row.bankAccountHolder ?? row.bank_account_holder ?? '',
    bankAccountNumber: row.bankAccountNumber ?? row.bank_account_number ?? '',
    commissionPercent: Number(row.commissionPercent ?? row.commission_percent ?? 70),
    fullYearPackageEnabled: Boolean(
      row.fullYearPackageEnabled ?? row.full_year_package_enabled
    ),
    fullYearPackageTitle:
      row.fullYearPackageTitle ?? row.full_year_package_title ?? undefined,
    fullYearPackagePrice: Number(
      row.fullYearPackagePrice ?? row.full_year_package_price ?? 0
    ),
    fullYearPackageValidityDays:
      row.fullYearPackageValidityDays !== undefined &&
      row.fullYearPackageValidityDays !== null
        ? Number(row.fullYearPackageValidityDays)
        : row.full_year_package_validity_days !== undefined &&
          row.full_year_package_validity_days !== null
        ? Number(row.full_year_package_validity_days)
        : -1,
    fullYearPackagePayhereUrl:
      row.fullYearPackagePayhereUrl ?? row.full_year_package_payhere_url ?? undefined,
    fullYearPackagePayhereCode:
      row.fullYearPackagePayhereCode ?? row.full_year_package_payhere_code ?? undefined,
    isActive: Boolean(isActive),
    isPublished:
      typeof row.isPublished === 'boolean'
        ? row.isPublished
        : typeof row.is_published === 'boolean'
        ? row.is_published
        : true,
    approvalStatus,
    createdAt: row.createdAt ?? row.created_at ?? new Date().toISOString(),
    updatedAt: row.updatedAt ?? row.updated_at ?? undefined,
  };
}

export function doesStudentRowOwnOrderRow(
  studentRow: Record<string, unknown> | null | undefined,
  orderRow: Record<string, unknown>
): boolean {
  if (!studentRow || !orderRow) return false;
  const sId = String(studentRow.id || '').trim();
  const oStudentId = String(orderRow.student_id || '').trim();
  if (oStudentId && sId) {
    return oStudentId === sId;
  }
  const sUsername = String(studentRow.username || '').trim().toLowerCase();
  const oUsername = String(orderRow.assigned_username || '').trim().toLowerCase();
  const sPhone = normalizeFullPhone(String(studentRow.whatsapp || ''));
  const oPhone = normalizeFullPhone(String(orderRow.whatsapp || ''));
  return Boolean(sUsername && oUsername && sUsername === oUsername && sPhone && oPhone && sPhone === oPhone);
}

function sanitizeLecturerPublicRow(row: Record<string, unknown>) {
  return {
    id: row.id,
    fullName: row.full_name || '',
    photoUrl: row.photo_url || undefined,
    coverBannerUrl: row.cover_banner_url || undefined,
    qualification: row.qualification || undefined,
    subject: row.subject || undefined,
    batchYear: row.batch_year || undefined,
    bio: row.bio || undefined,
    commissionPercent: Number(row.commission_percent ?? 70),
    fullYearPackageEnabled: Boolean(row.full_year_package_enabled),
    fullYearPackageTitle: row.full_year_package_title || undefined,
    fullYearPackagePrice: Number(row.full_year_package_price ?? 0),
    fullYearPackageValidityDays:
      row.full_year_package_validity_days !== undefined && row.full_year_package_validity_days !== null
        ? Number(row.full_year_package_validity_days)
        : -1,
    fullYearPackagePayhereUrl: row.full_year_package_payhere_url || undefined,
    fullYearPackagePayhereCode: row.full_year_package_payhere_code || undefined,
    isActive: Boolean(row.is_active),
    isPublished: typeof row.is_published === 'boolean' ? row.is_published : undefined,
    approvalStatus: row.approval_status || 'approved',
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || undefined,
  };
}

function extractStoragePathFromPublicUrl(urlOrPath: string): string | null {
  const trimmed = String(urlOrPath || '').trim();
  if (!trimmed || trimmed.startsWith('data:')) return null;
  const match = trimmed.match(/\/storage\/v1\/object\/public\/payment-slips\/(.+)$/);
  if (match?.[1]) return decodeURIComponent(match[1].split('?')[0]);
  if (/^(live-chat|support-tickets|slips|lecturer-photos|lecturer-slips)\//.test(trimmed)) {
    return trimmed.split('?')[0];
  }
  return null;
}

function isRowExpired(row: Record<string, unknown>): 'slip' | 'rejected' | null {
  const nowMs = Date.now();
  const THREE_DAYS_MS = 3 * 86400000;
  const SEVEN_DAYS_MS = 7 * 86400000;

  if (row.status === 'rejected') {
    const baseIso = String(row.rejected_at || row.reviewed_at || row.submitted_at || '');
    const baseMs = baseIso ? new Date(baseIso).getTime() : NaN;
    if (!Number.isNaN(baseMs) && baseMs + SEVEN_DAYS_MS <= nowMs) {
      return 'rejected';
    }
  }
  if (!row.slip_url) return null;
  const delMs = row.slip_delete_at ? new Date(String(row.slip_delete_at)).getTime() : NaN;
  if (!Number.isNaN(delMs) && delMs <= nowMs) return 'slip';
  const revMs = row.reviewed_at ? new Date(String(row.reviewed_at)).getTime() : NaN;
  if (!Number.isNaN(revMs) && revMs + THREE_DAYS_MS <= nowMs) return 'slip';
  if (
    (row.status === 'approved' || row.status === 'rejected') &&
    Number.isNaN(delMs) &&
    Number.isNaN(revMs) &&
    row.approved_at
  ) {
    const appMs = new Date(String(row.approved_at)).getTime();
    if (!Number.isNaN(appMs) && appMs + THREE_DAYS_MS <= nowMs) return 'slip';
  }
  return null;
}

async function runSlipCleanupServer(env: GatewayEnv): Promise<string[]> {
  const ordersRes = await sbRest<Record<string, unknown>[]>(
    env,
    'payment_orders?select=id,status,slip_url,slip_storage_path,reviewed_at,approved_at,rejected_at,slip_delete_at,submitted_at&or=(slip_url.not.is.null,status.eq.rejected)'
  );
  const rows = Array.isArray(ordersRes.data) ? ordersRes.data : [];
  const expiredRejectedIds: string[] = [];
  const expiredSlipIds: string[] = [];
  const pathsToRemove: string[] = [];

  for (const r of rows) {
    const kind = isRowExpired(r);
    if (!kind) continue;
    const id = String(r.id || '');
    if (!id) continue;
    const storagePath =
      (typeof r.slip_storage_path === 'string' && r.slip_storage_path) ||
      (typeof r.slip_url === 'string' ? extractStoragePathFromPublicUrl(r.slip_url) : null);
    if (storagePath) pathsToRemove.push(storagePath);
    if (kind === 'rejected') expiredRejectedIds.push(id);
    else expiredSlipIds.push(id);
  }

  if (pathsToRemove.length > 0) {
    await sbStorageDelete(env, 'payment-slips', Array.from(new Set(pathsToRemove)));
  }
  if (expiredSlipIds.length > 0) {
    const inClause = expiredSlipIds.map((id) => encodeURIComponent(id)).join(',');
    await sbRest(env, `payment_orders?id=in.(${inClause})`, {
      method: 'PATCH',
      body: { slip_url: null, slip_storage_path: null },
    });
  }
  if (expiredRejectedIds.length > 0) {
    const inClause = expiredRejectedIds.map((id) => encodeURIComponent(id)).join(',');
    await sbRest(env, `payment_orders?id=in.(${inClause})`, { method: 'DELETE' });
  }
  await sbRpc(env, 'cleanup_expired_payment_slips', {}).catch(() => {});
  return Array.from(new Set([...expiredSlipIds, ...expiredRejectedIds]));
}

function getColomboDateParts(now: Date = new Date()): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  dateStr: string;
} {
  try {
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Colombo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const parts = fmt.formatToParts(now);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value || '0');
    const year = get('year');
    const month = get('month');
    const day = get('day');
    const hourRaw = get('hour');
    const hour = hourRaw === 24 ? 0 : hourRaw;
    const minute = get('minute');
    const dateStr = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return { year, month, day, hour, minute, dateStr };
  } catch {
    const shifted = new Date(now.getTime() + 5.5 * 3600 * 1000);
    const year = shifted.getUTCFullYear();
    const month = shifted.getUTCMonth() + 1;
    const day = shifted.getUTCDate();
    const hour = shifted.getUTCHours();
    const minute = shifted.getUTCMinutes();
    const dateStr = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return { year, month, day, hour, minute, dateStr };
  }
}

export function getColombo8amCycleKey(now: Date = new Date()): string {
  const p = getColomboDateParts(now);
  if (p.hour >= 8) {
    return p.dateStr;
  }
  const d = new Date(Date.UTC(p.year, p.month - 1, p.day));
  d.setUTCDate(d.getUTCDate() - 1);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate()
  ).padStart(2, '0')}`;
}

export function getColomboDateKey(now: Date = new Date()): string {
  return getColomboDateParts(now).dateStr;
}

interface DailySectionActivityData {
  date: string;
  beginner: number;
  ubtExams: number;
  ubtQuestions: number;
  questionsSolved: number;
  dictionarySearches: number;
  booksAudioVideo: number;
  total: number;
}

type StudyActivitySection =
  | 'beginner'
  | 'ubt_exam'
  | 'questions'
  | 'dictionary'
  | 'books_audio_video';

interface BeginnerChapterStepProgressData {
  visitedTabs: string[];
  completedSets: string[];
  setScores: Record<string, number>;
}

interface StudentStudyProgressData {
  ubtNewExamIds: string[];
  ubtCompletedExamIds: string[];
  ubtBatchCycle: string;
  ubtLastCompletedAt?: string;
  questionNewIds: string[];
  questionCompletedIds: string[];
  questionBatchCycle: string;
  questionLastCompletedAt?: string;
  questionCycleRecycled?: boolean;
  ubtCycleRecycled?: boolean;
  audioSearchCycle: string;
  audioSearchesToday: string[];
  usageCycle: string;
  ubtUsedTodayCount: number;
  questionsUsedTodayCount: number;
  dictSearchCycle: string;
  dictSearchesToday: string[];
  dailyActivityLog: Record<string, DailySectionActivityData>;
  beginnerCompletedChapters: Record<string, string>;
  beginnerChapterProgress: Record<string, BeginnerChapterStepProgressData>;
  beginnerUnlockedCount: number;
  beginnerNextUnlockAt?: string;
  beginnerNewlyUnlockedChapterId?: string;
  beginnerNewlyUnlockedAt?: string;
  beginnerSeenUnlockChapterId?: string;
  lecturerWatchedLessons?: Record<string, string>;
  lecturerLessonPositions?: Record<string, number>;
}

function createEmptyStudyProgress(now: Date = new Date()): StudentStudyProgressData {
  const cycle = getColombo8amCycleKey(now);
  return {
    ubtNewExamIds: [],
    ubtCompletedExamIds: [],
    ubtBatchCycle: '',
    questionNewIds: [],
    questionCompletedIds: [],
    questionBatchCycle: '',
    audioSearchCycle: cycle,
    audioSearchesToday: [],
    usageCycle: cycle,
    ubtUsedTodayCount: 0,
    questionsUsedTodayCount: 0,
    dictSearchCycle: cycle,
    dictSearchesToday: [],
    dailyActivityLog: {},
    beginnerCompletedChapters: {},
    beginnerChapterProgress: {},
    beginnerUnlockedCount: 1,
    lecturerWatchedLessons: {},
    lecturerLessonPositions: {},
  };
}

function sanitizeDailyActivityLog(raw: unknown): Record<string, DailySectionActivityData> {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k))
    .sort()
    .slice(-45);
  const out: Record<string, DailySectionActivityData> = {};
  for (const k of keys) {
    const row = obj[k];
    if (!row || typeof row !== 'object') continue;
    const item = row as Record<string, unknown>;
    const beginner = Math.max(0, Math.floor(Number(item.beginner ?? 0) || 0));
    const ubtExams = Math.max(0, Math.floor(Number(item.ubtExams ?? 0) || 0));
    const ubtQuestions = Math.max(0, Math.floor(Number(item.ubtQuestions ?? 0) || 0));
    const questionsSolved = Math.max(0, Math.floor(Number(item.questionsSolved ?? 0) || 0));
    const dictionarySearches = Math.max(0, Math.floor(Number(item.dictionarySearches ?? 0) || 0));
    const booksAudioVideo = Math.max(0, Math.floor(Number(item.booksAudioVideo ?? 0) || 0));
    out[k] = {
      date: k,
      beginner,
      ubtExams,
      ubtQuestions,
      questionsSolved,
      dictionarySearches,
      booksAudioVideo,
      total: beginner + ubtExams + questionsSolved + dictionarySearches + booksAudioVideo,
    };
  }
  return out;
}

function parseStudyProgress(raw: unknown, now: Date = new Date()): StudentStudyProgressData {
  const base = createEmptyStudyProgress(now);
  const currentCycle = getColombo8amCycleKey(now);
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  const strArr = (v: unknown) =>
    Array.isArray(v)
      ? Array.from(new Set(v.map((x) => String(x || '').trim()).filter(Boolean)))
      : [];
  const audioSearchCycle =
    typeof r.audioSearchCycle === 'string' && r.audioSearchCycle
      ? r.audioSearchCycle
      : currentCycle;
  const dictSearchCycle =
    typeof r.dictSearchCycle === 'string' && r.dictSearchCycle
      ? r.dictSearchCycle
      : currentCycle;
  const usageCycle =
    typeof r.usageCycle === 'string' && r.usageCycle
      ? r.usageCycle
      : currentCycle;
  return {
    ubtNewExamIds: strArr(r.ubtNewExamIds),
    ubtCompletedExamIds: strArr(r.ubtCompletedExamIds),
    ubtBatchCycle: typeof r.ubtBatchCycle === 'string' ? r.ubtBatchCycle : '',
    ubtLastCompletedAt:
      typeof r.ubtLastCompletedAt === 'string' ? r.ubtLastCompletedAt : undefined,
    questionNewIds: strArr(r.questionNewIds),
    questionCompletedIds: strArr(r.questionCompletedIds),
    questionBatchCycle: typeof r.questionBatchCycle === 'string' ? r.questionBatchCycle : '',
    questionLastCompletedAt:
      typeof r.questionLastCompletedAt === 'string' ? r.questionLastCompletedAt : undefined,
    questionCycleRecycled: Boolean(r.questionCycleRecycled),
    ubtCycleRecycled: Boolean(r.ubtCycleRecycled),
    audioSearchCycle,
    audioSearchesToday: strArr(r.audioSearchesToday),
    usageCycle,
    ubtUsedTodayCount: Math.max(0, Math.floor(Number(r.ubtUsedTodayCount ?? 0) || 0)),
    questionsUsedTodayCount: Math.max(0, Math.floor(Number(r.questionsUsedTodayCount ?? 0) || 0)),
    dictSearchCycle,
    dictSearchesToday: strArr(r.dictSearchesToday),
    dailyActivityLog: sanitizeDailyActivityLog(r.dailyActivityLog),
    beginnerCompletedChapters: (() => {
      const out: Record<string, string> = {};
      if (r.beginnerCompletedChapters && typeof r.beginnerCompletedChapters === 'object') {
        for (const [k, v] of Object.entries(r.beginnerCompletedChapters as Record<string, unknown>)) {
          if (/^chapter[1-5]$/.test(k) && typeof v === 'string' && !Number.isNaN(Date.parse(v))) {
            out[k] = v;
          }
        }
      }
      return out;
    })(),
    beginnerChapterProgress: (() => {
      const out: Record<string, BeginnerChapterStepProgressData> = {};
      if (r.beginnerChapterProgress && typeof r.beginnerChapterProgress === 'object') {
        for (const [k, v] of Object.entries(r.beginnerChapterProgress as Record<string, unknown>)) {
          if (!/^chapter[1-5]$/.test(k) || !v || typeof v !== 'object') continue;
          const item = v as Record<string, unknown>;
          const visitedTabs = Array.isArray(item.visitedTabs)
            ? Array.from(
                new Set(
                  item.visitedTabs
                    .map((t) => String(t || '').trim())
                    .filter((t) => /^[a-z0-9_]{1,32}$/i.test(t))
                )
              ).slice(0, 15)
            : [];
          const completedSets = Array.isArray(item.completedSets)
            ? Array.from(
                new Set(
                  item.completedSets
                    .map((s) => String(s || '').trim())
                    .filter((s) => s === 'set1' || s === 'set2' || s === 'set3')
                )
              )
            : [];
          const setScores: Record<string, number> = {};
          if (item.setScores && typeof item.setScores === 'object') {
            for (const [sk, sv] of Object.entries(item.setScores as Record<string, unknown>)) {
              if (sk === 'set1' || sk === 'set2' || sk === 'set3') {
                setScores[sk] = Math.max(0, Math.floor(Number(sv ?? 0) || 0));
              }
            }
          }
          out[k] = { visitedTabs, completedSets, setScores };
        }
      }
      return out;
    })(),
    beginnerUnlockedCount: Math.max(
      1,
      Math.min(5, Math.floor(Number(r.beginnerUnlockedCount ?? 1) || 1))
    ),
    beginnerNextUnlockAt:
      typeof r.beginnerNextUnlockAt === 'string' && !Number.isNaN(Date.parse(r.beginnerNextUnlockAt))
        ? r.beginnerNextUnlockAt
        : undefined,
    beginnerNewlyUnlockedChapterId:
      typeof r.beginnerNewlyUnlockedChapterId === 'string' &&
      /^chapter[1-5]$/.test(r.beginnerNewlyUnlockedChapterId)
        ? r.beginnerNewlyUnlockedChapterId
        : undefined,
    beginnerNewlyUnlockedAt:
      typeof r.beginnerNewlyUnlockedAt === 'string' &&
      !Number.isNaN(Date.parse(r.beginnerNewlyUnlockedAt))
        ? r.beginnerNewlyUnlockedAt
        : undefined,
    beginnerSeenUnlockChapterId:
      typeof r.beginnerSeenUnlockChapterId === 'string' &&
      /^chapter[1-5]$/.test(r.beginnerSeenUnlockChapterId)
        ? r.beginnerSeenUnlockChapterId
        : undefined,
    lecturerWatchedLessons: (() => {
      const out: Record<string, string> = {};
      if (r.lecturerWatchedLessons && typeof r.lecturerWatchedLessons === 'object') {
        for (const [k, v] of Object.entries(r.lecturerWatchedLessons as Record<string, unknown>)) {
          if (k && typeof v === 'string' && !Number.isNaN(Date.parse(v))) {
            out[k] = v;
          }
        }
      }
      return out;
    })(),
    lecturerLessonPositions: (() => {
      const out: Record<string, number> = {};
      if (r.lecturerLessonPositions && typeof r.lecturerLessonPositions === 'object') {
        for (const [k, v] of Object.entries(r.lecturerLessonPositions as Record<string, unknown>)) {
          const sec = Number(v);
          if (k && Number.isFinite(sec) && sec >= 0) {
            out[k] = Math.round(sec);
          }
        }
      }
      return out;
    })(),
  };
}

const BEGINNER_DRIP_MS = 24 * 60 * 60 * 1000;

function evaluateBeginnerChapterUnlocks(
  prog: StudentStudyProgressData,
  now: Date = new Date()
): boolean {
  let changed = false;
  if (!prog.beginnerCompletedChapters || typeof prog.beginnerCompletedChapters !== 'object') {
    prog.beginnerCompletedChapters = {};
    changed = true;
  }
  let unlocked = Math.max(1, Math.min(5, Math.floor(Number(prog.beginnerUnlockedCount ?? 1) || 1)));
  if (prog.beginnerUnlockedCount !== unlocked) {
    prog.beginnerUnlockedCount = unlocked;
    changed = true;
  }

  const nowMs = now.getTime();
  while (unlocked < 5) {
    const currentId = `chapter${unlocked}`;
    const completedIso = prog.beginnerCompletedChapters[currentId];
    if (!completedIso) {
      if (prog.beginnerNextUnlockAt) {
        prog.beginnerNextUnlockAt = undefined;
        changed = true;
      }
      break;
    }
    const completedMs = Date.parse(completedIso);
    if (Number.isNaN(completedMs)) {
      break;
    }
    const unlockAtMs = completedMs + BEGINNER_DRIP_MS;
    if (nowMs >= unlockAtMs) {
      unlocked += 1;
      const newChapterId = `chapter${unlocked}`;
      prog.beginnerUnlockedCount = unlocked;
      prog.beginnerNextUnlockAt = undefined;
      prog.beginnerNewlyUnlockedChapterId = newChapterId;
      prog.beginnerNewlyUnlockedAt = new Date(unlockAtMs).toISOString();
      if (prog.beginnerSeenUnlockChapterId === newChapterId) {
        prog.beginnerSeenUnlockChapterId = undefined;
      }
      changed = true;
    } else {
      const nextIso = new Date(unlockAtMs).toISOString();
      if (prog.beginnerNextUnlockAt !== nextIso) {
        prog.beginnerNextUnlockAt = nextIso;
        changed = true;
      }
      break;
    }
  }

  if (unlocked >= 5 && prog.beginnerNextUnlockAt) {
    prog.beginnerNextUnlockAt = undefined;
    changed = true;
  }

  return changed;
}

function ensureDailyCycleReset(
  prog: StudentStudyProgressData,
  now: Date = new Date()
): boolean {
  const currentCycle = getColombo8amCycleKey(now);
  let changed = false;

  if (prog.usageCycle !== currentCycle) {
    prog.usageCycle = currentCycle;
    if (prog.ubtUsedTodayCount !== 0) prog.ubtUsedTodayCount = 0;
    if (prog.questionsUsedTodayCount !== 0) prog.questionsUsedTodayCount = 0;
    changed = true;
  }

  if (prog.audioSearchCycle !== currentCycle) {
    prog.audioSearchCycle = currentCycle;
    if (prog.audioSearchesToday.length > 0) prog.audioSearchesToday = [];
    changed = true;
  }

  if (prog.dictSearchCycle !== currentCycle) {
    prog.dictSearchCycle = currentCycle;
    if (prog.dictSearchesToday.length > 0) prog.dictSearchesToday = [];
    changed = true;
  }

  return changed;
}

function incrementDailyActivityLog(
  prog: StudentStudyProgressData,
  section: StudyActivitySection,
  amount = 1,
  ubtQuestions = 0,
  now: Date = new Date()
): { date: string; cycleKey: string } {
  const date = getColomboDateKey(now);
  const cycleKey = getColombo8amCycleKey(now);
  const amt = Math.max(1, Math.floor(Number(amount) || 1));
  const ubtQ = Math.max(0, Math.floor(Number(ubtQuestions) || 0));

  const existing = prog.dailyActivityLog[date] || {
    date,
    beginner: 0,
    ubtExams: 0,
    ubtQuestions: 0,
    questionsSolved: 0,
    dictionarySearches: 0,
    booksAudioVideo: 0,
    total: 0,
  };

  const updated: DailySectionActivityData = {
    ...existing,
    date,
    beginner: existing.beginner + (section === 'beginner' ? amt : 0),
    ubtExams: existing.ubtExams + (section === 'ubt_exam' ? amt : 0),
    ubtQuestions: existing.ubtQuestions + (section === 'ubt_exam' ? ubtQ : 0),
    questionsSolved: existing.questionsSolved + (section === 'questions' ? amt : 0),
    dictionarySearches: existing.dictionarySearches + (section === 'dictionary' ? amt : 0),
    booksAudioVideo: existing.booksAudioVideo + (section === 'books_audio_video' ? amt : 0),
    total: 0,
  };
  updated.total =
    updated.beginner +
    updated.ubtExams +
    updated.questionsSolved +
    updated.dictionarySearches +
    updated.booksAudioVideo;

  const merged = { ...prog.dailyActivityLog, [date]: updated };
  prog.dailyActivityLog = sanitizeDailyActivityLog(merged);
  return { date, cycleKey };
}

function computeStudyStreakDays(log: Record<string, DailySectionActivityData>, now: Date = new Date()): number {
  const todayStr = getColomboDateKey(now);
  const parts = getColomboDateParts(now);
  let cursor = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));

  const todayEntry = log[todayStr];
  if (!todayEntry || todayEntry.total <= 0) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  let streak = 0;
  for (let i = 0; i < 60; i++) {
    const key = `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(
      2,
      '0'
    )}-${String(cursor.getUTCDate()).padStart(2, '0')}`;
    const entry = log[key];
    if (entry && entry.total > 0) {
      streak += 1;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getTierDailyLimits(
  tier: string,
  pkgConfigRows?: Record<string, unknown>[]
): {
  questions: number;
  ubt: number;
  dictionarySearches: number;
  audioSearches: number;
} {
  const defaults =
    tier === 'silver'
      ? { questions: 20, ubt: 2, dictionarySearches: 100, audioSearches: 30 }
      : tier === 'gold'
      ? { questions: 50, ubt: 3, dictionarySearches: 9999, audioSearches: 9999 }
      : tier === 'premium'
      ? { questions: 9999, ubt: 9999, dictionarySearches: 9999, audioSearches: 9999 }
      : { questions: 5, ubt: 1, dictionarySearches: 50, audioSearches: 10 };

  if (!Array.isArray(pkgConfigRows) || pkgConfigRows.length === 0) {
    return defaults;
  }

  const row = pkgConfigRows.find((p) => String(p.tier || '').toLowerCase() === tier);
  if (!row) return defaults;

  const numOr = (val: unknown, fallback: number): number => {
    const n = Number(val);
    if (!Number.isFinite(n) || n === 0) return fallback;
    if (n === -1 || n >= 9999) return 9999;
    return n;
  };

  const rawDict = Number(row.daily_dictionary_searches_limit);
  const dictVal =
    tier === 'free' && rawDict === 10
      ? 50
      : numOr(row.daily_dictionary_searches_limit, defaults.dictionarySearches);

  const rawUbt = Number(row.daily_ubt_exams_limit);
  const ubtVal =
    tier === 'gold' && rawUbt === 4
      ? 3
      : numOr(row.daily_ubt_exams_limit, defaults.ubt);

  return {
    questions: numOr(row.daily_questions_limit, defaults.questions),
    ubt: ubtVal,
    dictionarySearches: dictVal,
    audioSearches: numOr(row.daily_audio_searches_limit, defaults.audioSearches),
  };
}

const GATEWAY_STARTER_RANK: Record<string, number> = {
  exam_ch01_self_intro_01: 1,
  exam_ch01_self_intro_02: 2,
  exam_ch02_daily_items_01: 3,
  exam_ch02_daily_items_02: 4,
  exam_ch03_locations_01: 5,
  exam_ch03_locations_02: 6,
  exam_ch04_actions_01: 7,
  exam_ch04_actions_02: 8,
  exam_ch05_dates_days_01: 9,
  exam_ch05_dates_days_02: 10,
  exam_complex_ubt_01: 41,
  exam_complex_ubt_02: 42,
  exam_complex_ubt_03: 43,
  exam_complex_ubt_04: 44,
  exam_free_01: 51,
  exam_free_02: 52,
  exam_silver_01: 53,
  exam_gold_01: 54,
  exam_premium_master_01: 55,
};

function getExamRowSortRank(row: Record<string, unknown>): number {
  const id = String(row.id || '');
  if (GATEWAY_STARTER_RANK[id] !== undefined) return GATEWAY_STARTER_RANK[id];
  const paperMatch = id.match(/^exam_ubt_paper_(\d{1,3})$/);
  if (paperMatch) return 10 + Number(paperMatch[1]);
  const tierScore: Record<string, number> = { free: 1, all: 2, silver: 3, gold: 4, premium: 5 };
  const tierOffset = tierScore[String(row.package_tier || 'silver')] ?? 3;
  const isOmr = String(row.category || '') === 'OMR Paper';
  return (isOmr ? 900 : 100) + tierOffset * 10;
}

function sortExamRowsSimpleToComplex(rows: Record<string, unknown>[]): Record<string, unknown>[] {
  return [...rows].sort((a, b) => {
    const diff = getExamRowSortRank(a) - getExamRowSortRank(b);
    if (diff !== 0) return diff;
    return String(a.id || '').localeCompare(String(b.id || ''));
  });
}

function syncStudentStudyProgress(params: {
  progress: StudentStudyProgressData;
  tier: string;
  isActive: boolean;
  examRows: Record<string, unknown>[];
  questionRows: Record<string, unknown>[];
  pkgConfigRows?: Record<string, unknown>[];
  now?: Date;
}): { progress: StudentStudyProgressData; changed: boolean } {
  const { isActive, tier, examRows, questionRows, pkgConfigRows } = params;
  const now = params.now || new Date();
  const currentCycle = getColombo8amCycleKey(now);
  const next: StudentStudyProgressData = {
    ...params.progress,
    ubtNewExamIds: [...params.progress.ubtNewExamIds],
    ubtCompletedExamIds: [...params.progress.ubtCompletedExamIds],
    questionNewIds: [...params.progress.questionNewIds],
    questionCompletedIds: [...params.progress.questionCompletedIds],
    audioSearchesToday: [...params.progress.audioSearchesToday],
    dictSearchesToday: [...(params.progress.dictSearchesToday || [])],
    dailyActivityLog: { ...(params.progress.dailyActivityLog || {}) },
    beginnerCompletedChapters: { ...(params.progress.beginnerCompletedChapters || {}) },
    beginnerChapterProgress: { ...(params.progress.beginnerChapterProgress || {}) },
  };

  let changed = ensureDailyCycleReset(next, now);
  if (evaluateBeginnerChapterUnlocks(next, now)) {
    changed = true;
  }

  if (!isActive) {
    return { progress: next, changed };
  }

  const sortedExamRows = sortExamRowsSimpleToComplex(examRows);
  const allExamIds = sortedExamRows.map((e) => String(e.id || '').trim()).filter(Boolean);
  const ubtPoolIds = allExamIds;
  const validAllExamSet = new Set(allExamIds);

  const allQuestionIds = questionRows.map((q) => String(q.id || '').trim()).filter(Boolean);
  const validQuestionSet = new Set(allQuestionIds);

  // Prune any removed exam/question IDs cleanly
  const cleanUbtNew = next.ubtNewExamIds.filter((id) => validAllExamSet.has(id));
  const cleanUbtComp = next.ubtCompletedExamIds.filter((id) => validAllExamSet.has(id));
  if (
    cleanUbtNew.length !== next.ubtNewExamIds.length ||
    cleanUbtComp.length !== next.ubtCompletedExamIds.length
  ) {
    next.ubtNewExamIds = cleanUbtNew;
    next.ubtCompletedExamIds = cleanUbtComp;
    changed = true;
  }

  const cleanQNew = next.questionNewIds.filter((id) => validQuestionSet.has(id));
  const cleanQComp = next.questionCompletedIds.filter((id) => validQuestionSet.has(id));
  if (
    cleanQNew.length !== next.questionNewIds.length ||
    cleanQComp.length !== next.questionCompletedIds.length
  ) {
    next.questionNewIds = cleanQNew;
    next.questionCompletedIds = cleanQComp;
    changed = true;
  }

  const limits = getTierDailyLimits(tier, pkgConfigRows);

  if (tier === 'premium') {
    // Premium has unlimited access; keep all uncompleted items in New, completed in Completed
    const compExamSet = new Set(next.ubtCompletedExamIds);
    const uncompletedExams = allExamIds.filter((id) => !compExamSet.has(id));
    if (
      uncompletedExams.length !== next.ubtNewExamIds.length ||
      uncompletedExams.some((id, i) => next.ubtNewExamIds[i] !== id)
    ) {
      next.ubtNewExamIds = uncompletedExams;
      next.ubtBatchCycle = currentCycle;
      changed = true;
    }
    const compQSet = new Set(next.questionCompletedIds);
    const uncompletedQs = allQuestionIds.filter((id) => !compQSet.has(id));
    if (
      uncompletedQs.length !== next.questionNewIds.length ||
      uncompletedQs.some((id, i) => next.questionNewIds[i] !== id)
    ) {
      next.questionNewIds = uncompletedQs;
      next.questionBatchCycle = currentCycle;
      changed = true;
    }
    return { progress: next, changed };
  }

  // Strictly enforce 8:00 AM Asia/Colombo batch assignment ONLY when New section is completely empty
  if (
    next.ubtNewExamIds.length === 0 &&
    ubtPoolIds.length > 0 &&
    (!next.ubtBatchCycle || currentCycle > next.ubtBatchCycle)
  ) {
    const compSet = new Set(next.ubtCompletedExamIds);
    const uncompleted = ubtPoolIds.filter((id) => !compSet.has(id));
    const batch: string[] = [];

    if (uncompleted.length >= limits.ubt) {
      batch.push(...uncompleted.slice(0, limits.ubt));
    } else {
      batch.push(...uncompleted);
      const needed = limits.ubt - batch.length;
      const pickedSet = new Set(batch);
      const recycleCandidates = shuffleArray(
        ubtPoolIds.filter((id) => !pickedSet.has(id))
      );
      const recycled = recycleCandidates.slice(0, needed);
      if (recycled.length > 0) {
        next.ubtCycleRecycled = true;
        const recycledSet = new Set(recycled);
        next.ubtCompletedExamIds = next.ubtCompletedExamIds.filter((id) => !recycledSet.has(id));
        batch.push(...recycled);
      }
    }

    next.ubtNewExamIds = batch;
    next.ubtBatchCycle = currentCycle;
    changed = true;
  }

  if (
    next.questionNewIds.length === 0 &&
    allQuestionIds.length > 0 &&
    (!next.questionBatchCycle || currentCycle > next.questionBatchCycle)
  ) {
    const compSet = new Set(next.questionCompletedIds);
    const uncompleted = allQuestionIds.filter((id) => !compSet.has(id));
    const batch: string[] = [];

    if (uncompleted.length >= limits.questions) {
      // Pick in bank order so new learners progress sequentially through chapters/questions
      batch.push(...uncompleted.slice(0, limits.questions));
    } else {
      batch.push(...uncompleted);
      const needed = limits.questions - batch.length;
      const pickedSet = new Set(batch);
      // Randomly interspersed ("අතරින් පතරින්") recycling once bank is exhausted
      const recycleCandidates = shuffleArray(
        allQuestionIds.filter((id) => !pickedSet.has(id))
      );
      const recycled = recycleCandidates.slice(0, needed);
      if (recycled.length > 0) {
        next.questionCycleRecycled = true;
        const recycledSet = new Set(recycled);
        next.questionCompletedIds = next.questionCompletedIds.filter((id) => !recycledSet.has(id));
        batch.push(...recycled);
      }
    }

    next.questionNewIds = batch;
    next.questionBatchCycle = currentCycle;
    changed = true;
  }

  return { progress: next, changed };
}

async function loadNotificationJsonStore<T>(
  env: GatewayEnv,
  rowId: string,
  fallback: T
): Promise<T> {
  const res = await sbRest<Record<string, unknown>[]>(
    env,
    `notification_ads?select=message&id=eq.${encodeURIComponent(rowId)}&limit=1`
  );
  const raw = res.ok && Array.isArray(res.data) ? res.data[0]?.message : null;
  if (typeof raw === 'string' && raw.trim()) {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

async function saveNotificationJsonStore(
  env: GatewayEnv,
  rowId: string,
  title: string,
  value: unknown
): Promise<{ ok: boolean; error?: string }> {
  const payloadStr = JSON.stringify(value);
  let res = await sbRest(env, 'notification_ads', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=representation',
    body: {
      id: rowId,
      title,
      message: payloadStr,
      image_url: null,
      action_text: null,
      action_url: null,
      target_placement: 'home',
      type: 'info',
      is_active: false,
    },
  });
  if (!res.ok) {
    res = await sbRest(env, 'notification_ads', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=representation',
      body: {
        id: rowId,
        title,
        message: payloadStr,
        image_url: null,
        action_text: null,
        action_url: null,
        target_placement: 'all',
        type: 'info',
        is_active: false,
      },
    });
  }
  return { ok: res.ok, error: res.error };
}

async function loadStudentProgressMap(
  env: GatewayEnv
): Promise<Record<string, StudentStudyProgressData>> {
  return loadNotificationJsonStore<Record<string, StudentStudyProgressData>>(
    env,
    'eps_student_study_progress_store',
    {}
  );
}

async function saveStudentProgressRecord(
  env: GatewayEnv,
  studentId: string,
  progress: StudentStudyProgressData,
  activityDelta?: {
    date: string;
    cycleKey: string;
    section: StudyActivitySection;
    amount: number;
    ubtQuestions?: number;
  }
): Promise<void> {
  const streakDays = computeStudyStreakDays(progress.dailyActivityLog || {});

  const patchRes = await sbRest(env, `students?id=eq.${encodeURIComponent(studentId)}`, {
    method: 'PATCH',
    body: { study_progress: progress },
  }).catch(() => ({ ok: false }));

  // Best-effort sync of optional analytics & daily cycle columns when SQL migration has been run
  await sbRest(env, `students?id=eq.${encodeURIComponent(studentId)}`, {
    method: 'PATCH',
    body: {
      daily_usage_cycle: progress.usageCycle,
      daily_questions_solved_today: progress.questionsUsedTodayCount,
      daily_ubt_exams_today: progress.ubtUsedTodayCount,
      daily_dictionary_searches_today: progress.dictSearchesToday.length,
      daily_audio_searches_today: progress.audioSearchesToday.length,
      daily_activity_log: progress.dailyActivityLog,
      study_streak_days: streakDays,
    },
  }).catch(() => {});

  if (activityDelta) {
    await sbRpc(env, 'record_student_section_activity', {
      p_student_id: studentId,
      p_activity_date: activityDelta.date,
      p_cycle_key: activityDelta.cycleKey,
      p_section: activityDelta.section,
      p_amount: activityDelta.amount,
      p_ubt_questions: activityDelta.ubtQuestions ?? 0,
    }).catch(() => {});
  }

  // Always update reliable fallback store so bootstrap never misses state even without SQL column
  const map = await loadStudentProgressMap(env);
  map[studentId] = progress;
  await saveNotificationJsonStore(
    env,
    'eps_student_study_progress_store',
    'EPS Student Study Progress Store',
    map
  );
  void patchRes;
}

type StudentWhatsappSentMapEntry = {
  sentAt: string | null;
  sentBy: string | null;
  updatedAt?: string;
};

async function loadStudentWhatsappSentMap(
  env: GatewayEnv
): Promise<Record<string, StudentWhatsappSentMapEntry>> {
  return loadNotificationJsonStore<Record<string, StudentWhatsappSentMapEntry>>(
    env,
    'eps_student_whatsapp_sent_store',
    {}
  );
}

async function persistStudentWhatsappSentState(
  env: GatewayEnv,
  targetId: string,
  sent: boolean,
  nowIso: string | null,
  sentBy: string | null
): Promise<{ ok: boolean; studentColumnUpdated: boolean; storeUpdated: boolean; error?: string }> {
  const stuPatchRes = await sbRest<Record<string, unknown>[]>(
    env,
    `students?id=eq.${encodeURIComponent(targetId)}`,
    {
      method: 'PATCH',
      prefer: 'return=representation',
      body: {
        whatsapp_sent_at: nowIso,
        whatsapp_sent_by: sentBy,
      },
    }
  );
  const studentColumnUpdated = Boolean(
    stuPatchRes.ok && Array.isArray(stuPatchRes.data) && stuPatchRes.data.length > 0
  );

  const map = await loadStudentWhatsappSentMap(env);
  if (sent && nowIso) {
    map[targetId] = {
      sentAt: nowIso,
      sentBy: sentBy || 'admin',
      updatedAt: new Date().toISOString(),
    };
  } else if (studentColumnUpdated) {
    delete map[targetId];
  } else {
    map[targetId] = {
      sentAt: null,
      sentBy: null,
      updatedAt: new Date().toISOString(),
    };
  }

  const storeRes = await saveNotificationJsonStore(
    env,
    'eps_student_whatsapp_sent_store',
    'EPS Student WhatsApp Sent Store',
    map
  );

  return {
    ok: studentColumnUpdated || storeRes.ok,
    studentColumnUpdated,
    storeUpdated: storeRes.ok,
    error: !studentColumnUpdated && !storeRes.ok ? stuPatchRes.error || storeRes.error : undefined,
  };
}

function normalizeStudentRowForClient(row: Record<string, unknown>): Record<string, unknown> {
  const pkgValid = String(row.package_valid_until || 'pending');
  const pkgTier = String(row.package_tier || 'free').toLowerCase();
  const approvalStatus =
    row.approval_status === 'pending' || row.approval_status === 'rejected' || row.approval_status === 'approved'
      ? row.approval_status
      : pkgValid === 'pending'
      ? 'pending'
      : 'approved';
  const rawIsActive =
    typeof row.is_active === 'boolean'
      ? row.is_active
      : approvalStatus === 'approved' && pkgValid !== 'pending';
  const isActive = Boolean(rawIsActive && approvalStatus === 'approved');

  const today = new Date().toISOString().split('T')[0];
  let finalTier = pkgTier;
  let finalValid = pkgValid;
  let expired = false;

  if (row.role !== 'admin') {
    if (pkgTier === 'free') {
      if (pkgValid === 'unlimited') finalValid = 'free';
    } else if (pkgValid !== 'pending' && pkgValid !== 'expired') {
      let concreteValid = pkgValid;
      if (pkgValid === 'unlimited' || !/^\d{4}-\d{2}-\d{2}$/.test(pkgValid)) {
        const anchorRaw = String(row.activated_at || row.registered_at || row.created_at || '');
        const anchorDate =
          anchorRaw && !Number.isNaN(Date.parse(anchorRaw))
            ? new Date(anchorRaw).toISOString().split('T')[0]
            : today;
        const defaultDays = pkgTier === 'silver' ? 30 : pkgTier === 'gold' ? 180 : 730;
        const anchorMs = Date.parse(`${anchorDate}T00:00:00.000Z`);
        concreteValid = new Date((Number.isNaN(anchorMs) ? Date.now() : anchorMs) + defaultDays * 86400000)
          .toISOString()
          .split('T')[0];
      }
      finalValid = concreteValid;
      if (concreteValid < today) {
        finalTier = 'free';
        finalValid = 'expired';
        expired = true;
      }
    }
  }

  return {
    ...row,
    package_tier: finalTier,
    package_valid_until: finalValid,
    is_active: isActive,
    approval_status: approvalStatus,
    registered_at: row.registered_at || row.created_at || row.activated_at || undefined,
    __expired: expired,
  };
}

// ==================== EGRESS-SAFE IN-MEMORY CACHES ====================

const PUBLIC_CATALOG_TTL_MS = 5 * 60 * 1000; // 5 minutes
const HEAVY_DATA_TTL_MS = 10 * 60 * 1000; // 10 minutes

interface TimedCacheEntry<T> {
  value: T;
  expiresAt: number;
}

interface PublicCatalogSnapshot {
  packages: Record<string, unknown>[];
  studyResources: Record<string, unknown>[];
  videoPackages: Record<string, unknown>[];
  examHeaders: Record<string, unknown>[];
  dictionaryCategories: Record<string, unknown>[];
  bannerAds: Record<string, unknown>[];
  popupAds: Record<string, unknown>[];
  publicNotifAds: Record<string, unknown>[];
  bankSettings: Record<string, unknown> | null;
  bankAccounts: Record<string, unknown>[];
  paymentQrMethods: Record<string, unknown>[];
  paymentMethodsVisibility: { payhere: boolean; bank: boolean; qr: boolean };
  payherePaymentLinks: Record<string, unknown>[];
  legalPolicies: Record<string, unknown>[];
  publicReviews: Record<string, unknown>[];
  publicLecturers: Record<string, unknown>[];
  lecturerCourses: Record<string, unknown>[];
  lecturerModules: Record<string, unknown>[];
  lecturerLessons: Record<string, unknown>[];
  lecturerPayoutSettings: Record<string, unknown> | null;
  questionsCount: number;
  dictionaryCount: number;
  capabilities: {
    hasDedicatedResourceTable: boolean;
    hasResourceCategoryColumn: boolean;
    hasDedicatedVideoTable: boolean;
    hasDedicatedPayHereTable: boolean;
    hasDedicatedLegalTable: boolean;
    hasDedicatedLecturerTables: boolean;
  };
}

let publicCatalogCache: TimedCacheEntry<PublicCatalogSnapshot> | null = null;
let examsFullCache: TimedCacheEntry<Record<string, unknown>[]> | null = null;
let questionsCache: TimedCacheEntry<Record<string, unknown>[]> | null = null;
let dictionaryCache: TimedCacheEntry<Record<string, unknown>[]> | null = null;
const singleExamCache = new Map<string, TimedCacheEntry<Record<string, unknown>>>();

function invalidateGatewayCaches(scope: 'all' | 'catalog' | 'exams' | 'questions' | 'dictionary' = 'all') {
  if (scope === 'all' || scope === 'catalog') publicCatalogCache = null;
  if (scope === 'all' || scope === 'exams') {
    examsFullCache = null;
    singleExamCache.clear();
  }
  if (scope === 'all' || scope === 'questions') questionsCache = null;
  if (scope === 'all' || scope === 'dictionary') dictionaryCache = null;
}

async function sbRestCount(env: GatewayEnv, table: string): Promise<number> {
  const { sbUrl, sbKey } = getSupabaseConfig(env);
  if (!sbUrl || !sbKey) return 0;
  try {
    const res = await fetch(`${sbUrl}/rest/v1/${table}?select=id`, {
      method: 'HEAD',
      headers: {
        apikey: sbKey,
        Authorization: `Bearer ${sbKey}`,
        Prefer: 'count=exact',
        Range: '0-0',
      },
    });
    const range = res.headers.get('content-range') || '';
    const match = range.match(/\/(\d+)$/);
    return match?.[1] ? Number(match[1]) : 0;
  } catch {
    return 0;
  }
}

function stripHeavyExamRow(row: Record<string, unknown>): Record<string, unknown> {
  const rawQs = Array.isArray(row.questions) ? row.questions : [];
  const isOmr =
    String(row.category || '') === 'OMR Paper' ||
    rawQs.some((q) => q && typeof q === 'object' && (q as Record<string, unknown>).__omrMeta === true);
  if (isOmr) {
    return row;
  }
  const { questions: _omitted, ...header } = row;
  return {
    ...header,
    question_count: typeof row.question_count === 'number' ? row.question_count : rawQs.length,
    questions: [],
  };
}

async function getCachedPublicCatalog(env: GatewayEnv): Promise<PublicCatalogSnapshot> {
  const now = Date.now();
  if (publicCatalogCache && publicCatalogCache.expiresAt > now) {
    return publicCatalogCache.value;
  }

  const [
    pkgRes,
    resourceTableRes,
    videoTableRes,
    examsMetaRes,
    omrExamsRes,
    dictCatsRes,
    bannersRes,
    popupsRes,
    notifsRes,
    bankRes,
    bankAccountsRes,
    qrMethodsRes,
    payhereLinksRes,
    legalTableRes,
    reviewsRes,
    lecturersRes,
    lecturerCoursesRes,
    lecturerModulesRes,
    lecturerLessonsRes,
    lecturerSettingsRes,
    questionsCount,
    dictionaryCount,
  ] = await Promise.all([
    sbRest<Record<string, unknown>[]>(env, 'package_configs?select=*'),
    sbRest<Record<string, unknown>[]>(env, 'study_resources?select=*&order=created_at.desc'),
    sbRest<Record<string, unknown>[]>(env, 'video_packages?select=*&order=created_at.desc'),
    // Lightweight exam headers using ONLY real ubt_exams columns (excludes heavy `questions` JSON arrays)
    sbRest<Record<string, unknown>[]>(
      env,
      'ubt_exams?select=id,title,sinhala_title,description,duration_minutes,total_marks,package_tier,is_free_on_homepage,category'
    ).catch(() => ({ ok: false, data: [] as Record<string, unknown>[] })),
    // Lightweight OMR metadata rows only (each holds just a tiny __omrMeta object in `questions`)
    sbRest<Record<string, unknown>[]>(
      env,
      `ubt_exams?select=id,title,sinhala_title,description,duration_minutes,total_marks,package_tier,is_free_on_homepage,category,questions&category=eq.${encodeURIComponent('OMR Paper')}`
    ).catch(() => ({ ok: false, data: [] as Record<string, unknown>[] })),
    sbRest<Record<string, unknown>[]>(env, 'dictionary_categories?select=name'),
    sbRest<Record<string, unknown>[]>(env, 'banner_ads?select=*&order=sort_order.asc'),
    sbRest<Record<string, unknown>[]>(env, 'popup_ads?select=*'),
    // Exclude ALL internal JSON store blobs (email store, lecturer store, progress store, WA sent store, dict usage, tickets)
    sbRest<Record<string, unknown>[]>(
      env,
      'notification_ads?select=*&id=not.in.(dict_trending_counts,eps_dict_device_usage,eps_student_study_progress_store,eps_student_whatsapp_sent_store,eps_admin_email_store,eps_lecturer_portal_store)&id=not.like.ticket_*'
    ),
    sbRest<Record<string, unknown>[]>(env, 'bank_settings?select=*&id=eq.default&limit=1'),
    sbRest<Record<string, unknown>[]>(env, 'bank_accounts?select=*&order=sort_order.asc'),
    sbRest<Record<string, unknown>[]>(env, 'payment_qr_methods?select=*&order=sort_order.asc'),
    sbRest<Record<string, unknown>[]>(env, 'payhere_payment_links?select=*&order=sort_order.asc'),
    sbRest<Record<string, unknown>[]>(env, 'legal_policies?select=*'),
    sbRest<Record<string, unknown>[]>(
      env,
      'student_reviews?select=*&is_visible=neq.false&order=date.desc&limit=80'
    ),
    sbRest<Record<string, unknown>[]>(env, 'lecturers?select=*&order=created_at.desc'),
    sbRest<Record<string, unknown>[]>(env, 'lecturer_courses?select=*&order=created_at.desc'),
    sbRest<Record<string, unknown>[]>(
      env,
      'lecturer_course_modules?select=*&order=module_number.asc'
    ).catch(() => ({ ok: false, data: [] as Record<string, unknown>[] })),
    sbRest<Record<string, unknown>[]>(
      env,
      'lecturer_course_lessons?select=*&order=lesson_number.asc'
    ),
    sbRest<Record<string, unknown>[]>(
      env,
      'lecturer_payout_settings?select=*&id=eq.default&limit=1'
    ),
    sbRestCount(env, 'questions'),
    sbRestCount(env, 'dictionary_words'),
  ]);

  const rawNotifs = Array.isArray(notifsRes.data) ? notifsRes.data : [];
  const publicNotifAds = rawNotifs.filter((row) => {
    const rid = String(row.id || '');
    if (
      rid === 'eps_student_study_progress_store' ||
      rid === 'eps_student_whatsapp_sent_store' ||
      rid === 'eps_admin_email_store' ||
      rid === 'eps_lecturer_portal_store' ||
      rid === 'dict_trending_counts' ||
      rid === 'eps_dict_device_usage' ||
      rid.startsWith('ticket_')
    ) {
      return false;
    }
    return true;
  });

  let paymentMethodsVisibility: { payhere: boolean; bank: boolean; qr: boolean } = {
    payhere: true,
    bank: true,
    qr: true,
  };
  const visibilityStoreRow = publicNotifAds.find(
    (r) => String(r.id || '') === 'eps_payment_methods_visibility_store'
  );
  if (visibilityStoreRow && typeof visibilityStoreRow.message === 'string') {
    try {
      const parsedVis = JSON.parse(visibilityStoreRow.message) as Partial<{
        payhere: boolean;
        bank: boolean;
        qr: boolean;
      }>;
      if (parsedVis && typeof parsedVis === 'object') {
        const candidate = {
          payhere: parsedVis.payhere !== false,
          bank: parsedVis.bank !== false,
          qr: parsedVis.qr !== false,
        };
        if (candidate.payhere || candidate.bank || candidate.qr) {
          paymentMethodsVisibility = candidate;
        }
      }
    } catch {}
  }

  let examRowsRaw: Record<string, unknown>[] = [];
  if (examsMetaRes.ok && Array.isArray(examsMetaRes.data)) {
    const omrById = new Map<string, Record<string, unknown>>();
    if (omrExamsRes.ok && Array.isArray(omrExamsRes.data)) {
      for (const omrRow of omrExamsRes.data) {
        const oid = String(omrRow?.id || '').trim();
        if (oid) omrById.set(oid, omrRow);
      }
    }
    const seenExamIds = new Set<string>();
    for (const row of examsMetaRes.data) {
      const rid = String(row?.id || '').trim();
      if (!rid || seenExamIds.has(rid)) continue;
      seenExamIds.add(rid);
      examRowsRaw.push(omrById.get(rid) || row);
    }
    for (const [oid, omrRow] of omrById.entries()) {
      if (!seenExamIds.has(oid)) {
        seenExamIds.add(oid);
        examRowsRaw.push(omrRow);
      }
    }
  } else {
    // Safety fallback: never silently drop remote Supabase exams if header select fails
    examRowsRaw = await getCachedExamsFull(env);
  }
  const examHeaders = sortExamRowsSimpleToComplex(examRowsRaw).map(stripHeavyExamRow);

  const publicLecturers = Array.isArray(lecturersRes.data)
    ? lecturersRes.data.map((row) => sanitizeLecturerPublicRow(row))
    : [];

  const snapshot: PublicCatalogSnapshot = {
    packages: Array.isArray(pkgRes.data) ? pkgRes.data : [],
    studyResources: Array.isArray(resourceTableRes.data) ? resourceTableRes.data : [],
    videoPackages: Array.isArray(videoTableRes.data) ? videoTableRes.data : [],
    examHeaders,
    dictionaryCategories: Array.isArray(dictCatsRes.data) ? dictCatsRes.data : [],
    bannerAds: Array.isArray(bannersRes.data) ? bannersRes.data : [],
    popupAds: Array.isArray(popupsRes.data) ? popupsRes.data : [],
    publicNotifAds,
    bankSettings: Array.isArray(bankRes.data) ? bankRes.data[0] || null : null,
    bankAccounts: Array.isArray(bankAccountsRes.data) ? bankAccountsRes.data : [],
    paymentQrMethods: Array.isArray(qrMethodsRes.data) ? qrMethodsRes.data : [],
    paymentMethodsVisibility,
    payherePaymentLinks: Array.isArray(payhereLinksRes.data) ? payhereLinksRes.data : [],
    legalPolicies: Array.isArray(legalTableRes.data) ? legalTableRes.data : [],
    publicReviews: Array.isArray(reviewsRes.data) ? reviewsRes.data : [],
    publicLecturers,
    lecturerCourses: Array.isArray(lecturerCoursesRes.data) ? lecturerCoursesRes.data : [],
    lecturerModules:
      lecturerModulesRes?.ok && Array.isArray(lecturerModulesRes.data)
        ? lecturerModulesRes.data
        : [],
    lecturerLessons: Array.isArray(lecturerLessonsRes.data) ? lecturerLessonsRes.data : [],
    lecturerPayoutSettings: Array.isArray(lecturerSettingsRes.data)
      ? lecturerSettingsRes.data[0] || null
      : null,
    questionsCount,
    dictionaryCount,
    capabilities: {
      hasDedicatedResourceTable: resourceTableRes.ok,
      hasResourceCategoryColumn: Boolean(
        resourceTableRes.ok &&
          Array.isArray(resourceTableRes.data) &&
          resourceTableRes.data[0] &&
          Object.prototype.hasOwnProperty.call(resourceTableRes.data[0], 'category')
      ),
      hasDedicatedVideoTable: videoTableRes.ok,
      hasDedicatedPayHereTable: payhereLinksRes.ok,
      hasDedicatedLegalTable: legalTableRes.ok,
      hasDedicatedLecturerTables: lecturersRes.ok && lecturerCoursesRes.ok,
    },
  };

  publicCatalogCache = { value: snapshot, expiresAt: now + PUBLIC_CATALOG_TTL_MS };
  return snapshot;
}

async function getCachedQuestions(env: GatewayEnv): Promise<Record<string, unknown>[]> {
  const now = Date.now();
  if (questionsCache && questionsCache.expiresAt > now) {
    return questionsCache.value;
  }
  const res = await sbRestPaginated<Record<string, unknown>>(env, 'questions', 'id.asc');
  const rows = res.ok && Array.isArray(res.data) ? res.data : [];
  if (res.ok) {
    questionsCache = { value: rows, expiresAt: now + HEAVY_DATA_TTL_MS };
  }
  return rows;
}

async function getCachedDictionaryWords(env: GatewayEnv): Promise<Record<string, unknown>[]> {
  const now = Date.now();
  if (dictionaryCache && dictionaryCache.expiresAt > now) {
    return dictionaryCache.value;
  }
  const res = await sbRestPaginated<Record<string, unknown>>(env, 'dictionary_words', 'id.asc');
  const rows = res.ok && Array.isArray(res.data) ? res.data : [];
  if (res.ok) {
    dictionaryCache = { value: rows, expiresAt: now + HEAVY_DATA_TTL_MS };
  }
  return rows;
}

async function getCachedExamsFull(env: GatewayEnv): Promise<Record<string, unknown>[]> {
  const now = Date.now();
  if (examsFullCache && examsFullCache.expiresAt > now) {
    return examsFullCache.value;
  }
  const res = await sbRest<Record<string, unknown>[]>(env, 'ubt_exams?select=*');
  const rows = res.ok && Array.isArray(res.data) ? sortExamRowsSimpleToComplex(res.data) : [];
  if (res.ok) {
    examsFullCache = { value: rows, expiresAt: now + HEAVY_DATA_TTL_MS };
  }
  return rows;
}

// ==================== SLIM BOOTSTRAP HANDLER (EGRESS-SAFE) ====================

export async function handleGatewayBootstrap(
  env: GatewayEnv,
  claims: GatewayClaims | null
): Promise<{ status: number; body: Record<string, unknown> }> {
  const isAdmin = claims?.role === 'admin';
  const studentId = claims?.role === 'student' ? claims.userId || '' : '';
  const lecturerId = claims?.lecturerId || '';
  const { sbUrl, sbKey } = getSupabaseConfig(env);

  if (!sbUrl || !sbKey) {
    return {
      status: 200,
      body: {
        ok: true,
        databaseConfigured: false,
        session: claims
          ? {
              role: claims.role,
              userId: claims.userId || null,
              username: claims.username || null,
              hasAdminPaymentSession: Boolean(claims.adminPaymentToken),
              lecturerId: claims.lecturerId || null,
              hasPublisherSession: Boolean(claims.publisherToken),
            }
          : {
              role: 'guest',
              userId: null,
              username: null,
              hasAdminPaymentSession: false,
              lecturerId: null,
              hasPublisherSession: false,
            },
        capabilities: {
          databaseConfigured: false,
          hasDedicatedResourceTable: false,
          hasResourceCategoryColumn: false,
          hasDedicatedVideoTable: false,
          hasDedicatedPayHereTable: false,
          hasDedicatedLegalTable: false,
          hasDedicatedTicketTable: false,
          hasDedicatedLecturerTables: false,
          hasStudentsVideoColumn: false,
        },
        data: {},
      },
    };
  }

  // 1) Shared 5-min cached public catalog (ZERO heavy tables: no questions, no dictionary_words, no exam question blobs, no private blobs!)
  const [
    catalog,
    selfStudentRes,
    lecturerLessonProgressRes,
    lecturerCartRes,
    selfLecturerSalesRes,
  ] = await Promise.all([
    getCachedPublicCatalog(env),
    studentId
      ? sbRest<Record<string, unknown>[]>(
          env,
          `students?select=*&id=eq.${encodeURIComponent(studentId)}&limit=1`
        )
      : Promise.resolve(null),
    studentId
      ? sbRest<Record<string, unknown>[]>(
          env,
          `lecturer_lesson_progress?select=*&student_id=eq.${encodeURIComponent(studentId)}`
        ).catch(() => ({ ok: false, data: [] as Record<string, unknown>[] }))
      : Promise.resolve(null),
    studentId
      ? sbRest<Record<string, unknown>[]>(
          env,
          `lecturer_video_cart_items?select=*&student_id=eq.${encodeURIComponent(studentId)}&order=created_at.desc`
        ).catch(() => ({ ok: false, data: [] as Record<string, unknown>[] }))
      : Promise.resolve(null),
    studentId
      ? sbRest<Record<string, unknown>[]>(
          env,
          `lecturer_sales?select=*&student_user_id=eq.${encodeURIComponent(studentId)}&order=purchased_at.desc`
        ).catch(() => ({ ok: false, data: [] as Record<string, unknown>[] }))
      : Promise.resolve(null),
  ]);

  let selfStudent: Record<string, unknown> | null = null;
  if (selfStudentRes?.ok && Array.isArray(selfStudentRes.data) && selfStudentRes.data[0]) {
    const normalized = normalizeStudentRowForClient(selfStudentRes.data[0]);
    if (normalized.__expired) {
      await sbRest(env, `students?id=eq.${encodeURIComponent(studentId)}`, {
        method: 'PATCH',
        body: { package_tier: 'free', package_valid_until: 'expired' },
      }).catch(() => {});
    }
    delete normalized.__expired;

    const fallbackProgressMap = normalized.study_progress
      ? null
      : await loadStudentProgressMap(env);
    const rawProgress =
      normalized.study_progress || (fallbackProgressMap ? fallbackProgressMap[studentId] : null);
    const parsedProg = parseStudyProgress(rawProgress);

    // Lightweight daily cycle & chapter unlock check WITHOUT downloading giant `questions` table
    let progChanged = ensureDailyCycleReset(parsedProg, new Date());
    if (evaluateBeginnerChapterUnlocks(parsedProg, new Date())) {
      progChanged = true;
    }

    if (
      Number(normalized.daily_questions_solved_today ?? 0) !== parsedProg.questionsUsedTodayCount &&
      parsedProg.usageCycle === getColombo8amCycleKey()
    ) {
      normalized.daily_questions_solved_today = parsedProg.questionsUsedTodayCount;
      await sbRest(env, `students?id=eq.${encodeURIComponent(studentId)}`, {
        method: 'PATCH',
        body: { daily_questions_solved_today: parsedProg.questionsUsedTodayCount },
      }).catch(() => {});
    }

    if (progChanged || !rawProgress) {
      await saveStudentProgressRecord(env, studentId, parsedProg);
    }
    normalized.study_progress = parsedProg;
    selfStudent = normalized;
  }

  return {
    status: 200,
    body: {
      ok: true,
      session: claims
        ? {
            role: claims.role,
            userId: claims.userId || null,
            username: claims.username || null,
            hasAdminPaymentSession: Boolean(claims.adminPaymentToken),
            lecturerId: claims.lecturerId || null,
            hasPublisherSession: Boolean(claims.publisherToken),
          }
        : {
            role: 'guest',
            userId: null,
            username: null,
            hasAdminPaymentSession: false,
            lecturerId: null,
            hasPublisherSession: false,
          },
      capabilities: {
        ...catalog.capabilities,
        hasDedicatedTicketTable: isAdmin ? true : false,
        hasStudentsVideoColumn: Boolean(
          selfStudent && Object.prototype.hasOwnProperty.call(selfStudent, 'video_package_active')
        ),
        egressOptimized: true,
      },
      data: {
        packages: catalog.packages,
        studyResources: catalog.studyResources,
        videoPackages: catalog.videoPackages,
        exams: catalog.examHeaders,
        // Heavy arrays omitted from initial bootstrap — fetched lazily per section!
        questionsCount: catalog.questionsCount,
        dictionaryCount: catalog.dictionaryCount,
        dictionaryCategories: catalog.dictionaryCategories,
        bannerAds: catalog.bannerAds,
        popupAds: catalog.popupAds,
        notificationAds: catalog.publicNotifAds,
        bankSettings: catalog.bankSettings,
        bankAccounts: catalog.bankAccounts,
        paymentQrMethods: catalog.paymentQrMethods,
        paymentMethodsVisibility: catalog.paymentMethodsVisibility,
        payherePaymentLinks: catalog.payherePaymentLinks,
        legalPolicies: catalog.legalPolicies,
        reviews: catalog.publicReviews,
        lecturers: catalog.publicLecturers,
        lecturerCourses: catalog.lecturerCourses,
        lecturerModules: catalog.lecturerModules,
        lecturerLessons: catalog.lecturerLessons,
        lecturerLessonProgress:
          lecturerLessonProgressRes?.ok && Array.isArray(lecturerLessonProgressRes.data)
            ? lecturerLessonProgressRes.data
            : [],
        lecturerVideoCart:
          lecturerCartRes?.ok && Array.isArray(lecturerCartRes.data)
            ? lecturerCartRes.data
            : [],
        lecturerPayoutSettings: catalog.lecturerPayoutSettings,
        lecturerSales:
          selfLecturerSalesRes?.ok && Array.isArray(selfLecturerSalesRes.data)
            ? selfLecturerSalesRes.data
            : [],
        lecturerWithdrawals: [],
        lecturerNotifications: [],
        fallbackLecturerStore: null,
        selfStudent,
        // Role-specific heavy datasets (orders, students, attempts, tickets, payhere logs) load on-demand!
        examAttempts: [],
        orders: [],
        students: [],
        supportTickets: [],
        payhereNotifications: [],
      },
    },
  };
}

// ==================== MAIN GATEWAY RPC/ACTION HANDLER ====================

export async function handleGatewayAction(
  body: Record<string, unknown>,
  env: GatewayEnv,
  claims: GatewayClaims | null,
  isHttps: boolean,
  isCrossSiteIframe = false
): Promise<{ status: number; body: Record<string, unknown>; setCookie?: string; setCookies?: string[] }> {
  const action = String(body.action || '').trim();
  const payload =
    body.payload && typeof body.payload === 'object'
      ? (body.payload as Record<string, unknown>)
      : {};

  if (!action) {
    return { status: 400, body: { ok: false, error: 'Missing gateway action' } };
  }

  // Auto-invalidate server-side egress caches on any mutating admin/write action
  if (
    action.startsWith('admin_') &&
    !action.startsWith('admin_email_overview') &&
    !action.startsWith('admin_email_verify') &&
    !action.startsWith('admin_list_')
  ) {
    invalidateGatewayCaches('all');
  }

  const issueUpdatedSession = async (nextPartial: Partial<GatewayClaims>) => {
    const nextClaims: Omit<GatewayClaims, 'exp'> = {
      role: nextPartial.role ?? claims?.role ?? 'guest',
      userId: 'userId' in nextPartial ? nextPartial.userId : claims?.userId,
      username: 'username' in nextPartial ? nextPartial.username : claims?.username,
      adminPaymentToken:
        'adminPaymentToken' in nextPartial
          ? nextPartial.adminPaymentToken
          : claims?.adminPaymentToken,
      publisherToken:
        'publisherToken' in nextPartial
          ? nextPartial.publisherToken
          : claims?.publisherToken,
      lecturerId:
        'lecturerId' in nextPartial ? nextPartial.lecturerId : claims?.lecturerId,
    };
    if (
      nextClaims.role === 'guest' &&
      !nextClaims.publisherToken &&
      !nextClaims.lecturerId
    ) {
      const clearHeaders = buildAllSessionClearCookieHeaders(isHttps);
      return {
        gatewayToken: null,
        setCookie: clearHeaders[clearHeaders.length - 1],
        setCookies: clearHeaders,
      };
    }
    const token = await signGatewayToken(nextClaims, env);
    const singleCookie = buildSessionSetCookieHeader(token, isHttps, isCrossSiteIframe);
    return {
      gatewayToken: token,
      setCookie: singleCookie,
      setCookies: [singleCookie],
    };
  };

  const requireAdmin = () => {
    if (claims?.role !== 'admin') {
      return {
        status: 403,
        body: { ok: false, error: 'Administrator authentication required.' },
      };
    }
    return null;
  };

  const requireStudentOrAdmin = () => {
    if (!claims || (claims.role !== 'student' && claims.role !== 'admin')) {
      return {
        status: 401,
        body: { ok: false, error: 'Please sign in to continue.' },
      };
    }
    return null;
  };

  const requireDbConfigured = () => {
    const { sbUrl, sbKey } = getSupabaseConfig(env);
    if (!sbUrl || !sbKey) {
      return {
        status: 503,
        body: {
          ok: false,
          errorCode: 'DB_ENV_NOT_CONFIGURED',
          error:
            'සේවාදායකයේ ඩේටාබේස් සම්බන්ධතා තොරතුරු (Database Environment Variables: SUPABASE_URL සහ SUPABASE_SERVICE_ROLE_KEY) තවමත් සකසා නොමැත. කරුණාකර Hosting / Environment Settings පරීක්ෂා කරන්න.',
        },
      };
    }
    return null;
  };

  switch (action) {
    // -------------------- AUTH: LOGIN / REGISTER / LOGOUT --------------------
    case 'login': {
      const dbMissing = requireDbConfigured();
      if (dbMissing) return dbMissing;
      const identifier = sanitizeAuthInput(String(payload.identifier || '')).replace(/\s+/g, ' ').trim();
      const password = sanitizeAuthInput(String(payload.password || ''));
      if (!identifier || !password) {
        return {
          status: 200,
          body: { ok: false, error: 'කරුණාකර Username සහ Password ඇතුළත් කරන්න.' },
        };
      }

      const noSpaceId = identifier.replace(/\s+/g, '');
      const noSpacePw = password.replace(/\s+/g, '');
      let sawConfigOrServerError = false;
      let serverErrMessage = '';

      // 1) Admin verification (with mobile keyboard case/whitespace resilience)
      const adminIdCandidates = dedupeStrings([
        identifier,
        identifier.toLowerCase(),
        noSpaceId,
        noSpaceId.toLowerCase(),
        noSpaceId.toUpperCase(),
      ]);
      const adminPwCandidates = dedupeStrings([password, noSpacePw]);

      for (const admUser of adminIdCandidates) {
        for (const admPass of adminPwCandidates) {
          const adminRes = await sbRpc<unknown>(env, 'verify_admin_login', {
            p_username: admUser,
            p_password: admPass,
          });
          if (!adminRes.ok && (adminRes.status === 503 || adminRes.status >= 500)) {
            sawConfigOrServerError = true;
            serverErrMessage = adminRes.error || serverErrMessage;
            continue;
          }
          const parsedAdmin = unwrapRpcData<{
            success?: boolean;
            user?: { id: string; name?: string; username?: string };
          }>(adminRes.data);
          if (adminRes.ok && parsedAdmin?.success && parsedAdmin?.user?.id) {
            const adminUsername = parsedAdmin.user.username || admUser;
            let adminPayToken: string | undefined;
            try {
              const sessRes = await sbRpc<unknown>(env, 'admin_create_payment_session', {
                p_username: adminUsername,
                p_password: admPass,
              });
              const parsedSess = unwrapRpcData<{ success?: boolean; token?: string }>(sessRes.data);
              if (sessRes.ok && parsedSess?.success && parsedSess.token) {
                adminPayToken = parsedSess.token;
              }
            } catch {}

            const { gatewayToken, setCookie } = await issueUpdatedSession({
              role: 'admin',
              userId: String(parsedAdmin.user.id),
              username: adminUsername,
              adminPaymentToken: adminPayToken,
            });

            return {
              status: 200,
              setCookie,
              body: {
                ok: true,
                gatewayToken,
                hasAdminPaymentSession: Boolean(adminPayToken),
                user: {
                  id: parsedAdmin.user.id,
                  name: parsedAdmin.user.name || 'Administrator',
                  email: '',
                  whatsapp: '',
                  role: 'admin',
                  packageTier: 'premium',
                  packageValidUntil: 'unlimited',
                  isActive: true,
                  approvalStatus: 'approved',
                  username: adminUsername,
                  dailyQuestionsSolvedToday: 0,
                  totalQuestionsSolved: 0,
                  lastActiveDate: new Date().toISOString().split('T')[0],
                },
              },
            };
          }
        }
      }

      // 2) Student verification across mobile NIC / Email / Sri Lankan WhatsApp phone variants
      const phoneIdCandidates = buildPhoneCandidates(identifier);
      const idVariants = dedupeStrings([
        identifier,
        noSpaceId,
        noSpaceId.toUpperCase(),
        noSpaceId.toLowerCase(),
        noSpaceId.replace(/-/g, '').toUpperCase(),
        ...phoneIdCandidates,
      ]).slice(0, 10);

      const pwVariants = buildNicAndPasswordCandidates(password).slice(0, 10);

      let matchedStudent: Record<string, unknown> | null = null;
      for (const idV of idVariants) {
        for (const pwV of pwVariants) {
          const stRes = await sbRpc<unknown>(env, 'verify_student_login', {
            p_identifier: idV,
            p_password: pwV,
          });
          if (!stRes.ok && (stRes.status === 503 || stRes.status >= 500)) {
            sawConfigOrServerError = true;
            serverErrMessage = stRes.error || serverErrMessage;
            continue;
          }
          const parsedStu = unwrapRpcData<{
            success?: boolean;
            student?: Record<string, unknown>;
          }>(stRes.data);
          if (stRes.ok && parsedStu?.success && parsedStu?.student) {
            matchedStudent = parsedStu.student;
            break;
          }
        }
        if (matchedStudent) break;
      }

      // 3) Authoritative students-table lookup to handle case-insensitive username/email or formatted phone numbers
      if (!matchedStudent) {
        const candidateRowsMap = new Map<string, Record<string, unknown>>();
        const cleanLower = noSpaceId.toLowerCase();
        const idDigits9 = normalizeFullPhone(identifier).slice(-9);

        const lookupPaths: string[] = [
          `students?select=*&username=ilike.${encodeURIComponent(noSpaceId)}&limit=5`,
          `students?select=*&email=ilike.${encodeURIComponent(cleanLower)}&limit=5`,
        ];
        if (idDigits9.length >= 9) {
          lookupPaths.push(
            `students?select=*&whatsapp=ilike.*${encodeURIComponent(idDigits9)}&limit=5`
          );
        }

        const lookupResults = await Promise.all(
          lookupPaths.map((p) =>
            sbRest<Record<string, unknown>[]>(env, p).catch(() => ({
              ok: false,
              status: 500,
              data: null,
            }))
          )
        );

        for (const res of lookupResults) {
          if (res.ok && Array.isArray(res.data)) {
            for (const row of res.data) {
              if (row?.id) candidateRowsMap.set(String(row.id), row);
            }
          }
        }

        for (const candidateRow of candidateRowsMap.values()) {
          const canonicalIds = dedupeStrings([
            String(candidateRow.username || ''),
            String(candidateRow.email || ''),
            String(candidateRow.whatsapp || ''),
          ]);
          for (const canonId of canonicalIds) {
            for (const pwV of pwVariants) {
              const stRes = await sbRpc<unknown>(env, 'verify_student_login', {
                p_identifier: canonId,
                p_password: pwV,
              });
              const parsedStu = unwrapRpcData<{
                success?: boolean;
                student?: Record<string, unknown>;
              }>(stRes.data);
              if (stRes.ok && parsedStu?.success && parsedStu?.student) {
                matchedStudent = { ...candidateRow, ...parsedStu.student };
                break;
              }
            }
            if (matchedStudent) break;
          }
          if (matchedStudent) break;

          // Only if NO row exists yet in student_credentials for this student (e.g., created/updated via admin table upsert),
          // allow first-time verified WhatsApp-based login and auto-heal student_credentials without ever bypassing existing passwords.
          const candWa = String(candidateRow.whatsapp || '').trim();
          const normCandWa = normalizeFullPhone(candWa);
          const normInputPw = normalizeFullPhone(password);
          const pwMatchesStoredPhone =
            Boolean(candWa) &&
            ((normCandWa.length >= 9 && normCandWa === normInputPw) ||
              candWa.replace(/\s+/g, '') === noSpacePw);

          if (pwMatchesStoredPhone && String(candidateRow.role || 'student') !== 'admin') {
            const credCheck = await sbRest<Array<{ student_id?: string }>>(
              env,
              `student_credentials?select=student_id&student_id=eq.${encodeURIComponent(
                String(candidateRow.id)
              )}&limit=1`
            );
            if (credCheck.ok && Array.isArray(credCheck.data) && credCheck.data.length === 0) {
              matchedStudent = candidateRow;
              await sbRpc(env, 'upsert_student_credentials', {
                p_student_id: String(candidateRow.id),
                p_nic: String(candidateRow.username || noSpaceId),
                p_whatsapp: candWa,
                p_login_username: String(candidateRow.username || noSpaceId),
                p_password: candWa,
              }).catch(() => {});
              break;
            }
          }
        }
      }

      if (!matchedStudent) {
        if (sawConfigOrServerError) {
          return {
            status: 200,
            body: {
              ok: false,
              error:
                serverErrMessage ||
                'ඩේටාබේස් සේවාදායකය සමඟ සම්බන්ධ වීමේ තාවකාලික දෝෂයකි. කරුණාකර මොහොතකින් නැවත උත්සාහ කරන්න.',
            },
          };
        }
        return {
          status: 200,
          body: {
            ok: false,
            error: 'ඇතුළත් කළ Username හෝ Password වැරදියි. කරුණාකර නැවත පරීක්ෂා කරන්න.',
          },
        };
      }

      // Fetch latest row from students table so role / is_active / approval_status columns are authoritative
      const freshStuRes = await sbRest<Record<string, unknown>[]>(
        env,
        `students?select=*&id=eq.${encodeURIComponent(String(matchedStudent.id))}&limit=1`
      );
      const mergedRaw =
        freshStuRes.ok && Array.isArray(freshStuRes.data) && freshStuRes.data[0]
          ? { ...matchedStudent, ...freshStuRes.data[0] }
          : matchedStudent;

      const normalized = normalizeStudentRowForClient(mergedRaw);
      const expired = Boolean(normalized.__expired);
      delete normalized.__expired;

      const resolvedRole: 'admin' | 'student' =
        normalized.role === 'admin' ? 'admin' : 'student';

      if (resolvedRole === 'student' && expired && normalized.id) {
        await sbRest(env, `students?id=eq.${encodeURIComponent(String(normalized.id))}`, {
          method: 'PATCH',
          body: { package_tier: 'free', package_valid_until: 'expired' },
        });
      }

      const { gatewayToken, setCookie } = await issueUpdatedSession({
        role: resolvedRole,
        userId: String(normalized.id),
        username: String(normalized.username || ''),
        adminPaymentToken: undefined,
      });

      if (resolvedRole === 'admin') {
        return {
          status: 200,
          setCookie,
          body: {
            ok: true,
            gatewayToken,
            hasAdminPaymentSession: false,
            user: {
              id: normalized.id,
              name: normalized.name || 'Administrator',
              email: normalized.email || '',
              whatsapp: normalized.whatsapp || '',
              role: 'admin',
              packageTier: 'premium',
              packageValidUntil: 'unlimited',
              isActive: true,
              approvalStatus: 'approved',
              username: String(normalized.username || identifier),
              dailyQuestionsSolvedToday: 0,
              totalQuestionsSolved: 0,
              lastActiveDate: new Date().toISOString().split('T')[0],
            },
          },
        };
      }

      return {
        status: 200,
        setCookie,
        body: {
          ok: true,
          gatewayToken,
          expired,
          student: normalized,
        },
      };
    }

    case 'register_student': {
      const dbMissing = requireDbConfigured();
      if (dbMissing) return dbMissing;
      const cleanName = sanitizeAuthInput(String(payload.name || ''));
      const cleanNic = sanitizeAuthInput(String(payload.nic || '')).replace(/\s+/g, '').toUpperCase();
      const rawWa = sanitizeAuthInput(String(payload.whatsapp || '')).replace(/[\s-]/g, '');
      const waDigits = rawWa.replace(/\D/g, '');
      const cleanWhatsapp =
        waDigits.length === 11 && waDigits.startsWith('94')
          ? `0${waDigits.slice(2)}`
          : waDigits.length === 9 && waDigits.startsWith('7')
          ? `0${waDigits}`
          : rawWa;
      const cleanEmail =
        sanitizeAuthInput(String(payload.email || '')).toLowerCase() ||
        `${cleanWhatsapp.replace(/\D/g, '')}@epssrilanka.lk`;
      const cleanPassword = sanitizeAuthInput(String(payload.password || '')) || cleanWhatsapp;
      const studentId = `user_${Date.now()}`;

      if (!cleanName || !cleanNic || !cleanWhatsapp) {
        return {
          status: 200,
          body: { ok: false, error: 'කරුණාකර නම, NIC අංකය සහ WhatsApp අංකය ඇතුළත් කරන්න.' },
        };
      }

      const regRes = await sbRpc<{ success?: boolean; error?: string; student?: Record<string, unknown> }>(
        env,
        'register_student_account',
        {
          p_id: studentId,
          p_name: cleanName,
          p_nic: cleanNic,
          p_whatsapp: cleanWhatsapp,
          p_email: cleanEmail,
          p_password: cleanPassword,
        }
      );

      if (!regRes.ok || !regRes.data?.success || !regRes.data?.student) {
        return {
          status: 200,
          body: {
            ok: false,
            error:
              regRes.data?.error ||
              regRes.error ||
              'ලියාපදිංචි වීමේදී ඩේටාබේස් දෝෂයක් ඇති විය.',
          },
        };
      }

      const createdId = String(regRes.data.student.id || studentId);
      // Enforce strictly PENDING + INACTIVE on every newly registered student until Admin activates
      await sbRest(env, `students?id=eq.${encodeURIComponent(createdId)}`, {
        method: 'PATCH',
        body: {
          package_tier: 'free',
          package_valid_until: 'pending',
          is_active: false,
          approval_status: 'pending',
        },
      }).catch(async () => {
        await sbRest(env, `students?id=eq.${encodeURIComponent(createdId)}`, {
          method: 'PATCH',
          body: { package_tier: 'free', package_valid_until: 'pending' },
        });
      });

      const finalStudent: Record<string, unknown> = {
        ...regRes.data.student,
        package_tier: 'free',
        package_valid_until: 'pending',
        is_active: false,
        approval_status: 'pending',
      };

      const { gatewayToken, setCookie } = await issueUpdatedSession({
        role: 'student',
        userId: createdId,
        username: String(finalStudent.username || cleanNic),
        adminPaymentToken: undefined,
      });

      return {
        status: 200,
        setCookie,
        body: {
          ok: true,
          gatewayToken,
          student: finalStudent,
        },
      };
    }

    case 'logout': {
      const { gatewayToken, setCookie, setCookies } = await issueUpdatedSession({
        role: 'guest',
        userId: undefined,
        username: undefined,
        adminPaymentToken: undefined,
      });
      return { status: 200, setCookie, setCookies, body: { ok: true, gatewayToken } };
    }

    // -------------------- PUBLIC: CHECKOUT / PAYHERE / DICTIONARY / SUPPORT --------------------
    case 'validate_promo_code': {
      const targetTier = String(payload.packageTier || '').toLowerCase();
      if (!['silver', 'gold', 'premium'].includes(targetTier)) {
        return {
          status: 200,
          body: {
            ok: true,
            data: {
              valid: false,
              error: 'Promo Code වලංගු වන්නේ Silver, Gold සහ Premium පැකේජ සඳහා පමණි.',
            },
          },
        };
      }
      const res = await sbRpc(env, 'validate_promo_code_for_checkout', {
        p_promo_code: String(payload.code || '').trim().toUpperCase(),
        p_package_tier: payload.packageTier,
        p_base_price: payload.basePrice ?? null,
      });
      return { status: 200, body: { ok: res.ok, data: res.data, error: res.error } };
    }

    case 'register_payhere_checkout_intent': {
      const res = await sbRpc(env, 'register_payhere_checkout_intent', {
        p_intent_token: payload.intentToken,
        p_full_name: payload.fullName || 'EPS Student',
        p_whatsapp: payload.whatsapp,
        p_email: payload.email || null,
        p_nic: payload.nic || null,
        p_city: payload.city || null,
        p_package_tier: payload.packageTier,
        p_amount: Number(payload.amount || 0),
        p_link_id: payload.linkId || null,
        p_link_title: payload.linkTitle || null,
        p_pay_id: payload.payId || null,
        p_promo_code: payload.promoCode || null,
        p_publisher_id: payload.publisherId || null,
        p_original_amount: payload.originalAmount ?? null,
        p_discount_amount: payload.discountAmount ?? null,
      });
      if (!res.ok) {
        const fb = await sbRpc(env, 'register_payhere_checkout_intent', {
          p_intent_token: payload.intentToken,
          p_full_name: payload.fullName || 'EPS Student',
          p_whatsapp: payload.whatsapp,
          p_email: payload.email || null,
          p_nic: payload.nic || null,
          p_city: payload.city || null,
          p_package_tier: payload.packageTier,
          p_amount: Number(payload.amount || 0),
          p_link_id: payload.linkId || null,
          p_link_title: payload.linkTitle || null,
          p_pay_id: payload.payId || null,
        });
        return { status: 200, body: { ok: fb.ok, data: fb.data, error: fb.error } };
      }
      return { status: 200, body: { ok: res.ok, data: res.data, error: res.error } };
    }

    case 'check_payhere_order_status': {
      const res = await sbRpc(env, 'check_payhere_order_status', {
        p_order_id: payload.orderId,
      });
      return { status: 200, body: { ok: res.ok, data: res.data, error: res.error } };
    }

    case 'submit_payment_order': {
      const orderId = `ord_${Date.now()}`;
      let finalSlipUrl = typeof payload.slipUrl === 'string' ? payload.slipUrl : undefined;
      let slipStoragePath: string | undefined;

      if (typeof payload.slipDataUrl === 'string' && payload.slipDataUrl.startsWith('data:')) {
        const decoded = decodeBase64DataUrl(payload.slipDataUrl);
        if (decoded) {
          const ext =
            decoded.contentType === 'image/png'
              ? 'png'
              : decoded.contentType === 'application/pdf'
              ? 'pdf'
              : decoded.contentType === 'image/webp'
              ? 'webp'
              : 'jpg';
          const upRes = await sbStorageUpload(
            env,
            'payment-slips',
            `slips/${orderId}.${ext}`,
            decoded.bytes,
            decoded.contentType
          );
          if (upRes.ok && upRes.publicUrl) {
            finalSlipUrl = upRes.publicUrl;
            slipStoragePath = upRes.storagePath;
          }
        }
      }

      let verifiedAmount = Number(payload.amount ?? 0);
      let verifiedOriginalAmount =
        payload.originalAmount !== undefined ? Number(payload.originalAmount) : undefined;
      let verifiedDiscountAmount =
        payload.discountAmount !== undefined ? Number(payload.discountAmount) : undefined;
      let verifiedPromoCode =
        typeof payload.promoCode === 'string' && payload.promoCode.trim()
          ? payload.promoCode.trim().toUpperCase()
          : undefined;
      let verifiedPublisherId =
        typeof payload.publisherId === 'string' ? payload.publisherId : undefined;

      if (verifiedPromoCode) {
        const orderPkgTier = String(payload.packageTier || '').toLowerCase();
        if (!['silver', 'gold', 'premium'].includes(orderPkgTier)) {
          return {
            status: 200,
            body: {
              ok: false,
              error: 'Promo Code වලංගු වන්නේ Silver, Gold සහ Premium පැකේජ සඳහා පමණි.',
            },
          };
        }
        const promoCheck = await sbRpc<{
          valid?: boolean;
          error?: string;
          promo_code?: string;
          publisher_id?: string;
          original_amount?: number;
          discount_amount?: number;
          final_amount?: number;
        }>(env, 'validate_promo_code_for_checkout', {
          p_promo_code: verifiedPromoCode,
          p_package_tier: payload.packageTier,
          p_base_price: verifiedOriginalAmount ?? verifiedAmount,
        });
        if (promoCheck.ok && promoCheck.data) {
          if (!promoCheck.data.valid) {
            return {
              status: 200,
              body: { ok: false, error: promoCheck.data.error || 'වලංගු නොවන Promo Code එකකි.' },
            };
          }
          verifiedPromoCode = String(promoCheck.data.promo_code || verifiedPromoCode).toUpperCase();
          verifiedPublisherId = promoCheck.data.publisher_id || verifiedPublisherId;
          verifiedOriginalAmount = Number(
            promoCheck.data.original_amount ?? verifiedOriginalAmount ?? verifiedAmount
          );
          verifiedDiscountAmount = Number(promoCheck.data.discount_amount ?? 0);
          verifiedAmount = Number(promoCheck.data.final_amount ?? verifiedAmount);
        }
      }

      const fullName = String(payload.fullName || '').trim();
      const whatsapp = String(payload.whatsapp || '').trim();
      const email = String(payload.email || '').trim();
      const nic = typeof payload.nic === 'string' && payload.nic.trim() ? payload.nic.trim() : undefined;
      const city = typeof payload.city === 'string' && payload.city.trim() ? payload.city.trim() : undefined;
      const packageTier = String(payload.packageTier || 'silver');
      const paymentMethod = String(payload.paymentMethod || 'bank');
      const transactionId = String(payload.transactionId || '').trim();

      // Identify owning student strictly (logged-in student OR exact whatsapp+username match)
      const normPhone = normalizeFullPhone(whatsapp);
      let existingStudent: Record<string, unknown> | null = null;
      if (claims?.role === 'student' && claims.userId) {
        const selfRes = await sbRest<Record<string, unknown>[]>(
          env,
          `students?select=*&id=eq.${encodeURIComponent(claims.userId)}&limit=1`
        );
        if (selfRes.ok && selfRes.data?.[0]) existingStudent = selfRes.data[0];
      }
      if (!existingStudent && nic) {
        const byNic = await sbRest<Record<string, unknown>[]>(
          env,
          `students?select=*&username=eq.${encodeURIComponent(nic)}&limit=1`
        );
        if (
          byNic.ok &&
          byNic.data?.[0] &&
          normalizeFullPhone(String(byNic.data[0].whatsapp || '')) === normPhone
        ) {
          existingStudent = byNic.data[0];
        }
      }

      // Enforce 2-day renewal/downgrade window rule on Silver / Gold / Premium orders
      if (
        existingStudent &&
        ['silver', 'gold', 'premium'].includes(packageTier.toLowerCase())
      ) {
        const tierRankMap: Record<string, number> = { free: 0, silver: 1, gold: 2, premium: 3 };
        const normStu = normalizeStudentRowForClient(existingStudent);
        const activeTier = String(normStu.package_tier || 'free').toLowerCase();
        const activeValid = String(normStu.package_valid_until || 'pending');
        const activeRank = tierRankMap[activeTier] ?? 0;
        const targetRank = tierRankMap[packageTier.toLowerCase()] ?? 0;

        if (
          normStu.is_active === true &&
          activeRank > 0 &&
          targetRank <= activeRank &&
          /^\d{4}-\d{2}-\d{2}$/.test(activeValid)
        ) {
          const todayIso = new Date().toISOString().split('T')[0];
          const todayMs = Date.parse(`${todayIso}T00:00:00.000Z`);
          const expMs = Date.parse(`${activeValid}T00:00:00.000Z`);
          const daysRemaining = Math.ceil((expMs - todayMs) / 86400000);
          if (daysRemaining > 2) {
            const unlockDate = new Date(expMs - 2 * 86400000).toISOString().split('T')[0];
            return {
              status: 200,
              body: {
                ok: false,
                error:
                  targetRank === activeRank
                    ? `Your ${activeTier.toUpperCase()} plan is active until ${activeValid} (${daysRemaining} days left). Renewal opens on ${unlockDate} (2 days before expiry).`
                    : `You are currently on ${activeTier.toUpperCase()} until ${activeValid}. Lower-tier plans open on ${unlockDate}.`,
              },
            };
          }
        }
      }

      const studentId = existingStudent ? String(existingStudent.id) : `user_${Date.now()}`;
      const assignedUsername =
        (existingStudent?.username && String(existingStudent.username)) || nic || whatsapp;
      const nowIso = new Date().toISOString();

      const dbOrderPayload: Record<string, unknown> = {
        id: orderId,
        student_id: studentId,
        full_name: fullName,
        whatsapp,
        email,
        nic: nic || null,
        city: city || null,
        package_tier: packageTier,
        amount: verifiedAmount,
        promo_code: verifiedPromoCode || null,
        publisher_id: verifiedPublisherId || null,
        original_amount: verifiedOriginalAmount ?? null,
        discount_amount: verifiedDiscountAmount ?? null,
        payment_method: paymentMethod,
        transaction_id: transactionId,
        slip_url: finalSlipUrl || null,
        slip_storage_path: slipStoragePath || null,
        status: 'pending',
        submitted_at: nowIso,
        assigned_username: assignedUsername,
        admin_notes: null,
      };

      let insertRes = await sbRest(env, 'payment_orders', {
        method: 'POST',
        prefer: 'return=representation',
        body: dbOrderPayload,
      });

      if (!insertRes.ok) {
        const isVideoOrder = packageTier === 'video_course';
        const isPayHereOrder = paymentMethod === 'payhere';
        const existingTier = String(existingStudent?.package_tier || '');
        const fallbackTier = isVideoOrder
          ? existingTier === 'silver' || existingTier === 'gold' || existingTier === 'premium'
            ? existingTier
            : 'silver'
          : packageTier;
        const fallbackMethod = isPayHereOrder ? 'qr' : paymentMethod;
        const noteTags: string[] = [];
        if (isVideoOrder) noteTags.push('[VIDEO_COURSE_ADDON] Complete Lifetime Video Course');
        if (isPayHereOrder) noteTags.push('[PAYHERE_METHOD] PayHere Online Payment');
        if (verifiedPromoCode) noteTags.push(`[PROMO:${verifiedPromoCode}]`);
        if (verifiedOriginalAmount !== undefined) noteTags.push(`[ORIG:${verifiedOriginalAmount}]`);
        if (verifiedDiscountAmount && verifiedDiscountAmount > 0) {
          noteTags.push(`[DISC:${verifiedDiscountAmount}]`);
        }

        const retryPayload: Record<string, unknown> = {
          id: orderId,
          full_name: fullName,
          whatsapp,
          email,
          nic: nic || null,
          city: city || null,
          package_tier: fallbackTier,
          amount: verifiedAmount,
          payment_method: fallbackMethod,
          transaction_id: transactionId,
          slip_url: finalSlipUrl || null,
          slip_storage_path: slipStoragePath || null,
          status: 'pending',
          submitted_at: nowIso,
          assigned_username: assignedUsername,
          admin_notes: noteTags.join(' | ') || null,
        };
        if (!String(insertRes.error || '').includes('student_id')) {
          retryPayload.student_id = studentId;
        }
        insertRes = await sbRest(env, 'payment_orders', {
          method: 'POST',
          prefer: 'return=representation',
          body: retryPayload,
        });
      }

      if (!insertRes.ok) {
        return {
          status: 200,
          body: { ok: false, error: `ඩේටාබේස් දෝෂයකි: ${insertRes.error || 'Order insert failed'}` },
        };
      }

      // Create pending student if not yet created; keep existing active status if updating an existing active student
      const studentToSave: Record<string, unknown> = existingStudent
        ? {
            ...existingStudent,
            name: fullName || existingStudent.name,
            email: email || existingStudent.email,
            whatsapp: whatsapp || existingStudent.whatsapp,
            username: assignedUsername,
          }
        : {
            id: studentId,
            name: fullName,
            email,
            whatsapp,
            role: 'student',
            package_tier: 'free',
            package_valid_until: 'pending',
            is_active: false,
            approval_status: 'pending',
            avatar: null,
            username: assignedUsername,
            daily_questions_solved_today: 0,
            total_questions_solved: 0,
            last_active_date: nowIso.split('T')[0],
          };

      const stuUpsert = await sbRest(env, 'students', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: studentToSave,
      });
      if (!stuUpsert.ok) {
        const { is_active: _a, approval_status: _b, ...legacyStu } = studentToSave;
        await sbRest(env, 'students', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates',
          body: legacyStu,
        });
      }

      if (!existingStudent) {
        await sbRpc(env, 'upsert_student_credentials', {
          p_student_id: studentId,
          p_nic: nic || '',
          p_whatsapp: whatsapp,
          p_login_username: assignedUsername,
          p_password: whatsapp,
        }).catch(() => {});
      }

      return {
        status: 200,
        body: {
          ok: true,
          order: {
            id: orderId,
            studentId,
            fullName,
            whatsapp,
            email,
            nic,
            city,
            packageTier,
            amount: verifiedAmount,
            promoCode: verifiedPromoCode,
            publisherId: verifiedPublisherId,
            originalAmount: verifiedOriginalAmount,
            discountAmount: verifiedDiscountAmount,
            paymentMethod,
            transactionId,
            slipUrl: finalSlipUrl,
            slipStoragePath,
            status: 'pending',
            submittedAt: nowIso,
            assignedUsername,
          },
          student: normalizeStudentRowForClient(studentToSave),
        },
      };
    }

    case 'persist_dictionary_word': {
      const cleanKorean = String(payload.korean || '').trim();
      const cleanSinhala = String(payload.sinhala || '').trim();
      const cleanEnglish = typeof payload.english === 'string' && payload.english.trim() ? payload.english.trim() : undefined;
      const resolvedCategory = String(payload.category || 'දෛනික ජීවිතය (Daily Life)').trim();

      if (!cleanKorean || !cleanSinhala) {
        return { status: 200, body: { ok: false, error: 'Missing word fields' } };
      }

      const existing = await sbRest<Record<string, unknown>[]>(
        env,
        `dictionary_words?select=*&korean=eq.${encodeURIComponent(cleanKorean)}&limit=1`
      );
      if (existing.ok && existing.data?.[0]) {
        return { status: 200, body: { ok: true, word: existing.data[0] } };
      }

      await sbRest(env, 'dictionary_categories', {
        method: 'POST',
        prefer: 'resolution=ignore-duplicates',
        body: { name: resolvedCategory },
      }).catch(() => {});

      const wordRow = {
        id: `dict_auto_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        korean: cleanKorean,
        pronunciation: String(payload.pronunciation || ''),
        sinhala: cleanSinhala,
        english: cleanEnglish || null,
        category: resolvedCategory,
        example_sentence_korean: null,
        example_sentence_sinhala: null,
        date_added: new Date().toISOString().split('T')[0],
      };

      const ins = await sbRest<Record<string, unknown>[]>(env, 'dictionary_words', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=representation',
        body: wordRow,
      });

      if (!ins.ok) {
        return { status: 200, body: { ok: false, error: ins.error || 'Dictionary insert failed' } };
      }
      return {
        status: 200,
        body: { ok: true, word: (Array.isArray(ins.data) && ins.data[0]) || wordRow },
      };
    }

    case 'submit_support_ticket': {
      const ticketId = `tkt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      let attachmentData = typeof payload.attachmentData === 'string' ? payload.attachmentData : undefined;
      const attachmentName = typeof payload.attachmentName === 'string' ? payload.attachmentName : undefined;
      const attachmentType = typeof payload.attachmentType === 'string' ? payload.attachmentType : undefined;

      if (attachmentData && attachmentData.startsWith('data:')) {
        const decoded = decodeBase64DataUrl(attachmentData);
        if (decoded) {
          const ext =
            decoded.contentType === 'application/pdf'
              ? 'pdf'
              : decoded.contentType === 'image/png'
              ? 'png'
              : 'jpg';
          const up = await sbStorageUpload(
            env,
            'payment-slips',
            `support-tickets/${ticketId}/${Date.now()}_file.${ext}`,
            decoded.bytes,
            decoded.contentType
          );
          if (up.ok && up.publicUrl) attachmentData = up.publicUrl;
        }
      }

      const nowIso = new Date().toISOString();
      const ticket = {
        id: ticketId,
        studentId: claims?.role === 'student' ? claims.userId : payload.studentId,
        studentUsername: payload.studentUsername,
        packageTier: payload.packageTier || 'free',
        fullName: String(payload.fullName || '').trim(),
        nic: String(payload.nic || '').trim(),
        whatsapp: String(payload.whatsapp || '').trim(),
        email: String(payload.email || '').trim(),
        title: String(payload.title || '').trim(),
        description: String(payload.description || '').trim(),
        attachmentName,
        attachmentType,
        attachmentData,
        status: 'open',
        createdAt: nowIso,
      };

      const ins = await sbRest(env, 'support_tickets', {
        method: 'POST',
        body: {
          id: ticket.id,
          student_id: ticket.studentId || null,
          student_username: ticket.studentUsername || null,
          package_tier: ticket.packageTier,
          full_name: ticket.fullName,
          nic: ticket.nic,
          whatsapp: ticket.whatsapp,
          email: ticket.email,
          title: ticket.title,
          description: ticket.description,
          attachment_name: ticket.attachmentName || null,
          attachment_type: ticket.attachmentType || null,
          attachment_data: ticket.attachmentData || null,
          status: 'open',
          created_at: nowIso,
        },
      });
      if (!ins.ok) {
        await sbRest(env, 'notification_ads', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates',
          body: {
            id: `ticket_${ticket.id}`,
            title: ticket.title,
            message: JSON.stringify(ticket),
            image_url: null,
            action_text: 'Support Ticket',
            action_url: '/support',
            target_placement: 'all',
            type: 'info',
            is_active: false,
          },
        });
      }
      return { status: 200, body: { ok: true, ticket } };
    }

    // -------------------- LECTURER PORTAL ACTIONS --------------------
    case 'register_lecturer': {
      const fullName = sanitizeAuthInput(String(payload.fullName || ''));
      const cleanNic = sanitizeAuthInput(String(payload.nicNumber || '')).replace(/\s+/g, '').toUpperCase();
      const cleanEmail = sanitizeAuthInput(String(payload.email || '')).replace(/\s+/g, '').toLowerCase();
      const whatsapp = sanitizeAuthInput(String(payload.whatsapp || ''));
      const bankName = String(payload.bankName || '').trim();
      const bankBranch = String(payload.bankBranch || '').trim();
      const bankAccountHolder = String(payload.bankAccountHolder || '').trim();
      const bankAccountNumber = String(payload.bankAccountNumber || '').trim();
      const termsAccepted = Boolean(payload.termsAccepted);
      const privacyAccepted = Boolean(payload.privacyAccepted);

      if (!fullName || !cleanNic || !cleanEmail || !whatsapp) {
        return {
          status: 200,
          body: { ok: false, error: 'Full Name, NIC Number, Email, and WhatsApp are required.' },
        };
      }
      if (!bankName || !bankBranch || !bankAccountHolder || !bankAccountNumber) {
        return {
          status: 200,
          body: { ok: false, error: 'Complete bank account details are required.' },
        };
      }
      if (!termsAccepted || !privacyAccepted) {
        return {
          status: 200,
          body: {
            ok: false,
            error: 'Please review and accept both Lecturer Terms & Conditions and Privacy Policy.',
          },
        };
      }

      const existingRes = await sbRest<Record<string, unknown>[]>(
        env,
        `lecturers?select=id&email=eq.${encodeURIComponent(cleanEmail)}&limit=1`
      );
      if (existingRes.ok && existingRes.data && existingRes.data.length > 0) {
        return {
          status: 200,
          body: { ok: false, error: 'A lecturer account is already registered with this email address.' },
        };
      }

      const lecturerId = `lec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      let photoUrl = typeof payload.photoUrl === 'string' && payload.photoUrl.trim() ? payload.photoUrl.trim() : undefined;

      if (typeof payload.photoDataUrl === 'string' && payload.photoDataUrl.startsWith('data:image/')) {
        const decoded = decodeBase64DataUrl(payload.photoDataUrl);
        if (decoded) {
          const ext =
            decoded.contentType === 'image/png'
              ? 'png'
              : decoded.contentType === 'image/webp'
              ? 'webp'
              : 'jpg';
          const up = await sbStorageUpload(
            env,
            'payment-slips',
            `lecturer-photos/${lecturerId}.${ext}`,
            decoded.bytes,
            decoded.contentType
          );
          if (up.ok && up.publicUrl) {
            photoUrl = up.publicUrl;
          }
        }
      }

      const nowIso = new Date().toISOString();
      const rowToInsert: Record<string, unknown> = {
        id: lecturerId,
        full_name: fullName,
        photo_url: photoUrl || null,
        nic_number: cleanNic,
        whatsapp,
        email: cleanEmail,
        bio: typeof payload.bio === 'string' && payload.bio.trim() ? payload.bio.trim() : null,
        bank_name: bankName,
        bank_branch: bankBranch,
        bank_account_holder: bankAccountHolder,
        bank_account_number: bankAccountNumber,
        commission_percent: 70,
        is_active: false,
        approval_status: 'pending',
        terms_accepted: true,
        privacy_accepted: true,
        terms_accepted_at: nowIso,
      };

      const ins = await sbRest(env, 'lecturers', { method: 'POST', body: rowToInsert });
      if (!ins.ok && String(ins.error || '').includes('terms_accepted')) {
        const {
          terms_accepted: _t,
          privacy_accepted: _p,
          terms_accepted_at: _ta,
          ...legacyRow
        } = rowToInsert;
        await sbRest(env, 'lecturers', { method: 'POST', body: legacyRow });
      }

      // Sync fallback notification_ads store if present
      if (typeof payload.fallbackSnapshot === 'object' && payload.fallbackSnapshot) {
        const snap = payload.fallbackSnapshot as Record<string, unknown>;
        const prevList = Array.isArray(snap.lecturers) ? snap.lecturers : [];
        const newLecObj = {
          id: lecturerId,
          fullName,
          photoUrl,
          nicNumber: cleanNic,
          whatsapp,
          email: cleanEmail,
          bio: typeof payload.bio === 'string' ? payload.bio.trim() : undefined,
          bankName,
          bankBranch,
          bankAccountHolder,
          bankAccountNumber,
          commissionPercent: 70,
          isActive: false,
          approvalStatus: 'pending',
          termsAccepted: true,
          privacyAccepted: true,
          termsAcceptedAt: nowIso,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        await sbRest(env, 'notification_ads', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates',
          body: {
            id: 'eps_lecturer_portal_store',
            title: 'EPS Lecturer Portal Store',
            message: JSON.stringify({
              ...snap,
              lecturers: [newLecObj, ...prevList],
              updatedAt: nowIso,
            }),
            image_url: null,
            action_text: 'Lecturer Portal',
            action_url: '/lecturer',
            target_placement: 'all',
            type: 'info',
            is_active: false,
          },
        }).catch(() => {});
      }

      return {
        status: 200,
        body: {
          ok: true,
          id: lecturerId,
          photoUrl,
        },
      };
    }

    case 'login_lecturer': {
      const dbMissing = requireDbConfigured();
      if (dbMissing) return dbMissing;
      const rawId = sanitizeAuthInput(String(payload.email || ''));
      const cleanEmail = rawId.replace(/\s+/g, '').toLowerCase();
      const rawPass = sanitizeAuthInput(String(payload.password || ''));
      const noSpacePass = rawPass.replace(/\s+/g, '');
      const passNormalizedUpper = normalizeSecretCompare(rawPass);
      if (!cleanEmail || !noSpacePass) {
        return {
          status: 200,
          body: { ok: false, error: 'Please enter both your Username and Password.' },
        };
      }

      // 1) Resolve lecturer row from dedicated table + fallback store (case-insensitive email or phone)
      const [allLecRes, fbStoreRes] = await Promise.all([
        sbRest<Record<string, unknown>[]>(env, 'lecturers?select=*'),
        sbRest<Record<string, unknown>[]>(
          env,
          'notification_ads?select=message&id=eq.eps_lecturer_portal_store&limit=1'
        ),
      ]);

      const inputPhone = normalizeFullPhone(rawId);
      const tableLecturers =
        allLecRes.ok && Array.isArray(allLecRes.data) ? allLecRes.data : [];
      let fallbackLecturers: Array<Record<string, unknown>> = [];
      if (fbStoreRes.ok && typeof fbStoreRes.data?.[0]?.message === 'string') {
        try {
          const parsedSnap = JSON.parse(fbStoreRes.data[0].message) as {
            lecturers?: Array<Record<string, unknown>>;
          };
          if (Array.isArray(parsedSnap?.lecturers)) {
            fallbackLecturers = parsedSnap.lecturers;
          }
        } catch {}
      }

      const matchesLecturerIdentifier = (r: Record<string, unknown>): boolean => {
        const rowEmail = sanitizeAuthInput(String(r.email || ''))
          .replace(/\s+/g, '')
          .toLowerCase();
        const rowWa = normalizeFullPhone(String(r.whatsapp || ''));
        const rowName = sanitizeAuthInput(String(r.fullName ?? r.full_name ?? ''))
          .replace(/\s+/g, ' ')
          .toLowerCase();
        if (rowEmail && rowEmail === cleanEmail) return true;
        if (inputPhone.length >= 9 && rowWa && rowWa === inputPhone) return true;
        if (rowName && rowName === rawId.replace(/\s+/g, ' ').toLowerCase()) return true;
        return false;
      };

      const candidateRow =
        tableLecturers.find(matchesLecturerIdentifier) ||
        fallbackLecturers.find(matchesLecturerIdentifier) ||
        null;

      const emailCandidates = dedupeStrings([
        candidateRow ? String(candidateRow.email || '').trim() : null,
        candidateRow ? String(candidateRow.email || '').trim().toLowerCase() : null,
        cleanEmail,
      ]);
      const passCandidates = dedupeStrings([
        rawPass,
        noSpacePass,
        noSpacePass.toUpperCase(),
        noSpacePass.toLowerCase(),
        passNormalizedUpper,
      ]);

      let matched: Record<string, unknown> | null = null;
      for (const emailCand of emailCandidates) {
        for (const passCand of passCandidates) {
          const rpcRes = await sbRpc<unknown>(env, 'verify_lecturer_login', {
            p_email: emailCand,
            p_password: passCand,
          });
          const parsedRpc = unwrapRpcData<{
            success?: boolean;
            lecturer?: Record<string, unknown>;
          }>(rpcRes.data);
          if (rpcRes.ok && parsedRpc?.success && parsedRpc?.lecturer?.id) {
            matched = parsedRpc.lecturer;
            break;
          }
        }
        if (matched) break;
      }

      // 2) Fallback verification against lecturers table or fallback store row when RPC misses formatting/case
      if (!matched && candidateRow) {
        const storedNicRaw = String(
          candidateRow.nic_number ?? candidateRow.nicNumber ?? ''
        );
        const storedNicNorm = normalizeSecretCompare(storedNicRaw);
        const storedCustomPw = String(candidateRow.password || '').trim();
        const isSecretValid =
          (Boolean(storedNicNorm) && storedNicNorm === passNormalizedUpper) ||
          (Boolean(storedNicRaw.trim()) && storedNicRaw.trim() === rawPass.trim()) ||
          (Boolean(storedCustomPw) && storedCustomPw === rawPass.trim());

        if (isSecretValid) {
          matched = mapLecturerRowToClient(candidateRow);
        }
      } else if (matched && candidateRow) {
        matched = {
          ...mapLecturerRowToClient(candidateRow),
          ...matched,
        };
      }

      if (!matched) {
        return {
          status: 200,
          body: {
            ok: false,
            error: 'Invalid Username or Password. Please check your credentials and try again.',
          },
        };
      }
      if (matched.approvalStatus === 'pending') {
        return {
          status: 200,
          body: { ok: false, error: 'Your lecturer account is currently pending Admin approval.' },
        };
      }
      if (matched.approvalStatus === 'rejected' || !matched.isActive) {
        return {
          status: 200,
          body: {
            ok: false,
            error: 'This lecturer account has been deactivated. Please contact the Administrator.',
          },
        };
      }

      const { gatewayToken, setCookie } = await issueUpdatedSession({
        lecturerId: String(matched.id),
      });
      return {
        status: 200,
        setCookie,
        body: { ok: true, gatewayToken, lecturer: matched },
      };
    }

    case 'logout_lecturer': {
      const { gatewayToken, setCookie, setCookies } = await issueUpdatedSession({
        lecturerId: undefined,
      });
      return { status: 200, setCookie, setCookies, body: { ok: true, gatewayToken } };
    }

    case 'submit_lecturer_course_order': {
      // Mandatory student account enforcement: buyer must be logged in as a registered student or admin
      if (!claims || (claims.role !== 'student' && claims.role !== 'admin')) {
        return {
          status: 401,
          body: {
            ok: false,
            error:
              'ගුරුවරුන්ගේ වීඩියෝ පැකේජ මිලදී ගැනීමට පෙර කරුණාකර ගිණුමට පිවිසෙන්න හෝ නව ගිණුමක් සාදන්න.',
          },
        };
      }
      const cartBatchId = typeof payload.cartBatchId === 'string' ? payload.cartBatchId.trim() : '';
      const saleId = String(
        cartBatchId || payload.saleId || `ls_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
      );
      let slipUrl = typeof payload.slipUrl === 'string' ? payload.slipUrl : undefined;
      if (typeof payload.slipDataUrl === 'string' && payload.slipDataUrl.startsWith('data:')) {
        const decoded = decodeBase64DataUrl(payload.slipDataUrl);
        if (decoded) {
          const ext =
            decoded.contentType === 'image/png'
              ? 'png'
              : decoded.contentType === 'application/pdf'
              ? 'pdf'
              : 'jpg';
          const up = await sbStorageUpload(
            env,
            'payment-slips',
            `lecturer-slips/${saleId}.${ext}`,
            decoded.bytes,
            decoded.contentType
          );
          if (up.ok && up.publicUrl) slipUrl = up.publicUrl;
        }
      }

      const rawRows: Record<string, unknown>[] = Array.isArray(payload.dbSaleRows)
        ? (payload.dbSaleRows as Record<string, unknown>[])
        : payload.dbSaleRow && typeof payload.dbSaleRow === 'object'
        ? [payload.dbSaleRow as Record<string, unknown>]
        : [];

      for (const row of rawRows) {
        if (!row || typeof row !== 'object') continue;
        const rawSale: Record<string, unknown> = {
          ...row,
          student_user_id:
            claims.role === 'student' && claims.userId
              ? claims.userId
              : row.student_user_id || null,
          slip_url: slipUrl || row.slip_url || null,
        };
        const resSale = await sbRest(env, 'lecturer_sales', {
          method: 'POST',
          body: rawSale,
        });
        if (!resSale.ok) {
          const fallbackSale: Record<string, unknown> = { ...rawSale };
          delete fallbackSale.cart_batch_id;
          delete fallbackSale.module_id;
          delete fallbackSale.module_title;
          delete fallbackSale.batch_year;
          delete fallbackSale.validity_days;
          delete fallbackSale.access_expires_at;
          if (
            fallbackSale.purchase_scope === 'year_package' ||
            fallbackSale.purchase_scope === 'module_package'
          ) {
            fallbackSale.purchase_scope = 'full_package';
          }
          await sbRest(env, 'lecturer_sales', {
            method: 'POST',
            body: fallbackSale,
          }).catch(() => {});
        }
      }

      if (payload.clearCart && claims.role === 'student' && claims.userId) {
        await sbRest(
          env,
          `lecturer_video_cart_items?student_id=eq.${encodeURIComponent(claims.userId)}`,
          { method: 'DELETE' }
        ).catch(() => {});
      }

      if (payload.fallbackStoreSnapshot) {
        await sbRest(env, 'notification_ads', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates',
          body: {
            id: 'eps_lecturer_portal_store',
            title: 'EPS Lecturer Portal Store',
            message: JSON.stringify(payload.fallbackStoreSnapshot),
            image_url: null,
            action_text: 'Lecturer Portal',
            action_url: '/lecturer',
            target_placement: 'all',
            type: 'info',
            is_active: false,
          },
        });
      }
      return { status: 200, body: { ok: true, slipUrl } };
    }

    case 'sync_video_cart': {
      if (!claims || claims.role !== 'student' || !claims.userId) {
        return { status: 200, body: { ok: true, skipped: true } };
      }
      const studentId = claims.userId;
      await sbRest(
        env,
        `lecturer_video_cart_items?student_id=eq.${encodeURIComponent(studentId)}`,
        { method: 'DELETE' }
      ).catch(() => {});
      const items = Array.isArray(payload.items) ? (payload.items as Record<string, unknown>[]) : [];
      if (items.length > 0) {
        const nowIso = new Date().toISOString();
        const rows = items.slice(0, 50).map((it, idx) => ({
          id: `lvc_${studentId}_${idx}_${Date.now().toString(36)}`,
          student_id: studentId,
          item_key: String(it.key || ''),
          lecturer_id: String(it.lecturerId || ''),
          course_id: it.courseId ? String(it.courseId) : null,
          module_id: it.moduleId ? String(it.moduleId) : null,
          lesson_id: it.lessonId ? String(it.lessonId) : null,
          purchase_scope: String(it.scope || 'full_package'),
          unit_price: Number(it.price ?? 0),
          validity_days: Number(it.validityDays ?? -1),
          created_at: String(it.addedAt || nowIso),
          updated_at: nowIso,
        }));
        await sbRest(env, 'lecturer_video_cart_items', {
          method: 'POST',
          body: rows,
        }).catch(() => {});
      }
      return { status: 200, body: { ok: true } };
    }

    case 'request_lecturer_withdrawal': {
      if (!claims?.lecturerId && claims?.role !== 'admin') {
        return { status: 401, body: { ok: false, error: 'Lecturer authentication required.' } };
      }
      if (payload.dbWithdrawalRow) {
        await sbRest(env, 'lecturer_withdrawals', {
          method: 'POST',
          body: payload.dbWithdrawalRow,
        });
      }
      if (Array.isArray(payload.saleIds) && payload.saleIds.length > 0 && payload.withdrawalId) {
        const inClause = (payload.saleIds as string[]).map((id) => encodeURIComponent(id)).join(',');
        await sbRest(env, `lecturer_sales?id=in.(${inClause})`, {
          method: 'PATCH',
          body: { withdrawal_id: payload.withdrawalId },
        });
      }
      if (payload.fallbackStoreSnapshot) {
        await sbRest(env, 'notification_ads', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates',
          body: {
            id: 'eps_lecturer_portal_store',
            title: 'EPS Lecturer Portal Store',
            message: JSON.stringify(payload.fallbackStoreSnapshot),
            image_url: null,
            action_text: 'Lecturer Portal',
            action_url: '/lecturer',
            target_placement: 'all',
            type: 'info',
            is_active: false,
          },
        });
      }
      return { status: 200, body: { ok: true } };
    }

    case 'mark_lecturer_notifications_read': {
      if (!claims?.lecturerId && claims?.role !== 'admin') {
        return { status: 401, body: { ok: false, error: 'Lecturer authentication required.' } };
      }
      const lecId = claims.lecturerId || String(payload.lecturerId || '');
      if (lecId) {
        await sbRest(env, `lecturer_notifications?lecturer_id=eq.${encodeURIComponent(lecId)}`, {
          method: 'PATCH',
          body: { is_read: true },
        }).catch(() => {});
      }
      if (payload.fallbackStoreSnapshot) {
        await sbRest(env, 'notification_ads', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates',
          body: {
            id: 'eps_lecturer_portal_store',
            title: 'EPS Lecturer Portal Store',
            message: JSON.stringify(payload.fallbackStoreSnapshot),
            image_url: null,
            action_text: 'Lecturer Portal',
            action_url: '/lecturer',
            target_placement: 'all',
            type: 'info',
            is_active: false,
          },
        }).catch(() => {});
      }
      return { status: 200, body: { ok: true } };
    }

    // -------------------- PUBLISHER PORTAL ACTIONS --------------------
    case 'register_pending_publisher': {
      const cleanEmail = sanitizeAuthInput(String(payload.email || '')).replace(/\s+/g, '').toLowerCase();
      const cleanNic = sanitizeAuthInput(String(payload.nicNumber || '')).replace(/\s+/g, '').toUpperCase();
      const cleanWa = sanitizeAuthInput(String(payload.whatsapp || ''));
      const res = await sbRpc<{ success?: boolean; error?: string; id?: string; requested_promo_code?: string }>(
        env,
        'register_pending_publisher',
        {
          p_full_name: sanitizeAuthInput(String(payload.fullName || '')),
          p_date_of_birth: String(payload.dateOfBirth || '').trim(),
          p_nic_number: cleanNic,
          p_whatsapp: cleanWa,
          p_email: cleanEmail,
          p_bank_name: String(payload.bankName || '').trim(),
          p_bank_branch: String(payload.bankBranch || '').trim(),
          p_bank_account_holder: String(payload.bankAccountHolder || '').trim(),
          p_bank_account_number: String(payload.bankAccountNumber || '').trim(),
          p_channel_url: String(payload.channelUrl || '').trim(),
          p_requested_promo_code: String(payload.requestedPromoCode || '').trim(),
          p_notes: String(payload.notes || '').trim(),
        }
      );
      return { status: 200, body: { ok: res.ok, data: res.data, error: res.error } };
    }

    case 'login_publisher': {
      const dbMissing = requireDbConfigured();
      if (dbMissing) return dbMissing;
      const rawId = sanitizeAuthInput(String(payload.email || ''));
      const cleanEmail = rawId.replace(/\s+/g, '').toLowerCase();
      const rawPass = sanitizeAuthInput(String(payload.password || ''));
      const noSpace = rawPass.replace(/\s+/g, '');
      const passNormUpper = normalizeSecretCompare(rawPass);
      if (!cleanEmail || !noSpace) {
        return {
          status: 200,
          body: { ok: false, error: 'Please enter both your Username and Password.' },
        };
      }

      // 1) Resolve canonical publisher row by email (case-insensitive), promo code, or WhatsApp
      const pubRes = await sbRest<Record<string, unknown>[]>(env, 'publishers?select=*');
      const pubRows = pubRes.ok && Array.isArray(pubRes.data) ? pubRes.data : [];
      const inputPhone = normalizeFullPhone(rawId);
      const upperCode = rawId.replace(/\s+/g, '').toUpperCase();

      const candidatePub =
        pubRows.find((r) => {
          const rEmail = sanitizeAuthInput(String(r.email || ''))
            .replace(/\s+/g, '')
            .toLowerCase();
          const rPromo = sanitizeAuthInput(String(r.promo_code || r.requested_promo_code || ''))
            .replace(/\s+/g, '')
            .toUpperCase();
          const rWa = normalizeFullPhone(String(r.whatsapp || ''));
          return (
            (Boolean(rEmail) && rEmail === cleanEmail) ||
            (Boolean(rPromo) && rPromo === upperCode) ||
            (inputPhone.length >= 9 && rWa === inputPhone)
          );
        }) || null;

      const emailCandidates = dedupeStrings([
        candidatePub ? String(candidatePub.email || '').trim() : null,
        candidatePub ? String(candidatePub.email || '').trim().toLowerCase() : null,
        cleanEmail,
      ]);

      const passCandidatesList = [
        rawPass,
        noSpace,
        noSpace.toUpperCase(),
        noSpace.toLowerCase(),
        passNormUpper,
      ];
      if (candidatePub) {
        const dbNicRaw = String(candidatePub.nic_number || '');
        if (dbNicRaw && normalizeSecretCompare(dbNicRaw) === passNormUpper) {
          passCandidatesList.push(dbNicRaw, dbNicRaw.trim());
        }
      }
      const candidates = dedupeStrings(passCandidatesList);

      let matched: { success?: boolean; token?: string; error?: string } | null = null;
      let lastErr = '';
      let rpcAvailable = false;

      for (const emailCand of emailCandidates) {
        for (const pass of candidates) {
          const res = await sbRpc<unknown>(env, 'verify_publisher_login', {
            p_email: emailCand,
            p_password: pass,
          });
          if (res.ok) rpcAvailable = true;
          const parsed = unwrapRpcData<{ success?: boolean; token?: string; error?: string }>(
            res.data
          );
          if (res.ok && parsed?.success && parsed?.token) {
            matched = parsed;
            break;
          }
          lastErr = parsed?.error || (!res.ok ? res.error || '' : '') || lastErr;
        }
        if (matched) break;
      }

      // 2) Fallback when publisher row matches NIC directly (e.g., pending/deactivated clarity or RPC offline)
      if (!matched?.token && candidatePub) {
        const dbNicNorm = normalizeSecretCompare(String(candidatePub.nic_number || ''));
        const nicMatches =
          (Boolean(dbNicNorm) && dbNicNorm === passNormUpper) ||
          String(candidatePub.nic_number || '').trim() === rawPass.trim();

        if (nicMatches) {
          const approval = String(candidatePub.approval_status || 'approved');
          const activeFlag = Boolean(candidatePub.is_active);
          if (approval === 'pending') {
            return {
              status: 200,
              body: {
                ok: false,
                error: 'Your Content Creator application is pending Admin approval.',
              },
            };
          }
          if (approval === 'rejected' || !activeFlag) {
            return {
              status: 200,
              body: {
                ok: false,
                error: 'This Content Creator account is inactive. Please contact the Administrator.',
              },
            };
          }
          if (!rpcAvailable && candidatePub.id) {
            const fallbackPubToken = `gw_pub:${String(candidatePub.id)}`;
            const { gatewayToken, setCookie } = await issueUpdatedSession({
              publisherToken: fallbackPubToken,
            });
            return {
              status: 200,
              setCookie,
              body: { ok: true, gatewayToken, publisherToken: fallbackPubToken },
            };
          }
        }
      }

      if (!matched?.token) {
        return {
          status: 200,
          body: { ok: false, error: lastErr || 'Invalid Username or Password.' },
        };
      }
      const { gatewayToken, setCookie } = await issueUpdatedSession({
        publisherToken: String(matched.token),
      });
      return {
        status: 200,
        setCookie,
        body: { ok: true, gatewayToken, publisherToken: matched.token },
      };
    }

    case 'logout_publisher': {
      const { gatewayToken, setCookie, setCookies } = await issueUpdatedSession({
        publisherToken: undefined,
      });
      return { status: 200, setCookie, setCookies, body: { ok: true, gatewayToken } };
    }

    case 'fetch_publisher_dashboard': {
      const token = String(payload.token || claims?.publisherToken || '');
      if (!token) return { status: 200, body: { ok: false, error: 'SESSION_INVALID' } };
      if (token.startsWith('gw_pub:') && claims?.publisherToken === token) {
        const pubId = token.slice('gw_pub:'.length);
        const [pRes, cRes, wRes, nRes] = await Promise.all([
          sbRest<Record<string, unknown>[]>(
            env,
            `publishers?select=*&id=eq.${encodeURIComponent(pubId)}&limit=1`
          ),
          sbRest<Record<string, unknown>[]>(
            env,
            `publisher_commissions?select=*&publisher_id=eq.${encodeURIComponent(pubId)}&order=earned_at.desc`
          ),
          sbRest<Record<string, unknown>[]>(
            env,
            `publisher_withdrawals?select=*&publisher_id=eq.${encodeURIComponent(pubId)}&order=requested_at.desc`
          ),
          sbRest<Record<string, unknown>[]>(
            env,
            `publisher_notifications?select=*&publisher_id=eq.${encodeURIComponent(pubId)}&order=created_at.desc`
          ),
        ]);
        const pub = pRes.ok ? pRes.data?.[0] : null;
        if (!pub) return { status: 200, body: { ok: false, error: 'SESSION_INVALID' } };
        const salesRows = Array.isArray(cRes.data) ? cRes.data : [];
        const wdRows = Array.isArray(wRes.data) ? wRes.data : [];
        const notifRows = Array.isArray(nRes.data) ? nRes.data : [];
        const mainBalance = salesRows
          .filter((s) => !s.withdrawal_id)
          .reduce((acc, s) => acc + Number(s.commission_amount ?? 0), 0);
        const pendingBalance = wdRows
          .filter((w) => w.status !== 'completed')
          .reduce((acc, w) => acc + Number(w.amount ?? 0), 0);
        const completedTotal = wdRows
          .filter((w) => w.status === 'completed')
          .reduce((acc, w) => acc + Number(w.amount ?? 0), 0);
        return {
          status: 200,
          body: {
            ok: true,
            data: {
              success: true,
              publisher: {
                id: pub.id,
                fullName: pub.full_name,
                dateOfBirth: pub.date_of_birth,
                whatsapp: pub.whatsapp,
                email: pub.email,
                bankName: pub.bank_name,
                bankBranch: pub.bank_branch,
                bankAccountHolder: pub.bank_account_holder,
                bankAccountNumber: pub.bank_account_number,
                promoCode: pub.promo_code,
                discountType: pub.discount_type,
                discountValue: Number(pub.discount_value ?? 0),
                commissionType: pub.commission_type,
                commissionValue: Number(pub.commission_value ?? 0),
                commissionBase: pub.commission_base,
                payhereFeePercent: Number(pub.payhere_fee_percent ?? 4),
                serviceFeeType: pub.service_fee_type,
                serviceFeeValue: Number(pub.service_fee_value ?? 0),
                transactionFeeType: pub.transaction_fee_type,
                transactionFeeValue: Number(pub.transaction_fee_value ?? 0),
                isLifetime: Boolean(pub.is_lifetime),
                validUntil: pub.valid_until,
                allowedPackages: pub.allowed_packages || [],
                channelUrl: pub.channel_url,
                isActive: Boolean(pub.is_active),
                createdAt: pub.created_at,
              },
              balances: {
                mainBalance,
                pendingBalance,
                completedTotal,
                thisMonthEarned: mainBalance + pendingBalance + completedTotal,
                totalReferrals: salesRows.length,
              },
              sales: salesRows,
              withdrawals: wdRows,
              notifications: notifRows,
            },
          },
        };
      }
      const res = await sbRpc(env, 'get_publisher_dashboard', { p_token: token });
      return { status: 200, body: { ok: res.ok, data: res.data, error: res.error } };
    }

    case 'request_publisher_withdrawal': {
      const token = String(payload.token || claims?.publisherToken || '');
      if (!token) return { status: 200, body: { ok: false, error: 'SESSION_INVALID' } };
      const res = await sbRpc(env, 'request_publisher_withdrawal', { p_token: token });
      return { status: 200, body: { ok: res.ok, data: res.data, error: res.error } };
    }

    case 'mark_publisher_notifications_read': {
      const token = String(payload.token || claims?.publisherToken || '');
      if (!token) return { status: 200, body: { ok: false } };
      if (token.startsWith('gw_pub:') && claims?.publisherToken === token) {
        const pubId = token.slice('gw_pub:'.length);
        await sbRest(env, `publisher_notifications?publisher_id=eq.${encodeURIComponent(pubId)}`, {
          method: 'PATCH',
          body: { is_read: true },
        }).catch(() => {});
        return { status: 200, body: { ok: true } };
      }
      await sbRpc(env, 'mark_publisher_notifications_read', { p_token: token });
      return { status: 200, body: { ok: true } };
    }

    // -------------------- CHAT & STORAGE ATTACHMENT HELPERS --------------------
    case 'upload_support_attachment': {
      const folder = String(payload.folder || 'live-chat');
      const allowedFolders = ['live-chat', 'support-tickets', 'slips'];
      const safeFolder = allowedFolders.includes(folder) ? folder : 'live-chat';
      const entityId = String(payload.entityId || 'general').replace(/[^a-zA-Z0-9_-]/g, '_');
      const attachmentName = String(payload.attachmentName || 'file');
      const attachmentType = String(payload.attachmentType || 'application/octet-stream');
      const attachmentData = String(payload.attachmentData || '');

      const decoded = decodeBase64DataUrl(attachmentData);
      if (!decoded) {
        return {
          status: 200,
          body: { ok: true, attachmentName, attachmentType, attachmentData },
        };
      }
      const ext =
        decoded.contentType === 'application/pdf'
          ? 'pdf'
          : decoded.contentType === 'image/png'
          ? 'png'
          : decoded.contentType === 'image/webp'
          ? 'webp'
          : 'jpg';
      const safeBase = attachmentName
        .replace(/\.[^/.]+$/, '')
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 40) || 'file';
      const storagePath = `${safeFolder}/${entityId}/${Date.now()}_${safeBase}.${ext}`;
      const up = await sbStorageUpload(env, 'payment-slips', storagePath, decoded.bytes, decoded.contentType);
      return {
        status: 200,
        body: {
          ok: true,
          attachmentName,
          attachmentType,
          attachmentData: up.ok && up.publicUrl ? up.publicUrl : attachmentData,
        },
      };
    }

    case 'delete_support_attachments': {
      const urls = Array.isArray(payload.urls) ? (payload.urls as string[]) : [];
      const paths = Array.from(
        new Set(urls.map(extractStoragePathFromPublicUrl).filter((x): x is string => Boolean(x)))
      );
      if (paths.length > 0) {
        await sbStorageDelete(env, 'payment-slips', paths);
      }
      return { status: 200, body: { ok: true } };
    }

    case 'chat_student_snapshot': {
      const studentId = claims?.role === 'student' ? claims.userId : String(payload.studentId || '');
      if (!studentId) return { status: 401, body: { ok: false, error: 'Unauthorized' } };
      const [sessRes, presRes] = await Promise.all([
        sbRest<Record<string, unknown>[]>(
          env,
          `support_chat_sessions?select=*&student_id=eq.${encodeURIComponent(studentId)}&status=eq.active&order=updated_at.desc&limit=1`
        ),
        sbRest<Record<string, unknown>[]>(env, 'support_chat_presence?select=*&id=eq.admin&limit=1'),
      ]);
      const session = sessRes.data?.[0] || null;
      let messages: Record<string, unknown>[] = [];
      if (session?.id) {
        const msgRes = await sbRest<Record<string, unknown>[]>(
          env,
          `support_chat_messages?select=*&session_id=eq.${encodeURIComponent(String(session.id))}&order=created_at.asc&limit=400`
        );
        messages = msgRes.data || [];
      }
      return {
        status: 200,
        body: { ok: true, session, messages, adminPresence: presRes.data?.[0] || null },
      };
    }

    case 'chat_open_student_session': {
      const stu = (payload.student && typeof payload.student === 'object' ? payload.student : {}) as Record<string, unknown>;
      const studentId = claims?.role === 'student' && claims.userId ? claims.userId : String(stu.id || '');
      if (!studentId) return { status: 401, body: { ok: false, error: 'Unauthorized' } };

      const existing = await sbRest<Record<string, unknown>[]>(
        env,
        `support_chat_sessions?select=*&student_id=eq.${encodeURIComponent(studentId)}&status=eq.active&limit=1`
      );
      const nowIso = new Date().toISOString();
      if (existing.ok && existing.data?.[0]) {
        const row = existing.data[0];
        await sbRest(env, `support_chat_sessions?id=eq.${encodeURIComponent(String(row.id))}`, {
          method: 'PATCH',
          body: {
            student_name: stu.name || row.student_name,
            student_username: stu.username || row.student_username,
            student_whatsapp: stu.whatsapp || row.student_whatsapp,
            student_email: stu.email || row.student_email,
            package_tier: stu.packageTier || row.package_tier,
            is_student_online: true,
            student_last_seen_at: nowIso,
          },
        });
        return { status: 200, body: { ok: true, session: row } };
      }

      const newRow = {
        id: `chat_${studentId}_${Date.now()}`,
        student_id: studentId,
        student_name: stu.name || 'Student',
        student_username: stu.username || null,
        student_whatsapp: stu.whatsapp || null,
        student_email: stu.email || null,
        package_tier: stu.packageTier || 'silver',
        status: 'active',
        unread_for_admin: 0,
        unread_for_student: 0,
        is_student_online: true,
        student_last_seen_at: nowIso,
        created_at: nowIso,
        updated_at: nowIso,
      };
      const created = await sbRest<Record<string, unknown>[]>(env, 'support_chat_sessions', {
        method: 'POST',
        prefer: 'return=representation',
        body: newRow,
      });
      return {
        status: 200,
        body: { ok: created.ok, session: created.data?.[0] || newRow, error: created.error },
      };
    }

    case 'chat_send_message': {
      const sessionId = String(payload.sessionId || '');
      const senderRole = claims?.role === 'admin' ? 'admin' : 'student';
      const msgRow = {
        id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        session_id: sessionId,
        sender_role: senderRole,
        sender_name: String(payload.senderName || (senderRole === 'admin' ? 'Admin' : 'Student')),
        text: String(payload.text || ''),
        attachment_name: payload.attachmentName || null,
        attachment_type: payload.attachmentType || null,
        attachment_data: payload.attachmentData || null,
        status: 'delivered',
        created_at: new Date().toISOString(),
      };
      const ins = await sbRest<Record<string, unknown>[]>(env, 'support_chat_messages', {
        method: 'POST',
        prefer: 'return=representation',
        body: msgRow,
      });
      if (ins.ok) {
        const sessRes = await sbRest<Record<string, unknown>[]>(
          env,
          `support_chat_sessions?select=unread_for_admin,unread_for_student&id=eq.${encodeURIComponent(sessionId)}&limit=1`
        );
        const cur = sessRes.data?.[0];
        await sbRest(env, `support_chat_sessions?id=eq.${encodeURIComponent(sessionId)}`, {
          method: 'PATCH',
          body: {
            last_message_text: msgRow.text || (msgRow.attachment_name ? `📎 ${msgRow.attachment_name}` : ''),
            last_message_at: msgRow.created_at,
            unread_for_admin: senderRole === 'student' ? Number(cur?.unread_for_admin || 0) + 1 : 0,
            unread_for_student: senderRole === 'admin' ? Number(cur?.unread_for_student || 0) + 1 : 0,
            updated_at: msgRow.created_at,
          },
        });
      }
      return { status: 200, body: { ok: ins.ok, message: ins.data?.[0] || msgRow, error: ins.error } };
    }

    case 'chat_mark_read': {
      const sessionId = String(payload.sessionId || '');
      const readerRole = claims?.role === 'admin' ? 'admin' : 'student';
      await Promise.all([
        sbRest(
          env,
          `support_chat_messages?session_id=eq.${encodeURIComponent(sessionId)}&sender_role=eq.${
            readerRole === 'admin' ? 'student' : 'admin'
          }`,
          { method: 'PATCH', body: { status: 'seen' } }
        ),
        sbRest(env, `support_chat_sessions?id=eq.${encodeURIComponent(sessionId)}`, {
          method: 'PATCH',
          body: readerRole === 'admin' ? { unread_for_admin: 0 } : { unread_for_student: 0 },
        }),
      ]);
      return { status: 200, body: { ok: true } };
    }

    case 'chat_submit_feedback': {
      const sessionId = String(payload.sessionId || '');
      await sbRest(env, `support_chat_sessions?id=eq.${encodeURIComponent(sessionId)}`, {
        method: 'PATCH',
        body: { feedback: payload.feedback },
      });
      return { status: 200, body: { ok: true } };
    }

    case 'chat_admin_bootstrap': {
      const denied = requireAdmin();
      if (denied) return denied;
      const [sessRes, msgRes, presRes] = await Promise.all([
        sbRest<Record<string, unknown>[]>(
          env,
          'support_chat_sessions?select=*&status=eq.active&order=updated_at.desc'
        ),
        sbRest<Record<string, unknown>[]>(
          env,
          'support_chat_messages?select=*&order=created_at.asc&limit=1000'
        ),
        sbRest<Record<string, unknown>[]>(env, 'support_chat_presence?select=*&id=eq.admin&limit=1'),
      ]);
      return {
        status: 200,
        body: {
          ok: true,
          sessions: sessRes.data || [],
          messages: msgRes.data || [],
          adminPresence: presRes.data?.[0] || null,
        },
      };
    }

    case 'chat_admin_end_session': {
      const denied = requireAdmin();
      if (denied) return denied;
      const sessionId = String(payload.sessionId || '');
      const msgRes = await sbRest<Record<string, unknown>[]>(
        env,
        `support_chat_messages?select=attachment_data&session_id=eq.${encodeURIComponent(sessionId)}`
      );
      const urls = (msgRes.data || [])
        .map((m) => (typeof m.attachment_data === 'string' ? m.attachment_data : null))
        .filter((x): x is string => Boolean(x));
      const paths = Array.from(
        new Set(urls.map(extractStoragePathFromPublicUrl).filter((x): x is string => Boolean(x)))
      );
      if (paths.length > 0) await sbStorageDelete(env, 'payment-slips', paths);
      await sbRest(env, `support_chat_messages?session_id=eq.${encodeURIComponent(sessionId)}`, {
        method: 'DELETE',
      });
      await sbRest(env, `support_chat_sessions?id=eq.${encodeURIComponent(sessionId)}`, {
        method: 'DELETE',
      });
      return { status: 200, body: { ok: true } };
    }

    // -------------------- PUBLISHER LIVE CHAT RPC PROXIES --------------------
    case 'pub_chat_open_session': {
      const pubTok = String(payload.publisherToken || claims?.publisherToken || '');
      const res = await sbRpc(env, 'open_publisher_chat_session', {
        p_publisher_token: pubTok || null,
        p_name: String(payload.name || ''),
        p_email: String(payload.email || ''),
        p_whatsapp: String(payload.whatsapp || ''),
        p_existing_chat_token: payload.chatToken || null,
      });
      return { status: 200, body: { ok: res.ok, data: res.data, error: res.error } };
    }

    case 'pub_chat_snapshot': {
      const pubTok = String(payload.publisherToken || claims?.publisherToken || '');
      const res = await sbRpc(env, 'get_publisher_chat_snapshot', {
        p_session_id: payload.sessionId,
        p_publisher_token: pubTok || null,
        p_chat_token: payload.chatToken || null,
      });
      return { status: 200, body: { ok: res.ok, data: res.data, error: res.error } };
    }

    case 'pub_chat_send': {
      const pubTok = String(payload.publisherToken || claims?.publisherToken || '');
      const res = await sbRpc(env, 'send_publisher_chat_message', {
        p_session_id: payload.sessionId,
        p_message: String(payload.message || ''),
        p_attachment_name: payload.attachmentName || null,
        p_attachment_type: payload.attachmentType || null,
        p_attachment_data: payload.attachmentData || null,
        p_publisher_token: pubTok || null,
        p_chat_token: payload.chatToken || null,
      });
      return { status: 200, body: { ok: res.ok, data: res.data, error: res.error } };
    }

    case 'pub_chat_mark_read': {
      const pubTok = String(payload.publisherToken || claims?.publisherToken || '');
      const res = await sbRpc(env, 'mark_publisher_chat_read', {
        p_session_id: payload.sessionId,
        p_publisher_token: pubTok || null,
        p_chat_token: payload.chatToken || null,
      });
      return { status: 200, body: { ok: res.ok, data: res.data, error: res.error } };
    }

    case 'pub_chat_admin_list': {
      const denied = requireAdmin();
      if (denied) return denied;
      const res = await sbRpc(env, 'admin_list_publisher_chats', {
        p_admin_username: claims?.username || 'admin',
        p_session_id: payload.sessionId || null,
      });
      return { status: 200, body: { ok: res.ok, data: res.data, error: res.error } };
    }

    case 'pub_chat_admin_mark_read': {
      const denied = requireAdmin();
      if (denied) return denied;
      const res = await sbRpc(env, 'admin_mark_publisher_chat_read', {
        p_session_id: payload.sessionId,
        p_admin_username: claims?.username || 'admin',
      });
      return { status: 200, body: { ok: res.ok, data: res.data, error: res.error } };
    }

    case 'pub_chat_admin_send': {
      const denied = requireAdmin();
      if (denied) return denied;
      const res = await sbRpc(env, 'admin_send_publisher_chat_reply', {
        p_session_id: payload.sessionId,
        p_message: String(payload.message || ''),
        p_attachment_name: payload.attachmentName || null,
        p_attachment_type: payload.attachmentType || null,
        p_attachment_data: payload.attachmentData || null,
        p_admin_username: claims?.username || 'admin',
      });
      return { status: 200, body: { ok: res.ok, data: res.data, error: res.error } };
    }

    case 'pub_chat_admin_end': {
      const denied = requireAdmin();
      if (denied) return denied;
      const res = await sbRpc(env, 'admin_end_publisher_chat_session', {
        p_session_id: payload.sessionId,
        p_admin_username: claims?.username || 'admin',
      });
      return { status: 200, body: { ok: res.ok, data: res.data, error: res.error } };
    }

    // -------------------- STUDENT AUTHENTICATED ACTIONS --------------------
    case 'sync_student_study_progress': {
      const denied = requireStudentOrAdmin();
      if (denied) return denied;
      if (claims?.role !== 'student' || !claims.userId) {
        return { status: 200, body: { ok: true, studyProgress: createEmptyStudyProgress() } };
      }
      const studentId = claims.userId;
      const [stuRes, examsRes, qRes, pkgRes] = await Promise.all([
        sbRest<Record<string, unknown>[]>(
          env,
          `students?select=*&id=eq.${encodeURIComponent(studentId)}&limit=1`
        ),
        sbRest<Record<string, unknown>[]>(env, 'ubt_exams?select=*'),
        sbRestPaginated<Record<string, unknown>>(env, 'questions', 'id.asc'),
        sbRest<Record<string, unknown>[]>(env, 'package_configs?select=*'),
      ]);
      const rawStu = stuRes.data?.[0];
      if (!rawStu) return { status: 200, body: { ok: false, error: 'Student not found' } };
      const stu = normalizeStudentRowForClient(rawStu);
      const fallbackMap = stu.study_progress ? null : await loadStudentProgressMap(env);
      const parsed = parseStudyProgress(stu.study_progress || fallbackMap?.[studentId]);
      const { progress: synced, changed } = syncStudentStudyProgress({
        progress: parsed,
        tier: String(stu.package_tier || 'free'),
        isActive: Boolean(stu.is_active),
        examRows: Array.isArray(examsRes.data) ? examsRes.data : [],
        questionRows: Array.isArray(qRes.data) ? qRes.data : [],
        pkgConfigRows: Array.isArray(pkgRes.data) ? pkgRes.data : [],
      });
      if (changed || (!stu.study_progress && !fallbackMap?.[studentId])) {
        await saveStudentProgressRecord(env, studentId, synced);
      }
      return { status: 200, body: { ok: true, studyProgress: synced } };
    }

    case 'record_audio_search': {
      const queryStr = String(payload.query || '').trim().toLowerCase();
      if (!claims || claims.role !== 'student' || !claims.userId) {
        if (claims?.role === 'admin') {
          return { status: 200, body: { ok: true, allowed: true, used: 0, limit: 9999 } };
        }
        return { status: 200, body: { ok: true, allowed: true, guestFallback: true, limit: 10 } };
      }

      const studentId = claims.userId;
      const [stuRes, pkgRes] = await Promise.all([
        sbRest<Record<string, unknown>[]>(
          env,
          `students?select=*&id=eq.${encodeURIComponent(studentId)}&limit=1`
        ),
        sbRest<Record<string, unknown>[]>(env, 'package_configs?select=*'),
      ]);
      const rawStu = stuRes.data?.[0];
      if (!rawStu) return { status: 200, body: { ok: false, allowed: false, error: 'Student not found' } };
      const stu = normalizeStudentRowForClient(rawStu);
      if (stu.is_active !== true) {
        return {
          status: 200,
          body: { ok: false, allowed: false, error: 'Your account is awaiting Admin activation.' },
        };
      }

      const tier = String(stu.package_tier || 'free');
      const limits = getTierDailyLimits(tier, Array.isArray(pkgRes.data) ? pkgRes.data : []);
      const fallbackMap = stu.study_progress ? null : await loadStudentProgressMap(env);
      const prog = parseStudyProgress(stu.study_progress || fallbackMap?.[studentId]);
      const cycleChanged = ensureDailyCycleReset(prog);

      if (!queryStr) {
        if (cycleChanged) await saveStudentProgressRecord(env, studentId, prog);
        return {
          status: 200,
          body: {
            ok: true,
            allowed: limits.audioSearches >= 9999 || prog.audioSearchesToday.length < limits.audioSearches,
            limitReached: limits.audioSearches < 9999 && prog.audioSearchesToday.length >= limits.audioSearches,
            used: prog.audioSearchesToday.length,
            limit: limits.audioSearches,
            studyProgress: prog,
          },
        };
      }

      if (prog.audioSearchesToday.includes(queryStr)) {
        if (cycleChanged) await saveStudentProgressRecord(env, studentId, prog);
        return {
          status: 200,
          body: {
            ok: true,
            allowed: true,
            limitReached: false,
            used: prog.audioSearchesToday.length,
            limit: limits.audioSearches,
            studyProgress: prog,
          },
        };
      }

      if (limits.audioSearches < 9999 && prog.audioSearchesToday.length >= limits.audioSearches) {
        if (cycleChanged) await saveStudentProgressRecord(env, studentId, prog);
        return {
          status: 200,
          body: {
            ok: true,
            allowed: false,
            limitReached: true,
            used: prog.audioSearchesToday.length,
            limit: limits.audioSearches,
            studyProgress: prog,
          },
        };
      }

      // Track searches & activity for ALL tiers (including Gold & Premium unlimited!)
      prog.audioSearchesToday.push(queryStr);
      const deltaMeta = incrementDailyActivityLog(prog, 'books_audio_video', 1, 0);
      await saveStudentProgressRecord(env, studentId, prog, {
        date: deltaMeta.date,
        cycleKey: deltaMeta.cycleKey,
        section: 'books_audio_video',
        amount: 1,
      });

      return {
        status: 200,
        body: {
          ok: true,
          allowed: true,
          limitReached: false,
          used: prog.audioSearchesToday.length,
          limit: limits.audioSearches,
          studyProgress: prog,
        },
      };
    }

    case 'record_dictionary_search': {
      const wordStr = String(payload.word || '').trim().toLowerCase();
      if (!claims || claims.role !== 'student' || !claims.userId) {
        return { status: 200, body: { ok: true, allowed: true, used: 0, limit: 20 } };
      }

      const studentId = claims.userId;
      const [stuRes, pkgRes] = await Promise.all([
        sbRest<Record<string, unknown>[]>(
          env,
          `students?select=*&id=eq.${encodeURIComponent(studentId)}&limit=1`
        ),
        sbRest<Record<string, unknown>[]>(env, 'package_configs?select=*'),
      ]);
      const rawStu = stuRes.data?.[0];
      if (!rawStu) {
        return { status: 200, body: { ok: false, allowed: false, error: 'Student not found' } };
      }
      const stu = normalizeStudentRowForClient(rawStu);
      if (stu.is_active !== true) {
        return {
          status: 200,
          body: { ok: false, allowed: false, error: 'Account pending activation' },
        };
      }

      const tier = String(stu.package_tier || 'free');
      const limits = getTierDailyLimits(tier, Array.isArray(pkgRes.data) ? pkgRes.data : []);
      const fallbackMap = stu.study_progress ? null : await loadStudentProgressMap(env);
      const prog = parseStudyProgress(stu.study_progress || fallbackMap?.[studentId]);
      const cycleChanged = ensureDailyCycleReset(prog);

      if (!wordStr) {
        if (cycleChanged) await saveStudentProgressRecord(env, studentId, prog);
        return {
          status: 200,
          body: {
            ok: true,
            allowed:
              limits.dictionarySearches >= 9999 ||
              prog.dictSearchesToday.length < limits.dictionarySearches,
            used: prog.dictSearchesToday.length,
            limit: limits.dictionarySearches,
            studyProgress: prog,
          },
        };
      }

      if (prog.dictSearchesToday.includes(wordStr)) {
        if (cycleChanged) await saveStudentProgressRecord(env, studentId, prog);
        return {
          status: 200,
          body: {
            ok: true,
            allowed: true,
            used: prog.dictSearchesToday.length,
            limit: limits.dictionarySearches,
            studyProgress: prog,
          },
        };
      }

      if (
        limits.dictionarySearches < 9999 &&
        prog.dictSearchesToday.length >= limits.dictionarySearches
      ) {
        if (cycleChanged) await saveStudentProgressRecord(env, studentId, prog);
        return {
          status: 200,
          body: {
            ok: true,
            allowed: false,
            limitReached: true,
            used: prog.dictSearchesToday.length,
            limit: limits.dictionarySearches,
            studyProgress: prog,
          },
        };
      }

      prog.dictSearchesToday.push(wordStr);
      const deltaMeta = incrementDailyActivityLog(prog, 'dictionary', 1, 0);
      await saveStudentProgressRecord(env, studentId, prog, {
        date: deltaMeta.date,
        cycleKey: deltaMeta.cycleKey,
        section: 'dictionary',
        amount: 1,
      });

      return {
        status: 200,
        body: {
          ok: true,
          allowed: true,
          limitReached: false,
          used: prog.dictSearchesToday.length,
          limit: limits.dictionarySearches,
          studyProgress: prog,
        },
      };
    }

    case 'record_study_activity': {
      const denied = requireStudentOrAdmin();
      if (denied) return denied;
      if (claims?.role !== 'student' || !claims.userId) {
        return { status: 200, body: { ok: true } };
      }
      const rawSection = String(payload.section || '').trim();
      const section: StudyActivitySection =
        rawSection === 'beginner' || rawSection === 'books_audio_video'
          ? rawSection
          : 'beginner';
      const amount = Math.max(1, Math.min(20, Math.floor(Number(payload.amount ?? 1) || 1)));

      const studentId = claims.userId;
      const stuRes = await sbRest<Record<string, unknown>[]>(
        env,
        `students?select=*&id=eq.${encodeURIComponent(studentId)}&limit=1`
      );
      const rawStu = stuRes.data?.[0];
      if (!rawStu) return { status: 200, body: { ok: false, error: 'Student not found' } };
      const stu = normalizeStudentRowForClient(rawStu);
      if (stu.is_active !== true) {
        return { status: 200, body: { ok: false, error: 'Account pending activation' } };
      }

      const fallbackMap = stu.study_progress ? null : await loadStudentProgressMap(env);
      const prog = parseStudyProgress(stu.study_progress || fallbackMap?.[studentId]);
      ensureDailyCycleReset(prog);
      const deltaMeta = incrementDailyActivityLog(prog, section, amount, 0);
      await saveStudentProgressRecord(env, studentId, prog, {
        date: deltaMeta.date,
        cycleKey: deltaMeta.cycleKey,
        section,
        amount,
      });

      return { status: 200, body: { ok: true, studyProgress: prog } };
    }

    case 'record_beginner_chapter_step': {
      const denied = requireStudentOrAdmin();
      if (denied) return denied;
      if (claims?.role !== 'student' || !claims.userId) {
        return { status: 200, body: { ok: true } };
      }
      const chapterId = String(payload.chapterId || '').trim();
      const match = /^chapter([1-5])$/.exec(chapterId);
      if (!match) {
        return { status: 400, body: { ok: false, error: 'Invalid chapterId' } };
      }
      const chapterNum = Number(match[1]);
      const visitedTab =
        typeof payload.visitedTab === 'string' && /^[a-z0-9_]{1,32}$/i.test(payload.visitedTab.trim())
          ? payload.visitedTab.trim()
          : '';
      const completedSet =
        payload.completedSet === 'set1' || payload.completedSet === 'set2' || payload.completedSet === 'set3'
          ? String(payload.completedSet)
          : '';
      const setScore = Math.max(0, Math.floor(Number(payload.setScore ?? 0) || 0));

      const studentId = claims.userId;
      const stuRes = await sbRest<Record<string, unknown>[]>(
        env,
        `students?select=*&id=eq.${encodeURIComponent(studentId)}&limit=1`
      );
      const rawStu = stuRes.data?.[0];
      if (!rawStu) return { status: 200, body: { ok: false, error: 'Student not found' } };
      const stu = normalizeStudentRowForClient(rawStu);
      if (stu.is_active !== true) {
        return { status: 200, body: { ok: false, error: 'Account pending activation' } };
      }

      const fallbackMap = stu.study_progress ? null : await loadStudentProgressMap(env);
      const prog = parseStudyProgress(stu.study_progress || fallbackMap?.[studentId]);
      const now = new Date();
      ensureDailyCycleReset(prog, now);
      evaluateBeginnerChapterUnlocks(prog, now);

      const tier = String(stu.package_tier || 'free').toLowerCase();
      const isPaidUnlimited = ['silver', 'gold', 'premium'].includes(tier);
      if (!isPaidUnlimited && chapterNum > (prog.beginnerUnlockedCount || 1)) {
        return {
          status: 200,
          body: {
            ok: false,
            error: 'පෙර පාඩම අවසන් කර පැය 24ක් ගතවීමෙන් පසුව මෙම පාඩම විවෘත වේ.',
            studyProgress: prog,
          },
        };
      }

      if (!prog.beginnerChapterProgress || typeof prog.beginnerChapterProgress !== 'object') {
        prog.beginnerChapterProgress = {};
      }
      const prevEntry = prog.beginnerChapterProgress[chapterId] || {
        visitedTabs: [],
        completedSets: [],
        setScores: {},
      };
      const nextVisited = [...prevEntry.visitedTabs];
      let stepChanged = false;
      if (visitedTab && !nextVisited.includes(visitedTab) && nextVisited.length < 15) {
        nextVisited.push(visitedTab);
        stepChanged = true;
      }
      const nextSets = [...prevEntry.completedSets];
      const nextScores = { ...prevEntry.setScores };
      if (completedSet) {
        if (!nextSets.includes(completedSet)) {
          nextSets.push(completedSet);
          stepChanged = true;
        }
        const prevScore = Number(nextScores[completedSet] ?? -1);
        if (setScore > prevScore) {
          nextScores[completedSet] = setScore;
          stepChanged = true;
        }
      }

      prog.beginnerChapterProgress[chapterId] = {
        visitedTabs: nextVisited,
        completedSets: nextSets,
        setScores: nextScores,
      };

      if (stepChanged) {
        await saveStudentProgressRecord(env, studentId, prog);
      }

      return { status: 200, body: { ok: true, studyProgress: prog } };
    }

    case 'complete_beginner_chapter': {
      const denied = requireStudentOrAdmin();
      if (denied) return denied;
      if (claims?.role !== 'student' || !claims.userId) {
        return { status: 200, body: { ok: true } };
      }
      const chapterId = String(payload.chapterId || '').trim();
      const match = /^chapter([1-5])$/.exec(chapterId);
      if (!match) {
        return { status: 400, body: { ok: false, error: 'Invalid chapterId' } };
      }
      const chapterNum = Number(match[1]);
      const studentId = claims.userId;
      const stuRes = await sbRest<Record<string, unknown>[]>(
        env,
        `students?select=*&id=eq.${encodeURIComponent(studentId)}&limit=1`
      );
      const rawStu = stuRes.data?.[0];
      if (!rawStu) return { status: 200, body: { ok: false, error: 'Student not found' } };
      const stu = normalizeStudentRowForClient(rawStu);
      if (stu.is_active !== true) {
        return { status: 200, body: { ok: false, error: 'Account pending activation' } };
      }

      const fallbackMap = stu.study_progress ? null : await loadStudentProgressMap(env);
      const prog = parseStudyProgress(stu.study_progress || fallbackMap?.[studentId]);
      const now = new Date();
      ensureDailyCycleReset(prog, now);
      evaluateBeginnerChapterUnlocks(prog, now);

      const tier = String(stu.package_tier || 'free').toLowerCase();
      const isPaidUnlimited = ['silver', 'gold', 'premium'].includes(tier);
      if (!isPaidUnlimited && chapterNum > (prog.beginnerUnlockedCount || 1)) {
        return {
          status: 200,
          body: {
            ok: false,
            error: 'පෙර පාඩම අවසන් කර පැය 24ක් ගතවීමෙන් පසුව මෙම පාඩම විවෘත වේ.',
            studyProgress: prog,
          },
        };
      }

      const stepProg = prog.beginnerChapterProgress?.[chapterId];
      const visitedCount = Array.isArray(stepProg?.visitedTabs) ? stepProg.visitedTabs.length : 0;
      const completedSetsArr = Array.isArray(stepProg?.completedSets) ? stepProg.completedSets : [];
      const hasAllSets = (['set1', 'set2', 'set3'] as const).every((s) =>
        completedSetsArr.includes(s)
      );
      if (!isPaidUnlimited && (visitedCount < 9 || !hasAllSets)) {
        return {
          status: 200,
          body: {
            ok: false,
            error:
              'මෙම පාඩමේ සියලුම කොටස් (9/9) අධ්‍යයනය කර පැවරුම් කට්ටල 3ම සම්පූර්ණ කළ පසුව පමණක් ඊළඟ පාඩම පැය 24කින් අන්ලොක් වේ.',
            studyProgress: prog,
          },
        };
      }

      if (!prog.beginnerCompletedChapters[chapterId]) {
        prog.beginnerCompletedChapters[chapterId] = now.toISOString();
      }
      if (prog.beginnerNewlyUnlockedChapterId === chapterId) {
        prog.beginnerSeenUnlockChapterId = chapterId;
      }
      evaluateBeginnerChapterUnlocks(prog, now);

      const deltaMeta = incrementDailyActivityLog(prog, 'beginner', 1, 0, now);
      await saveStudentProgressRecord(env, studentId, prog, {
        date: deltaMeta.date,
        cycleKey: deltaMeta.cycleKey,
        section: 'beginner',
        amount: 1,
      });

      return { status: 200, body: { ok: true, studyProgress: prog } };
    }

    case 'ack_beginner_chapter_unlock': {
      const denied = requireStudentOrAdmin();
      if (denied) return denied;
      if (claims?.role !== 'student' || !claims.userId) {
        return { status: 200, body: { ok: true } };
      }
      const studentId = claims.userId;
      const stuRes = await sbRest<Record<string, unknown>[]>(
        env,
        `students?select=*&id=eq.${encodeURIComponent(studentId)}&limit=1`
      );
      const rawStu = stuRes.data?.[0];
      if (!rawStu) return { status: 200, body: { ok: false, error: 'Student not found' } };
      const stu = normalizeStudentRowForClient(rawStu);
      const fallbackMap = stu.study_progress ? null : await loadStudentProgressMap(env);
      const prog = parseStudyProgress(stu.study_progress || fallbackMap?.[studentId]);
      const targetChapter = String(
        payload.chapterId || prog.beginnerNewlyUnlockedChapterId || ''
      ).trim();
      if (/^chapter[1-5]$/.test(targetChapter)) {
        prog.beginnerSeenUnlockChapterId = targetChapter;
        await saveStudentProgressRecord(env, studentId, prog);
      }
      return { status: 200, body: { ok: true, studyProgress: prog } };
    }

    case 'save_lecturer_lesson_progress': {
      const denied = requireStudentOrAdmin();
      if (denied) return denied;
      if (claims?.role !== 'student' || !claims.userId) {
        return { status: 200, body: { ok: true } };
      }
      const studentId = claims.userId;
      const courseId = String(payload.courseId || '').trim();
      const lessonId = String(payload.lessonId || '').trim();
      if (!courseId || !lessonId) {
        return { status: 400, body: { ok: false, error: 'Missing courseId or lessonId' } };
      }

      const watched = Boolean(payload.watched);
      const watchedSeconds = Math.max(0, Number(payload.watchedSeconds ?? 0) || 0);
      const durationSeconds = Math.max(0, Number(payload.durationSeconds ?? 0) || 0);
      const lastPositionSeconds = Math.max(0, Number(payload.lastPositionSeconds ?? 0) || 0);
      const nowIso = new Date().toISOString();

      // 1) Upsert into dedicated lecturer_lesson_progress table
      const progressRowId = `llp_${studentId}_${lessonId}`;
      const existingProgressRes = await sbRest<Record<string, unknown>[]>(
        env,
        `lecturer_lesson_progress?select=*&student_id=eq.${encodeURIComponent(studentId)}&lesson_id=eq.${encodeURIComponent(lessonId)}&limit=1`
      ).catch(() => ({ ok: false, data: [] as Record<string, unknown>[] }));
      const existingRow = existingProgressRes.data?.[0];
      const finalWatched = Boolean(watched || existingRow?.watched);
      const completedAt =
        (typeof existingRow?.completed_at === 'string' && existingRow.completed_at) ||
        (finalWatched ? nowIso : null);

      await sbRest(env, 'lecturer_lesson_progress', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: {
          id: existingRow?.id ? String(existingRow.id) : progressRowId,
          student_id: studentId,
          course_id: courseId,
          lesson_id: lessonId,
          watched: finalWatched,
          watched_seconds: Math.max(Number(existingRow?.watched_seconds ?? 0), watchedSeconds),
          duration_seconds: Math.max(Number(existingRow?.duration_seconds ?? 0), durationSeconds),
          last_position_seconds: lastPositionSeconds,
          completed_at: completedAt,
          updated_at: nowIso,
        },
      }).catch(() => {});

      // 2) Also persist in students.study_progress fallback store so UI stays 100% synced even if table is migrated later
      const stuRes = await sbRest<Record<string, unknown>[]>(
        env,
        `students?select=*&id=eq.${encodeURIComponent(studentId)}&limit=1`
      );
      const rawStu = stuRes.data?.[0];
      let updatedProg: StudentStudyProgressData | undefined;
      if (rawStu) {
        const stu = normalizeStudentRowForClient(rawStu);
        const fallbackMap = stu.study_progress ? null : await loadStudentProgressMap(env);
        const prog = parseStudyProgress(stu.study_progress || fallbackMap?.[studentId]);
        if (!prog.lecturerWatchedLessons) prog.lecturerWatchedLessons = {};
        if (!prog.lecturerLessonPositions) prog.lecturerLessonPositions = {};
        if (finalWatched && !prog.lecturerWatchedLessons[lessonId]) {
          prog.lecturerWatchedLessons[lessonId] = completedAt || nowIso;
        }
        prog.lecturerLessonPositions[lessonId] = Math.round(lastPositionSeconds);
        let deltaMeta: { date: string; cycleKey: string } | null = null;
        if (watched && !existingRow?.watched) {
          deltaMeta = incrementDailyActivityLog(prog, 'books_audio_video', 1, 0);
        }
        await saveStudentProgressRecord(
          env,
          studentId,
          prog,
          deltaMeta
            ? {
                date: deltaMeta.date,
                cycleKey: deltaMeta.cycleKey,
                section: 'books_audio_video',
                amount: 1,
              }
            : undefined
        );
        updatedProg = prog;
      }

      return {
        status: 200,
        body: {
          ok: true,
          progress: {
            lessonId,
            courseId,
            watched: finalWatched,
            watchedSeconds,
            durationSeconds,
            lastPositionSeconds,
            completedAt: completedAt || undefined,
            updatedAt: nowIso,
          },
          studyProgress: updatedProg,
        },
      };
    }

    case 'record_question_solved': {
      const denied = requireStudentOrAdmin();
      if (denied) return denied;
      if (claims?.role === 'student' && claims.userId) {
        const studentId = claims.userId;
        const questionId = typeof payload.questionId === 'string' ? payload.questionId.trim() : '';
        const stuRes = await sbRest<Record<string, unknown>[]>(
          env,
          `students?select=*&id=eq.${encodeURIComponent(studentId)}&limit=1`
        );
        const rawStu = stuRes.data?.[0];
        if (rawStu) {
          const stu = normalizeStudentRowForClient(rawStu);
          if (stu.is_active !== true) {
            return { status: 200, body: { ok: false, error: 'Account pending activation' } };
          }
          const fallbackMap = stu.study_progress ? null : await loadStudentProgressMap(env);
          const prog = parseStudyProgress(stu.study_progress || fallbackMap?.[studentId]);
          ensureDailyCycleReset(prog);

          if (questionId) {
            const wasInNew = prog.questionNewIds.includes(questionId);
            if (wasInNew) {
              prog.questionNewIds = prog.questionNewIds.filter((id) => id !== questionId);
            }
            if (!prog.questionCompletedIds.includes(questionId)) {
              prog.questionCompletedIds.push(questionId);
            }
            if (wasInNew && prog.questionNewIds.length === 0) {
              // Mark batch cycle depleted today so next unlock waits until the NEXT 8:00 AM
              prog.questionBatchCycle = getColombo8amCycleKey();
              prog.questionLastCompletedAt = new Date().toISOString();
            }
          }

          prog.questionsUsedTodayCount += 1;
          const deltaMeta = incrementDailyActivityLog(prog, 'questions', 1, 0);
          await saveStudentProgressRecord(env, studentId, prog, {
            date: deltaMeta.date,
            cycleKey: deltaMeta.cycleKey,
            section: 'questions',
            amount: 1,
          });

          const nextTotal = Math.max(
            Number(stu.total_questions_solved ?? 0) + 1,
            Number(payload.totalQuestionsSolved ?? 1)
          );

          await sbRest(env, `students?id=eq.${encodeURIComponent(studentId)}`, {
            method: 'PATCH',
            body: {
              daily_questions_solved_today: prog.questionsUsedTodayCount,
              total_questions_solved: nextTotal,
              last_active_date: getColomboDateKey(),
            },
          });

          return { status: 200, body: { ok: true, studyProgress: prog } };
        }
      }
      return { status: 200, body: { ok: true } };
    }

    case 'record_exam_attempt': {
      const denied = requireStudentOrAdmin();
      if (denied) return denied;
      const row = payload.attemptRow as Record<string, unknown>;
      if (!row || !claims?.userId) return { status: 400, body: { ok: false, error: 'Missing attempt row' } };
      const ins = await sbRest(env, 'exam_attempts', {
        method: 'POST',
        body: { ...row, user_id: claims.userId },
      });

      let updatedProgress: StudentStudyProgressData | undefined;
      if (claims.role === 'student' && row.exam_id) {
        const studentId = claims.userId;
        const examId = String(row.exam_id);
        const totalQuestions = Math.max(0, Math.floor(Number(row.total_questions ?? 0) || 0));
        const stuRes = await sbRest<Record<string, unknown>[]>(
          env,
          `students?select=*&id=eq.${encodeURIComponent(studentId)}&limit=1`
        );
        const rawStu = stuRes.data?.[0];
        if (rawStu) {
          const stu = normalizeStudentRowForClient(rawStu);
          const fallbackMap = stu.study_progress ? null : await loadStudentProgressMap(env);
          const prog = parseStudyProgress(stu.study_progress || fallbackMap?.[studentId]);
          ensureDailyCycleReset(prog);
          const wasInNew = prog.ubtNewExamIds.includes(examId);
          if (wasInNew) {
            prog.ubtNewExamIds = prog.ubtNewExamIds.filter((id) => id !== examId);
          }
          if (!prog.ubtCompletedExamIds.includes(examId)) {
            prog.ubtCompletedExamIds.push(examId);
          }
          if (wasInNew && prog.ubtNewExamIds.length === 0) {
            // Mark UBT batch depleted today so next unlock waits until the NEXT 8:00 AM
            prog.ubtBatchCycle = getColombo8amCycleKey();
            prog.ubtLastCompletedAt = new Date().toISOString();
          }

          prog.ubtUsedTodayCount += 1;
          const deltaMeta = incrementDailyActivityLog(prog, 'ubt_exam', 1, totalQuestions);
          await saveStudentProgressRecord(env, studentId, prog, {
            date: deltaMeta.date,
            cycleKey: deltaMeta.cycleKey,
            section: 'ubt_exam',
            amount: 1,
            ubtQuestions: totalQuestions,
          });
          updatedProgress = prog;
        }
      }

      return { status: 200, body: { ok: ins.ok, error: ins.error, studyProgress: updatedProgress } };
    }

    case 'submit_student_review': {
      const denied = requireStudentOrAdmin();
      if (denied) return denied;
      const userId = claims!.userId!;
      if (claims!.role === 'student') {
        const stuRes = await sbRest<Record<string, unknown>[]>(
          env,
          `students?select=*&id=eq.${encodeURIComponent(userId)}&limit=1`
        );
        const stu = stuRes.data?.[0] ? normalizeStudentRowForClient(stuRes.data[0]) : null;
        if (!stu || stu.is_active !== true) {
          return {
            status: 200,
            body: { ok: false, error: 'Your account is awaiting Admin activation.' },
          };
        }
        const ordersRes = await sbRest<Record<string, unknown>[]>(
          env,
          'payment_orders?select=*&status=eq.approved'
        );
        const hasOwnedApprovedOrder = (ordersRes.data || []).some((o) =>
          doesStudentRowOwnOrderRow(stu, o)
        );
        const isPaid =
          (stu.package_tier !== 'free' &&
            stu.package_valid_until !== 'expired' &&
            stu.package_valid_until !== 'pending') ||
          Boolean(stu.video_package_active) ||
          hasOwnedApprovedOrder;
        if (!isPaid) {
          return {
            status: 200,
            body: { ok: false, error: 'වෙබ් අඩවිය ඇගයීමේ පහසුකම පැකේජයක් මිලදී ගත් සිසුන් සඳහා පමණක් වේ.' },
          };
        }
      }

      const rev = payload.reviewRow as Record<string, unknown>;
      const metaMap = payload.metaMap;
      if (rev) {
        await sbRest(env, 'student_reviews', { method: 'POST', body: rev });
        if (payload.reviewMetaColumns) {
          await sbRest(env, `student_reviews?id=eq.${encodeURIComponent(String(rev.id))}`, {
            method: 'PATCH',
            body: payload.reviewMetaColumns,
          }).catch(() => {});
        }
      }
      if (metaMap) {
        await sbRest(env, 'notification_ads', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates',
          body: {
            id: 'eps_student_reviews_meta',
            title: 'EPS Student Reviews Meta',
            message: JSON.stringify(metaMap),
            image_url: null,
            action_text: null,
            action_url: null,
            target_placement: 'all',
            type: 'info',
            is_active: false,
          },
        });
      }
      return { status: 200, body: { ok: true } };
    }

    case 'acknowledge_review_notifications': {
      const denied = requireStudentOrAdmin();
      if (denied) return denied;
      const reviewIds = Array.isArray(payload.reviewIds) ? (payload.reviewIds as string[]) : [];
      if (payload.metaMap) {
        await sbRest(env, 'notification_ads', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates',
          body: {
            id: 'eps_student_reviews_meta',
            title: 'EPS Student Reviews Meta',
            message: JSON.stringify(payload.metaMap),
            image_url: null,
            action_text: null,
            action_url: null,
            target_placement: 'all',
            type: 'info',
            is_active: false,
          },
        }).catch(() => {});
      }
      if (reviewIds.length > 0) {
        const inClause = reviewIds.map((id) => encodeURIComponent(id)).join(',');
        await sbRest(env, `student_reviews?id=in.(${inClause})`, {
          method: 'PATCH',
          body: { notified_accepted: true },
        }).catch(() => {});
      }
      return { status: 200, body: { ok: true } };
    }

    // -------------------- ADMIN ACTIONS (STRICTLY REQUIRE ADMIN GATEWAY ROLE) --------------------
    case 'admin_verify_payment_session': {
      const denied = requireAdmin();
      if (denied) return denied;
      if (payload.pin) {
        const cleanPin = sanitizeAuthInput(String(payload.pin || '')).replace(/\s+/g, '');
      const res = await sbRpc<{ success?: boolean; token?: string; error?: string }>(
        env,
        'verify_admin_action_pin',
        {
          p_pin: cleanPin,
          p_admin_username: claims?.username || '',
        }
      );
      const parsedPin = unwrapRpcData<{ success?: boolean; token?: string; error?: string }>(res.data);
      if (res.ok && parsedPin?.success && parsedPin.token) {
        const { gatewayToken, setCookie } = await issueUpdatedSession({
          adminPaymentToken: String(parsedPin.token),
        });
        return { status: 200, setCookie, body: { ok: true, gatewayToken, data: parsedPin } };
      }
      return {
        status: 200,
        body: { ok: false, error: parsedPin?.error || res.error || 'PIN verification failed' },
      };
    }
    const cleanAdmPw = sanitizeAuthInput(String(payload.password || ''));
    const res = await sbRpc<{ success?: boolean; token?: string; error?: string }>(
      env,
      'admin_create_payment_session',
      {
        p_username: claims?.username || '',
        p_password: cleanAdmPw,
      }
    );
      const parsedPay = unwrapRpcData<{ success?: boolean; token?: string; error?: string }>(res.data);
      if (res.ok && parsedPay?.success && parsedPay.token) {
        const { gatewayToken, setCookie } = await issueUpdatedSession({
          adminPaymentToken: String(parsedPay.token),
        });
        return { status: 200, setCookie, body: { ok: true, gatewayToken, data: parsedPay } };
      }
      return {
        status: 200,
        body: { ok: false, error: parsedPay?.error || res.error || 'Admin password invalid' },
      };
    }

    case 'admin_list_payhere_notifications': {
      const denied = requireAdmin();
      if (denied) return denied;
      const limit = Number(payload.limit ?? 50);
      const token = claims?.adminPaymentToken;
      if (token) {
        const res = await sbRpc<{ success?: boolean; items?: Record<string, unknown>[] }>(
          env,
          'admin_list_payhere_notifications',
          {
            p_admin_token: token,
            p_limit: limit,
          }
        );
        if (res.ok && res.data?.success && Array.isArray(res.data.items)) {
          return { status: 200, body: { ok: true, data: res.data } };
        }
      }
      const restRes = await sbRest<Record<string, unknown>[]>(
        env,
        `payhere_notifications?select=*&order=received_at.desc&limit=${Math.min(100, Math.max(1, limit))}`
      );
      return {
        status: 200,
        body: {
          ok: restRes.ok,
          data: { success: restRes.ok, items: Array.isArray(restRes.data) ? restRes.data : [] },
          error: restRes.error,
        },
      };
    }

    case 'admin_run_expired_slip_cleanup': {
      const denied = requireAdmin();
      if (denied) return denied;
      const cleanedIds = await runSlipCleanupServer(env);
      return { status: 200, body: { ok: true, cleanedIds } };
    }

    case 'admin_set_student_activation': {
      const denied = requireAdmin();
      if (denied) return denied;
      const targetId = String(payload.studentId || '');
      const active = Boolean(payload.active);
      if (!targetId) return { status: 400, body: { ok: false, error: 'Missing studentId' } };

      const existing = await sbRest<Record<string, unknown>[]>(
        env,
        `students?select=*&id=eq.${encodeURIComponent(targetId)}&limit=1`
      );
      const stu = existing.data?.[0];
      if (!stu) return { status: 200, body: { ok: false, error: 'Student not found' } };

      const nowIso = new Date().toISOString();
      const stuTier = String(stu.package_tier || 'free').toLowerCase();
      const defaultPaidValidity = () => {
        const d = stuTier === 'silver' ? 30 : stuTier === 'gold' ? 180 : 730;
        return new Date(Date.now() + d * 86400000).toISOString().split('T')[0];
      };
      const nextValidUntil =
        active && stu.package_valid_until === 'pending'
          ? stuTier === 'free'
            ? 'free'
            : defaultPaidValidity()
          : !active && stuTier === 'free'
          ? 'pending'
          : stuTier === 'free'
          ? 'free'
          : /^\d{4}-\d{2}-\d{2}$/.test(String(stu.package_valid_until || ''))
          ? String(stu.package_valid_until)
          : defaultPaidValidity();

      const upd = await sbRest(env, `students?id=eq.${encodeURIComponent(targetId)}`, {
        method: 'PATCH',
        body: {
          is_active: active,
          approval_status: active ? 'approved' : 'pending',
          activated_at: active ? nowIso : null,
          package_valid_until: nextValidUntil,
        },
      });
      if (!upd.ok && String(upd.error || '').includes('is_active')) {
        await sbRest(env, `students?id=eq.${encodeURIComponent(targetId)}`, {
          method: 'PATCH',
          body: { package_valid_until: active ? nextValidUntil : 'pending' },
        });
      }

      if (active) {
        try {
          const [examsRes, qRes, progMap] = await Promise.all([
            sbRest<Record<string, unknown>[]>(env, 'ubt_exams?select=*'),
            sbRestPaginated<Record<string, unknown>>(env, 'questions', 'id.asc'),
            loadStudentProgressMap(env),
          ]);
          const parsed = parseStudyProgress(stu.study_progress || progMap[targetId]);
          const { progress: synced } = syncStudentStudyProgress({
            progress: parsed,
            tier: String(stu.package_tier || 'free'),
            isActive: true,
            examRows: Array.isArray(examsRes.data) ? examsRes.data : [],
            questionRows: Array.isArray(qRes.data) ? qRes.data : [],
          });
          await saveStudentProgressRecord(env, targetId, synced);
        } catch {}
      }

      return {
        status: 200,
        body: {
          ok: true,
          isActive: active,
          approvalStatus: active ? 'approved' : 'pending',
          packageValidUntil: nextValidUntil,
          activatedAt: active ? nowIso : undefined,
        },
      };
    }

    case 'admin_mark_student_whatsapp_sent': {
      const denied = requireAdmin();
      if (denied) return denied;
      const targetId = String(payload.studentId || '').trim();
      const sent = payload.sent !== false;
      if (!targetId) return { status: 400, body: { ok: false, error: 'Missing studentId' } };

      const nowIso = sent ? String(payload.nowIso || new Date().toISOString()) : null;
      const sentBy = sent ? claims?.username || 'admin' : null;

      const persistRes = await persistStudentWhatsappSentState(env, targetId, sent, nowIso, sentBy);

      // Sync any approved payment_orders belonging to this student so both consoles stay aligned
      const stuLookup = await sbRest<Record<string, unknown>[]>(
        env,
        `students?select=id,username,whatsapp,email&id=eq.${encodeURIComponent(targetId)}&limit=1`
      );
      const stuRow = Array.isArray(stuLookup.data) ? stuLookup.data[0] : null;
      await sbRest(
        env,
        `payment_orders?student_id=eq.${encodeURIComponent(targetId)}&status=eq.approved`,
        {
          method: 'PATCH',
          body: {
            credentials_sent_at: nowIso,
            credentials_sent_by: sentBy,
          },
        }
      ).catch(() => {});

      if (stuRow?.username) {
        await sbRest(
          env,
          `payment_orders?assigned_username=eq.${encodeURIComponent(String(stuRow.username))}&status=eq.approved`,
          {
            method: 'PATCH',
            body: {
              credentials_sent_at: nowIso,
              credentials_sent_by: sentBy,
            },
          }
        ).catch(() => {});
      }

      if (!persistRes.ok) {
        return {
          status: 200,
          body: {
            ok: false,
            error:
              persistRes.error ||
              'ඩේටාබේස් යාවත්කාලීන කිරීම අසාර්ථකයි. කරුණාකර Supabase SQL කේතය ක්‍රියාත්මක කර නැවත උත්සාහ කරන්න.',
          },
        };
      }

      return {
        status: 200,
        body: {
          ok: true,
          studentId: targetId,
          whatsappSentAt: nowIso,
          whatsappSentBy: sentBy,
          studentColumnUpdated: persistRes.studentColumnUpdated,
          storeUpdated: persistRes.storeUpdated,
        },
      };
    }

    case 'admin_update_student': {
      const denied = requireAdmin();
      if (denied) return denied;
      const studentRow =
        payload.studentRow && typeof payload.studentRow === 'object'
          ? (payload.studentRow as Record<string, unknown>)
          : null;
      const res = await sbRest(env, 'students', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: payload.studentRow,
      });
      if (res.ok && studentRow?.id && (studentRow.username || studentRow.whatsapp)) {
        const sid = String(studentRow.id);
        const credCheck = await sbRest<Array<{ student_id?: string }>>(
          env,
          `student_credentials?select=student_id&student_id=eq.${encodeURIComponent(sid)}&limit=1`
        );
        if (credCheck.ok && Array.isArray(credCheck.data) && credCheck.data.length === 0) {
          const wa = String(studentRow.whatsapp || '').trim();
          const uname = String(studentRow.username || wa).trim();
          if (uname && wa) {
            await sbRpc(env, 'upsert_student_credentials', {
              p_student_id: sid,
              p_nic: uname,
              p_whatsapp: wa,
              p_login_username: uname,
              p_password: wa,
            }).catch(() => {});
          }
        }
      }
      return { status: 200, body: { ok: res.ok, error: res.error } };
    }

    case 'admin_delete_student': {
      const denied = requireAdmin();
      if (denied) return denied;
      const res = await sbRest(env, `students?id=eq.${encodeURIComponent(String(payload.studentId || ''))}`, {
        method: 'DELETE',
      });
      return { status: 200, body: { ok: res.ok, error: res.error } };
    }

    case 'admin_upgrade_student_package': {
      const denied = requireAdmin();
      if (denied) return denied;
      const id = String(payload.studentId || '');
      const nextTier = String(payload.tier || 'free');
      const nowIso = new Date().toISOString();
      const res = await sbRest(env, `students?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: {
          package_tier: nextTier,
          package_valid_until: payload.validUntil,
          is_active: true,
          approval_status: 'approved',
          activated_at: nowIso,
        },
      });
      if (!res.ok && String(res.error || '').includes('is_active')) {
        const fb = await sbRest(env, `students?id=eq.${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: { package_tier: nextTier, package_valid_until: payload.validUntil },
        });
        return { status: 200, body: { ok: fb.ok, error: fb.error } };
      }

      if (res.ok && id) {
        try {
          const [stuRes, examsRes, qRes, progMap] = await Promise.all([
            sbRest<Record<string, unknown>[]>(env, `students?select=*&id=eq.${encodeURIComponent(id)}&limit=1`),
            sbRest<Record<string, unknown>[]>(env, 'ubt_exams?select=*'),
            sbRestPaginated<Record<string, unknown>>(env, 'questions', 'id.asc'),
            loadStudentProgressMap(env),
          ]);
          const parsed = parseStudyProgress(stuRes.data?.[0]?.study_progress || progMap[id]);
          const upgradedParsed: StudentStudyProgressData = {
            ...parsed,
            ubtBatchCycle: '',
            questionBatchCycle: '',
          };
          const { progress: synced } = syncStudentStudyProgress({
            progress: upgradedParsed,
            tier: nextTier,
            isActive: true,
            examRows: Array.isArray(examsRes.data) ? examsRes.data : [],
            questionRows: Array.isArray(qRes.data) ? qRes.data : [],
          });
          await saveStudentProgressRecord(env, id, synced);
        } catch {}
      }

      return { status: 200, body: { ok: res.ok, error: res.error } };
    }

    case 'admin_grant_student_video_access': {
      const denied = requireAdmin();
      if (denied) return denied;
      const studentId = String(payload.studentId || '');
      const active = Boolean(payload.active);
      await sbRest(env, `students?id=eq.${encodeURIComponent(studentId)}`, {
        method: 'PATCH',
        body: active
          ? { video_package_active: true, is_active: true, approval_status: 'approved' }
          : { video_package_active: false },
      }).catch(async () => {
        await sbRest(env, `students?id=eq.${encodeURIComponent(studentId)}`, {
          method: 'PATCH',
          body: { video_package_active: active },
        }).catch(() => {});
      });
      if (active && payload.orderRow) {
        const ordRow = payload.orderRow as Record<string, unknown>;
        const ins = await sbRest(env, 'payment_orders', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates',
          body: ordRow,
        });
        if (!ins.ok && payload.fallbackTier) {
          await sbRest(env, 'payment_orders', {
            method: 'POST',
            prefer: 'resolution=merge-duplicates',
            body: { ...ordRow, package_tier: payload.fallbackTier },
          });
        }
      } else if (!active && Array.isArray(payload.revokeOrderIds) && payload.revokeOrderIds.length > 0) {
        const inClause = (payload.revokeOrderIds as string[]).map((id) => encodeURIComponent(id)).join(',');
        await sbRest(env, `payment_orders?id=in.(${inClause})`, {
          method: 'PATCH',
          body: { status: 'rejected', admin_notes: '[VIDEO_COURSE_ADDON] Revoked by admin' },
        });
      }
      return { status: 200, body: { ok: true } };
    }

    case 'admin_mark_payment_slip_viewed': {
      const denied = requireAdmin();
      if (denied) return denied;
      const res = await sbRest(env, `payment_orders?id=eq.${encodeURIComponent(String(payload.orderId || ''))}`, {
        method: 'PATCH',
        body: { reviewed_at: payload.reviewedAt, slip_delete_at: payload.slipDeleteAt },
      });
      return { status: 200, body: { ok: res.ok, error: res.error } };
    }

    case 'admin_approve_payment_order': {
      const denied = requireAdmin();
      if (denied) return denied;
      const orderId = String(payload.orderId || '');
      const ordPatch: Record<string, unknown> = {
        status: 'approved',
        approved_at: payload.approvedAt,
        reviewed_at: payload.reviewedAt,
        slip_delete_at: payload.slipDeleteAt,
        assigned_username: payload.assignedUsername,
      };
      if (payload.studentId) ordPatch.student_id = payload.studentId;
      let updOrd = await sbRest(env, `payment_orders?id=eq.${encodeURIComponent(orderId)}`, {
        method: 'PATCH',
        body: ordPatch,
      });
      if (!updOrd.ok && String(updOrd.error || '').includes('student_id')) {
        delete ordPatch.student_id;
        updOrd = await sbRest(env, `payment_orders?id=eq.${encodeURIComponent(orderId)}`, {
          method: 'PATCH',
          body: ordPatch,
        });
      }
      if (!updOrd.ok) {
        return { status: 200, body: { ok: false, error: updOrd.error || 'Approve order failed' } };
      }

      if (payload.studentRow && typeof payload.studentRow === 'object') {
        const stuRow: Record<string, unknown> = {
          ...(payload.studentRow as Record<string, unknown>),
          is_active: true,
          approval_status: 'approved',
          activated_at: payload.approvedAt,
        };
        const sRes = await sbRest(env, 'students', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates',
          body: stuRow,
        });
        if (!sRes.ok && String(sRes.error || '').includes('is_active')) {
          const { is_active: _a, approval_status: _b, activated_at: _c, ...legacyStu } = stuRow;
          await sbRest(env, 'students', {
            method: 'POST',
            prefer: 'resolution=merge-duplicates',
            body: legacyStu,
          });
        }
        if (payload.isVideoCourse) {
          await sbRest(env, `students?id=eq.${encodeURIComponent(String(stuRow.id))}`, {
            method: 'PATCH',
            body: { video_package_active: true },
          }).catch(() => {});
        }
        if (payload.upsertCredentials && typeof payload.upsertCredentials === 'object') {
          let shouldUpsertCreds = !Boolean(payload.isExistingStudentAccount);
          if (!shouldUpsertCreds && stuRow.id) {
            const credCheck = await sbRest<Array<{ student_id?: string }>>(
              env,
              `student_credentials?select=student_id&student_id=eq.${encodeURIComponent(String(stuRow.id))}&limit=1`
            );
            if (credCheck.ok && Array.isArray(credCheck.data) && credCheck.data.length === 0) {
              shouldUpsertCreds = true;
            }
          }
          if (shouldUpsertCreds) {
            await sbRpc(env, 'upsert_student_credentials', payload.upsertCredentials as Record<string, unknown>).catch(() => {});
          }
        }
        const stuId = String(stuRow.id || payload.studentId || '').trim();
        const nextTier = String(stuRow.package_tier || 'free');
        if (stuId) {
          try {
            const [examsRes, qRes, progMap] = await Promise.all([
              sbRest<Record<string, unknown>[]>(env, 'ubt_exams?select=*'),
              sbRestPaginated<Record<string, unknown>>(env, 'questions', 'id.asc'),
              loadStudentProgressMap(env),
            ]);
            const parsed = parseStudyProgress(stuRow.study_progress || progMap[stuId]);
            const resetForUpgrade: StudentStudyProgressData = payload.isVideoCourse
              ? parsed
              : { ...parsed, ubtBatchCycle: '', questionBatchCycle: '' };
            const { progress: synced } = syncStudentStudyProgress({
              progress: resetForUpgrade,
              tier: nextTier,
              isActive: true,
              examRows: Array.isArray(examsRes.data) ? examsRes.data : [],
              questionRows: Array.isArray(qRes.data) ? qRes.data : [],
            });
            await saveStudentProgressRecord(env, stuId, synced);
          } catch {}
        }
      }
      return { status: 200, body: { ok: true } };
    }

    case 'admin_accept_payhere_signature': {
      const denied = requireAdmin();
      if (denied) return denied;

      const orderId = String(payload.orderId || '').trim();
      const paymentId = String(payload.paymentId || '').trim();
      const custom1 = String(payload.custom1 || '').trim();
      const custom2 = String(payload.custom2 || '').trim();
      if (!orderId && !paymentId) {
        return { status: 400, body: { ok: false, error: 'Missing PayHere orderId or paymentId' } };
      }

      // 1. Verify webhook notification exists in DB with verified signature & status_code = 2
      const notifQuery = orderId
        ? `payhere_notifications?order_id=eq.${encodeURIComponent(orderId)}&order=received_at.desc&limit=1`
        : `payhere_notifications?payment_id=eq.${encodeURIComponent(paymentId)}&order=received_at.desc&limit=1`;
      const notifRes = await sbRest<Record<string, unknown>[]>(env, notifQuery);
      const notifRow = Array.isArray(notifRes.data) ? notifRes.data[0] : undefined;
      if (!notifRow || Number(notifRow.status_code) !== 2 || notifRow.md5sig_verified !== true) {
        return {
          status: 400,
          body: {
            ok: false,
            error: 'තහවුරු කළ (Verified md5sig & Status 2) PayHere Webhook වාර්තාවක් හමු නොවීය.',
          },
        };
      }

      const rawNotifPayload =
        notifRow.raw_payload && typeof notifRow.raw_payload === 'object'
          ? (notifRow.raw_payload as Record<string, unknown>)
          : {};
      const intentToken = String(notifRow.custom_1 || custom1 || rawNotifPayload.custom_1 || '').trim();
      const effectivePayId = String(notifRow.payment_id || paymentId || orderId).trim();
      const effectiveSig = String(notifRow.md5sig || rawNotifPayload.md5sig || payload.md5sig || '').trim();
      const effectiveAmount = Number(notifRow.payhere_amount ?? payload.amount ?? 0);

      // 1b. Check if this PayHere notification corresponds to Lecturer Course Sale(s)
      const lecFilters = [
        orderId ? `order_id.eq.${encodeURIComponent(orderId)}` : '',
        orderId ? `cart_batch_id.eq.${encodeURIComponent(orderId)}` : '',
        orderId ? `transaction_id.eq.${encodeURIComponent(orderId)}` : '',
        effectivePayId ? `transaction_id.eq.${encodeURIComponent(effectivePayId)}` : '',
      ]
        .filter(Boolean)
        .join(',');

      const matchedLecRes = lecFilters
        ? await sbRest<Record<string, unknown>[]>(
            env,
            `lecturer_sales?or=(${lecFilters})&order=purchased_at.desc`
          ).catch(() => ({ ok: false, data: [] as Record<string, unknown>[] }))
        : { ok: false, data: [] as Record<string, unknown>[] };
      const matchedLecRows = Array.isArray(matchedLecRes.data) ? matchedLecRes.data : [];

      if (
        matchedLecRows.length > 0 ||
        String(notifRow.custom_2 || custom2 || '').toLowerCase() === 'lecturer_course'
      ) {
        if (matchedLecRows.length === 0) {
          return {
            status: 404,
            body: {
              ok: false,
              error: 'මෙම PayHere ගෙවීමට අදාළ ගුරු වීඩියෝ ඇණවුම දත්ත ගබඩාවේ හමු නොවීය.',
            },
          };
        }

        const nowIso = new Date().toISOString();
        const approvedSales: Record<string, unknown>[] = [];
        let buyerStudentRow: Record<string, unknown> | undefined;

        for (const sRow of matchedLecRows) {
          const vDays = Number(sRow.validity_days ?? -1);
          const purchasedAtStr = String(sRow.purchased_at || nowIso);
          const purchasedMs = new Date(purchasedAtStr).getTime();
          const safePurchasedMs = Number.isFinite(purchasedMs) ? purchasedMs : Date.now();
          const expiresIso =
            sRow.access_expires_at ||
            (Number.isFinite(vDays) && vDays > 0
              ? new Date(safePurchasedMs + Math.round(vDays) * 86400000).toISOString()
              : null);

          const salePatch: Record<string, unknown> = {
            status: 'approved',
            approved_at: sRow.approved_at || nowIso,
            access_expires_at: expiresIso,
            payment_method: 'payhere',
            transaction_id: effectivePayId || sRow.transaction_id || orderId,
          };

          const updSaleRes = await sbRest<Record<string, unknown>[]>(
            env,
            `lecturer_sales?id=eq.${encodeURIComponent(String(sRow.id))}`,
            {
              method: 'PATCH',
              prefer: 'return=representation',
              body: salePatch,
            }
          );
          const finalRow =
            Array.isArray(updSaleRes.data) && updSaleRes.data[0]
              ? updSaleRes.data[0]
              : { ...sRow, ...salePatch };
          approvedSales.push(finalRow);

          if (String(sRow.status || '').toLowerCase() !== 'approved' && sRow.lecturer_id) {
            const earning = Number(sRow.lecturer_earning_amount ?? 0);
            const notifBody = {
              id: `ln_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              lecturer_id: String(sRow.lecturer_id),
              status_step: 'sale_credited',
              title: 'PayHere Course Order Approved & Credited',
              message: `Order for "${String(sRow.lesson_title || sRow.module_title || sRow.course_title || 'Video Course')}" by ${String(sRow.student_name || 'Student')} has been approved via PayHere Signature. Net LKR ${earning.toLocaleString('en-US', { minimumFractionDigits: 2 })} credited.`,
              is_read: false,
              created_at: nowIso,
            };
            await sbRest(env, 'lecturer_notifications', {
              method: 'POST',
              body: notifBody,
            }).catch(() => {});
          }

          const stuId = String(sRow.student_user_id || '').trim();
          if (stuId) {
            const stuRes = await sbRest<Record<string, unknown>[]>(
              env,
              `students?select=*&id=eq.${encodeURIComponent(stuId)}&limit=1`
            ).catch(() => ({ ok: false, data: [] as Record<string, unknown>[] }));
            const stu = stuRes.data?.[0];
            if (stu) {
              if (stu.is_active !== true || stu.package_valid_until === 'pending') {
                const stuPatch: Record<string, unknown> = {
                  is_active: true,
                  approval_status: 'approved',
                  activated_at: stu.activated_at || nowIso,
                };
                if (stu.package_valid_until === 'pending') {
                  const stTier = String(stu.package_tier || 'free').toLowerCase();
                  if (stTier === 'free') {
                    stuPatch.package_valid_until = 'free';
                  } else {
                    const d = stTier === 'silver' ? 30 : stTier === 'gold' ? 180 : 730;
                    stuPatch.package_valid_until = new Date(Date.now() + d * 86400000).toISOString().split('T')[0];
                  }
                }
                const updStu = await sbRest<Record<string, unknown>[]>(
                  env,
                  `students?id=eq.${encodeURIComponent(stuId)}`,
                  {
                    method: 'PATCH',
                    prefer: 'return=representation',
                    body: stuPatch,
                  }
                ).catch(() => ({ ok: false, data: [] as Record<string, unknown>[] }));
                buyerStudentRow = updStu.data?.[0] || { ...stu, ...stuPatch };
              } else {
                buyerStudentRow = stu;
              }
            }
          }
        }

        // Keep fallback snapshot in notification_ads synchronized if it exists
        try {
          const snapRes = await sbRest<Array<{ message?: string }>>(
            env,
            `notification_ads?id=eq.eps_lecturer_portal_store&select=message&limit=1`
          );
          const rawMsg = snapRes.data?.[0]?.message;
          if (rawMsg) {
            const parsedSnap = JSON.parse(rawMsg) as {
              sales?: Array<Record<string, unknown>>;
              [key: string]: unknown;
            };
            if (Array.isArray(parsedSnap.sales)) {
              const updatedIds = new Map(approvedSales.map((r) => [String(r.id), r]));
              parsedSnap.sales = parsedSnap.sales.map((s) => {
                const match = updatedIds.get(String(s.id));
                return match
                  ? {
                      ...s,
                      status: 'approved',
                      approvedAt: match.approved_at || nowIso,
                      accessExpiresAt: match.access_expires_at ?? s.accessExpiresAt ?? null,
                      transactionId: match.transaction_id || s.transactionId,
                    }
                  : s;
              });
              await sbRest(env, 'notification_ads', {
                method: 'POST',
                prefer: 'resolution=merge-duplicates',
                body: {
                  id: 'eps_lecturer_portal_store',
                  title: 'EPS Lecturer Portal Store',
                  message: JSON.stringify(parsedSnap),
                  image_url: null,
                  action_text: 'Lecturer Portal',
                  action_url: '/lecturer',
                  target_placement: 'all',
                  type: 'info',
                  is_active: false,
                },
              }).catch(() => {});
            }
          }
        } catch {}

        return {
          status: 200,
          body: {
            ok: true,
            isLecturerCourseOrder: true,
            approvedLecturerSales: approvedSales,
            student: buyerStudentRow,
          },
        };
      }

      // 2. Check existing payment_orders or hydrate from payhere_checkout_intents
      const orderFilters = [
        orderId ? `id.eq.${encodeURIComponent(orderId)}` : '',
        orderId ? `id.eq.${encodeURIComponent(`ord_ph_${orderId}`)}` : '',
        orderId ? `transaction_id.eq.${encodeURIComponent(orderId)}` : '',
        effectivePayId ? `transaction_id.eq.${encodeURIComponent(effectivePayId)}` : '',
      ]
        .filter(Boolean)
        .join(',');

      const existingOrdRes = await sbRest<Record<string, unknown>[]>(
        env,
        `payment_orders?or=(${orderFilters})&order=submitted_at.desc&limit=1`
      );
      let existingOrd = Array.isArray(existingOrdRes.data) ? existingOrdRes.data[0] : undefined;

      let intentRow: Record<string, unknown> | undefined;
      if (intentToken) {
        const intentRes = await sbRest<Record<string, unknown>[]>(
          env,
          `payhere_checkout_intents?intent_token=eq.${encodeURIComponent(intentToken)}&limit=1`
        );
        intentRow = Array.isArray(intentRes.data) ? intentRes.data[0] : undefined;
      }

      const resolvedTierRaw = String(
        existingOrd?.package_tier ||
          intentRow?.package_tier ||
          notifRow.custom_2 ||
          custom2 ||
          'silver'
      ).toLowerCase();
      const resolvedTier = ['silver', 'gold', 'premium', 'video_course'].includes(resolvedTierRaw)
        ? resolvedTierRaw
        : 'silver';
      const isVideoCourseOrder = resolvedTier === 'video_course';

      const studentName = String(
        existingOrd?.full_name ||
          intentRow?.full_name ||
          rawNotifPayload.customer_name ||
          'EPS Student'
      ).trim();
      const studentWhatsapp = String(
        existingOrd?.whatsapp ||
          intentRow?.whatsapp ||
          rawNotifPayload.customer_phone ||
          ''
      ).trim();
      const studentEmail = String(
        existingOrd?.email ||
          intentRow?.email ||
          rawNotifPayload.customer_email ||
          `${studentWhatsapp.replace(/\D/g, '') || 'student'}@epssrilanka.lk`
      ).trim();
      const studentNic = String(existingOrd?.nic || intentRow?.nic || '').trim();
      const studentCity = String(existingOrd?.city || intentRow?.city || '').trim();

      // 3. Look up package duration & resolve exact packageValidUntil
      const pkgsRes = await sbRest<Record<string, unknown>[]>(
        env,
        `packages?tier=eq.${encodeURIComponent(resolvedTier)}&select=duration_days&limit=1`
      );
      const pkgRow = Array.isArray(pkgsRes.data) ? pkgsRes.data[0] : undefined;
      const defaultDurationDays =
        resolvedTier === 'silver' ? 30 : resolvedTier === 'gold' ? 180 : 730;
      const rawPkgDuration = Number(pkgRow?.duration_days ?? defaultDurationDays);
      const durationDays = isVideoCourseOrder
        ? 730
        : resolvedTier === 'premium'
        ? (rawPkgDuration > 0 && rawPkgDuration <= 730 ? rawPkgDuration : 730)
        : rawPkgDuration > 0
        ? rawPkgDuration
        : defaultDurationDays;

      // 4. Find or create matching student account in students table
      const allStuRes = await sbRest<Record<string, unknown>[]>(env, 'students?select=*');
      const allStudents = Array.isArray(allStuRes.data) ? allStuRes.data : [];
      const normalizeDigits = (val: string) => {
        const d = val.replace(/\D/g, '');
        return d.length >= 9 ? d.slice(-9) : d;
      };
      const waTail = normalizeDigits(studentWhatsapp);

      const matchedStudent = allStudents.find((s) => {
        if (existingOrd?.student_id && s.id === existingOrd.student_id) return true;
        if (waTail && normalizeDigits(String(s.whatsapp || '')) === waTail) return true;
        if (
          studentNic &&
          String(s.username || '').trim().toLowerCase() === studentNic.toLowerCase()
        ) {
          return true;
        }
        return false;
      });

      const isNewStudent = !matchedStudent;
      const nowIso = new Date().toISOString();
      const todayIso = nowIso.split('T')[0];

      // Compute expiry: if renewing SAME active tier within 2 days of expiry, extend from existing expiry date
      let validity = new Date(Date.now() + durationDays * 86400000).toISOString().split('T')[0];
      if (!isVideoCourseOrder && matchedStudent) {
        const existingNorm = normalizeStudentRowForClient(matchedStudent);
        const existingTierNorm = String(existingNorm.package_tier || 'free').toLowerCase();
        const existingValidNorm = String(existingNorm.package_valid_until || '');
        if (
          existingTierNorm === resolvedTier.toLowerCase() &&
          /^\d{4}-\d{2}-\d{2}$/.test(existingValidNorm) &&
          existingValidNorm >= todayIso
        ) {
          const baseMs = Date.parse(`${existingValidNorm}T00:00:00.000Z`);
          const todayMs = Date.parse(`${todayIso}T00:00:00.000Z`);
          const remDays = Math.ceil((baseMs - todayMs) / 86400000);
          if (remDays <= 2 && !Number.isNaN(baseMs)) {
            validity = new Date(baseMs + durationDays * 86400000).toISOString().split('T')[0];
          }
        }
      }

      const studentIdToSync = matchedStudent
        ? String(matchedStudent.id)
        : `user_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const assignedUsername =
        String(
          matchedStudent?.username ||
            existingOrd?.assigned_username ||
            studentNic ||
            `eps_${(studentName.split(' ')[0] || 'stu').toLowerCase().replace(/[^a-z0-9]/g, '') || 'stu'}_${Math.floor(100 + Math.random() * 900)}`
        ).trim();

      const preservedTier = String(matchedStudent?.package_tier || 'free');
      const preservedValidUntil = matchedStudent
        ? String(normalizeStudentRowForClient(matchedStudent).package_valid_until || 'free')
        : 'free';

      const nextPkgTier = isVideoCourseOrder ? preservedTier : resolvedTier;
      const nextValidUntil = isVideoCourseOrder ? preservedValidUntil : validity;
      const nextVideoActive = isVideoCourseOrder
        ? true
        : Boolean(matchedStudent?.video_package_active);

      const studentRowToSave: Record<string, unknown> = matchedStudent
        ? {
            ...matchedStudent,
            id: studentIdToSync,
            name: studentName || matchedStudent.name,
            email: studentEmail || matchedStudent.email,
            whatsapp: studentWhatsapp || matchedStudent.whatsapp,
            package_tier: nextPkgTier,
            username: assignedUsername,
            package_valid_until: nextValidUntil,
            video_package_active: nextVideoActive,
            is_active: true,
            approval_status: 'approved',
            activated_at: nowIso,
          }
        : {
            id: studentIdToSync,
            name: studentName,
            email: studentEmail,
            whatsapp: studentWhatsapp || 'N/A',
            role: 'student',
            package_tier: nextPkgTier,
            username: assignedUsername,
            package_valid_until: nextValidUntil,
            video_package_active: nextVideoActive,
            is_active: true,
            approval_status: 'approved',
            activated_at: nowIso,
            created_at: nowIso,
            daily_questions_solved_today: 0,
            total_questions_solved: 0,
            last_active_date: todayIso,
          };

      let sSaveRes = await sbRest(env, 'students', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: studentRowToSave,
      });
      if (!sSaveRes.ok && String(sSaveRes.error || '').includes('video_package_active')) {
        const { video_package_active: _v, ...withoutVideoCol } = studentRowToSave;
        sSaveRes = await sbRest(env, 'students', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates',
          body: withoutVideoCol,
        });
      }
      if (!sSaveRes.ok && String(sSaveRes.error || '').includes('is_active')) {
        const { is_active: _a, approval_status: _b, activated_at: _c, ...legacyStu } =
          studentRowToSave;
        await sbRest(env, 'students', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates',
          body: legacyStu,
        });
      }

      if (assignedUsername && studentWhatsapp) {
        let shouldUpsertCreds = isNewStudent;
        if (!shouldUpsertCreds) {
          const credCheck = await sbRest<Array<{ student_id?: string }>>(
            env,
            `student_credentials?select=student_id&student_id=eq.${encodeURIComponent(studentIdToSync)}&limit=1`
          );
          if (credCheck.ok && Array.isArray(credCheck.data) && credCheck.data.length === 0) {
            shouldUpsertCreds = true;
          }
        }
        if (shouldUpsertCreds) {
          await sbRpc(env, 'upsert_student_credentials', {
            p_student_id: studentIdToSync,
            p_nic: studentNic || assignedUsername,
            p_whatsapp: studentWhatsapp,
            p_login_username: assignedUsername,
            p_password: studentWhatsapp,
          }).catch(() => {});
        }
      }

      // 5. Sync study progress unlocks immediately for the activated package tier
      try {
        const [examsRes, qRes, progMap] = await Promise.all([
          sbRest<Record<string, unknown>[]>(env, 'ubt_exams?select=*'),
          sbRestPaginated<Record<string, unknown>>(env, 'questions', 'id.asc'),
          loadStudentProgressMap(env),
        ]);
        const parsed = parseStudyProgress(studentRowToSave.study_progress || progMap[studentIdToSync]);
        const resetForUpgrade: StudentStudyProgressData = isVideoCourseOrder
          ? parsed
          : { ...parsed, ubtBatchCycle: '', questionBatchCycle: '' };
        const { progress: synced } = syncStudentStudyProgress({
          progress: resetForUpgrade,
          tier: nextPkgTier,
          isActive: true,
          examRows: Array.isArray(examsRes.data) ? examsRes.data : [],
          questionRows: Array.isArray(qRes.data) ? qRes.data : [],
        });
        await saveStudentProgressRecord(env, studentIdToSync, synced);
      } catch {}

      // 6. Approve existing order or create approved PayHere order
      const sigTagNotes = `[PAYHERE_METHOD]${effectiveSig ? `[PH_SIG:${effectiveSig}]` : ''}${effectivePayId ? `[PH_PID:${effectivePayId}]` : ''}[PH_SC:2][PH_VERIFIED:true] Approved by Admin via PayHere Webhook Signature`;
      let finalOrderRow: Record<string, unknown>;

      if (existingOrd?.id) {
        const ordPatch: Record<string, unknown> = {
          status: 'approved',
          approved_at: nowIso,
          reviewed_at: existingOrd.reviewed_at || nowIso,
          assigned_username: assignedUsername,
          student_id: studentIdToSync,
          payment_method: 'payhere',
          transaction_id: effectivePayId || existingOrd.transaction_id || orderId,
          is_new_account: isNewStudent,
          admin_notes: sigTagNotes,
        };
        const updRes = await sbRest<Record<string, unknown>[]>(
          env,
          `payment_orders?id=eq.${encodeURIComponent(String(existingOrd.id))}`,
          {
            method: 'PATCH',
            prefer: 'return=representation',
            body: ordPatch,
          }
        );
        finalOrderRow =
          Array.isArray(updRes.data) && updRes.data[0]
            ? updRes.data[0]
            : { ...existingOrd, ...ordPatch };
      } else {
        const newOrdId = orderId.startsWith('ord_') ? orderId : `ord_ph_${orderId}`;
        const newOrdBody: Record<string, unknown> = {
          id: newOrdId,
          student_id: studentIdToSync,
          full_name: studentName,
          whatsapp: studentWhatsapp || 'N/A',
          email: studentEmail,
          nic: studentNic || null,
          city: studentCity || null,
          package_tier: resolvedTier,
          amount: effectiveAmount > 0 ? effectiveAmount : 0,
          payment_method: 'payhere',
          transaction_id: effectivePayId || orderId,
          status: 'approved',
          auto_activated: false,
          is_new_account: isNewStudent,
          submitted_at: String(notifRow.received_at || nowIso),
          reviewed_at: nowIso,
          approved_at: nowIso,
          assigned_username: assignedUsername,
          admin_notes: sigTagNotes,
        };
        if (intentRow?.promo_code) newOrdBody.promo_code = intentRow.promo_code;
        if (intentRow?.publisher_id) newOrdBody.publisher_id = intentRow.publisher_id;
        if (typeof intentRow?.original_amount === 'number') {
          newOrdBody.original_amount = intentRow.original_amount;
        }
        if (typeof intentRow?.discount_amount === 'number') {
          newOrdBody.discount_amount = intentRow.discount_amount;
        }
        const insOrdRes = await sbRest<Record<string, unknown>[]>(env, 'payment_orders', {
          method: 'POST',
          prefer: 'return=representation',
          body: newOrdBody,
        });
        finalOrderRow =
          Array.isArray(insOrdRes.data) && insOrdRes.data[0] ? insOrdRes.data[0] : newOrdBody;
      }

      return {
        status: 200,
        body: {
          ok: true,
          order: finalOrderRow,
          student: studentRowToSave,
          isNewStudent,
        },
      };
    }

    case 'admin_reject_payment_order': {
      const denied = requireAdmin();
      if (denied) return denied;
      const orderId = String(payload.orderId || '');
      let res = await sbRest(env, `payment_orders?id=eq.${encodeURIComponent(orderId)}`, {
        method: 'PATCH',
        body: {
          status: 'rejected',
          admin_notes: payload.adminNotes,
          reviewed_at: payload.reviewedAt,
          rejected_at: payload.rejectedAt,
          slip_delete_at: payload.slipDeleteAt,
        },
      });
      if (!res.ok) {
        res = await sbRest(env, `payment_orders?id=eq.${encodeURIComponent(orderId)}`, {
          method: 'PATCH',
          body: {
            status: 'rejected',
            admin_notes: payload.adminNotes,
            reviewed_at: payload.reviewedAt,
            slip_delete_at: payload.slipDeleteAt,
          },
        });
      }
      return { status: 200, body: { ok: res.ok, error: res.error } };
    }

    case 'admin_mark_payhere_credentials_sent': {
      const denied = requireAdmin();
      if (denied) return denied;
      const orderId = String(payload.orderId || '').trim();
      const sent = Boolean(payload.sent);
      const nowIso = sent ? String(payload.nowIso || new Date().toISOString()) : null;
      const sentBy = sent ? claims?.username || 'admin' : null;

      let orderUpdated = false;
      let rpcData: Record<string, unknown> | null = null;
      let orderErr: string | undefined;

      if (claims?.adminPaymentToken) {
        const rpcRes = await sbRpc<Record<string, unknown>>(env, 'admin_mark_payhere_credentials_sent', {
          p_admin_token: claims.adminPaymentToken,
          p_order_id: orderId,
          p_sent: sent,
        });
        if (rpcRes.ok && (rpcRes.data as { success?: boolean })?.success) {
          orderUpdated = true;
          rpcData = rpcRes.data;
        } else {
          orderErr = rpcRes.error;
        }
      }

      if (!orderUpdated) {
        const res = await sbRest<Record<string, unknown>[]>(
          env,
          `payment_orders?id=eq.${encodeURIComponent(orderId)}`,
          {
            method: 'PATCH',
            prefer: 'return=representation',
            body: {
              credentials_sent_at: nowIso,
              credentials_sent_by: sentBy,
            },
          }
        );
        orderUpdated = res.ok;
        if (!res.ok) orderErr = res.error;
      }

      // Also resolve the owning student and persist student WhatsApp sent state in live DB
      let matchedStudentId = String(payload.studentId || '').trim();
      const ordLookup = await sbRest<Record<string, unknown>[]>(
        env,
        `payment_orders?select=id,student_id,assigned_username,nic,whatsapp,email&id=eq.${encodeURIComponent(orderId)}&limit=1`
      );
      const ordRow = Array.isArray(ordLookup.data) ? ordLookup.data[0] : null;
      if (!matchedStudentId && ordRow?.student_id) {
        matchedStudentId = String(ordRow.student_id).trim();
      }
      if (!matchedStudentId && ordRow) {
        const stuRes = await sbRest<Record<string, unknown>[]>(env, 'students?select=id,username,whatsapp,email');
        if (stuRes.ok && Array.isArray(stuRes.data)) {
          const found = stuRes.data.find((s) => doesStudentRowOwnOrderRow(s, ordRow));
          if (found?.id) {
            matchedStudentId = String(found.id);
          }
        }
      }

      const resolvedAt = sent
        ? String(rpcData?.credentials_sent_at || nowIso || new Date().toISOString())
        : null;
      const resolvedBy = sent ? String(rpcData?.credentials_sent_by || sentBy || 'admin') : null;

      let studentSyncOk = false;
      if (matchedStudentId) {
        const stuSync = await persistStudentWhatsappSentState(
          env,
          matchedStudentId,
          sent,
          resolvedAt,
          resolvedBy
        );
        studentSyncOk = stuSync.ok;
      }

      return {
        status: 200,
        body: {
          ok: orderUpdated || studentSyncOk,
          error: orderUpdated || studentSyncOk ? undefined : orderErr,
          data: {
            ...(rpcData || {}),
            success: orderUpdated || studentSyncOk,
            credentials_sent_at: resolvedAt,
            credentials_sent_by: resolvedBy,
            studentId: matchedStudentId || undefined,
          },
        },
      };
    }

    case 'admin_update_package_config': {
      const denied = requireAdmin();
      if (denied) return denied;
      const res = await sbRest(env, 'package_configs', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: payload.packageRow,
      });
      return { status: 200, body: { ok: res.ok, error: res.error } };
    }

    case 'admin_upsert_row': {
      const denied = requireAdmin();
      if (denied) return denied;
      const allowedTables = new Set([
        'dictionary_words',
        'dictionary_categories',
        'questions',
        'ubt_exams',
        'student_reviews',
        'banner_ads',
        'popup_ads',
        'notification_ads',
        'study_resources',
        'video_packages',
        'bank_settings',
        'legal_policies',
      ]);
      const table = String(payload.table || '');
      if (!allowedTables.has(table)) return { status: 400, body: { ok: false, error: 'Invalid table' } };
      const res = await sbRest(env, table, {
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: payload.row,
      });
      return { status: 200, body: { ok: res.ok, error: res.error } };
    }

    case 'admin_patch_row': {
      const denied = requireAdmin();
      if (denied) return denied;
      const allowedTables = new Set([
        'student_reviews',
        'banner_ads',
        'popup_ads',
        'notification_ads',
        'ubt_exams',
        'questions',
        'dictionary_words',
      ]);
      const table = String(payload.table || '');
      const id = String(payload.id || '');
      if (!allowedTables.has(table) || !id) {
        return { status: 400, body: { ok: false, error: 'Invalid table or id' } };
      }
      const res = await sbRest(env, `${table}?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: payload.patch,
      });
      return { status: 200, body: { ok: res.ok, error: res.error } };
    }

    case 'admin_delete_row': {
      const denied = requireAdmin();
      if (denied) return denied;
      const allowedTables = new Set([
        'dictionary_words',
        'dictionary_categories',
        'questions',
        'ubt_exams',
        'student_reviews',
        'banner_ads',
        'popup_ads',
        'notification_ads',
        'study_resources',
        'video_packages',
        'bank_settings',
        'support_tickets',
      ]);
      const table = String(payload.table || '');
      const col = String(payload.col || 'id');
      const val = String(payload.val || '');
      if (!allowedTables.has(table) || !val || !/^[a-z_]+$/.test(col)) {
        return { status: 400, body: { ok: false, error: 'Invalid delete target' } };
      }
      const res = await sbRest(env, `${table}?${col}=eq.${encodeURIComponent(val)}`, {
        method: 'DELETE',
      });
      return { status: 200, body: { ok: res.ok, error: res.error } };
    }

    case 'admin_save_bank_accounts': {
      const denied = requireAdmin();
      if (denied) return denied;
      const token = claims?.adminPaymentToken;
      if (payload.useRpc && token) {
        const res = await sbRpc(env, 'admin_save_bank_accounts', {
          p_admin_token: token,
          p_accounts: payload.accounts,
        });
        return { status: 200, body: { ok: res.ok, error: res.error } };
      }
      if (payload.bankSettingsRow) {
        await sbRest(env, 'bank_settings', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates',
          body: payload.bankSettingsRow,
        });
      } else {
        await sbRest(env, 'bank_settings?id=eq.default', { method: 'DELETE' });
      }
      const storeRes = await sbRest(env, 'notification_ads', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: {
          id: 'eps_bank_accounts_store',
          title: 'EPS Bank Accounts Store',
          message: JSON.stringify(payload.accounts || []),
          image_url: null,
          action_text: null,
          action_url: null,
          target_placement: 'home',
          type: 'info',
          is_active: false,
        },
      });
      return { status: 200, body: { ok: storeRes.ok, error: storeRes.error } };
    }

    case 'admin_save_payment_qr_methods': {
      const denied = requireAdmin();
      if (denied) return denied;
      const token = claims?.adminPaymentToken;
      if (payload.useRpc && token) {
        const res = await sbRpc(env, 'admin_save_payment_qr_methods', {
          p_admin_token: token,
          p_qr_methods: payload.qrMethods,
        });
        return { status: 200, body: { ok: res.ok, error: res.error } };
      }
      if (payload.bankSettingsRow) {
        await sbRest(env, 'bank_settings', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates',
          body: payload.bankSettingsRow,
        });
      }
      const storeRes = await sbRest(env, 'notification_ads', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: {
          id: 'eps_payment_qr_store',
          title: 'EPS Payment QR Store',
          message: JSON.stringify(payload.qrMethods || []),
          image_url: null,
          action_text: null,
          action_url: null,
          target_placement: 'home',
          type: 'info',
          is_active: false,
        },
      });
      return { status: 200, body: { ok: storeRes.ok, error: storeRes.error } };
    }

    case 'admin_save_payment_methods_visibility': {
      const denied = requireAdmin();
      if (denied) return denied;
      const raw = (payload.visibility && typeof payload.visibility === 'object'
        ? payload.visibility
        : {}) as Partial<{ payhere: boolean; bank: boolean; qr: boolean }>;
      const nextVis = {
        payhere: raw.payhere !== false,
        bank: raw.bank !== false,
        qr: raw.qr !== false,
      };
      if (!nextVis.payhere && !nextVis.bank && !nextVis.qr) {
        return {
          status: 400,
          body: { ok: false, error: 'අවම වශයෙන් එක් ගෙවීම් ක්‍රමයක්වත් සක්‍රියව තිබිය යුතුය.' },
        };
      }
      const res = await sbRest(env, 'notification_ads', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: {
          id: 'eps_payment_methods_visibility_store',
          title: 'EPS Payment Methods Visibility Store',
          message: JSON.stringify(nextVis),
          image_url: null,
          action_text: null,
          action_url: null,
          target_placement: 'home',
          type: 'info',
          is_active: false,
        },
      });
      return {
        status: 200,
        body: { ok: res.ok, visibility: nextVis, error: res.error },
      };
    }

    case 'admin_upsert_payhere_link': {
      const denied = requireAdmin();
      if (denied) return denied;
      const token = claims?.adminPaymentToken;
      if (payload.useRpc && token) {
        const res = await sbRpc(env, 'admin_upsert_payhere_link', {
          p_admin_token: token,
          p_id: payload.id,
          p_package_tier: payload.packageTier,
          p_title: payload.title,
          p_amount: payload.amount,
          p_payhere_url: payload.payhereUrl,
          p_description: payload.description || null,
          p_is_active: payload.isActive,
          p_sort_order: payload.sortOrder,
        });
        return { status: 200, body: { ok: res.ok, data: res.data, error: res.error } };
      }
      const res = await sbRest(env, 'notification_ads', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: {
          id: 'eps_payhere_links_store',
          title: 'EPS PayHere Links Store',
          message: JSON.stringify(payload.allLinks || []),
          image_url: null,
          action_text: null,
          action_url: null,
          target_placement: 'home',
          type: 'info',
          is_active: false,
        },
      });
      return { status: 200, body: { ok: res.ok, error: res.error } };
    }

    case 'admin_delete_payhere_link': {
      const denied = requireAdmin();
      if (denied) return denied;
      const token = claims?.adminPaymentToken;
      if (payload.useRpc && token) {
        const res = await sbRpc(env, 'admin_delete_payhere_link', {
          p_admin_token: token,
          p_id: payload.id,
        });
        return { status: 200, body: { ok: res.ok, error: res.error } };
      }
      const res = await sbRest(env, 'notification_ads', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: {
          id: 'eps_payhere_links_store',
          title: 'EPS PayHere Links Store',
          message: JSON.stringify(payload.allLinks || []),
          image_url: null,
          action_text: null,
          action_url: null,
          target_placement: 'home',
          type: 'info',
          is_active: false,
        },
      });
      return { status: 200, body: { ok: res.ok, error: res.error } };
    }

    case 'admin_end_delete_support_ticket': {
      const denied = requireAdmin();
      if (denied) return denied;
      const ticketId = String(payload.ticketId || '');
      const tktRes = await sbRest<Record<string, unknown>[]>(
        env,
        `support_tickets?select=attachment_data&id=eq.${encodeURIComponent(ticketId)}&limit=1`
      );
      const urls = [
        typeof payload.attachmentData === 'string' ? payload.attachmentData : null,
        typeof tktRes.data?.[0]?.attachment_data === 'string'
          ? String(tktRes.data[0].attachment_data)
          : null,
      ].filter((x): x is string => Boolean(x));
      const paths = Array.from(
        new Set(urls.map(extractStoragePathFromPublicUrl).filter((x): x is string => Boolean(x)))
      );
      if (paths.length > 0) await sbStorageDelete(env, 'payment-slips', paths);
      await Promise.all([
        sbRest(env, `support_tickets?id=eq.${encodeURIComponent(ticketId)}`, { method: 'DELETE' }),
        sbRest(env, `notification_ads?id=eq.${encodeURIComponent(`ticket_${ticketId}`)}`, { method: 'DELETE' }),
      ]);
      return { status: 200, body: { ok: true } };
    }

    case 'admin_persist_legal_policy': {
      const denied = requireAdmin();
      if (denied) return denied;
      const key = String(payload.key || '') as LegalPolicyKey;
      const entry = payload.entry as { en: unknown; si: unknown; updatedAt: string };
      let ok = false;
      const r1 = await sbRest(env, 'legal_policies', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: {
          id: key,
          path: payload.path,
          en_doc: entry.en,
          si_doc: entry.si,
          updated_at: entry.updatedAt,
        },
      });
      if (r1.ok) ok = true;
      const r2 = await sbRest(env, 'notification_ads', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: {
          id: 'eps_legal_policies_store',
          title: 'EPS Legal Policies Store',
          message: JSON.stringify(payload.fullMap),
          image_url: null,
          action_text: 'Legal Policies',
          action_url: payload.path,
          target_placement: 'all',
          type: 'info',
          is_active: false,
        },
      });
      if (r2.ok) ok = true;
      return { status: 200, body: { ok } };
    }

    case 'admin_publishers_rpc': {
      const denied = requireAdmin();
      if (denied) return denied;
      const rpcName = String(payload.rpcName || '');
      const allowedRpcs = new Set([
        'admin_list_publishers_and_withdrawals',
        'admin_upsert_publisher',
        'admin_approve_pending_publisher',
        'admin_reject_pending_publisher',
        'admin_delete_publisher',
        'admin_update_withdrawal_status',
      ]);
      if (!allowedRpcs.has(rpcName)) return { status: 400, body: { ok: false, error: 'Invalid publisher RPC' } };
      const params = {
        ...(payload.params && typeof payload.params === 'object' ? (payload.params as Record<string, unknown>) : {}),
        p_admin_username: claims?.username || 'admin',
      };
      const res = await sbRpc(env, rpcName, params);
      return { status: 200, body: { ok: res.ok, data: res.data, error: res.error } };
    }

    case 'admin_lecturer_sync': {
      const denied = requireAdmin();
      if (denied) return denied;
      const op = String(payload.op || '');
      if (op === 'upsert_lecturer' && payload.lecturerRow) {
        const lecRow = { ...(payload.lecturerRow as Record<string, unknown>) };
        const resLec = await sbRest(env, 'lecturers', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates',
          body: lecRow,
        });
        if (!resLec.ok) {
          const legacyLec = { ...lecRow };
          for (const col of [
            'is_published',
            'cover_banner_url',
            'qualification',
            'subject',
            'batch_year',
            'full_year_package_enabled',
            'full_year_package_title',
            'full_year_package_price',
            'full_year_package_validity_days',
            'full_year_package_payhere_url',
            'full_year_package_payhere_code',
          ]) {
            delete legacyLec[col];
          }
          await sbRest(env, 'lecturers', {
            method: 'POST',
            prefer: 'resolution=merge-duplicates',
            body: legacyLec,
          }).catch(() => {});
        }
      } else if (op === 'toggle_lecturer_publish' && payload.id) {
        const isPub = Boolean(payload.isPublished);
        await sbRest(env, `lecturers?id=eq.${encodeURIComponent(String(payload.id))}`, {
          method: 'PATCH',
          body: { is_published: isPub },
        }).catch(() => {});
      } else if (op === 'delete_lecturer' && payload.id) {
        await sbRest(env, `lecturers?id=eq.${encodeURIComponent(String(payload.id))}`, {
          method: 'DELETE',
        }).catch(() => {});
      } else if (op === 'accept_reject_lecturer' && payload.id) {
        const decision = payload.decision === 'approved' ? 'approved' : 'rejected';
        await sbRest(env, `lecturers?id=eq.${encodeURIComponent(String(payload.id))}`, {
          method: 'PATCH',
          body: {
            approval_status: decision,
            is_active: decision === 'approved',
            approval_note: payload.note || null,
          },
        }).catch(async () => {
          await sbRest(env, `lecturers?id=eq.${encodeURIComponent(String(payload.id))}`, {
            method: 'PATCH',
            body: { approval_status: decision, is_active: decision === 'approved' },
          });
        });
      } else if (op === 'upsert_course' && payload.courseRow) {
        const cRow = { ...(payload.courseRow as Record<string, unknown>) };
        const resCourse = await sbRest(env, 'lecturer_courses', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates',
          body: cRow,
        });
        if (!resCourse.ok) {
          const legacyCourse = { ...cRow };
          for (const col of ['course_type', 'batch_year', 'subject', 'validity_days', 'is_free']) {
            delete legacyCourse[col];
          }
          await sbRest(env, 'lecturer_courses', {
            method: 'POST',
            prefer: 'resolution=merge-duplicates',
            body: legacyCourse,
          }).catch(() => {});
        }
        const cId = String(cRow.id || '');
        if (cId) {
          await sbRest(env, `lecturer_course_modules?course_id=eq.${encodeURIComponent(cId)}`, {
            method: 'DELETE',
          }).catch(() => {});
          if (Array.isArray(payload.moduleRows) && payload.moduleRows.length > 0) {
            const rawMods = payload.moduleRows as Array<Record<string, unknown>>;
            const resMods = await sbRest(env, 'lecturer_course_modules', {
              method: 'POST',
              body: rawMods,
            });
            if (!resMods.ok) {
              const legacyMods = rawMods.map((mr) => {
                const clone = { ...mr };
                delete clone.is_free;
                return clone;
              });
              await sbRest(env, 'lecturer_course_modules', {
                method: 'POST',
                body: legacyMods,
              }).catch(() => {});
            }
          }

          await sbRest(env, `lecturer_course_lessons?course_id=eq.${encodeURIComponent(cId)}`, {
            method: 'DELETE',
          }).catch(() => {});
          if (Array.isArray(payload.lessonRows) && payload.lessonRows.length > 0) {
            const rawLessons = payload.lessonRows as Array<Record<string, unknown>>;
            const resLessons = await sbRest(env, 'lecturer_course_lessons', {
              method: 'POST',
              body: rawLessons,
            });
            if (!resLessons.ok) {
              const legacyLessons = rawLessons.map((lr) => {
                const clone = { ...lr };
                delete clone.module_id;
                delete clone.lesson_type;
                delete clone.validity_days;
                return clone;
              });
              await sbRest(env, 'lecturer_course_lessons', {
                method: 'POST',
                body: legacyLessons,
              }).catch(() => {});
            }
          }
        }
      } else if (op === 'delete_course' && payload.id) {
        await sbRest(env, `lecturer_courses?id=eq.${encodeURIComponent(String(payload.id))}`, {
          method: 'DELETE',
        }).catch(() => {});
      } else if (op === 'upsert_payout_settings' && payload.settingsRow) {
        await sbRest(env, 'lecturer_payout_settings', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates',
          body: payload.settingsRow,
        }).catch(() => {});
      } else if (op === 'advance_withdrawal' && payload.id && payload.withdrawalPatch) {
        await sbRest(env, `lecturer_withdrawals?id=eq.${encodeURIComponent(String(payload.id))}`, {
          method: 'PATCH',
          body: payload.withdrawalPatch,
        }).catch(() => {});
      } else if (op === 'sale_decision' && payload.saleId && payload.salePatch) {
        const sPatch = { ...(payload.salePatch as Record<string, unknown>) };
        const resSalePatch = await sbRest(env, `lecturer_sales?id=eq.${encodeURIComponent(String(payload.saleId))}`, {
          method: 'PATCH',
          body: sPatch,
        });
        if (!resSalePatch.ok) {
          const legacyPatch = { ...sPatch };
          delete legacyPatch.access_expires_at;
          delete legacyPatch.validity_days;
          await sbRest(env, `lecturer_sales?id=eq.${encodeURIComponent(String(payload.saleId))}`, {
            method: 'PATCH',
            body: legacyPatch,
          }).catch(() => {});
        }

        // If approved, also activate any pending newly registered buyer student account so they can immediately watch
        if (sPatch.status === 'approved') {
          let targetStuId = typeof payload.studentUserId === 'string' ? payload.studentUserId.trim() : '';
          if (!targetStuId) {
            const saleRowRes = await sbRest<Record<string, unknown>[]>(
              env,
              `lecturer_sales?select=student_user_id&id=eq.${encodeURIComponent(String(payload.saleId))}&limit=1`
            ).catch(() => ({ ok: false, data: [] as Record<string, unknown>[] }));
            targetStuId = String(saleRowRes.data?.[0]?.student_user_id || '').trim();
          }
          if (targetStuId) {
            const stuCheck = await sbRest<Record<string, unknown>[]>(
              env,
              `students?select=id,is_active,package_valid_until&id=eq.${encodeURIComponent(targetStuId)}&limit=1`
            ).catch(() => ({ ok: false, data: [] as Record<string, unknown>[] }));
            const stuRow = stuCheck.data?.[0];
            if (stuRow && (stuRow.is_active !== true || stuRow.package_valid_until === 'pending')) {
              const stuPatch: Record<string, unknown> = {
                is_active: true,
                approval_status: 'approved',
              };
              if (stuRow.package_valid_until === 'pending') {
                stuPatch.package_valid_until = 'free';
              }
              await sbRest(env, `students?id=eq.${encodeURIComponent(targetStuId)}`, {
                method: 'PATCH',
                body: stuPatch,
              }).catch(() => {});
            }
          }
        }
      }

      if (payload.fallbackStoreSnapshot) {
        await sbRest(env, 'notification_ads', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates',
          body: {
            id: 'eps_lecturer_portal_store',
            title: 'EPS Lecturer Portal Store',
            message: JSON.stringify(payload.fallbackStoreSnapshot),
            image_url: null,
            action_text: 'Lecturer Portal',
            action_url: '/lecturer',
            target_placement: 'all',
            type: 'info',
            is_active: false,
          },
        }).catch(() => {});
      }
      return { status: 200, body: { ok: true } };
    }

    case 'admin_email_overview': {
      const denied = requireAdmin();
      if (denied) return denied;

      type CustomContact = {
        id: string;
        email: string;
        name: string;
        group: 'student' | 'custom';
        addedAt: string;
      };
      type EmailCampaignLog = {
        id: string;
        subject: string;
        fromEmail: string;
        replyTo?: string;
        audienceSummary: string;
        totalCount: number;
        sentCount: number;
        failedCount: number;
        errors: Array<{ email: string; error: string }>;
        createdAt: string;
        updatedAt: string;
      };
      type AdminEmailStore = {
        customContacts: CustomContact[];
        logs: EmailCampaignLog[];
      };

      const readAdminEmailStore = async (): Promise<AdminEmailStore> => {
        const res = await sbRest<Record<string, unknown>[]>(
          env,
          'notification_ads?select=message&id=eq.eps_admin_email_store&limit=1'
        ).catch(() => ({ ok: false, data: [] as Record<string, unknown>[] }));
        const raw = res.ok && typeof res.data?.[0]?.message === 'string' ? res.data[0].message : '';
        if (!raw) return { customContacts: [], logs: [] };
        try {
          const parsed = JSON.parse(raw) as Partial<AdminEmailStore>;
          return {
            customContacts: Array.isArray(parsed.customContacts) ? parsed.customContacts : [],
            logs: Array.isArray(parsed.logs) ? parsed.logs : [],
          };
        } catch {
          return { customContacts: [], logs: [] };
        }
      };

      const [studentsRes, lecturersRes, lecFbRes, publishersRes, store] = await Promise.all([
        sbRestPaginated<Record<string, unknown>>(env, 'students', 'id.asc').catch(() => ({
          ok: false,
          data: [] as Record<string, unknown>[],
        })),
        sbRest<Record<string, unknown>[]>(env, 'lecturers?select=*').catch(() => ({
          ok: false,
          data: [] as Record<string, unknown>[],
        })),
        sbRest<Record<string, unknown>[]>(
          env,
          'notification_ads?select=message&id=eq.eps_lecturer_portal_store&limit=1'
        ).catch(() => ({ ok: false, data: [] as Record<string, unknown>[] })),
        sbRest<Record<string, unknown>[]>(env, 'publishers?select=*').catch(() => ({
          ok: false,
          data: [] as Record<string, unknown>[],
        })),
        readAdminEmailStore(),
      ]);

      const studentList: Array<{
        id: string;
        name: string;
        email: string;
        tier: string;
        isActive: boolean;
        source: 'db';
      }> = [];
      const seenStudentEmails = new Set<string>();
      for (const row of studentsRes.data || []) {
        if (String(row.role || 'student').toLowerCase() === 'admin') continue;
        const email = sanitizeBareEmail(row.email);
        if (!isValidBareEmail(email) || seenStudentEmails.has(email)) continue;
        seenStudentEmails.add(email);
        studentList.push({
          id: String(row.id || email),
          name: sanitizeHeaderText(row.full_name || row.name || row.username || 'Student', 100),
          email,
          tier: String(row.package_tier || 'free').toLowerCase(),
          isActive: row.is_active !== false,
          source: 'db',
        });
      }

      const rawLecturers: Record<string, unknown>[] = [];
      if (lecturersRes.ok && Array.isArray(lecturersRes.data)) {
        rawLecturers.push(...lecturersRes.data);
      }
      if (lecFbRes.ok && typeof lecFbRes.data?.[0]?.message === 'string') {
        try {
          const parsedSnap = JSON.parse(lecFbRes.data[0].message) as {
            lecturers?: Record<string, unknown>[];
          };
          if (Array.isArray(parsedSnap.lecturers)) {
            rawLecturers.push(...parsedSnap.lecturers);
          }
        } catch {}
      }

      const lecturerList: Array<{
        id: string;
        name: string;
        email: string;
        status: string;
        subject?: string;
      }> = [];
      const seenLecturerEmails = new Set<string>();
      for (const row of rawLecturers) {
        const email = sanitizeBareEmail(row.email);
        if (!isValidBareEmail(email) || seenLecturerEmails.has(email)) continue;
        seenLecturerEmails.add(email);
        lecturerList.push({
          id: String(row.id || email),
          name: sanitizeHeaderText(row.full_name || row.fullName || 'Lecturer', 100),
          email,
          status: String(row.approval_status || row.approvalStatus || (row.is_active === false ? 'inactive' : 'approved')),
          subject: sanitizeHeaderText(row.subject || '', 80) || undefined,
        });
      }

      const creatorList: Array<{
        id: string;
        name: string;
        email: string;
        status: string;
        promoCode?: string;
      }> = [];
      const seenCreatorEmails = new Set<string>();
      for (const row of publishersRes.ok && Array.isArray(publishersRes.data) ? publishersRes.data : []) {
        const email = sanitizeBareEmail(row.email);
        if (!isValidBareEmail(email) || seenCreatorEmails.has(email)) continue;
        seenCreatorEmails.add(email);
        creatorList.push({
          id: String(row.id || email),
          name: sanitizeHeaderText(row.full_name || row.fullName || 'Content Creator', 100),
          email,
          status: String(row.approval_status || row.approvalStatus || (row.is_active === false ? 'inactive' : 'approved')),
          promoCode: sanitizeHeaderText(row.promo_code || row.requested_promo_code || '', 40) || undefined,
        });
      }

      return {
        status: 200,
        body: {
          ok: true,
          config: getPublicCloudflareEmailStatus(env),
          students: studentList,
          lecturers: lecturerList,
          creators: creatorList,
          customContacts: store.customContacts,
          logs: store.logs,
        },
      };
    }

    case 'admin_email_add_custom': {
      const denied = requireAdmin();
      if (denied) return denied;

      const rawEntries = Array.isArray(payload.entries) ? payload.entries : [];
      if (rawEntries.length === 0) {
        return { status: 400, body: { ok: false, error: 'Please provide at least one email address.' } };
      }
      if (rawEntries.length > 500) {
        return { status: 400, body: { ok: false, error: 'Maximum 500 custom emails can be added at once.' } };
      }

      const storeRes = await sbRest<Record<string, unknown>[]>(
        env,
        'notification_ads?select=message&id=eq.eps_admin_email_store&limit=1'
      ).catch(() => ({ ok: false, data: [] as Record<string, unknown>[] }));
      let customContacts: Array<{
        id: string;
        email: string;
        name: string;
        group: 'student' | 'custom';
        addedAt: string;
      }> = [];
      let logs: Array<Record<string, unknown>> = [];
      if (storeRes.ok && typeof storeRes.data?.[0]?.message === 'string') {
        try {
          const parsed = JSON.parse(storeRes.data[0].message) as {
            customContacts?: typeof customContacts;
            logs?: typeof logs;
          };
          if (Array.isArray(parsed.customContacts)) customContacts = parsed.customContacts;
          if (Array.isArray(parsed.logs)) logs = parsed.logs;
        } catch {}
      }

      const existingMap = new Map(customContacts.map((c) => [c.email, c]));
      let addedCount = 0;
      let skippedCount = 0;
      const nowIso = new Date().toISOString();

      for (const item of rawEntries) {
        const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        const email = sanitizeBareEmail(rec.email);
        if (!isValidBareEmail(email)) {
          skippedCount++;
          continue;
        }
        if (existingMap.has(email)) {
          skippedCount++;
          continue;
        }
        const name = sanitizeHeaderText(rec.name || '', 100) || email.split('@')[0];
        const group: 'student' | 'custom' = rec.group === 'student' ? 'student' : 'custom';
        const entry = {
          id: `cemail_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          email,
          name,
          group,
          addedAt: nowIso,
        };
        customContacts.unshift(entry);
        existingMap.set(email, entry);
        addedCount++;
      }

      if (customContacts.length > 2000) {
        customContacts = customContacts.slice(0, 2000);
      }

      const saveRes = await sbRest(env, 'notification_ads', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: {
          id: 'eps_admin_email_store',
          title: 'EPS Admin Email Store',
          message: JSON.stringify({ customContacts, logs }),
          image_url: null,
          action_text: 'Email Center',
          action_url: '/admin',
          target_placement: 'all',
          type: 'info',
          is_active: false,
        },
      });

      if (!saveRes.ok) {
        return {
          status: 500,
          body: { ok: false, error: saveRes.error || 'Failed to save custom email contacts.' },
        };
      }

      return {
        status: 200,
        body: { ok: true, addedCount, skippedCount, customContacts },
      };
    }

    case 'admin_email_delete_custom': {
      const denied = requireAdmin();
      if (denied) return denied;

      const targetId = typeof payload.id === 'string' ? payload.id.trim() : '';
      const targetEmail = sanitizeBareEmail(payload.email);
      if (!targetId && !targetEmail) {
        return { status: 400, body: { ok: false, error: 'Missing contact id or email.' } };
      }

      const storeRes = await sbRest<Record<string, unknown>[]>(
        env,
        'notification_ads?select=message&id=eq.eps_admin_email_store&limit=1'
      ).catch(() => ({ ok: false, data: [] as Record<string, unknown>[] }));
      let customContacts: Array<{
        id: string;
        email: string;
        name: string;
        group: 'student' | 'custom';
        addedAt: string;
      }> = [];
      let logs: Array<Record<string, unknown>> = [];
      if (storeRes.ok && typeof storeRes.data?.[0]?.message === 'string') {
        try {
          const parsed = JSON.parse(storeRes.data[0].message) as {
            customContacts?: typeof customContacts;
            logs?: typeof logs;
          };
          if (Array.isArray(parsed.customContacts)) customContacts = parsed.customContacts;
          if (Array.isArray(parsed.logs)) logs = parsed.logs;
        } catch {}
      }

      customContacts = customContacts.filter((c) => {
        if (targetId && c.id === targetId) return false;
        if (targetEmail && c.email === targetEmail) return false;
        return true;
      });

      await sbRest(env, 'notification_ads', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: {
          id: 'eps_admin_email_store',
          title: 'EPS Admin Email Store',
          message: JSON.stringify({ customContacts, logs }),
          image_url: null,
          action_text: 'Email Center',
          action_url: '/admin',
          target_placement: 'all',
          type: 'info',
          is_active: false,
        },
      });

      return { status: 200, body: { ok: true, customContacts } };
    }

    case 'admin_send_email': {
      const denied = requireAdmin();
      if (denied) return denied;

      const cfg = resolveCloudflareEmailConfig(env);
      if (!cfg.configured) {
        return {
          status: 503,
          body: {
            ok: false,
            error: `Cloudflare Email Sending is not configured on the server yet. Missing: ${cfg.missingVars.join(', ')}`,
            missingVars: cfg.missingVars,
          },
        };
      }

      const subject = sanitizeHeaderText(payload.subject, 180);
      const message = typeof payload.message === 'string' ? payload.message.trim() : '';
      const replyToRaw = sanitizeBareEmail(payload.replyTo || '');
      const audienceSummary = sanitizeHeaderText(payload.audienceSummary || 'Custom', 120);
      const campaignId =
        typeof payload.campaignId === 'string' && /^[a-zA-Z0-9_-]{4,64}$/.test(payload.campaignId)
          ? payload.campaignId
          : `camp_${Date.now()}`;
      const rawRecipients = Array.isArray(payload.recipients) ? payload.recipients : [];

      if (!subject) {
        return { status: 400, body: { ok: false, error: 'Email subject is required.' } };
      }
      if (!message || message.length > 20000) {
        return { status: 400, body: { ok: false, error: 'Email message is required (max 20,000 chars).' } };
      }
      if (replyToRaw && !isValidBareEmail(replyToRaw)) {
        return { status: 400, body: { ok: false, error: 'Reply-To email address is invalid.' } };
      }
      if (rawRecipients.length === 0) {
        return { status: 400, body: { ok: false, error: 'Select at least one recipient.' } };
      }
      if (rawRecipients.length > 25) {
        return {
          status: 400,
          body: { ok: false, error: 'Send in batches of at most 25 recipients per request.' },
        };
      }

      // Deduplicate & validate recipients strictly
      const uniqueRecipients: Array<{ email: string; name?: string }> = [];
      const seen = new Set<string>();
      const invalidResults: Array<{ email: string; ok: false; error: string }> = [];
      for (const item of rawRecipients) {
        const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        const email = sanitizeBareEmail(rec.email);
        if (!isValidBareEmail(email)) {
          invalidResults.push({
            email: String(rec.email || '(empty)').slice(0, 120),
            ok: false,
            error: 'Invalid email address',
          });
          continue;
        }
        if (seen.has(email)) continue;
        seen.add(email);
        uniqueRecipients.push({
          email,
          name: sanitizeHeaderText(rec.name || '', 100) || undefined,
        });
      }

      const results: Array<{ email: string; ok: boolean; messageId?: string; error?: string }> = [
        ...invalidResults,
      ];
      let sentCount = 0;
      let failedCount = invalidResults.length;

      // Validate optional PDF attachments (e.g. Publisher Proposal PDF)
      const ALLOWED_ATTACHMENT_TYPES = new Set(['application/pdf']);
      const MAX_ATTACHMENT_BASE64_LEN = 6_000_000; // ~4.5 MB raw
      const rawAttachments = Array.isArray(payload.attachments) ? payload.attachments : [];
      const sanitizedAttachments: Array<{ filename: string; content: string; type: string }> = [];
      for (const att of rawAttachments.slice(0, 2)) {
        const obj = (att && typeof att === 'object' ? att : {}) as Record<string, unknown>;
        const filename = sanitizeHeaderText(obj.filename || '', 120).replace(/["\\/]+/g, '_');
        const type = typeof obj.type === 'string' ? obj.type.trim().toLowerCase() : '';
        const content = typeof obj.content === 'string' ? obj.content.replace(/\s+/g, '') : '';
        if (!filename || !ALLOWED_ATTACHMENT_TYPES.has(type) || !content) continue;
        if (content.length > MAX_ATTACHMENT_BASE64_LEN || !/^[A-Za-z0-9+/=]+$/.test(content)) {
          return { status: 400, body: { ok: false, error: 'Invalid or oversized PDF attachment.' } };
        }
        sanitizedAttachments.push({ filename, content, type });
      }

      // Send sequentially in small batches to avoid bursting Cloudflare API rate limits
      for (const r of uniqueRecipients) {
        const sendRes = await sendCloudflareEmail(env, {
          to: r.email,
          recipientName: r.name,
          subject,
          message,
          replyTo: replyToRaw || undefined,
          attachments: sanitizedAttachments.length > 0 ? sanitizedAttachments : undefined,
        });
        if (sendRes.ok) {
          sentCount++;
          results.push({ email: r.email, ok: true, messageId: sendRes.messageId });
        } else {
          failedCount++;
          results.push({
            email: r.email,
            ok: false,
            error: sendRes.error || 'Failed to send email.',
          });
        }
      }

      // Persist campaign log summary inside eps_admin_email_store
      try {
        const storeRes = await sbRest<Record<string, unknown>[]>(
          env,
          'notification_ads?select=message&id=eq.eps_admin_email_store&limit=1'
        );
        let customContacts: Array<Record<string, unknown>> = [];
        let logs: Array<{
          id: string;
          subject: string;
          fromEmail: string;
          replyTo?: string;
          audienceSummary: string;
          totalCount: number;
          sentCount: number;
          failedCount: number;
          errors: Array<{ email: string; error: string }>;
          createdAt: string;
          updatedAt: string;
        }> = [];
        if (storeRes.ok && typeof storeRes.data?.[0]?.message === 'string') {
          try {
            const parsed = JSON.parse(storeRes.data[0].message) as {
              customContacts?: typeof customContacts;
              logs?: typeof logs;
            };
            if (Array.isArray(parsed.customContacts)) customContacts = parsed.customContacts;
            if (Array.isArray(parsed.logs)) logs = parsed.logs;
          } catch {}
        }

        const nowIso = new Date().toISOString();
        const chunkErrors = results
          .filter((r) => !r.ok)
          .slice(0, 25)
          .map((r) => ({ email: r.email, error: r.error || 'Failed' }));

        const existingIdx = logs.findIndex((l) => l.id === campaignId);
        if (existingIdx >= 0) {
          const prev = logs[existingIdx];
          logs[existingIdx] = {
            ...prev,
            totalCount: prev.totalCount + results.length,
            sentCount: prev.sentCount + sentCount,
            failedCount: prev.failedCount + failedCount,
            errors: [...prev.errors, ...chunkErrors].slice(0, 40),
            updatedAt: nowIso,
          };
        } else {
          logs.unshift({
            id: campaignId,
            subject,
            fromEmail: cfg.fromEmail,
            replyTo: replyToRaw || cfg.replyTo || undefined,
            audienceSummary,
            totalCount: results.length,
            sentCount,
            failedCount,
            errors: chunkErrors,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        }
        if (logs.length > 80) logs = logs.slice(0, 80);

        await sbRest(env, 'notification_ads', {
          method: 'POST',
          prefer: 'resolution=merge-duplicates',
          body: {
            id: 'eps_admin_email_store',
            title: 'EPS Admin Email Store',
            message: JSON.stringify({ customContacts, logs }),
            image_url: null,
            action_text: 'Email Center',
            action_url: '/admin',
            target_placement: 'all',
            type: 'info',
            is_active: false,
          },
        });
      } catch {
        // Non-fatal if log persistence fails after email dispatch
      }

      return {
        status: 200,
        body: {
          ok: true,
          sentCount,
          failedCount,
          results,
          campaignId,
        },
      };
    }

    case 'admin_email_verify_config': {
      const denied = requireAdmin();
      if (denied) return denied;
      const report = await verifyCloudflareEmailConfig(env);
      return {
        status: 200,
        body: report as unknown as Record<string, unknown>,
      };
    }

    // ==================== ON-DEMAND EGRESS-SAFE SECTION LOADERS ====================

    case 'check_my_activation': {
      if (claims?.role !== 'student' || !claims.userId) {
        return { status: 200, body: { ok: true, isActive: false } };
      }
      const res = await sbRest<Record<string, unknown>[]>(
        env,
        `students?select=id,is_active,approval_status,package_tier,package_valid_until&id=eq.${encodeURIComponent(claims.userId)}&limit=1`
      );
      const row = res.ok && Array.isArray(res.data) ? res.data[0] : null;
      return {
        status: 200,
        body: {
          ok: true,
          isActive: Boolean(row?.is_active),
          approvalStatus: row?.approval_status || null,
          packageTier: row?.package_tier || 'free',
          packageValidUntil: row?.package_valid_until || null,
        },
      };
    }

    case 'fetch_questions_bank': {
      const questions = await getCachedQuestions(env);
      return { status: 200, body: { ok: true, questions } };
    }

    case 'fetch_dictionary_words': {
      const words = await getCachedDictionaryWords(env);
      return { status: 200, body: { ok: true, dictionaryWords: words } };
    }

    case 'fetch_exam_detail': {
      const examId = String(payload.examId || '').trim();
      if (!examId) {
        return { status: 400, body: { ok: false, error: 'Missing examId' } };
      }
      const now = Date.now();
      const cachedSingle = singleExamCache.get(examId);
      if (cachedSingle && cachedSingle.expiresAt > now) {
        return { status: 200, body: { ok: true, exam: cachedSingle.value } };
      }
      if (examsFullCache && examsFullCache.expiresAt > now) {
        const cachedMatch = examsFullCache.value.find((ex) => String(ex.id || '') === examId) || null;
        if (cachedMatch) {
          singleExamCache.set(examId, { value: cachedMatch, expiresAt: examsFullCache.expiresAt });
          return { status: 200, body: { ok: true, exam: cachedMatch } };
        }
      }
      // Fetch ONLY the single requested exam row to minimize egress
      const singleRes = await sbRest<Record<string, unknown>[]>(
        env,
        `ubt_exams?select=*&id=eq.${encodeURIComponent(examId)}&limit=1`
      );
      const match =
        singleRes.ok && Array.isArray(singleRes.data) && singleRes.data[0]
          ? singleRes.data[0]
          : null;
      if (!match) {
        return { status: 404, body: { ok: false, error: 'Exam not found' } };
      }
      singleExamCache.set(examId, { value: match, expiresAt: now + HEAVY_DATA_TTL_MS });
      return { status: 200, body: { ok: true, exam: match } };
    }

    case 'fetch_my_attempts': {
      if (claims?.role !== 'student' || !claims.userId) {
        return { status: 200, body: { ok: true, examAttempts: [] } };
      }
      const res = await sbRest<Record<string, unknown>[]>(
        env,
        `exam_attempts?select=*&user_id=eq.${encodeURIComponent(claims.userId)}&order=date.desc&limit=100`
      );
      return {
        status: 200,
        body: { ok: true, examAttempts: res.ok && Array.isArray(res.data) ? res.data : [] },
      };
    }

    case 'fetch_my_orders': {
      if (claims?.role !== 'student' || !claims.userId) {
        return { status: 200, body: { ok: true, orders: [] } };
      }
      const stuRes = await sbRest<Record<string, unknown>[]>(
        env,
        `students?select=id,email,whatsapp,nic&id=eq.${encodeURIComponent(claims.userId)}&limit=1`
      );
      const stuRow = stuRes.ok && Array.isArray(stuRes.data) ? stuRes.data[0] : null;
      if (!stuRow) return { status: 200, body: { ok: true, orders: [] } };

      const orParts: string[] = [];
      const email = String(stuRow.email || '').trim().toLowerCase();
      const wa = String(stuRow.whatsapp || '').replace(/\D+/g, '');
      if (email && email.includes('@')) orParts.push(`email.ilike.${email}`);
      if (wa.length >= 9) orParts.push(`whatsapp.ilike.*${wa.slice(-9)}`);
      if (orParts.length === 0) return { status: 200, body: { ok: true, orders: [] } };

      // Omit heavy inline `slip_url` base64 images from student order list
      const ordRes = await sbRest<Record<string, unknown>[]>(
        env,
        `payment_orders?select=id,full_name,whatsapp,email,nic,city,package_tier,amount,original_amount,discount_amount,promo_code,publisher_id,payment_method,transaction_id,status,submitted_at,reviewed_at,approved_at,admin_notes,credentials_sent_at,credentials_sent_by&or=(${encodeURIComponent(orParts.join(','))})&order=submitted_at.desc&limit=30`
      );
      const rows = ordRes.ok && Array.isArray(ordRes.data) ? ordRes.data : [];
      return { status: 200, body: { ok: true, orders: rows } };
    }

    case 'fetch_admin_orders': {
      const denied = requireAdmin();
      if (denied) return denied;
      const ordRes = await sbRest<Record<string, unknown>[]>(
        env,
        'payment_orders?select=*&order=submitted_at.desc&limit=250'
      );
      const rawOrders = ordRes.ok && Array.isArray(ordRes.data) ? ordRes.data : [];
      // Strip giant inline base64 data: URLs from the list response — load single slip on demand!
      const lightweightOrders = rawOrders.map((row) => {
        const sUrl = typeof row.slip_url === 'string' ? row.slip_url : '';
        if (sUrl.startsWith('data:')) {
          return { ...row, slip_url: `inline-slip://${String(row.id || '')}`, has_inline_slip: true };
        }
        return row;
      });
      return { status: 200, body: { ok: true, orders: lightweightOrders } };
    }

    case 'fetch_order_slip': {
      const denied = requireAdmin();
      if (denied) return denied;
      const orderId = String(payload.orderId || '').trim();
      if (!orderId) return { status: 400, body: { ok: false, error: 'Missing orderId' } };
      const res = await sbRest<Record<string, unknown>[]>(
        env,
        `payment_orders?select=id,slip_url&id=eq.${encodeURIComponent(orderId)}&limit=1`
      );
      const slipUrl = res.ok && typeof res.data?.[0]?.slip_url === 'string' ? res.data[0].slip_url : '';
      return { status: 200, body: { ok: true, slipUrl } };
    }

    case 'fetch_admin_students': {
      const denied = requireAdmin();
      if (denied) return denied;
      const [studentsRes, waSentMap] = await Promise.all([
        sbRest<Record<string, unknown>[]>(env, 'students?select=*&order=created_at.desc'),
        loadStudentWhatsappSentMap(env),
      ]);
      const rows = studentsRes.ok && Array.isArray(studentsRes.data) ? studentsRes.data : [];
      const normalized = rows.map((row) => {
        const norm = normalizeStudentRowForClient(row);
        if (norm.__expired && row.id) {
          void sbRest(env, `students?id=eq.${encodeURIComponent(String(row.id))}`, {
            method: 'PATCH',
            body: { package_tier: 'free', package_valid_until: 'expired' },
          });
        }
        delete norm.__expired;
        const sid = String(norm.id || '');
        const storeEntry = waSentMap[sid];
        if (storeEntry !== undefined) {
          if (storeEntry.sentAt === null) {
            norm.whatsapp_sent_at = null;
            norm.whatsapp_sent_by = null;
          } else if (!norm.whatsapp_sent_at && storeEntry.sentAt) {
            norm.whatsapp_sent_at = storeEntry.sentAt;
            norm.whatsapp_sent_by = storeEntry.sentBy;
          }
        }
        return norm;
      });
      return { status: 200, body: { ok: true, students: normalized } };
    }

    case 'fetch_admin_reviews': {
      const denied = requireAdmin();
      if (denied) return denied;
      const res = await sbRest<Record<string, unknown>[]>(
        env,
        'student_reviews?select=*&order=date.desc'
      );
      return { status: 200, body: { ok: true, reviews: res.ok && Array.isArray(res.data) ? res.data : [] } };
    }

    case 'fetch_admin_attempts': {
      const denied = requireAdmin();
      if (denied) return denied;
      const res = await sbRest<Record<string, unknown>[]>(
        env,
        'exam_attempts?select=*&order=date.desc&limit=300'
      );
      return { status: 200, body: { ok: true, examAttempts: res.ok && Array.isArray(res.data) ? res.data : [] } };
    }

    case 'fetch_admin_tickets': {
      const denied = requireAdmin();
      if (denied) return denied;
      const res = await sbRest<Record<string, unknown>[]>(
        env,
        'support_tickets?select=*&order=created_at.desc&limit=200'
      );
      return {
        status: 200,
        body: {
          ok: true,
          supportTickets: res.ok && Array.isArray(res.data) ? res.data : [],
          hasDedicatedTicketTable: res.ok,
        },
      };
    }

    case 'fetch_admin_payhere_notifs': {
      const denied = requireAdmin();
      if (denied) return denied;
      let items: Record<string, unknown>[] = [];
      if (claims?.adminPaymentToken) {
        const phRes = await sbRpc<{ success?: boolean; items?: Record<string, unknown>[] }>(
          env,
          'admin_list_payhere_notifications',
          { p_admin_token: claims.adminPaymentToken, p_limit: 50 }
        );
        if (phRes.ok && phRes.data?.success && Array.isArray(phRes.data.items)) {
          items = phRes.data.items;
        }
      }
      if (items.length === 0) {
        const phRestRes = await sbRest<Record<string, unknown>[]>(
          env,
          'payhere_notifications?select=*&order=received_at.desc&limit=50'
        );
        if (phRestRes.ok && Array.isArray(phRestRes.data)) items = phRestRes.data;
      }
      return { status: 200, body: { ok: true, payhereNotifications: items } };
    }

    case 'fetch_lecturer_finance': {
      const isAdm = claims?.role === 'admin';
      const lId = claims?.lecturerId || '';
      if (!isAdm && !lId) {
        return { status: 403, body: { ok: false, error: 'Authentication required.' } };
      }
      const [lecturersRes, salesRes, withdrawalsRes, notifsRes, storeRes] = await Promise.all([
        isAdm
          ? sbRest<Record<string, unknown>[]>(env, 'lecturers?select=*&order=created_at.desc')
          : sbRest<Record<string, unknown>[]>(
              env,
              `lecturers?select=*&id=eq.${encodeURIComponent(lId)}&limit=1`
            ),
        isAdm
          ? sbRest<Record<string, unknown>[]>(env, 'lecturer_sales?select=*&order=purchased_at.desc&limit=300')
          : sbRest<Record<string, unknown>[]>(
              env,
              `lecturer_sales?select=*&lecturer_id=eq.${encodeURIComponent(lId)}&order=purchased_at.desc&limit=200`
            ),
        isAdm
          ? sbRest<Record<string, unknown>[]>(env, 'lecturer_withdrawals?select=*&order=requested_at.desc&limit=200')
          : sbRest<Record<string, unknown>[]>(
              env,
              `lecturer_withdrawals?select=*&lecturer_id=eq.${encodeURIComponent(lId)}&order=requested_at.desc&limit=100`
            ),
        isAdm
          ? sbRest<Record<string, unknown>[]>(env, 'lecturer_notifications?select=*&order=created_at.desc&limit=200')
          : sbRest<Record<string, unknown>[]>(
              env,
              `lecturer_notifications?select=*&lecturer_id=eq.${encodeURIComponent(lId)}&order=created_at.desc&limit=100`
            ),
        sbRest<Record<string, unknown>[]>(
          env,
          'notification_ads?select=message&id=eq.eps_lecturer_portal_store&limit=1'
        ).catch(() => ({ ok: false, data: [] as Record<string, unknown>[] })),
      ]);

      let fallbackLecturerStore: Record<string, unknown> | null = null;
      if (storeRes.ok && typeof storeRes.data?.[0]?.message === 'string') {
        try {
          const parsed = JSON.parse(storeRes.data[0].message) as Record<string, unknown>;
          if (parsed && typeof parsed === 'object') {
            fallbackLecturerStore = isAdm
              ? parsed
              : {
                  ...parsed,
                  lecturers: Array.isArray(parsed.lecturers)
                    ? (parsed.lecturers as Array<Record<string, unknown>>).filter((l) => l.id === lId)
                    : [],
                  sales: Array.isArray(parsed.sales)
                    ? (parsed.sales as Array<Record<string, unknown>>).filter((s) => s.lecturerId === lId)
                    : [],
                  withdrawals: Array.isArray(parsed.withdrawals)
                    ? (parsed.withdrawals as Array<Record<string, unknown>>).filter((w) => w.lecturerId === lId)
                    : [],
                  notifications: Array.isArray(parsed.notifications)
                    ? (parsed.notifications as Array<Record<string, unknown>>).filter((n) => n.lecturerId === lId)
                    : [],
                };
          }
        } catch {}
      }

      return {
        status: 200,
        body: {
          ok: true,
          lecturers: lecturersRes.ok && Array.isArray(lecturersRes.data) ? lecturersRes.data : [],
          lecturerSales: salesRes.ok && Array.isArray(salesRes.data) ? salesRes.data : [],
          lecturerWithdrawals:
            withdrawalsRes.ok && Array.isArray(withdrawalsRes.data) ? withdrawalsRes.data : [],
          lecturerNotifications:
            notifsRes.ok && Array.isArray(notifsRes.data) ? notifsRes.data : [],
          fallbackLecturerStore,
        },
      };
    }

    default:
      return { status: 400, body: { ok: false, error: `Unsupported action: ${action}` } };
  }
}
