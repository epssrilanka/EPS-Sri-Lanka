import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { useApp } from '../context/AppContext';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Film,
  Flame,
  GraduationCap,
  Layers,
  Lock,
  Play,
  ShoppingCart,
  Sparkles,
  Star,
  TrendingUp,
  UserCheck,
  Video,
  X,
} from 'lucide-react';
import {
  CheckoutPackageSelection,
  LecturerCourseModule,
  LecturerCoursePackage,
  LecturerLessonItem,
  LecturerProfile,
  LecturerPurchaseScope,
  LecturerVideoCartItem,
  PackageTier,
  VIDEO_COURSE_PRICES,
} from '../types';
import { getSeasonalSchedule } from '../utils/seasonalTheme';
import {
  CleanSeasonalPhoto,
  SantaHoldingPremiumPresenter,
  SEASONAL_ASSETS,
  SeasonalSkyBackdrop,
} from './SeasonalDecorations';
import {
  evaluateTargetPlanEligibility,
  getPackageExpiryStatus,
} from '../utils/packageValidity';
import {
  formatLkrCurrency,
  getNameInitials,
  getSafeMediaImageUrl,
  getYouTubeThumbnailUrl,
  resolveEffectiveValidityDays,
} from '../utils/lecturerUtils';

interface ExplorerTarget {
  lecturer: LecturerProfile;
  scope: LecturerPurchaseScope;
  course?: LecturerCoursePackage;
  module?: LecturerCourseModule;
  lesson?: LecturerLessonItem;
}

const formatTeacherValidity = (days?: number | null): string => {
  const n = Number(days);
  if (!Number.isFinite(n) || n <= 0) return '2 Years Access';
  if (n >= 700) return '2 Years';
  return `${Math.round(n)} Days`;
};

