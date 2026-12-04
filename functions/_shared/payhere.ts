export interface PayHereEnv {
  PAYHERE_MERCHANT_ID?: string;
  PAYHERE_MERCHANT_SECRET?: string;
  PAYHERE_APP_ID?: string;
  PAYHERE_APP_SECRET?: string;
  PAYHERE_ENV?: string;
  VITE_SUPABASE_URL?: string;
  SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
}

export interface PayHereCfContext {
  request: Request;
  env?: PayHereEnv;
}

const DEFAULT_SUPABASE_URL = 'https://nouuxmyguxacbovetdwf.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5vdXV4bXlndXhhY2JvdmV0ZHdmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ0ODQ2NjAsImV4cCI6MjExMDA2MDY2MH0.XF-qUNf8OUcz5IzK5YR_P80Y89JD_mU4xEaQdSHhYGs';

function getSupabaseConfig(env: PayHereEnv = {}) {
  const sbUrl = (env.VITE_SUPABASE_URL || env.SUPABASE_URL || DEFAULT_SUPABASE_URL).replace(/\/+$/, '');
  const sbKey = (
    env.SUPABASE_SERVICE_ROLE_KEY ||
    env.VITE_SUPABASE_ANON_KEY ||
    env.SUPABASE_ANON_KEY ||
    DEFAULT_SUPABASE_ANON_KEY
  ).trim();
  return { sbUrl, sbKey };
}

