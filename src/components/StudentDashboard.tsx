import React, { useEffect, useMemo, useRef, useState } from 'react';
import { doesStudentOwnOrder, useApp } from '../context/AppContext';
import { UBTExamSimulator } from './UBTExamSimulator';
import { QuestionsPractice } from './QuestionsPractice';
import { DictionarySection } from './DictionarySection';
import { FreeResourcesSection } from './FreeResourcesSection';
import { VideoPackageSection } from './VideoPackageSection';
import { SupportTicketPage } from './SupportTicketPage';
import { BeginnerKoreanSection } from './BeginnerKoreanSection';
import { StudentProgressAnalyticsHero } from './StudentProgressAnalyticsHero';
import { formatLkrCurrency, getSaleExpiryStatus } from '../utils/lecturerUtils';
import {
  evaluateTargetPlanEligibility,
  getPackageExpiryStatus,
} from '../utils/packageValidity';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  CreditCard,
  FileQuestion,
  Film,
  GraduationCap,
  Headphones,
  LayoutDashboard,
  LifeBuoy,
  Lock,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Timer,
  TrendingUp,
  Unlock,
  Video,
  X,
  Languages,
} from 'lucide-react';
import {
  BEGINNER_TEXTBOOK_CHAPTER_META,
  PackageTier,
  VIDEO_COURSE_PRICES,
} from '../types';

type DashboardCategory = 'overview' | 'beginner' | 'ubt_exam' | 'questions' | 'dictionary' | 'books' | 'videos' | 'package' | 'reviews' | 'support';

interface CategoryMeta {
  id: DashboardCategory;
  label: string;
  englishLabel: string;
  description: string;
  descriptionEn: string;
  group: 'main' | 'practice' | 'resources' | 'account';
}

