export interface CloudflareEmailEnv {
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_EMAIL_API_TOKEN?: string;
  CLOUDFLARE_EMAIL_FROM?: string;
  CLOUDFLARE_EMAIL_FROM_NAME?: string;
  CLOUDFLARE_EMAIL_REPLY_TO?: string;
}

export interface CloudflareEmailConfigStatus {
  configured: boolean;
  fromEmail: string;
  fromName: string;
  replyTo: string;
  missingVars: string[];
}

interface TokenDiagnostics {
  cleaned: string;
  length: number;
  prefixType: 'cfut_' | 'cfat_' | 'cfk_' | 'other' | 'missing';
  hadWhitespaceOrQuotes: boolean;
  hadBearerPrefix: boolean;
  hadKeyValueOrColonPrefix: boolean;
  hasInvalidHeaderChars: boolean;
  matchesPrefixFormat: boolean;
}

interface ResolvedCloudflareEmailConfig extends CloudflareEmailConfigStatus {
  accountId: string;
  apiToken: string;
  accountIdFormatOk: boolean;
  tokenDiag: TokenDiagnostics;
}

export const DEFAULT_FROM_EMAIL = 'no-reply@epssrilanka.lk';
export const DEFAULT_FROM_NAME = 'EPS Sri Lanka';
export const DEFAULT_REPLY_TO_EMAIL = 'reply@epssrilanka.lk';