export const PackagesSection: React.FC = () => {
  const {
    packages,
    currentUser,
    lecturers,
    lecturerCourses,
    lecturerVideoCart,
    addToLecturerVideoCart,
    removeFromLecturerVideoCart,
    isInLecturerVideoCart,
    hasLecturerItemAccess,
    openPlanCheckout,
    openLecturerCheckout,
    setActiveView,
    paymentMethodsVisibility,
  } = useApp();

  const { packagesSeason } = useMemo(() => getSeasonalSchedule(), []);
  const isSeasonal = packagesSeason !== 'normal';

  const [selectedTeacherId, setSelectedTeacherId] = useState<string | null>(null);
  const [expandedCourseId, setExpandedCourseId] = useState<string | null>(null);
  const [expandedModuleIds, setExpandedModuleIds] = useState<Record<string, boolean>>({});
  const pointerRafRef = useRef<number>(0);

  const handlePkgPointerMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const clientX = e.clientX;
    const clientY = e.clientY;
    if (pointerRafRef.current) return;
    pointerRafRef.current = window.requestAnimationFrame(() => {
      pointerRafRef.current = 0;
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${Math.round(clientX - rect.left)}px`);
      el.style.setProperty('--my', `${Math.round(clientY - rect.top)}px`);
    });
  }, []);

  useEffect(() => {
    return () => {
      if (pointerRafRef.current) {
        window.cancelAnimationFrame(pointerRafRef.current);
      }
    };
  }, []);

  const isStudent = currentUser?.role === 'student';
  const expiryStatus = useMemo(
    () => (isStudent ? getPackageExpiryStatus(currentUser) : null),
    [isStudent, currentUser]
  );

  const publishedTeachers = useMemo(() => {
    const activeLec = lecturers.filter(
      (l) => l.isActive && l.approvalStatus !== 'rejected' && l.isPublished !== false
    );
    return activeLec;
  }, [lecturers]);

  const coursesByLecturer = useMemo(() => {
    const map = new Map<string, LecturerCoursePackage[]>();
    lecturerCourses
      .filter((c) => c.isActive !== false)
      .forEach((c) => {
        const arr = map.get(c.lecturerId) || [];
        arr.push(c);
        map.set(c.lecturerId, arr);
      });
    return map;
  }, [lecturerCourses]);

  const selectedTeacher = useMemo(
    () => publishedTeachers.find((l) => l.id === selectedTeacherId) || null,
    [publishedTeachers, selectedTeacherId]
  );

  const selectedTeacherCourses = useMemo(
    () => (selectedTeacher ? coursesByLecturer.get(selectedTeacher.id) || [] : []),
    [selectedTeacher, coursesByLecturer]
  );

  const cartTotalAmount = useMemo(
    () => lecturerVideoCart.reduce((sum, item) => sum + Number(item.price || 0), 0),
    [lecturerVideoCart]
  );

  const buildCartItem = (target: ExplorerTarget): Omit<LecturerVideoCartItem, 'addedAt'> => {
    const isYear = target.scope === 'year_package';
    const isMod = target.scope === 'module_package' && Boolean(target.module);
    const isLesson = target.scope === 'single_lesson' && Boolean(target.lesson);
    const price = isYear
      ? Number(target.lecturer.fullYearPackagePrice || 0)
      : isMod
      ? Number(target.module?.price || 0)
      : isLesson
      ? Number(target.lesson?.price || 0)
      : Number(target.course?.packagePrice || 0);

    const validityDays = isYear
      ? Number(target.lecturer.fullYearPackageValidityDays ?? 730)
      : isMod
      ? resolveEffectiveValidityDays(target.module?.validityDays, target.course?.validityDays)
      : isLesson
      ? resolveEffectiveValidityDays(target.lesson?.validityDays, target.course?.validityDays)
      : Number(target.course?.validityDays ?? 730);

    const normalizedDays = validityDays > 0 ? validityDays : 730;
    const key = isYear
      ? `year_${target.lecturer.id}`
      : isMod
      ? `mod_${target.course?.id || ''}_${target.module?.id || ''}`
      : isLesson
      ? `lesson_${target.course?.id || ''}_${target.lesson?.id || ''}`
      : `course_${target.course?.id || ''}`;

    const payhereRaw = isYear
      ? target.lecturer.fullYearPackagePayhereCode || target.lecturer.fullYearPackagePayhereUrl || ''
      : isMod
      ? target.module?.payhereCode || target.module?.payhereUrl || ''
      : isLesson
      ? target.lesson?.payhereCode || target.lesson?.payhereUrl || ''
      : target.course?.payhereCode || target.course?.payhereUrl || '';

    const thumb =
      getSafeMediaImageUrl(target.course?.thumbnailUrl) ||
      (target.lesson ? getYouTubeThumbnailUrl(target.lesson.youtubeUrl) : null) ||
      getSafeMediaImageUrl(target.lecturer.photoUrl) ||
      undefined;

    return {
      key,
      lecturerId: target.lecturer.id,
      lecturerName: target.lecturer.fullName,
      courseId: target.course?.id,
      courseTitle: isYear
        ? target.lecturer.fullYearPackageTitle || `${target.lecturer.fullName} Complete Package`
        : target.course?.title || 'Video Course',
      moduleId: target.module?.id || target.lesson?.moduleId,
      moduleTitle: target.module
        ? `Unit ${String(target.module.moduleNumber).padStart(2, '0')} — ${target.module.title}`
        : undefined,
      lessonId: target.lesson?.id,
      lessonTitle: target.lesson
        ? `#${String(target.lesson.lessonNumber).padStart(2, '0')} ${target.lesson.title}`
        : undefined,
      scope: target.scope,
      price,
      validityDays: normalizedDays,
      payhereRaw: payhereRaw || undefined,
      thumbnailUrl: thumb,
    };
  };

  const handleToggleCart = (target: ExplorerTarget) => {
    const item = buildCartItem(target);
    if (isInLecturerVideoCart(item.key)) {
      removeFromLecturerVideoCart(item.key);
    } else {
      addToLecturerVideoCart(item);
    }
  };

  const handleDirectBuy = (target: ExplorerTarget) => {
    const item: LecturerVideoCartItem = {
      ...buildCartItem(target),
      addedAt: new Date().toISOString(),
    };
    setSelectedTeacherId(null);
    openLecturerCheckout([item], false);
  };

  const handleOpenTeacher = (teacher: LecturerProfile) => {
    const list = coursesByLecturer.get(teacher.id) || [];
    setSelectedTeacherId(teacher.id);
    setExpandedCourseId(list[0]?.id || null);
    setExpandedModuleIds({});
  };

  const activeTier: PackageTier = expiryStatus?.tier || 'free';
  const shouldRecommendPremium = isStudent && activeTier !== 'premium';

  return (
    <section
      className={`relative overflow-hidden overflow-x-clip py-16 sm:py-20 ${
        isSeasonal ? 'bg-[#04122B]' : 'bg-white'
      }`}
      id="packages"
    >
      <SeasonalSkyBackdrop phase={packagesSeason} variant="packages" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="relative text-center max-w-5xl mx-auto mb-10 space-y-3">
          {packagesSeason === 'christmas' && (
            <div className="hidden md:flex items-center justify-between pointer-events-none select-none max-w-4xl mx-auto -mb-2 px-4">
              <div className="w-20 shrink-0 rounded-2xl overflow-hidden bg-white/5 border border-amber-300/20 p-1">
                <CleanSeasonalPhoto
                  src={SEASONAL_ASSETS.christmasTree}
                  alt="Christmas Tree Left"
                  upscaleTargetWidth={360}
                  className="w-full h-auto object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.45)]"
                />
              </div>
              <div className="w-20 shrink-0 rounded-2xl overflow-hidden bg-white/5 border border-amber-300/20 p-1">
                <CleanSeasonalPhoto
                  src={SEASONAL_ASSETS.christmasTree}
                  alt="Christmas Tree Right"
                  upscaleTargetWidth={360}
                  className="w-full h-auto object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.45)]"
                />
              </div>
            </div>
          )}

          {packagesSeason === 'christmas' ? (
            <div className="inline-flex items-center gap-1.5 text-xs font-black tracking-wide text-white bg-linear-to-r from-[#B91C1C] to-[#065F46] px-4 py-1.5 rounded-lg border border-amber-300/40">
              <span aria-hidden="true">🎄</span>
              <span>නත්තල් විශේෂ වට්ටම් · Christmas Special Discounts</span>
            </div>
          ) : packagesSeason === 'new_year' ? (
            <div className="inline-flex items-center gap-1.5 text-xs font-black tracking-wide text-slate-950 bg-linear-to-r from-amber-300 via-yellow-300 to-amber-400 px-4 py-1.5 rounded-lg border border-amber-500/40">
              <span aria-hidden="true">✨</span>
              <span>2027 නව වසරේ විශේෂ වට්ටම් · 2027 Special Discounts</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-[#092B63]">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>සාධාරණ සහ සරල මිල ගණන් · 2-YEAR MAX VALIDITY</span>
            </div>
          )}

          <motion.h2
            initial={{ opacity: 0, x: -24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className={`text-3xl sm:text-4xl font-extrabold tracking-tight ${
              isSeasonal ? 'text-white' : 'text-[#092B63]'
            }`}
          >
            ඔබේ අවශ්‍යතාවයට ගැළපෙන හොඳම පැකේජය තෝරාගන්න
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, x: 24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.28, delay: 0.03, ease: [0.22, 1, 0.36, 1] }}
            className={`text-sm sm:text-base leading-relaxed max-w-3xl mx-auto ${
              isSeasonal ? 'text-blue-100' : 'text-slate-600'
            }`}
          >
            මුලින්ම නොමිලේ ආරම්භ කර, ඔබගේ ඉලක්කයට ගැළපෙන Silver (මාස 1), Gold (මාස 6) හෝ Premium (අවුරුදු 2) පැකේජය තෝරාගන්න.
          </motion.p>
        </div>

        {/* Logged-in Student Active Plan & Expiry Status Strip */}
        {isStudent && expiryStatus && (
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className={`mb-8 rounded-2xl border p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
              isSeasonal
                ? 'bg-white/12 border-white/25 text-white'
                : 'bg-slate-50 border-slate-200 text-slate-900'
            }`}
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold">
                <span className={isSeasonal ? 'text-amber-300' : 'text-[#092B63]'}>
                  ACTIVE PACKAGE: {activeTier.toUpperCase()}
                </span>
                {expiryStatus.isActivePaid && expiryStatus.expiresAt && (
                  <>
                    <span className="opacity-50">·</span>
                    <span className="tabular-nums inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Expires: {expiryStatus.expiresAt}</span>
                    </span>
                    <span className="opacity-50">·</span>
                    <span className="tabular-nums">
                      {expiryStatus.daysRemaining} days left
                    </span>
                  </>
                )}
              </div>
              <h3 className="text-sm sm:text-base font-black">
                {shouldRecommendPremium
                  ? `ඔබ දැනට සිටින්නේ ${activeTier.toUpperCase()} පැකේජයේය — අසීමිත විභාග සහ අවුරුදු 2ක ප්‍රවේශය සඳහා Premium වෙත Upgrade වන්න!`
                  : `ඔබගේ Premium (අවුරුදු 2) පැකේජය ${expiryStatus.expiresAt || ''} දක්වා සක්‍රියයි!`}
              </h3>
              {expiryStatus.isActivePaid && !expiryStatus.canRenewSameOrLower && expiryStatus.renewalUnlockDate && (
                <p className={`text-xs ${isSeasonal ? 'text-blue-100' : 'text-slate-600'}`}>
                  කාලය දීර්ඝ කිරීම (Renew) විවෘත වන්නේ කල් ඉකුත් වීමට දින 2කට පෙර ({expiryStatus.renewalUnlockDate}) සිටය. ඉහළ පැකේජයකට ඕනෑම වේලාවක Upgrade කළ හැක.
                </p>
              )}
            </div>

            {shouldRecommendPremium && (
              <button
                type="button"
                onClick={() => openPlanCheckout('premium')}
                className="checkout-card-interactive px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wide bg-amber-400 hover:bg-amber-300 text-slate-950 inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer shadow-md"
              >
                <TrendingUp className="w-4 h-4" />
                <span>BUY PREMIUM · 2 YEARS →</span>
              </button>
            )}
          </motion.div>
        )}

        {/* Dynamic Packages Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
          {packages.map((pkg, pkgIdx) => {
            const isPremium = pkg.tier === 'premium';
            const isFree = pkg.tier === 'free';
            const isGold = pkg.tier === 'gold';
            const isCurrentStudentPlan = isStudent && activeTier === pkg.tier;
            const elig = isStudent ? evaluateTargetPlanEligibility(currentUser, pkg.tier) : null;
            const isRecommendedUpgrade = isStudent && isPremium && activeTier !== 'premium';
            const hasDiscount =
              (pkg.discountPercentage && pkg.discountPercentage > 0) ||
              pkg.regularPrice > pkg.discountedPrice;

            const displayDuration = isPremium
              ? 'අවුරුදු 2 (2 Years)'
              : isFree
              ? 'නොමිලේ (Free Plan)'
              : pkg.durationText;

            const pkgGlow = isPremium
              ? 'rgba(251, 191, 36, 0.24)'
              : isGold
              ? 'rgba(217, 119, 6, 0.2)'
              : isFree
              ? 'rgba(100, 116, 139, 0.16)'
              : 'rgba(37, 99, 235, 0.18)';

            return (
              <motion.div
                key={pkg.tier}
                initial={{ opacity: 0, x: pkgIdx < 2 ? -26 : 26 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.05 }}
                transition={{
                  duration: 0.3,
                  delay: (pkgIdx % 2) * 0.04,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="flex flex-col"
              >
                <div
                  onMouseMove={handlePkgPointerMove}
                  style={{ '--pkg-glow': pkgGlow } as React.CSSProperties}
                  className={`relative h-full rounded-2xl p-4 sm:p-6 flex flex-col justify-between pkg-card-interactive ${
                    pkg.isPopular && packagesSeason === 'normal' ? 'mt-3 md:mt-0' : ''
                  } ${
                    isPremium
                      ? `overflow-hidden bg-[#092B63] bg-gradient-to-b from-[#092B63] to-[#0A1E3F] hover:from-[#0e3980] hover:to-[#0d2754] text-white shadow-xl ring-2 ${
                          isRecommendedUpgrade ? 'ring-amber-400 hover:ring-amber-300' : 'ring-[#C51D3A] hover:ring-amber-300'
                        } ring-offset-2 hover:shadow-[0_24px_44px_-12px_rgba(245,158,11,0.38)] lg:scale-[1.02]`
                      : isCurrentStudentPlan
                      ? 'bg-blue-50/85 hover:bg-blue-100/80 border-2 border-[#092B63] text-slate-900 shadow-md hover:shadow-xl'
                      : isFree
                      ? 'bg-slate-50 hover:bg-slate-100/95 border border-slate-200 text-slate-900 hover:border-slate-400 hover:shadow-xl'
                      : isGold
                      ? 'bg-white hover:bg-amber-50/90 border border-slate-200 text-slate-900 hover:border-amber-400 hover:shadow-[0_20px_38px_-12px_rgba(217,119,6,0.26)]'
                      : 'bg-white hover:bg-sky-50/90 border border-slate-200 text-slate-900 hover:border-blue-400 hover:shadow-[0_20px_38px_-12px_rgba(37,99,235,0.28)]'
                  }`}
                >
                  {isPremium && <SantaHoldingPremiumPresenter phase={packagesSeason} />}

                {/* Popular / Current Ribbon */}
                {isCurrentStudentPlan ? (
                  <div className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-emerald-700">
                    <UserCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      CURRENT PLAN
                      {expiryStatus?.expiresAt ? ` · EXP ${expiryStatus.expiresAt}` : ''}
                    </span>
                  </div>
                ) : isRecommendedUpgrade ? (
                  <div className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-300">
                    <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                    <span>RECOMMENDED UPGRADE · 2 YEARS</span>
                  </div>
                ) : (
                  pkg.isPopular &&
                  packagesSeason === 'normal' && (
                    <div className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-300">
                      <Flame className="w-3.5 h-3.5 shrink-0" />
                      <span>BEST VALUE · 2 YEARS</span>
                    </div>
                  )
                )}

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2 pt-0.5">
                    <span
                      className={`text-xs font-bold uppercase tracking-wider ${
                        isPremium ? 'text-amber-300' : 'text-slate-500'
                      }`}
                    >
                      {displayDuration}
                    </span>
                    <span
                      className={`text-[11px] font-extrabold px-2 py-0.5 rounded ${
                        isPremium
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-200 text-slate-800'
                      }`}
                    >
                      {isPremium ? '2 YEARS ACCESS' : pkg.badge}
                    </span>
                  </div>

                  <h3
                    className={`text-2xl font-black mb-1 ${
                      isPremium ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    {pkg.name}
                  </h3>
                  <p
                    className={`text-xs mb-4 ${
                      isPremium ? 'text-blue-200' : 'text-slate-500'
                    }`}
                  >
                    {isPremium ? 'කාලය: අවුරුදු 2ක් (දින 730) වලංගුයි' : pkg.subtitle}
                  </p>

                  {/* Pricing */}
                  <div className="mb-5">
                    {hasDiscount && (
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span
                          className={`text-xs line-through tabular-nums ${
                            isPremium ? 'text-slate-200' : 'text-slate-500'
                          }`}
                        >
                          රු. {pkg.regularPrice.toLocaleString()}
                        </span>
                        {pkg.discountPercentage ? (
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded ${
                              packagesSeason === 'christmas'
                                ? 'bg-[#C51D3A] text-white'
                                : packagesSeason === 'new_year'
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-rose-500 text-white'
                            }`}
                          >
                            {packagesSeason === 'christmas'
                              ? `🎄 Discount ${pkg.discountPercentage}% OFF`
                              : packagesSeason === 'new_year'
                              ? `✨ 2027 Discount ${pkg.discountPercentage}% OFF`
                              : `${pkg.discountPercentage}% OFF`}
                          </span>
                        ) : null}
                      </div>
                    )}
                    <div className="flex items-baseline">
                      <span
                        className={`text-3xl sm:text-4xl font-black tabular-nums ${
                          isPremium
                            ? 'text-white'
                            : isFree
                            ? 'text-slate-900'
                            : 'text-[#092B63]'
                        }`}
                      >
                        රු. {pkg.discountedPrice.toLocaleString()}
                      </span>
                      <span
                        className={`text-xs font-semibold ml-1.5 ${
                          isPremium ? 'text-amber-300' : 'text-slate-500'
                        }`}
                      >
                        / {displayDuration}
                      </span>
                    </div>
                  </div>

                  {/* Limits Card */}
                  <div
                    className={`p-3 rounded-xl mb-4 text-[11px] space-y-1.5 tabular-nums ${
                      isPremium ? 'bg-white/10 text-blue-100' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    <div className="flex flex-wrap justify-between gap-1.5">
                      <span>දිනකට ප්‍රශ්න:</span>
                      <strong className="font-bold">
                        {pkg.dailyQuestionsLimit < 0 || pkg.dailyQuestionsLimit >= 9999
                          ? 'Unlimited'
                          : `${pkg.dailyQuestionsLimit} බැගින්`}
                      </strong>
                    </div>
                    <div className="flex flex-wrap justify-between gap-1.5">
                      <span>UBT විභාග:</span>
                      <strong className="font-bold">
                        {pkg.dailyUbtExamsLimit < 0 || pkg.dailyUbtExamsLimit >= 9999
                          ? 'Unlimited'
                          : `${pkg.dailyUbtExamsLimit}ක් / දිනකට`}
                      </strong>
                    </div>
                    <div className="flex flex-wrap justify-between gap-1.5">
                      <span>Dictionary සෙවුම්:</span>
                      <strong className="font-bold">
                        {pkg.dailyDictionarySearchesLimit < 0 ||
                        pkg.dailyDictionarySearchesLimit >= 9999
                          ? 'Unlimited'
                          : `${pkg.dailyDictionarySearchesLimit}ක්`}
                      </strong>
                    </div>
                    <div className="flex flex-wrap justify-between gap-1.5">
                      <span>Audio සෙවුම්:</span>
                      <strong className="font-bold">
                        {(() => {
                          const audioLim =
                            pkg.dailyAudioSearchesLimit ??
                            (isFree ? 10 : pkg.tier === 'silver' ? 30 : 9999);
                          return audioLim < 0 || audioLim >= 9999
                            ? 'Unlimited'
                            : `${audioLim}ක් / දිනකට`;
                        })()}
                      </strong>
                    </div>
                    <div className="flex flex-wrap justify-between gap-1.5">
                      <span>මුල සිට කොරියානු පාඩම්:</span>
                      <strong className="font-bold">
                        {isFree ? 'පැය 24කට 1 පාඩමක්' : 'Unlimited (ලොක් නොවේ)'}
                      </strong>
                    </div>
                  </div>

                  {/* Features */}
                  <div
                    className={`space-y-2.5 text-xs pt-3 border-t ${
                      isPremium
                        ? 'text-slate-100 border-white/15'
                        : 'text-slate-700 border-slate-200'
                    }`}
                  >
                    {pkg.features.map((feat, idx) => (
                      <div key={idx} className="flex items-start gap-2">
                        <Check
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            isPremium ? 'text-emerald-400' : 'text-emerald-600'
                          }`}
                        />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* CTA Button respecting 2-Day Renewal Window */}
                {isFree ? (
                  isStudent ? (
                    <button
                      type="button"
                      onClick={() => setActiveView('dashboard')}
                      className="mt-7 w-full py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      Dashboard වෙත යන්න
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveView('register')}
                      className="mt-7 w-full py-2.5 px-4 rounded-xl text-xs font-bold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 hover:border-slate-400 transition-colors shadow-2xs cursor-pointer"
                    >
                      නොමිලේ ගිණුම සාදන්න
                    </button>
                  )
                ) : elig && !elig.allowed ? (
                  <div className="mt-7 space-y-1.5">
                    <button
                      type="button"
                      disabled
                      className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold cursor-not-allowed flex items-center justify-center gap-1.5 border ${
                        isPremium
                          ? 'bg-white/10 text-blue-100 border-white/20'
                          : 'bg-slate-100 text-slate-500 border-slate-200'
                      }`}
                    >
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span className="tabular-nums">
                        {isCurrentStudentPlan
                          ? `Renew opens ${elig.renewalUnlockDate || ''}`
                          : 'Active Higher Package'}
                      </span>
                    </button>
                    <p
                      className={`text-[10px] text-center tabular-nums ${
                        isPremium ? 'text-blue-200' : 'text-slate-500'
                      }`}
                    >
                      කල් ඉකුත් වීමට දින 2කට පෙර ({elig.renewalUnlockDate}) දීර්ඝ කළ හැක
                    </p>
                  </div>
                ) : isPremium ? (
                  <button
                    type="button"
                    onClick={() => openPlanCheckout('premium')}
                    className="mt-7 w-full py-3 px-4 rounded-xl text-xs font-black uppercase tracking-wider text-slate-950 bg-amber-400 hover:bg-amber-300 shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Star className="w-4 h-4 fill-slate-950" />
                    <span>
                      {isCurrentStudentPlan
                        ? 'Renew Premium (2 Years)'
                        : isRecommendedUpgrade
                        ? 'BUY NOW · Upgrade to Premium'
                        : 'Premium (2 Years) ලබාගන්න'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openPlanCheckout(pkg.tier as CheckoutPackageSelection)}
                    className="mt-7 w-full py-2.5 px-4 rounded-xl text-xs font-bold text-[#092B63] bg-blue-50 border border-blue-200 hover:bg-blue-100 transition-colors shadow-2xs cursor-pointer"
                  >
                    {isCurrentStudentPlan
                      ? `Renew ${pkg.name} Now →`
                      : elig?.isUpgrade
                      ? `BUY NOW · Upgrade to ${pkg.name} →`
                      : `${pkg.name} ලබාගන්න →`}
                  </button>
                )}
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Dedicated Separate Paid Add-on: Platform Video Course */}
        <motion.div
          initial={{ opacity: 0, x: -24 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.05 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="mt-10 rounded-3xl bg-[#092B63] bg-linear-to-r from-[#092B63] via-[#0f387d] to-[#0A1E3F] text-white p-4 sm:p-8 shadow-xl border border-blue-900/60"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="inline-flex items-center gap-1.5 text-amber-300 uppercase tracking-wider font-black">
                  <Film className="w-3.5 h-3.5" />
                  <span>SPECIAL VIDEO ADD-ON</span>
                </span>
                <span className="text-white/40">·</span>
                <span className="text-emerald-300">සම්පූර්ණ වීඩියෝ පාඨමාලාව (2 Years)</span>
              </div>

              <h3 className="text-xl sm:text-3xl font-black tracking-tight">
                සම්පූර්ණ වීඩියෝ පාඨමාලා පැකේජය —{' '}
                <span className="text-amber-300 tabular-nums">
                  රු. {VIDEO_COURSE_PRICES.premium.toLocaleString()} සිට!
                </span>
              </h3>

              <p className="text-xs sm:text-sm text-blue-100 leading-relaxed max-w-3xl">
                කොරියානු භාෂාව මුල සිට අගට පිළිවෙළින් ඉගෙන ගැනීමට වෙනම ලබා දෙන විශේෂ වීඩියෝ පාඨමාලා පැකේජයකි.
                <strong className="text-amber-200">
                  {' '}
                  Silver, Gold හෝ Premium පැකේජ ලබාගත් සිසුන්ද මෙම පාඨමාලාව වෙනම මිලදී ගත යුතුය.
                </strong>
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 tabular-nums">
                <div className="rounded-xl bg-white/10 border border-white/15 p-3">
                  <div className="text-[11px] text-blue-200 font-bold">Free සිසුන්ට</div>
                  <div className="text-base sm:text-lg font-black text-white">
                    රු. {VIDEO_COURSE_PRICES.free.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl bg-white/10 border border-white/15 p-3">
                  <div className="text-[11px] text-blue-200 font-bold">Silver සිසුන්ට</div>
                  <div className="text-base sm:text-lg font-black text-white">
                    රු. {VIDEO_COURSE_PRICES.silver.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl bg-white/10 border border-white/15 p-3">
                  <div className="text-[11px] text-blue-200 font-bold">Gold සිසුන්ට</div>
                  <div className="text-base sm:text-lg font-black text-white">
                    රු. {VIDEO_COURSE_PRICES.gold.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl bg-amber-400/20 border border-amber-300/60 p-3">
                  <div className="text-[11px] text-amber-200 font-extrabold">Premium සිසුන්ට</div>
                  <div className="text-base sm:text-lg font-black text-amber-300">
                    රු. {VIDEO_COURSE_PRICES.premium.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>

            <div className="w-full lg:w-72 shrink-0 bg-white/10 border border-white/15 rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="space-y-1.5 text-xs text-blue-100">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>මුල සිට අගට සම්පූර්ණ වීඩියෝ</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>අවුරුදු 2ක් (730 Days) වලංගු ප්‍රවේශය</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>ඔබේ Dashboard තුළම නරඹන්න</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openPlanCheckout('video_course')}
                className="w-full py-3 px-4 rounded-xl text-xs font-black text-slate-950 bg-amber-400 hover:bg-amber-300 shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Video className="w-4 h-4" />
                <span>වීඩියෝ පැකේජය ගන්න →</span>
              </button>
            </div>
          </div>
        </motion.div>

        {/* Expert Teachers & Lecturer Video Courses Showcase */}
        {publishedTeachers.length > 0 && (
          <div id="teachers" className="mt-14 pt-12 border-t border-slate-200/80">
            <motion.div
              initial={{ opacity: 0, x: -24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8"
            >
              <div className="space-y-1.5">
                <div
                  className={`text-xs font-black uppercase tracking-wider inline-flex items-center gap-1.5 ${
                    isSeasonal ? 'text-amber-300' : 'text-emerald-700'
                  }`}
                >
                  <GraduationCap className="w-4 h-4" />
                  <span>TEACHER VIDEO COURSES & STUDY PACKS</span>
                </div>
                <h3
                  className={`text-2xl sm:text-3xl font-black tracking-tight ${
                    isSeasonal ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  ප්‍රවීණ ගුරුවරුන්ගේ වීඩියෝ පාඨමාලා සහ පාඩම්
                </h3>
                <p className={`text-xs sm:text-sm ${isSeasonal ? 'text-blue-100' : 'text-slate-600'}`}>
                  ගුරුවරයෙකු මත ක්ලික් කර සම්පූර්ණ පැකේජ, තනි පාඩම් (Modules) හෝ තනි වීඩියෝ ලෙසන්ස් Cart එකට එක් කර මිලදී ගන්න.
                </p>
              </div>

              {lecturerVideoCart.length > 0 && (
                <button
                  type="button"
                  onClick={() => openLecturerCheckout(lecturerVideoCart, true)}
                  className="checkout-card-interactive px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-2 shrink-0 cursor-pointer shadow-md tabular-nums"
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>
                    Video Cart ({lecturerVideoCart.length}) · {formatLkrCurrency(cartTotalAmount)} →
                  </span>
                </button>
              )}
            </motion.div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {publishedTeachers.map((teacher, tIdx) => {
                const tCourses = coursesByLecturer.get(teacher.id) || [];
                const totalLessons = tCourses.reduce((acc, c) => acc + (c.lessons?.length || 0), 0);
                const photo = getSafeMediaImageUrl(teacher.photoUrl);
                const startingPrice = tCourses.reduce((min, c) => {
                  const p = Number(c.packagePrice || 0);
                  return p > 0 && (min === 0 || p < min) ? p : min;
                }, 0);

                const colPos = tIdx % 3;
                const slideInitial =
                  colPos === 0 ? { opacity: 0, x: -24 } : colPos === 2 ? { opacity: 0, x: 24 } : { opacity: 0, y: 16 };

                return (
                  <motion.div
                    key={teacher.id}
                    initial={slideInitial}
                    whileInView={{ opacity: 1, x: 0, y: 0 }}
                    viewport={{ once: true, amount: 0.05 }}
                    transition={{
                      duration: 0.28,
                      delay: colPos * 0.035,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenTeacher(teacher)}
                      className={`group h-full w-full text-left rounded-2xl border p-5 flex flex-col justify-between gap-4 checkout-card-interactive cursor-pointer ${
                        isSeasonal
                          ? 'bg-white text-slate-900 border-white/20 shadow-lg'
                          : 'bg-white text-slate-900 border-slate-200 hover:border-[#092B63] hover:shadow-lg'
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        {photo ? (
                          <img
                            src={photo}
                            alt={teacher.fullName}
                            className="w-16 h-16 rounded-2xl object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-2xl bg-[#092B63] text-white font-black text-lg flex items-center justify-center shrink-0">
                            {getNameInitials(teacher.fullName)}
                          </div>
                        )}

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="text-[11px] font-extrabold text-emerald-700 uppercase tracking-wide">
                            {teacher.batchYear ? `Batch ${teacher.batchYear}` : 'Verified Lecturer'}
                          </div>
                          <h4 className="text-base font-black text-slate-900 truncate group-hover:text-[#092B63] transition-colors">
                            {teacher.fullName}
                          </h4>
                          <p className="text-xs text-slate-600 line-clamp-2">
                            {teacher.subject || teacher.qualification || teacher.bio || 'EPS-TOPIK Korean Instructor'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
                        <div className="text-slate-600 font-semibold tabular-nums">
                          <span>{tCourses.length} Courses</span>
                          <span className="mx-1.5 text-slate-300">·</span>
                          <span>{totalLessons} Lessons</span>
                          {startingPrice > 0 && (
                            <>
                              <span className="mx-1.5 text-slate-300">·</span>
                              <span className="font-black text-[#092B63]">
                                From {formatLkrCurrency(startingPrice)}
                              </span>
                            </>
                          )}
                        </div>
                        <span className="inline-flex items-center gap-1 font-black text-[#092B63] group-hover:translate-x-0.5 transition-transform whitespace-nowrap">
                          <span>Explore</span>
                          <ChevronRight className="w-4 h-4" />
                        </span>
                      </div>
                    </button>
                  </motion.div>
                );
              })}
            </div>
          </div>
        )}

        {/* Payment Note */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.05 }}
          transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
          className={`mt-10 rounded-xl p-5 text-center max-w-3xl mx-auto text-xs space-y-1 border ${
            isSeasonal
              ? 'bg-white/10 border-white/15 text-blue-100'
              : 'bg-slate-50 border-slate-200 text-slate-600'
          }`}
        >
          <p className={`font-bold ${isSeasonal ? 'text-white' : 'text-slate-800'}`}>
            💡 පැකේජ ලබා ගැනීමේ පියවර:
          </p>
          <p>
            {[
              paymentMethodsVisibility.payhere
                ? 'PayHere (Visa / MasterCard / FriMi / Genie / Google Pay) හරහා ක්ෂණිකව'
                : null,
              paymentMethodsVisibility.bank && paymentMethodsVisibility.qr
                ? 'Bank Transfer හෝ LankaQR මගින් මුදල් ගෙවා ස්ලිප් පත Upload කරන්න'
                : paymentMethodsVisibility.bank
                ? 'Bank Transfer මගින් මුදල් ගෙවා ස්ලිප් පත Upload කරන්න'
                : paymentMethodsVisibility.qr
                ? 'LankaQR මගින් මුදල් ගෙවා ස්ලිප් පත Upload කරන්න'
                : null,
            ]
              .filter(Boolean)
              .join(' හෝ ') + '.'}
          </p>
        </motion.div>
      </div>

      {/* Interactive Teacher Course & Lesson Explorer Modal */}
      {selectedTeacher && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedTeacher.fullName} Courses`}
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden checkout-panel-enter">
            {/* Modal Header */}
            <div className="bg-[#092B63] text-white px-5 py-4 flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                {getSafeMediaImageUrl(selectedTeacher.photoUrl) ? (
                  <img
                    src={getSafeMediaImageUrl(selectedTeacher.photoUrl)!}
                    alt={selectedTeacher.fullName}
                    className="w-12 h-12 rounded-xl object-cover border border-white/25 shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-white/15 text-white font-black flex items-center justify-center shrink-0">
                    {getNameInitials(selectedTeacher.fullName)}
                  </div>
                )}
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-black truncate">
                    {selectedTeacher.fullName}
                  </h3>
                  <p className="text-xs text-blue-200 truncate">
                    {selectedTeacher.subject || selectedTeacher.qualification || 'EPS-TOPIK Korean Course Library'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {lecturerVideoCart.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTeacherId(null);
                      openLecturerCheckout(lecturerVideoCart, true);
                    }}
                    className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer tabular-nums"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span>Cart ({lecturerVideoCart.length})</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedTeacherId(null)}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-slate-50">
              {/* Complete Year Package Offer if configured */}
              {Number(selectedTeacher.fullYearPackagePrice || 0) > 0 && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-[11px] font-black text-amber-800 uppercase tracking-wider flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5" />
                      <span>COMPLETE TEACHER YEAR PACKAGE</span>
                    </div>
                    <h4 className="text-base font-black text-slate-900">
                      {selectedTeacher.fullYearPackageTitle ||
                        `${selectedTeacher.fullName} Complete Course Bundle`}
                    </h4>
                    <div className="text-xs text-slate-600 flex flex-wrap items-center gap-2 tabular-nums">
                      <span>Valid: {formatTeacherValidity(selectedTeacher.fullYearPackageValidityDays)}</span>
                      <span>·</span>
                      <strong className="text-slate-900 text-sm">
                        {formatLkrCurrency(Number(selectedTeacher.fullYearPackagePrice || 0))}
                      </strong>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        handleToggleCart({ lecturer: selectedTeacher, scope: 'year_package' })
                      }
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        isInLecturerVideoCart(`year_${selectedTeacher.id}`)
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                          : 'bg-white border-slate-300 text-slate-800 hover:border-slate-400'
                      }`}
                    >
                      {isInLecturerVideoCart(`year_${selectedTeacher.id}`)
                        ? 'In Cart ✓'
                        : 'Add to Cart'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleDirectBuy({ lecturer: selectedTeacher, scope: 'year_package' })
                      }
                      className="px-4 py-2 rounded-xl text-xs font-black bg-[#092B63] hover:bg-[#164B9B] text-white cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <span>Buy Now</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Individual Courses, Modules & Lessons */}
              {selectedTeacherCourses.length === 0 ? (
                <div className="text-center py-10 bg-white rounded-2xl border border-slate-200 text-sm text-slate-500">
                  මෙම ගුරුවරයාගේ පාඨමාලා ඉක්මනින් ප්‍රකාශයට පත් කෙරේ.
                </div>
              ) : (
                <div className="space-y-4">
                  {selectedTeacherCourses.map((course) => {
                    const isExpanded = expandedCourseId === course.id;
                    const courseUnlocked =
                      course.isFree ||
                      hasLecturerItemAccess(course.id, undefined, selectedTeacher.id);
                    const courseCartKey = `course_${course.id}`;
                    const courseInCart = isInLecturerVideoCart(courseCartKey);
                    const modules = course.modules || [];

                    return (
                      <div
                        key={course.id}
                        className="rounded-2xl border border-slate-200 bg-white overflow-hidden"
                      >
                        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedCourseId((prev) =>
                                prev === course.id ? null : course.id
                              )
                            }
                            className="flex items-start gap-3 text-left flex-1 min-w-0 cursor-pointer"
                          >
                            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#092B63] flex items-center justify-center shrink-0">
                              <BookOpen className="w-5 h-5" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <h4 className="text-sm sm:text-base font-black text-slate-900 truncate">
                                  {course.title}
                                </h4>
                                <ChevronDown
                                  className={`w-4 h-4 text-slate-400 transition-transform shrink-0 ${
                                    isExpanded ? 'rotate-180' : ''
                                  }`}
                                />
                              </div>
                              <div className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-x-2 tabular-nums">
                                <span>{modules.length} Modules</span>
                                <span>·</span>
                                <span>{course.lessons?.length || 0} Lessons</span>
                                <span>·</span>
                                <span>Valid: {formatTeacherValidity(course.validityDays)}</span>
                              </div>
                            </div>
                          </button>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {course.isFree ? (
                              <span className="text-xs font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
                                Free Preview Course
                              </span>
                            ) : courseUnlocked ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedTeacherId(null);
                                  setActiveView('videos');
                                }}
                                className="px-4 py-2 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                              >
                                Unlocked ✓ · Watch Videos
                              </button>
                            ) : (
                              <>
                                <span className="text-sm font-black text-[#092B63] tabular-nums mr-1">
                                  {formatLkrCurrency(Number(course.packagePrice || 0))}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleCart({
                                      lecturer: selectedTeacher,
                                      course,
                                      scope: 'full_package',
                                    })
                                  }
                                  className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                                    courseInCart
                                      ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                                      : 'bg-slate-50 border-slate-300 text-slate-800 hover:bg-slate-100'
                                  }`}
                                >
                                  {courseInCart ? 'In Cart ✓' : '+ Cart'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDirectBuy({
                                      lecturer: selectedTeacher,
                                      course,
                                      scope: 'full_package',
                                    })
                                  }
                                  className="px-4 py-2 rounded-xl text-xs font-black bg-[#092B63] hover:bg-[#164B9B] text-white cursor-pointer"
                                >
                                  Buy Course
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Expanded Modules & Individual Lessons */}
                        {isExpanded && (
                          <div className="border-t border-slate-100 bg-slate-50/70 p-4 space-y-3">
                            {modules.length > 0 ? (
                              modules.map((mod) => {
                                const modLessons = (course.lessons || []).filter(
                                  (l) => l.moduleId === mod.id
                                );
                                const modOpen = Boolean(expandedModuleIds[mod.id]);
                                const modUnlocked =
                                  courseUnlocked ||
                                  mod.isFree ||
                                  hasLecturerItemAccess(
                                    course.id,
                                    undefined,
                                    selectedTeacher.id,
                                    mod.id
                                  );
                                const modKey = `mod_${course.id}_${mod.id}`;
                                const modInCart = isInLecturerVideoCart(modKey);

                                return (
                                  <div
                                    key={mod.id}
                                    className="rounded-xl border border-slate-200 bg-white overflow-hidden"
                                  >
                                    <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExpandedModuleIds((prev) => ({
                                            ...prev,
                                            [mod.id]: !prev[mod.id],
                                          }))
                                        }
                                        className="flex items-center gap-2.5 text-left flex-1 min-w-0 cursor-pointer"
                                      >
                                        <Layers className="w-4 h-4 text-indigo-600 shrink-0" />
                                        <div className="min-w-0">
                                          <div className="text-xs font-black text-slate-900 truncate">
                                            Unit {String(mod.moduleNumber).padStart(2, '0')} —{' '}
                                            {mod.title}
                                          </div>
                                          <div className="text-[11px] text-slate-500 tabular-nums">
                                            {modLessons.length} Lessons ·{' '}
                                            {formatTeacherValidity(
                                              resolveEffectiveValidityDays(
                                                mod.validityDays,
                                                course.validityDays
                                              )
                                            )}
                                          </div>
                                        </div>
                                      </button>

                                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                                        {mod.isFree || course.isFree ? (
                                          <span className="text-[11px] font-bold text-emerald-700">
                                            Free Module
                                          </span>
                                        ) : modUnlocked ? (
                                          <span className="text-[11px] font-bold text-emerald-700">
                                            Unlocked ✓
                                          </span>
                                        ) : Number(mod.price || 0) > 0 ? (
                                          <>
                                            <span className="text-xs font-black text-[#092B63] tabular-nums">
                                              {formatLkrCurrency(Number(mod.price || 0))}
                                            </span>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleToggleCart({
                                                  lecturer: selectedTeacher,
                                                  course,
                                                  module: mod,
                                                  scope: 'module_package',
                                                })
                                              }
                                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                                modInCart
                                                  ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                                                  : 'bg-slate-50 border-slate-300 text-slate-700'
                                              }`}
                                            >
                                              {modInCart ? 'In Cart ✓' : '+ Cart'}
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleDirectBuy({
                                                  lecturer: selectedTeacher,
                                                  course,
                                                  module: mod,
                                                  scope: 'module_package',
                                                })
                                              }
                                              className="px-3 py-1.5 rounded-lg text-[11px] font-black bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                                            >
                                              Buy Unit
                                            </button>
                                          </>
                                        ) : null}
                                      </div>
                                    </div>

                                    {modOpen && modLessons.length > 0 && (
                                      <div className="border-t border-slate-100 divide-y divide-slate-100 bg-slate-50/50">
                                        {modLessons.map((lesson) => {
                                          const lessonUnlocked =
                                            modUnlocked ||
                                            lesson.isFreePreview ||
                                            hasLecturerItemAccess(
                                              course.id,
                                              lesson.id,
                                              selectedTeacher.id,
                                              mod.id
                                            );
                                          const lessonKey = `lesson_${course.id}_${lesson.id}`;
                                          const lessonInCart = isInLecturerVideoCart(lessonKey);

                                          return (
                                            <div
                                              key={lesson.id}
                                              className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                                            >
                                              <div className="flex items-center gap-2 min-w-0">
                                                <Play className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                                <span className="font-bold text-slate-800 truncate">
                                                  #{String(lesson.lessonNumber).padStart(2, '0')}{' '}
                                                  {lesson.title}
                                                </span>
                                                <span className="text-[11px] text-slate-500 shrink-0 tabular-nums">
                                                  <Clock className="w-3 h-3 inline mr-0.5" />
                                                  {lesson.durationText || 'Video'}
                                                </span>
                                              </div>

                                              <div className="flex items-center gap-2 shrink-0">
                                                {lesson.isFreePreview || mod.isFree || course.isFree ? (
                                                  <span className="text-[11px] font-bold text-emerald-700">
                                                    Free Preview
                                                  </span>
                                                ) : lessonUnlocked ? (
                                                  <span className="text-[11px] font-bold text-emerald-700">
                                                    Unlocked ✓
                                                  </span>
                                                ) : (
                                                  <>
                                                    <span className="font-black text-slate-900 tabular-nums">
                                                      {formatLkrCurrency(Number(lesson.price || 0))}
                                                    </span>
                                                    <button
                                                      type="button"
                                                      onClick={() =>
                                                        handleToggleCart({
                                                          lecturer: selectedTeacher,
                                                          course,
                                                          module: mod,
                                                          lesson,
                                                          scope: 'single_lesson',
                                                        })
                                                      }
                                                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                                        lessonInCart
                                                          ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                                                          : 'bg-white border-slate-300 text-slate-700'
                                                      }`}
                                                    >
                                                      {lessonInCart ? 'In Cart ✓' : '+ Cart'}
                                                    </button>
                                                    <button
                                                      type="button"
                                                      onClick={() =>
                                                        handleDirectBuy({
                                                          lecturer: selectedTeacher,
                                                          course,
                                                          module: mod,
                                                          lesson,
                                                          scope: 'single_lesson',
                                                        })
                                                      }
                                                      className="px-2.5 py-1 rounded-lg text-[11px] font-black bg-[#092B63] hover:bg-[#164B9B] text-white cursor-pointer"
                                                    >
                                                      Buy
                                                    </button>
                                                  </>
                                                )}
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                );
                              })
                            ) : (
                              <div className="space-y-2">
                                {(course.lessons || []).map((lesson) => {
                                  const lessonUnlocked =
                                    courseUnlocked ||
                                    lesson.isFreePreview ||
                                    hasLecturerItemAccess(
                                      course.id,
                                      lesson.id,
                                      selectedTeacher.id
                                    );
                                  const lessonKey = `lesson_${course.id}_${lesson.id}`;
                                  const lessonInCart = isInLecturerVideoCart(lessonKey);

                                  return (
                                    <div
                                      key={lesson.id}
                                      className="p-3 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                                    >
                                      <div className="flex items-center gap-2 min-w-0">
                                        <Play className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                        <span className="font-bold text-slate-800 truncate">
                                          #{String(lesson.lessonNumber).padStart(2, '0')}{' '}
                                          {lesson.title}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-2 shrink-0">
                                        {lesson.isFreePreview || course.isFree ? (
                                          <span className="text-[11px] font-bold text-emerald-700">
                                            Free Preview
                                          </span>
                                        ) : lessonUnlocked ? (
                                          <span className="text-[11px] font-bold text-emerald-700">
                                            Unlocked ✓
                                          </span>
                                        ) : (
                                          <>
                                            <span className="font-black text-slate-900 tabular-nums">
                                              {formatLkrCurrency(Number(lesson.price || 0))}
                                            </span>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleToggleCart({
                                                  lecturer: selectedTeacher,
                                                  course,
                                                  lesson,
                                                  scope: 'single_lesson',
                                                })
                                              }
                                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                                lessonInCart
                                                  ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                                                  : 'bg-slate-50 border-slate-300 text-slate-700'
                                              }`}
                                            >
                                              {lessonInCart ? 'In Cart ✓' : '+ Cart'}
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleDirectBuy({
                                                  lecturer: selectedTeacher,
                                                  course,
                                                  lesson,
                                                  scope: 'single_lesson',
                                                })
                                              }
                                              className="px-2.5 py-1 rounded-lg text-[11px] font-black bg-[#092B63] hover:bg-[#164B9B] text-white cursor-pointer"
                                            >
                                              Buy
                                            </button>
                                          </>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
