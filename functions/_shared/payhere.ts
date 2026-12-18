export interface PayHereEnv {
  PAYHERE_MERCHANT_ID?: string;
  PAYHERE_MERCHANT_SECRET?: string;
  PAYHERE_WWW_MERCHANT_SECRET?: string;
  PAYHERE_APP_ID?: string;
  PAYHERE_APP_SECRET?: string;
  PAYHERE_ENV?: string;
  PAYHERE_REGISTERED_DOMAIN?: string;
  PAYHERE_ALLOWED_DOMAINS?: string;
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
}

export interface PayHereCfContext {
  request: Request;
  env?: PayHereEnv;
}

export interface PayHereRequestMeta {
  originHeader?: string;
  refererHeader?: string;
  hostHeader?: string;
  protoHeader?: string;
}

function cleanEnvString(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let s = raw.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
  if (
    s.length >= 2 &&
    ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))
  ) {
    s = s.slice(1, -1).trim();
  }
  return s;
}

function cleanCredentialToken(raw: string): string {
  return cleanEnvString(raw).replace(/\s+/g, '');
}

function readRuntimeEnv(key: string): string {
  if (typeof process !== 'undefined' && process.env && typeof process.env[key] === 'string') {
    return cleanEnvString(process.env[key]);
  }
  return '';
}

function getPayHereEnvValue(env: PayHereEnv = {}, key: keyof PayHereEnv): string {
  const direct = cleanEnvString(env[key]);
  if (direct) return direct;
  return readRuntimeEnv(String(key));
}

function getSupabaseConfig(env: PayHereEnv = {}) {
  let sbUrl = (
    getPayHereEnvValue(env, 'SUPABASE_URL') ||
    getPayHereEnvValue(env, 'VITE_SUPABASE_URL') ||
    getPayHereEnvValue(env, 'PUBLIC_SUPABASE_URL') ||
    getPayHereEnvValue(env, 'NEXT_PUBLIC_SUPABASE_URL') ||
    getPayHereEnvValue(env, 'SUPABASE_PROJECT_URL')
  ).replace(/\/+$/, '');
  if (sbUrl && !/^https?:\/\//i.test(sbUrl)) {
    sbUrl = `https://${sbUrl}`;
  }
  const sbKey = (
    getPayHereEnvValue(env, 'SUPABASE_SERVICE_ROLE_KEY') ||
    getPayHereEnvValue(env, 'SUPABASE_SERVICE_KEY') ||
    getPayHereEnvValue(env, 'SUPABASE_SECRET_KEY') ||
    getPayHereEnvValue(env, 'SUPABASE_ANON_KEY') ||
    getPayHereEnvValue(env, 'VITE_SUPABASE_ANON_KEY') ||
    getPayHereEnvValue(env, 'PUBLIC_SUPABASE_ANON_KEY') ||
    getPayHereEnvValue(env, 'NEXT_PUBLIC_SUPABASE_ANON_KEY') ||
    getPayHereEnvValue(env, 'SUPABASE_PUBLISHABLE_KEY') ||
    getPayHereEnvValue(env, 'VITE_SUPABASE_PUBLISHABLE_KEY')
  ).trim();
  return { sbUrl, sbKey };
}

function getPayHereApiBaseUrl(env: PayHereEnv = {}): string {
  const mode = getPayHereEnvValue(env, 'PAYHERE_ENV').toLowerCase();
  return mode === 'sandbox' ? 'https://sandbox.payhere.lk' : 'https://www.payhere.lk';
}

