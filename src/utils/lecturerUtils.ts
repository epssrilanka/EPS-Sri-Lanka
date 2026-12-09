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
    return `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`;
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