function getPayHereApiBaseUrl(env: PayHereEnv = {}): string {
  const mode = (env.PAYHERE_ENV || '').trim().toLowerCase();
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
  const appId = (env.PAYHERE_APP_ID || '').trim();
  const appSecret = (env.PAYHERE_APP_SECRET || '').trim();
  if (!appId || !appSecret) {
    return {
      ok: false,
      error: 'PAYHERE_APP_ID හෝ PAYHERE_APP_SECRET Cloudflare Pages Environment Variables හි සකසා නොමැත.',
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

  const merchantSecret = (env.PAYHERE_MERCHANT_SECRET || '').trim();
  let md5sigVerified = false;

  if (merchantSecret) {
    md5sigVerified = verifyPayHereMd5Sig({
      merchantId: payload.merchant_id,
      orderId: payload.order_id,
      payhereAmount: payload.payhere_amount,
      payhereCurrency: payload.payhere_currency,
      statusCode: payload.status_code,
      md5sig: payload.md5sig,
      merchantSecret,
    });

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
    method: payload.method || null,
    custom_1: payload.custom_1 || null,
    custom_2: payload.custom_2 || null,
    customer_name: payload.customer_name || null,
    customer_email: payload.customer_email || null,
    customer_phone: payload.customer_phone || null,
    subscription_id: payload.subscription_id || null,
  };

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

  // Strictly PayHere-only auto-activation when payment succeeded (status_code = 2) AND signature is verified
  let autoActivated = false;
  let activationUsername: string | null = null;
  if (parsedStatus === 2 && md5sigVerified) {
    const actRes = await callSupabaseRpc(env, 'auto_activate_payhere_order', {
      p_order_id: orderId,
      p_payment_id: payload.payment_id || null,
      p_intent_token: payload.custom_1 || null,
      p_full_name: payload.customer_name || null,
      p_whatsapp: payload.customer_phone || null,
      p_email: payload.customer_email || null,
      p_package_tier:
        payload.custom_2 && ['silver', 'gold', 'premium', 'video_course'].includes(payload.custom_2)
          ? payload.custom_2
          : null,
      p_amount: Number.isFinite(parsedAmount) ? parsedAmount : null,
    });
    const actData = actRes.data as { success?: boolean; activated?: boolean; already_activated?: boolean; username?: string } | null;
    if (actRes.ok && actData && (actData.activated || actData.already_activated)) {
      autoActivated = true;
      activationUsername = actData.username || null;
    }
  }

  return {
    status: 200,
    body: {
      ok: true,
      order_id: orderId,
      payment_id: payload.payment_id || null,
      status_code: Number.isFinite(parsedStatus) ? parsedStatus : null,
      verified: md5sigVerified,
      logged: rpcLogRes.ok,
      auto_activated: autoActivated,
      username: activationUsername,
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
    const activated = Boolean(intentData.activated || intentData.already_activated);
    return {
      status: 200,
      body: {
        ok: true,
        verified: activated,
        activated,
        already_activated: Boolean(intentData.already_activated),
        failed: Boolean(intentData.failed),
        pending: Boolean(intentData.pending),
        status_code: intentData.status_code ?? (activated ? 2 : null),
        status_message: intentData.status_message || null,
        order_id: intentData.order_id || null,
        transaction_id: intentData.transaction_id || null,
        student_name: intentData.student_name || fullName || null,
        username: intentData.username || null,
        whatsapp: intentData.whatsapp || whatsapp || null,
        email: intentData.email || email || null,
        amount: intentData.amount ?? amount ?? null,
        package_tier: intentData.package_tier || packageTier || null,
        package_valid_until: intentData.package_valid_until || null,
        paid_at: intentData.paid_at || null,
        promo_code: intentData.promo_code || null,
        original_amount: intentData.original_amount ?? null,
        discount_amount: intentData.discount_amount ?? null,
        is_new_student: Boolean(intentData.is_new_student),
        initial_password: intentData.initial_password || null,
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
  if ((env.PAYHERE_APP_ID || '').trim() && (env.PAYHERE_APP_SECRET || '').trim()) {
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
              p_merchant_id: env.PAYHERE_MERCHANT_ID || null,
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

  // 2. Attempt PayHere-only auto-activation RPC (only succeeds when DB has md5sig_verified or API-verified status_code=2 row!)
  const actRes = await callSupabaseRpc(env, 'auto_activate_payhere_order', {
    p_order_id: orderId || lookupId,
    p_payment_id: paymentId || (apiPaymentRecord ? String(apiPaymentRecord.payment_id || '') : null) || null,
    p_intent_token: intentToken || null,
    p_full_name: fullName || null,
    p_whatsapp: whatsapp || null,
    p_email: email || null,
    p_nic: nic || null,
    p_city: city || null,
    p_package_tier:
      packageTier && ['silver', 'gold', 'premium', 'video_course'].includes(packageTier)
        ? packageTier
        : null,
    p_amount: amount,
  });

  const actData = (actRes.data && typeof actRes.data === 'object' ? actRes.data : {}) as Record<
    string,
    unknown
  >;
  const activated = Boolean(actData.activated || actData.already_activated);
  const failed = Boolean(actData.failed);
  const pending = Boolean(actData.pending);

  return {
    status: 200,
    body: {
      ok: true,
      verified: verifiedViaApi || activated,
      verified_via_api: verifiedViaApi,
      api_status: apiPaymentStatus,
      activated,
      already_activated: Boolean(actData.already_activated),
      failed,
      pending,
      status_code: actData.status_code ?? (activated ? 2 : null),
      status_message: actData.status_message || null,
      order_id: actData.order_id || lookupId,
      transaction_id: actData.transaction_id || paymentId || lookupId,
      student_name: actData.student_name || fullName || null,
      username: actData.username || null,
      whatsapp: actData.whatsapp || whatsapp || null,
      email: actData.email || email || null,
      amount: actData.amount ?? amount ?? null,
      package_tier: actData.package_tier || packageTier || null,
      package_valid_until: actData.package_valid_until || null,
      paid_at: actData.paid_at || null,
      promo_code: actData.promo_code || null,
      original_amount: actData.original_amount ?? null,
      discount_amount: actData.discount_amount ?? null,
      is_new_student: Boolean(actData.is_new_student),
      initial_password: actData.initial_password || null,
      reason: actData.reason || null,
    },
  };
}

/**
 * Generates a signed PayHere Checkout API session (with server-computed MD5 hash)
 * when PAYHERE_MERCHANT_ID and PAYHERE_MERCHANT_SECRET are configured.
 * Supports Promo Code server-side price validation so students pay the exact discounted amount.
 */
export async function createPayHereCheckoutSession(
  rawBody: Record<string, unknown>,
  env: PayHereEnv = {}
): Promise<{ status: number; body: Record<string, unknown> }> {
  const merchantId = (env.PAYHERE_MERCHANT_ID || '').trim();
  const merchantSecret = (env.PAYHERE_MERCHANT_SECRET || '').trim();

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
  const email = str('email') || 'student@epssrilanka.lk';
  const nic = str('nic');
  const city = str('city') || 'Colombo';
  const promoCode = str('promoCode') || str('promo_code');
  const origin = str('origin').replace(/\/+$/, '');
  const intentToken = str('intentToken') || str('intent_token') || `PHINT-${Date.now()}`;
  const rawBaseAmount = Number(rawBody.baseAmount ?? rawBody.amount ?? 0);

  if (!['silver', 'gold', 'premium', 'video_course'].includes(packageTier) || !whatsapp) {
    return {
      status: 400,
      body: { ok: false, error: 'packageTier සහ whatsapp අනිවාර්ය වේ.' },
    };
  }

  let finalAmount = Number.isFinite(rawBaseAmount) && rawBaseAmount > 0 ? rawBaseAmount : 0;
  let originalAmount = finalAmount;
  let discountAmount = 0;
  let publisherId: string | null = null;
  let verifiedPromoCode: string | null = null;

  if (promoCode) {
    const promoRes = await callSupabaseRpc(env, 'validate_promo_code_for_checkout', {
      p_promo_code: promoCode,
      p_package_tier: packageTier,
      p_base_price: finalAmount > 0 ? finalAmount : null,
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
  const secretHash = md5Hex(merchantSecret).toUpperCase();
  const hash = md5Hex(merchantId + orderId + amountFormatted + currency + secretHash).toUpperCase();

  // Register intent on Supabase before redirecting student
  await callSupabaseRpc(env, 'register_payhere_checkout_intent', {
    p_intent_token: intentToken,
    p_full_name: fullName,
    p_whatsapp: whatsapp,
    p_email: email || null,
    p_nic: nic || null,
    p_city: city || null,
    p_package_tier: packageTier,
    p_amount: finalAmount,
    p_link_id: null,
    p_link_title: `PayHere Checkout (${packageTier.toUpperCase()})`,
    p_pay_id: null,
    p_promo_code: verifiedPromoCode,
    p_publisher_id: publisherId,
    p_original_amount: originalAmount,
    p_discount_amount: discountAmount,
  });

  const nameParts = fullName.split(/\s+/).filter(Boolean);
  const firstName = nameParts[0] || 'EPS';
  const lastName = nameParts.slice(1).join(' ') || 'Student';
  const itemLabelMap: Record<string, string> = {
    silver: 'EPS Sri Lanka - Silver Package',
    gold: 'EPS Sri Lanka - Gold Package',
    premium: 'EPS Sri Lanka - Premium Package',
    video_course: 'EPS Sri Lanka - 60-Lesson Video Package',
  };

  const baseReturnUrl = origin ? `${origin}/thankyou` : '/thankyou';
  const returnParams = new URLSearchParams({
    intent: intentToken,
    order_id: orderId,
    tier: packageTier,
    amount: amountFormatted,
  });
  const notifyUrl = origin ? `${origin}/api/payhere/notify` : '/api/payhere/notify';
  const baseUrl = getPayHereApiBaseUrl(env);

  return {
    status: 200,
    body: {
      ok: true,
      mode: 'checkout_form',
      configured: true,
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
        items: verifiedPromoCode
          ? `${itemLabelMap[packageTier] || packageTier} (Promo: ${verifiedPromoCode})`
          : itemLabelMap[packageTier] || packageTier,
        currency,
        amount: amountFormatted,
        first_name: firstName,
        last_name: lastName,
        email,
        phone: whatsapp,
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
    return {
      status: 200,
      body: {
        ok: true,
        admin: verifyAdminData.admin_username || 'admin',
        environment: (env.PAYHERE_ENV || 'live').toLowerCase() === 'sandbox' ? 'sandbox' : 'live',
        configured: {
          merchantId: Boolean((env.PAYHERE_MERCHANT_ID || '').trim()),
          merchantSecret: Boolean((env.PAYHERE_MERCHANT_SECRET || '').trim()),
          appId: Boolean((env.PAYHERE_APP_ID || '').trim()),
          appSecret: Boolean((env.PAYHERE_APP_SECRET || '').trim()),
          serviceRoleKey: Boolean((env.SUPABASE_SERVICE_ROLE_KEY || '').trim()),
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

    let autoActivationResult: unknown = null;
    if (rawBody.autoActivate === true && Array.isArray(data.data)) {
      const received = data.data.find((p) => String(p.status || '').toUpperCase() === 'RECEIVED');
      if (received) {
        const matchedPayId = String(received.payment_id || '');
        const matchedAmt = Number(received.amount ?? 0);
        await callSupabaseRpc(env, 'record_payhere_notification', {
          p_merchant_id: env.PAYHERE_MERCHANT_ID || null,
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
        const actRes = await callSupabaseRpc(env, 'auto_activate_payhere_order', {
          p_order_id: String(received.order_id || orderId),
          p_payment_id: matchedPayId || null,
          p_amount: Number.isFinite(matchedAmt) ? matchedAmt : null,
          p_admin_token: cleanToken,
        });
        autoActivationResult = actRes.data;
      }
    }

    return {
      status: res.ok ? 200 : res.status,
      body: { ok: res.ok, payhereResponse: data, autoActivationResult },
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