function encodeBasicAuthBase64(appId: string, appSecret: string): string {
  const bytes = new TextEncoder().encode(`${appId}:${appSecret}`);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

let cachedOAuthToken: { token: string; expiresAt: number; cacheKey: string } | null = null;

async function getPayHereMerchantAccessToken(env: PayHereEnv): Promise<{
  ok: boolean;
  token?: string;
  error?: string;
}> {
  const appId = getPayHereEnvValue(env, 'PAYHERE_APP_ID');
  const appSecret = getPayHereEnvValue(env, 'PAYHERE_APP_SECRET');
  if (!appId || !appSecret) {
    return {
      ok: false,
      error: 'PAYHERE_APP_ID හෝ PAYHERE_APP_SECRET server environment (.env) හි සකසා නොමැත.',
    };
  }

  const baseUrl = getPayHereApiBaseUrl(env);
  const cacheKey = `${baseUrl}:${appId.slice(0, 8)}`;
  if (cachedOAuthToken && cachedOAuthToken.cacheKey === cacheKey && Date.now() < cachedOAuthToken.expiresAt) {
    return { ok: true, token: cachedOAuthToken.token };
  }

  try {
    const basicAuth = encodeBasicAuthBase64(appId, appSecret);
    const res = await fetch(`${baseUrl}/merchant/v1/oauth/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
    });

    const data = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      expires_in?: number;
      error?: string;
      error_description?: string;
    };

    if (!res.ok || !data.access_token) {
      return {
        ok: false,
        error: data.error_description || data.error || `PayHere OAuth failed (${res.status})`,
      };
    }

    const ttlMs = Math.max(60, Number(data.expires_in || 599) - 45) * 1000;
    cachedOAuthToken = {
      token: data.access_token,
      expiresAt: Date.now() + ttlMs,
      cacheKey,
    };

    return { ok: true, token: data.access_token };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to connect to PayHere OAuth endpoint',
    };
  }
}

async function callSupabaseRpc(
  env: PayHereEnv,
  rpcName: string,
  body: Record<string, unknown>
): Promise<{ ok: boolean; status: number; data: unknown }> {
  const { sbUrl, sbKey } = getSupabaseConfig(env);
  if (!sbUrl || !sbKey) {
    return { ok: false, status: 503, data: null };
  }
  try {
    const res = await fetch(`${sbUrl}/rest/v1/rpc/${rpcName}`, {
      method: 'POST',
      headers: {
        apikey: sbKey,
        Authorization: `Bearer ${sbKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 500, data: null };
  }
}

async function supabaseRestFetch(
  env: PayHereEnv,
  path: string,
  init: RequestInit = {}
): Promise<{ ok: boolean; status: number; data: unknown }> {
  const { sbUrl, sbKey } = getSupabaseConfig(env);
  if (!sbUrl || !sbKey) {
    return { ok: false, status: 503, data: null };
  }
  try {
    const headers: Record<string, string> = {
      apikey: sbKey,
      Authorization: `Bearer ${sbKey}`,
      'Content-Type': 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    };
    const res = await fetch(`${sbUrl}/rest/v1/${path}`, { ...init, headers });
    const data = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 500, data: null };
  }
}

function buildPayHereAdminNoteTags(params: {
  md5sig?: string | null;
  paymentId?: string | null;
  statusCode?: number | null;
  md5sigVerified?: boolean;
}): string {
  const parts = ['[PAYHERE_METHOD]'];
  if (params.md5sig) parts.push(`[PH_SIG:${params.md5sig}]`);
  if (params.paymentId) parts.push(`[PH_PID:${params.paymentId}]`);
  if (params.statusCode !== undefined && params.statusCode !== null) {
    parts.push(`[PH_SC:${params.statusCode}]`);
  }
  if (params.md5sigVerified) parts.push('[PH_VERIFIED:true]');
  return parts.join('');
}

async function recordPendingPayHereOrderInDb(
  env: PayHereEnv,
  params: {
    orderId: string;
    paymentId?: string | null;
    intentToken?: string | null;
    md5sig?: string | null;
    md5sigVerified?: boolean;
    statusCode?: number | null;
    fullName?: string | null;
    whatsapp?: string | null;
    email?: string | null;
    nic?: string | null;
    city?: string | null;
    packageTier?: string | null;
    amount?: number | null;
  }
): Promise<{
  ok: boolean;
  alreadyApproved: boolean;
  orderId: string;
  transactionId: string;
  studentName?: string | null;
  username?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  packageTier?: string | null;
  amount?: number | null;
  validUntil?: string | null;
  paidAt?: string | null;
  isNewStudent?: boolean;
}> {
  // First check if this PayHere order/batch corresponds to Lecturer Video Course order(s)
  const txnRef = (params.paymentId || params.orderId || '').trim();
  const safeOrderFilter = encodeURIComponent(params.orderId);
  const safeTxnFilter = encodeURIComponent(txnRef);

  const lecturerSalesLookup = await supabaseRestFetch(
    env,
    `lecturer_sales?or=(order_id.eq.${safeOrderFilter},cart_batch_id.eq.${safeOrderFilter},transaction_id.eq.${safeOrderFilter}${txnRef ? `,transaction_id.eq.${safeTxnFilter}` : ''})&order=purchased_at.desc`
  );
  const matchedLecturerSales = Array.isArray(lecturerSalesLookup.data)
    ? (lecturerSalesLookup.data as Array<Record<string, unknown>>)
    : [];

  if (matchedLecturerSales.length > 0 || params.packageTier === 'lecturer_course') {
    if (matchedLecturerSales.length > 0) {
      const pendingRows = matchedLecturerSales.filter(
        (r) => String(r.status || '').toLowerCase() !== 'approved'
      );
      if (params.paymentId && pendingRows.length > 0) {
        for (const r of pendingRows) {
          if (r.id) {
            await supabaseRestFetch(env, `lecturer_sales?id=eq.${encodeURIComponent(String(r.id))}`, {
              method: 'PATCH',
              body: JSON.stringify({
                transaction_id: params.paymentId,
                payment_method: 'payhere',
              }),
            }).catch(() => {});
          }
        }
      }
      const first = matchedLecturerSales[0];
      const allApproved = matchedLecturerSales.every(
        (r) => String(r.status || '').toLowerCase() === 'approved'
      );
      const totalGross = matchedLecturerSales.reduce(
        (sum, r) => sum + Number(r.gross_amount ?? 0),
        0
      );
      return {
        ok: true,
        alreadyApproved: allApproved,
        orderId: String(first.cart_batch_id || first.order_id || params.orderId),
        transactionId: String(params.paymentId || first.transaction_id || txnRef),
        studentName: (first.student_name as string) || params.fullName || null,
        whatsapp: (first.student_whatsapp as string) || params.whatsapp || null,
        email: (first.student_email as string) || params.email || null,
        packageTier: 'lecturer_course',
        amount: totalGross > 0 ? totalGross : params.amount ?? null,
        validUntil: allApproved ? (first.access_expires_at as string) || 'active' : null,
        paidAt: (first.approved_at as string) || (first.purchased_at as string) || null,
      };
    }
    return {
      ok: true,
      alreadyApproved: false,
      orderId: params.orderId,
      transactionId: txnRef,
      studentName: params.fullName || null,
      whatsapp: params.whatsapp || null,
      email: params.email || null,
      packageTier: 'lecturer_course',
      amount: params.amount ?? null,
    };
  }

  const rpcRes = await callSupabaseRpc(env, 'record_pending_payhere_order', {
    p_order_id: params.orderId,
    p_payment_id: params.paymentId || null,
    p_intent_token: params.intentToken || null,
    p_md5sig: params.md5sig || null,
    p_md5sig_verified: Boolean(params.md5sigVerified),
    p_status_code: params.statusCode ?? 2,
    p_full_name: params.fullName || null,
    p_whatsapp: params.whatsapp || null,
    p_email: params.email || null,
    p_nic: params.nic || null,
    p_city: params.city || null,
    p_package_tier:
      params.packageTier && ['silver', 'gold', 'premium', 'video_course'].includes(params.packageTier)
        ? params.packageTier
        : null,
    p_amount: params.amount ?? null,
  });

  if (rpcRes.ok && rpcRes.data && typeof rpcRes.data === 'object') {
    const d = rpcRes.data as Record<string, unknown>;
    if (d.success) {
      return {
        ok: true,
        alreadyApproved: Boolean(d.already_approved || d.already_activated),
        orderId: String(d.order_id || params.orderId),
        transactionId: String(d.transaction_id || params.paymentId || params.orderId),
        studentName: (d.student_name as string) || params.fullName || null,
        username: (d.username as string) || null,
        whatsapp: (d.whatsapp as string) || params.whatsapp || null,
        email: (d.email as string) || params.email || null,
        packageTier: (d.package_tier as string) || params.packageTier || null,
        amount: typeof d.amount === 'number' ? d.amount : params.amount ?? null,
        validUntil: (d.package_valid_until as string) || null,
        paidAt: (d.paid_at as string) || null,
        isNewStudent: Boolean(d.is_new_student),
      };
    }
  }

  // Safe REST fallback when migration hasn't added record_pending_payhere_order yet
  const existingRes = await supabaseRestFetch(
    env,
    `payment_orders?or=(id.eq.${safeOrderFilter},transaction_id.eq.${safeTxnFilter},transaction_id.eq.${safeOrderFilter})&order=submitted_at.desc&limit=1`
  );
  const existingRows = Array.isArray(existingRes.data)
    ? (existingRes.data as Array<Record<string, unknown>>)
    : [];
  const existing = existingRows[0];

  const metaTags = buildPayHereAdminNoteTags({
    md5sig: params.md5sig,
    paymentId: params.paymentId || txnRef,
    statusCode: params.statusCode ?? 2,
    md5sigVerified: params.md5sigVerified,
  });

  if (existing && String(existing.status || '').toLowerCase() === 'approved') {
    return {
      ok: true,
      alreadyApproved: true,
      orderId: String(existing.id || params.orderId),
      transactionId: String(existing.transaction_id || txnRef),
      studentName: (existing.full_name as string) || params.fullName || null,
      username: (existing.assigned_username as string) || null,
      whatsapp: (existing.whatsapp as string) || params.whatsapp || null,
      email: (existing.email as string) || params.email || null,
      packageTier: (existing.package_tier as string) || params.packageTier || null,
      amount: typeof existing.amount === 'number' ? existing.amount : params.amount ?? null,
      paidAt: (existing.approved_at as string) || (existing.submitted_at as string) || null,
      isNewStudent: Boolean(existing.is_new_account),
    };
  }

  if (existing && existing.id) {
    const prevNotes = typeof existing.admin_notes === 'string' ? existing.admin_notes : '';
    const mergedNotes = prevNotes.includes('[PH_SIG:') ? prevNotes : `${prevNotes} ${metaTags}`.trim();
    await supabaseRestFetch(env, `payment_orders?id=eq.${encodeURIComponent(String(existing.id))}`, {
      method: 'PATCH',
      body: JSON.stringify({
        transaction_id: params.paymentId || existing.transaction_id || txnRef,
        payment_method: 'payhere',
        auto_activated: false,
        admin_notes: mergedNotes,
      }),
    });
    return {
      ok: true,
      alreadyApproved: false,
      orderId: String(existing.id),
      transactionId: String(params.paymentId || existing.transaction_id || txnRef),
      studentName: (existing.full_name as string) || params.fullName || null,
      whatsapp: (existing.whatsapp as string) || params.whatsapp || null,
      email: (existing.email as string) || params.email || null,
      packageTier: (existing.package_tier as string) || params.packageTier || null,
      amount: typeof existing.amount === 'number' ? existing.amount : params.amount ?? null,
    };
  }

  // Enrich customer/package info from payhere_checkout_intents if intentToken was passed in custom_1
  let hydratedFullName = params.fullName || null;
  let hydratedWhatsapp = params.whatsapp || null;
  let hydratedEmail = params.email || null;
  let hydratedNic = params.nic || null;
  let hydratedCity = params.city || null;
  let hydratedTier = params.packageTier || null;
  let hydratedPromoCode: string | null = null;
  let hydratedPublisherId: string | null = null;
  let hydratedOriginalAmount: number | null = null;
  let hydratedDiscountAmount: number | null = null;

  if (params.intentToken) {
    const intentRes = await supabaseRestFetch(
      env,
      `payhere_checkout_intents?intent_token=eq.${encodeURIComponent(params.intentToken)}&limit=1`
    );
    const intentRow = Array.isArray(intentRes.data)
      ? (intentRes.data[0] as Record<string, unknown> | undefined)
      : undefined;
    if (intentRow) {
      if (!hydratedFullName && typeof intentRow.full_name === 'string') hydratedFullName = intentRow.full_name;
      if (!hydratedWhatsapp && typeof intentRow.whatsapp === 'string') hydratedWhatsapp = intentRow.whatsapp;
      if (!hydratedEmail && typeof intentRow.email === 'string') hydratedEmail = intentRow.email;
      if (!hydratedNic && typeof intentRow.nic === 'string') hydratedNic = intentRow.nic;
      if (!hydratedCity && typeof intentRow.city === 'string') hydratedCity = intentRow.city;
      if (!hydratedTier && typeof intentRow.package_tier === 'string') hydratedTier = intentRow.package_tier;
      if (typeof intentRow.promo_code === 'string') hydratedPromoCode = intentRow.promo_code;
      if (typeof intentRow.publisher_id === 'string') hydratedPublisherId = intentRow.publisher_id;
      if (typeof intentRow.original_amount === 'number') hydratedOriginalAmount = intentRow.original_amount;
      if (typeof intentRow.discount_amount === 'number') hydratedDiscountAmount = intentRow.discount_amount;
    }
  }

  // Create new PENDING order ONLY if we have whatsapp/student info (or intent)
  const resolvedTier =
    hydratedTier && ['silver', 'gold', 'premium', 'video_course'].includes(hydratedTier)
      ? hydratedTier
      : 'silver';
  const newOrderId = params.orderId.startsWith('ord_') ? params.orderId : `ord_ph_${params.orderId}`;
  const insertBody: Record<string, unknown> = {
    id: newOrderId,
    full_name: hydratedFullName || 'EPS Student',
    whatsapp: hydratedWhatsapp || 'N/A',
    email: hydratedEmail || 'student@epssrilanka.lk',
    nic: hydratedNic || null,
    city: hydratedCity || null,
    package_tier: resolvedTier,
    amount: params.amount ?? 0,
    payment_method: 'payhere',
    transaction_id: txnRef,
    status: 'pending',
    auto_activated: false,
    submitted_at: new Date().toISOString(),
    admin_notes: `${metaTags} PayHere payment verified — awaiting manual Admin approval`,
  };
  if (hydratedPromoCode) insertBody.promo_code = hydratedPromoCode;
  if (hydratedPublisherId) insertBody.publisher_id = hydratedPublisherId;
  if (hydratedOriginalAmount !== null) insertBody.original_amount = hydratedOriginalAmount;
  if (hydratedDiscountAmount !== null) insertBody.discount_amount = hydratedDiscountAmount;

  const insertRes = await supabaseRestFetch(env, 'payment_orders', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(insertBody),
  });

  return {
    ok: insertRes.ok,
    alreadyApproved: false,
    orderId: newOrderId,
    transactionId: txnRef,
    studentName: hydratedFullName,
    whatsapp: hydratedWhatsapp,
    email: hydratedEmail,
    packageTier: resolvedTier,
    amount: params.amount ?? null,
  };
}

// Standard RFC 1321 MD5 implementation in pure TypeScript (Node + Cloudflare Workers compatible)
const MD5_S = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];

