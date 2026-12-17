import { CheckoutPackageSelection, PackageTier, PayHerePaymentLink } from '../types';

export const PAYHERE_URL_REGEX = /^https:\/\/([a-z0-9-]+\.)?payhere\.lk\/.+/i;
export const PAYHERE_PAY_ID_REGEX = /^[a-zA-Z0-9_-]{5,36}$/;

export interface ParsedPayHereLinkInput {
  valid: boolean;
  normalizedUrl: string;
  payId: string | null;
  isSandbox: boolean;
  sourceType: 'embed_code' | 'payhere_url' | 'pay_id' | 'invalid';
}

export function extractPayIdFromUrl(url: string): string | null {
  const match = (url || '').match(/\/pay\/([a-zA-Z0-9_-]+)/i);
  return match && match[1] ? match[1] : null;
}

/**
 * Parses either:
 * 1. PayHere "Copy Button Code" HTML snippet containing data-pay-id="..." or data-payid="..."
 * 2. Full PayHere Payment Link URL (https://www.payhere.lk/pay/... or https://payhere.lk/pay/... or sandbox)
 * 3. Direct PayID code (e.g. "ofd09063a")
 */
export function parsePayHereLinkOrCode(rawInput: string): ParsedPayHereLinkInput {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) {
    return {
      valid: false,
      normalizedUrl: '',
      payId: null,
      isSandbox: false,
      sourceType: 'invalid',
    };
  }

  // 1. HTML Button Embed Code from PayHere ("Copy Code"):
  //    Supports both data-pay-id="ofd09063a" and data-payid="ofd09063a"
  const dataPayIdMatch = trimmed.match(/data-pay-?id\s*=\s*["']([a-zA-Z0-9_-]{5,36})["']/i);
  if (dataPayIdMatch && dataPayIdMatch[1]) {
    const payId = dataPayIdMatch[1].trim();
    const isSandbox = /sandbox\.payhere\.lk/i.test(trimmed);
    const host = isSandbox ? 'sandbox.payhere.lk' : 'www.payhere.lk';
    return {
      valid: true,
      normalizedUrl: `https://${host}/pay/${payId}`,
      payId,
      isSandbox,
      sourceType: 'embed_code',
    };
  }

  // Also check if an HTML snippet wraps an <a href="https://...payhere.lk/...">
  const hrefMatch = trimmed.match(/href\s*=\s*["'](https?:\/\/[^"']*payhere\.lk\/[^"']+)["']/i);
  if (hrefMatch && hrefMatch[1]) {
    const upgraded = hrefMatch[1].replace(/^http:\/\//i, 'https://').trim();
    if (isValidPayHereUrl(upgraded)) {
      return {
        valid: true,
        normalizedUrl: upgraded,
        payId: extractPayIdFromUrl(upgraded),
        isSandbox: /sandbox\.payhere\.lk/i.test(upgraded),
        sourceType: 'embed_code',
      };
    }
  }

  // 2. Full PayHere URL (upgrades http:// to https://)
  let candidateUrl = trimmed;
  if (/^http:\/\/([a-z0-9-]+\.)?payhere\.lk\//i.test(candidateUrl)) {
    candidateUrl = candidateUrl.replace(/^http:\/\//i, 'https://');
  } else if (/^([a-z0-9-]+\.)?payhere\.lk\//i.test(candidateUrl)) {
    candidateUrl = `https://${candidateUrl}`;
  }

  if (isValidPayHereUrl(candidateUrl)) {
    return {
      valid: true,
      normalizedUrl: candidateUrl,
      payId: extractPayIdFromUrl(candidateUrl),
      isSandbox: /sandbox\.payhere\.lk/i.test(candidateUrl),
      sourceType: 'payhere_url',
    };
  }

  // 3. Direct PayID code only (e.g. ofd09063a)
  if (!/\s/.test(trimmed) && !trimmed.includes('/') && !trimmed.includes('<') && PAYHERE_PAY_ID_REGEX.test(trimmed)) {
    return {
      valid: true,
      normalizedUrl: `https://www.payhere.lk/pay/${trimmed}`,
      payId: trimmed,
      isSandbox: false,
      sourceType: 'pay_id',
    };
  }

  return {
    valid: false,
    normalizedUrl: '',
    payId: null,
    isSandbox: false,
    sourceType: 'invalid',
  };
}

export function isValidPayHereUrl(rawUrl: string): boolean {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed || !PAYHERE_URL_REGEX.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    return (
      parsed.protocol === 'https:' &&
      (host === 'payhere.lk' || host.endsWith('.payhere.lk')) &&
      parsed.pathname.length > 1
    );
  } catch {
    return false;
  }
}

export function sanitizePayHereUrl(rawInput: string): string {
  return parsePayHereLinkOrCode(rawInput).normalizedUrl;
}

export function getCheckoutPackageDisplayName(tier: CheckoutPackageSelection | string): string {
  switch (tier) {
    case 'silver':
      return 'Silver Package';
    case 'gold':
      return 'Gold Package';
    case 'premium':
      return 'Premium Package';
    case 'video_course':
      return 'සම්පූර්ණ වීඩියෝ පාඨමාලාව';
    case 'lecturer_course':
      return 'ගුරු වීඩියෝ පාඨමාලා පැකේජය';
    default:
      return String(tier);
  }
}

/**
 * All 7 Official EPS Sri Lanka Live PayHere Payment Links (Button Embed PayIDs).
 */
export const LIVE_PAYHERE_PAYMENT_LINKS: PayHerePaymentLink[] = [
  {
    id: 'ph_live_silver_1500',
    packageTier: 'silver',
    title: 'Silver Package - Rs. 1,500.00',
    amount: 1500,
    payhereUrl: 'https://www.payhere.lk/pay/ofd09063a',
    payId: 'ofd09063a',
    description: 'මාස 1 (දින 30) සම්පූර්ණ ප්‍රවේශය · Visa / Mastercard / Frimi / eZ Cash',
    isActive: true,
    sortOrder: 1,
  },
  {
    id: 'ph_live_gold_4500',
    packageTier: 'gold',
    title: 'Gold Package - Rs. 4,500.00',
    amount: 4500,
    payhereUrl: 'https://www.payhere.lk/pay/oc2226472',
    payId: 'oc2226472',
    description: 'මාස 6 (දින 180) සම්පූර්ණ ප්‍රවේශය · Visa / Mastercard / Frimi / eZ Cash',
    isActive: true,
    sortOrder: 2,
  },
  {
    id: 'ph_live_premium_6000',
    packageTier: 'premium',
    title: 'Premium Package - Rs. 6,000.00',
    amount: 6000,
    payhereUrl: 'https://www.payhere.lk/pay/ob52554e4',
    payId: 'ob52554e4',
    description: 'සදාකාලික ප්‍රවේශය (Lifetime) · Visa / Mastercard / Frimi / eZ Cash',
    isActive: true,
    sortOrder: 3,
  },
  {
    id: 'ph_live_video_free_5500',
    packageTier: 'video_course',
    title: 'Video Package - Free Plan - Rs. 5,500.00',
    amount: 5500,
    payhereUrl: 'https://www.payhere.lk/pay/o2c2c055e',
    payId: 'o2c2c055e',
    description: 'Free සැලැස්මේ සිසුන් සහ නව සිසුන් සඳහා සම්පූර්ණ වීඩියෝ පාඨමාලාව (Lifetime)',
    isActive: true,
    sortOrder: 4,
  },
  {
    id: 'ph_live_video_silver_5000',
    packageTier: 'video_course',
    title: 'Video Package - Silver Plan - Rs. 5,000.00',
    amount: 5000,
    payhereUrl: 'https://www.payhere.lk/pay/o5b2b35c8',
    payId: 'o5b2b35c8',
    description: 'Silver පැකේජ සිසුන් සඳහා විශේෂ වට්ටම් මිල (රු. 5,000 · Lifetime)',
    isActive: true,
    sortOrder: 5,
  },
  {
    id: 'ph_live_video_gold_4000',
    packageTier: 'video_course',
    title: 'Video Package - Gold Plan - Rs. 4,000.00',
    amount: 4000,
    payhereUrl: 'https://www.payhere.lk/pay/oc54fa06b',
    payId: 'oc54fa06b',
    description: 'Gold පැකේජ සිසුන් සඳහා විශේෂ වට්ටම් මිල (රු. 4,000 · Lifetime)',
    isActive: true,
    sortOrder: 6,
  },
  {
    id: 'ph_live_video_premium_3000',
    packageTier: 'video_course',
    title: 'Video Package - Premium Plan - Rs. 3,000.00',
    amount: 3000,
    payhereUrl: 'https://www.payhere.lk/pay/ob24890fd',
    payId: 'ob24890fd',
    description: 'Premium පැකේජ සිසුන් සඳහා උපරිම වට්ටම් මිල (රු. 3,000 · Lifetime)',
    isActive: true,
    sortOrder: 7,
  },
];

/**
 * Matches the right active PayHere payment link(s) for checkout.
 * For 'video_course', matches specifically against the student's current tier / price (5500/5000/4000/3000)
 * so a Silver/Gold/Premium student sees only their exact discounted PayHere checkout link.
 */
export function matchPayHereLinksForCheckout(
  links: PayHerePaymentLink[],
  selectedTier: CheckoutPackageSelection,
  studentCurrentTier: PackageTier,
  expectedAmount: number
): PayHerePaymentLink[] {
  const tierLinks = (links || [])
    .filter(
      (link) =>
        link.isActive &&
        link.packageTier === selectedTier &&
        isValidPayHereUrl(link.payhereUrl)
    )
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

  if (selectedTier !== 'video_course' || tierLinks.length <= 1) {
    return tierLinks;
  }

  // 1. Exact amount match (e.g. Free=5500, Silver=5000, Gold=4000, Premium=3000)
  const exactAmountMatch = tierLinks.filter(
    (link) => Number(link.amount) === Number(expectedAmount)
  );
  if (exactAmountMatch.length > 0) {
    return exactAmountMatch;
  }

  // 2. Fallback keyword match in title/description/id if admin customized price
  const tierKeyword = studentCurrentTier.toLowerCase();
  const keywordMatches = tierLinks.filter((link) => {
    const hay = `${link.id} ${link.title} ${link.description || ''}`.toLowerCase();
    return hay.includes(tierKeyword);
  });
  if (keywordMatches.length > 0) {
    return keywordMatches;
  }

  return tierLinks;
}

export const PENDING_PAYHERE_SESSION_KEY = 'eps_pending_payhere_checkout';
export const PENDING_PAYHERE_INTENT_COOKIE = 'eps_pending_payhere_intent';

export type PayHereCheckoutPackageTier = CheckoutPackageSelection | 'lecturer_course';

export interface PendingPayHereCheckoutContext {
  intentToken?: string;
  packageTier: PayHereCheckoutPackageTier;
  packageName: string;
  amount: number;
  originalAmount?: number;
  discountAmount?: number;
  promoCode?: string;
  linkId: string;
  linkTitle: string;
  payId?: string;
  fullName: string;
  whatsapp: string;
  email: string;
  nic?: string;
  city?: string;
  startedAt: string;
}

export function setPendingPayHereIntentCookie(intentToken: string): void {
  if (!intentToken || typeof document === 'undefined') return;
  try {
    const secureAttr = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${PENDING_PAYHERE_INTENT_COOKIE}=${encodeURIComponent(intentToken)}; Path=/; Max-Age=3600; SameSite=Lax${secureAttr}`;
  } catch {
    // Ignore cookie restrictions
  }
}

export function getPendingPayHereIntentCookie(): string {
  if (typeof document === 'undefined') return '';
  try {
    const parts = (document.cookie || '').split(';');
    for (const part of parts) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      const key = part.slice(0, idx).trim();
      if (key === PENDING_PAYHERE_INTENT_COOKIE) {
        return decodeURIComponent(part.slice(idx + 1).trim());
      }
    }
  } catch {
    // Ignore cookie parse errors
  }
  return '';
}

export function clearPendingPayHereIntentCookie(): void {
  if (typeof document === 'undefined') return;
  try {
    const secureAttr = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${PENDING_PAYHERE_INTENT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secureAttr}`;
  } catch {
    // Ignore cookie restrictions
  }
}
