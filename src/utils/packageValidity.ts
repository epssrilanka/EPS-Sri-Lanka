import { CheckoutPackageSelection, PackageTier, User } from '../types';

export const PREMIUM_DURATION_DAYS = 730;
export const RENEWAL_WINDOW_DAYS = 2;

export const PACKAGE_TIER_RANK: Record<PackageTier, number> = {
  free: 0,
  silver: 1,
  gold: 2,
  premium: 3,
};

export interface PackageExpiryStatus {
  tier: PackageTier;
  expiresAt: string | null; // YYYY-MM-DD or null for free/pending
  daysRemaining: number | null; // 0 if expired today/past, positive integer if remaining
  isExpired: boolean;
  isPending: boolean;
  isActivePaid: boolean;
  canRenewSameOrLower: boolean;
  renewalUnlockDate: string | null; // YYYY-MM-DD when 2-day renewal window opens
}

export interface TargetTierEligibility {
  allowed: boolean;
  reasonCode: 'ok' | 'upgrade' | 'renewal_window_open' | 'locked_renewal_window' | 'locked_downgrade';
  isUpgrade: boolean;
  isRenewal: boolean;
  daysRemaining: number | null;
  expiresAt: string | null;
  renewalUnlockDate: string | null;
  messageEn: string;
  messageSi: string;
}

export function getTodayIsoDate(): string {
  return new Date().toISOString().split('T')[0];
}

export function addDaysToIsoDate(baseIso: string, days: number): string {
  const safeBase = /^\d{4}-\d{2}-\d{2}$/.test(baseIso) ? baseIso : getTodayIsoDate();
  const baseMs = Date.parse(`${safeBase}T00:00:00.000Z`);
  if (Number.isNaN(baseMs)) {
    return new Date(Date.now() + days * 86400000).toISOString().split('T')[0];
  }
  return new Date(baseMs + days * 86400000).toISOString().split('T')[0];
}

/**
 * Resolves exact expiry date string (YYYY-MM-DD) for a platform package.
 * Premium is strictly 2 years (730 days) — never lifetime.
 */
export function resolvePlatformPackageDurationDays(
  tier: PackageTier | string,
  configuredDays?: number | null
): number {
  const normalizedTier = String(tier || '').toLowerCase();
  if (normalizedTier === 'free') return 0;
  if (normalizedTier === 'silver') {
    return configuredDays && configuredDays > 0 ? Number(configuredDays) : 30;
  }
  if (normalizedTier === 'gold') {
    return configuredDays && configuredDays > 0 ? Number(configuredDays) : 180;
  }
  if (normalizedTier === 'premium') {
    return configuredDays && configuredDays > 0 && configuredDays <= PREMIUM_DURATION_DAYS
      ? Number(configuredDays)
      : PREMIUM_DURATION_DAYS;
  }
  return configuredDays && configuredDays > 0 ? Number(configuredDays) : 30;
}

/**
 * Computes new expiry date YYYY-MM-DD when activating/renewing a platform package.
 * If renewing the SAME tier within its 2-day window, extends cleanly from current expiry date
 * so remaining 1-2 days are not lost.
 */
export function computeNextPlatformExpiryDate(
  targetTier: PackageTier,
  durationDays: number,
  currentUser?: Pick<User, 'packageTier' | 'packageValidUntil' | 'activatedAt' | 'createdAt' | 'role' | 'isActive'> | null
): string {
  if (targetTier === 'free') return 'free';
  const safeDays = resolvePlatformPackageDurationDays(targetTier, durationDays);
  const todayIso = getTodayIsoDate();

  if (currentUser && currentUser.packageTier === targetTier) {
    const status = getPackageExpiryStatus(currentUser);
    if (status.expiresAt && !status.isExpired && status.daysRemaining !== null && status.daysRemaining <= RENEWAL_WINDOW_DAYS) {
      return addDaysToIsoDate(status.expiresAt, safeDays);
    }
  }

  return addDaysToIsoDate(todayIso, safeDays);
}

/**
 * Normalizes legacy 'unlimited' values for paid platform packages (especially Premium)
 * to a concrete 2-year expiry date anchored on activatedAt / createdAt.
 */