const BARE_EMAIL_RE = /^[^\s@<>(),;:"'\\]+@[^\s@<>(),;:"'\\]+\.[^\s@<>(),;:"'\\]{2,}$/;
const CF_HEX_ID_RE = /^[a-f0-9]{32}$/i;
const VALID_TOKEN_CHARS_RE = /^[A-Za-z0-9_.\-]+$/;
const WRAPPED_QUOTES_RE = /^["'“”‘’](.*)["'“”‘’]$/;

function cleanEnvValue(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let s = raw.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
  const qMatch = s.match(WRAPPED_QUOTES_RE);
  if (qMatch) {
    s = qMatch[1].trim();
  }
  return s;
}

function cleanAccountId(raw: unknown): string {
  let s = cleanEnvValue(raw).replace(/^[:=\s]+/, '').replace(/\s+/g, '');
  if (!s) return '';
  if (CF_HEX_ID_RE.test(s)) return s.toLowerCase();
  const urlMatch = s.match(/dash\.cloudflare\.com\/([a-f0-9]{32})(?:\/|$|\?)/i);
  if (urlMatch?.[1]) return urlMatch[1].toLowerCase();
  const embeddedHex = s.match(/\b([a-f0-9]{32})\b/i);
  if (embeddedHex?.[1]) return embeddedHex[1].toLowerCase();
  return s;
}

function inspectAndCleanApiToken(raw: unknown): TokenDiagnostics {
  if (typeof raw !== 'string' || !raw.trim()) {
    return {
      cleaned: '',
      length: 0,
      prefixType: 'missing',
      hadWhitespaceOrQuotes: false,
      hadBearerPrefix: false,
      hadKeyValueOrColonPrefix: false,
      hasInvalidHeaderChars: false,
      matchesPrefixFormat: false,
    };
  }

  const original = raw;
  let s = original.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
  let hadWhitespaceOrQuotes = s !== original;
  let hadBearerPrefix = false;
  let hadKeyValueOrColonPrefix = false;

  // Strip wrapping quotes repeatedly if double-quoted
  for (let i = 0; i < 2; i++) {
    const qMatch = s.match(WRAPPED_QUOTES_RE);
    if (qMatch) {
      hadWhitespaceOrQuotes = true;
      s = qMatch[1].trim();
    }
  }

  // Strip accidental "CLOUDFLARE_EMAIL_API_TOKEN=" / ":" / "=" prefix
  if (/^(?:cloudflare_email_api_token|api_token|token)\s*[:=]\s*/i.test(s) || /^[:=]\s*/.test(s)) {
    hadKeyValueOrColonPrefix = true;
    s = s.replace(/^(?:cloudflare_email_api_token|api_token|token)\s*[:=]\s*/i, '').replace(/^[:=]\s*/, '').trim();
  }

  // Strip accidental "Bearer " prefix
  if (/^bearer\s+/i.test(s)) {
    hadBearerPrefix = true;
    s = s.replace(/^bearer\s+/i, '').trim();
  }

  // Remove any accidental spaces/newlines inside the pasted token
  const noWs = s.replace(/[\r\n\t ]+/g, '');
  if (noWs !== s) {
    hadWhitespaceOrQuotes = true;
    s = noWs;
  }

  // Strip trailing quotes/commas/semicolons accidentally copied from env/JSON
  const strippedTrail = s.replace(/["'“”‘’,;]+$/g, '');
  if (strippedTrail !== s) {
    hadWhitespaceOrQuotes = true;
    s = strippedTrail;
  }

  // Re-check for a Cloudflare token inside extra text (e.g. accidental label before cfut_/cfat_)
  if (!/^(cfut_|cfat_|cfk_)/.test(s)) {
    const embedded = s.match(/(cfut_[A-Za-z0-9]{40,}|cfat_[A-Za-z0-9]{40,})/);
    if (embedded?.[1]) {
      hadKeyValueOrColonPrefix = true;
      s = embedded[1];
    }
  }

  let prefixType: TokenDiagnostics['prefixType'] = 'other';
  if (s.startsWith('cfut_')) prefixType = 'cfut_';
  else if (s.startsWith('cfat_')) prefixType = 'cfat_';
  else if (s.startsWith('cfk_')) prefixType = 'cfk_';

  const hasInvalidHeaderChars = s.length > 0 && !VALID_TOKEN_CHARS_RE.test(s);
  const matchesPrefixFormat =
    prefixType === 'cfut_' || prefixType === 'cfat_'
      ? /^cf[ua]t_[A-Za-z0-9_-]{35,}$/.test(s)
      : s.length >= 32 && !hasInvalidHeaderChars;

  return {
    cleaned: s,
    length: s.length,
    prefixType,
    hadWhitespaceOrQuotes,
    hadBearerPrefix,
    hadKeyValueOrColonPrefix,
    hasInvalidHeaderChars,
    matchesPrefixFormat,
  };
}

function readRawEnv(env: CloudflareEmailEnv, key: keyof CloudflareEmailEnv): string {
  const fromBinding = typeof env?.[key] === 'string' ? env[key] : '';
  if (fromBinding && fromBinding.trim()) return fromBinding;
  if (typeof process !== 'undefined' && process.env && typeof process.env[key] === 'string') {
    return process.env[key] as string;
  }
  return '';
}

function readEnv(env: CloudflareEmailEnv, key: keyof CloudflareEmailEnv): string {
  return cleanEnvValue(readRawEnv(env, key));
}

export function hasCrlf(value: string): boolean {
  return /[\r\n]/.test(value);
}

export function sanitizeBareEmail(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\r\n\t\u200B-\u200D\uFEFF]/g, '').trim().toLowerCase();
}

export function isValidBareEmail(email: string): boolean {
  if (!email || email.length > 254 || hasCrlf(email)) return false;
  return BARE_EMAIL_RE.test(email);
}

export function sanitizeHeaderText(raw: unknown, maxLen = 180): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\r\n]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, maxLen);
}

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function resolveCloudflareEmailConfig(
  env: CloudflareEmailEnv = {}
): ResolvedCloudflareEmailConfig {
  const accountId = cleanAccountId(readRawEnv(env, 'CLOUDFLARE_ACCOUNT_ID'));
  const tokenDiag = inspectAndCleanApiToken(readRawEnv(env, 'CLOUDFLARE_EMAIL_API_TOKEN'));
  const rawFrom = sanitizeBareEmail(readEnv(env, 'CLOUDFLARE_EMAIL_FROM'));
  const fromEmail = isValidBareEmail(rawFrom) ? rawFrom : DEFAULT_FROM_EMAIL;
  const fromName = sanitizeHeaderText(readEnv(env, 'CLOUDFLARE_EMAIL_FROM_NAME'), 80) || DEFAULT_FROM_NAME;
  const rawReplyTo = sanitizeBareEmail(readEnv(env, 'CLOUDFLARE_EMAIL_REPLY_TO'));
  const replyTo = isValidBareEmail(rawReplyTo) ? rawReplyTo : DEFAULT_REPLY_TO_EMAIL;

  const missingVars: string[] = [];
  if (!accountId) missingVars.push('CLOUDFLARE_ACCOUNT_ID');
  if (!tokenDiag.cleaned) missingVars.push('CLOUDFLARE_EMAIL_API_TOKEN');

  return {
    configured: missingVars.length === 0,
    accountId,
    apiToken: tokenDiag.cleaned,
    accountIdFormatOk: CF_HEX_ID_RE.test(accountId),
    tokenDiag,
    fromEmail,
    fromName,
    replyTo,
    missingVars,
  };
}