const MD5_K = Array.from({ length: 64 }, (_, i) =>
  Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0
);

function rotl(x: number, n: number): number {
  return ((x << n) | (x >>> (32 - n))) >>> 0;
}

export function md5Hex(input: string): string {
  const utf8 = new TextEncoder().encode(input);
  const bitLen = utf8.length * 8;
  const padLen = ((56 - ((utf8.length + 1) % 64)) + 64) % 64;
  const totalLen = utf8.length + 1 + padLen + 8;
  const buf = new Uint8Array(totalLen);
  buf.set(utf8, 0);
  buf[utf8.length] = 0x80;

  const view = new DataView(buf.buffer);
  view.setUint32(totalLen - 8, bitLen >>> 0, true);
  view.setUint32(totalLen - 4, Math.floor(bitLen / 0x100000000) >>> 0, true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  for (let offset = 0; offset < totalLen; offset += 64) {
    let A = a0;
    let B = b0;
    let C = c0;
    let D = d0;

    for (let i = 0; i < 64; i++) {
      let F = 0;
      let g = 0;
      if (i < 16) {
        F = (B & C) | (~B & D);
        g = i;
      } else if (i < 32) {
        F = (D & B) | (~D & C);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        F = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        F = C ^ (B | ~D);
        g = (7 * i) % 16;
      }
      const mVal = view.getUint32(offset + g * 4, true);
      const sum = (F + A + MD5_K[i] + mVal) >>> 0;
      A = D;
      D = C;
      C = B;
      B = (B + rotl(sum, MD5_S[i])) >>> 0;
    }

    a0 = (a0 + A) >>> 0;
    b0 = (b0 + B) >>> 0;
    c0 = (c0 + C) >>> 0;
    d0 = (d0 + D) >>> 0;
  }

  const toHexLE = (val: number) => {
    let hex = '';
    for (let i = 0; i < 4; i++) {
      const byte = (val >>> (i * 8)) & 0xff;
      hex += byte.toString(16).padStart(2, '0');
    }
    return hex;
  };

  return toHexLE(a0) + toHexLE(b0) + toHexLE(c0) + toHexLE(d0);
}

export function timingSafeEqualAscii(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function computePayHereMd5Sig(params: {
  merchantId: string;
  orderId: string;
  payhereAmount: string;
  payhereCurrency: string;
  statusCode: string;
  merchantSecret: string;
}): string {
  const secretHash = md5Hex(params.merchantSecret).toUpperCase();
  const payload =
    params.merchantId +
    params.orderId +
    params.payhereAmount +
    params.payhereCurrency +
    params.statusCode +
    secretHash;
  return md5Hex(payload).toUpperCase();
}

export function verifyPayHereMd5Sig(params: {
  merchantId: string;
  orderId: string;
  payhereAmount: string;
  payhereCurrency: string;
  statusCode: string;
  md5sig: string;
  merchantSecret: string;
}): boolean {
  if (!params.md5sig || !params.merchantSecret) return false;
  const expected = computePayHereMd5Sig(params);
  return timingSafeEqualAscii(params.md5sig.trim().toUpperCase(), expected);
}

export interface PayHereNotifyPayload {
  merchant_id: string;
  order_id: string;
  payment_id: string;
  payhere_amount: string;
  payhere_currency: string;
  status_code: string;
  md5sig: string;
  status_message: string;
  method: string;
  custom_1: string;
  custom_2: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  subscription_id: string;
  authorization_token: string;
}

export function normalizePayHerePayload(
  raw: Record<string, unknown>
): PayHereNotifyPayload {
  const str = (k: string) => {
    const v = raw[k];
    return typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '';
  };
  const fullNameCombined = [str('first_name'), str('last_name')].filter(Boolean).join(' ').trim();
  return {
    merchant_id: str('merchant_id'),
    order_id: str('order_id'),
    payment_id: str('payment_id'),
    payhere_amount: str('payhere_amount'),
    payhere_currency: str('payhere_currency'),
    status_code: str('status_code'),
    md5sig: str('md5sig'),
    status_message: str('status_message'),
    method: str('method'),
    custom_1: str('custom_1'),
    custom_2: str('custom_2'),
    customer_name: str('customer_name') || str('card_holder_name') || fullNameCombined,
    customer_email: str('email') || str('customer_email'),
    customer_phone: str('phone') || str('customer_phone'),
    subscription_id: str('subscription_id'),
    authorization_token: str('authorization_token'),
  };
}

export async function processPayHereNotification(
  rawBody: Record<string, unknown>,
  env: PayHereEnv = {}
): Promise<{ status: number; body: Record<string, unknown> }> {
  const payload = normalizePayHerePayload(rawBody);
  const orderId = payload.order_id || payload.payment_id;

  if (!orderId) {
    return {
      status: 400,
      body: { ok: false, error: 'Missing order_id or payment_id' },
    };
  }

  const configuredMerchantId = getPayHereEnvValue(env, 'PAYHERE_MERCHANT_ID');
  if (configuredMerchantId && payload.merchant_id && payload.merchant_id !== configuredMerchantId) {
    return {
      status: 400,
      body: { ok: false, verified: false, error: 'Invalid PayHere merchant_id' },
    };
  }

  const merchantSecret = getPayHereEnvValue(env, 'PAYHERE_MERCHANT_SECRET').replace(/\s+/g, '');
  const wwwMerchantSecret = getPayHereEnvValue(env, 'PAYHERE_WWW_MERCHANT_SECRET').replace(/\s+/g, '');
  const candidateSecrets = [merchantSecret, wwwMerchantSecret].filter(Boolean);
  let md5sigVerified = false;

  if (candidateSecrets.length > 0) {
    md5sigVerified = candidateSecrets.some((sec) =>
      verifyPayHereMd5Sig({
        merchantId: payload.merchant_id,
        orderId: payload.order_id,
        payhereAmount: payload.payhere_amount,
        payhereCurrency: payload.payhere_currency,
        statusCode: payload.status_code,
        md5sig: payload.md5sig,
        merchantSecret: sec,
      })
    );

    if (!md5sigVerified) {
      return {
        status: 400,
        body: { ok: false, verified: false, error: 'Invalid PayHere md5sig signature' },
      };
    }
  }

  const parsedAmount = Number(payload.payhere_amount);
  const parsedStatus = Number(payload.status_code);

  const safeRawPayload = {
    merchant_id: payload.merchant_id || null,
    order_id: orderId,
    payment_id: payload.payment_id || null,
    payhere_amount: payload.payhere_amount || null,
    payhere_currency: payload.payhere_currency || null,
    status_code: payload.status_code || null,
    status_message: payload.status_message || null,
    md5sig: payload.md5sig || null,
    method: payload.method || null,
    custom_1: payload.custom_1 || null,
    custom_2: payload.custom_2 || null,
    customer_name: payload.customer_name || null,
    customer_email: payload.customer_email || null,
    customer_phone: payload.customer_phone || null,
    subscription_id: payload.subscription_id || null,
  };

  let loggedOk = false;
  const rpcLogRes = await callSupabaseRpc(env, 'record_payhere_notification', {
    p_merchant_id: payload.merchant_id || null,
    p_order_id: orderId,
    p_payment_id: payload.payment_id || null,
    p_payhere_amount: Number.isFinite(parsedAmount) ? parsedAmount : null,
    p_payhere_currency: payload.payhere_currency || null,
    p_status_code: Number.isFinite(parsedStatus) ? parsedStatus : null,
    p_status_message: payload.status_message || null,
    p_method: payload.method || null,
    p_md5sig_verified: md5sigVerified,
    p_custom_1: payload.custom_1 || null,
    p_custom_2: payload.custom_2 || null,
    p_raw_payload: safeRawPayload,
  });
  loggedOk = rpcLogRes.ok;

  if (!loggedOk) {
    const restLogRes = await supabaseRestFetch(env, 'payhere_notifications', {
      method: 'POST',
      body: JSON.stringify({
        id: `phn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        merchant_id: payload.merchant_id || null,
        order_id: orderId,
        payment_id: payload.payment_id || null,
        payhere_amount: Number.isFinite(parsedAmount) ? parsedAmount : null,
        payhere_currency: payload.payhere_currency || null,
        status_code: Number.isFinite(parsedStatus) ? parsedStatus : null,
        status_message: payload.status_message || null,
        method: payload.method || null,
        md5sig: payload.md5sig || null,
        md5sig_verified: md5sigVerified,
        custom_1: payload.custom_1 || null,
        custom_2: payload.custom_2 || null,
        raw_payload: safeRawPayload,
        received_at: new Date().toISOString(),
      }),
    });
    loggedOk = restLogRes.ok;
  }

  // Never auto-activate student accounts; record a PENDING order with md5sig for Admin signature acceptance & approval.
  let pendingRecorded = false;
  if (parsedStatus === 2 && md5sigVerified) {
    const rec = await recordPendingPayHereOrderInDb(env, {
      orderId,
      paymentId: payload.payment_id || null,
      intentToken: payload.custom_1 || null,
      md5sig: payload.md5sig || null,
      md5sigVerified,
      statusCode: parsedStatus,
      fullName: payload.customer_name || null,
      whatsapp: payload.customer_phone || null,
      email: payload.customer_email || null,
      packageTier:
        payload.custom_2 &&
        ['silver', 'gold', 'premium', 'video_course', 'lecturer_course'].includes(payload.custom_2)
          ? payload.custom_2
          : null,
      amount: Number.isFinite(parsedAmount) ? parsedAmount : null,
    });
    pendingRecorded = rec.ok;
  }

  return {
    status: 200,
    body: {
      ok: true,
      order_id: orderId,
      payment_id: payload.payment_id || null,
      status_code: Number.isFinite(parsedStatus) ? parsedStatus : null,
      md5sig: payload.md5sig || null,
      verified: md5sigVerified,
      logged: loggedOk,
      auto_activated: false,
      pending_admin_approval: pendingRecorded,
    },
  };
}

/**
 * Verifies a PayHere payment via Supabase verified webhook log or PayHere Retrieval API,
 * and triggers PayHere-only auto-activation when status is confirmed.
 */
export async function verifyPayHerePaymentAndActivate(
  rawBody: Record<string, unknown>,
  env: PayHereEnv = {}
): Promise<{ status: number; body: Record<string, unknown> }> {
  const str = (k: string) => (typeof rawBody[k] === 'string' ? (rawBody[k] as string).trim() : '');
  const orderId = str('orderId') || str('order_id');
  const paymentId = str('paymentId') || str('payment_id');
  const intentToken = str('intentToken') || str('intent_token');
  const statusCodeParamRaw = rawBody.statusCode ?? rawBody.status_code;
  const statusCodeParam =
    statusCodeParamRaw !== undefined && statusCodeParamRaw !== null && statusCodeParamRaw !== ''
      ? Number(statusCodeParamRaw)
      : null;

  const fullName = str('fullName') || str('full_name');
  const whatsapp = str('whatsapp');
  const email = str('email');
  const nic = str('nic');
  const city = str('city');
  const packageTier = str('packageTier') || str('package_tier');
  const rawAmount = Number(rawBody.amount);
  const amount = Number.isFinite(rawAmount) && rawAmount > 0 ? rawAmount : null;

  // Strictly refuse to activate if PayHere returned a negative status code (-1 cancelled, -2 failed, -3 chargedback)
  if (statusCodeParam !== null && Number.isFinite(statusCodeParam) && statusCodeParam < 0) {
    return {
      status: 200,
      body: {
        ok: true,
        verified: false,
        activated: false,
        failed: true,
        status_code: statusCodeParam,
        reason: 'PAYMENT_FAILED_OR_CANCELLED',
      },
    };
  }

  const lookupId = orderId || paymentId;

  // If no orderId/paymentId in query string (e.g. direct Payment Link return), check intentToken
  if (!lookupId && intentToken) {
    const intentRes = await callSupabaseRpc(env, 'verify_payhere_intent_status_and_activate', {
      p_intent_token: intentToken,
      p_whatsapp: whatsapp || null,
      p_email: email || null,
    });
    const intentData = (intentRes.data && typeof intentRes.data === 'object' ? intentRes.data : {}) as Record<
      string,
      unknown
    >;
    const alreadyApprovedByAdmin = Boolean(intentData.already_activated || intentData.already_approved);
    const verifiedPaid = alreadyApprovedByAdmin || Boolean(intentData.verified || intentData.activated || intentData.pending_admin_approval);

    if (verifiedPaid && !alreadyApprovedByAdmin && intentData.order_id) {
      await recordPendingPayHereOrderInDb(env, {
        orderId: String(intentData.order_id),
        paymentId: (intentData.transaction_id as string) || null,
        intentToken,
        md5sigVerified: true,
        statusCode: 2,
        fullName: (intentData.student_name as string) || fullName || null,
        whatsapp: (intentData.whatsapp as string) || whatsapp || null,
        email: (intentData.email as string) || email || null,
        nic: nic || null,
        city: city || null,
        packageTier: (intentData.package_tier as string) || packageTier || null,
        amount: typeof intentData.amount === 'number' ? intentData.amount : amount ?? null,
      });
    }

    return {
      status: 200,
      body: {
        ok: true,
        verified: verifiedPaid,
        activated: alreadyApprovedByAdmin,
        already_activated: alreadyApprovedByAdmin,
        pending_admin_approval: verifiedPaid && !alreadyApprovedByAdmin,
        failed: Boolean(intentData.failed),
        pending: Boolean(intentData.pending),
        status_code: intentData.status_code ?? (verifiedPaid ? 2 : null),
        status_message: intentData.status_message || null,
        order_id: intentData.order_id || null,
        transaction_id: intentData.transaction_id || null,
        student_name: intentData.student_name || fullName || null,
        username: alreadyApprovedByAdmin ? intentData.username || null : null,
        whatsapp: intentData.whatsapp || whatsapp || null,
        email: intentData.email || email || null,
        amount: intentData.amount ?? amount ?? null,
        package_tier: intentData.package_tier || packageTier || null,
        package_valid_until: alreadyApprovedByAdmin ? intentData.package_valid_until || null : null,
        paid_at: intentData.paid_at || null,
        promo_code: intentData.promo_code || null,
        original_amount: intentData.original_amount ?? null,
        discount_amount: intentData.discount_amount ?? null,
        is_new_student: false,
        initial_password: null,
        reason: intentData.reason || null,
      },
    };
  }

  if (!lookupId) {
    return {
      status: 400,
      body: { ok: false, error: 'Missing orderId, paymentId, or intentToken' },
    };
  }

  let verifiedViaApi = false;
  let apiPaymentStatus: string | null = null;
  let apiPaymentRecord: Record<string, unknown> | null = null;

  // 1. Check live PayHere Retrieval API if App ID & Secret are configured
  if (getPayHereEnvValue(env, 'PAYHERE_APP_ID') && getPayHereEnvValue(env, 'PAYHERE_APP_SECRET')) {
    const tokenRes = await getPayHereMerchantAccessToken(env);
    if (tokenRes.ok && tokenRes.token) {
      const baseUrl = getPayHereApiBaseUrl(env);
      try {
        const searchRes = await fetch(
          `${baseUrl}/merchant/v1/payment/search?order_id=${encodeURIComponent(lookupId)}`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${tokenRes.token}`,
              'Content-Type': 'application/json',
            },
          }
        );
        const searchJson = (await searchRes.json().catch(() => null)) as {
          status?: number;
          data?: Array<Record<string, unknown>>;
        } | null;
        const payments = Array.isArray(searchJson?.data) ? searchJson.data : [];
        const matched =
          payments.find((p) => ['RECEIVED', 'CAPTURED'].includes(String(p.status || '').toUpperCase())) ||
          payments[0];
        if (matched) {
          apiPaymentRecord = matched;
          apiPaymentStatus = String(matched.status || '').toUpperCase();

          // If Retrieval API explicitly says FAILED/CANCELED/CHARGEDBACK/DECLINED, return failed!
          if (['FAILED', 'CANCELED', 'CANCELLED', 'CHARGEDBACK', 'DECLINED', 'REJECTED'].includes(apiPaymentStatus)) {
            return {
              status: 200,
              body: {
                ok: true,
                verified: false,
                activated: false,
                failed: true,
                api_status: apiPaymentStatus,
                status_code: -2,
                status_message: `PayHere Status: ${apiPaymentStatus}`,
                reason: 'PAYMENT_FAILED',
              },
            };
          }

          if (apiPaymentStatus === 'RECEIVED' || apiPaymentStatus === 'CAPTURED') {
            verifiedViaApi = true;
            const matchedPayId = String(matched.payment_id || paymentId || '');
            const matchedAmount = Number(matched.amount ?? amount ?? 0);
            const matchedCurrency = String(matched.currency || 'LKR');
            const matchedMethod = String(matched.payment_method?.toString() || 'PAYHERE');
            const custObj =
              matched.customer && typeof matched.customer === 'object'
                ? (matched.customer as Record<string, unknown>)
                : {};
            await callSupabaseRpc(env, 'record_payhere_notification', {
              p_merchant_id: getPayHereEnvValue(env, 'PAYHERE_MERCHANT_ID') || null,
              p_order_id: String(matched.order_id || lookupId),
              p_payment_id: matchedPayId || null,
              p_payhere_amount: Number.isFinite(matchedAmount) && matchedAmount > 0 ? matchedAmount : amount,
              p_payhere_currency: matchedCurrency,
              p_status_code: 2,
              p_status_message: `API_VERIFIED:${apiPaymentStatus}`,
              p_method: matchedMethod,
              p_md5sig_verified: true,
              p_custom_1: intentToken || null,
              p_custom_2: packageTier || null,
              p_raw_payload: {
                verified_via_api: 'true',
                order_id: String(matched.order_id || lookupId),
                payment_id: matchedPayId || null,
                customer_email: typeof custObj.email === 'string' ? custObj.email : email || null,
                customer_phone: typeof custObj.phone === 'string' ? custObj.phone : whatsapp || null,
              },
            });
          }
        }
      } catch {
        // Fall through to DB webhook status check
      }
    }
  }

  // 2. Check existing webhook record (md5sig_verified) and record PENDING order for manual Admin approval
  const statusCheckRes = await callSupabaseRpc(env, 'check_payhere_order_status', {
    p_order_id: orderId || lookupId,
  });
  const webhookStatus = (statusCheckRes.data && typeof statusCheckRes.data === 'object'
    ? statusCheckRes.data
    : {}) as Record<string, unknown>;

  if (webhookStatus.found && typeof webhookStatus.status_code === 'number' && webhookStatus.status_code < 0) {
    return {
      status: 200,
      body: {
        ok: true,
        verified: false,
        activated: false,
        pending_admin_approval: false,
        failed: true,
        status_code: webhookStatus.status_code,
        status_message: webhookStatus.status_message || null,
        reason: 'PAYMENT_FAILED',
      },
    };
  }

  if (webhookStatus.found && webhookStatus.status_code === 0) {
    return {
      status: 200,
      body: {
        ok: true,
        verified: false,
        activated: false,
        pending_admin_approval: false,
        pending: true,
        status_code: 0,
        status_message: webhookStatus.status_message || null,
        reason: 'PAYMENT_PENDING',
      },
    };
  }

  const verifiedViaWebhook = Boolean(
    webhookStatus.found && webhookStatus.status_code === 2 && webhookStatus.md5sig_verified
  );

  if (!verifiedViaApi && !verifiedViaWebhook) {
    return {
      status: 200,
      body: {
        ok: true,
        verified: false,
        verified_via_api: false,
        api_status: apiPaymentStatus,
        activated: false,
        pending_admin_approval: false,
        pending: true,
        status_code: null,
        order_id: orderId || lookupId,
        transaction_id: paymentId || lookupId,
        reason: 'VERIFICATION_REQUIRED',
      },
    };
  }

  const resolvedPayId =
    paymentId ||
    (apiPaymentRecord ? String(apiPaymentRecord.payment_id || '') : '') ||
    (typeof webhookStatus.payment_id === 'string' ? webhookStatus.payment_id : '') ||
    null;

  const pendingRec = await recordPendingPayHereOrderInDb(env, {
    orderId: orderId || lookupId,
    paymentId: resolvedPayId,
    intentToken: intentToken || null,
    md5sigVerified: verifiedViaApi || verifiedViaWebhook,
    statusCode: 2,
    fullName: fullName || null,
    whatsapp: whatsapp || null,
    email: email || null,
    nic: nic || null,
    city: city || null,
    packageTier:
      packageTier &&
      ['silver', 'gold', 'premium', 'video_course', 'lecturer_course'].includes(packageTier)
        ? packageTier
        : null,
    amount,
  });

  const isAlreadyAdminApproved = pendingRec.alreadyApproved;

  return {
    status: 200,
    body: {
      ok: true,
      verified: true,
      verified_via_api: verifiedViaApi,
      md5sig_verified: verifiedViaWebhook || verifiedViaApi,
      api_status: apiPaymentStatus,
      activated: isAlreadyAdminApproved,
      already_activated: isAlreadyAdminApproved,
      pending_admin_approval: !isAlreadyAdminApproved,
      failed: false,
      pending: false,
      status_code: 2,
      order_id: pendingRec.orderId || lookupId,
      transaction_id: pendingRec.transactionId || paymentId || lookupId,
      student_name: pendingRec.studentName || fullName || null,
      username: isAlreadyAdminApproved ? pendingRec.username || null : null,
      whatsapp: pendingRec.whatsapp || whatsapp || null,
      email: pendingRec.email || email || null,
      amount: pendingRec.amount ?? amount ?? null,
      package_tier: pendingRec.packageTier || packageTier || null,
      package_valid_until: isAlreadyAdminApproved ? pendingRec.validUntil || null : null,
      paid_at: pendingRec.paidAt || new Date().toISOString(),
      is_new_student: false,
      initial_password: null,
      reason: isAlreadyAdminApproved ? null : 'PENDING_ADMIN_APPROVAL',
    },
  };
}

const CANONICAL_PACKAGE_PRICES: Record<string, number> = {
  silver: 1500,
  gold: 4500,
  premium: 6000,
};

const CANONICAL_VIDEO_COURSE_PRICES: Record<string, number> = {
  free: 5500,
  silver: 5000,
  gold: 4000,
  premium: 3000,
};

function digitsOnly(val: string): string {
  return String(val || '').replace(/\D/g, '');
}

async function resolveAuthoritativePackagePrice(
  env: PayHereEnv,
  packageTier: string,
  whatsapp: string,
  studentUserId: string
): Promise<number> {
  if (packageTier === 'video_course') {
    let activeTier = 'free';
    if (studentUserId) {
      const stuById = await supabaseRestFetch(
        env,
        `students?id=eq.${encodeURIComponent(studentUserId)}&select=package_tier,is_active&limit=1`
      );
      const row = Array.isArray(stuById.data)
        ? (stuById.data[0] as Record<string, unknown> | undefined)
        : undefined;
      if (row && typeof row.package_tier === 'string') {
        activeTier = row.package_tier.toLowerCase();
      }
    } else if (whatsapp) {
      const waDigits = digitsOnly(whatsapp);
      if (waDigits.length >= 9) {
        const tail = waDigits.slice(-9);
        const stuByWa = await supabaseRestFetch(
          env,
          `students?whatsapp=ilike.*${encodeURIComponent(tail)}*&select=package_tier,whatsapp&limit=5`
        );
        const rows = Array.isArray(stuByWa.data)
          ? (stuByWa.data as Array<Record<string, unknown>>)
          : [];
        const matched = rows.find((r) => digitsOnly(String(r.whatsapp || '')).endsWith(tail));
        if (matched && typeof matched.package_tier === 'string') {
          activeTier = matched.package_tier.toLowerCase();
        }
      }
    }
    return CANONICAL_VIDEO_COURSE_PRICES[activeTier] ?? CANONICAL_VIDEO_COURSE_PRICES.free;
  }

  const pkgConfigsRes = await supabaseRestFetch(
    env,
    `package_configs?tier=eq.${encodeURIComponent(packageTier)}&select=discounted_price&limit=1`
  );
  const pkgConfigRow = Array.isArray(pkgConfigsRes.data)
    ? (pkgConfigsRes.data[0] as Record<string, unknown> | undefined)
    : undefined;
  const configPrice = Number(pkgConfigRow?.discounted_price ?? 0);
  if (Number.isFinite(configPrice) && configPrice > 0) {
    return configPrice;
  }

  const pkgRes = await supabaseRestFetch(
    env,
    `packages?tier=eq.${encodeURIComponent(packageTier)}&select=discounted_price&limit=1`
  );
  const pkgRow = Array.isArray(pkgRes.data)
    ? (pkgRes.data[0] as Record<string, unknown> | undefined)
    : undefined;
  const dbPrice = Number(pkgRow?.discounted_price ?? 0);
  if (Number.isFinite(dbPrice) && dbPrice > 0) {
    return dbPrice;
  }
  return CANONICAL_PACKAGE_PRICES[packageTier] ?? 0;
}

function normalizeHostToken(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '');
}