export function normalizeStudentExpiryDateValue(
  tier: PackageTier,
  rawValidUntil?: string | null,
  anchorIso?: string | null
): string {
  if (tier === 'free') {
    if (rawValidUntil === 'pending' || rawValidUntil === 'expired') return rawValidUntil;
    return 'free';
  }
  const raw = String(rawValidUntil || '').trim();
  if (raw === 'pending' || raw === 'expired') return raw;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;

  // Legacy 'unlimited' or blank for paid plan -> compute concrete duration from anchor date
  const anchorDate =
    anchorIso && !Number.isNaN(Date.parse(anchorIso))
      ? new Date(anchorIso).toISOString().split('T')[0]
      : getTodayIsoDate();
  const defaultDays = resolvePlatformPackageDurationDays(tier);
  return addDaysToIsoDate(anchorDate, defaultDays);
}

export function getPackageExpiryStatus(
  user?: Pick<User, 'packageTier' | 'packageValidUntil' | 'activatedAt' | 'createdAt' | 'role' | 'isActive'> | null
): PackageExpiryStatus {
  if (!user) {
    return {
      tier: 'free',
      expiresAt: null,
      daysRemaining: null,
      isExpired: false,
      isPending: false,
      isActivePaid: false,
      canRenewSameOrLower: true,
      renewalUnlockDate: null,
    };
  }

  const tier: PackageTier = user.packageTier || 'free';
  const rawValid = String(user.packageValidUntil || '').trim();
  const isPending = user.role === 'student' && (user.isActive !== true || rawValid === 'pending');

  if (isPending) {
    return {
      tier,
      expiresAt: null,
      daysRemaining: null,
      isExpired: false,
      isPending: true,
      isActivePaid: false,
      canRenewSameOrLower: true,
      renewalUnlockDate: null,
    };
  }

  if (tier === 'free') {
    return {
      tier: 'free',
      expiresAt: null,
      daysRemaining: null,
      isExpired: rawValid === 'expired',
      isPending: false,
      isActivePaid: false,
      canRenewSameOrLower: true,
      renewalUnlockDate: null,
    };
  }

  if (rawValid === 'expired') {
    return {
      tier: 'free',
      expiresAt: null,
      daysRemaining: 0,
      isExpired: true,
      isPending: false,
      isActivePaid: false,
      canRenewSameOrLower: true,
      renewalUnlockDate: getTodayIsoDate(),
    };
  }

  const normalizedDate = normalizeStudentExpiryDateValue(
    tier,
    rawValid,
    user.activatedAt || user.createdAt
  );

  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalizedDate)) {
    return {
      tier,
      expiresAt: null,
      daysRemaining: 0,
      isExpired: true,
      isPending: false,
      isActivePaid: false,
      canRenewSameOrLower: true,
      renewalUnlockDate: getTodayIsoDate(),
    };
  }

  const todayIso = getTodayIsoDate();
  const todayMs = Date.parse(`${todayIso}T00:00:00.000Z`);
  const expiryMs = Date.parse(`${normalizedDate}T00:00:00.000Z`);
  const diffDays = Math.ceil((expiryMs - todayMs) / 86400000);
  const isExpired = diffDays < 0;
  const daysRemaining = Math.max(0, diffDays);
  const canRenewSameOrLower = isExpired || daysRemaining <= RENEWAL_WINDOW_DAYS;
  const renewalUnlockDate = addDaysToIsoDate(normalizedDate, -RENEWAL_WINDOW_DAYS);

  return {
    tier: isExpired ? 'free' : tier,
    expiresAt: normalizedDate,
    daysRemaining,
    isExpired,
    isPending: false,
    isActivePaid: !isExpired,
    canRenewSameOrLower,
    renewalUnlockDate,
  };
}

/**
 * Enforces EPS Sri Lanka upgrade & 2-day renewal window rules:
 * - Higher tier upgrades (Free -> Silver/Gold/Premium, Silver -> Gold/Premium, Gold -> Premium) are ALWAYS allowed.
 * - Renewing current tier or switching to a lower tier is ONLY allowed when expired OR <= 2 days remain before expiry.
 */