export const StudentDashboard: React.FC = () => {
  const {
    currentUser,
    examAttempts,
    packages,
    orders,
    exams,
    questions,
    dictionaryWords,
    videoPackages,
    lecturers,
    lecturerSales,
    activeView,
    setActiveView,
    openEpsService,
    setActiveExamId,
    setActiveModal,
    setSelectedCheckoutPackage,
    openPlanCheckout,
    studentStudyProgress,
    syncStudyProgress,
    setTargetBeginnerModule,
    acknowledgeBeginnerUnlock,
    packageUsageSummary,
    hasVideoPackageAccess,
    hasPendingVideoOrder,
    reviews,
    submitStudentReview,
    acknowledgeApprovedReviewNotification,
    setNotification,
    menuLanguage,
    setMenuLanguage,
    logout,
    questionsCount,
    dictionaryCount,
    ensureMyAttemptsLoaded,
    ensureMyOrdersLoaded,
  } = useApp();

  const isSi = menuLanguage === 'si';

  const [activeCategory, setActiveCategory] = useState<DashboardCategory>('overview');
  const [mobileCategoriesOpen, setMobileCategoriesOpen] = useState(false);

  // Paid-student review form state
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewDistrict, setReviewDistrict] = useState('');
  const [reviewStatusLabel, setReviewStatusLabel] = useState('');
  const [reviewText, setReviewText] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [acceptedReviewNotice, setAcceptedReviewNotice] = useState(false);
  const acknowledgedNoticeIdsRef = useRef<Set<string>>(new Set());

  // Lazy-load logged-in student's own exam attempts and orders on dashboard mount
  useEffect(() => {
    if (currentUser?.role === 'student') {
      void ensureMyAttemptsLoaded();
      void ensureMyOrdersLoaded();
    }
  }, [currentUser?.role, currentUser?.id, ensureMyAttemptsLoaded, ensureMyOrdersLoaded]);

  // Sync external Header navigation (activeView) with Dashboard Category
  useEffect(() => {
    if (activeView === 'beginner') {
      setActiveCategory('beginner');
    } else if (activeView === 'ubt_exam') {
      setActiveCategory('ubt_exam');
    } else if (activeView === 'questions') {
      setActiveCategory('questions');
    } else if (activeView === 'dictionary') {
      setActiveCategory('dictionary');
    } else if (activeView === 'books' || activeView === 'audio') {
      setActiveCategory('books');
    } else if (activeView === 'videos') {
      setActiveCategory('videos');
    } else if (activeView === 'support') {
      setActiveCategory('support');
    } else if (activeView === 'dashboard') {
      setActiveCategory((prev) => (prev === 'package' ? 'package' : 'overview'));
    }
  }, [activeView]);

  const handleSelectCategory = (cat: DashboardCategory) => {
    setActiveCategory(cat);
    setMobileCategoriesOpen(false);

    if (cat === 'overview' || cat === 'package') {
      setActiveView('dashboard');
    } else if (cat === 'beginner') {
      setActiveView('beginner');
    } else if (cat === 'ubt_exam') {
      setActiveView('ubt_exam');
    } else if (cat === 'questions') {
      setActiveView('questions');
    } else if (cat === 'dictionary') {
      setActiveView('dictionary');
    } else if (cat === 'books') {
      setActiveView('books');
    } else if (cat === 'videos') {
      setActiveView('videos');
    } else if (cat === 'support') {
      setActiveView('support');
    }

    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const userAttempts = useMemo(
    () => examAttempts.filter((a) => a.userId === currentUser?.id),
    [examAttempts, currentUser?.id]
  );

  const avgScore =
    userAttempts.length > 0
      ? Math.round(userAttempts.reduce((acc, curr) => acc + curr.totalScore, 0) / userAttempts.length)
      : 0;

  const highestScore =
    userAttempts.length > 0 ? Math.max(...userAttempts.map((a) => a.totalScore)) : 0;

  const avgReadingPct = useMemo(() => {
    if (userAttempts.length === 0) return 0;
    const totalR = userAttempts.reduce((acc, a) => acc + a.readingScore, 0);
    return Math.min(100, Math.round((totalR / (userAttempts.length * 100)) * 100));
  }, [userAttempts]);

  const avgListeningPct = useMemo(() => {
    if (userAttempts.length === 0) return 0;
    const totalL = userAttempts.reduce((acc, a) => acc + a.listeningScore, 0);
    return Math.min(100, Math.round((totalL / (userAttempts.length * 100)) * 100));
  }, [userAttempts]);

  const isInactiveStudent = currentUser?.role === 'student' && currentUser.isActive !== true;
  const userTier: PackageTier = currentUser?.packageTier || 'free';
  const validUntil = currentUser?.packageValidUntil || 'free';
  const isExpiredStudent =
    currentUser?.role === 'student' && !isInactiveStudent && validUntil === 'expired';
  const hasPaidExamResultAccess = Boolean(
    currentUser &&
      (currentUser.role === 'admin' ||
        (currentUser.isActive === true &&
          userTier !== 'free' &&
          validUntil !== 'expired' &&
          validUntil !== 'pending'))
  );

  // Free Student Beginner 24-Hour Drip Unlock Status & Live Countdown
  const [dashNowMs, setDashNowMs] = useState<number>(() => Date.now());
  const dashSyncedUnlockRef = useRef<string>('');
  const isFreeActiveStudent = Boolean(
    currentUser?.role === 'student' && !isInactiveStudent && !hasPaidExamResultAccess
  );
  const beginnerCompletedMap = studentStudyProgress?.beginnerCompletedChapters || {};
  const beginnerUnlockedCount = Math.max(
    1,
    Math.min(5, studentStudyProgress?.beginnerUnlockedCount || 1)
  );
  const beginnerNextUnlockIso = studentStudyProgress?.beginnerNextUnlockAt || null;
  const beginnerNextUnlockMs = beginnerNextUnlockIso ? Date.parse(beginnerNextUnlockIso) : NaN;
  const hasBeginnerCountdown =
    isFreeActiveStudent && beginnerUnlockedCount < 5 && !Number.isNaN(beginnerNextUnlockMs);
  const beginnerMsRemaining = hasBeginnerCountdown
    ? Math.max(0, beginnerNextUnlockMs - dashNowMs)
    : 0;

  useEffect(() => {
    if (!hasBeginnerCountdown) return;
    setDashNowMs(Date.now());
    const timerId = window.setInterval(() => {
      setDashNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timerId);
  }, [hasBeginnerCountdown]);

  useEffect(() => {
    if (!hasBeginnerCountdown || !beginnerNextUnlockIso) return;
    if (dashNowMs >= beginnerNextUnlockMs && dashSyncedUnlockRef.current !== beginnerNextUnlockIso) {
      dashSyncedUnlockRef.current = beginnerNextUnlockIso;
      void syncStudyProgress();
    }
  }, [hasBeginnerCountdown, beginnerNextUnlockIso, dashNowMs, beginnerNextUnlockMs, syncStudyProgress]);

  const beginnerNewlyUnlockedChapterId =
    isFreeActiveStudent &&
    studentStudyProgress?.beginnerNewlyUnlockedChapterId &&
    studentStudyProgress.beginnerSeenUnlockChapterId !==
      studentStudyProgress.beginnerNewlyUnlockedChapterId &&
    !beginnerCompletedMap[studentStudyProgress.beginnerNewlyUnlockedChapterId]
      ? studentStudyProgress.beginnerNewlyUnlockedChapterId
      : isFreeActiveStudent &&
        beginnerUnlockedCount > 1 &&
        !beginnerCompletedMap[`chapter${beginnerUnlockedCount}`]
      ? `chapter${beginnerUnlockedCount}`
      : null;

  const beginnerNewlyUnlockedMeta = beginnerNewlyUnlockedChapterId
    ? BEGINNER_TEXTBOOK_CHAPTER_META.find((m) => m.id === beginnerNewlyUnlockedChapterId)
    : null;

  const beginnerWaitingChapterMeta =
    hasBeginnerCountdown && beginnerUnlockedCount < 5
      ? BEGINNER_TEXTBOOK_CHAPTER_META.find((m) => m.num === beginnerUnlockedCount + 1)
      : null;

  const formatDashCountdown = (ms: number) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  // Free students get Dashboard Progress Charts visible for 7 days from account activation
  const freeChartWindow = useMemo(() => {
    if (!currentUser || currentUser.role !== 'student' || userTier !== 'free') {
      return { allowed: true, daysLeft: Infinity, daysElapsed: 0 };
    }
    const anchorRaw = currentUser.activatedAt || currentUser.createdAt;
    if (!anchorRaw) return { allowed: true, daysLeft: 7, daysElapsed: 0 };
    const anchorMs = new Date(anchorRaw).getTime();
    if (Number.isNaN(anchorMs)) return { allowed: true, daysLeft: 7, daysElapsed: 0 };
    const elapsed = Math.max(0, Math.floor((Date.now() - anchorMs) / 86400000));
    const left = Math.max(0, 7 - elapsed);
    return { allowed: elapsed < 7, daysLeft: left, daysElapsed: elapsed };
  }, [currentUser, userTier]);

  const canViewDashboardProgressCharts =
    !isInactiveStudent &&
    (currentUser?.role === 'admin' || hasPaidExamResultAccess || freeChartWindow.allowed);

  // Immediate exam results shown for all completed exams on active accounts
  const canViewDashboardSummaryScores = !isInactiveStudent;
  const currentPkg = packages.find((p) => p.tier === userTier);
  const dailyLimitDisplay = packageUsageSummary.questions.isUnlimited
    ? '∞'
    : packageUsageSummary.questions.limit;
  const ubtLimitDisplay = packageUsageSummary.ubt.isUnlimited
    ? '∞'
    : packageUsageSummary.ubt.limit;
  const dictLimitDisplay = packageUsageSummary.dictionary.isUnlimited
    ? '∞'
    : packageUsageSummary.dictionary.limit;
  const audioLimitDisplay = packageUsageSummary.audio.isUnlimited
    ? '∞'
    : packageUsageSummary.audio.limit;
  const packageExpiryStatus = useMemo(
    () => getPackageExpiryStatus(currentUser),
    [currentUser]
  );

  const validityInfo = useMemo(() => {
    if (isInactiveStudent || packageExpiryStatus.isPending) {
      return {
        shortText: 'Pending Approval',
        statusColor: 'text-amber-700',
        label: isSi
          ? 'Admin අනුමැතිය බලාපොරොත්තුවෙන් (Pending Activation)'
          : 'Pending Admin Activation',
      };
    }
    if (packageExpiryStatus.isExpired) {
      return {
        shortText: 'Expired · Free Plan',
        statusColor: 'text-red-700',
        label: isSi
          ? 'පැකේජ කාලසීමාව අවසන් (Free සැලැස්ම)'
          : 'Package Expired (Free Plan)',
      };
    }
    if (packageExpiryStatus.tier === 'free') {
      return {
        shortText: 'Free Plan',
        statusColor: 'text-emerald-700',
        label: isSi ? 'නොමිලේ සැලැස්ම (Free Plan)' : 'Free Plan Active',
      };
    }
    const daysLeft = packageExpiryStatus.daysRemaining ?? 0;
    const expStr = packageExpiryStatus.expiresAt || '';
    return {
      shortText: daysLeft > 0 ? `Exp: ${expStr} (${daysLeft}d)` : 'Expiring Today',
      statusColor: daysLeft <= 2 ? 'text-amber-700' : 'text-emerald-700',
      label: isSi
        ? `වලංගු කාලය: ${expStr} දක්වා (තව දින ${daysLeft} ක්)`
        : `Valid until: ${expStr} (${daysLeft} days left)`,
    };
  }, [isInactiveStudent, packageExpiryStatus, isSi]);

  const studentOrders = useMemo(() => {
    if (!currentUser) return [];
    return orders.filter((o) => doesStudentOwnOrder(currentUser, o));
  }, [orders, currentUser]);

  const activeVideoCategoriesCount = useMemo(
    () => videoPackages.filter((v) => v.isActive).length,
    [videoPackages]
  );

  const hasPaidReviewEligibility = Boolean(
    currentUser &&
      (currentUser.role === 'admin' ||
        (currentUser.isActive === true &&
          (hasPaidExamResultAccess ||
            hasVideoPackageAccess ||
            studentOrders.some((o) => o.status === 'approved'))))
  );

  const mySubmittedReviews = useMemo(() => {
    if (!currentUser) return [];
    const uid = currentUser.id;
    const uname = (currentUser.username || '').trim().toLowerCase();
    return reviews.filter((r) => {
      if (r.approvalStatus === 'rejected') return false;
      return (uid && r.studentId === uid) || (uname && r.studentUsername?.toLowerCase() === uname);
    });
  }, [reviews, currentUser]);

  useEffect(() => {
    if (activeCategory === 'reviews' && !hasPaidReviewEligibility) {
      setActiveCategory('overview');
    }
  }, [activeCategory, hasPaidReviewEligibility]);

  useEffect(() => {
    if (!currentUser) return;
    const uid = currentUser.id;
    const uname = (currentUser.username || '').trim().toLowerCase();
    const unnotified = reviews.filter(
      (r) =>
        r.approvalStatus === 'approved' &&
        r.isVisible &&
        !r.notifiedAccepted &&
        !acknowledgedNoticeIdsRef.current.has(r.id) &&
        ((uid && r.studentId === uid) || (uname && r.studentUsername?.toLowerCase() === uname))
    );
    if (unnotified.length === 0) return;

    const ids = unnotified.map((r) => r.id);
    ids.forEach((id) => acknowledgedNoticeIdsRef.current.add(id));
    setAcceptedReviewNotice(true);
    setNotification('ඔබගේ ඇගයීම වෙබ් සයිට් එකට එකතු කරන ලදි');
    void acknowledgeApprovedReviewNotification(ids);
  }, [reviews, currentUser, acknowledgeApprovedReviewNotification, setNotification]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasPaidReviewEligibility || isSubmittingReview) return;
    setIsSubmittingReview(true);
    try {
      const res = await submitStudentReview({
        rating: reviewRating,
        description: reviewText,
        district: reviewDistrict,
        koreanStatus: reviewStatusLabel,
      });
      if (res.ok) {
        setReviewText('');
        setReviewRating(5);
        setReviewDistrict('');
        setReviewStatusLabel('');
      }
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const categories: CategoryMeta[] = [
    {
      id: 'overview',
      label: 'ප්‍රධාන පුවරුව',
      englishLabel: 'Overview & Progress',
      description: 'ඔබගේ දෛනික ප්‍රගතිය, ලකුණු සහ කෙටි මගපෙන්වීම්',
      descriptionEn: 'Your daily progress, exam scores & quick study overview',
      group: 'main',
    },
    {
      id: 'beginner',
      label: 'මුල සිට ඉගෙනුම',
      englishLabel: 'Zero-to-EPS Self Study',
      description: 'අක්ෂර මාලාව, වේලාව, ව්‍යාකරණ 88 සහ සංස්කෘතික පාඩම් 60',
      descriptionEn: 'Hangul alphabet, numbers, 88 grammar patterns & 60 textbook units',
      group: 'resources',
    },
    {
      id: 'ubt_exam',
      label: 'UBT ආදර්ශ විභාග',
      englishLabel: 'UBT Mock Exams',
      description: 'සැබෑ EPS-TOPIK UBT විභාග ආකෘතියෙන් පරීක්ෂණ කරන්න',
      descriptionEn: 'Practice with realistic timed EPS-TOPIK UBT mock exams',
      group: 'practice',
    },
    {
      id: 'questions',
      label: 'ප්‍රශ්න බැංකුව',
      englishLabel: 'Question Bank (2000+)',
      description: 'කියවීම සහ ඇසීම ප්‍රශ්න පරිච්ඡේද අනුව පුහුණු වන්න',
      descriptionEn: 'Practice reading and listening questions by chapter',
      group: 'practice',
    },
    {
      id: 'dictionary',
      label: 'කොරියානු ඩික්ෂනරිය',
      englishLabel: 'KR-SI Dictionary',
      description: 'කොරියානු වචන, උච්චාරණය සහ සිංහල තේරුම් සොයන්න',
      descriptionEn: 'Search Korean words, phonetics & Sinhala meanings',
      group: 'resources',
    },
    {
      id: 'books',
      label: 'පොත් සහ ශබ්ද පට',
      englishLabel: 'Books & Audio Pack',
      description: 'නොමිලේ EPS-TOPIK පොත් PDF සහ MP3 ශ්‍රව්‍ය පට',
      descriptionEn: 'Free EPS-TOPIK textbooks (PDF) and MP3 audio tracks',
      group: 'resources',
    },
    {
      id: 'videos',
      label: 'ගුරුවරුන් සහ වීඩියෝ',
      englishLabel: 'Teachers & Video Courses',
      description: 'ප්‍රවීණ ගුරුවරුන්ගේ වීඩියෝ පාඨමාලා සහ සම්පූර්ණ වීඩියෝ පාඨමාලා පැකේජය',
      descriptionEn: 'Expert lecturer courses & full video lesson packages',
      group: 'resources',
    },
    {
      id: 'package',
      label: 'මගේ පැකේජය සහ ගෙවීම්',
      englishLabel: 'My Plan & Orders',
      description: 'පැකේජ වලංගු කාලය, දෛනික සීමාවන් සහ ගෙවීම් විස්තර',
      descriptionEn: 'Plan validity, daily usage limits & payment history',
      group: 'account',
    },
    ...(hasPaidReviewEligibility
      ? [
          {
            id: 'reviews' as DashboardCategory,
            label: 'වෙබ් අඩවිය ඇගයීම',
            englishLabel: 'Rate & Review Site',
            description: 'ඔබගේ වටිනා අදහස් සහ තරු ඇගයීම ලබා දෙන්න',
            descriptionEn: 'Share your feedback and star rating for EPS Sri Lanka',
            group: 'account' as const,
          },
        ]
      : []),
    {
      id: 'support',
      label: 'පාරිභෝගික සහය (Support)',
      englishLabel: 'Complaints & Help',
      description: 'පැමිණිලි, දෝෂ වාර්තා සහ සහය ලබා ගැනීම',
      descriptionEn: 'Submit support tickets, bug reports & get help',
      group: 'account',
    },
  ];

  const activeCategoryMeta = categories.find((c) => c.id === activeCategory) || categories[0];

  const getCategoryIcon = (id: DashboardCategory, isActive: boolean) => {
    const cls = `w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-500'}`;
    switch (id) {
      case 'overview':
        return <LayoutDashboard className={cls} />;
      case 'beginner':
        return <Languages className={cls} />;
      case 'ubt_exam':
        return <GraduationCap className={cls} />;
      case 'questions':
        return <FileQuestion className={cls} />;
      case 'dictionary':
        return <Search className={cls} />;
      case 'books':
        return <BookOpen className={cls} />;
      case 'videos':
        return <Film className={cls} />;
      case 'package':
        return <CreditCard className={cls} />;
      case 'reviews':
        return <Star className={cls} />;
      case 'support':
        return <LifeBuoy className={cls} />;
    }
  };

  const getCategoryCount = (id: DashboardCategory) => {
    switch (id) {
      case 'beginner':
        return isSi ? 'නොමිලේ' : 'Free';
      case 'ubt_exam':
        return `${exams.length}`;
      case 'questions':
        return `${questionsCount || questions.length}`;
      case 'dictionary':
        return `${dictionaryCount || dictionaryWords.length}`;
      case 'books':
        return 'PDF';
      case 'videos':
        return hasVideoPackageAccess
          ? isSi
            ? 'සක්‍රියයි ✓'
            : 'Active ✓'
          : `${isSi ? 'රු.' : 'LKR'} ${VIDEO_COURSE_PRICES[userTier].toLocaleString()}`;
      case 'package':
        return userTier.toUpperCase();
      default:
        return null;
    }
  };

  const renderMenuGroups = () => {
    const groups: { key: CategoryMeta['group']; title: string }[] = [
      { key: 'main', title: isSi ? 'ප්‍රධාන' : 'Main' },
      { key: 'practice', title: isSi ? 'විභාග සහ පුහුණු' : 'Exams & Practice' },
      { key: 'resources', title: isSi ? 'ඉගෙනුම් සම්පත්' : 'Learning Resources' },
      { key: 'account', title: isSi ? 'ගිණුම' : 'Account' },
    ];

    return (
      <div className="space-y-5">
        {groups.map((grp) => {
          const items = categories.filter((c) => c.group === grp.key);
          return (
            <div key={grp.key} className="space-y-1">
              <div className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                {grp.title}
              </div>
              <div className="space-y-1">
                {items.map((item) => {
                  const isActive = activeCategory === item.id;
                  const countBadge = getCategoryCount(item.id);
                  const isLockedTab =
                    isInactiveStudent &&
                    item.id !== 'overview' &&
                    item.id !== 'package' &&
                    item.id !== 'support';
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={isLockedTab}
                      onClick={() => !isLockedTab && handleSelectCategory(item.id)}
                      className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-bold transition-colors ${
                        isLockedTab
                          ? 'opacity-45 bg-slate-50 text-slate-400 cursor-not-allowed'
                          : isActive
                          ? 'bg-[#092B63] text-white shadow-xs cursor-pointer'
                          : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 cursor-pointer'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        {getCategoryIcon(item.id, isActive && !isLockedTab)}
                        <span className="truncate whitespace-nowrap">
                          {isSi ? item.label : item.englishLabel}
                        </span>
                      </span>
                      {isLockedTab ? (
                        <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      ) : countBadge ? (
                        <span
                          className={`text-[10px] font-bold tabular-nums shrink-0 ${
                            isActive ? 'text-blue-100' : 'text-slate-600'
                          }`}
                        >
                          {countBadge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const chartBars = useMemo(() => {
    if (userAttempts.length > 0) {
      return userAttempts
        .slice(0, 6)
        .reverse()
        .map((att, idx) => {
          const pct = Math.max(12, Math.min(100, Math.round((att.totalScore / 200) * 100)));
          return {
            label: `විභාග ${idx + 1}`,
            score: att.totalScore,
            height: `${pct}%`,
          };
        });
    }
    return [
      { label: 'ආරම්භය', score: 0, height: '14%' },
      { label: 'පුහුණු 1', score: 0, height: '14%' },
      { label: 'පුහුණු 2', score: 0, height: '14%' },
      { label: 'අද', score: 0, height: '14%' },
    ];
  }, [userAttempts]);

  return (
    <section className="bg-slate-50 min-h-[calc(100vh-7rem)] py-6 sm:py-8">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Desktop Left Category Menu Sidebar */}
          <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-white border border-slate-200 rounded-2xl p-4 sticky top-32 space-y-6">
            {/* Student Profile Block */}
            <div className="pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#092B63] text-white flex items-center justify-center font-black text-base shrink-0">
                  {currentUser?.name?.slice(0, 1) || 'S'}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-slate-900 truncate">
                    {currentUser?.name || (isSi ? 'සිසුවා' : 'Student')}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {currentUser?.username || currentUser?.whatsapp}
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between text-[11px] font-semibold bg-slate-50 border border-slate-200/80 rounded-lg px-2.5 py-1.5">
                <span className="text-slate-600 uppercase font-bold">{userTier} Plan</span>
                <span className={`${validityInfo.statusColor} tabular-nums`}>
                  {validityInfo.shortText}
                </span>
              </div>

              {/* Menu Language Switcher */}
              <div className="mt-2.5 flex items-center justify-between gap-2 bg-slate-50 border border-slate-200/80 rounded-lg px-2.5 py-1.5">
                <span className="text-[11px] font-bold text-slate-600 truncate">
                  {isSi ? 'මෙනු භාෂාව' : 'Menu'}
                </span>
                <div
                  role="group"
                  aria-label="Dashboard Menu Language"
                  className="inline-flex items-center rounded-md border border-slate-200 bg-white p-0.5 shrink-0"
                >
                  <button
                    type="button"
                    onClick={() => setMenuLanguage('si')}
                    className={`px-2 py-0.5 rounded text-[10px] font-extrabold transition-colors cursor-pointer ${
                      isSi ? 'bg-[#092B63] text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    සිංහල
                  </button>
                  <button
                    type="button"
                    onClick={() => setMenuLanguage('en')}
                    className={`px-2 py-0.5 rounded text-[10px] font-extrabold transition-colors cursor-pointer ${
                      !isSi ? 'bg-[#092B63] text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    EN
                  </button>
                </div>
              </div>
            </div>

            {/* Grouped Category Navigation */}
            <nav aria-label="Student Dashboard Categories">{renderMenuGroups()}</nav>

            {/* Footer Upgrade & Logout */}
            <div className="pt-4 border-t border-slate-100 space-y-2">
              {userTier !== 'premium' && (
                <button
                  onClick={() => {
                    setSelectedCheckoutPackage('premium');
                    setActiveModal('checkout');
                  }}
                  className="w-full py-2.5 px-3 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isSi ? 'පැකේජය Upgrade කරන්න' : 'Upgrade Package'}</span>
                </button>
              )}
              <button
                onClick={logout}
                className="w-full py-2 px-3 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{isSi ? 'ගිණුමෙන් ඉවත් වන්න' : 'Logout'}</span>
              </button>

              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] text-slate-500">
                <a
                  href="/notifications"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    e.preventDefault();
                    setActiveView('notices');
                  }}
                  className="font-semibold text-[#092B63] hover:underline"
                >
                  {isSi ? 'දැන්වීම්' : 'Notifications'}
                </a>
                <span aria-hidden="true">·</span>
                <a
                  href="/eps-services"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    e.preventDefault();
                    openEpsService('all');
                  }}
                  className="font-semibold text-[#092B63] hover:underline"
                >
                  {isSi ? 'EPS සේවා' : 'EPS Services'}
                </a>
                <span aria-hidden="true">·</span>
                <a
                  href="/terms"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    e.preventDefault();
                    setActiveView('terms');
                  }}
                  className="hover:text-[#092B63] hover:underline"
                >
                  {isSi ? 'නීති රීති' : 'Terms'}
                </a>
                <span aria-hidden="true">·</span>
                <a
                  href="/privacy"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    e.preventDefault();
                    setActiveView('privacy');
                  }}
                  className="hover:text-[#092B63] hover:underline"
                >
                  {isSi ? 'පෞද්ගලිකත්වය' : 'Privacy'}
                </a>
                <span aria-hidden="true">·</span>
                <a
                  href="/refund"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                    e.preventDefault();
                    setActiveView('refund');
                  }}
                  className="hover:text-[#092B63] hover:underline"
                >
                  {isSi ? 'මුදල් ආපසු' : 'Refund Policy'}
                </a>
              </div>
            </div>
          </aside>

          {/* Main Workspace Area */}
          <div className="flex-1 min-w-0 w-full space-y-5">
            {/* Mobile / Tablet Category Menu Bar */}
            <div className="lg:hidden w-full max-w-full overflow-hidden bg-white border border-slate-200 rounded-2xl p-3 space-y-3">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <div className="w-9 h-9 rounded-lg bg-[#092B63] text-white flex items-center justify-center font-black text-sm shrink-0">
                    {currentUser?.name?.slice(0, 1) || 'S'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-extrabold text-slate-900 truncate">
                      {currentUser?.name || (isSi ? 'සිසුවා' : 'Student')}
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-1 min-w-0">
                      <span className="font-bold uppercase text-[#092B63] shrink-0">{userTier}</span>
                      <span className="shrink-0">·</span>
                      <span className={`${validityInfo.statusColor} truncate`}>{validityInfo.shortText}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <div
                    role="group"
                    aria-label="Mobile Dashboard Menu Language"
                    className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => setMenuLanguage('si')}
                      className={`px-2 py-1.5 rounded-lg text-[10px] font-extrabold transition-colors cursor-pointer ${
                        isSi ? 'bg-[#092B63] text-white' : 'text-slate-600'
                      }`}
                    >
                      සිං
                    </button>
                    <button
                      type="button"
                      onClick={() => setMenuLanguage('en')}
                      className={`px-2 py-1.5 rounded-lg text-[10px] font-extrabold transition-colors cursor-pointer ${
                        !isSi ? 'bg-[#092B63] text-white' : 'text-slate-600'
                      }`}
                    >
                      EN
                    </button>
                  </div>

                  <button
                    onClick={() => setMobileCategoriesOpen((prev) => !prev)}
                    className="px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    {mobileCategoriesOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                    <span>{isSi ? 'මෙනුව' : 'Menu'}</span>
                  </button>
                </div>
              </div>

              {/* Quick Wrap Category Strip on Mobile & Tablet (zero clipping) */}
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pb-0.5 min-w-0">
                {categories.map((cat) => {
                  const isActive = activeCategory === cat.id;
                  const isLockedTab =
                    isInactiveStudent &&
                    cat.id !== 'overview' &&
                    cat.id !== 'package' &&
                    cat.id !== 'support';
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      disabled={isLockedTab}
                      onClick={() => !isLockedTab && handleSelectCategory(cat.id)}
                      className={`max-w-full px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-bold sm:whitespace-nowrap flex items-center gap-1.5 transition-colors ${
                        isLockedTab
                          ? 'bg-slate-100 text-slate-400 opacity-50 cursor-not-allowed'
                          : isActive
                          ? 'bg-[#092B63] text-white cursor-pointer'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer'
                      }`}
                    >
                      {isLockedTab ? (
                        <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      ) : (
                        getCategoryIcon(cat.id, isActive)
                      )}
                      <span className="truncate">{isSi ? cat.label : cat.englishLabel}</span>
                    </button>
                  );
                })}
              </div>

              {/* Expandable Full Grouped Mobile Category Menu */}
              {mobileCategoriesOpen && (
                <div className="pt-3 border-t border-slate-100">
                  {renderMenuGroups()}
                </div>
              )}
            </div>

            {/* Contextual Breadcrumb & Status Header */}
            <div className="bg-white border border-slate-200 rounded-2xl px-4 sm:px-5 py-3.5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold">
                  <button
                    onClick={() => handleSelectCategory('overview')}
                    className="hover:text-[#092B63] transition-colors cursor-pointer"
                  >
                    {isSi ? 'ශිෂ්‍ය පුවරුව' : 'Student Dashboard'}
                  </button>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                  <span className="text-[#092B63] font-bold">
                    {isSi ? activeCategoryMeta.label : activeCategoryMeta.englishLabel}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  {isSi ? activeCategoryMeta.description : activeCategoryMeta.descriptionEn}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <Calendar className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>{validityInfo.label}</span>
                </div>

                {activeCategory !== 'overview' ? (
                  <button
                    onClick={() => handleSelectCategory('overview')}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-[#092B63] bg-slate-100 hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isSi ? '← ප්‍රධාන පුවරුවට' : '← Back to Overview'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isInactiveStudent}
                    onClick={() => !isInactiveStudent && handleSelectCategory('ubt_exam')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                      isInactiveStudent
                        ? 'bg-slate-400 opacity-60 cursor-not-allowed'
                        : 'bg-[#092B63] hover:bg-[#164B9B] cursor-pointer'
                    }`}
                  >
                    {isInactiveStudent && <Lock className="w-3.5 h-3.5" />}
                    <span>{isSi ? 'UBT විභාගයක් අරඹන්න' : 'Start a UBT Exam'}</span>
                    {!isInactiveStudent && <ArrowRight className="w-3.5 h-3.5" />}
                  </button>
                )}
              </div>
            </div>

            {acceptedReviewNotice && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-emerald-950">
                    ඔබගේ ඇගයීම වෙබ් සයිට් එකට එකතු කරන ලදි
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAcceptedReviewNotice(false)}
                  className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer"
                  aria-label="Close notice"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {isInactiveStudent && (
              <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-300 text-amber-800 flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="inline-block px-2 py-0.5 rounded-md bg-amber-200/80 text-amber-950 text-[10px] font-black uppercase tracking-wider">
                      Pending Admin Activation
                    </div>
                    <h2 className="text-sm sm:text-base font-black text-amber-950">
                      ඔබගේ ගිණුම Admin අනුමැතිය බලාපොරොත්තුවෙන් පවතී
                    </h2>
                    <p className="text-xs text-amber-900 leading-relaxed max-w-2xl">
                      ලියාපදිංචි වූ නව ගිණුම් Admin විසින් සක්‍රිය කරන තෙක් UBT විභාග, ප්‍රශ්න බැංකුව, ඩික්ෂනරිය, පොත් සහ වීඩියෝ පාඨමාලා අගුලු දමා ඇත. ඔබ පැකේජයක් සඳහා ගෙවීමක් කර ඇත්නම් Admin විසින් එය පරීක්ෂා කර සක්‍රිය කරනු ඇත.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleSelectCategory('package')}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#092B63] text-white hover:bg-[#164B9B] cursor-pointer"
                  >
                    මගේ පැකේජය සහ ගෙවීම්
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectCategory('support')}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white border border-amber-300 text-amber-900 hover:bg-amber-100 cursor-pointer"
                  >
                    සහය අමතන්න (Support)
                  </button>
                </div>
              </div>
            )}

            {isExpiredStudent && (
              <div className="bg-rose-50 border border-rose-300 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-rose-100 border border-rose-300 text-rose-700 flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="inline-block px-2 py-0.5 rounded-md bg-rose-200/80 text-rose-950 text-[10px] font-black uppercase tracking-wider">
                      Package Expired Notification
                    </div>
                    <h2 className="text-sm sm:text-base font-black text-rose-950">
                      ඔබගේ පැකේජයේ කාලසීමාව අවසන් වී ඇත
                    </h2>
                    <p className="text-xs text-rose-900 leading-relaxed max-w-2xl">
                      දැනට ඔබගේ ගිණුම නොමිලේ සැලැස්මේ (Free Plan) සීමාවන්ට අනුව ක්‍රියාත්මක වේ. පෙර පැවති සම්පූර්ණ පහසුකම් නැවත ලබාගැනීමට පැකේජය අලුත් කරන්න.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCheckoutPackage('silver');
                      setActiveModal('checkout');
                    }}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold bg-[#C51D3A] text-white hover:bg-rose-700 cursor-pointer"
                  >
                    පැකේජය අලුත් කරන්න →
                  </button>
                </div>
              </div>
            )}

            {/* ==================== CATEGORY 1: OVERVIEW ==================== */}
            {activeCategory === 'overview' && (
              <div
                className={
                  isInactiveStudent
                    ? 'space-y-6 opacity-45 pointer-events-none select-none grayscale-[25%]'
                    : 'space-y-6'
                }
                aria-disabled={isInactiveStudent}
              >
                {/* Welcome Summary Strip */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-5">
                  <div className="space-y-1">
                    <h1 className="text-xl sm:text-2xl font-black text-slate-900">
                      ආයුබෝවන්, {currentUser?.name || 'සිසුවා'}!
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600">
                      ඔබගේ EPS-TOPIK UBT විභාග සූදානම සඳහා අවශ්‍ය සියලුම අංග වම් පස කැටගරි මෙනුවෙන් පහසුවෙන් තෝරාගන්න.
                    </p>
                    <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span>
                        පැකේජය: <strong className="text-[#092B63] uppercase">{userTier}</strong>
                      </span>
                      <span>·</span>
                      <span className="tabular-nums">
                        අද UBT විභාග: <strong>{packageUsageSummary.ubt.used}/{ubtLimitDisplay}</strong>
                      </span>
                      <span>·</span>
                      <span className="tabular-nums">
                        අද ප්‍රශ්න: <strong>{packageUsageSummary.questions.used}/{dailyLimitDisplay}</strong>
                      </span>
                      <span>·</span>
                      <span className="tabular-nums">
                        අද ඩික්ෂනරි සෙවුම්: <strong>{packageUsageSummary.dictionary.used}/{dictLimitDisplay}</strong>
                      </span>
                      <span>·</span>
                      <span className="tabular-nums">
                        අද Audio සෙවුම්: <strong>{packageUsageSummary.audio.used}/{audioLimitDisplay}</strong>
                      </span>
                    </div>
                  </div>

                  {userTier !== 'premium' && (
                    <button
                      onClick={() => {
                        setSelectedCheckoutPackage('premium');
                        setActiveModal('checkout');
                      }}
                      className="w-full md:w-auto px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 transition-colors sm:whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span>Premium වෙත Upgrade කරන්න</span>
                    </button>
                  )}
                </div>

                {/* Free Student Beginner Lesson Unlock Notification / 24h Countdown */}
                {isFreeActiveStudent && beginnerNewlyUnlockedMeta && (
                  <div className="bg-emerald-50 border-2 border-emerald-400 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                        <Unlock className="w-5 h-5" />
                      </div>
                      <div className="space-y-1">
                        <div className="text-[11px] font-black uppercase tracking-wider text-emerald-800">
                          නව කොරියානු පාඩම අන්ලොක් විය!
                        </div>
                        <h2 className="text-sm sm:text-base font-black text-emerald-950">
                          {beginnerNewlyUnlockedMeta.titleSi} දැන් අන්ලොක් වී ඇත!
                        </h2>
                        <p className="text-xs text-emerald-900 leading-relaxed">
                          ඔබගේ පැය 24 කාලසීමාව සම්පූර්ණ වී මෙම පාඩම විවෘත කර ඇත. දැන්ම එම පාඩම කරන්න.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setTargetBeginnerModule(beginnerNewlyUnlockedMeta.id);
                        void acknowledgeBeginnerUnlock(beginnerNewlyUnlockedMeta.id);
                        handleSelectCategory('beginner');
                      }}
                      className="w-full sm:w-auto px-5 py-3 rounded-xl text-xs font-black text-white bg-emerald-700 hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      එම පාඩම දැන්ම කරන්න →
                    </button>
                  </div>
                )}

                {isFreeActiveStudent && hasBeginnerCountdown && beginnerWaitingChapterMeta && (
                  <div className="bg-blue-50/90 border border-blue-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#092B63] text-white flex items-center justify-center shrink-0">
                        <Timer className="w-5 h-5 text-amber-300" />
                      </div>
                      <div className="space-y-0.5">
                        <div className="text-xs font-black text-[#092B63]">
                          මුල සිට කොරියානු · ඊළඟ පාඩම අන්ලොක් වීමට ඉතිරි කාලය
                        </div>
                        <p className="text-xs text-slate-700">
                          <strong>{beginnerWaitingChapterMeta.shortTitleSi}</strong> පැය 24කින් ස්වයංක්‍රීයව විවෘත වේ:{' '}
                          <span className="font-mono font-black text-sm text-[#092B63] tabular-nums ml-1">
                            {formatDashCountdown(beginnerMsRemaining)}
                          </span>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCheckoutPackage('silver');
                        setActiveModal('checkout');
                      }}
                      className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-extrabold text-white bg-[#092B63] hover:bg-[#164B9B] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Unlimited පාඩම් විවෘත කරන්න →
                    </button>
                  </div>
                )}

                {/* Top-of-Dashboard Multi-Section Student Progress Analytics */}
                <StudentProgressAnalyticsHero
                  onNavigateCategory={(cat) => handleSelectCategory(cat)}
                />

                {/* Complete Paid Video Course Add-on Card */}
                <div className="bg-[#092B63] bg-gradient-to-br from-[#092B63] via-[#0F397D] to-[#164B9B] text-white rounded-2xl p-4 sm:p-6 shadow-md border border-blue-900/40">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                    <div className="space-y-2.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase bg-amber-400 text-slate-900 px-2.5 py-0.5 rounded">
                          <Film className="w-3.5 h-3.5" />
                          <span>Video Course Add-on</span>
                        </span>
                        <span className="text-[11px] font-bold bg-white/15 text-blue-100 px-2.5 py-0.5 rounded">
                          {hasVideoPackageAccess
                            ? '✓ ඔබට මෙම පැකේජය සක්‍රියයි (Active)'
                            : hasPendingVideoOrder
                            ? '⏳ ගෙවීම පරීක්ෂා වෙමින් පවතී'
                            : 'වෙනම මිලදී ගත යුතු විශේෂ පාඨමාලාවකි'}
                        </span>
                      </div>

                      <h2 className="text-lg sm:text-xl font-black text-white">
                        සම්පූර්ණ වීඩියෝ පාඨමාලාව (Complete Course)
                      </h2>
                      <p className="text-xs sm:text-sm text-blue-100 leading-relaxed max-w-2xl">
                        EPS-TOPIK නිල පෙළපොත් 1 සහ 2 හි සියලුම පාඩම් සරල සිංහලෙන්. Silver, Gold සහ Premium පැකේජ ලබාගත් සිසුන්ද මෙම වීඩියෝ පාඨමාලාව වෙනම මුදල් ගෙවා ලබාගත යුතුය.
                      </p>

                      {/* 4-Tier Price Comparison Strip */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 max-w-2xl">
                        {(['free', 'silver', 'gold', 'premium'] as PackageTier[]).map((tierKey) => {
                          const isYours = userTier === tierKey;
                          const labelMap: Record<PackageTier, string> = {
                            free: 'Free සිසුන්ට',
                            silver: 'Silver සිසුන්ට',
                            gold: 'Gold සිසුන්ට',
                            premium: 'Premium සිසුන්ට',
                          };
                          return (
                            <div
                              key={tierKey}
                              className={`rounded-xl px-3 py-2 border text-left ${
                                isYours
                                  ? 'bg-amber-400 text-slate-900 border-amber-300 shadow-xs'
                                  : 'bg-white/10 text-white border-white/15'
                              }`}
                            >
                              <div className={`text-[10px] font-bold ${isYours ? 'text-slate-900' : 'text-blue-100'}`}>
                                {labelMap[tierKey]} {isYours ? '(ඔබ)' : ''}
                              </div>
                              <div className="text-sm font-black tabular-nums">
                                රු. {VIDEO_COURSE_PRICES[tierKey].toLocaleString()}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-col sm:items-end gap-2 shrink-0">
                      <div className="bg-white/10 border border-white/20 rounded-xl px-4 py-2.5 text-left sm:text-right">
                        <div className="text-[11px] font-bold text-blue-200">
                          ඔබගේ ගිණුම ({userTier.toUpperCase()}) සඳහා මිල
                        </div>
                        <div className="text-2xl font-black text-amber-300 tabular-nums">
                          රු. {VIDEO_COURSE_PRICES[userTier].toLocaleString()}{' '}
                          <span className="text-xs font-bold text-white">/ Life Time</span>
                        </div>
                      </div>

                      {hasVideoPackageAccess ? (
                        <button
                          onClick={() => handleSelectCategory('videos')}
                          className="w-full sm:w-auto px-5 py-3 rounded-xl text-xs font-black text-slate-900 bg-emerald-400 hover:bg-emerald-300 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Video className="w-4 h-4" />
                          <span>වීඩියෝ පාඨමාලා නරඹන්න →</span>
                        </button>
                      ) : hasPendingVideoOrder ? (
                        <button
                          onClick={() => handleSelectCategory('videos')}
                          className="w-full sm:w-auto px-5 py-3 rounded-xl text-xs font-black text-amber-900 bg-amber-300 hover:bg-amber-200 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Clock className="w-4 h-4" />
                          <span>අනුමැතිය පරීක්ෂා වෙමින් (විස්තර බලන්න)</span>
                        </button>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          <button
                            onClick={() => {
                              setSelectedCheckoutPackage('video_course');
                              setActiveModal('checkout');
                            }}
                            className="w-full sm:w-auto px-4 sm:px-5 py-3 rounded-xl text-xs font-black text-slate-900 bg-amber-400 hover:bg-amber-300 transition-colors flex items-center justify-center text-center gap-2 cursor-pointer"
                          >
                            <Film className="w-4 h-4 shrink-0" />
                            <span>දැන්ම ලබාගන්න (රු. {VIDEO_COURSE_PRICES[userTier].toLocaleString()}) →</span>
                          </button>
                          <button
                            onClick={() => handleSelectCategory('videos')}
                            className="w-full sm:w-auto px-4 py-3 rounded-xl text-xs font-bold text-white bg-white/15 hover:bg-white/25 transition-colors cursor-pointer text-center"
                          >
                            විස්තර බලන්න
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Quick-Access Study Categories Grid */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h2 className="text-sm font-black text-slate-900">ඉගෙනුම් කැටගරි (Quick Categories)</h2>
                    <span className="text-xs text-slate-500">කැටගරියක් මත ක්ලික් කර කෙලින්ම පිවිසෙන්න</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    <button
                      onClick={() => handleSelectCategory('beginner')}
                      className="bg-white border border-slate-200 hover:border-[#C51D3A] rounded-2xl p-5 text-left transition-colors group cursor-pointer flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-rose-50 text-[#C51D3A] flex items-center justify-center">
                          <Languages className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-bold text-emerald-700">
                          {hasPaidExamResultAccess
                            ? 'Unlimited ✓'
                            : beginnerNewlyUnlockedMeta
                            ? 'නව පාඩමක් විවෘතයි!'
                            : 'පැය 24 Unlock'}
                        </span>
                      </div>
                      <div>
                        <div className="text-sm font-extrabold text-slate-900 group-hover:text-[#C51D3A] transition-colors">
                          මුල සිට ඉගෙනුම
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          අක්ෂර මාලාව, වේලාව, ව්‍යාකරණ 88 සහ සංස්කෘතික පාඩම් 60 පැවරුම් සමඟ.
                        </p>
                      </div>
                    </button>

                    <button
                      onClick={() => handleSelectCategory('ubt_exam')}
                      className="bg-white border border-slate-200 hover:border-[#092B63] rounded-2xl p-5 text-left transition-colors group cursor-pointer flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#092B63] flex items-center justify-center">
                          <GraduationCap className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-bold text-[#092B63] tabular-nums">
                          විභාග {exams.length}
                        </span>
                      </div>
                      <div>
                        <div className="text-sm font-extrabold text-slate-900 group-hover:text-[#092B63] transition-colors">
                          UBT ආදර්ශ විභාග
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          කාල සීමාව සහ ලකුණු ගණනය සමග සැබෑ UBT විභාග අත්දැකීම.
                        </p>
                      </div>
                    </button>

                    <button
                      onClick={() => handleSelectCategory('questions')}
                      className="bg-white border border-slate-200 hover:border-emerald-600 rounded-2xl p-5 text-left transition-colors group cursor-pointer flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                          <FileQuestion className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-bold text-emerald-700 tabular-nums">
                          ප්‍රශ්න {questionsCount || questions.length}+
                        </span>
                      </div>
                      <div>
                        <div className="text-sm font-extrabold text-slate-900 group-hover:text-emerald-700 transition-colors">
                          ප්‍රශ්න බැංකුව
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          Reading සහ Listening ප්‍රශ්න පරිච්ඡේද අනුව පුහුණු වන්න.
                        </p>
                      </div>
                    </button>

                    <button
                      onClick={() => handleSelectCategory('dictionary')}
                      className="bg-white border border-slate-200 hover:border-amber-600 rounded-2xl p-5 text-left transition-colors group cursor-pointer flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                          <Search className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-bold text-amber-700 tabular-nums">
                          වචන {dictionaryCount || dictionaryWords.length}+
                        </span>
                      </div>
                      <div>
                        <div className="text-sm font-extrabold text-slate-900 group-hover:text-amber-700 transition-colors">
                          කොරියානු ඩික්ෂනරිය
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          කොරියානු වචනවල සිංහල තේරුම සහ හඬ උච්චාරණය.
                        </p>
                      </div>
                    </button>

                    <button
                      onClick={() => handleSelectCategory('books')}
                      className="bg-white border border-slate-200 hover:border-blue-600 rounded-2xl p-5 text-left transition-colors group cursor-pointer flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">
                          <Headphones className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-bold text-sky-700">PDF + MP3</span>
                      </div>
                      <div>
                        <div className="text-sm font-extrabold text-slate-900 group-hover:text-sky-700 transition-colors">
                          පොත් සහ ශබ්ද පට
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          EPS-TOPIK නිල පෙළපොත් PDF සහ Listening ශ්‍රව්‍ය පැකේජය.
                        </p>
                      </div>
                    </button>

                    <button
                      onClick={() => handleSelectCategory('videos')}
                      className="bg-white border border-slate-200 hover:border-indigo-600 rounded-2xl p-5 text-left transition-colors group cursor-pointer flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
                          <Video className="w-5 h-5" />
                        </div>
                        <span
                          className={`text-xs font-bold tabular-nums ${
                            hasVideoPackageAccess ? 'text-emerald-700' : 'text-indigo-700'
                          }`}
                        >
                          {hasVideoPackageAccess
                            ? '2 Years Active ✓'
                            : `රු. ${VIDEO_COURSE_PRICES[userTier].toLocaleString()} · 2 Years`}
                        </span>
                      </div>
                      <div>
                        <div className="text-sm font-extrabold text-slate-900 group-hover:text-indigo-700 transition-colors">
                          සම්පූර්ණ වීඩියෝ පාඨමාලාව
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          {hasVideoPackageAccess
                            ? `වීඩියෝ කැටගරි ${activeVideoCategoriesCount || 1} ක් · තෝරාගෙන නරඹන්න.`
                            : `ඔබට (${userTier.toUpperCase()}) රු. ${VIDEO_COURSE_PRICES[userTier].toLocaleString()} (2 Years)`}
                        </p>
                      </div>
                    </button>

                    <button
                      onClick={() => handleSelectCategory('support')}
                      className="bg-white border border-slate-200 hover:border-[#092B63] rounded-2xl p-5 text-left transition-colors group cursor-pointer flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#092B63] flex items-center justify-center">
                          <LifeBuoy className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-bold text-[#092B63]">Support Form</span>
                      </div>
                      <div>
                        <div className="text-sm font-extrabold text-slate-900 group-hover:text-[#092B63] transition-colors">
                          පාරිභෝගික සහය &amp; පැමිණිලි
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          ගැටලු, දෝෂ වාර්තා හෝ Screenshot / PDF යොමු කරන්න.
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveView('notices')}
                      className="bg-white border border-slate-200 hover:border-amber-500 rounded-2xl p-5 text-left transition-colors group cursor-pointer flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                          <Bell className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-bold text-amber-700">Live Notifications</span>
                      </div>
                      <div>
                        <div className="text-sm font-extrabold text-slate-900 group-hover:text-amber-700 transition-colors">
                          Notifications සහ විශේෂ දැන්වීම්
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          නවතම Notifications, විශේෂ නිවේදන සහ පැකේජ දීමනා කියවන්න.
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => openEpsService('all')}
                      className="bg-white border border-slate-200 hover:border-emerald-600 rounded-2xl p-5 text-left transition-colors group cursor-pointer flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                          <Compass className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-bold text-emerald-700">SLBFE &amp; HRD</span>
                      </div>
                      <div>
                        <div className="text-sm font-extrabold text-slate-900 group-hover:text-emerald-700 transition-colors">
                          EPS විභාග සේවා, Admission &amp; NEWS
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          ලියාපදිංචිය, Admission, විභාග දින, Passport සේවා සහ SLBFE NEWS.
                        </p>
                      </div>
                    </button>
                  </div>
                </div>

                {/* 4 Core KPI Stat Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-500">අද කළ ප්‍රශ්න ගණන</span>
                      <FileQuestion className="w-4 h-4 text-[#092B63]" />
                    </div>
                    <div className="text-3xl font-black text-[#092B63] tabular-nums">
                      {packageUsageSummary.questions.used}{' '}
                      <span className="text-xs font-semibold text-slate-500">/ {dailyLimitDisplay}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {packageUsageSummary.questions.isUnlimited
                        ? 'දිනකට සීමාවකින් තොරව පුහුණු විය හැක'
                        : `අද ඉතිරි ප්‍රශ්න: ${packageUsageSummary.questions.remaining}`}
                    </p>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-500">මෙතෙක් කළ මුළු ප්‍රශ්න</span>
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    </div>
                    <div className="text-3xl font-black text-slate-900 tabular-nums">
                      {currentUser?.totalQuestionsSolved || 0}
                    </div>
                    <p className="text-[11px] text-slate-500">ප්‍රශ්න 2,000+ බැංකුව ඇසුරින්</p>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-500">සාමාන්‍ය UBT ලකුණු</span>
                      <GraduationCap className="w-4 h-4 text-purple-700" />
                    </div>
                    {canViewDashboardSummaryScores ? (
                      <>
                        <div className="text-3xl font-black text-purple-900 tabular-nums">
                          {avgScore}{' '}
                          <span className="text-xs font-semibold text-slate-500">/ 200</span>
                        </div>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          ඉහළම ලකුණු: <strong className="text-slate-800">{highestScore}/200</strong>
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="text-xl font-black text-amber-700 flex items-center gap-1.5 pt-1">
                          <span>🔒 Locked</span>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          Silver, Gold හෝ Premium සිසුන් සඳහා පමණි
                        </p>
                      </>
                    )}
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-500">විභාග සූදානම් ප්‍රතිශතය</span>
                      <TrendingUp className="w-4 h-4 text-amber-600" />
                    </div>
                    <div className="text-3xl font-black text-amber-600 tabular-nums">
                      {canViewDashboardSummaryScores
                        ? `${userAttempts.length > 0 ? Math.min(98, Math.round((avgScore / 200) * 100)) : 0}%`
                        : '🔒'}
                    </div>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      සම්පූර්ණ කළ විභාග: {userAttempts.length}
                    </p>
                  </div>
                </div>

                {/* Progress Analytics & Skill Breakdown */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-black text-slate-900">
                            UBT විභාග ලකුණු ප්‍රගතිය
                          </h3>
                          {userTier === 'free' && freeChartWindow.allowed && !isInactiveStudent && (
                            <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold tabular-nums">
                              දින 7 නොමිලේ ප්‍රස්ථාර · තව දින {freeChartWindow.daysLeft}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                          {canViewDashboardProgressCharts
                            ? userAttempts.length > 0
                              ? 'ඔබගේ මෑතකාලීන UBT විභාග ලකුණු සටහන'
                              : 'පළමු UBT විභාගය කළ පසු ඔබගේ ලකුණු ප්‍රස්ථාරය මෙහි දිස්වේ'
                            : 'Free ගිණුම් සඳහා ප්‍රගති ප්‍රස්ථාර දින 7ක් නොමිලේ පෙන්වන අතර ඉන්පසු Silver, Gold හෝ Premium පැකේජයක් අවශ්‍යයි'}
                        </p>
                      </div>
                      <span className="text-xs font-bold text-[#092B63] tabular-nums">
                        සමත් ලකුණ: 110+
                      </span>
                    </div>

                    {canViewDashboardProgressCharts ? (
                      <div className="h-48 w-full relative flex items-end justify-between gap-2 sm:gap-4 px-1 sm:px-2 pt-6">
                        <div className="absolute inset-x-0 top-6 border-b border-dashed border-slate-200 text-[10px] text-slate-600">
                          <span className="bg-white pr-1">200 (උපරිම)</span>
                        </div>
                        <div className="absolute inset-x-0 top-24 border-b border-dashed border-slate-200 text-[10px] text-slate-600">
                          <span className="bg-white pr-1">110 (සමත් සීමාව)</span>
                        </div>

                        {chartBars.map((bar, idx) => (
                          <div
                            key={idx}
                            className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end relative z-10"
                          >
                            <span className="text-[11px] font-bold text-[#092B63] tabular-nums">
                              {bar.score > 0 ? bar.score : '—'}
                            </span>
                            <div
                              className={`w-full max-w-[40px] rounded-t-lg transition-all duration-300 ${
                                bar.score > 0
                                  ? 'bg-[#092B63] bg-gradient-to-t from-[#092B63] to-[#164B9B]'
                                  : 'bg-slate-200'
                              }`}
                              style={{ height: bar.height }}
                            />
                            <span className="text-[10px] font-semibold text-slate-500 truncate max-w-full">
                              {bar.label}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="h-48 rounded-xl bg-amber-50/70 border border-dashed border-amber-300 p-4 flex flex-col items-center justify-center text-center gap-3">
                        <p className="text-xs font-bold text-amber-900 max-w-md">
                          🔒 Free ගිණුමේ දින 7 ප්‍රගති ප්‍රස්ථාර කාලසීමාව අවසන් වී ඇත. අඛණ්ඩ ප්‍රස්ථාර විශ්ලේෂණය සඳහා Silver, Gold හෝ Premium පැකේජයක් මිලදී ගන්න.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCheckoutPackage('silver');
                            setActiveModal('checkout');
                          }}
                          className="px-4 py-2 rounded-xl text-xs font-black text-white bg-[#092B63] hover:bg-[#164B9B] cursor-pointer"
                        >
                          පැකේජයක් මිලදී ගන්න →
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 flex flex-col justify-between gap-5">
                    <div>
                      <h3 className="text-sm font-black text-slate-900 mb-1">කුසලතා විශ්ලේෂණය</h3>
                      <p className="text-xs text-slate-500 mb-5">Reading & Listening සාමාන්‍යය</p>

                      <div className="space-y-4 text-xs">
                        <div>
                          <div className="flex justify-between font-bold mb-1">
                            <span className="text-slate-700">කියවීම (Reading)</span>
                            <span className="text-[#092B63] tabular-nums">
                              {canViewDashboardProgressCharts ? `${avgReadingPct}%` : '🔒'}
                            </span>
                          </div>
                          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#092B63] rounded-full"
                              style={{ width: `${canViewDashboardProgressCharts ? avgReadingPct : 0}%` }}
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between font-bold mb-1">
                            <span className="text-slate-700">ඇසීම (Listening)</span>
                            <span className="text-[#164B9B] tabular-nums">
                              {canViewDashboardProgressCharts ? `${avgListeningPct}%` : '🔒'}
                            </span>
                          </div>
                          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#164B9B] rounded-full"
                              style={{ width: `${canViewDashboardProgressCharts ? avgListeningPct : 0}%` }}
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between font-bold mb-1">
                            <span className="text-slate-700">ප්‍රශ්න පුහුණු ප්‍රගතිය</span>
                            <span className="text-emerald-700 tabular-nums">
                              {canViewDashboardProgressCharts
                                ? `${Math.min(100, Math.round(((currentUser?.totalQuestionsSolved || 0) / 100) * 100))}%`
                                : '🔒'}
                            </span>
                          </div>
                          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-600 rounded-full"
                              style={{
                                width: `${
                                  canViewDashboardProgressCharts
                                    ? Math.min(
                                        100,
                                        Math.round(((currentUser?.totalQuestionsSolved || 0) / 100) * 100)
                                      )
                                    : 0
                                }%`,
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => handleSelectCategory('questions')}
                      className="w-full py-2.5 rounded-xl text-xs font-bold text-[#092B63] bg-blue-50 hover:bg-blue-100 transition-colors cursor-pointer"
                    >
                      ප්‍රශ්න පුහුණු වන්න →
                    </button>
                  </div>
                </div>

                {/* Recent Exam Attempts */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-black text-slate-900">මෑතකදී කළ UBT විභාග ලැයිස්තුව</h3>
                      <p className="text-xs text-slate-500">ඔබගේ විභාග ප්‍රතිඵල සහ ලකුණු විස්තර</p>
                    </div>
                    <button
                      onClick={() => handleSelectCategory('ubt_exam')}
                      className="text-xs font-bold text-[#092B63] hover:underline cursor-pointer"
                    >
                      සියලුම විභාග බලන්න
                    </button>
                  </div>

                  {userAttempts.length === 0 ? (
                    <div className="text-center py-8 px-4 bg-slate-50 border border-dashed border-slate-200 rounded-xl space-y-3">
                      <p className="text-xs text-slate-600">
                        තවමත් කිසිදු UBT විභාගයක් කර නොමැත. අදම පළමු ආදර්ශ විභාගය අරඹන්න!
                      </p>
                      <button
                        onClick={() => handleSelectCategory('ubt_exam')}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] transition-colors cursor-pointer"
                      >
                        පළමු UBT විභාගය අරඹන්න →
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {userAttempts.map((att) => {
                        const isLockedOmrAttempt = isInactiveStudent;

                        return (
                          <div
                            key={att.id}
                            className="p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-slate-300 transition-colors"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2.5">
                                <span className="font-extrabold text-slate-900 text-sm">
                                  {att.examTitle}
                                </span>
                                {!isLockedOmrAttempt && (
                                  <span
                                    className={`text-[11px] font-extrabold uppercase ${
                                      att.passed ? 'text-emerald-700' : 'text-red-700'
                                    }`}
                                  >
                                    · {att.passed ? 'PASS' : 'FAIL'}
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-500 tabular-nums">
                                දිනය: {new Date(att.date).toLocaleDateString()}
                                {!isLockedOmrAttempt &&
                                  ` · නිවැරදි ප්‍රශ්න: ${att.correctAnswersCount}/${att.totalQuestions}`}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 sm:gap-4">
                              {isLockedOmrAttempt ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedCheckoutPackage('silver');
                                    setActiveModal('checkout');
                                  }}
                                  className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100 cursor-pointer"
                                >
                                  🔒 ප්‍රතිඵල බැලීමට පැකේජයක් ගන්න
                                </button>
                              ) : (
                                <div className="text-right tabular-nums">
                                  <div className="text-lg font-black text-[#092B63]">
                                    {att.totalScore} / 200
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    R: {att.readingScore} · L: {att.listeningScore}
                                  </div>
                                </div>
                              )}

                              <button
                                onClick={() => {
                                  setActiveExamId(att.examId);
                                  handleSelectCategory('ubt_exam');
                                }}
                                className="px-3.5 py-2 rounded-xl text-xs font-bold text-[#092B63] bg-slate-100 hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                නැවත කරන්න
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ==================== INACTIVE ACCOUNT GATE FOR STUDY MODULES ==================== */}
            {isInactiveStudent &&
              (activeCategory === 'beginner' ||
                activeCategory === 'ubt_exam' ||
                activeCategory === 'questions' ||
                activeCategory === 'dictionary' ||
                activeCategory === 'books' ||
                activeCategory === 'videos') && (
                <div className="bg-white rounded-2xl border border-amber-200 p-6 sm:p-10 text-center space-y-5 shadow-xs">
                  <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 mx-auto flex items-center justify-center">
                    <Lock className="w-7 h-7" />
                  </div>
                  <div className="space-y-2 max-w-lg mx-auto">
                    <div className="inline-block px-2.5 py-1 rounded-md bg-amber-100 text-amber-900 text-[11px] font-black uppercase tracking-wider">
                      Pending Admin Activation
                    </div>
                    <h2 className="text-lg sm:text-xl font-black text-slate-900">
                      මෙම අධ්‍යයන අංශය විවෘත කිරීමට ගිණුම සක්‍රිය කළ යුතුය
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      ඔබගේ ගිණුම දැනට Admin අනුමැතිය බලාපොරොත්තුවෙන් පවතී. Admin විසින් ගිණුම සක්‍රිය කළ වහාම ඔබගේ පැකේජයට අදාළ සියලුම විභාග, ප්‍රශ්න, ඩික්ෂනරිය සහ පාඩම් විවෘත වනු ඇත.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => handleSelectCategory('package')}
                      className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>මගේ පැකේජය සහ ගෙවීම් බලන්න</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectCategory('support')}
                      className="px-5 py-2.5 rounded-xl text-xs font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <LifeBuoy className="w-4 h-4" />
                      <span>Admin සහය අමතන්න</span>
                    </button>
                  </div>
                </div>
              )}

            {/* ==================== CATEGORY 1B: BEGINNER SELF STUDY ==================== */}
            {!isInactiveStudent && activeCategory === 'beginner' && (
              <div className="[&>section]:py-0 [&>section]:bg-transparent [&>section]:min-h-0 [&>section>div]:px-0">
                <BeginnerKoreanSection />
              </div>
            )}

            {/* ==================== CATEGORY 2: UBT EXAMS ==================== */}
            {!isInactiveStudent && activeCategory === 'ubt_exam' && (
              <div className="[&>section]:py-0 [&>section]:bg-transparent [&>section]:min-h-0 [&>section>div]:px-0">
                <UBTExamSimulator />
              </div>
            )}

            {/* ==================== CATEGORY 3: QUESTION BANK ==================== */}
            {!isInactiveStudent && activeCategory === 'questions' && (
              <div className="[&>section]:py-0 [&>section]:bg-transparent [&>section]:min-h-0 [&>section>div]:px-0">
                <QuestionsPractice />
              </div>
            )}

            {/* ==================== CATEGORY 4: DICTIONARY ==================== */}
            {!isInactiveStudent && activeCategory === 'dictionary' && (
              <div className="[&>section]:py-0 [&>section]:bg-transparent [&>section]:min-h-0 [&>section>div]:px-0">
                <DictionarySection />
              </div>
            )}

            {/* ==================== CATEGORY 5: BOOKS & AUDIO ==================== */}
            {!isInactiveStudent && activeCategory === 'books' && (
              <div className="[&>section]:py-0 [&>section]:bg-transparent [&>section]:min-h-0 [&>section>div]:px-0">
                <FreeResourcesSection />
              </div>
            )}

            {/* ==================== CATEGORY 5B: TEACHERS & VIDEO COURSES ==================== */}
            {!isInactiveStudent && activeCategory === 'videos' && (() => {
              const myLecturerSales = lecturerSales.filter((s) => {
                if (!currentUser) return false;
                if (s.studentUserId && s.studentUserId === currentUser.id) return true;
                return (
                  !s.studentUserId &&
                  Boolean(currentUser.email) &&
                  (s.studentEmail || '').trim().toLowerCase() === currentUser.email.trim().toLowerCase()
                );
              });

              return (
                <div className="space-y-6">
                  {myLecturerSales.length > 0 && (
                    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                          <GraduationCap className="w-4 h-4 text-[#092B63]" />
                          <span>මගේ ගුරුවරුන්ගේ වීඩියෝ පාඨමාලා ඇණවුම් ({myLecturerSales.length})</span>
                        </h3>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {myLecturerSales.slice(0, 6).map((s) => {
                          const lecName =
                            lecturers.find((l) => l.id === s.lecturerId)?.fullName || 'EPS Lecturer';
                          const exp = getSaleExpiryStatus(s);
                          return (
                            <div
                              key={s.id}
                              className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <div className="font-black text-slate-900 truncate">
                                  {s.courseTitle}
                                  {s.lessonTitle ? ` · ${s.lessonTitle}` : ''}
                                </div>
                                <div className="text-[11px] text-slate-500 truncate">
                                  {lecName} · {formatLkrCurrency(s.grossAmount)}
                                </div>
                              </div>
                              <div className="shrink-0 text-right">
                                {s.status === 'pending' ? (
                                  <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-black">
                                    Pending Approval
                                  </span>
                                ) : s.status === 'rejected' ? (
                                  <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 text-[10px] font-black">
                                    Rejected
                                  </span>
                                ) : exp.isExpired ? (
                                  <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 text-[10px] font-black">
                                    Expired
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-black tabular-nums">
                                    {exp.daysRemaining !== null
                                      ? `තව දින ${exp.daysRemaining}ක්`
                                      : 'Active'}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  <VideoPackageSection />
                </div>
              );
            })()}

            {/* ==================== CATEGORY 5C: SUPPORT & COMPLAINTS ==================== */}
            {activeCategory === 'support' && (
              <div className="[&>section]:py-0 [&>section]:bg-transparent [&>section]:min-h-0 [&>section>div]:px-0 [&>section>div]:max-w-full">
                <SupportTicketPage />
              </div>
            )}

            {/* ==================== CATEGORY 6: MY PACKAGE & ORDERS ==================== */}
            {activeCategory === 'package' && (
              <div className="space-y-6">
                {/* Active Package Details */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                    <div>
                      <div className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                        දැනට සක්‍රිය පැකේජය
                      </div>
                      <h2 className="text-xl font-black text-slate-900 mt-0.5">
                        {currentPkg?.name || `${userTier.toUpperCase()} Plan`}
                      </h2>
                      <p className="text-xs text-slate-600 mt-1">{validityInfo.label}</p>
                      <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-lg border bg-indigo-50 border-indigo-200 text-indigo-900">
                        <Film className="w-3.5 h-3.5 text-indigo-700" />
                        <span>
                          සම්පූර්ණ වීඩියෝ පාඨමාලාව:{' '}
                          {hasVideoPackageAccess
                            ? 'Active ✓'
                            : hasPendingVideoOrder
                            ? 'Pending Verification'
                            : `ලබාගෙන නොමැත (රු. ${VIDEO_COURSE_PRICES[userTier].toLocaleString()})`}
                        </span>
                      </div>
                    </div>

                    {userTier !== 'premium' && (
                      <button
                        onClick={() => openPlanCheckout('premium')}
                        className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        ⭐ Premium (2 Years) වෙත Upgrade වන්න
                      </button>
                    )}
                  </div>

                  {/* Daily Usage & Plan Limits */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      {
                        key: 'questions',
                        title: 'දෛනික ප්‍රශ්න සීමාව',
                        metric: packageUsageSummary.questions,
                        accentText: 'text-[#092B63]',
                        footerExtra: `මුළු කළ ප්‍රශ්න: ${currentUser?.totalQuestionsSolved || 0}`,
                      },
                      {
                        key: 'ubt',
                        title: 'දෛනික UBT විභාග',
                        metric: packageUsageSummary.ubt,
                        accentText: 'text-slate-900',
                        footerExtra: `මුළු විභාග: ${userAttempts.length}`,
                      },
                      {
                        key: 'dictionary',
                        title: 'දෛනික ඩික්ෂනරි සෙවුම්',
                        metric: packageUsageSummary.dictionary,
                        accentText: 'text-amber-700',
                        footerExtra: `වචන බැංකුව: ${dictionaryCount || dictionaryWords.length}+`,
                      },
                      {
                        key: 'audio',
                        title: 'දෛනික Audio සෙවුම්',
                        metric: packageUsageSummary.audio,
                        accentText: 'text-indigo-700',
                        footerExtra: userTier === 'premium' ? 'MP3 Download ✓' : 'Stream Only',
                      },
                    ].map((card) => {
                      const barColor = card.metric.isUnlimited
                        ? 'bg-emerald-500'
                        : card.metric.pct >= 100
                        ? 'bg-rose-500'
                        : card.metric.pct >= 70
                        ? 'bg-amber-500'
                        : 'bg-[#092B63]';
                      const barWidth = card.metric.isUnlimited
                        ? card.metric.used > 0
                          ? 100
                          : 12
                        : Math.max(card.metric.used > 0 ? 6 : 0, card.metric.pct);

                      return (
                        <div
                          key={card.key}
                          className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col justify-between gap-2.5"
                        >
                          <div>
                            <div className="text-xs font-bold text-slate-600">{card.title}</div>
                            <div className={`text-2xl font-black ${card.accentText} tabular-nums mt-0.5`}>
                              {card.metric.isUnlimited ? 'Unlimited' : `${card.metric.limit} / දිනකට`}
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 tabular-nums">
                              <span>
                                අද භාවිතය: <strong className="text-slate-900">{card.metric.used}</strong>
                              </span>
                              <span>
                                {isInactiveStudent
                                  ? 'අගුලු දමා ඇත'
                                  : card.metric.isUnlimited
                                  ? 'අසීමිතයි'
                                  : `ඉතිරි: ${card.metric.remaining}`}
                              </span>
                            </div>

                            <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  isInactiveStudent ? 'bg-slate-400' : barColor
                                }`}
                                style={{ width: `${isInactiveStudent ? 0 : barWidth}%` }}
                              />
                            </div>

                            <div className="text-[11px] text-slate-500 tabular-nums">
                              {isInactiveStudent
                                ? 'ගිණුම සක්‍රිය කළ පසු විවෘත වේ'
                                : card.footerExtra}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Upgrade Options */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-black text-slate-900">ලබාගත හැකි පැකේජ (Packages)</h3>
                      <p className="text-xs text-slate-500">
                        ඉහළ පැකේජයකට ඕනෑම වේලාවක Upgrade විය හැක. දැනට ඇති පැකේජය දීර්ඝ කළ හැක්කේ කල් ඉකුත් වීමට දින 2කට පෙර සිට පමණි.
                      </p>
                    </div>
                    {packageExpiryStatus.expiresAt && packageExpiryStatus.isActivePaid && (
                      <div className="text-xs font-bold text-[#092B63] bg-blue-50 border border-blue-200 rounded-lg px-3 py-1.5 tabular-nums whitespace-nowrap">
                        Expire: {packageExpiryStatus.expiresAt} (තව දින {packageExpiryStatus.daysRemaining})
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {packages
                      .filter((p) => p.tier !== 'free')
                      .map((pkg) => {
                        const isCurrent = pkg.tier === userTier;
                        const elig = evaluateTargetPlanEligibility(currentUser, pkg.tier);
                        const isRecommendedUpgrade = pkg.tier === 'premium' && userTier !== 'premium';
                        return (
                          <div
                            key={pkg.tier}
                            className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-all ${
                              isCurrent
                                ? 'border-[#092B63] bg-blue-50/40 ring-1 ring-[#092B63]/20'
                                : isRecommendedUpgrade
                                ? 'border-indigo-400 bg-indigo-50/20 shadow-sm'
                                : 'border-slate-200 bg-white'
                            }`}
                          >
                            <div className="space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-black text-slate-900">
                                  {pkg.name}
                                  {isCurrent && (
                                    <span className="ml-1.5 text-[10px] font-black text-emerald-700">
                                      (දැනට සක්‍රියයි)
                                    </span>
                                  )}
                                </span>
                                <span className="text-[11px] font-bold text-[#092B63]">
                                  {pkg.tier === 'premium' ? 'අවුරුදු 2 (2 Years)' : pkg.durationText}
                                </span>
                              </div>
                              {isCurrent && packageExpiryStatus.expiresAt && (
                                <div className="text-[11px] font-semibold text-slate-700 tabular-nums">
                                  වලංගු කාලය අවසන් දිනය: {packageExpiryStatus.expiresAt}
                                </div>
                              )}
                              {isRecommendedUpgrade && (
                                <div className="text-[11px] font-bold text-indigo-700">
                                  ⭐ වසර 2ක සම්පූර්ණ අසීමිත පුහුණුව සඳහා හොඳම තේරීම
                                </div>
                              )}
                              <div className="text-2xl font-black text-[#092B63] tabular-nums">
                                රු. {pkg.discountedPrice.toLocaleString()}
                              </div>
                              <ul className="space-y-1.5 pt-2 text-xs text-slate-600">
                                {pkg.features.slice(0, 4).map((feat, i) => (
                                  <li key={i} className="flex items-start gap-1.5">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                    <span>{feat}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>

                            {elig.allowed ? (
                              <button
                                onClick={() => openPlanCheckout(pkg.tier as 'silver' | 'gold' | 'premium')}
                                className={`w-full py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                                  isCurrent
                                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                    : isRecommendedUpgrade
                                    ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                                    : 'bg-[#092B63] hover:bg-[#164B9B] text-white'
                                }`}
                              >
                                {isCurrent
                                  ? 'කාලය දීර්ඝ කරන්න (Renew Now)'
                                  : elig.isUpgrade
                                  ? `BUY NOW · Upgrade to ${pkg.tier.toUpperCase()} →`
                                  : 'මෙම පැකේජය ගන්න →'}
                              </button>
                            ) : (
                              <div className="space-y-1">
                                <button
                                  type="button"
                                  disabled
                                  className="w-full py-2.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-500 border border-slate-200 cursor-not-allowed flex items-center justify-center gap-1.5"
                                >
                                  <Lock className="w-3.5 h-3.5 shrink-0" />
                                  <span>
                                    {isCurrent
                                      ? `Renew opens ${elig.renewalUnlockDate || ''}`
                                      : 'Active higher plan'}
                                  </span>
                                </button>
                                <p className="text-[10px] text-slate-500 text-center tabular-nums">
                                  කල් ඉකුත් වීමට දින 2කට පෙර ({elig.renewalUnlockDate}) දීර්ඝ කළ හැක
                                </p>
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>

                  {/* Separate Paid Add-on: Complete Video Course Package */}
                  <div className="mt-4 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-black uppercase bg-[#092B63] text-white px-2.5 py-0.5 rounded">
                          Special Video Add-on
                        </span>
                        <span className="text-[11px] font-bold text-indigo-900">
                          සම්පූර්ණ වීඩියෝ පාඨමාලාව (වෙනම මිලදී ගත යුතුය)
                        </span>
                      </div>
                      <h4 className="text-base font-black text-slate-900">
                        ඔබගේ මිල ({userTier.toUpperCase()} Plan): රු. {VIDEO_COURSE_PRICES[userTier].toLocaleString()}
                      </h4>
                      <p className="text-xs text-slate-600">
                        Free: රු. 5,500 · Silver: රු. 5,000 · Gold: රු. 4,000 · Premium: රු. 3,000
                      </p>
                    </div>

                    {hasVideoPackageAccess ? (
                      <button
                        onClick={() => handleSelectCategory('videos')}
                        className="w-full lg:w-auto px-4 sm:px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors sm:whitespace-nowrap text-center shrink-0 cursor-pointer"
                      >
                        Active ✓ · වීඩියෝ නරඹන්න →
                      </button>
                    ) : hasPendingVideoOrder ? (
                      <span className="w-full lg:w-auto px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300 sm:whitespace-nowrap text-center shrink-0">
                        අනුමැතිය බලාපොරොත්තුවෙන් (Pending)
                      </span>
                    ) : (
                      <button
                        onClick={() => openPlanCheckout('video_course')}
                        className="w-full lg:w-auto px-4 sm:px-5 py-2.5 rounded-xl text-xs font-bold bg-[#092B63] hover:bg-[#164B9B] text-white transition-colors sm:whitespace-nowrap text-center shrink-0 cursor-pointer"
                      >
                        සම්පූර්ණ වීඩියෝ පාඨමාලාව ගන්න →
                      </button>
                    )}
                  </div>
                </div>

                {/* Student Payment Slip History */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-black text-slate-900">
                        මගේ ගෙවීම් ඉතිහාසය (Payment History)
                      </h3>
                      <p className="text-xs text-slate-500">
                        ඔබ ඉදිරිපත් කළ බැංකු ස්ලිප්පත් සහ අනුමත තත්ත්වය
                      </p>
                    </div>
                  </div>

                  {studentOrders.length === 0 ? (
                    <div className="text-center py-8 bg-slate-50 border border-dashed border-slate-200 rounded-xl text-xs text-slate-500">
                      තවමත් ගෙවීම් වාර්තා කිසිවක් හමු නොවීය.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {studentOrders.map((ord) => (
                        <div
                          key={ord.id}
                          className="p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                              <span className="uppercase">
                                {ord.packageTier === 'video_course'
                                  ? 'සම්පූර්ණ වීඩියෝ පාඨමාලාව (Life Time)'
                                  : `${ord.packageTier} පැකේජය`}
                              </span>
                              <span className="text-slate-500">·</span>
                              <span className="tabular-nums text-[#092B63]">
                                රු. {ord.amount.toLocaleString()}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 tabular-nums">
                              දිනය: {new Date(ord.submittedAt).toLocaleDateString()} · Ref:{' '}
                              {ord.transactionId}
                            </div>
                            {ord.status === 'rejected' && ord.adminNotes && (
                              <div className="text-xs text-red-700 font-semibold">
                                හේතුව: {ord.adminNotes}
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-2 text-xs font-extrabold">
                            {ord.status === 'approved' && (
                              <span className="text-emerald-700 flex items-center gap-1">
                                <ShieldCheck className="w-4 h-4" />
                                <span>අනුමතයි (Approved)</span>
                              </span>
                            )}
                            {ord.status === 'pending' && (
                              <span className="text-amber-700 flex items-center gap-1">
                                <Clock className="w-4 h-4" />
                                <span>පරීක්ෂා වෙමින් (Pending)</span>
                              </span>
                            )}
                            {ord.status === 'rejected' && (
                              <span className="text-red-700">ප්‍රතික්ෂේපිතයි (Rejected)</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ==================== CATEGORY 7: PAID STUDENT WEBSITE RATING & REVIEW ==================== */}
            {activeCategory === 'reviews' && hasPaidReviewEligibility && (
              <div className="space-y-6">
                <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <h2 className="text-lg sm:text-xl font-black text-slate-900 flex items-center gap-2">
                        <Star className="w-5 h-5 text-amber-500 fill-amber-500" />
                        <span>වෙබ් අඩවිය ඇගයීම (Rate & Review Website)</span>
                      </h2>
                      <p className="text-xs text-slate-500 mt-1">
                        පැකේජ මිලදී ගත් සිසුවෙකු ලෙස ඔබගේ අත්දැකීම සහ තරු ඇගයීම ලබා දෙන්න. ඇඩ්මින් අනුමැතියෙන් පසු ඔබගේ ඇගයීම වෙබ් අඩවියේ මුල් පිටුවේ පළ වනු ඇත.
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleReviewSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 block">
                        තරු ඇගයීම (Star Rating) *
                      </label>
                      <div className="flex items-center gap-2">
                        {[1, 2, 3, 4, 5].map((starVal) => (
                          <button
                            key={starVal}
                            type="button"
                            onClick={() => setReviewRating(starVal)}
                            className="p-1.5 rounded-lg hover:bg-amber-50 transition-colors cursor-pointer"
                            aria-label={`Rate ${starVal} stars`}
                          >
                            <Star
                              className={`w-7 h-7 ${
                                starVal <= reviewRating
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-300'
                              }`}
                            />
                          </button>
                        ))}
                        <span className="ml-2 text-xs font-bold text-slate-700 tabular-nums">
                          {reviewRating} / 5
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-700 block">
                          දිස්ත්‍රික්කය (District - විකල්ප)
                        </label>
                        <input
                          type="text"
                          value={reviewDistrict}
                          onChange={(e) => setReviewDistrict(e.target.value)}
                          placeholder="උදා: කුරුණෑගල / ගම්පහ"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#092B63] outline-none text-sm"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-700 block">
                          වර්තමාන තත්ත්වය (විකල්ප)
                        </label>
                        <input
                          type="text"
                          value={reviewStatusLabel}
                          onChange={(e) => setReviewStatusLabel(e.target.value)}
                          placeholder="උදා: EPS-TOPIK UBT 2026 සිසු"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#092B63] outline-none text-sm"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 block">
                        ඔබගේ අදහස / ඇගයීම (Your Review) *
                      </label>
                      <textarea
                        rows={4}
                        required
                        value={reviewText}
                        onChange={(e) => setReviewText(e.target.value)}
                        placeholder="මෙම වෙබ් අඩවියේ UBT විභාග, ප්‍රශ්න බැංකුව හෝ පාඩම් පිළිබඳ ඔබගේ අත්දැකීම ලියන්න..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#092B63] outline-none text-sm"
                      />
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={isSubmittingReview || !reviewText.trim()}
                        className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        {isSubmittingReview ? 'යවමින් පවතී...' : 'ඇගයීම යොමු කරන්න (Submit Review)'}
                      </button>
                    </div>
                  </form>
                </div>

                {/* Student's own submitted reviews (Pending or Approved only — rejected never shown) */}
                {mySubmittedReviews.length > 0 && (
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-4">
                    <h3 className="text-sm font-black text-slate-900">
                      ඔබ යොමු කළ ඇගයීම් ({mySubmittedReviews.length})
                    </h3>
                    <div className="space-y-3">
                      {mySubmittedReviews.map((rev) => {
                        const isApproved = rev.approvalStatus !== 'pending' && rev.isVisible;
                        return (
                          <div
                            key={rev.id}
                            className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-1 text-amber-500">
                                {Array.from({ length: 5 }).map((_, i) => (
                                  <Star
                                    key={i}
                                    className={`w-4 h-4 ${
                                      i < rev.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                                    }`}
                                  />
                                ))}
                                <span className="ml-1.5 text-xs font-bold text-slate-800 tabular-nums">
                                  {rev.rating}/5
                                </span>
                              </div>

                              <span
                                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-md border ${
                                  isApproved
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                                }`}
                              >
                                {isApproved ? 'Published on Website ✓' : 'Pending Admin Review'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-700 leading-relaxed">{rev.description}</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
