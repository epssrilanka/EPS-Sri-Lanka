import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  LecturerCourseModule,
  LecturerCoursePackage,
  LecturerLessonItem,
  LecturerProfile,
  LecturerPurchaseScope,
  LecturerVideoCartItem,
} from '../types';
import {
  computeSingleLessonsTotal,
  formatLkrCurrency,
  formatValidityShortLabel,
  formatValiditySinhalaLabel,
  getNameInitials,
  getRemainingCountdownParts,
  getSafeMediaImageUrl,
  getSaleExpiryStatus,
  getYouTubeThumbnailUrl,
  resolveEffectiveValidityDays,
} from '../utils/lecturerUtils';
import {
  parsePayHereLinkOrCode,
  PENDING_PAYHERE_SESSION_KEY,
  PendingPayHereCheckoutContext,
  setPendingPayHereIntentCookie,
} from '../utils/payhereUtils';
import { openSafeExternalLink } from '../utils/imageUtils';
import { ProtectedVlcNextLessonInfo, ProtectedVlcYouTubePlayer } from './ProtectedVlcYouTubePlayer';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Building,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  ExternalLink,
  FileText,
  Filter,
  Gift,
  GraduationCap,
  Layers,
  Lock,
  LogIn,
  PlayCircle,
  QrCode,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  Video,
  Wallet,
  X,
} from 'lucide-react';

interface LecturerVideoCoursesSectionProps {
  variant?: 'home' | 'full';
}

type MarketplaceViewMode = 'teachers' | 'teacher_profile' | 'course_detail';

interface CheckoutTarget {
  lecturer: LecturerProfile;
  course?: LecturerCoursePackage;
  module?: LecturerCourseModule;
  lesson?: LecturerLessonItem;
  scope: LecturerPurchaseScope;
}

interface UnifiedCheckoutState {
  isFromCart: boolean;
  items: LecturerVideoCartItem[];
}

const CARD_BACKGROUNDS = [
  'bg-gradient-to-br from-amber-100 via-amber-50 to-orange-100',
  'bg-gradient-to-br from-rose-100 via-rose-50 to-pink-100',
  'bg-gradient-to-br from-indigo-100 via-blue-50 to-sky-100',
  'bg-gradient-to-br from-emerald-100 via-teal-50 to-cyan-100',
  'bg-gradient-to-br from-violet-100 via-purple-50 to-fuchsia-100',
  'bg-gradient-to-br from-sky-100 via-cyan-50 to-blue-100',
];