function normalizeHttpOrigin(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.origin.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

function sanitizeCheckoutField(value: string, fallback: string, maxLen = 80): string {
  const cleaned = (value || '')
    .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, maxLen).trim() || fallback;
}

function sanitizeCheckoutPhone(rawPhone: string): string {
  const cleaned = (rawPhone || '').replace(/[^\d+]/g, '').trim();
  if (cleaned.length >= 7) {
    return cleaned.slice(0, 20);
  }
  const digits = digitsOnly(rawPhone);
  return digits.length >= 7 ? digits.slice(0, 20) : '0770000000';
}

function sanitizeCheckoutEmail(rawEmail: string, whatsapp: string): string {
  const candidate = (rawEmail || '').trim();
  if (/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(candidate)) {
    return candidate.slice(0, 120);
  }
  return `${digitsOnly(whatsapp) || 'student'}@epssrilanka.lk`;
}

/**
 * Generates a signed PayHere Checkout API session (with server-computed MD5 hash)
 * when PAYHERE_MERCHANT_ID and PAYHERE_MERCHANT_SECRET are configured.
 * Resolves exact authoritative package prices server-side + applies Promo Code discounts.
 */
export async function createPayHereCheckoutSession(
  rawBody: Record<string, unknown>,
  env: PayHereEnv = {},
  requestMeta: PayHereRequestMeta = {}
): Promise<{ status: number; body: Record<string, unknown> }> {
  const merchantId = cleanCredentialToken(getPayHereEnvValue(env, 'PAYHERE_MERCHANT_ID'));
  const merchantSecret = cleanCredentialToken(getPayHereEnvValue(env, 'PAYHERE_MERCHANT_SECRET'));

  if (!merchantId || !merchantSecret) {
    return {
      status: 200,
      body: { ok: true, mode: 'not_configured', configured: false },
    };
  }

  const str = (k: string) => (typeof rawBody[k] === 'string' ? (rawBody[k] as string).trim() : '');
  const packageTier = str('packageTier') || str('package_tier');
  const fullName = str('fullName') || str('full_name') || 'EPS Student';
  const whatsapp = str('whatsapp');
  const studentUserId = str('studentUserId') || str('student_id');
  const email = sanitizeCheckoutEmail(str('email'), whatsapp);
  const nic = str('nic');
  const city = sanitizeCheckoutField(str('city'), 'Colombo', 50);
  const promoCode = str('promoCode') || str('promo_code');
  const intentToken = str('intentToken') || str('intent_token') || `PHINT-${Date.now()}`;

  const registeredDomain =
    normalizeHostToken(getPayHereEnvValue(env, 'PAYHERE_REGISTERED_DOMAIN')) || 'epssrilanka.lk';
  const extraDomains = getPayHereEnvValue(env, 'PAYHERE_ALLOWED_DOMAINS')
    .split(',')
    .map(normalizeHostToken)
    .filter(Boolean);
  const allowedHosts = new Set<string>([registeredDomain, ...extraDomains]);

  const headerProto = (requestMeta.protoHeader || 'https').split(',')[0].trim() || 'https';
  const headerHost = (requestMeta.hostHeader || '').split(',')[0].trim();
  const hostDerivedOrigin = headerHost ? normalizeHttpOrigin(`${headerProto}://${headerHost}`) : '';

  const resolvedOrigin =
    normalizeHttpOrigin(str('origin')) ||
    normalizeHttpOrigin(requestMeta.originHeader || '') ||
    normalizeHttpOrigin(requestMeta.refererHeader || '') ||
    hostDerivedOrigin ||
    `https://${registeredDomain}`;

  let currentHost = registeredDomain;
  try {
    currentHost = new URL(resolvedOrigin).hostname.toLowerCase();
  } catch {}

  const wwwMerchantSecret = cleanCredentialToken(
    getPayHereEnvValue(env, 'PAYHERE_WWW_MERCHANT_SECRET')
  );
  const envMode =
    getPayHereEnvValue(env, 'PAYHERE_ENV').toLowerCase() === 'sandbox' ? 'sandbox' : 'live';
  const isWwwMismatch = envMode === 'live' && currentHost === `www.${registeredDomain}`;
  const effectiveSecret =
    isWwwMismatch && wwwMerchantSecret ? wwwMerchantSecret : merchantSecret;
  const domainAuthorized =
    envMode === 'sandbox' || allowedHosts.has(currentHost) || (isWwwMismatch && Boolean(wwwMerchantSecret));

  if (
    !['silver', 'gold', 'premium', 'video_course', 'lecturer_course'].includes(packageTier) ||
    !whatsapp
  ) {
    return {
      status: 400,
      body: { ok: false, error: 'packageTier සහ whatsapp අනිවාර්ය වේ.' },
    };
  }

  const isPromoSupportedTier = ['silver', 'gold', 'premium'].includes(packageTier);
  if (promoCode && !isPromoSupportedTier) {
    return {
      status: 400,
      body: {
        ok: false,
        error: 'Promo Code වලංගු වන්නේ Silver, Gold සහ Premium පැකේජ සඳහා පමණි.',
      },
    };
  }

  let authoritativeBaseAmount = 0;
  let lecturerItemsSummary = '';

  if (['silver', 'gold', 'premium'].includes(packageTier)) {
    const tierRankMap: Record<string, number> = { free: 0, silver: 1, gold: 2, premium: 3 };
    let stuRow: Record<string, unknown> | null = null;
    if (studentUserId) {
      const sRes = await supabaseRestFetch(
        env,
        `students?id=eq.${encodeURIComponent(studentUserId)}&select=id,package_tier,package_valid_until,is_active,activated_at,created_at&limit=1`
      );
      if (sRes.ok && Array.isArray(sRes.data) && sRes.data[0]) {
        stuRow = sRes.data[0] as Record<string, unknown>;
      }
    }
    if (!stuRow && whatsapp) {
      const d = digitsOnly(whatsapp);
      const tail = d.length >= 9 ? d.slice(-9) : d;
      if (tail) {
        const sRes = await supabaseRestFetch(
          env,
          `students?whatsapp=ilike.*${encodeURIComponent(tail)}&select=id,package_tier,package_valid_until,is_active,activated_at,created_at&limit=1`
        );
        if (sRes.ok && Array.isArray(sRes.data) && sRes.data[0]) {
          stuRow = sRes.data[0] as Record<string, unknown>;
        }
      }
    }

    if (stuRow && stuRow.is_active === true) {
      const activeTier = String(stuRow.package_tier || 'free').toLowerCase();
      const activeRank = tierRankMap[activeTier] ?? 0;
      const targetRank = tierRankMap[packageTier] ?? 0;
      const todayIso = new Date().toISOString().split('T')[0];
      let validUntil = String(stuRow.package_valid_until || '');

      if (activeRank > 0 && validUntil !== 'pending' && validUntil !== 'expired') {
        if (validUntil === 'unlimited' || !/^\d{4}-\d{2}-\d{2}$/.test(validUntil)) {
          const anchorRaw = String(stuRow.activated_at || stuRow.created_at || '');
          const anchorDate =
            anchorRaw && !Number.isNaN(Date.parse(anchorRaw))
              ? new Date(anchorRaw).toISOString().split('T')[0]
              : todayIso;
          const anchorMs = Date.parse(`${anchorDate}T00:00:00.000Z`);
          const days = activeTier === 'silver' ? 30 : activeTier === 'gold' ? 180 : 730;
          validUntil = new Date((Number.isNaN(anchorMs) ? Date.now() : anchorMs) + days * 86400000)
            .toISOString()
            .split('T')[0];
        }

        if (/^\d{4}-\d{2}-\d{2}$/.test(validUntil) && validUntil >= todayIso && targetRank <= activeRank) {
          const todayMs = Date.parse(`${todayIso}T00:00:00.000Z`);
          const expMs = Date.parse(`${validUntil}T00:00:00.000Z`);
          const daysRemaining = Math.ceil((expMs - todayMs) / 86400000);
          if (daysRemaining > 2) {
            const unlockDate = new Date(expMs - 2 * 86400000).toISOString().split('T')[0];
            return {
              status: 400,
              body: {
                ok: false,
                error:
                  targetRank === activeRank
                    ? `Your ${activeTier.toUpperCase()} plan is active until ${validUntil} (${daysRemaining} days left). Renewal opens on ${unlockDate} (2 days before expiry).`
                    : `You are currently on ${activeTier.toUpperCase()} until ${validUntil}. Lower-tier plans open on ${unlockDate}.`,
              },
            };
          }
        }
      }
    }
  }

  if (packageTier === 'lecturer_course') {
    const requestedOrderId = str('orderId');
    if (!requestedOrderId) {
      return {
        status: 400,
        body: { ok: false, error: 'Lecturer course checkout requires orderId.' },
      };
    }
    const lecRes = await supabaseRestFetch(
      env,
      `lecturer_sales?or=(order_id.eq.${encodeURIComponent(requestedOrderId)},cart_batch_id.eq.${encodeURIComponent(requestedOrderId)})`
    );
    const lecRows = Array.isArray(lecRes.data)
      ? (lecRes.data as Array<Record<string, unknown>>)
      : [];
    if (lecRows.length > 0) {
      authoritativeBaseAmount = lecRows.reduce(
        (sum, row) => sum + Math.max(0, Number(row.gross_amount ?? 0)),
        0
      );
      lecturerItemsSummary = lecRows
        .map((row) =>
          String(row.lesson_title || row.module_title || row.course_title || 'Video Course')
        )
        .slice(0, 3)
        .join(', ');
      if (lecRows.length > 3) {
        lecturerItemsSummary += ` +${lecRows.length - 3} more`;
      }
    } else {
      const clientFallbackAmt = Number(rawBody.amount ?? 0);
      if (Number.isFinite(clientFallbackAmt) && clientFallbackAmt > 0) {
        authoritativeBaseAmount = clientFallbackAmt;
      }
      lecturerItemsSummary = sanitizeCheckoutField(str('itemLabel'), 'Lecturer Video Course', 90);
    }
  } else {
    authoritativeBaseAmount = await resolveAuthoritativePackagePrice(
      env,
      packageTier,
      whatsapp,
      studentUserId
    );
  }

  let finalAmount = authoritativeBaseAmount;
  let originalAmount = authoritativeBaseAmount;
  let discountAmount = 0;
  let publisherId: string | null = null;
  let verifiedPromoCode: string | null = null;

  if (promoCode && isPromoSupportedTier) {
    const promoRes = await callSupabaseRpc(env, 'validate_promo_code_for_checkout', {
      p_promo_code: promoCode,
      p_package_tier: packageTier,
      p_base_price: authoritativeBaseAmount > 0 ? authoritativeBaseAmount : null,
    });
    const pData = (promoRes.data && typeof promoRes.data === 'object' ? promoRes.data : {}) as Record<
      string,
      unknown
    >;
    if (!promoRes.ok || !pData.valid) {
      return {
        status: 400,
        body: {
          ok: false,
          error: (typeof pData.error === 'string' && pData.error) || 'වලංගු නොවන Promo Code එකකි.',
        },
      };
    }
    verifiedPromoCode = String(pData.promo_code || promoCode).toUpperCase();
    publisherId = typeof pData.publisher_id === 'string' ? pData.publisher_id : null;
    originalAmount = Number(pData.original_amount ?? originalAmount);
    discountAmount = Number(pData.discount_amount ?? 0);
    finalAmount = Number(pData.final_amount ?? finalAmount);
  }

  if (!Number.isFinite(finalAmount) || finalAmount <= 0) {
    return {
      status: 400,
      body: { ok: false, error: 'වලංගු ගෙවීම් මුදලක් නොමැත.' },
    };
  }

  const amountFormatted = finalAmount.toFixed(2);
  const orderId = str('orderId') || `ORD-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const currency = 'LKR';
  const secretHash = md5Hex(effectiveSecret).toUpperCase();
  const hash = md5Hex(merchantId + orderId + amountFormatted + currency + secretHash).toUpperCase();

  // Register intent on Supabase before redirecting student (with REST fallback)
  const intentRpc = await callSupabaseRpc(env, 'register_payhere_checkout_intent', {
    p_intent_token: intentToken,
    p_full_name: fullName,
    p_whatsapp: whatsapp,
    p_email: email || null,
    p_nic: nic || null,
    p_city: city || null,
    p_package_tier: packageTier,
    p_amount: finalAmount,
    p_link_id: 'payhere_integrations_api',
    p_link_title: `PayHere Integrations (${packageTier.toUpperCase()})`,
    p_pay_id: null,
    p_promo_code: verifiedPromoCode,
    p_publisher_id: publisherId,
    p_original_amount: originalAmount,
    p_discount_amount: discountAmount,
  });

  if (!intentRpc.ok) {
    await supabaseRestFetch(env, 'payhere_checkout_intents', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify({
        intent_token: intentToken,
        full_name: fullName,
        whatsapp,
        email: email || null,
        nic: nic || null,
        city: city || null,
        package_tier: packageTier,
        amount: finalAmount,
        link_id: 'payhere_integrations_api',
        link_title: `PayHere Integrations (${packageTier.toUpperCase()})`,
        promo_code: verifiedPromoCode,
        publisher_id: publisherId,
        original_amount: originalAmount,
        discount_amount: discountAmount,
        created_at: new Date().toISOString(),
      }),
    }).catch(() => {});
  }

  const sanitizedFullName = sanitizeCheckoutField(fullName, 'EPS Student', 90);
  const nameParts = sanitizedFullName.split(/\s+/).filter(Boolean);
  const firstName = sanitizeCheckoutField(nameParts[0] || '', 'EPS', 45);
  const lastName = sanitizeCheckoutField(nameParts.slice(1).join(' '), 'Student', 45);
  const sanitizedPhone = sanitizeCheckoutPhone(whatsapp);
  const itemLabelMap: Record<string, string> = {
    silver: 'EPS Sri Lanka - Silver Package',
    gold: 'EPS Sri Lanka - Gold Package',
    premium: 'EPS Sri Lanka - Premium Package',
    video_course: 'EPS Sri Lanka - Complete Video Course Package',
    lecturer_course: lecturerItemsSummary
      ? `EPS Sri Lanka Video - ${lecturerItemsSummary}`
      : 'EPS Sri Lanka - Lecturer Video Course',
  };
  const itemsDescription = sanitizeCheckoutField(
    verifiedPromoCode
      ? `${itemLabelMap[packageTier] || packageTier} (Promo: ${verifiedPromoCode})`
      : itemLabelMap[packageTier] || packageTier,
    'EPS Sri Lanka Package',
    120
  );

  const canonicalLiveOrigin =
    envMode === 'live'
      ? isWwwMismatch && wwwMerchantSecret
        ? `https://www.${registeredDomain}`
        : `https://${registeredDomain}`
      : resolvedOrigin;

  const baseReturnUrl = `${canonicalLiveOrigin}/thankyou`;
  const returnParams = new URLSearchParams({
    intent: intentToken,
    order_id: orderId,
    tier: packageTier,
    amount: amountFormatted,
  });
  const notifyUrl = `${canonicalLiveOrigin}/api/payhere/notify`;
  const baseUrl = getPayHereApiBaseUrl(env);
  const liveSiteUrl = `https://${registeredDomain}/?checkout=${encodeURIComponent(packageTier)}`;

  return {
    status: 200,
    body: {
      ok: true,
      mode: 'checkout_form',
      configured: true,
      environment: envMode,
      currentHost,
      registeredDomain,
      domainAuthorized,
      isWwwMismatch,
      liveSiteUrl,
      checkoutUrl: `${baseUrl}/pay/checkout`,
      intentToken,
      orderId,
      finalAmount,
      originalAmount,
      discountAmount,
      promoCode: verifiedPromoCode,
      fields: {
        merchant_id: merchantId,
        return_url: `${baseReturnUrl}?${returnParams.toString()}`,
        cancel_url: `${baseReturnUrl}?intent=${encodeURIComponent(intentToken)}&status_code=-1`,
        notify_url: notifyUrl,
        order_id: orderId,
        items: itemsDescription,
        currency,
        amount: amountFormatted,
        first_name: firstName,
        last_name: lastName,
        email,
        phone: sanitizedPhone,
        address: city || 'Sri Lanka',
        city: city || 'Colombo',
        country: 'Sri Lanka',
        custom_1: intentToken,
        custom_2: packageTier,
        hash,
      },
    },
  };
}


