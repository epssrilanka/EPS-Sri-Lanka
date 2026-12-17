import {
  LecturerCoursePackage,
  LecturerLessonItem,
  LecturerNotification,
  LecturerPayoutSettings,
  LecturerProfile,
  LecturerSaleRecord,
  LecturerWithdrawal,
} from '../types';

export const LECTURER_STORE_RECORD_ID = '__sys_lecturer_portal_v1__';
export const LECTURER_LOCAL_STORAGE_KEY = 'eps_lecturer_portal_store_v1';
export const LECTURER_SESSION_STORAGE_KEY = 'eps_lecturer_auth_session_v1';
export const STUDENT_LECTURER_UNLOCKS_KEY = 'eps_student_lecturer_unlocks_v1';

export const DEFAULT_LECTURER_PAYOUT_SETTINGS: LecturerPayoutSettings = {
  payhereFeePercent: 4,
  serviceFeeType: 'fixed',
  serviceFeeValue: 70,
  taxType: 'fixed',
  taxValue: 35,
  updatedAt: new Date().toISOString(),
};

export interface LecturerPortalStoreSnapshot {
  lecturers: LecturerProfile[];
  courses: LecturerCoursePackage[];
  sales: LecturerSaleRecord[];
  withdrawals: LecturerWithdrawal[];
  notifications: LecturerNotification[];
  payoutSettings: LecturerPayoutSettings;
  updatedAt: string;
}

export const EMPTY_LECTURER_STORE: LecturerPortalStoreSnapshot = {
  lecturers: [],
  courses: [],
  sales: [],
  withdrawals: [],
  notifications: [],
  payoutSettings: DEFAULT_LECTURER_PAYOUT_SETTINGS,
  updatedAt: new Date().toISOString(),
};

export const roundLkr = (val: number): number => {
  if (!Number.isFinite(val)) return 0;
  return Math.round((val + Number.EPSILON) * 100) / 100;
};

export const formatLkrCurrency = (val: number): string =>
  `LKR ${roundLkr(val).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export function computeLecturerSaleBreakdown(params: {
  grossAmount: number;
  paymentMethod: 'payhere' | 'bank' | 'qr';
  payhereFeePercent: number;
  commissionPercent: number;
}) {
  const grossAmount = Math.max(0, roundLkr(params.grossAmount));
  const payhereFeePercent =
    params.paymentMethod === 'payhere' ? Math.max(0, Math.min(25, Number(params.payhereFeePercent ?? 4))) : 0;
  const payhereFeeAmount = roundLkr((grossAmount * payhereFeePercent) / 100);
  const netAfterGateway = Math.max(0, roundLkr(grossAmount - payhereFeeAmount));
  const commissionPercent = Math.max(0, Math.min(100, Number(params.commissionPercent ?? 70)));
  const lecturerEarningAmount = roundLkr((netAfterGateway * commissionPercent) / 100);

  return {
    grossAmount,
    payhereFeePercent,
    payhereFeeAmount,
    netAfterGateway,
    commissionPercent,
    lecturerEarningAmount,
  };
}

export function computeLecturerWithdrawalFees(
  grossBalance: number,
  settings: LecturerPayoutSettings
) {
  const grossAmount = Math.max(0, roundLkr(grossBalance));
  if (grossAmount <= 0) {
    return {
      grossAmount: 0,
      serviceFeeAmount: 0,
      taxAmount: 0,
      netPayoutAmount: 0,
    };
  }

  const rawService =
    settings.serviceFeeType === 'percentage'
      ? roundLkr((grossAmount * Math.max(0, settings.serviceFeeValue)) / 100)
      : roundLkr(Math.max(0, settings.serviceFeeValue));

  const rawTax =
    settings.taxType === 'percentage'
      ? roundLkr((grossAmount * Math.max(0, settings.taxValue)) / 100)
      : roundLkr(Math.max(0, settings.taxValue));

  const serviceFeeAmount = Math.min(grossAmount, rawService);
  const remainingAfterService = Math.max(0, roundLkr(grossAmount - serviceFeeAmount));
  const taxAmount = Math.min(remainingAfterService, rawTax);
  const netPayoutAmount = Math.max(0, roundLkr(grossAmount - serviceFeeAmount - taxAmount));

  return {
    grossAmount,
    serviceFeeAmount,
    taxAmount,
    netPayoutAmount,
  };
}

export function extractYouTubeVideoId(rawUrl: string | undefined | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const u = new URL(trimmed);
    const host = u.hostname.toLowerCase();
    if (host.includes('youtu.be')) {
      const id = u.pathname.replace(/^\/+/, '').split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host.includes('youtube.com') || host.includes('youtube-nocookie.com')) {
      const vParam = u.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;
      const parts = u.pathname.split('/').filter(Boolean);
      for (const marker of ['embed', 'shorts', 'live', 'v']) {
        const idx = parts.indexOf(marker);
        if (idx >= 0 && parts[idx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[idx + 1])) {
          return parts[idx + 1];
        }
      }
    }
  } catch {}

  const fallbackMatch = trimmed.match(/(?:v=|\/embed\/|youtu\.be\/|\/shorts\/)([a-zA-Z0-9_-]{11})/);
  return fallbackMatch?.[1] || null;
}

export function getSafeYouTubeEmbedUrl(rawUrl: string | undefined | null): string | null {
  const id = extractYouTubeVideoId(rawUrl);
  if (id) {
    return `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&controls=0&disablekb=1&fs=0&iv_load_policy=3&cc_load_policy=0`;
  }
  return null;
}

export function getYouTubeThumbnailUrl(rawUrl: string | undefined | null): string | null {
  const id = extractYouTubeVideoId(rawUrl);
  if (!id) return null;
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

export function getSafeMediaImageUrl(rawUrl: string | undefined | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/assets/')) return trimmed;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      if (parsed.hostname.includes('drive.google.com')) {
        const idMatch = trimmed.match(/\/d\/([a-zA-Z0-9_-]+)|[?&]id=([a-zA-Z0-9_-]+)/);
        const fileId = idMatch?.[1] || idMatch?.[2];
        if (fileId) {
          return `https://drive.google.com/thumbnail?id=${fileId}&sz=w800`;
        }
      }
      return parsed.toString();
    }
  } catch {}
  return null;
}