export const LecturerVideoCoursesSection: React.FC<LecturerVideoCoursesSectionProps> = ({
  variant = 'home',
}) => {
  const {
    lecturers,
    lecturerCourses,
    lecturerSales,
    lecturerPayoutSettings,
    lecturerLessonProgress,
    currentUser,
    bankAccounts,
    paymentQrMethods,
    paymentMethodsVisibility,
    hasLecturerItemAccess,
    getLecturerItemAccessStatus,
    submitLecturerCourseOrder,
    submitLecturerVideoCartOrders,
    lecturerVideoCart,
    addToLecturerVideoCart,
    removeFromLecturerVideoCart,
    clearLecturerVideoCart,
    isInLecturerVideoCart,
    saveLecturerLessonProgress,
    recordStudyActivity,
    login,
    registerStudent,
    openLecturerCheckout,
    setNotification,
  } = useApp();

  const [viewMode, setViewMode] = useState<MarketplaceViewMode>('teachers');
  const [selectedLecturerId, setSelectedLecturerId] = useState<string | null>(null);
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [profileTab, setProfileTab] = useState<'classes' | 'study_packs' | 'all'>('all');

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedYearFilter, setSelectedYearFilter] = useState('all');
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState('all');

  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const playerStageRef = useRef<HTMLDivElement | null>(null);
  const sectionTopRef = useRef<HTMLDivElement | null>(null);

  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [checkoutState, setCheckoutState] = useState<UnifiedCheckoutState | null>(null);
  const [payMethod, setPayMethod] = useState<'payhere' | 'bank' | 'qr'>('payhere');
  const [studentName, setStudentName] = useState(() => currentUser?.name || '');
  const [studentWhatsapp, setStudentWhatsapp] = useState(() => currentUser?.whatsapp || '');
  const [studentEmail, setStudentEmail] = useState(() => currentUser?.email || '');
  const [txId, setTxId] = useState('');
  const [slipFile, setSlipFile] = useState<File | null>(null);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [payhereOpenedUrl, setPayhereOpenedUrl] = useState<string | null>(null);

  // Mandatory Inline Account Gate inside Checkout Modal
  const [checkoutAuthTab, setCheckoutAuthTab] = useState<'register' | 'login'>('register');
  const [authLoginId, setAuthLoginId] = useState('');
  const [authLoginPw, setAuthLoginPw] = useState('');
  const [authRegName, setAuthRegName] = useState('');
  const [authRegNic, setAuthRegNic] = useState('');
  const [authRegWhatsapp, setAuthRegWhatsapp] = useState('');
  const [authRegEmail, setAuthRegEmail] = useState('');
  const [authGateBusy, setAuthGateBusy] = useState(false);
  const [authGateError, setAuthGateError] = useState('');

  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (currentUser && currentUser.role !== 'guest') {
      setStudentName((prev) => prev || currentUser.name || '');
      setStudentWhatsapp((prev) => prev || currentUser.whatsapp || '');
      setStudentEmail((prev) => prev || currentUser.email || '');
    }
  }, [currentUser]);

  const activeLecturers = useMemo(
    () =>
      lecturers.filter(
        (l) => l.isActive && l.approvalStatus === 'approved' && l.isPublished !== false
      ),
    [lecturers]
  );

  const activeLecturerMap = useMemo(() => {
    const map = new Map<string, LecturerProfile>();
    for (const l of activeLecturers) {
      map.set(l.id, l);
    }
    return map;
  }, [activeLecturers]);

  const activeCourses = useMemo(
    () => lecturerCourses.filter((c) => c.isActive && activeLecturerMap.has(c.lecturerId)),
    [activeLecturerMap, lecturerCourses]
  );

  const coursesByLecturer = useMemo(() => {
    const map = new Map<string, LecturerCoursePackage[]>();
    for (const c of activeCourses) {
      const list = map.get(c.lecturerId) || [];
      list.push(c);
      map.set(c.lecturerId, list);
    }
    return map;
  }, [activeCourses]);

  const availableYears = useMemo(() => {
    const set = new Set<string>();
    for (const l of activeLecturers) {
      if (l.batchYear?.trim()) set.add(l.batchYear.trim());
    }
    for (const c of activeCourses) {
      if (c.batchYear?.trim()) set.add(c.batchYear.trim());
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [activeCourses, activeLecturers]);

  const availableSubjects = useMemo(() => {
    const set = new Set<string>();
    for (const l of activeLecturers) {
      if (l.subject?.trim()) set.add(l.subject.trim());
    }
    for (const c of activeCourses) {
      if (c.subject?.trim()) set.add(c.subject.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [activeCourses, activeLecturers]);

  const filteredLecturers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeLecturers.filter((lec) => {
      const lecCourses = coursesByLecturer.get(lec.id) || [];
      const matchesName =
        !q ||
        lec.fullName.toLowerCase().includes(q) ||
        (lec.qualification || '').toLowerCase().includes(q) ||
        (lec.subject || '').toLowerCase().includes(q) ||
        lecCourses.some((c) => c.title.toLowerCase().includes(q));

      const matchesYear =
        selectedYearFilter === 'all' ||
        (lec.batchYear || '').trim() === selectedYearFilter ||
        lecCourses.some((c) => (c.batchYear || '').trim() === selectedYearFilter);

      const matchesSubject =
        selectedSubjectFilter === 'all' ||
        (lec.subject || '').trim() === selectedSubjectFilter ||
        lecCourses.some((c) => (c.subject || '').trim() === selectedSubjectFilter);

      return matchesName && matchesYear && matchesSubject;
    });
  }, [activeLecturers, coursesByLecturer, searchQuery, selectedSubjectFilter, selectedYearFilter]);

  const selectedLecturer = useMemo(
    () => (selectedLecturerId ? activeLecturerMap.get(selectedLecturerId) || null : null),
    [activeLecturerMap, selectedLecturerId]
  );

  const selectedCourse = useMemo(
    () => (selectedCourseId ? activeCourses.find((c) => c.id === selectedCourseId) || null : null),
    [activeCourses, selectedCourseId]
  );

  useEffect(() => {
    if (viewMode === 'teacher_profile' && !selectedLecturer) {
      setViewMode('teachers');
      setSelectedLecturerId(null);
    }
    if (viewMode === 'course_detail' && (!selectedCourse || !activeLecturerMap.has(selectedCourse.lecturerId))) {
      setViewMode(selectedLecturer ? 'teacher_profile' : 'teachers');
      setSelectedCourseId(null);
    }
  }, [activeLecturerMap, selectedCourse, selectedLecturer, viewMode]);

  const activeBanks = useMemo(() => bankAccounts.filter((b) => b.isActive), [bankAccounts]);
  const activeQrs = useMemo(() => paymentQrMethods.filter((q) => q.isActive), [paymentQrMethods]);

  const pendingSaleSet = useMemo(() => {
    const set = new Set<string>();
    if (!currentUser || currentUser.role === 'guest') return set;
    for (const s of lecturerSales) {
      if (s.status !== 'pending') continue;
      if (s.studentUserId && s.studentUserId !== currentUser.id) continue;
      if (s.purchaseScope === 'year_package') set.add(`year:${s.lecturerId}`);
      if (s.purchaseScope === 'full_package' && s.courseId) set.add(`course:${s.courseId}`);
      if (s.purchaseScope === 'module_package' && s.moduleId) set.add(`module:${s.moduleId}`);
      if (s.purchaseScope === 'single_lesson' && s.lessonId) set.add(`lesson:${s.lessonId}`);
    }
    return set;
  }, [currentUser, lecturerSales]);

  const isLoggedInStudent = Boolean(currentUser && currentUser.role === 'student');

  // Student's Purchased Course Packages (for Dashboard Grid + Structured Paid/Unpaid List inside each package)
  const studentPurchasedCourseCards = useMemo(() => {
    if (!isLoggedInStudent) return [];

    const cards: Array<{
      lecturer: LecturerProfile;
      course: LecturerCoursePackage;
      thumbUrl: string | null;
      courseAccess: ReturnType<typeof getLecturerItemAccessStatus>;
      activeModules: LecturerCourseModule[];
      orderedLessons: LecturerLessonItem[];
      unlockedLessonsCount: number;
      lockedLessonsCount: number;
    }> = [];

    for (const lec of activeLecturers) {
      const lecCourses = coursesByLecturer.get(lec.id) || [];
      for (const course of lecCourses) {
        if (course.isFree) continue; // Free courses belong inside teacher packages, not as paid purchases

        const activeLessons = [...course.lessons.filter((l) => l.isActive)].sort(
          (a, b) => a.lessonNumber - b.lessonNumber
        );
        const activeModules = [...(course.modules || []).filter((m) => m.isActive !== false)].sort(
          (a, b) => a.moduleNumber - b.moduleNumber
        );

        const courseAccess = getLecturerItemAccessStatus(course.id, undefined, lec.id, undefined, nowMs);
        const hasAnyUnitOwned = activeModules.some(
          (m) => !m.isFree && getLecturerItemAccessStatus(course.id, undefined, lec.id, m.id, nowMs).hasAccess
        );
        const hasAnyLessonOwned = activeLessons.some(
          (l) => !l.isFreePreview && getLecturerItemAccessStatus(course.id, l.id, lec.id, l.moduleId, nowMs).hasAccess
        );

        const hasHistoricalExpiredSale =
          Boolean(currentUser?.id) &&
          lecturerSales.some((s) => {
            if (s.status !== 'approved') return false;
            if (s.studentUserId && s.studentUserId !== currentUser?.id) return false;
            const matchesCourse =
              s.courseId === course.id ||
              (s.purchaseScope === 'year_package' && s.lecturerId === lec.id);
            if (!matchesCourse) return false;
            return getSaleExpiryStatus(s, nowMs).isExpired;
          });

        if (!courseAccess.hasAccess && !hasAnyUnitOwned && !hasAnyLessonOwned && !hasHistoricalExpiredSale) {
          continue;
        }

        // Order lessons cleanly grouped by Main Modules
        const assignedIds = new Set<string>();
        const orderedLessons: LecturerLessonItem[] = [];
        for (const mod of activeModules) {
          const modLessons = activeLessons.filter((l) => l.moduleId === mod.id);
          modLessons.forEach((l) => {
            assignedIds.add(l.id);
            orderedLessons.push(l);
          });
        }
        for (const l of activeLessons) {
          if (!assignedIds.has(l.id)) orderedLessons.push(l);
        }

        let unlockedLessonsCount = 0;
        let lockedLessonsCount = 0;
        for (const lesson of orderedLessons) {
          const mod = lesson.moduleId ? activeModules.find((m) => m.id === lesson.moduleId) : undefined;
          const isFreeItem = Boolean(course.isFree || mod?.isFree || lesson.isFreePreview);
          const lAccess = getLecturerItemAccessStatus(course.id, lesson.id, lec.id, lesson.moduleId, nowMs);
          if (isFreeItem || lAccess.hasAccess) unlockedLessonsCount++;
          else lockedLessonsCount++;
        }

        const thumbUrl =
          getSafeMediaImageUrl(course.thumbnailUrl) ||
          (orderedLessons[0] ? getYouTubeThumbnailUrl(orderedLessons[0].youtubeUrl) : null);

        cards.push({
          lecturer: lec,
          course,
          thumbUrl,
          courseAccess,
          activeModules,
          orderedLessons,
          unlockedLessonsCount,
          lockedLessonsCount,
        });
      }
    }
    return cards;
  }, [activeLecturers, coursesByLecturer, currentUser?.id, getLecturerItemAccessStatus, isLoggedInStudent, lecturerSales, nowMs]);

  // Lecturers still having Unpurchased Paid content (for Student Dashboard Course Store)
  const storeFilteredLecturers = useMemo(() => {
    if (!isLoggedInStudent) return filteredLecturers;
    return filteredLecturers.filter((lec) => {
      const lecCourses = coursesByLecturer.get(lec.id) || [];
      const yearStatus = getLecturerItemAccessStatus('', undefined, lec.id, undefined, nowMs);
      if (
        lec.fullYearPackageEnabled &&
        Number(lec.fullYearPackagePrice || 0) > 0 &&
        !yearStatus.hasAccess
      ) {
        return true;
      }
      return lecCourses.some((c) => {
        if (c.isFree) return false;
        const cAccess = getLecturerItemAccessStatus(c.id, undefined, lec.id, undefined, nowMs);
        return !cAccess.hasAccess;
      });
    });
  }, [coursesByLecturer, filteredLecturers, getLecturerItemAccessStatus, isLoggedInStudent, nowMs]);

  const scrollToTopOfSection = () => {
    sectionTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const openTeacherProfile = (lec: LecturerProfile) => {
    const lecCourses = coursesByLecturer.get(lec.id) || [];
    const hasClasses = lecCourses.some((c) => c.courseType === 'class');
    const hasPacks = lecCourses.some((c) => c.courseType !== 'class');
    setSelectedLecturerId(lec.id);
    setSelectedCourseId(null);
    setActiveLessonId(null);
    if (hasClasses && !hasPacks) {
      setProfileTab('classes');
    } else if (hasPacks && !hasClasses) {
      setProfileTab('study_packs');
    } else if (hasClasses && hasPacks) {
      setProfileTab('classes');
    } else {
      setProfileTab('all');
    }
    setViewMode('teacher_profile');
    scrollToTopOfSection();
  };

  const openCourseDetail = (course: LecturerCoursePackage, preferredLessonId?: string) => {
    setSelectedLecturerId(course.lecturerId);
    setSelectedCourseId(course.id);
    const activeLessons = [...course.lessons.filter((l) => l.isActive)].sort(
      (a, b) => a.lessonNumber - b.lessonNumber
    );
    const preferredValid =
      preferredLessonId &&
      activeLessons.some(
        (l) =>
          l.id === preferredLessonId &&
          (Boolean(course.isFree) ||
            Boolean(l.isFreePreview) ||
            hasLecturerItemAccess(course.id, l.id, course.lecturerId, l.moduleId))
      );
    const firstUnlocked = preferredValid
      ? preferredLessonId!
      : activeLessons.find(
          (l) =>
            Boolean(course.isFree) ||
            Boolean(l.isFreePreview) ||
            hasLecturerItemAccess(course.id, l.id, course.lecturerId, l.moduleId)
        )?.id || null;
    setActiveLessonId(firstUnlocked);
    setViewMode('course_detail');
    scrollToTopOfSection();
  };

  const buildCartItemKey = (target: CheckoutTarget): string => {
    if (target.scope === 'year_package') return `year:${target.lecturer.id}`;
    if (target.scope === 'module_package' && target.module) return `module:${target.module.id}`;
    if (target.scope === 'single_lesson' && target.lesson) return `lesson:${target.lesson.id}`;
    return `course:${target.course?.id || target.lecturer.id}`;
  };

  const targetToCartItem = (target: CheckoutTarget): LecturerVideoCartItem => {
    const scope = target.scope;
    const isYear = scope === 'year_package';
    const isMod = scope === 'module_package' && Boolean(target.module);
    const isSingle = scope === 'single_lesson' && Boolean(target.lesson);
    const price = isYear
      ? Number(target.lecturer.fullYearPackagePrice || 0)
      : isMod
      ? Number(target.module?.price || 0)
      : isSingle
      ? Number(target.lesson?.price || 0)
      : Number(target.course?.packagePrice || 0);
    const validityDays = isYear
      ? Number(target.lecturer.fullYearPackageValidityDays ?? -1)
      : isMod
      ? resolveEffectiveValidityDays(target.module?.validityDays, target.course?.validityDays)
      : isSingle
      ? resolveEffectiveValidityDays(target.lesson?.validityDays, target.course?.validityDays)
      : Number(target.course?.validityDays ?? -1);
    const payhereRaw = isYear
      ? target.lecturer.fullYearPackagePayhereCode || target.lecturer.fullYearPackagePayhereUrl || ''
      : isMod
      ? target.module?.payhereCode || target.module?.payhereUrl || ''
      : isSingle
      ? target.lesson?.payhereCode || target.lesson?.payhereUrl || ''
      : target.course?.payhereCode || target.course?.payhereUrl || '';
    const thumb =
      getSafeMediaImageUrl(target.course?.thumbnailUrl) ||
      (target.lesson ? getYouTubeThumbnailUrl(target.lesson.youtubeUrl) : null) ||
      getSafeMediaImageUrl(target.lecturer.photoUrl) ||
      undefined;

    return {
      key: buildCartItemKey(target),
      lecturerId: target.lecturer.id,
      lecturerName: target.lecturer.fullName,
      courseId: target.course?.id,
      courseTitle: isYear
        ? target.lecturer.fullYearPackageTitle || `${target.lecturer.fullName} Complete Year Package`
        : target.course?.title || 'Video Course',
      moduleId: target.module?.id || target.lesson?.moduleId,
      moduleTitle: target.module
        ? `Unit ${String(target.module.moduleNumber).padStart(2, '0')} — ${target.module.title}`
        : undefined,
      lessonId: target.lesson?.id,
      lessonTitle: target.lesson
        ? `#${String(target.lesson.lessonNumber).padStart(2, '0')} ${target.lesson.title}`
        : undefined,
      scope,
      price,
      validityDays,
      payhereRaw: payhereRaw || undefined,
      thumbnailUrl: thumb,
      addedAt: new Date().toISOString(),
    };
  };

  const resetCheckoutFormDefaults = (_items: LecturerVideoCartItem[]) => {
    setStudentName(currentUser?.name || '');
    setStudentWhatsapp(currentUser?.whatsapp || '');
    setStudentEmail(currentUser?.email || '');
    setTxId('');
    setSlipFile(null);
    setCheckoutError('');
    setAuthGateError('');
    setPayhereOpenedUrl(null);
    if (paymentMethodsVisibility.payhere) {
      setPayMethod('payhere');
    } else if (paymentMethodsVisibility.bank) {
      setPayMethod('bank');
    } else if (paymentMethodsVisibility.qr) {
      setPayMethod('qr');
    } else {
      setPayMethod('payhere');
    }
  };

  useEffect(() => {
    if (!paymentMethodsVisibility[payMethod]) {
      if (paymentMethodsVisibility.payhere) setPayMethod('payhere');
      else if (paymentMethodsVisibility.bank) setPayMethod('bank');
      else if (paymentMethodsVisibility.qr) setPayMethod('qr');
    }
  }, [paymentMethodsVisibility, payMethod]);

  const openCheckout = (target: CheckoutTarget) => {
    // Hard guard: never open paid checkout on free or already unlocked items
    if (target.course?.isFree) return;
    if (target.module?.isFree || target.lesson?.isFreePreview) return;
    const item = targetToCartItem(target);
    setCartDrawerOpen(false);
    setCheckoutState(null);
    openLecturerCheckout([item], false);
  };

  const openCartCheckout = () => {
    if (lecturerVideoCart.length === 0) return;
    setCartDrawerOpen(false);
    setCheckoutState(null);
    openLecturerCheckout(lecturerVideoCart, true);
  };

  const handleToggleCartTarget = (target: CheckoutTarget) => {
    if (target.course?.isFree || target.module?.isFree || target.lesson?.isFreePreview) return;
    const item = targetToCartItem(target);
    if (isInLecturerVideoCart(item.key)) {
      removeFromLecturerVideoCart(item.key);
    } else {
      addToLecturerVideoCart({
        key: item.key,
        lecturerId: item.lecturerId,
        lecturerName: item.lecturerName,
        courseId: item.courseId,
        courseTitle: item.courseTitle,
        moduleId: item.moduleId,
        moduleTitle: item.moduleTitle,
        lessonId: item.lessonId,
        lessonTitle: item.lessonTitle,
        scope: item.scope,
        price: item.price,
        validityDays: item.validityDays,
        payhereRaw: item.payhereRaw,
        thumbnailUrl: item.thumbnailUrl,
      });
    }
  };

  const cartTotalAmount = useMemo(
    () => lecturerVideoCart.reduce((sum, it) => sum + Number(it.price || 0), 0),
    [lecturerVideoCart]
  );

  const handleInlineCheckoutLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthGateError('');
    if (!authLoginId.trim() || !authLoginPw.trim()) {
      setAuthGateError('කරුණාකර ඔබගේ NIC අංකය (Username) සහ WhatsApp අංකය (Password) ඇතුළත් කරන්න.');
      return;
    }
    setAuthGateBusy(true);
    const ok = await login(authLoginId.trim(), authLoginPw.trim());
    setAuthGateBusy(false);
    if (!ok) {
      setAuthGateError('ගිණුම් තොරතුරු වැරදියි හෝ ගිණුම හමු නොවීය.');
    }
  };

  const handleInlineCheckoutRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthGateError('');
    if (
      !authRegName.trim() ||
      !authRegNic.trim() ||
      !authRegWhatsapp.trim() ||
      !authRegEmail.trim()
    ) {
      setAuthGateError('කරුණාකර සියලුම ගිණුම් ලියාපදිංචි තොරතුරු පුරවන්න.');
      return;
    }
    setAuthGateBusy(true);
    const res = await registerStudent({
      name: authRegName.trim(),
      nic: authRegNic.trim(),
      whatsapp: authRegWhatsapp.trim(),
      email: authRegEmail.trim(),
      skipRedirect: true,
    });
    setAuthGateBusy(false);
    if (!res.success) {
      setAuthGateError(res.error || 'ලියාපදිංචි වීම අසාර්ථකයි. කරුණාකර නැවත උත්සාහ කරන්න.');
      return;
    }
    setStudentName(authRegName.trim());
    setStudentWhatsapp(authRegWhatsapp.trim());
    setStudentEmail(authRegEmail.trim());
  };

  const handleConfirmPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutState || checkoutState.items.length === 0) return;
    setCheckoutError('');

    if (!currentUser || currentUser.role === 'guest') {
      setCheckoutError(
        'වීඩියෝ පැකේජයක් මිලදී ගැනීමට පෙර කරුණාකර ඔබගේ ගිණුමට පිවිසෙන්න හෝ නව ගිණුමක් සාදන්න.'
      );
      return;
    }

    if (!studentName.trim() || !studentWhatsapp.trim() || !studentEmail.trim()) {
      setCheckoutError('කරුණාකර ඔබගේ නම, WhatsApp අංකය සහ Email ලිපිනය ඇතුළත් කරන්න.');
      return;
    }

    if ((payMethod === 'bank' || payMethod === 'qr') && !txId.trim() && !slipFile) {
      setCheckoutError('කරුණාකර ගෙවීම් යොමු අංකය (Reference ID) හෝ Slip පතක් අමුණන්න.');
      return;
    }

    setCheckoutBusy(true);
    const isBatchOrder = checkoutState.isFromCart || checkoutState.items.length > 1;
    const generatedTx =
      txId.trim() || (payMethod === 'payhere' ? `PHL-${Date.now().toString(36).toUpperCase()}` : '');

    let checkoutOrderId = '';
    if (isBatchOrder) {
      const res = await submitLecturerVideoCartOrders({
        items: checkoutState.items,
        studentName: studentName.trim(),
        studentWhatsapp: studentWhatsapp.trim(),
        studentEmail: studentEmail.trim(),
        paymentMethod: payMethod,
        transactionId: generatedTx,
        slipRawFile: slipFile,
      });
      if (!res.success) {
        setCheckoutBusy(false);
        setCheckoutError(res.error || 'ඇණවුම සම්පූර්ණ කිරීම අසාර්ථකයි.');
        return;
      }
      checkoutOrderId = res.cartBatchId || res.sales?.[0]?.orderId || generatedTx;
    } else {
      const single = checkoutState.items[0];
      const res = await submitLecturerCourseOrder({
        lecturerId: single.lecturerId,
        courseId: single.courseId,
        moduleId: single.moduleId,
        lessonId: single.lessonId,
        purchaseScope: single.scope,
        studentName: studentName.trim(),
        studentWhatsapp: studentWhatsapp.trim(),
        studentEmail: studentEmail.trim(),
        paymentMethod: payMethod,
        transactionId: generatedTx,
        slipRawFile: slipFile,
      });
      if (!res.success) {
        setCheckoutBusy(false);
        setCheckoutError(res.error || 'ඇණවුම සම්පූර්ණ කිරීම අසාර්ථකයි.');
        return;
      }
      checkoutOrderId = res.sale?.orderId || generatedTx;
    }

    // Bank Transfer, LankaQR, or manual PayHere Payment Link reference entered -> Order recorded in DB immediately!
    const allItemsHaveLegacyLinks = checkoutState.items.every((it) => {
      const parsed = it.payhereRaw ? parsePayHereLinkOrCode(it.payhereRaw) : null;
      return Boolean(parsed?.valid && parsed?.normalizedUrl);
    });
    if (payMethod !== 'payhere' || (txId.trim().length > 0 && allItemsHaveLegacyLinks)) {
      setCheckoutBusy(false);
      setCheckoutState(null);
      return;
    }

    // Standard PayHere Card Payment flow -> DB rows already persisted above as Pending; launch Integrations Checkout API
    const items = checkoutState.items;
    const totalAmount = items.reduce((sum, it) => sum + Number(it.price || 0), 0);
    const firstItem = items[0];
    const itemSummary =
      items.length > 1
        ? `Lecturer Video Courses (${items.length} Items)`
        : firstItem.lessonTitle
        ? `${firstItem.courseTitle} - ${firstItem.lessonTitle}`
        : firstItem.moduleTitle
        ? `${firstItem.courseTitle} - ${firstItem.moduleTitle}`
        : firstItem.courseTitle;
    const intentToken = `phl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    try {
      const sessionRes = await fetch('/api/payhere/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          intentToken,
          packageTier: 'lecturer_course',
          orderId: checkoutOrderId,
          itemLabel: itemSummary,
          amount: totalAmount,
          studentUserId: currentUser.id,
          fullName: studentName.trim(),
          whatsapp: studentWhatsapp.trim(),
          email: studentEmail.trim(),
          nic: currentUser.username || undefined,
          origin: window.location.origin,
        }),
      });

      const sessionData = (await sessionRes.json().catch(() => ({}))) as {
        ok?: boolean;
        mode?: string;
        environment?: string;
        domainAuthorized?: boolean;
        registeredDomain?: string;
        checkoutUrl?: string;
        orderId?: string;
        finalAmount?: number;
        fields?: Record<string, string>;
        error?: string;
      };

      if (
        sessionRes.ok &&
        sessionData.ok &&
        sessionData.mode === 'checkout_form' &&
        sessionData.environment === 'live' &&
        sessionData.domainAuthorized === false
      ) {
        setCheckoutBusy(false);
        setNotification(
          `සජීවී PayHere ගෙවීම් ක්‍රියාත්මක වන්නේ https://${sessionData.registeredDomain || 'epssrilanka.lk'} වෙබ් අඩවියේ පමණි.`
        );
        return;
      }

      if (
        sessionRes.ok &&
        sessionData.ok &&
        sessionData.mode === 'checkout_form' &&
        sessionData.checkoutUrl &&
        sessionData.fields
      ) {
        try {
          const pendingContext: PendingPayHereCheckoutContext = {
            intentToken,
            packageTier: 'lecturer_course',
            packageName: itemSummary,
            amount: Number(sessionData.finalAmount ?? totalAmount),
            linkId: 'payhere_integrations_api',
            linkTitle: `PayHere Checkout (${itemSummary})`,
            fullName: studentName.trim(),
            whatsapp: studentWhatsapp.trim(),
            email: studentEmail.trim(),
            nic: currentUser.username || undefined,
            startedAt: new Date().toISOString(),
          };
          window.sessionStorage.setItem(PENDING_PAYHERE_SESSION_KEY, JSON.stringify(pendingContext));
          setPendingPayHereIntentCookie(intentToken);
        } catch {}

        setCheckoutBusy(false);
        setCheckoutState(null);

        let inIframe = false;
        try {
          inIframe = window.self !== window.top;
        } catch {
          inIframe = true;
        }

        const form = document.createElement('form');
        form.method = 'POST';
        form.action = sessionData.checkoutUrl;
        form.target = inIframe ? '_blank' : '_self';
        form.acceptCharset = 'UTF-8';
        form.style.display = 'none';
        Object.entries(sessionData.fields).forEach(([k, v]) => {
          const input = document.createElement('input');
          input.type = 'hidden';
          input.name = k;
          input.value = String(v);
          form.appendChild(input);
        });
        document.body.appendChild(form);
        form.submit();
        window.setTimeout(() => {
          try {
            document.body.removeChild(form);
          } catch {}
        }, 1500);
        return;
      }

      setCheckoutBusy(false);
      setCheckoutState(null);
      setNotification(
        `PayHere ඇණවුම (${checkoutOrderId}) ඩේටාබේස් එකෙහි සුරකින ලදී! Admin විසින් PayHere Payment Signature අනුමත කළ සැණින් වීඩියෝ ප්‍රවේශය සක්‍රිය වේ.`
      );
    } catch {
      setCheckoutBusy(false);
      setCheckoutState(null);
      setNotification(
        `ඇණවුම (${checkoutOrderId}) ඩේටාබේස් එකෙහි සුරකින ලදී! PayHere ද්වාරයට සම්බන්ධ වීමේ ජාල ගැටලුවක් ඇති වූ බැවින් කරුණාකර පසුව නැවත පරීක්ෂා කරන්න.`
      );
    }
  };

  if (activeLecturers.length === 0) {
    if (variant === 'home') return null;
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
        <GraduationCap className="w-8 h-8 text-[#092B63] mx-auto" />
        <h3 className="text-base font-black text-slate-900">
          ගුරුවරුන්ගේ වීඩියෝ පාඨමාලා අංශය
        </h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          ලියාපදිංචි වී Admin විසින් අනුමත කළ ගුරුවරුන් සහ ඔවුන්ගේ පාඨමාලා මෙහි දිස්වනු ඇත.
        </p>
      </div>
    );
  }

  return (
    <div ref={sectionTopRef} className="space-y-6">
      {/* Persistent Top E-Commerce Video Cart Bar */}
      {lecturerVideoCart.length > 0 && (
        <div className="sticky top-16 z-30 rounded-2xl bg-[#092B63] text-white px-4 py-3 shadow-lg border border-blue-800/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
              <ShoppingCart className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-black truncate tabular-nums">
                Video Cart · අයිතම {lecturerVideoCart.length}ක් ({formatLkrCurrency(cartTotalAmount)})
              </div>
              <div className="text-[11px] text-blue-200 truncate">
                ඔබ තෝරාගත් පාඨමාලා හෝ පාඩම් එකවර Checkout කරන්න
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-black cursor-pointer"
            >
              Cart බලන්න
            </button>
            <button
              type="button"
              onClick={openCartCheckout}
              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
            >
              Checkout ({formatLkrCurrency(cartTotalAmount)})
            </button>
          </div>
        </div>
      )}

      {/* ==================== STAGE 1: TEACHERS DIRECTORY ==================== */}
      {viewMode === 'teachers' && (
        <div className="space-y-6">
          {/* EPS Sri Lanka Academy Hero Banner */}
          <div className="relative overflow-hidden rounded-3xl bg-linear-to-r from-[#092B63] via-[#123D85] to-[#0B1E42] text-white border border-blue-900/60 shadow-lg">
            <div className="absolute -right-12 -top-16 w-72 h-72 rounded-full bg-amber-400/15 blur-2xl pointer-events-none" />
            <div className="absolute right-10 bottom-0 w-44 h-44 rounded-full bg-blue-400/10 blur-xl pointer-events-none" />

            <div className="relative z-10 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2.5 max-w-2xl">
                <div className="inline-flex items-center gap-2 text-amber-300 text-xs font-extrabold uppercase tracking-wider">
                  <GraduationCap className="w-4 h-4" />
                  <span>EPS Sri Lanka · ප්‍රවීණ ගුරු මණ්ඩලය</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight">
                  දක්ෂ ගුරුවරුන්ගෙන් EPS-TOPIK වීඩියෝ පාඨමාලා හදාරන්න
                </h2>
                <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
                  ගුරුවරයා තෝරා අදාළ පාඨමාලා පැකේජ විවෘත කර නොමිලේ හා ගෙවිය යුතු වීඩියෝ පාඩම් නරඹන්න. සම්පූර්ණ පැකේජය, ප්‍රධාන පාඩම් කිහිපයක් හෝ තනි වීඩියෝ Shopping Cart එකට එක් කර එකවර මිලදී ගත හැක.
                </p>
                <div className="pt-1 flex flex-wrap items-center gap-4 text-xs font-bold text-blue-100 tabular-nums">
                  <span>ලියාපදිංචි ගුරුවරුන් {activeLecturers.length}</span>
                  <span aria-hidden="true">·</span>
                  <span>සක්‍රිය පාඨමාලා {activeCourses.length}</span>
                </div>
              </div>

              {/* Dynamic Registered Teacher Portrait Strip */}
              <div className="flex items-center -space-x-3 shrink-0 self-start lg:self-center">
                {activeLecturers.slice(0, 5).map((lec) => {
                  const photo = getSafeMediaImageUrl(lec.photoUrl);
                  return photo ? (
                    <img
                      key={lec.id}
                      src={photo}
                      alt={lec.fullName}
                      className="w-12 h-12 sm:w-14 sm:h-14 rounded-full object-cover border-2 border-amber-300 bg-white shadow-md"
                    />
                  ) : (
                    <div
                      key={lec.id}
                      className="w-12 h-12 sm:w-14 sm:h-14 rounded-full border-2 border-amber-300 bg-amber-400 text-[#092B63] font-black text-xs flex items-center justify-center shadow-md"
                    >
                      {getNameInitials(lec.fullName)}
                    </div>
                  );
                })}
                {activeLecturers.length > 5 && (
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full border-2 border-white/40 bg-white/15 text-white font-black text-xs flex items-center justify-center backdrop-blur-xs">
                    +{activeLecturers.length - 5}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* SECTION A: STUDENT DASHBOARD PURCHASED COURSES GRID (EACH COURSE CARD HAS STRUCTURED PAID + DISABLED UNPAID LIST) */}
          {variant === 'full' && isLoggedInStudent && studentPurchasedCourseCards.length > 0 && (
            <div className="bg-white rounded-3xl border border-emerald-200 p-5 sm:p-6 space-y-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 pb-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-emerald-700 text-xs font-black uppercase tracking-wider">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>My Purchased Courses</span>
                  </div>
                  <h3 className="text-lg font-black text-slate-900 mt-0.5">
                    මා මිලදී ගත් වීඩියෝ පාඨමාලා (පාඨමාලා අනුව)
                  </h3>
                  <p className="text-xs text-slate-500">
                    ඔබ මුදල් ගෙවා ඇති පාඩම් පහතින් කෙලින්ම නැරඹිය හැකි අතර, මුදල් නොගෙවූ පාඩම් අවශ්‍ය නම් එතැනින්ම මිලදී ගත හැක.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {studentPurchasedCourseCards.map((card) => {
                  const {
                    lecturer: lec,
                    course,
                    courseAccess,
                    activeModules,
                    orderedLessons,
                    unlockedLessonsCount,
                    lockedLessonsCount,
                  } = card;

                  return (
                    <div
                      key={course.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50/70 overflow-hidden flex flex-col justify-between shadow-xs"
                    >
                      {/* Course Package Card Header */}
                      <div className="p-4 bg-white border-b border-slate-200 space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <div className="text-[11px] font-black text-[#092B63] truncate">
                              {lec.fullName}
                              {course.subject ? ` · ${course.subject}` : ''}
                            </div>
                            <h4 className="text-base font-black text-slate-900 line-clamp-2">
                              {course.title}
                            </h4>
                          </div>
                          <span
                            className={`shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-black tabular-nums ${
                              courseAccess.isExpired
                                ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {courseAccess.hasAccess
                              ? getRemainingCountdownParts(courseAccess.expiresAtIso, nowMs).formattedCompact
                              : courseAccess.isExpired
                              ? 'කාලසීමාව අවසන්'
                              : `${unlockedLessonsCount}/${orderedLessons.length} විවෘතයි`}
                          </span>
                        </div>

                        {courseAccess.isExpired && !courseAccess.hasAccess && (
                          <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-bold text-rose-800 flex flex-wrap items-center justify-between gap-2">
                            <span>වලංගු කාලසීමාව අවසන් — නැවත මුදල් ගෙවා ලබා ගන්න</span>
                            <button
                              type="button"
                              onClick={() => openCheckout({ lecturer: lec, course, scope: 'full_package' })}
                              className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-black cursor-pointer"
                            >
                              Renew Online
                            </button>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="text-[11px] font-semibold text-slate-500 tabular-nums">
                            විවෘත පාඩම් {unlockedLessonsCount}
                            {lockedLessonsCount > 0 ? ` · මිලදී ගැනීමට ${lockedLessonsCount}` : ''}
                          </div>
                          <button
                            type="button"
                            onClick={() => openCourseDetail(course)}
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <PlayCircle className="w-3.5 h-3.5" />
                            <span>පාඨමාලාව විවෘත කරන්න</span>
                          </button>
                        </div>
                      </div>

                      {/* Structured Lesson List inside the Course Card (Paid Playable vs Unpaid Disabled) */}
                      <div className="p-3.5 space-y-2 max-h-96 overflow-y-auto">
                        {orderedLessons.map((lesson) => {
                          const mod = lesson.moduleId
                            ? activeModules.find((m) => m.id === lesson.moduleId)
                            : undefined;
                          const isFreeItem = Boolean(
                            course.isFree || mod?.isFree || lesson.isFreePreview
                          );
                          const lAccess = getLecturerItemAccessStatus(
                            course.id,
                            lesson.id,
                            lec.id,
                            lesson.moduleId,
                            nowMs
                          );
                          const isUnlocked = Boolean(isFreeItem || lAccess.hasAccess);
                          const isLessonPending = pendingSaleSet.has(`lesson:${lesson.id}`);
                          const isModPending = mod ? pendingSaleSet.has(`module:${mod.id}`) : false;

                          if (isUnlocked) {
                            const lessonCd = getRemainingCountdownParts(lAccess.expiresAtIso, nowMs);
                            return (
                              <div
                                key={lesson.id}
                                className="rounded-xl border border-emerald-200 bg-white px-3 py-2.5 flex items-center justify-between gap-3"
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-black text-slate-900 truncate">
                                    #{String(lesson.lessonNumber).padStart(2, '0')} · {lesson.title}
                                  </div>
                                  <div className="text-[11px] text-emerald-700 font-semibold flex flex-wrap items-center gap-2 tabular-nums">
                                    {mod && <span className="truncate">{mod.title}</span>}
                                    {isFreeItem ? (
                                      <span>· නොමිලේ (Free)</span>
                                    ) : (
                                      <span>· {lessonCd.formattedCompact}</span>
                                    )}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => openCourseDetail(course, lesson.id)}
                                  className="shrink-0 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <PlayCircle className="w-3.5 h-3.5" />
                                  <span>නරඹන්න</span>
                                </button>
                              </div>
                            );
                          }

                          // Disabled / Locked Unpaid Item with "මුදල් ගෙවා ලබා ගන්න"
                          const canBuySingle = Boolean(
                            course.allowSingleLessonPurchase && lesson.price > 0
                          );
                          const canBuyUnit = Boolean(mod && Number(mod.price ?? 0) > 0);
                          const unlockTarget: CheckoutTarget = canBuySingle
                            ? { lecturer: lec, course, lesson, scope: 'single_lesson' }
                            : canBuyUnit
                            ? { lecturer: lec, course, module: mod, scope: 'module_package' }
                            : { lecturer: lec, course, scope: 'full_package' };
                          const unlockCartKey = buildCartItemKey(unlockTarget);
                          const inCart = isInLecturerVideoCart(unlockCartKey);

                          return (
                            <div
                              key={lesson.id}
                              className="rounded-xl border border-slate-200 bg-slate-100/85 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2.5 opacity-80"
                            >
                              <div className="min-w-0 flex items-center gap-2.5 flex-1">
                                <span
                                  aria-disabled="true"
                                  className="w-7 h-7 rounded-lg bg-slate-200 text-slate-500 flex items-center justify-center shrink-0"
                                >
                                  <Lock className="w-3.5 h-3.5" />
                                </span>
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-500 truncate">
                                    #{String(lesson.lessonNumber).padStart(2, '0')} · {lesson.title}
                                  </div>
                                  <div className="text-[10px] font-semibold text-slate-500 truncate tabular-nums">
                                    {mod ? `${mod.title} · ` : ''}
                                    {canBuySingle
                                      ? formatLkrCurrency(lesson.price)
                                      : canBuyUnit && mod
                                      ? `${mod.title} (${formatLkrCurrency(Number(mod.price ?? 0))})`
                                      : `සම්පූර්ණ පැකේජය (${formatLkrCurrency(course.packagePrice)})`}
                                  </div>
                                </div>
                              </div>

                              {isLessonPending || isModPending ? (
                                <span className="text-[10px] font-black text-amber-700 px-2.5 py-1 rounded-lg bg-amber-100">
                                  අනුමැතිය පොරොත්තුවෙන්
                                </span>
                              ) : (
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => openCheckout(unlockTarget)}
                                    className="px-2.5 py-1.5 rounded-lg bg-[#092B63] hover:bg-[#164B9B] text-white text-[11px] font-black cursor-pointer whitespace-nowrap"
                                  >
                                    මුදල් ගෙවා ලබා ගන්න
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleCartTarget(unlockTarget)}
                                    title={inCart ? 'Cart එකෙන් ඉවත් කරන්න' : 'Cart එකට දමන්න'}
                                    className={`p-1.5 rounded-lg border cursor-pointer ${
                                      inCart
                                        ? 'bg-emerald-600 text-white border-emerald-600'
                                        : 'bg-white hover:bg-blue-50 text-[#092B63] border-slate-300'
                                    }`}
                                  >
                                    {inCart ? (
                                      <Check className="w-3.5 h-3.5" />
                                    ) : (
                                      <ShoppingCart className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SECTION B: LECTURERS DIRECTORY / COURSE STORE */}
          {isLoggedInStudent && variant === 'full' && (
            <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-black text-slate-900">
                  ගුරු මණ්ඩලය සහ වීඩියෝ පාඨමාලා (Course Store)
                </h3>
                <p className="text-xs text-slate-500">
                  ගුරුවරයා තෝරා එතුළ ඇති නොමිලේ හා ගෙවිය යුතු පාඨමාලා පරීක්ෂා කරන්න.
                </p>
              </div>
            </div>
          )}

          {/* Filter Sidebar + Teachers Grid */}
          <div className="flex flex-col lg:flex-row gap-6 items-start">
            {/* Left Filter Sidebar */}
            <aside className="w-full lg:w-64 shrink-0 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-xs">
              <div className="space-y-2">
                <label className="block text-xs font-black text-slate-800">
                  Search Teacher
                </label>
                <div className="flex items-center">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Type teacher name..."
                    className="w-full px-3 py-2 rounded-l-xl border border-r-0 border-slate-300 text-xs focus:outline-none focus:border-[#092B63]"
                  />
                  <span className="px-3 py-2 rounded-r-xl bg-[#092B63] text-white border border-[#092B63] flex items-center justify-center">
                    <Search className="w-4 h-4" />
                  </span>
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                    <Filter className="w-3.5 h-3.5 text-[#092B63]" />
                    <span>Filters</span>
                  </span>
                  {(searchQuery || selectedYearFilter !== 'all' || selectedSubjectFilter !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedYearFilter('all');
                        setSelectedSubjectFilter('all');
                      }}
                      className="text-[11px] font-bold text-blue-700 hover:underline cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>

                <select
                  value={selectedYearFilter}
                  onChange={(e) => setSelectedYearFilter(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#092B63]"
                >
                  <option value="all">By Exam Year (All)</option>
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>

                <select
                  value={selectedSubjectFilter}
                  onChange={(e) => setSelectedSubjectFilter(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#092B63]"
                >
                  <option value="all">By Subject (All)</option>
                  {availableSubjects.map((subj) => (
                    <option key={subj} value={subj}>
                      {subj}
                    </option>
                  ))}
                </select>
              </div>
            </aside>

            {/* Right Teacher Cards Grid */}
            <div className="flex-1 w-full">
              {(variant === 'home' ? filteredLecturers : storeFilteredLecturers).length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
                  <p className="text-sm font-black text-slate-800">
                    {isLoggedInStudent && studentPurchasedCourseCards.length > 0
                      ? 'ඔබ සියලුම පාඨමාලා මිලදී ගෙන ඇත හෝ වෙනත් පාඨමාලා නොමැත'
                      : 'ඔබ සෙවූ ගුරුවරයා හමු නොවීය'}
                  </p>
                  <p className="text-xs text-slate-500">
                    වෙනත් නමක් හෝ Filter විකල්පයක් උත්සාහ කර බලන්න.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {(variant === 'home' ? filteredLecturers : storeFilteredLecturers).map((lec, idx) => {
                    const photo = getSafeMediaImageUrl(lec.photoUrl);
                    const lecCourses = coursesByLecturer.get(lec.id) || [];
                    const unboughtCount = lecCourses.filter(
                      (c) => !c.isFree && !getLecturerItemAccessStatus(c.id, undefined, lec.id, undefined, nowMs).hasAccess
                    ).length;
                    const bgClass = CARD_BACKGROUNDS[idx % CARD_BACKGROUNDS.length];
                    const yearAccess = getLecturerItemAccessStatus('', undefined, lec.id, undefined, nowMs);

                    return (
                      <div
                        key={lec.id}
                        className="bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-shadow overflow-hidden flex flex-col justify-between"
                      >
                        <div>
                          {/* Pastel Portrait Stage */}
                          <div className={`relative h-48 ${bgClass} flex items-end justify-center pt-4 px-4 overflow-hidden`}>
                            {photo ? (
                              <img
                                src={photo}
                                alt={lec.fullName}
                                loading="lazy"
                                className="h-44 w-44 object-cover object-top rounded-t-2xl shadow-sm border-2 border-white/80"
                              />
                            ) : (
                              <div className="w-28 h-28 mb-6 rounded-2xl bg-[#092B63] text-amber-300 font-black text-2xl flex items-center justify-center shadow-md">
                                {getNameInitials(lec.fullName)}
                              </div>
                            )}

                            {yearAccess.hasAccess && yearAccess.scope === 'year_package' && (
                              <span className="absolute top-3 right-3 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-black shadow-xs">
                                Year Pack Active
                              </span>
                            )}
                          </div>

                          <div className="p-4 space-y-1.5">
                            <h3 className="text-base font-black text-slate-900 truncate">
                              {lec.fullName}
                            </h3>
                            <p className="text-xs font-semibold text-slate-600 truncate">
                              {lec.subject || lec.qualification || 'EPS-TOPIK Korean'}
                            </p>
                            <div className="text-[11px] font-bold text-slate-500 flex flex-wrap items-center gap-1.5 pt-0.5 tabular-nums">
                              <span>
                                {isLoggedInStudent
                                  ? `මිලදී ගැනීමට පාඨමාලා ${unboughtCount || lecCourses.length}`
                                  : `පාඨමාලා ${lecCourses.length}`}
                              </span>
                              {lec.batchYear && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{lec.batchYear}</span>
                                </>
                              )}
                              {lec.fullYearPackageEnabled &&
                                Number(lec.fullYearPackagePrice || 0) > 0 &&
                                !yearAccess.hasAccess && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-indigo-700">
                                      Year Pack {formatLkrCurrency(lec.fullYearPackagePrice || 0)}
                                    </span>
                                  </>
                                )}
                            </div>
                          </div>
                        </div>

                        <div className="px-4 pb-4">
                          <button
                            type="button"
                            onClick={() => openTeacherProfile(lec)}
                            className="w-full py-2.5 px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#092B63] text-white text-xs font-black tracking-wide uppercase transition-colors cursor-pointer"
                          >
                            පාඨමාලා බලන්න · SEE CLASSES
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== STAGE 2: TEACHER PROFILE PAGE ==================== */}
      {viewMode === 'teacher_profile' && selectedLecturer && (() => {
        const lec = selectedLecturer;
        const lecPhoto = getSafeMediaImageUrl(lec.photoUrl);
        const coverUrl = getSafeMediaImageUrl(lec.coverBannerUrl);
        const lecCourses = coursesByLecturer.get(lec.id) || [];
        const classCourses = lecCourses.filter((c) => c.courseType === 'class');
        const studyPackCourses = lecCourses.filter((c) => c.courseType !== 'class');
        const displayedCourses =
          profileTab === 'classes'
            ? classCourses
            : profileTab === 'study_packs'
            ? studyPackCourses
            : lecCourses;

        const yearPackStatus = getLecturerItemAccessStatus('', undefined, lec.id, undefined, nowMs);
        const isYearPackActive = yearPackStatus.hasAccess && yearPackStatus.scope === 'year_package';
        const isYearPackPending = pendingSaleSet.has(`year:${lec.id}`);

        return (
          <div className="space-y-5">
            {/* Breadcrumb Back Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setViewMode('teachers')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-black text-[#092B63] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>සියලුම ගුරුවරුන් (All Teachers)</span>
              </button>
              <div className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
                <span>Teachers</span>
                <ChevronRight className="w-3.5 h-3.5" />
                <span className="text-[#092B63] font-black">{lec.fullName}</span>
              </div>
            </div>

            {/* Teacher Cover Hero Banner */}
            <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-linear-to-r from-[#092B63] via-[#123E8A] to-slate-900 text-white min-h-[180px] sm:min-h-[210px] flex items-center">
              {coverUrl && (
                <img
                  src={coverUrl}
                  alt={`${lec.fullName} cover`}
                  className="absolute inset-0 w-full h-full object-cover opacity-35"
                />
              )}
              <div className="absolute inset-0 bg-linear-to-r from-[#092B63]/95 via-[#092B63]/75 to-transparent" />

              <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
                <div className="space-y-2 max-w-2xl">
                  <div className="inline-flex items-center gap-1.5 text-amber-300 text-xs font-extrabold uppercase tracking-wider">
                    <Award className="w-4 h-4" />
                    <span>EPS Sri Lanka · Verified Lecturer</span>
                    {lec.batchYear && <span>· {lec.batchYear}</span>}
                  </div>
                  <h2 className="text-2xl sm:text-4xl font-black tracking-tight">
                    {lec.subject || 'EPS-TOPIK Korean'}
                  </h2>
                  <p className="text-xs sm:text-sm text-blue-100">
                    {lec.fullName}
                    {lec.qualification ? ` — ${lec.qualification}` : ''}
                  </p>
                </div>

                {lecPhoto && (
                  <img
                    src={lecPhoto}
                    alt={lec.fullName}
                    className="hidden sm:block w-28 h-28 md:w-36 md:h-36 rounded-2xl object-cover border-2 border-amber-300/80 shadow-xl shrink-0"
                  />
                )}
              </div>
            </div>

            {/* Left Profile Card + Right Course Tabs */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Sticky Profile Card */}
              <div className="lg:col-span-4 xl:col-span-3 space-y-4 lg:sticky lg:top-20">
                <div className="bg-white rounded-2xl border border-slate-200 p-5 text-center space-y-3 shadow-xs">
                  {lecPhoto ? (
                    <img
                      src={lecPhoto}
                      alt={lec.fullName}
                      className="w-28 h-28 mx-auto rounded-full object-cover border-4 border-blue-50 shadow-sm"
                    />
                  ) : (
                    <div className="w-28 h-28 mx-auto rounded-full bg-[#092B63] text-amber-300 font-black text-2xl flex items-center justify-center">
                      {getNameInitials(lec.fullName)}
                    </div>
                  )}

                  <div>
                    <h3 className="text-lg font-black text-slate-900">{lec.fullName}</h3>
                    {lec.qualification && (
                      <p className="text-xs font-semibold text-slate-600 mt-0.5">{lec.qualification}</p>
                    )}
                    {(lec.subject || lec.batchYear) && (
                      <p className="text-[11px] font-bold text-[#092B63] mt-1">
                        {[lec.subject, lec.batchYear].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>

                  {lec.bio && (
                    <p className="text-xs text-slate-600 leading-relaxed pt-2 border-t border-slate-100 text-left">
                      {lec.bio}
                    </p>
                  )}

                  <div className="pt-2 border-t border-slate-100 text-[11px] font-bold text-slate-500 flex items-center justify-center gap-2 tabular-nums">
                    <BookOpen className="w-3.5 h-3.5 text-[#092B63]" />
                    <span>සක්‍රිය පාඨමාලා {lecCourses.length}ක්</span>
                  </div>
                </div>

                {/* Teacher Complete Year Package Promo Card (if enabled by Admin) */}
                {lec.fullYearPackageEnabled && Number(lec.fullYearPackagePrice || 0) > 0 && (
                  <div className="rounded-2xl border border-indigo-200 bg-linear-to-br from-[#092B63] to-indigo-900 text-white p-5 space-y-3 shadow-md">
                    <div className="inline-flex items-center gap-1.5 text-amber-300 text-[11px] font-black uppercase tracking-wider">
                      <Layers className="w-3.5 h-3.5" />
                      <span>Complete Year Package</span>
                    </div>
                    <h4 className="text-sm font-black leading-snug">
                      {lec.fullYearPackageTitle || `${lec.batchYear || ''} සම්පූර්ණ වසරේ පැකේජය`}
                    </h4>
                    <p className="text-[11px] text-blue-100 leading-relaxed">
                      මෙම ගුරුවරයාගේ සියලුම පන්ති සහ Study Packs එකවර මෙම පැකේජයෙන් විවෘත කරගන්න.
                    </p>
                    <div className="pt-1 space-y-1 text-xs tabular-nums">
                      <div className="text-xl font-black text-amber-300">
                        {formatLkrCurrency(lec.fullYearPackagePrice || 0)}
                      </div>
                      <div className="text-[11px] text-blue-100 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-amber-300" />
                        <span>{formatValiditySinhalaLabel(lec.fullYearPackageValidityDays)}</span>
                      </div>
                    </div>

                    {isYearPackActive ? (
                      <div className="p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-100 text-xs font-black space-y-1 tabular-nums">
                        <div className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                          <span>සක්‍රියයි (Active)</span>
                        </div>
                        <div className="text-[11px] font-bold text-amber-300">
                          {getRemainingCountdownParts(yearPackStatus.expiresAtIso, nowMs).formattedSinhala}
                        </div>
                      </div>
                    ) : isYearPackPending ? (
                      <div className="p-2.5 rounded-xl bg-amber-400/20 border border-amber-300/40 text-amber-200 text-xs font-black">
                        Admin අනුමැතිය පොරොත්තුවෙන් (Pending Approval)
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {yearPackStatus.isExpired && (
                          <div className="p-2 rounded-xl bg-rose-500/25 border border-rose-300/50 text-rose-100 text-[11px] font-bold">
                            වලංගු කාලසීමාව අවසන් — නැවත මුදල් ගෙවා ලබා ගන්න
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            openCheckout({
                              lecturer: lec,
                              scope: 'year_package',
                            })
                          }
                          className="w-full py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer transition-colors"
                        >
                          සම්පූර්ණ පැකේජය මිලදී ගන්න
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleCartTarget({
                              lecturer: lec,
                              scope: 'year_package',
                            })
                          }
                          className={`w-full py-2 px-3 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                            isInLecturerVideoCart(`year:${lec.id}`)
                              ? 'bg-emerald-500 text-white'
                              : 'bg-white/15 hover:bg-white/25 text-white border border-white/25'
                          }`}
                        >
                          {isInLecturerVideoCart(`year:${lec.id}`) ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Cart එකේ ඇත (ඉවත් කරන්න)</span>
                            </>
                          ) : (
                            <>
                              <ShoppingCart className="w-3.5 h-3.5" />
                              <span>Cart එකට දමන්න</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Right Tabs + Course Cards Grid */}
              <div className="lg:col-span-8 xl:col-span-9 space-y-4">
                <div className="border-b border-slate-200 flex items-center gap-6">
                  {(
                    [
                      { id: 'classes', label: `Classes (${classCourses.length})` },
                      { id: 'study_packs', label: `Study Packs (${studyPackCourses.length})` },
                      { id: 'all', label: `All Courses (${lecCourses.length})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setProfileTab(tab.id)}
                      className={`pb-3 text-sm font-black border-b-2 transition-colors cursor-pointer ${
                        profileTab === tab.id
                          ? 'border-[#1D4ED8] text-[#1D4ED8]'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {displayedCourses.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
                    <Video className="w-8 h-8 text-slate-400 mx-auto" />
                    <p className="text-sm font-black text-slate-800">
                      මෙම අංශයේ පාඨමාලා තවමත් එක් කර නොමැත
                    </p>
                    <p className="text-xs text-slate-500">
                      ගුරුවරයාගේ අනෙකුත් Tabs පරීක්ෂා කරන්න හෝ ඉක්මනින් නැවත පරීක්ෂා කරන්න.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {displayedCourses.map((course) => {
                      const activeLessons = course.lessons.filter((l) => l.isActive);
                      const thumbUrl =
                        getSafeMediaImageUrl(course.thumbnailUrl) ||
                        (activeLessons[0] ? getYouTubeThumbnailUrl(activeLessons[0].youtubeUrl) : null);
                      const courseAccess = getLecturerItemAccessStatus(course.id, undefined, lec.id, undefined, nowMs);
                      const isPending = pendingSaleSet.has(`course:${course.id}`);

                      return (
                        <div
                          key={course.id}
                          onClick={() => openCourseDetail(course)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              openCourseDetail(course);
                            }
                          }}
                          className="bg-white rounded-2xl border border-slate-200 hover:border-[#1D4ED8]/60 hover:shadow-md transition-all overflow-hidden flex flex-col justify-between cursor-pointer text-left"
                        >
                          <div>
                            <div className="relative aspect-[16/9] bg-slate-100 flex items-center justify-center overflow-hidden">
                              {thumbUrl ? (
                                <img
                                  src={thumbUrl}
                                  alt={course.title}
                                  loading="lazy"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="flex flex-col items-center justify-center text-slate-300 gap-1">
                                  <GraduationCap className="w-12 h-12" />
                                </div>
                              )}
                              <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-md bg-blue-100/95 text-[#092B63] text-[10px] font-black shadow-xs">
                                {course.courseType === 'class' ? 'Class' : 'Study Pack'}
                              </span>
                              {course.isFree ? (
                                <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-black flex items-center gap-1">
                                  <Gift className="w-3 h-3" />
                                  <span>FREE · නොමිලේ</span>
                                </span>
                              ) : courseAccess.hasAccess ? (
                                <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-black flex items-center gap-1">
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Active</span>
                                </span>
                              ) : null}
                            </div>

                            <div className="p-4 space-y-2.5">
                              <div>
                                <h4 className="text-sm font-black text-slate-900 line-clamp-2">
                                  {course.title}
                                </h4>
                                {course.koreanTitle && (
                                  <p className="text-[11px] font-bold text-indigo-700 mt-0.5 truncate">
                                    {course.koreanTitle}
                                  </p>
                                )}
                              </div>

                              <div className="space-y-1.5 text-xs text-slate-600">
                                <div className="flex items-center gap-1.5 font-bold text-[#1D4ED8]">
                                  <PlayCircle className="w-3.5 h-3.5 shrink-0" />
                                  <span>{activeLessons.length} Lessons</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <BookOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  <span className="truncate">
                                    Subject: {course.subject || lec.subject || 'EPS-TOPIK Korean'}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 font-bold text-slate-800 tabular-nums">
                                  <Wallet className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  <span className={course.isFree ? 'text-emerald-700' : ''}>
                                    Fee: {course.isFree ? 'නොමිලේ (FREE)' : formatLkrCurrency(course.packagePrice)}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  <span>Valid For: {formatValidityShortLabel(course.validityDays)}</span>
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] font-black">
                            {course.isFree ? (
                              <span className="text-emerald-700">නොමිලේ නැරඹිය හැක</span>
                            ) : courseAccess.hasAccess ? (
                              <span className="text-emerald-700 tabular-nums truncate">
                                විවෘතයි · {getRemainingCountdownParts(courseAccess.expiresAtIso, nowMs).formattedCompact}
                              </span>
                            ) : courseAccess.isExpired ? (
                              <span className="text-rose-700">කාලසීමාව අවසන් · Renew</span>
                            ) : isPending ? (
                              <span className="text-amber-700">Admin අනුමැතිය පොරොත්තුවෙන්</span>
                            ) : (
                              <div className="flex items-center justify-between gap-2 flex-1 min-w-0">
                                <span className="text-[#092B63] truncate">වීඩියෝ පාඩම් බලන්න</span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleToggleCartTarget({
                                      lecturer: lec,
                                      course,
                                      scope: 'full_package',
                                    });
                                  }}
                                  className={`px-2 py-1 rounded-lg border text-[10px] font-black inline-flex items-center gap-1 shrink-0 cursor-pointer ${
                                    isInLecturerVideoCart(`course:${course.id}`)
                                      ? 'bg-emerald-600 text-white border-emerald-600'
                                      : 'bg-white hover:bg-blue-50 text-[#092B63] border-slate-300'
                                  }`}
                                >
                                  <ShoppingCart className="w-3 h-3" />
                                  <span>
                                    {isInLecturerVideoCart(`course:${course.id}`) ? 'In Cart' : 'Cart'}
                                  </span>
                                </button>
                              </div>
                            )}
                            <ChevronRight className="w-4 h-4 text-[#092B63] shrink-0" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ==================== STAGE 3: COURSE / STUDY PACK DETAIL & LESSON PLAYER ==================== */}
      {viewMode === 'course_detail' && selectedCourse && (() => {
        const course = selectedCourse;
        const lec = activeLecturerMap.get(course.lecturerId);
        if (!lec) return null;

        const lecPhoto = getSafeMediaImageUrl(lec.photoUrl);
        const activeLessons = [...course.lessons.filter((l) => l.isActive)].sort(
          (a, b) => a.lessonNumber - b.lessonNumber
        );
        const activeModules = [...(course.modules || []).filter((m) => m.isActive !== false)].sort(
          (a, b) => a.moduleNumber - b.moduleNumber
        );

        // Group lessons by Main Modules cleanly, preserving flat orderedLessons sequence for Next Lesson card
        const moduleGroups: Array<{ mod: LecturerCourseModule | null; lessons: LecturerLessonItem[] }> = [];
        if (activeModules.length > 0) {
          const assignedIds = new Set<string>();
          for (const mod of activeModules) {
            const groupLessons = activeLessons.filter((l) => l.moduleId === mod.id);
            groupLessons.forEach((l) => assignedIds.add(l.id));
            moduleGroups.push({ mod, lessons: groupLessons });
          }
          const unassigned = activeLessons.filter((l) => !assignedIds.has(l.id));
          if (unassigned.length > 0) {
            moduleGroups.push({ mod: null, lessons: unassigned });
          }
        } else {
          moduleGroups.push({ mod: null, lessons: activeLessons });
        }
        const orderedLessons = moduleGroups.flatMap((g) => g.lessons);

        const courseAccess = getLecturerItemAccessStatus(course.id, undefined, lec.id, undefined, nowMs);
        const isCoursePending = pendingSaleSet.has(`course:${course.id}`);
        const individualSum = computeSingleLessonsTotal(activeLessons);
        const savings = Math.max(0, individualSum - course.packagePrice);

        const isLessonWatched = (lid: string): boolean =>
          Boolean(
            lecturerLessonProgress[lid]?.watched ||
              currentUser?.studyProgress?.lecturerWatchedLessons?.[lid]
          );
        const getLessonResumePos = (lid: string): number =>
          Number(
            lecturerLessonProgress[lid]?.lastPositionSeconds ??
              currentUser?.studyProgress?.lecturerLessonPositions?.[lid] ??
              0
          );

        const activeLesson =
          (activeLessonId ? orderedLessons.find((l) => l.id === activeLessonId) : null) || null;
        const activeLessonMod = activeLesson?.moduleId
          ? activeModules.find((m) => m.id === activeLesson.moduleId)
          : undefined;
        const activeLessonAccess = activeLesson
          ? getLecturerItemAccessStatus(course.id, activeLesson.id, lec.id, activeLesson.moduleId, nowMs)
          : null;
        const canWatchSelected = Boolean(
          activeLesson &&
            (course.isFree ||
              activeLessonMod?.isFree ||
              activeLesson.isFreePreview ||
              activeLessonAccess?.hasAccess)
        );
        const firstFreePreview =
          orderedLessons.find((l) => {
            const lm = l.moduleId ? activeModules.find((m) => m.id === l.moduleId) : undefined;
            return Boolean(course.isFree || lm?.isFree || l.isFreePreview);
          }) || null;
        const thumbUrl =
          getSafeMediaImageUrl(course.thumbnailUrl) ||
          (orderedLessons[0] ? getYouTubeThumbnailUrl(orderedLessons[0].youtubeUrl) : null);

        const activeIdx = activeLesson
          ? orderedLessons.findIndex((l) => l.id === activeLesson.id)
          : -1;
        const nextRaw =
          activeIdx >= 0 && activeIdx + 1 < orderedLessons.length
            ? orderedLessons[activeIdx + 1]
            : null;
        const nextMod = nextRaw?.moduleId
          ? activeModules.find((m) => m.id === nextRaw.moduleId)
          : undefined;
        const nextAccess = nextRaw
          ? getLecturerItemAccessStatus(course.id, nextRaw.id, lec.id, nextRaw.moduleId, nowMs)
          : null;
        const nextLessonInfo: ProtectedVlcNextLessonInfo | null = nextRaw
          ? {
              id: nextRaw.id,
              lessonNumber: nextRaw.lessonNumber,
              title: nextRaw.title,
              youtubeUrl: nextRaw.youtubeUrl,
              durationText: nextRaw.durationText,
              price: nextRaw.price,
              canPlay: Boolean(
                course.isFree || nextMod?.isFree || nextRaw.isFreePreview || nextAccess?.hasAccess
              ),
            }
          : null;

        return (
          <div className="space-y-5">
            {/* Top Back Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewMode('teacher_profile')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-black text-[#092B63] cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{lec.fullName}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('teachers')}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-600 cursor-pointer"
                >
                  <span>සියලුම ගුරුවරුන්</span>
                </button>
              </div>
              <div className="text-xs font-bold text-slate-500">
                {course.courseType === 'class' ? 'Class' : 'Study Pack'}
                {course.batchYear ? ` · ${course.batchYear}` : ''}
              </div>
            </div>

            {/* Deep Blue Course Header Banner */}
            <div className="rounded-2xl bg-[#092B63] text-white p-6 sm:p-8 shadow-md space-y-3">
              <div className="text-[11px] font-black text-amber-300 uppercase tracking-wider">
                EPS Sri Lanka · {course.courseType === 'class' ? 'Online Class' : 'Study Pack'}
                {course.subject ? ` · ${course.subject}` : ''}
              </div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
                {course.title}
              </h2>
              {course.koreanTitle && (
                <p className="text-sm font-bold text-blue-100">{course.koreanTitle}</p>
              )}
              <div className="flex flex-wrap items-center gap-5 pt-1 text-xs font-bold text-blue-100 tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-amber-300" />
                  <span>Valid For: {formatValidityShortLabel(course.validityDays)}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Wallet className="w-4 h-4 text-amber-300" />
                  <span>
                    Fee: {course.isFree ? 'නොමිලේ (FREE)' : formatLkrCurrency(course.packagePrice)}
                  </span>
                </span>
                {courseAccess.hasAccess ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-300 tabular-nums">
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      Unlocked · {getRemainingCountdownParts(courseAccess.expiresAtIso, nowMs).formattedSinhala}
                    </span>
                  </span>
                ) : courseAccess.isExpired ? (
                  <span className="inline-flex items-center gap-1.5 text-rose-300">
                    <Lock className="w-4 h-4" />
                    <span>වලංගු කාලසීමාව අවසන් — නැවත මුදල් ගෙවා ලබා ගන්න</span>
                  </span>
                ) : null}
              </div>
            </div>

            {/* 2-Column Interactive Player Stage + Sticky Purchase Sidebar */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Protected VLC Video Stage & Description */}
              <div className="lg:col-span-8 space-y-4">
                <div
                  ref={playerStageRef}
                  className="bg-slate-950 rounded-2xl overflow-hidden border border-slate-200 shadow-sm"
                >
                  {canWatchSelected && activeLesson ? (
                    <ProtectedVlcYouTubePlayer
                      key={activeLesson.id}
                      lessonId={activeLesson.id}
                      courseId={course.id}
                      lessonTitle={activeLesson.title}
                      lessonNumber={activeLesson.lessonNumber}
                      youtubeUrl={activeLesson.youtubeUrl}
                      courseThumbnailUrl={thumbUrl || undefined}
                      initialPositionSeconds={getLessonResumePos(activeLesson.id)}
                      isWatched={isLessonWatched(activeLesson.id)}
                      nextLesson={nextLessonInfo}
                      onSelectNextLesson={(nextId) => {
                        recordStudyActivity('books_audio_video', 1, `lec_lesson_${nextId}`);
                        setActiveLessonId(nextId);
                      }}
                      onUnlockNextLesson={(nl) => {
                        const targetLesson = orderedLessons.find((x) => x.id === nl.id);
                        if (!targetLesson) return;
                        const tm = targetLesson.moduleId
                          ? activeModules.find((m) => m.id === targetLesson.moduleId)
                          : undefined;
                        if (course.isFree || tm?.isFree || targetLesson.isFreePreview) {
                          setActiveLessonId(targetLesson.id);
                          return;
                        }
                        if (course.allowSingleLessonPurchase && targetLesson.price > 0) {
                          openCheckout({
                            lecturer: lec,
                            course,
                            lesson: targetLesson,
                            scope: 'single_lesson',
                          });
                        } else {
                          openCheckout({
                            lecturer: lec,
                            course,
                            scope: 'full_package',
                          });
                        }
                      }}
                      onProgressUpdate={(pos, dur) => {
                        void saveLecturerLessonProgress({
                          courseId: course.id,
                          lessonId: activeLesson.id,
                          watchedSeconds: pos,
                          durationSeconds: dur,
                          lastPositionSeconds: pos,
                        });
                      }}
                      onMarkWatched={(dur) => {
                        void saveLecturerLessonProgress({
                          courseId: course.id,
                          lessonId: activeLesson.id,
                          watched: true,
                          watchedSeconds: dur,
                          durationSeconds: dur,
                          lastPositionSeconds: dur,
                        });
                      }}
                    />
                  ) : (
                    <div className="aspect-video w-full bg-linear-to-br from-slate-900 via-[#092B63] to-slate-950 flex flex-col items-center justify-center text-center p-6 text-white space-y-4">
                      <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center">
                        {course.isFree || courseAccess.hasAccess ? (
                          <PlayCircle className="w-7 h-7 text-amber-300" />
                        ) : (
                          <Lock className="w-7 h-7 text-amber-300" />
                        )}
                      </div>
                      <div className="space-y-1 max-w-md">
                        <div className="text-sm sm:text-base font-black">
                          {courseAccess.isExpired || activeLessonAccess?.isExpired
                            ? 'වලංගු කාලසීමාව අවසන් — නැවත මුදල් ගෙවා ලබා ගන්න'
                            : course.isFree || courseAccess.hasAccess
                            ? 'පහත පාඩම් ලැයිස්තුවෙන් ඔබට නැරඹිය යුතු පාඩම තෝරන්න'
                            : orderedLessons.length > 0
                            ? 'මෙම පාඨමාලාවේ වීඩියෝ නැරඹීමට පැකේජය, ප්‍රධාන පාඩම හෝ තනි ලෙසන්ස් එක මිලදී ගන්න'
                            : 'පාඩම් ඉක්මනින් එක් කෙරෙනු ඇත'}
                        </div>
                        <p className="text-xs text-blue-200">
                          {course.title} · {lec.fullName}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-2.5">
                        {firstFreePreview && (
                          <button
                            type="button"
                            onClick={() => setActiveLessonId(firstFreePreview.id)}
                            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                          >
                            <PlayCircle className="w-4 h-4" />
                            <span>නොමිලේ පාඩම නරඹන්න</span>
                          </button>
                        )}
                        {!course.isFree && !courseAccess.hasAccess && !isCoursePending && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                openCheckout({
                                  lecturer: lec,
                                  course,
                                  scope: 'full_package',
                                })
                              }
                              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
                            >
                              BUY ONLINE · {formatLkrCurrency(course.packagePrice)}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleToggleCartTarget({
                                  lecturer: lec,
                                  course,
                                  scope: 'full_package',
                                })
                              }
                              className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer ${
                                isInLecturerVideoCart(`course:${course.id}`)
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-white/15 hover:bg-white/25 text-white border border-white/25'
                              }`}
                            >
                              <ShoppingCart className="w-4 h-4" />
                              <span>
                                {isInLecturerVideoCart(`course:${course.id}`)
                                  ? 'Cart එකේ ඇත ✓'
                                  : 'Cart එකට දමන්න'}
                              </span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Course Description (No external YouTube links exposed) */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-black text-slate-900">{course.title}</h3>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Protected In-Site Streaming</span>
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                    {course.descriptionSinhala}
                  </p>
                </div>
              </div>

              {/* Right Purchase & Teacher Sidebar */}
              <div className="lg:col-span-4 space-y-4">
                {/* Purchase Summary Card */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-sm">
                  <div className="aspect-[16/9] rounded-xl overflow-hidden bg-amber-50 border border-amber-100 flex items-center justify-center">
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={course.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-1.5 text-amber-600">
                        <BookOpen className="w-10 h-10" />
                        <span className="text-[11px] font-black uppercase tracking-wider">
                          {course.courseType === 'class' ? 'Online Class' : 'Study Pack'}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 text-xs text-slate-700 tabular-nums">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-slate-500">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Valid for</span>
                      </span>
                      <span className="font-black text-slate-900">
                        {formatValidityShortLabel(course.validityDays)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-slate-500">
                        <Wallet className="w-3.5 h-3.5" />
                        <span>Fee</span>
                      </span>
                      <span
                        className={`font-black text-sm ${
                          course.isFree ? 'text-emerald-700' : 'text-[#092B63]'
                        }`}
                      >
                        {course.isFree ? 'නොමිලේ (FREE)' : formatLkrCurrency(course.packagePrice)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-slate-500">
                        <Video className="w-3.5 h-3.5" />
                        <span>Lessons</span>
                      </span>
                      <span className="font-black text-slate-900">{activeLessons.length}</span>
                    </div>
                  </div>

                  {!course.isFree && savings > 0 && course.allowSingleLessonPurchase && !courseAccess.hasAccess && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800 text-center">
                      තනි පාඩම් වෙන වෙනම ගැනීමට වඩා {formatLkrCurrency(savings)} ක් ඉතිරි වේ!
                    </div>
                  )}

                  {course.isFree ? (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-1 text-xs">
                      <div className="font-black flex items-center gap-1.5">
                        <Gift className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>සම්පූර්ණ පාඨමාලාවම නොමිලේ (Free Course)</span>
                      </div>
                      <p className="text-[11px] text-emerald-800">
                        ගිණුමක් නොමැතිව වුවද මෙහි ඇති සියලුම වීඩියෝ පාඩම් නොමිලේ නැරඹිය හැක.
                      </p>
                    </div>
                  ) : courseAccess.hasAccess ? (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-1.5 text-xs tabular-nums">
                      <div className="font-black flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>
                          {courseAccess.scope === 'year_package'
                            ? 'Complete Year Package Active'
                            : 'Course Package Active'}
                        </span>
                      </div>
                      <div className="px-2.5 py-2 rounded-lg bg-white border border-emerald-200 text-[#092B63] font-black text-xs flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>
                          {getRemainingCountdownParts(courseAccess.expiresAtIso, nowMs).formattedSinhala}
                        </span>
                      </div>
                      {courseAccess.expiresAtIso && (
                        <div className="text-[11px] font-semibold text-emerald-800">
                          අවසන් වන දිනය: {new Date(courseAccess.expiresAtIso).toLocaleString()}
                        </div>
                      )}
                    </div>
                  ) : courseAccess.isExpired ? (
                    <div className="space-y-2.5">
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-bold">
                        වලංගු කාලසීමාව අවසන් — නැවත මුදල් ගෙවා ලබා ගන්න.
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          openCheckout({
                            lecturer: lec,
                            course,
                            scope: 'full_package',
                          })
                        }
                        className="w-full py-3 rounded-xl bg-[#1D4ED8] hover:bg-[#092B63] text-white font-black text-xs uppercase tracking-wide cursor-pointer transition-colors"
                      >
                        RENEW ONLINE · {formatLkrCurrency(course.packagePrice)}
                      </button>
                    </div>
                  ) : isCoursePending ? (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-black text-center">
                      ඔබගේ ගෙවීම Admin අනුමැතිය පොරොත්තුවෙන් පවතී (Pending Verification)
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() =>
                          openCheckout({
                            lecturer: lec,
                            course,
                            scope: 'full_package',
                          })
                        }
                        className="w-full py-3 rounded-xl bg-[#1D4ED8] hover:bg-[#092B63] text-white font-black text-xs uppercase tracking-wide cursor-pointer transition-colors shadow-sm"
                      >
                        BUY ONLINE · {formatLkrCurrency(course.packagePrice)}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleToggleCartTarget({
                            lecturer: lec,
                            course,
                            scope: 'full_package',
                          })
                        }
                        className={`w-full py-2.5 rounded-xl border font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                          isInLecturerVideoCart(`course:${course.id}`)
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-slate-50 hover:bg-blue-50 text-[#092B63] border-slate-200'
                        }`}
                      >
                        {isInLecturerVideoCart(`course:${course.id}`) ? (
                          <>
                            <Check className="w-4 h-4" />
                            <span>Cart එකේ ඇත (ඉවත් කරන්න)</span>
                          </>
                        ) : (
                          <>
                            <ShoppingCart className="w-4 h-4" />
                            <span>Cart එකට දමන්න (Add to Cart)</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {!course.isFree &&
                    lec.fullYearPackageEnabled &&
                    Number(lec.fullYearPackagePrice || 0) > 0 &&
                    !courseAccess.hasAccess &&
                    !pendingSaleSet.has(`year:${lec.id}`) && (
                      <button
                        type="button"
                        onClick={() =>
                          openCheckout({
                            lecturer: lec,
                            scope: 'year_package',
                          })
                        }
                        className="w-full py-2 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-900 text-[11px] font-black cursor-pointer transition-colors"
                      >
                        හෝ {lec.fullYearPackageTitle || 'සම්පූර්ණ වසරේ පැකේජය'} ({formatLkrCurrency(lec.fullYearPackagePrice || 0)}) →
                      </button>
                    )}
                </div>

                {/* Teacher Mini Card */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs">
                  <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Teacher
                  </div>
                  <div className="flex items-center gap-3">
                    {lecPhoto ? (
                      <img
                        src={lecPhoto}
                        alt={lec.fullName}
                        className="w-12 h-12 rounded-full object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-[#092B63] text-amber-300 font-black text-sm flex items-center justify-center shrink-0">
                        {getNameInitials(lec.fullName)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-black text-slate-900 truncate">{lec.fullName}</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {lec.qualification || lec.subject || 'EPS Sri Lanka Lecturer'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewMode('teacher_profile')}
                    className="w-full py-2 rounded-xl border border-blue-200 hover:bg-blue-50 text-[#1D4ED8] text-xs font-black uppercase tracking-wide cursor-pointer transition-colors"
                  >
                    VIEW TEACHER
                  </button>
                </div>
              </div>
            </div>

            {/* Module-Grouped Lessons Curriculum (Gray = Watched, Green = Unwatched) */}
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200 px-5 py-4 flex flex-wrap items-center justify-between gap-2 shadow-xs">
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    පාඨමාලා පාඩම් මාලාව ({orderedLessons.length} Lessons)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    නරඹා අවසන් වූ පාඩම් අළු පැහැයෙන් (Watched) සහ තවම නොබැලූ පාඩම් කොළ පැහැයෙන් (Unwatched) පෙන්වයි.
                  </p>
                </div>
                {course.allowSingleLessonPurchase && !courseAccess.hasAccess && (
                  <span className="text-[11px] font-bold text-indigo-700">
                    ඔබට අවශ්‍ය ප්‍රධාන පාඩමක් හෝ තනි ලෙසන්ස් එකක් වුවද වෙනම මිලදී ගත හැක
                  </span>
                )}
              </div>

              {orderedLessons.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
                  මෙම පාඨමාලාව සඳහා පාඩම් තවමත් එක් කර නොමැත.
                </div>
              ) : (
                moduleGroups.map(({ mod, lessons: modLessons }) => {
                  const modWatchedCount = modLessons.filter((l) => isLessonWatched(l.id)).length;
                  const modAccess = mod
                    ? getLecturerItemAccessStatus(course.id, undefined, lec.id, mod.id, nowMs)
                    : null;
                  const isModPending = mod ? pendingSaleSet.has(`module:${mod.id}`) : false;
                  const modValidityDays = mod
                    ? resolveEffectiveValidityDays(mod.validityDays, course.validityDays)
                    : course.validityDays;

                  return (
                    <div
                      key={mod ? mod.id : 'general_lessons'}
                      className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs"
                    >
                      {mod && (
                        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2 py-0.5 rounded bg-[#092B63] text-white text-[10px] font-black uppercase tabular-nums">
                                Unit #{String(mod.moduleNumber).padStart(2, '0')}
                              </span>
                              <h4 className="text-sm font-black text-slate-900">{mod.title}</h4>
                              <span className="text-[11px] font-bold text-slate-500 tabular-nums">
                                · {modWatchedCount}/{modLessons.length} Watched
                              </span>
                            </div>
                            {mod.description && (
                              <p className="text-[11px] text-slate-600">{mod.description}</p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {course.isFree || mod.isFree ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-[11px] font-black">
                                <Gift className="w-3.5 h-3.5" />
                                <span>නොමිලේ පාඩම (Free Unit)</span>
                              </span>
                            ) : modAccess?.hasAccess && modAccess.scope === 'module_package' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-[11px] font-black tabular-nums">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>
                                  Unit Active ·{' '}
                                  {getRemainingCountdownParts(modAccess.expiresAtIso, nowMs).formattedCompact}
                                </span>
                              </span>
                            ) : isModPending ? (
                              <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-black">
                                Pending Unit Approval
                              </span>
                            ) : (
                              !courseAccess.hasAccess &&
                              Number(mod.price ?? 0) > 0 && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openCheckout({
                                        lecturer: lec,
                                        course,
                                        module: mod,
                                        scope: 'module_package',
                                      })
                                    }
                                    className="px-3 py-1.5 rounded-lg bg-[#092B63] hover:bg-[#164B9B] text-white text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                                  >
                                    <CreditCard className="w-3.5 h-3.5 text-amber-300" />
                                    <span>
                                      Buy Unit ({formatLkrCurrency(Number(mod.price ?? 0))} ·{' '}
                                      {formatValidityShortLabel(modValidityDays)})
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleToggleCartTarget({
                                        lecturer: lec,
                                        course,
                                        module: mod,
                                        scope: 'module_package',
                                      })
                                    }
                                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-black inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                                      isInLecturerVideoCart(`module:${mod.id}`)
                                        ? 'bg-emerald-600 text-white border-emerald-600'
                                        : 'bg-white hover:bg-blue-50 text-[#092B63] border-slate-300'
                                    }`}
                                  >
                                    <ShoppingCart className="w-3.5 h-3.5" />
                                    <span>
                                      {isInLecturerVideoCart(`module:${mod.id}`) ? 'In Cart' : 'Cart'}
                                    </span>
                                  </button>
                                </>
                              )
                            )}
                          </div>
                        </div>
                      )}

                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50/70 border-b border-slate-200 text-slate-500 font-black uppercase text-[10px] tracking-wider">
                            <tr>
                              <th className="px-4 py-3 w-14">ID</th>
                              <th className="px-4 py-3">LESSON NAME</th>
                              <th className="px-4 py-3">STATUS</th>
                              <th className="px-4 py-3">TYPE</th>
                              <th className="px-4 py-3">DURATION</th>
                              <th className="px-4 py-3">VALIDITY</th>
                              <th className="px-4 py-3 text-right">ACTION</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {modLessons.map((lesson) => {
                              const lessonAccess = getLecturerItemAccessStatus(
                                course.id,
                                lesson.id,
                                lec.id,
                                lesson.moduleId,
                                nowMs
                              );
                              const isFreeItem = Boolean(
                                course.isFree || mod?.isFree || lesson.isFreePreview
                              );
                              const canPlay = Boolean(isFreeItem || lessonAccess.hasAccess);
                              const isLessonPending = pendingSaleSet.has(`lesson:${lesson.id}`);
                              const effectiveValidity = resolveEffectiveValidityDays(
                                lesson.validityDays,
                                course.validityDays
                              );
                              const isSelected = activeLesson?.id === lesson.id;
                              const watched = isLessonWatched(lesson.id);

                              return (
                                <tr
                                  key={lesson.id}
                                  className={`transition-colors ${
                                    isSelected
                                      ? 'bg-blue-50/80'
                                      : watched
                                      ? 'bg-slate-50/70 hover:bg-slate-100/80'
                                      : 'hover:bg-emerald-50/40'
                                  }`}
                                >
                                  <td className="px-4 py-3.5 font-black text-slate-700 tabular-nums">
                                    {lesson.lessonNumber}
                                  </td>
                                  <td className="px-4 py-3.5">
                                    <div
                                      className={`font-bold flex flex-wrap items-center gap-1.5 ${
                                        watched ? 'text-slate-600' : 'text-slate-900'
                                      }`}
                                    >
                                      <span>{lesson.title}</span>
                                      {isFreeItem && (
                                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-black">
                                          නොමිලේ (Free)
                                        </span>
                                      )}
                                    </div>
                                    {lesson.description && (
                                      <p className="text-[11px] text-slate-500 mt-0.5">
                                        {lesson.description}
                                      </p>
                                    )}
                                  </td>
                                  <td className="px-4 py-3.5 whitespace-nowrap">
                                    {watched ? (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-200 text-slate-700 border border-slate-300 text-[10px] font-black whitespace-nowrap">
                                        <CheckCircle2 className="w-3 h-3 text-slate-600" />
                                        <span>Watched (බලා අවසන්)</span>
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-black whitespace-nowrap">
                                        <PlayCircle className="w-3 h-3 text-emerald-600" />
                                        <span>Unwatched (නොබැලූ)</span>
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-4 py-3.5 text-slate-600 font-semibold">
                                    <span className="inline-flex items-center gap-1">
                                      <FileText className="w-3.5 h-3.5 text-slate-400" />
                                      <span>{lesson.lessonType === 'tute' ? 'tute' : 'video'}</span>
                                    </span>
                                  </td>
                                  <td className="px-4 py-3.5 text-slate-700 font-semibold whitespace-nowrap tabular-nums">
                                    {lesson.durationText || '-'}
                                  </td>
                                  <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap tabular-nums">
                                    {isFreeItem ? (
                                      <span className="font-bold text-emerald-700">Free</span>
                                    ) : lessonAccess.hasAccess ? (
                                      <span className="font-bold text-emerald-700">
                                        {getRemainingCountdownParts(lessonAccess.expiresAtIso, nowMs).formattedCompact}
                                      </span>
                                    ) : lessonAccess.isExpired ? (
                                      <span className="font-bold text-rose-700">
                                        කාලසීමාව අවසන්
                                      </span>
                                    ) : (
                                      formatValidityShortLabel(effectiveValidity)
                                    )}
                                  </td>
                                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                                    {canPlay ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          recordStudyActivity(
                                            'books_audio_video',
                                            1,
                                            `lec_lesson_${lesson.id}`
                                          );
                                          setActiveLessonId(lesson.id);
                                          playerStageRef.current?.scrollIntoView({
                                            behavior: 'smooth',
                                            block: 'center',
                                          });
                                        }}
                                        className={`px-3 py-1.5 rounded-lg text-[11px] font-black inline-flex items-center gap-1 cursor-pointer ${
                                          isSelected
                                            ? 'bg-[#092B63] text-white'
                                            : watched
                                            ? 'bg-slate-600 hover:bg-slate-700 text-white'
                                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                        }`}
                                      >
                                        <PlayCircle className="w-3.5 h-3.5" />
                                        <span>
                                          {isSelected ? 'Playing' : watched ? 'නැවත බලන්න' : 'නරඹන්න'}
                                        </span>
                                      </button>
                                    ) : isLessonPending ? (
                                      <span className="text-[11px] font-bold text-amber-700">
                                        Pending Approval
                                      </span>
                                    ) : course.allowSingleLessonPurchase && lesson.price > 0 ? (
                                      <div className="inline-flex items-center gap-1.5 justify-end">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            openCheckout({
                                              lecturer: lec,
                                              course,
                                              lesson,
                                              scope: 'single_lesson',
                                            })
                                          }
                                          className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                                        >
                                          <CreditCard className="w-3.5 h-3.5" />
                                          <span>Buy ({formatLkrCurrency(lesson.price)})</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleToggleCartTarget({
                                              lecturer: lec,
                                              course,
                                              lesson,
                                              scope: 'single_lesson',
                                            })
                                          }
                                          title={
                                            isInLecturerVideoCart(`lesson:${lesson.id}`)
                                              ? 'Cart එකෙන් ඉවත් කරන්න'
                                              : 'Cart එකට දමන්න'
                                          }
                                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-black inline-flex items-center gap-1 cursor-pointer ${
                                            isInLecturerVideoCart(`lesson:${lesson.id}`)
                                              ? 'bg-emerald-600 text-white border-emerald-600'
                                              : 'bg-white hover:bg-blue-50 text-[#092B63] border-slate-300'
                                          }`}
                                        >
                                          {isInLecturerVideoCart(`lesson:${lesson.id}`) ? (
                                            <>
                                              <Check className="w-3.5 h-3.5" />
                                              <span>In Cart</span>
                                            </>
                                          ) : (
                                            <>
                                              <ShoppingCart className="w-3.5 h-3.5" />
                                              <span>+ Cart</span>
                                            </>
                                          )}
                                        </button>
                                      </div>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400">
                                        <Lock className="w-3.5 h-3.5" />
                                        <span>පැකේජය සමඟ</span>
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })()}

      {/* ==================== E-COMMERCE VIDEO CART DRAWER ==================== */}
      {cartDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col justify-between">
            <div className="bg-[#092B63] text-white p-4 sm:p-5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <ShoppingCart className="w-5 h-5 text-amber-300" />
                <div>
                  <h3 className="text-base font-black">Video Shopping Cart</h3>
                  <p className="text-[11px] text-blue-200 tabular-nums">
                    තෝරාගත් අයිතම {lecturerVideoCart.length}ක්
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCartDrawerOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {lecturerVideoCart.length === 0 ? (
                <div className="text-center py-14 space-y-2 text-xs text-slate-500">
                  <ShoppingCart className="w-10 h-10 text-slate-300 mx-auto" />
                  <div className="font-black text-slate-700">ඔබගේ Cart එක හිස්ය</div>
                  <p>පාඨමාලා, ප්‍රධාන පාඩම් හෝ තනි වීඩියෝ Cart එකට එක් කර එකවර ගෙවීම් සිදු කරන්න.</p>
                </div>
              ) : (
                lecturerVideoCart.map((item) => (
                  <div
                    key={item.key}
                    className="p-3 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="font-black text-slate-900 line-clamp-2">
                        {item.lessonTitle || item.moduleTitle || item.courseTitle}
                      </div>
                      {(item.lessonTitle || item.moduleTitle) && (
                        <div className="text-[11px] text-slate-600 truncate">{item.courseTitle}</div>
                      )}
                      <div className="text-[11px] text-slate-500 flex flex-wrap gap-2 tabular-nums">
                        <span>{item.lecturerName}</span>
                        <span>·</span>
                        <span>{formatValidityShortLabel(item.validityDays)}</span>
                      </div>
                      <div className="text-sm font-black text-[#092B63] tabular-nums">
                        {formatLkrCurrency(item.price)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromLecturerVideoCart(item.key)}
                      className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                      title="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {lecturerVideoCart.length > 0 && (
              <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-3">
                <div className="flex items-center justify-between text-sm font-black text-slate-900 tabular-nums">
                  <span>සම්පූර්ණ එකතුව (Total)</span>
                  <span className="text-lg text-[#092B63]">{formatLkrCurrency(cartTotalAmount)}</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={clearLecturerVideoCart}
                    className="py-2.5 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    Clear All
                  </button>
                  <button
                    type="button"
                    onClick={openCartCheckout}
                    className="col-span-2 py-2.5 px-4 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-black cursor-pointer"
                  >
                    Checkout කරන්න →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== UNIFIED CHECKOUT MODAL (SINGLE ITEM OR CART BATCH) WITH MANDATORY STUDENT ACCOUNT GATE ==================== */}
      {checkoutState && checkoutState.items.length > 0 && (() => {
        const items = checkoutState.items;
        const isBatch = items.length > 1;
        const firstItem = items[0];
        const needsStudentAuth = !currentUser || currentUser.role === 'guest';

        const checkoutTotal = items.reduce((sum, it) => sum + Number(it.price || 0), 0);
        const parsedPhItems = items
          .map((it) => ({
            item: it,
            parsed: it.payhereRaw ? parsePayHereLinkOrCode(it.payhereRaw) : null,
          }))
          .filter((x) => Boolean(x.parsed?.valid && x.parsed?.normalizedUrl));
        const hasAllPayhereLinks = parsedPhItems.length === items.length;

        const checkoutHeading = isBatch
          ? `Shopping Cart Checkout (${items.length} Items)`
          : firstItem.lessonTitle
          ? `${firstItem.courseTitle} · ${firstItem.lessonTitle}`
          : firstItem.moduleTitle
          ? `${firstItem.courseTitle} · ${firstItem.moduleTitle}`
          : firstItem.courseTitle;

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            <div className="relative w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden my-6">
              <div className="bg-[#092B63] text-white p-4 sm:p-5 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold text-amber-300 uppercase">
                    {isBatch
                      ? 'Video Cart Batch Checkout'
                      : firstItem.scope === 'year_package'
                      ? 'Complete Teacher Year Package'
                      : firstItem.scope === 'module_package'
                      ? 'Main Unit / Module Checkout'
                      : firstItem.scope === 'single_lesson'
                      ? 'Single Lesson Checkout'
                      : 'Course Package Checkout'}
                  </div>
                  <h3 className="text-base font-black">{checkoutHeading}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setCheckoutState(null)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 text-xs max-h-[84vh] overflow-y-auto">
                <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      {!isBatch && (
                        <div className="text-[11px] text-slate-600">
                          ගුරුවරයා: <strong>{firstItem.lecturerName}</strong>
                        </div>
                      )}
                      <div className="text-lg font-black text-[#092B63] tabular-nums">
                        ගෙවිය යුතු මුළු මුදල: {formatLkrCurrency(checkoutTotal)}
                      </div>
                      {!isBatch && (
                        <div className="text-[11px] font-bold text-indigo-800 flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          <span>
                            වලංගු කාලසීමාව: {formatValiditySinhalaLabel(firstItem.validityDays)}
                          </span>
                        </div>
                      )}
                    </div>
                    <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0" />
                  </div>

                  {isBatch && (
                    <div className="pt-2 border-t border-blue-200/70 space-y-1 max-h-28 overflow-y-auto">
                      {items.map((it) => (
                        <div
                          key={it.key}
                          className="flex items-center justify-between gap-2 text-[11px] text-slate-700 tabular-nums"
                        >
                          <span className="truncate">
                            · {it.lessonTitle || it.moduleTitle || it.courseTitle} ({it.lecturerName})
                          </span>
                          <span className="font-black text-[#092B63] shrink-0">
                            {formatLkrCurrency(it.price)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {needsStudentAuth ? (
                  <div className="space-y-4">
                    <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 space-y-1">
                      <div className="font-black flex items-center gap-1.5 text-xs">
                        <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                        <span>මිලදී ගැනීමට පෙර ගිණුම තහවුරු කරන්න (Mandatory Student Account)</span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-amber-900">
                        වීඩියෝ පාඨමාලා නැරඹීම සහ ඔබගේ වලංගු කාලසීමාව ආරක්ෂිතව සුරැකීම සඳහා අනිවාර්යයෙන්ම ගිණුමක් තිබිය යුතුය. දැනටමත් ගිණුමක් ඇත්නම් පිවිසෙන්න හෝ මෙතැනින්ම නව ගිණුමක් සාදන්න.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCheckoutAuthTab('register');
                          setAuthGateError('');
                        }}
                        className={`py-2.5 px-3 rounded-xl border font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer ${
                          checkoutAuthTab === 'register'
                            ? 'bg-[#092B63] text-white border-[#092B63]'
                            : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                        }`}
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>නව ගිණුමක් සාදන්න</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCheckoutAuthTab('login');
                          setAuthGateError('');
                        }}
                        className={`py-2.5 px-3 rounded-xl border font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer ${
                          checkoutAuthTab === 'login'
                            ? 'bg-[#092B63] text-white border-[#092B63]'
                            : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                        }`}
                      >
                        <LogIn className="w-4 h-4" />
                        <span>ගිණුමට පිවිසෙන්න (Login)</span>
                      </button>
                    </div>

                    {authGateError && (
                      <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold">
                        {authGateError}
                      </div>
                    )}

                    {checkoutAuthTab === 'register' ? (
                      <form onSubmit={handleInlineCheckoutRegister} className="space-y-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block font-bold text-slate-700 mb-1">සම්පූර්ණ නම *</label>
                            <input
                              type="text"
                              required
                              value={authRegName}
                              onChange={(e) => setAuthRegName(e.target.value)}
                              placeholder="ඔබගේ නම"
                              className="w-full px-3 py-2 rounded-xl border border-slate-300"
                            />
                          </div>
                          <div>
                            <label className="block font-bold text-slate-700 mb-1">
                              NIC අංකය (Username) *
                            </label>
                            <input
                              type="text"
                              required
                              value={authRegNic}
                              onChange={(e) => setAuthRegNic(e.target.value)}
                              placeholder="991234567V / 2001..."
                              className="w-full px-3 py-2 rounded-xl border border-slate-300"
                            />
                          </div>
                          <div>
                            <label className="block font-bold text-slate-700 mb-1">
                              WhatsApp අංකය (Password) *
                            </label>
                            <input
                              type="text"
                              required
                              value={authRegWhatsapp}
                              onChange={(e) => setAuthRegWhatsapp(e.target.value)}
                              placeholder="07XXXXXXXX"
                              className="w-full px-3 py-2 rounded-xl border border-slate-300"
                            />
                          </div>
                          <div>
                            <label className="block font-bold text-slate-700 mb-1">Email ලිපිනය *</label>
                            <input
                              type="email"
                              required
                              value={authRegEmail}
                              onChange={(e) => setAuthRegEmail(e.target.value)}
                              placeholder="name@example.com"
                              className="w-full px-3 py-2 rounded-xl border border-slate-300"
                            />
                          </div>
                        </div>
                        <button
                          type="submit"
                          disabled={authGateBusy}
                          className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-black text-xs cursor-pointer transition-colors"
                        >
                          {authGateBusy
                            ? 'ගිණුම සාදමින් පවතී...'
                            : 'ගිණුම සාදා ගෙවීම් පියවරට යන්න →'}
                        </button>
                      </form>
                    ) : (
                      <form onSubmit={handleInlineCheckoutLogin} className="space-y-3">
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">
                            NIC අංකය (Username) *
                          </label>
                          <input
                            type="text"
                            required
                            value={authLoginId}
                            onChange={(e) => setAuthLoginId(e.target.value)}
                            placeholder="ඔබගේ NIC අංකය"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">
                            WhatsApp අංකය (Password) *
                          </label>
                          <input
                            type="password"
                            required
                            value={authLoginPw}
                            onChange={(e) => setAuthLoginPw(e.target.value)}
                            placeholder="ඔබගේ WhatsApp අංකය"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={authGateBusy}
                          className="w-full py-3 rounded-xl bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-60 text-white font-black text-xs cursor-pointer transition-colors"
                        >
                          {authGateBusy ? 'පිවිසෙමින් පවතී...' : 'ගිණුමට පිවිස ගෙවීම සිදු කරන්න →'}
                        </button>
                      </form>
                    )}
                  </div>
                ) : (
                  <form onSubmit={handleConfirmPurchase} className="space-y-4">
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        ගිණුම තහවුරුයි: <strong>{currentUser.name}</strong> ({currentUser.username || currentUser.email})
                      </span>
                    </div>

                    {/* Payment Method Switcher */}
                    <div
                      className={`grid gap-2 ${
                        [
                          paymentMethodsVisibility.payhere,
                          paymentMethodsVisibility.bank,
                          paymentMethodsVisibility.qr,
                        ].filter(Boolean).length === 1
                          ? 'grid-cols-1'
                          : [
                              paymentMethodsVisibility.payhere,
                              paymentMethodsVisibility.bank,
                              paymentMethodsVisibility.qr,
                            ].filter(Boolean).length === 2
                          ? 'grid-cols-2'
                          : 'grid-cols-3'
                      }`}
                    >
                      {paymentMethodsVisibility.payhere && (
                        <button
                          type="button"
                          onClick={() => setPayMethod('payhere')}
                          className={`py-2 px-2 rounded-xl border font-bold text-[11px] flex flex-col items-center gap-1 cursor-pointer ${
                            payMethod === 'payhere'
                              ? 'bg-[#092B63] text-white border-[#092B63]'
                              : 'bg-white text-slate-700 border-slate-200'
                          }`}
                        >
                          <CreditCard className="w-4 h-4" />
                          <span>Card Payment (PayHere)</span>
                        </button>
                      )}
                      {paymentMethodsVisibility.bank && (
                        <button
                          type="button"
                          onClick={() => setPayMethod('bank')}
                          className={`py-2 px-2 rounded-xl border font-bold text-[11px] flex flex-col items-center gap-1 cursor-pointer ${
                            payMethod === 'bank'
                              ? 'bg-[#092B63] text-white border-[#092B63]'
                              : 'bg-white text-slate-700 border-slate-200'
                          }`}
                        >
                          <Building className="w-4 h-4" />
                          <span>Bank Transfer</span>
                        </button>
                      )}
                      {paymentMethodsVisibility.qr && (
                        <button
                          type="button"
                          onClick={() => setPayMethod('qr')}
                          className={`py-2 px-2 rounded-xl border font-bold text-[11px] flex flex-col items-center gap-1 cursor-pointer ${
                            payMethod === 'qr'
                              ? 'bg-[#092B63] text-white border-[#092B63]'
                              : 'bg-white text-slate-700 border-slate-200'
                          }`}
                        >
                          <QrCode className="w-4 h-4" />
                          <span>LankaQR</span>
                        </button>
                      )}
                    </div>

                    {payMethod === 'payhere' && (
                      <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 space-y-2.5">
                        <div className="font-black text-indigo-950 flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                          <span>PayHere Online Card / Wallet ගෙවීම (Visa / Master / FriMi / eZ Cash)</span>
                        </div>
                        <p className="text-[11px] text-indigo-900 leading-relaxed">
                          පහත බොත්තම ඔබූ වහාම ඔබගේ ඇණවුම ඩේටාබේස් එකෙහි සටහන් වී PayHere ආරක්ෂිත ගෙවීම් ද්වාරය විවෘත වේ. ගෙවීම සම්පූර්ණ වූ පසු Admin විසින් <strong>PayHere Payment Signature</strong> අනුමත කළ සැණින් වීඩියෝ ප්‍රවේශය හිමිවේ. (PayHere {lecturerPayoutSettings.payhereFeePercent}% ගාස්තුව අදාළ වේ.)
                        </p>
                        {hasAllPayhereLinks && parsedPhItems.length > 0 && (
                          <div className="pt-1 border-t border-indigo-200/70 space-y-1.5">
                            <div className="text-[10px] font-bold text-indigo-800">
                              හෝ පහත සෘජු PayHere Link එක භාවිතා කර Reference අංකය ඇතුළත් කරන්න:
                            </div>
                            {parsedPhItems.map(({ item, parsed }) => (
                              <button
                                key={item.key}
                                type="button"
                                onClick={() => {
                                  if (!parsed?.normalizedUrl) return;
                                  openSafeExternalLink(parsed.normalizedUrl);
                                  setPayhereOpenedUrl(parsed.normalizedUrl);
                                }}
                                className="w-full py-2 px-3 rounded-xl bg-white hover:bg-indigo-100 border border-indigo-300 text-indigo-900 font-black flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span className="truncate">
                                  Direct PayHere Link (
                                  {isBatch ? `${item.lessonTitle || item.moduleTitle || item.courseTitle}: ` : ''}
                                  {formatLkrCurrency(item.price)})
                                </span>
                              </button>
                            ))}
                            {payhereOpenedUrl && (
                              <div className="text-[11px] font-bold text-emerald-700">
                                PayHere පිටුව විවෘත කෙරුණි. ගෙවීමෙන් පසු Payment ID ඇතුළත් කර පහත බොත්තම ඔබා Admin වෙත යොමු කරන්න.
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {payMethod === 'bank' && paymentMethodsVisibility.bank && activeBanks.length > 0 && (
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                        <div className="font-bold text-slate-800">බැංකු ගිණුම් විස්තර:</div>
                        {activeBanks.slice(0, 3).map((b) => {
                          const logo = getSafeMediaImageUrl(b.logoUrl);
                          return (
                            <div key={b.id} className="flex items-center gap-2.5 text-[11px] text-slate-700 bg-white border border-slate-200 rounded-lg p-2">
                              {logo && (
                                <img
                                  src={logo}
                                  alt={`${b.bankName} Logo`}
                                  referrerPolicy="no-referrer"
                                  className="w-8 h-8 rounded object-contain bg-white border border-slate-100 shrink-0"
                                />
                              )}
                              <div className="min-w-0">
                                <div>
                                  <strong>{b.bankName}</strong> {b.branch ? `(${b.branch})` : ''}
                                </div>
                                <div className="truncate">
                                  {b.accountName} · <span className="font-mono font-bold">{b.accountNumber}</span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {payMethod === 'qr' && paymentMethodsVisibility.qr && activeQrs.length > 0 && (
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-2">
                        <div className="font-bold text-slate-800">{activeQrs[0].title}</div>
                        {getSafeMediaImageUrl(activeQrs[0].qrCodeUrl) && (
                          <img
                            src={getSafeMediaImageUrl(activeQrs[0].qrCodeUrl)!}
                            alt={activeQrs[0].title}
                            className="w-36 h-36 mx-auto rounded-xl border border-slate-200 object-contain bg-white"
                          />
                        )}
                      </div>
                    )}

                    {checkoutError && (
                      <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold">
                        {checkoutError}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">සම්පූර්ණ නම *</label>
                        <input
                          type="text"
                          required
                          value={studentName}
                          onChange={(e) => setStudentName(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">WhatsApp අංකය *</label>
                        <input
                          type="text"
                          required
                          value={studentWhatsapp}
                          onChange={(e) => setStudentWhatsapp(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Email ලිපිනය *</label>
                        <input
                          type="email"
                          required
                          value={studentEmail}
                          onChange={(e) => setStudentEmail(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          {payMethod === 'payhere' ? 'PayHere Reference (විකල්ප)' : 'Transaction / Slip Ref *'}
                        </label>
                        <input
                          type="text"
                          value={txId}
                          onChange={(e) => setTxId(e.target.value)}
                          placeholder={payMethod === 'payhere' ? '3200...' : 'Receipt No'}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                        />
                      </div>
                    </div>

                    {(payMethod === 'bank' || payMethod === 'qr') && (
                      <label className="flex items-center gap-2 p-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 cursor-pointer">
                        <Upload className="w-4 h-4 text-[#092B63]" />
                        <span className="font-bold text-slate-700 truncate">
                          {slipFile ? slipFile.name : 'ගෙවීම් රිසිට්පත (Slip Image) තෝරන්න'}
                        </span>
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          className="hidden"
                          onChange={(e) => setSlipFile(e.target.files?.[0] || null)}
                        />
                      </label>
                    )}

                    <button
                      type="submit"
                      disabled={checkoutBusy}
                      className="w-full py-3 rounded-xl bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-60 text-white font-black text-sm cursor-pointer transition-colors"
                    >
                      {checkoutBusy
                        ? 'සැකසෙමින් පවතී...'
                        : payMethod === 'payhere'
                        ? hasAllPayhereLinks && txId.trim().length > 0
                          ? 'PayHere ගෙවීම් විස්තර Admin වෙත යොමු කරන්න'
                          : `PayHere මගින් ගෙවන්න · ${formatLkrCurrency(checkoutTotal)} →`
                        : 'බැංකු / QR ගෙවීම Admin වෙත යොමු කරන්න'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