/**
 * Admin-Only Proxy for PayHere Merchant APIs:
 * - Payment Retrieval API
 * - Subscription Management API (List, Payments, Retry, Cancel)
 * - Payment Capture API
 * - Automatic Charging API
 * Strictly requires a valid Admin Payment Session Token verified against Supabase.
 */
export async function handleAdminPayHereMerchantApi(
  rawBody: Record<string, unknown>,
  bearerToken: string,
  env: PayHereEnv = {}
): Promise<{ status: number; body: Record<string, unknown> }> {
  const cleanToken = (bearerToken || '').trim();
  if (!cleanToken || cleanToken.length < 16) {
    return {
      status: 401,
      body: { ok: false, error: 'Admin verification token required' },
    };
  }

  const verifyAdminRes = await callSupabaseRpc(env, 'verify_admin_payment_token', {
    p_admin_token: cleanToken,
  });
  const verifyAdminData = verifyAdminRes.data as { valid?: boolean; admin_username?: string } | null;
  if (!verifyAdminRes.ok || !verifyAdminData?.valid) {
    return {
      status: 401,
      body: { ok: false, error: 'Admin verification session expired or invalid' },
    };
  }

  const action = typeof rawBody.action === 'string' ? rawBody.action.trim() : 'status';

  if (action === 'status') {
    const merchantIdVal = cleanCredentialToken(getPayHereEnvValue(env, 'PAYHERE_MERCHANT_ID'));
    const merchantSecretVal = cleanCredentialToken(getPayHereEnvValue(env, 'PAYHERE_MERCHANT_SECRET'));
    const wwwMerchantSecretVal = cleanCredentialToken(
      getPayHereEnvValue(env, 'PAYHERE_WWW_MERCHANT_SECRET')
    );
    const appSecretVal = cleanCredentialToken(getPayHereEnvValue(env, 'PAYHERE_APP_SECRET'));
    const envMode =
      (getPayHereEnvValue(env, 'PAYHERE_ENV') || 'live').toLowerCase() === 'sandbox'
        ? 'sandbox'
        : 'live';
    const registeredDomain =
      normalizeHostToken(getPayHereEnvValue(env, 'PAYHERE_REGISTERED_DOMAIN')) || 'epssrilanka.lk';
    return {
      status: 200,
      body: {
        ok: true,
        admin: verifyAdminData.admin_username || 'admin',
        environment: envMode,
        registeredDomain,
        configured: {
          merchantId: Boolean(merchantIdVal),
          merchantSecret: Boolean(merchantSecretVal),
          payhereEnv: Boolean(getPayHereEnvValue(env, 'PAYHERE_ENV')),
          registeredDomainEnv: Boolean(getPayHereEnvValue(env, 'PAYHERE_REGISTERED_DOMAIN')),
          wwwMerchantSecret: Boolean(wwwMerchantSecretVal),
          appId: Boolean(getPayHereEnvValue(env, 'PAYHERE_APP_ID')),
          appSecret: Boolean(appSecretVal),
          serviceRoleKey: Boolean(getPayHereEnvValue(env, 'SUPABASE_SERVICE_ROLE_KEY')),
        },
        diagnostics: {
          merchantIdValue: merchantIdVal || null,
          merchantIdValid: /^\d{5,12}$/.test(merchantIdVal),
          merchantIdLooksLikeSandbox: envMode === 'live' && /^12\d{5,}$/.test(merchantIdVal),
          merchantSecretLength: merchantSecretVal.length,
          merchantSecretLooksTruncated:
            merchantSecretVal.length > 0 && merchantSecretVal.length < 36,
          merchantSecretFormatOk:
            merchantSecretVal.length >= 36 && /^[A-Za-z0-9+/=_-]+$/.test(merchantSecretVal),
          merchantSecretMatchesAppSecret: Boolean(
            merchantSecretVal && appSecretVal && timingSafeEqualAscii(merchantSecretVal, appSecretVal)
          ),
          merchantSecretLooksLikeMd5Hex: /^[a-f0-9]{32}$/i.test(merchantSecretVal),
          merchantSecretFingerprint: merchantSecretVal
            ? md5Hex(merchantSecretVal).toUpperCase().slice(0, 8)
            : null,
          wwwMerchantSecretConfigured: Boolean(wwwMerchantSecretVal),
          wwwMerchantSecretLength: wwwMerchantSecretVal.length,
          wwwMerchantSecretFingerprint: wwwMerchantSecretVal
            ? md5Hex(wwwMerchantSecretVal).toUpperCase().slice(0, 8)
            : null,
        },
        permissions: [
          'Payment Retrieval API',
          'Subscription Management API',
          'Item Management API',
          'Automatic Charging API',
          'Payment Capture API',
        ],
      },
    };
  }

  if (action === 'verify_merchant_secret') {
    const candidateRaw = typeof rawBody.candidateSecret === 'string' ? rawBody.candidateSecret : '';
    const candidate = cleanCredentialToken(candidateRaw);
    if (!candidate) {
      return {
        status: 400,
        body: { ok: false, error: 'පරීක්ෂා කිරීම සඳහා Merchant Secret අගය ඇතුළත් කරන්න.' },
      };
    }
    const merchantSecretVal = cleanCredentialToken(getPayHereEnvValue(env, 'PAYHERE_MERCHANT_SECRET'));
    const wwwMerchantSecretVal = cleanCredentialToken(
      getPayHereEnvValue(env, 'PAYHERE_WWW_MERCHANT_SECRET')
    );
    const appSecretVal = cleanCredentialToken(getPayHereEnvValue(env, 'PAYHERE_APP_SECRET'));
    return {
      status: 200,
      body: {
        ok: true,
        matchesPrimary: Boolean(merchantSecretVal && timingSafeEqualAscii(candidate, merchantSecretVal)),
        matchesWww: Boolean(wwwMerchantSecretVal && timingSafeEqualAscii(candidate, wwwMerchantSecretVal)),
        matchesAppSecret: Boolean(appSecretVal && timingSafeEqualAscii(candidate, appSecretVal)),
        candidateLength: candidate.length,
        candidateLooksTruncated: candidate.length > 0 && candidate.length < 36,
        candidateFingerprint: md5Hex(candidate).toUpperCase().slice(0, 8),
        activePrimaryFingerprint: merchantSecretVal
          ? md5Hex(merchantSecretVal).toUpperCase().slice(0, 8)
          : null,
        activeWwwFingerprint: wwwMerchantSecretVal
          ? md5Hex(wwwMerchantSecretVal).toUpperCase().slice(0, 8)
          : null,
      },
    };
  }

  if (action === 'preview_checkout_payload') {
    const merchantIdVal = cleanCredentialToken(getPayHereEnvValue(env, 'PAYHERE_MERCHANT_ID'));
    const merchantSecretVal = cleanCredentialToken(getPayHereEnvValue(env, 'PAYHERE_MERCHANT_SECRET'));
    const envMode =
      (getPayHereEnvValue(env, 'PAYHERE_ENV') || 'live').toLowerCase() === 'sandbox'
        ? 'sandbox'
        : 'live';
    const registeredDomain =
      normalizeHostToken(getPayHereEnvValue(env, 'PAYHERE_REGISTERED_DOMAIN')) || 'epssrilanka.lk';
    const canonicalOrigin = `https://${registeredDomain}`;
    const baseUrl = getPayHereApiBaseUrl(env);
    const sampleOrderId = `ORD-PREVIEW-${Date.now()}`;
    const sampleIntent = `phi_preview_${Date.now()}`;
    const sampleAmount = '4500.00';
    const sampleCurrency = 'LKR';
    const sampleHash =
      merchantIdVal && merchantSecretVal
        ? md5Hex(
            merchantIdVal +
              sampleOrderId +
              sampleAmount +
              sampleCurrency +
              md5Hex(merchantSecretVal).toUpperCase()
          ).toUpperCase()
        : '';

    return {
      status: 200,
      body: {
        ok: true,
        environment: envMode,
        registeredDomain,
        checkoutUrl: `${baseUrl}/pay/checkout`,
        payloadUrls: {
          merchant_id: merchantIdVal || null,
          return_url: `${canonicalOrigin}/thankyou?intent=${encodeURIComponent(sampleIntent)}&order_id=${encodeURIComponent(sampleOrderId)}&tier=gold&amount=${sampleAmount}`,
          cancel_url: `${canonicalOrigin}/thankyou?intent=${encodeURIComponent(sampleIntent)}&status_code=-1`,
          notify_url: `${canonicalOrigin}/api/payhere/notify`,
          order_id: sampleOrderId,
          amount: sampleAmount,
          currency: sampleCurrency,
          hashPrefix: sampleHash ? `${sampleHash.slice(0, 8)}...` : null,
        },
      },
    };
  }

  const oauthRes = await getPayHereMerchantAccessToken(env);
  if (!oauthRes.ok || !oauthRes.token) {
    return {
      status: 400,
      body: { ok: false, error: oauthRes.error || 'PayHere API credentials not configured' },
    };
  }

  const baseUrl = getPayHereApiBaseUrl(env);
  const headers = {
    Authorization: `Bearer ${oauthRes.token}`,
    'Content-Type': 'application/json',
  };

  if (action === 'retrieve_payment') {
    const orderId = typeof rawBody.orderId === 'string' ? rawBody.orderId.trim() : '';
    if (!orderId) {
      return { status: 400, body: { ok: false, error: 'orderId is required' } };
    }
    const res = await fetch(`${baseUrl}/merchant/v1/payment/search?order_id=${encodeURIComponent(orderId)}`, {
      method: 'GET',
      headers,
    });
    const data = (await res.json().catch(() => ({}))) as {
      status?: number;
      msg?: string;
      data?: Array<Record<string, unknown>>;
    };

    let pendingRecordResult: unknown = null;
    if (Array.isArray(data.data)) {
      const received = data.data.find((p) => String(p.status || '').toUpperCase() === 'RECEIVED');
      if (received) {
        const matchedPayId = String(received.payment_id || '');
        const matchedAmt = Number(received.amount ?? 0);
        await callSupabaseRpc(env, 'record_payhere_notification', {
          p_merchant_id: getPayHereEnvValue(env, 'PAYHERE_MERCHANT_ID') || null,
          p_order_id: String(received.order_id || orderId),
          p_payment_id: matchedPayId || null,
          p_payhere_amount: Number.isFinite(matchedAmt) ? matchedAmt : null,
          p_payhere_currency: String(received.currency || 'LKR'),
          p_status_code: 2,
          p_status_message: 'ADMIN_API_VERIFIED:RECEIVED',
          p_method: String(received.payment_method || 'PAYHERE'),
          p_md5sig_verified: true,
          p_raw_payload: { verified_via_api: 'true', verified_by: verifyAdminData.admin_username || 'admin' },
        });
        if (rawBody.autoActivate === true) {
          pendingRecordResult = await recordPendingPayHereOrderInDb(env, {
            orderId: String(received.order_id || orderId),
            paymentId: matchedPayId || null,
            md5sigVerified: true,
            statusCode: 2,
            amount: Number.isFinite(matchedAmt) ? matchedAmt : null,
          });
        }
      }
    }

    return {
      status: res.ok ? 200 : res.status,
      body: { ok: res.ok, payhereResponse: data, pendingRecordResult },
    };
  }

  if (action === 'list_subscriptions') {
    const res = await fetch(`${baseUrl}/merchant/v1/subscription`, { method: 'GET', headers });
    const data = await res.json().catch(() => ({}));
    return { status: res.ok ? 200 : res.status, body: { ok: res.ok, payhereResponse: data } };
  }

  const safeIdRegex = /^[a-zA-Z0-9_-]{2,64}$/;

  if (action === 'subscription_payments') {
    const subId = typeof rawBody.subscriptionId === 'string' ? rawBody.subscriptionId.trim() : '';
    if (!safeIdRegex.test(subId)) {
      return { status: 400, body: { ok: false, error: 'Valid subscriptionId is required' } };
    }
    const res = await fetch(`${baseUrl}/merchant/v1/subscription/${encodeURIComponent(subId)}/payments`, {
      method: 'GET',
      headers,
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.ok ? 200 : res.status, body: { ok: res.ok, payhereResponse: data } };
  }

  if (action === 'retry_subscription' || action === 'cancel_subscription') {
    const subId = typeof rawBody.subscriptionId === 'string' ? rawBody.subscriptionId.trim() : '';
    if (!safeIdRegex.test(subId)) {
      return { status: 400, body: { ok: false, error: 'Valid subscriptionId is required' } };
    }
    const op = action === 'retry_subscription' ? 'retry' : 'cancel';
    const res = await fetch(`${baseUrl}/merchant/v1/subscription/${encodeURIComponent(subId)}/${op}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ subscription_id: subId }),
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.ok ? 200 : res.status, body: { ok: res.ok, payhereResponse: data } };
  }

  if (action === 'capture_payment') {
    const authToken = typeof rawBody.authorizationToken === 'string' ? rawBody.authorizationToken.trim() : '';
    const amount = Number(rawBody.amount);
    const reason = typeof rawBody.reason === 'string' ? rawBody.reason.trim() : 'EPS Sri Lanka Order Capture';
    if (!authToken || !Number.isFinite(amount) || amount <= 0) {
      return { status: 400, body: { ok: false, error: 'authorizationToken and positive amount are required' } };
    }
    const res = await fetch(`${baseUrl}/merchant/v1/payment/capture`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        authorization_token: authToken,
        amount: Number(amount.toFixed(2)),
        reason,
      }),
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.ok ? 200 : res.status, body: { ok: res.ok, payhereResponse: data } };
  }

  if (action === 'charge_customer') {
    const customerToken = typeof rawBody.customerToken === 'string' ? rawBody.customerToken.trim() : '';
    const orderId = typeof rawBody.orderId === 'string' ? rawBody.orderId.trim() : `ORD-${Date.now()}`;
    const items = typeof rawBody.items === 'string' ? rawBody.items.trim() : 'EPS Sri Lanka Package';
    const currency = typeof rawBody.currency === 'string' && rawBody.currency.trim() ? rawBody.currency.trim() : 'LKR';
    const amount = Number(rawBody.amount);
    if (!customerToken || !Number.isFinite(amount) || amount <= 0) {
      return { status: 400, body: { ok: false, error: 'customerToken and positive amount are required' } };
    }
    const res = await fetch(`${baseUrl}/merchant/v1/payment/charge`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        type: 'PAYMENT',
        order_id: orderId,
        items,
        currency,
        amount: Number(amount.toFixed(2)),
        customer_token: customerToken,
      }),
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.ok ? 200 : res.status, body: { ok: res.ok, payhereResponse: data } };
  }

  return {
    status: 400,
    body: { ok: false, error: `Unsupported action: ${action}` },
  };
}

export function payhereJsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export async function parseRequestBodyToRecord(request: Request): Promise<Record<string, unknown>> {
  const ct = (request.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('application/json')) {
    try {
      const parsed = await request.json();
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  if (ct.includes('multipart/form-data')) {
    try {
      const fd = await request.formData();
      const out: Record<string, unknown> = {};
      fd.forEach((v, k) => {
        if (typeof v === 'string') out[k] = v;
      });
      return out;
    } catch {
      return {};
    }
  }
  try {
    const text = await request.text();
    if (!text.trim()) return {};
    if (text.trim().startsWith('{')) {
      const parsed = JSON.parse(text);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    }
    const params = new URLSearchParams(text);
    const out: Record<string, unknown> = {};
    params.forEach((v, k) => {
      out[k] = v;
    });
    return out;
  } catch {
    return {};
  }
}