export function getNameInitials(name: string | undefined | null): string {
  const clean = (name || '').trim();
  if (!clean) return 'LC';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

export function computeSingleLessonsTotal(lessons: LecturerLessonItem[]): number {
  return roundLkr(
    lessons
      .filter((l) => l.isActive)
      .reduce((acc, l) => acc + Math.max(0, Number(l.price || 0)), 0)
  );
}

export const VALIDITY_DAY_PRESETS: { value: number; label: string; shortLabel: string }[] = [
  { value: 14, label: 'දින 14 (14 Days)', shortLabel: '14 Days' },
  { value: 30, label: 'දින 30 (30 Days)', shortLabel: '30 Days' },
  { value: 60, label: 'දින 60 (60 Days)', shortLabel: '60 Days' },
  { value: 90, label: 'දින 90 (90 Days)', shortLabel: '90 Days' },
  { value: -1, label: 'සදහටම (Unlimited / Lifetime)', shortLabel: 'Lifetime' },
];

export function resolveEffectiveValidityDays(
  lessonValidityDays?: number | null,
  courseValidityDays?: number | null
): number {
  const lDays = Number(lessonValidityDays);
  if (Number.isFinite(lDays) && lDays !== 0) {
    return lDays < 0 ? -1 : Math.round(lDays);
  }
  const cDays = Number(courseValidityDays);
  if (Number.isFinite(cDays) && cDays > 0) {
    return Math.round(cDays);
  }
  return -1;
}

export function formatValidityShortLabel(days?: number | null): string {
  const n = Number(days);
  if (!Number.isFinite(n) || n < 0) return 'Lifetime';
  if (n === 0) return 'Same as Course';
  return `${Math.round(n)} Days`;
}

export function formatValiditySinhalaLabel(days?: number | null): string {
  const n = Number(days);
  if (!Number.isFinite(n) || n < 0) return 'සදහටම වලංගුයි (Lifetime)';
  if (n === 0) return 'පාඨමාලා කාලසීමාව අනුව';
  return `දින ${Math.round(n)}ක් වලංගුයි (${Math.round(n)} Days)`;
}

export function computeExpiryDateIso(
  baseIso: string | undefined | null,
  validityDays?: number | null
): string | null {
  const days = Number(validityDays);
  if (!Number.isFinite(days) || days <= 0) return null;
  const baseMs = baseIso ? new Date(baseIso).getTime() : Date.now();
  const safeBaseMs = Number.isFinite(baseMs) ? baseMs : Date.now();
  return new Date(safeBaseMs + Math.round(days) * 86400000).toISOString();
}

export function getSaleExpiryStatus(
  sale: Pick<
    LecturerSaleRecord,
    'status' | 'validityDays' | 'accessExpiresAt' | 'approvedAt' | 'purchasedAt'
  >,
  nowMs: number = Date.now()
): { isActive: boolean; isExpired: boolean; daysRemaining: number | null; expiresAtIso: string | null } {
  if (sale.status !== 'approved') {
    return { isActive: false, isExpired: false, daysRemaining: null, expiresAtIso: null };
  }
  const vDays = Number(sale.validityDays);
  const resolvedExpiresIso =
    sale.accessExpiresAt ||
    (Number.isFinite(vDays) && vDays > 0
      ? computeExpiryDateIso(sale.purchasedAt || sale.approvedAt, vDays)
      : null);

  if (!resolvedExpiresIso) {
    return { isActive: true, isExpired: false, daysRemaining: null, expiresAtIso: null };
  }
  const expMs = new Date(resolvedExpiresIso).getTime();
  if (!Number.isFinite(expMs)) {
    return { isActive: true, isExpired: false, daysRemaining: null, expiresAtIso: null };
  }
  if (expMs <= nowMs) {
    return { isActive: false, isExpired: true, daysRemaining: 0, expiresAtIso: resolvedExpiresIso };
  }
  const daysRemaining = Math.max(1, Math.ceil((expMs - nowMs) / 86400000));
  return { isActive: true, isExpired: false, daysRemaining, expiresAtIso: resolvedExpiresIso };
}

export interface RemainingCountdownParts {
  isExpired: boolean;
  isLifetime: boolean;
  months: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  formattedSinhala: string;
  formattedCompact: string;
}

export function getRemainingCountdownParts(
  expiresAtIso: string | null | undefined,
  nowMs: number = Date.now()
): RemainingCountdownParts {
  if (!expiresAtIso) {
    return {
      isExpired: false,
      isLifetime: true,
      months: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      formattedSinhala: 'සදහටම වලංගුයි (Lifetime)',
      formattedCompact: 'Lifetime',
    };
  }
  const expMs = new Date(expiresAtIso).getTime();
  if (!Number.isFinite(expMs)) {
    return {
      isExpired: false,
      isLifetime: true,
      months: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      formattedSinhala: 'සදහටම වලංගුයි (Lifetime)',
      formattedCompact: 'Lifetime',
    };
  }
  if (expMs <= nowMs) {
    return {
      isExpired: true,
      isLifetime: false,
      months: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      formattedSinhala: 'කාලසීමාව අවසන් (Expired)',
      formattedCompact: '00:00:00',
    };
  }

  let cursor = new Date(nowMs);
  let months = 0;
  for (let i = 0; i < 120; i += 1) {
    const next = new Date(cursor.getTime());
    next.setMonth(next.getMonth() + 1);
    if (next.getTime() <= expMs) {
      months += 1;
      cursor = next;
    } else {
      break;
    }
  }

  const diffMs = Math.max(0, expMs - cursor.getTime());
  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const remAfterDays = totalSec % 86400;
  const hours = Math.floor(remAfterDays / 3600);
  const minutes = Math.floor((remAfterDays % 3600) / 60);
  const seconds = remAfterDays % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  const hms = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  const segmentsSi: string[] = [];
  if (months > 0) segmentsSi.push(`මාස ${months}`);
  if (days > 0 || months > 0) segmentsSi.push(`දින ${days}`);
  segmentsSi.push(hms);

  const segmentsCompact: string[] = [];
  if (months > 0) segmentsCompact.push(`${months}m`);
  if (days > 0 || months > 0) segmentsCompact.push(`${days}d`);
  segmentsCompact.push(hms);

  return {
    isExpired: false,
    isLifetime: false,
    months,
    days,
    hours,
    minutes,
    seconds,
    formattedSinhala: segmentsSi.join(' · '),
    formattedCompact: segmentsCompact.join(' '),
  };
}