export function evaluateTargetPlanEligibility(
  user: Pick<User, 'packageTier' | 'packageValidUntil' | 'activatedAt' | 'createdAt' | 'role' | 'isActive'> | null | undefined,
  targetTier: CheckoutPackageSelection | PackageTier
): TargetTierEligibility {
  if (!user || user.role !== 'student') {
    return {
      allowed: true,
      reasonCode: 'ok',
      isUpgrade: false,
      isRenewal: false,
      daysRemaining: null,
      expiresAt: null,
      renewalUnlockDate: null,
      messageEn: 'Available for purchase.',
      messageSi: 'මිලදී ගැනීමට සූදානම්.',
    };
  }

  if (targetTier === 'video_course') {
    return {
      allowed: true,
      reasonCode: 'ok',
      isUpgrade: false,
      isRenewal: false,
      daysRemaining: null,
      expiresAt: null,
      renewalUnlockDate: null,
      messageEn: 'Available as an add-on.',
      messageSi: 'වෙනම මිලදී ගත හැක.',
    };
  }

  const status = getPackageExpiryStatus(user);
  const currentRank = PACKAGE_TIER_RANK[status.tier] ?? 0;
  const targetRank = PACKAGE_TIER_RANK[targetTier as PackageTier] ?? 0;

  if (status.isExpired || currentRank === 0) {
    return {
      allowed: true,
      reasonCode: 'upgrade',
      isUpgrade: targetRank > 0,
      isRenewal: false,
      daysRemaining: status.daysRemaining,
      expiresAt: status.expiresAt,
      renewalUnlockDate: status.renewalUnlockDate,
      messageEn: 'Available to activate.',
      messageSi: 'සක්‍රිය කළ හැක.',
    };
  }

  if (targetRank > currentRank) {
    return {
      allowed: true,
      reasonCode: 'upgrade',
      isUpgrade: true,
      isRenewal: false,
      daysRemaining: status.daysRemaining,
      expiresAt: status.expiresAt,
      renewalUnlockDate: status.renewalUnlockDate,
      messageEn: `Upgrade available immediately (${targetTier.toUpperCase()}).`,
      messageSi: `ඉහළ පැකේජයට (${targetTier.toUpperCase()}) දැන්ම Upgrade විය හැක.`,
    };
  }

  if (status.canRenewSameOrLower) {
    return {
      allowed: true,
      reasonCode: 'renewal_window_open',
      isUpgrade: false,
      isRenewal: true,
      daysRemaining: status.daysRemaining,
      expiresAt: status.expiresAt,
      renewalUnlockDate: status.renewalUnlockDate,
      messageEn: `Renewal window open (${status.daysRemaining} day${status.daysRemaining === 1 ? '' : 's'} left before expiry).`,
      messageSi: `කාලය දීර්ඝ කිරීමේ කවුළුව විවෘතයි (තව දින ${status.daysRemaining} ක් ඉතිරියි).`,
    };
  }

  const unlockDateStr = status.renewalUnlockDate || status.expiresAt || '';
  if (targetRank === currentRank) {
    return {
      allowed: false,
      reasonCode: 'locked_renewal_window',
      isUpgrade: false,
      isRenewal: false,
      daysRemaining: status.daysRemaining,
      expiresAt: status.expiresAt,
      renewalUnlockDate: status.renewalUnlockDate,
      messageEn: `Your current ${status.tier.toUpperCase()} plan is active until ${status.expiresAt} (${status.daysRemaining} days left). Renewal unlocks on ${unlockDateStr} (2 days before expiry).`,
      messageSi: `ඔබගේ ${status.tier.toUpperCase()} පැකේජය ${status.expiresAt} දක්වා (තව දින ${status.daysRemaining}ක්) වලංගුයි. කාලය දීර්ඝ කළ හැක්කේ කල් ඉකුත් වීමට දින 2කට පෙර (${unlockDateStr}) සිටය.`,
    };
  }

  return {
    allowed: false,
    reasonCode: 'locked_downgrade',
    isUpgrade: false,
    isRenewal: false,
    daysRemaining: status.daysRemaining,
    expiresAt: status.expiresAt,
    renewalUnlockDate: status.renewalUnlockDate,
    messageEn: `You are on ${status.tier.toUpperCase()} until ${status.expiresAt}. Lower-tier plans open 2 days before expiry (${unlockDateStr}).`,
    messageSi: `ඔබ දැනට ඉහළ ${status.tier.toUpperCase()} පැකේජයක සිටී. අඩු පැකේජයක් තෝරාගත හැක්කේ ${unlockDateStr} සිටය.`,
  };
}