export function getPublicCloudflareEmailStatus(
  env: CloudflareEmailEnv = {}
): CloudflareEmailConfigStatus {
  const resolved = resolveCloudflareEmailConfig(env);
  return {
    configured: resolved.configured,
    fromEmail: resolved.fromEmail,
    fromName: resolved.fromName,
    replyTo: resolved.replyTo,
    missingVars: resolved.missingVars,
  };
}

export function applyNamePlaceholder(template: string, recipientName?: string): string {
  const cleanName = sanitizeHeaderText(recipientName || '', 100);
  const replacement = cleanName || 'ශිෂ්‍යයා / Member';
  return template.replace(/\{\{\s*name\s*\}\}/gi, replacement);
}

export function buildBrandedEmailHtml(params: {
  subject: string;
  messageText: string;
  recipientName?: string;
  fromEmail: string;
  replyTo?: string;
}): string {
  const safeSubject = escapeHtml(params.subject);
  const safeBody = escapeHtml(params.messageText).replace(/\r\n|\r|\n/g, '<br />');
  const safeGreetingName = params.recipientName
    ? escapeHtml(sanitizeHeaderText(params.recipientName, 100))
    : '';
  const safeFromEmail = escapeHtml(params.fromEmail);
  const effectiveReply = (params.replyTo && params.replyTo.trim()) || DEFAULT_REPLY_TO_EMAIL;
  const safeReplyTo = escapeHtml(effectiveReply);
  const safeReplyHint = `<div style="margin:12px 0 0;padding:10px 12px;border-radius:10px;background-color:#eff6ff;border:1px solid #bfdbfe;font-size:12px;line-height:1.6;color:#1e3a8a;">
    <strong>වැදගත් / Important:</strong> මෙම ඊමේල් ලිපිනයට (${safeFromEmail}) කෙළින්ම පිළිතුරු නොයවන්න.<br />
    පිළිතුරු යැවීම සඳහා / To reply, email: <a href="mailto:${safeReplyTo}" style="color:#092B63;text-decoration:underline;font-weight:700;">${safeReplyTo}</a>
  </div>`;

  return `<!DOCTYPE html>
<html lang="si">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${safeSubject}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Noto Sans Sinhala',Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f1f5f9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:620px;background-color:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 4px 20px rgba(9,43,99,0.08);">
          <tr>
            <td style="background:linear-gradient(135deg,#092B63 0%,#0f3d85 100%);padding:24px 28px;color:#ffffff;">
              <div style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#fcd34d;font-weight:700;margin-bottom:6px;">EPS SRI LANKA • OFFICIAL NOTICE</div>
              <h1 style="margin:0;font-size:20px;line-height:1.35;font-weight:800;color:#ffffff;">${safeSubject}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;font-size:15px;line-height:1.75;color:#1e293b;">
              ${safeGreetingName ? `<p style="margin:0 0 14px;font-weight:700;color:#092B63;">හිතවත් ${safeGreetingName},</p>` : ''}
              <div style="margin:0;word-break:break-word;">${safeBody}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px;background-color:#f8fafc;border-top:1px solid #e2e8f0;">
              <p style="margin:0;font-size:12px;color:#475569;line-height:1.6;">
                මෙම ඊමේල් පණිවිඩය <strong style="color:#092B63;">EPS Sri Lanka</strong> (${safeFromEmail}) මගින් යවන ලදී.
              </p>
              ${safeReplyHint}
              <p style="margin:10px 0 0;font-size:11px;color:#94a3b8;">
                &copy; ${new Date().getUTCFullYear()} EPS Sri Lanka • <a href="https://epssrilanka.lk" style="color:#092B63;text-decoration:none;">epssrilanka.lk</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

interface CfErrorItem {
  code?: number;
  message?: string;
  error_chain?: Array<{ code?: number; message?: string }>;
}

function formatCfErrors(errors: CfErrorItem[] | undefined, fallbackStatus: number): string {
  if (!Array.isArray(errors) || errors.length === 0) return `HTTP ${fallbackStatus}`;
  return errors
    .map((e) => {
      const top = [e.code ? `[${e.code}]` : '', e.message || ''].filter(Boolean).join(' ');
      const chain = Array.isArray(e.error_chain)
        ? e.error_chain
            .map((c) => [c.code ? `[${c.code}]` : '', c.message || ''].filter(Boolean).join(' '))
            .filter(Boolean)
            .join(' → ')
        : '';
      return chain ? `${top} → ${chain}` : top;
    })
    .filter(Boolean)
    .join('; ');
}

export interface VerifyCloudflareEmailResult {
  ok: boolean;
  configured: boolean;
  accountIdFormatOk: boolean;
  tokenType: 'user' | 'account' | 'unknown';
  tokenPrefix: string;
  tokenLength: number;
  tokenCleanedNote: string | null;
  tokenStatus: string;
  tokenActive: boolean;
  accountAccessible: boolean | null;
  fromEmail: string;
  missingVars: string[];
  errorDetail?: string;
  summary: string;
  hints: string[];
}

export async function verifyCloudflareEmailConfig(
  env: CloudflareEmailEnv = {}
): Promise<VerifyCloudflareEmailResult> {
  const cfg = resolveCloudflareEmailConfig(env);
  const cleanupFlags: string[] = [];
  if (cfg.tokenDiag.hadKeyValueOrColonPrefix) cleanupFlags.push('extra ":" / "=" / label prefix stripped');
  if (cfg.tokenDiag.hadBearerPrefix) cleanupFlags.push('"Bearer " prefix stripped');
  if (cfg.tokenDiag.hadWhitespaceOrQuotes) cleanupFlags.push('spaces / quotes stripped');
  if (cfg.tokenDiag.hasInvalidHeaderChars) cleanupFlags.push('INVALID characters detected in secret');
  const tokenCleanedNote = cleanupFlags.length > 0 ? cleanupFlags.join(', ') : null;

  if (!cfg.configured) {
    return {
      ok: false,
      configured: false,
      accountIdFormatOk: cfg.accountIdFormatOk,
      tokenType: 'unknown',
      tokenPrefix: cfg.tokenDiag.prefixType,
      tokenLength: cfg.tokenDiag.length,
      tokenCleanedNote,
      tokenStatus: 'missing',
      tokenActive: false,
      accountAccessible: null,
      fromEmail: cfg.fromEmail,
      missingVars: cfg.missingVars,
      summary: `සැකසුම් අඩුයි: ${cfg.missingVars.join(', ')}`,
      hints: [
        'Cloudflare Workers / Pages → Settings → Variables and Secrets හි CLOUDFLARE_ACCOUNT_ID සහ CLOUDFLARE_EMAIL_API_TOKEN ඇතුළත් කර Redeploy කරන්න.',
      ],
    };
  }

  const hints: string[] = [];
  if (!cfg.accountIdFormatOk) {
    hints.push(
      'CLOUDFLARE_ACCOUNT_ID අගය නිවැරදි 32-අක්ෂර hex Account ID එකක් නොවේ (Zone ID හෝ වෙනත් අගයක් විය හැක).'
    );
  }
  if (cfg.tokenDiag.prefixType === 'cfk_') {
    hints.push(
      'ඔබ Global API Key (cfk_...) එකක් දමා ඇත! Email Sending සඳහා Global API Key වැඩ නොකරයි — Custom API Token (cfut_... හෝ cfat_...) එකක් භාවිතා කරන්න.'
    );
  }
  if (tokenCleanedNote) {
    hints.push(
      `Secret අගය තුළ අනවශ්‍ය කොටස් හමුවිය (${tokenCleanedNote}). Cloudflare Settings හි පිරිසිදු Token එක පමණක් Save කරන්න.`
    );
  }

  let tokenType: 'user' | 'account' | 'unknown' = 'unknown';
  let tokenStatus = 'unknown';
  let tokenActive = false;
  let verifyError = '';

  const fetchVerify = async (url: string) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${cfg.apiToken}`,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        result?: { status?: string };
        errors?: CfErrorItem[];
      };
      return { status: res.status, json };
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    // Choose the matching endpoint first based on Cloudflare's token prefix
    const endpoints =
      cfg.tokenDiag.prefixType === 'cfat_' && cfg.accountIdFormatOk
        ? [
            {
              type: 'account' as const,
              url: `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfg.accountId)}/tokens/verify`,
            },
            {
              type: 'user' as const,
              url: 'https://api.cloudflare.com/client/v4/user/tokens/verify',
            },
          ]
        : [
            {
              type: 'user' as const,
              url: 'https://api.cloudflare.com/client/v4/user/tokens/verify',
            },
            ...(cfg.accountIdFormatOk
              ? [
                  {
                    type: 'account' as const,
                    url: `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfg.accountId)}/tokens/verify`,
                  },
                ]
              : []),
          ];

    for (const ep of endpoints) {
      const r = await fetchVerify(ep.url);
      if (r.status >= 200 && r.status < 300 && r.json?.success) {
        tokenType = ep.type;
        tokenStatus = String(r.json.result?.status || 'active');
        tokenActive = tokenStatus === 'active';
        verifyError = '';
        break;
      } else if (!verifyError) {
        verifyError = formatCfErrors(r.json?.errors, r.status);
        tokenStatus = 'invalid';
      }
    }
  } catch (err) {
    verifyError = err instanceof Error ? err.message : 'Network error verifying token.';
    tokenStatus = 'error';
  }

  let accountAccessible: boolean | null = null;
  if (tokenActive && cfg.accountIdFormatOk) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch(
          `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfg.accountId)}`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${cfg.apiToken}`,
              Accept: 'application/json',
            },
            signal: controller.signal,
          }
        );
        if (res.ok) accountAccessible = true;
        else if (res.status === 403 || res.status === 401) accountAccessible = null;
        else accountAccessible = false;
      } finally {
        clearTimeout(timer);
      }
    } catch {
      accountAccessible = null;
    }
  }

  if (!tokenActive) {
    if (verifyError.includes('6003') || verifyError.includes('6111') || verifyError.includes('Invalid request headers')) {
      hints.push(
        'Cloudflare [6003 / 6111] යනු Authorization header හි ඇති Token අගය වැරදි ආකෘතියකින් save වී ඇති බවයි (උදා: මුලින් ":" හෝ "=" හෝ හිස්තැනක් හෝ වැරදි අක්ෂරයක්). Cloudflare Settings → Variables & Secrets හි CLOUDFLARE_EMAIL_API_TOKEN secret එක මකා, cfut_ / cfat_ සිට පටන් ගන්නා පිරිසිදු Token එක පමණක් නැවත Save කර Redeploy කරන්න.'
      );
    } else {
      hints.push(
        'CLOUDFLARE_EMAIL_API_TOKEN අගය වලංගු නොවේ හෝ revoke/expire වී ඇත. අලුත් Token එකක් සාදා Cloudflare Workers/Pages Settings → Variables & Secrets හි update කර Redeploy කරන්න.'
      );
    }
  } else {
    hints.push(
      'Token එක සක්‍රීයයි (ACTIVE)! දැන් Email Center එකෙන් Test ඊමේල් එකක් යවා බලන්න.'
    );
  }

  return {
    ok: tokenActive && cfg.accountIdFormatOk,
    configured: true,
    accountIdFormatOk: cfg.accountIdFormatOk,
    tokenType,
    tokenPrefix: cfg.tokenDiag.prefixType,
    tokenLength: cfg.tokenDiag.length,
    tokenCleanedNote,
    tokenStatus,
    tokenActive,
    accountAccessible,
    fromEmail: cfg.fromEmail,
    missingVars: [],
    errorDetail: verifyError || undefined,
    summary: tokenActive
      ? `API Token සක්‍රීයයි (${tokenType.toUpperCase()} • ${tokenStatus})${cfg.accountIdFormatOk ? '' : ' • Account ID ආකෘතිය වැරදියි'}`
      : `API Token පරීක්ෂාව අසාර්ථකයි (${verifyError || tokenStatus})`,
    hints,
  };
}

export interface SendCloudflareEmailResult {
  ok: boolean;
  messageId?: string;
  error?: string;
  status?: number;
}

function translateCloudflareEmailError(status: number, bodyText: string): string {
  let detail = '';
  try {
    const parsed = JSON.parse(bodyText) as {
      errors?: CfErrorItem[];
      messages?: Array<{ message?: string }>;
      error?: string;
    };
    if (Array.isArray(parsed.errors) && parsed.errors.length > 0) {
      detail = formatCfErrors(parsed.errors, status);
    } else if (typeof parsed.error === 'string' && parsed.error) {
      detail = parsed.error;
    }
  } catch {
    detail = bodyText.slice(0, 220);
  }

  const lower = detail.toLowerCase();
  if (lower.includes('6003') || lower.includes('6111') || lower.includes('invalid request headers')) {
    return `Cloudflare Header Error (${detail}). CLOUDFLARE_EMAIL_API_TOKEN secret එකේ මුල/අග හිස්තැන්, ":", "=" හෝ වැරදි අක්ෂර ඉවත් කර පිරිසිදු cfut_/cfat_ Token එක පමණක් Save කර Redeploy කරන්න.`;
  }
  if (lower.includes('10000') || status === 401 || lower.includes('authentication')) {
    return `Cloudflare Authentication Error (${detail || `HTTP ${status}`}). (1) Token Account Resources හි ඔබගේ Account එක තෝරා ඇතිද, (2) CLOUDFLARE_ACCOUNT_ID නිවැරදිද, (3) Token revoke/expire නොවී save කර Redeploy කළාද, (4) Client IP Filtering හිස්ද පරීක්ෂා කරන්න.`;
  }
  if (status === 403 || lower.includes('not authorized') || lower.includes('permission')) {
    return `Cloudflare අවසර දෝෂයකි (${detail || `HTTP ${status}`}). Account Resources, Email Sending: Edit, සහ Email Sending / Workers Paid plan සක්‍රීය දැයි පරීක්ෂා කරන්න.`;
  }
  if (lower.includes('domain') || lower.includes('verified') || lower.includes('onboard')) {
    return `ඊමේල් ඩොමේනය (epssrilanka.lk) Cloudflare Email Sending හි තවම verify කර නොමැත. (${detail || `HTTP ${status}`})`;
  }
  if (lower.includes('account')) {
    return `CLOUDFLARE_ACCOUNT_ID නිවැරදි දැයි පරීක්ෂා කරන්න. (${detail || `HTTP ${status}`})`;
  }
  return detail || `Cloudflare Email API HTTP ${status}`;
}

export interface EmailAttachmentInput {
  filename: string;
  content: string;
  type: string;
}

export async function sendCloudflareEmail(
  env: CloudflareEmailEnv,
  params: {
    to: string;
    recipientName?: string;
    subject: string;
    message: string;
    replyTo?: string;
    attachments?: EmailAttachmentInput[];
  }
): Promise<SendCloudflareEmailResult> {
  const cfg = resolveCloudflareEmailConfig(env);
  if (!cfg.configured) {
    return {
      ok: false,
      error: `Missing server configuration: ${cfg.missingVars.join(', ')}`,
    };
  }
  if (!cfg.accountIdFormatOk) {
    return {
      ok: false,
      error:
        'CLOUDFLARE_ACCOUNT_ID ආකෘතිය වැරදියි (32-අක්ෂර hex Account ID එකක් විය යුතුය; Zone ID හෝ සම්පූර්ණ URL එක නොවේ).',
    };
  }
  if (cfg.tokenDiag.hasInvalidHeaderChars) {
    return {
      ok: false,
      error:
        'CLOUDFLARE_EMAIL_API_TOKEN secret එකේ වලංගු නොවන අක්ෂර අඩංගු වේ. Cloudflare Settings හි පිරිසිදු cfut_/cfat_ Token එක පමණක් Save කර Redeploy කරන්න.',
    };
  }

  const toEmail = sanitizeBareEmail(params.to);
  if (!isValidBareEmail(toEmail)) {
    return { ok: false, error: 'Invalid recipient email address.' };
  }

  const subject = sanitizeHeaderText(params.subject, 180);
  if (!subject) {
    return { ok: false, error: 'Email subject is required.' };
  }

  const rawMessage = typeof params.message === 'string' ? params.message.trim() : '';
  if (!rawMessage) {
    return { ok: false, error: 'Email message is required.' };
  }

  const overrideReplyTo = sanitizeBareEmail(params.replyTo || '');
  const effectiveReplyTo = overrideReplyTo
    ? isValidBareEmail(overrideReplyTo)
      ? overrideReplyTo
      : DEFAULT_REPLY_TO_EMAIL
    : cfg.replyTo || DEFAULT_REPLY_TO_EMAIL;

  if (overrideReplyTo && !isValidBareEmail(overrideReplyTo)) {
    return { ok: false, error: 'Invalid Reply-To email address.' };
  }

  const personalizedTextBase = applyNamePlaceholder(rawMessage, params.recipientName);
  const personalizedSubject = applyNamePlaceholder(subject, params.recipientName);
  const replyFooterText = `\n\n---\nවැදගත් / Important: මෙම ඊමේල් ලිපිනයට (${cfg.fromEmail}) කෙළින්ම පිළිතුරු නොයවන්න.\nපිළිතුරු යැවීම සඳහා / To reply, please email: ${effectiveReplyTo}`;
  const personalizedText = personalizedTextBase.includes(effectiveReplyTo)
    ? personalizedTextBase
    : `${personalizedTextBase}${replyFooterText}`;

  const html = buildBrandedEmailHtml({
    subject: personalizedSubject,
    messageText: personalizedTextBase,
    recipientName: params.recipientName,
    fromEmail: cfg.fromEmail,
    replyTo: effectiveReplyTo,
  });

  const payload: Record<string, unknown> = {
    from: cfg.fromName
      ? { address: cfg.fromEmail, name: cfg.fromName }
      : cfg.fromEmail,
    to: toEmail,
    subject: personalizedSubject,
    text: personalizedText,
    html,
    reply_to: effectiveReplyTo,
  };

  if (Array.isArray(params.attachments) && params.attachments.length > 0) {
    const validAttachments = params.attachments
      .filter(
        (att) =>
          att &&
          typeof att.filename === 'string' &&
          att.filename.trim() &&
          typeof att.content === 'string' &&
          att.content.trim() &&
          typeof att.type === 'string' &&
          att.type.trim()
      )
      .slice(0, 2)
      .map((att) => ({
        content: att.content.trim(),
        disposition: 'attachment' as const,
        filename: att.filename.replace(/[\r\n"\\/]+/g, '_').trim().slice(0, 120),
        type: att.type.trim(),
      }));
    if (validAttachments.length > 0) {
      payload.attachments = validAttachments;
    }
  }

  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(
    cfg.accountId
  )}/email/sending/send`;

  const postPayload = async (bodyObj: Record<string, unknown>) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.apiToken}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(bodyObj),
        signal: controller.signal,
      });
      const bodyText = await res.text();
      return { res, bodyText };
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    let { res, bodyText } = await postPayload(payload);

    // Fallback: if API rejects object-style `from`, retry once with bare string `from`
    if (
      !res.ok &&
      (res.status === 400 || res.status === 422) &&
      typeof payload.from === 'object' &&
      /from|address|validation/i.test(bodyText)
    ) {
      const fallbackPayload = { ...payload, from: cfg.fromEmail };
      ({ res, bodyText } = await postPayload(fallbackPayload));
    }

    // Single transient retry for rate-limit (429) or temporary Cloudflare 5xx errors
    if (!res.ok && (res.status === 429 || res.status >= 500)) {
      await new Promise((resolve) => setTimeout(resolve, 750));
      ({ res, bodyText } = await postPayload(payload));
    }

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: translateCloudflareEmailError(res.status, bodyText),
      };
    }

    let messageId = '';
    try {
      const parsed = JSON.parse(bodyText) as {
        success?: boolean;
        result?: { message_id?: string; id?: string; queued?: string[] };
        errors?: CfErrorItem[];
      };
      if (parsed.success === false) {
        return {
          ok: false,
          status: res.status,
          error: translateCloudflareEmailError(res.status, bodyText),
        };
      }
      messageId = String(parsed.result?.message_id || parsed.result?.id || '');
    } catch {
      // HTTP 2xx without strict JSON body still indicates accepted send
    }

    return { ok: true, status: res.status, messageId: messageId || undefined };
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.name === 'AbortError'
          ? 'Cloudflare Email API request timed out.'
          : err.message
        : 'Network error while contacting Cloudflare Email API.';
    return { ok: false, error: msg };
  }
}
