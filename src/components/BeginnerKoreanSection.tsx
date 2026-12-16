import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  BEGINNER_TEXTBOOK_CHAPTER_META,
  type BeginnerChapterStepProgress,
  type BeginnerTextbookChapterId,
} from '../types';
import { HangulLab } from './beginner/HangulLab';
import { TimeNumbersLab } from './beginner/TimeNumbersLab';
import { GrammarStudio } from './beginner/GrammarStudio';
import { CultureEpsGuide } from './beginner/CultureEpsGuide';
import { Chapter1SelfIntroLab } from './beginner/Chapter1SelfIntroLab';
import { Chapter2DailyItemsLab } from './beginner/Chapter2DailyItemsLab';
import { Chapter3LocationsLab } from './beginner/Chapter3LocationsLab';
import { Chapter4ActionsLab } from './beginner/Chapter4ActionsLab';
import { Chapter5DatesLab } from './beginner/Chapter5DatesLab';
import { HANGUL_ASSIGNMENTS } from '../data/beginnerCourse/hangulData';
import { TIME_ASSIGNMENTS } from '../data/beginnerCourse/timeNumbersData';
import { GRAMMAR_ASSIGNMENTS } from '../data/beginnerCourse/grammarCourseData';
import { CULTURE_ASSIGNMENTS } from '../data/beginnerCourse/cultureEpsData';
import { CHAPTER1_ALL_ASSIGNMENTS_TOTAL } from '../data/beginnerCourse/chapter1SelfIntroData';
import { CHAPTER2_ALL_ASSIGNMENTS_TOTAL } from '../data/beginnerCourse/chapter2DailyItemsData';
import { CHAPTER3_ALL_ASSIGNMENTS_TOTAL } from '../data/beginnerCourse/chapter3LocationsData';
import { CHAPTER4_ALL_ASSIGNMENTS_TOTAL } from '../data/beginnerCourse/chapter4ActionsData';
import { CHAPTER5_ALL_ASSIGNMENTS_TOTAL } from '../data/beginnerCourse/chapter5DatesData';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Globe,
  GraduationCap,
  Infinity as InfinityIcon,
  Languages,
  Lock,
  MapPin,
  Package,
  RotateCcw,
  Sparkles,
  Timer,
  Unlock,
  Activity,
} from 'lucide-react';

type BeginnerModuleId =
  | 'hangul'
  | 'time'
  | 'grammar'
  | 'culture'
  | BeginnerTextbookChapterId;

interface BeginnerProgressState {
  assignmentBestScores: Partial<Record<BeginnerModuleId, number>>;
  studiedGrammarIds: number[];
  studiedCultureIds: number[];
}

interface GuestTextbookDripState {
  completedChapters: Record<string, string>;
  chapterProgress?: Record<string, BeginnerChapterStepProgress>;
  unlockedCount: number; // 1..5
  newlyUnlockedChapterId?: string;
}

const DEFAULT_PROGRESS: BeginnerProgressState = {
  assignmentBestScores: {},
  studiedGrammarIds: [],
  studiedCultureIds: [],
};

const GUEST_DRIP_STORAGE_KEY = 'eps_beginner_textbook_drip_guest_v1';
const DRIP_DURATION_MS = 24 * 60 * 60 * 1000;
const TEXTBOOK_IDS: BeginnerTextbookChapterId[] = [
  'chapter1',
  'chapter2',
  'chapter3',
  'chapter4',
  'chapter5',
];

const isTextbookChapter = (id: BeginnerModuleId): id is BeginnerTextbookChapterId =>
  (TEXTBOOK_IDS as readonly string[]).includes(id);

const getChapterNum = (id: BeginnerTextbookChapterId): number =>
  Number(id.replace('chapter', '')) || 1;

const formatCountdownHMS = (msRemaining: number): string => {
  const safeSec = Math.max(0, Math.floor(msRemaining / 1000));
  const hrs = Math.floor(safeSec / 3600);
  const mins = Math.floor((safeSec % 3600) / 60);
  const secs = safeSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const evaluateGuestDripState = (
  raw: GuestTextbookDripState,
  nowMs: number
): { state: GuestTextbookDripState; changed: boolean } => {
  let unlocked = Math.max(1, Math.min(5, Math.floor(raw.unlockedCount || 1)));
  const completed = { ...(raw.completedChapters || {}) };
  let newlyUnlocked = raw.newlyUnlockedChapterId;
  let changed = unlocked !== raw.unlockedCount;

  while (unlocked < 5) {
    const curId = `chapter${unlocked}`;
    const compIso = completed[curId];
    if (!compIso) break;
    const compMs = Date.parse(compIso);
    if (Number.isNaN(compMs)) break;
    if (nowMs >= compMs + DRIP_DURATION_MS) {
      unlocked += 1;
      newlyUnlocked = `chapter${unlocked}`;
      changed = true;
    } else {
      break;
    }
  }

  return {
    state: {
      completedChapters: completed,
      unlockedCount: unlocked,
      newlyUnlockedChapterId: newlyUnlocked,
    },
    changed,
  };
};

export const BeginnerKoreanSection: React.FC = () => {
  const {
    currentUser,
    setActiveView,
    setActiveModal,
    setSelectedCheckoutPackage,
    recordStudyActivity,
    studentStudyProgress,
    syncStudyProgress,
    recordBeginnerChapterStep,
    completeBeginnerChapter,
    acknowledgeBeginnerUnlock,
    targetBeginnerModule,
    setTargetBeginnerModule,
    setNotification,
  } = useApp();

  const [activeModule, setActiveModule] = useState<BeginnerModuleId>('chapter1');
  const [lockedNoticeTarget, setLockedNoticeTarget] = useState<BeginnerTextbookChapterId | null>(null);
  const [isCompletingChapter, setIsCompletingChapter] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const syncedUnlockRef = useRef<string>('');

  const isPaidUnlimitedBeginner =
    currentUser?.role === 'admin' ||
    (currentUser?.role === 'student' &&
      currentUser.isActive === true &&
      ['silver', 'gold', 'premium'].includes(currentUser.packageTier) &&
      currentUser.packageValidUntil !== 'expired');

  const isStudentAccount = currentUser?.role === 'student' && currentUser.isActive === true;
  const isFreeStudent = isStudentAccount && !isPaidUnlimitedBeginner;
  const isGuestUser = !currentUser || currentUser.role === 'guest';

  const storageKey = useMemo(
    () => `eps_beginner_progress_${currentUser?.id || 'guest'}`,
    [currentUser?.id]
  );

  const [progress, setProgress] = useState<BeginnerProgressState>(DEFAULT_PROGRESS);
  const [guestDrip, setGuestDrip] = useState<GuestTextbookDripState>(() => {
    try {
      const raw = window.localStorage.getItem(GUEST_DRIP_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<GuestTextbookDripState>;
        const evalRes = evaluateGuestDripState(
          {
            completedChapters: parsed.completedChapters || {},
            chapterProgress: parsed.chapterProgress || {},
            unlockedCount: Number(parsed.unlockedCount || 1),
            newlyUnlockedChapterId: parsed.newlyUnlockedChapterId,
          },
          Date.now()
        );
        if (evalRes.changed) {
          window.localStorage.setItem(GUEST_DRIP_STORAGE_KEY, JSON.stringify(evalRes.state));
        }
        return {
          ...evalRes.state,
          chapterProgress: parsed.chapterProgress || {},
        };
      }
    } catch {}
    return { completedChapters: {}, chapterProgress: {}, unlockedCount: 1 };
  });

  const persistGuestDrip = (next: GuestTextbookDripState) => {
    setGuestDrip(next);
    try {
      window.localStorage.setItem(GUEST_DRIP_STORAGE_KEY, JSON.stringify(next));
    } catch {}
  };

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<BeginnerProgressState>;
        setProgress({
          assignmentBestScores: parsed.assignmentBestScores || {},
          studiedGrammarIds: Array.isArray(parsed.studiedGrammarIds) ? parsed.studiedGrammarIds : [],
          studiedCultureIds: Array.isArray(parsed.studiedCultureIds) ? parsed.studiedCultureIds : [],
        });
      } else {
        setProgress(DEFAULT_PROGRESS);
      }
    } catch {
      setProgress(DEFAULT_PROGRESS);
    }
  }, [storageKey]);

  // Unified textbook progress state for Free student (DB) vs Guest (localStorage) vs Paid (Unlimited)
  const completedChaptersMap: Record<string, string> = isStudentAccount
    ? studentStudyProgress.beginnerCompletedChapters || {}
    : guestDrip.completedChapters;

  const chapterStepProgressMap: Record<string, BeginnerChapterStepProgress> = isStudentAccount
    ? studentStudyProgress.beginnerChapterProgress || {}
    : guestDrip.chapterProgress || {};

  const unlockedChapterCount = isPaidUnlimitedBeginner
    ? 5
    : isFreeStudent
    ? Math.max(1, Math.min(5, studentStudyProgress.beginnerUnlockedCount || 1))
    : Math.max(1, Math.min(5, guestDrip.unlockedCount || 1));

  const nextUnlockIso: string | null = useMemo(() => {
    if (isPaidUnlimitedBeginner || unlockedChapterCount >= 5) return null;
    if (isFreeStudent) {
      if (studentStudyProgress.beginnerNextUnlockAt) {
        return studentStudyProgress.beginnerNextUnlockAt;
      }
      const curId = `chapter${unlockedChapterCount}`;
      const curCompletedIso = completedChaptersMap[curId];
      if (!curCompletedIso) return null;
      const ms = Date.parse(curCompletedIso);
      return Number.isNaN(ms) ? null : new Date(ms + DRIP_DURATION_MS).toISOString();
    }
    const curId = `chapter${unlockedChapterCount}`;
    const curCompletedIso = guestDrip.completedChapters[curId];
    if (!curCompletedIso) return null;
    const ms = Date.parse(curCompletedIso);
    return Number.isNaN(ms) ? null : new Date(ms + DRIP_DURATION_MS).toISOString();
  }, [
    isPaidUnlimitedBeginner,
    isFreeStudent,
    unlockedChapterCount,
    studentStudyProgress.beginnerNextUnlockAt,
    completedChaptersMap,
    guestDrip.completedChapters,
  ]);

  const nextUnlockMs = nextUnlockIso ? Date.parse(nextUnlockIso) : NaN;
  const hasPendingCountdown =
    !isPaidUnlimitedBeginner &&
    unlockedChapterCount < 5 &&
    !Number.isNaN(nextUnlockMs);
  const msRemaining = hasPendingCountdown ? Math.max(0, nextUnlockMs - nowMs) : 0;

  // Live 1-second tick whenever a 24h countdown is active
  useEffect(() => {
    if (!hasPendingCountdown) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      const t = Date.now();
      setNowMs(t);
      if (isGuestUser) {
        setGuestDrip((prev) => {
          const evalRes = evaluateGuestDripState(prev, t);
          if (evalRes.changed) {
            try {
              window.localStorage.setItem(GUEST_DRIP_STORAGE_KEY, JSON.stringify(evalRes.state));
            } catch {}
            return evalRes.state;
          }
          return prev;
        });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasPendingCountdown, isGuestUser]);

  // When Free student's 24h countdown reaches 0, sync from backend DB to persist & reveal unlocked lesson
  useEffect(() => {
    if (!isFreeStudent || !hasPendingCountdown || !nextUnlockIso) return;
    if (nowMs >= nextUnlockMs && syncedUnlockRef.current !== nextUnlockIso) {
      syncedUnlockRef.current = nextUnlockIso;
      void syncStudyProgress();
    }
  }, [isFreeStudent, hasPendingCountdown, nextUnlockIso, nowMs, nextUnlockMs, syncStudyProgress]);

  // Sync newly unlocked chapter target navigated from StudentDashboard
  useEffect(() => {
    if (!targetBeginnerModule) return;
    const mod = targetBeginnerModule as BeginnerModuleId;
    if (isTextbookChapter(mod)) {
      const num = getChapterNum(mod);
      if (isPaidUnlimitedBeginner || num <= unlockedChapterCount) {
        setActiveModule(mod);
        setLockedNoticeTarget(null);
        if (isFreeStudent && studentStudyProgress.beginnerNewlyUnlockedChapterId === mod) {
          void acknowledgeBeginnerUnlock(mod);
        }
      }
    } else {
      setActiveModule(mod);
    }
    setTargetBeginnerModule(null);
  }, [
    targetBeginnerModule,
    isPaidUnlimitedBeginner,
    unlockedChapterCount,
    isFreeStudent,
    studentStudyProgress.beginnerNewlyUnlockedChapterId,
    acknowledgeBeginnerUnlock,
    setTargetBeginnerModule,
  ]);

  // Ensure activeModule never points at a locked chapter (e.g., if user logs out)
  useEffect(() => {
    if (!isPaidUnlimitedBeginner && isTextbookChapter(activeModule)) {
      const chNum = getChapterNum(activeModule);
      if (chNum > unlockedChapterCount) {
        setActiveModule(`chapter${unlockedChapterCount}` as BeginnerTextbookChapterId);
      }
    }
  }, [activeModule, isPaidUnlimitedBeginner, unlockedChapterCount]);

  const persistProgress = (next: BeginnerProgressState) => {
    setProgress(next);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const hasFinishedAllChapterRequirements = (
    chapterId: BeginnerTextbookChapterId,
    overrideStep?: BeginnerChapterStepProgress
  ): { ok: boolean; visitedCount: number; completedSetsCount: number } => {
    const entry = overrideStep || chapterStepProgressMap[chapterId] || {
      visitedTabs: [],
      completedSets: [],
      setScores: {},
    };
    const visitedCount = Array.isArray(entry.visitedTabs) ? entry.visitedTabs.length : 0;
    const completedSets = Array.isArray(entry.completedSets) ? entry.completedSets : [];
    const hasAllSets = (['set1', 'set2', 'set3'] as const).every((s) =>
      completedSets.includes(s)
    );
    return {
      ok: visitedCount >= 9 && hasAllSets,
      visitedCount: Math.min(9, visitedCount),
      completedSetsCount: (['set1', 'set2', 'set3'] as const).filter((s) =>
        completedSets.includes(s)
      ).length,
    };
  };

  const handleCompleteTextbookChapter = async (
    chapterId: BeginnerTextbookChapterId,
    silentIfAlreadyDone = false,
    overrideStep?: BeginnerChapterStepProgress
  ) => {
    const chNum = getChapterNum(chapterId);
    if (!isPaidUnlimitedBeginner && chNum > unlockedChapterCount) {
      setLockedNoticeTarget(chapterId);
      return;
    }

    const reqCheck = hasFinishedAllChapterRequirements(chapterId, overrideStep);
    if (!isPaidUnlimitedBeginner && !reqCheck.ok) {
      if (!silentIfAlreadyDone) {
        setNotification(
          `මෙම පාඩම අවසන් කිරීමට පෙළපොතේ සියලුම කොටස් (9/9 · දැනට ${reqCheck.visitedCount}/9) සහ පැවරුම් කට්ටල 3ම (දැනට ${reqCheck.completedSetsCount}/3) සම්පූර්ණ කළ යුතුය.`
        );
      }
      return;
    }

    const alreadyCompleted = Boolean(completedChaptersMap[chapterId]);
    if (alreadyCompleted && silentIfAlreadyDone) {
      return;
    }

    if (isStudentAccount) {
      if (alreadyCompleted) return;
      setIsCompletingChapter(true);
      const res = await completeBeginnerChapter(chapterId);
      setIsCompletingChapter(false);
      if (!res.ok) {
        setNotification(res.error || 'පාඩම සම්පූර්ණ කිරීම සුරැකීමට නොහැකි විය.');
        return;
      }
      if (!isPaidUnlimitedBeginner && chNum < 5) {
        const nextMeta = BEGINNER_TEXTBOOK_CHAPTER_META.find((m) => m.num === chNum + 1);
        setNotification(
          `${chNum} වන පාඩම සම්පූර්ණයි! ${nextMeta ? nextMeta.shortTitleSi : 'ඊළඟ පාඩම'} පැය 24 කට පසු අන්ලොක් වනු ඇත.`
        );
      } else {
        setNotification(`${chNum} වන පාඩම සාර්ථකව සම්පූර්ණ කළා!`);
      }
      return;
    }

    // Guest: persist in localStorage
    if (!alreadyCompleted) {
      const nowIso = new Date().toISOString();
      const nextState: GuestTextbookDripState = {
        ...guestDrip,
        completedChapters: {
          ...guestDrip.completedChapters,
          [chapterId]: nowIso,
        },
      };
      persistGuestDrip(nextState);
      if (chNum < 5) {
        const nextMeta = BEGINNER_TEXTBOOK_CHAPTER_META.find((m) => m.num === chNum + 1);
        setNotification(
          `${chNum} වන පාඩම සම්පූර්ණයි! ${nextMeta ? nextMeta.shortTitleSi : 'ඊළඟ පාඩම'} පැය 24 කට පසු අන්ලොක් වනු ඇත.`
        );
      } else {
        setNotification(`${chNum} වන පාඩම සාර්ථකව සම්පූර්ණ කළා!`);
      }
    }
  };

  const handleVisitChapterTab = (chapterId: BeginnerTextbookChapterId, tabId: string) => {
    const cur = chapterStepProgressMap[chapterId] || {
      visitedTabs: [],
      completedSets: [],
      setScores: {},
    };
    if (cur.visitedTabs.includes(tabId)) return;

    if (isStudentAccount) {
      void recordBeginnerChapterStep(chapterId, { visitedTab: tabId });
      return;
    }

    const nextEntry: BeginnerChapterStepProgress = {
      ...cur,
      visitedTabs: [...cur.visitedTabs, tabId].slice(0, 15),
    };
    persistGuestDrip({
      ...guestDrip,
      chapterProgress: {
        ...(guestDrip.chapterProgress || {}),
        [chapterId]: nextEntry,
      },
    });
  };

  const handleCompleteChapterSet = async (
    chapterId: BeginnerTextbookChapterId,
    setKey: 'set1' | 'set2' | 'set3',
    score: number
  ) => {
    const cur = chapterStepProgressMap[chapterId] || {
      visitedTabs: [],
      completedSets: [],
      setScores: {},
    };
    const nextSets = cur.completedSets.includes(setKey)
      ? cur.completedSets
      : [...cur.completedSets, setKey];
    const nextEntry: BeginnerChapterStepProgress = {
      visitedTabs: [...cur.visitedTabs],
      completedSets: nextSets,
      setScores: {
        ...cur.setScores,
        [setKey]: Math.max(Number(cur.setScores[setKey] ?? 0), score),
      },
    };

    if (isStudentAccount) {
      await recordBeginnerChapterStep(chapterId, {
        completedSet: setKey,
        setScore: score,
      });
      if (hasFinishedAllChapterRequirements(chapterId, nextEntry).ok) {
        await handleCompleteTextbookChapter(chapterId, true, nextEntry);
      }
      return;
    }

    const nextGuestDrip: GuestTextbookDripState = {
      ...guestDrip,
      chapterProgress: {
        ...(guestDrip.chapterProgress || {}),
        [chapterId]: nextEntry,
      },
    };
    if (
      hasFinishedAllChapterRequirements(chapterId, nextEntry).ok &&
      !nextGuestDrip.completedChapters[chapterId]
    ) {
      nextGuestDrip.completedChapters = {
        ...nextGuestDrip.completedChapters,
        [chapterId]: new Date().toISOString(),
      };
      const chNum = getChapterNum(chapterId);
      if (chNum < 5) {
        const nextMeta = BEGINNER_TEXTBOOK_CHAPTER_META.find((m) => m.num === chNum + 1);
        setNotification(
          `${chNum} වන පාඩම සම්පූර්ණයි! ${nextMeta ? nextMeta.shortTitleSi : 'ඊළඟ පාඩම'} පැය 24 කට පසු අන්ලොක් වනු ඇත.`
        );
      } else {
        setNotification(`${chNum} වන පාඩම සාර්ථකව සම්පූර්ණ කළා!`);
      }
    }
    persistGuestDrip(nextGuestDrip);
  };

  const handleSaveAssignmentScore = (mod: BeginnerModuleId, score: number) => {
    const prevBest = progress.assignmentBestScores[mod] ?? 0;
    const next: BeginnerProgressState = {
      ...progress,
      assignmentBestScores: {
        ...progress.assignmentBestScores,
        [mod]: Math.max(prevBest, score),
      },
    };
    persistProgress(next);
    recordStudyActivity('beginner', 1, `assignment_done_${mod}`);
  };

  const handleToggleGrammar = (num: number) => {
    const exists = progress.studiedGrammarIds.includes(num);
    const nextList = exists
      ? progress.studiedGrammarIds.filter((n) => n !== num)
      : [...progress.studiedGrammarIds, num];
    persistProgress({ ...progress, studiedGrammarIds: nextList });
    if (!exists) {
      recordStudyActivity('beginner', 1, `grammar_studied_${num}`);
    }
  };

  const handleToggleCulture = (num: number) => {
    const exists = progress.studiedCultureIds.includes(num);
    const nextList = exists
      ? progress.studiedCultureIds.filter((n) => n !== num)
      : [...progress.studiedCultureIds, num];
    persistProgress({ ...progress, studiedCultureIds: nextList });
    if (!exists) {
      recordStudyActivity('beginner', 1, `culture_studied_${num}`);
    }
  };

  const handleResetProgress = () => {
    persistProgress(DEFAULT_PROGRESS);
    if (isGuestUser) {
      persistGuestDrip({ completedChapters: {}, chapterProgress: {}, unlockedCount: 1 });
    }
  };

  const handleSelectModule = (modId: BeginnerModuleId) => {
    if (isTextbookChapter(modId) && !isPaidUnlimitedBeginner) {
      const num = getChapterNum(modId);
      if (num > unlockedChapterCount) {
        setLockedNoticeTarget(modId);
        return;
      }
    }
    setLockedNoticeTarget(null);
    setActiveModule(modId);

    if (
      isFreeStudent &&
      isTextbookChapter(modId) &&
      studentStudyProgress.beginnerNewlyUnlockedChapterId === modId &&
      studentStudyProgress.beginnerSeenUnlockChapterId !== modId
    ) {
      void acknowledgeBeginnerUnlock(modId);
    }
    if (isGuestUser && guestDrip.newlyUnlockedChapterId === modId) {
      persistGuestDrip({ ...guestDrip, newlyUnlockedChapterId: undefined });
    }
  };

  const modulesMeta: {
    id: BeginnerModuleId;
    stepNum: string;
    titleSi: string;
    subtitleSi: string;
    totalQuestions: number;
    icon: React.FC<{ className?: string }>;
  }[] = [
    {
      id: 'hangul',
      stepNum: 'පියවර 01',
      titleSi: 'අක්ෂර මාලාව සහ නිපදවීම',
      subtitleSi: 'ස්වර 21 · ව්‍යංජන 19 · වගු 4 · හල් අකුරු',
      totalQuestions: HANGUL_ASSIGNMENTS.length,
      icon: Languages,
    },
    {
      id: 'time',
      stepNum: 'පියවර 02',
      titleSi: 'සංඛ්‍යා සහ වේලාව ගණනය',
      subtitleSi: 'මූලික/සයිනෝ සංඛ්‍යා · සජීවී ඔරලෝසුව · පැවරුම්',
      totalQuestions: TIME_ASSIGNMENTS.length,
      icon: Clock,
    },
    {
      id: 'grammar',
      stepNum: 'පියවර 03',
      titleSi: 'ව්‍යාකරණ 88 සහ නීති',
      subtitleSi: 'වාක්‍ය සෑදීම · නිපාත · කාල රූප',
      totalQuestions: GRAMMAR_ASSIGNMENTS.length,
      icon: BookOpen,
    },
    {
      id: 'culture',
      stepNum: 'පියවර 04',
      titleSi: 'සංස්කෘතිය, සංඥා සහ EPS නීති',
      subtitleSi: 'පාඩම් 60 · ආරක්ෂක සංඥා 53–56 · රක්ෂණ',
      totalQuestions: CULTURE_ASSIGNMENTS.length,
      icon: Globe,
    },
    {
      id: 'chapter1',
      stepNum: 'නව පොත 01',
      titleSi: '1. 자기소개 (Self Introduction · තමන්ව හඳුන්වා දීම)',
      subtitleSi: 'රටවල් 18 · රැකියා 16 · පැවරුම් 3 · UBT 2 (20 Qs)',
      totalQuestions: CHAPTER1_ALL_ASSIGNMENTS_TOTAL,
      icon: GraduationCap,
    },
    {
      id: 'chapter2',
      stepNum: 'නව පොත 02',
      titleSi: '2. 생활용품 (Daily Necessities · දෛනික අවශ්‍ය ද්‍රව්‍ය)',
      subtitleSi: 'කාර්යාල භාණ්ඩ 10 · ද්‍රව්‍ය 12 · පැවරුම් 3 · UBT 2',
      totalQuestions: CHAPTER2_ALL_ASSIGNMENTS_TOTAL,
      icon: Package,
    },
    {
      id: 'chapter3',
      stepNum: 'නව පොත 03',
      titleSi: '3. 위치와 장소 (Locations & Places · ස්ථාන සහ පිහිටීම)',
      subtitleSi: 'ගෘහ භාණ්ඩ 12 · ස්ථාන 16 · පැවරුම් 3 · UBT 2',
      totalQuestions: CHAPTER3_ALL_ASSIGNMENTS_TOTAL,
      icon: MapPin,
    },
    {
      id: 'chapter4',
      stepNum: 'නව පොත 04',
      titleSi: '4. 동작과 사물 (Actions & Objects · ක්‍රියාවන් සහ වස්තූන්)',
      subtitleSi: 'ක්‍රියා පද 10 · නාම පද 12 · පැවරුම් 3 · UBT 2',
      totalQuestions: CHAPTER4_ALL_ASSIGNMENTS_TOTAL,
      icon: Activity,
    },
    {
      id: 'chapter5',
      stepNum: 'නව පොත 05',
      titleSi: '5. 날짜와 요일 (Dates & Days · දින සහ සතියේ දවස්)',
      subtitleSi: 'දවස් 7 · මාස 12 · අතීත කාල -았/었- · UBT 2',
      totalQuestions: CHAPTER5_ALL_ASSIGNMENTS_TOTAL,
      icon: Calendar,
    },
  ];

  const totalAssignmentQuestions =
    HANGUL_ASSIGNMENTS.length +
    TIME_ASSIGNMENTS.length +
    GRAMMAR_ASSIGNMENTS.length +
    CULTURE_ASSIGNMENTS.length +
    CHAPTER1_ALL_ASSIGNMENTS_TOTAL +
    CHAPTER2_ALL_ASSIGNMENTS_TOTAL +
    CHAPTER3_ALL_ASSIGNMENTS_TOTAL +
    CHAPTER4_ALL_ASSIGNMENTS_TOTAL +
    CHAPTER5_ALL_ASSIGNMENTS_TOTAL;

  const totalEarnedScore =
    (progress.assignmentBestScores.hangul || 0) +
    (progress.assignmentBestScores.time || 0) +
    (progress.assignmentBestScores.grammar || 0) +
    (progress.assignmentBestScores.culture || 0) +
    (progress.assignmentBestScores.chapter1 || 0) +
    (progress.assignmentBestScores.chapter2 || 0) +
    (progress.assignmentBestScores.chapter3 || 0) +
    (progress.assignmentBestScores.chapter4 || 0) +
    (progress.assignmentBestScores.chapter5 || 0);

  const overallCompletionPct = Math.round((totalEarnedScore / totalAssignmentQuestions) * 100);

  const newlyUnlockedChapterId: BeginnerTextbookChapterId | null = useMemo(() => {
    if (isPaidUnlimitedBeginner) return null;
    if (isFreeStudent) {
      const cid = studentStudyProgress.beginnerNewlyUnlockedChapterId;
      if (
        cid &&
        (TEXTBOOK_IDS as readonly string[]).includes(cid) &&
        studentStudyProgress.beginnerSeenUnlockChapterId !== cid &&
        !completedChaptersMap[cid]
      ) {
        return cid as BeginnerTextbookChapterId;
      }
      return null;
    }
    const cid = guestDrip.newlyUnlockedChapterId;
    if (
      cid &&
      (TEXTBOOK_IDS as readonly string[]).includes(cid) &&
      !completedChaptersMap[cid]
    ) {
      return cid as BeginnerTextbookChapterId;
    }
    return null;
  }, [
    isPaidUnlimitedBeginner,
    isFreeStudent,
    studentStudyProgress.beginnerNewlyUnlockedChapterId,
    studentStudyProgress.beginnerSeenUnlockChapterId,
    guestDrip.newlyUnlockedChapterId,
    completedChaptersMap,
  ]);

  const activeTextbookMeta = isTextbookChapter(activeModule)
    ? BEGINNER_TEXTBOOK_CHAPTER_META.find((m) => m.id === activeModule)
    : null;
  const isCurrentChapterCompleted = isTextbookChapter(activeModule)
    ? Boolean(completedChaptersMap[activeModule])
    : false;
  const nextChapterNumAfterUnlocked = unlockedChapterCount < 5 ? unlockedChapterCount + 1 : null;
  const nextChapterMetaAfterUnlocked = nextChapterNumAfterUnlocked
    ? BEGINNER_TEXTBOOK_CHAPTER_META.find((m) => m.num === nextChapterNumAfterUnlocked)
    : null;

  return (
    <section className="py-8 sm:py-12 bg-slate-50 min-h-[calc(100vh-7rem)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Clean Page Header & Self-Study Progress Bar */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#C51D3A]">
                <Sparkles className="w-4 h-4" />
                <span>මුල සිට ස්වයං-ඉගෙනුම් ඇකඩමිය · Zero-to-EPS Self Study</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-[#092B63] tracking-tight">
                මුල සිට කොරියානු භාෂාව තනිවම ඉගෙනගමු
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 max-w-3xl leading-relaxed">
                කොරියානු භාෂාව පිළිබඳ කිසිදු මූලික දැනුමක් නොමැති සිසුවෙකුට පවා අක්ෂර නිර්මාණයේ සිට සංඛ්‍යා, වේලාව, ව්‍යාකරණ 88, සංස්කෘතික නීති සහ 2026–2027 නව විෂය නිර්දේශ පාඩම් 01 සිට 05 දක්වා සැබෑ පොතේ රූප සටහන්, දෙබස් හා UBT විභාග සමඟ ස්වයං-අධ්‍යයනය කළ හැකිය.
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 min-w-[240px] space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-600 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-[#092B63]" />
                  <span>පැවරුම් ප්‍රගතිය</span>
                </span>
                <span className="text-[#092B63] tabular-nums">{overallCompletionPct}%</span>
              </div>
              <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#092B63] transition-all duration-300"
                  style={{ width: `${overallCompletionPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                <span>
                  මුළු ලකුණු: {totalEarnedScore}/{totalAssignmentQuestions}
                </span>
                {totalEarnedScore > 0 && (
                  <button
                    type="button"
                    onClick={handleResetProgress}
                    className="text-slate-600 hover:text-red-700 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Unlimited vs 24-Hour Progressive Drip Status Strip */}
          {isPaidUnlimitedBeginner ? (
            <div className="rounded-xl bg-gradient-to-r from-[#092B63] to-[#164B9B] text-white px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2.5">
                <InfinityIcon className="w-5 h-5 text-amber-300 shrink-0" />
                <span>
                  <strong>Unlimited ප්‍රවේශය සක්‍රියයි!</strong> ඔබගේ{' '}
                  <strong className="uppercase text-amber-300">
                    {currentUser?.role === 'admin' ? 'Admin' : currentUser?.packageTier}
                  </strong>{' '}
                  පැකේජය යටතේ පෙළපොතේ සියලුම පාඩම් 1 සිට 5 දක්වා කිසිදු ලොක් වීමකින් තොරව දිනකට ඇති තරම් අධ්‍යයනය කළ හැක.
                </span>
              </div>
              <span className="text-[11px] font-black text-emerald-300 whitespace-nowrap shrink-0">
                ✓ All 5 Lessons Unlocked
              </span>
            </div>
          ) : (
            <div className="rounded-xl bg-blue-50/90 border border-blue-200 px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <div className="font-black text-[#092B63] flex items-center gap-2">
                  <Timer className="w-4 h-4 text-[#C51D3A] shrink-0" />
                  <span>
                    {isFreeStudent
                      ? 'Free ගිණුම — පැය 24 ක්‍රමික පාඩම් අන්ලොක් පද්ධතිය (Database Synced)'
                      : 'ආරම්භක ප්‍රවේශය — පැය 24 ක්‍රමික පාඩම් අන්ලොක් පද්ධතිය'}
                  </span>
                </div>
                <p className="text-slate-700 leading-relaxed">
                  පෙළපොතේ පාඩම් (01 සිට 05 දක්වා) එකින් එක සම්පූර්ණ කළ පසු, ඊළඟ පාඩම අන්ලොක් වන්නේ{' '}
                  <strong>පැය 24කට (දින 1කට) පසුවයි</strong>.{' '}
                  <span className="text-[#092B63] font-bold">
                    Silver, Gold හෝ Premium පැකේජ මිලදී ගත් සිසුන්ට සියලුම පාඩම් Unlimited විවෘත වේ.
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {hasPendingCountdown && nextChapterMetaAfterUnlocked && (
                  <div className="bg-white border border-blue-300 rounded-xl px-3.5 py-2 flex items-center gap-2 shadow-2xs">
                    <Clock className="w-4 h-4 text-[#C51D3A] shrink-0" />
                    <div>
                      <div className="text-[10px] font-bold text-slate-500">
                        {nextChapterMetaAfterUnlocked.shortTitleSi} අන්ලොක් වීමට:
                      </div>
                      <div className="font-mono text-sm font-black text-[#092B63] tabular-nums">
                        {formatCountdownHMS(msRemaining)}
                      </div>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setSelectedCheckoutPackage('silver');
                    setActiveModal('checkout');
                  }}
                  className="px-3.5 py-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white font-extrabold text-[11px] whitespace-nowrap cursor-pointer transition-colors"
                >
                  Unlimited පාඩම් ලබාගන්න →
                </button>
              </div>
            </div>
          )}

          {/* Newly Unlocked Lesson Celebration Alert (Guest / Free after 24h completes) */}
          {newlyUnlockedChapterId && (
            <div className="rounded-xl bg-emerald-50 border-2 border-emerald-400 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Unlock className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <div className="font-black text-emerald-950 text-sm">
                    සුභ පැතුම්!{' '}
                    {BEGINNER_TEXTBOOK_CHAPTER_META.find((m) => m.id === newlyUnlockedChapterId)?.titleSi}{' '}
                    දැන් අන්ලොක් වී ඇත!
                  </div>
                  <p className="text-emerald-800 mt-0.5">
                    ඔබගේ පැය 24 කාලසීමාව සම්පූර්ණ විය. දැන්ම මෙම නව පාඩම අධ්‍යයනය ආරම්භ කරන්න.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleSelectModule(newlyUnlockedChapterId)}
                className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold whitespace-nowrap cursor-pointer shrink-0"
              >
                එම පාඩම දැන්ම කරන්න →
              </button>
            </div>
          )}

          {/* Locked Chapter Prompt Notice */}
          {lockedNoticeTarget && !isPaidUnlimitedBeginner && (
            <div className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-start gap-2.5 text-amber-950">
                <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-black">
                    {BEGINNER_TEXTBOOK_CHAPTER_META.find((m) => m.id === lockedNoticeTarget)?.titleSi}{' '}
                    තවමත් අගුළු දමා ඇත
                  </div>
                  <p className="text-amber-900">
                    {getChapterNum(lockedNoticeTarget) === unlockedChapterCount + 1 &&
                    hasPendingCountdown ? (
                      <>
                        මෙම පාඩම අන්ලොක් වීමට ඉතිරි කාලය:{' '}
                        <strong className="font-mono text-sm text-[#092B63] tabular-nums">
                          {formatCountdownHMS(msRemaining)}
                        </strong>
                      </>
                    ) : (
                      <>
                        මුලින්ම{' '}
                        <strong>
                          {
                            BEGINNER_TEXTBOOK_CHAPTER_META.find(
                              (m) => m.num === unlockedChapterCount
                            )?.shortTitleSi
                          }
                        </strong>{' '}
                        සම්පූර්ණ කරන්න. ඉන්පසු පැය 24කින් ඊළඟ පාඩම අන්ලොක් වේ.
                      </>
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedCheckoutPackage('premium');
                  setActiveModal('checkout');
                }}
                className="px-3.5 py-2 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white font-bold text-[11px] whitespace-nowrap cursor-pointer shrink-0"
              >
                සියල්ලම Unlimited විවෘත කරන්න →
              </button>
            </div>
          )}

          {/* 9-Module Learning Path Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 pt-1">
            {modulesMeta.map((mod) => {
              const modId = mod.id;
              const Icon = mod.icon;
              const isActive = activeModule === modId;
              const modScore = progress.assignmentBestScores[modId] ?? 0;
              const modPassed = modScore >= Math.ceil(mod.totalQuestions * 0.7);

              const isChapter = isTextbookChapter(modId);
              const chNum = isTextbookChapter(modId) ? getChapterNum(modId) : 0;
              const isLocked =
                isChapter && !isPaidUnlimitedBeginner && chNum > unlockedChapterCount;
              const isCompletedChapter = isChapter && Boolean(completedChaptersMap[modId]);
              const isWaitingCountdownHere =
                isLocked && chNum === unlockedChapterCount + 1 && hasPendingCountdown;

              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => handleSelectModule(mod.id)}
                  className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
                    isLocked
                      ? 'bg-slate-100/90 border-slate-200 text-slate-600 hover:border-amber-400'
                      : isActive
                      ? 'bg-[#092B63] text-white border-[#092B63] shadow-sm'
                      : 'bg-slate-50 hover:bg-white hover:border-[#092B63] border-slate-200 text-slate-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-extrabold uppercase tracking-wider ${
                        isLocked
                          ? 'text-slate-500'
                          : isActive
                          ? 'text-amber-300'
                          : 'text-[#C51D3A]'
                      }`}
                    >
                      {mod.stepNum}
                    </span>
                    {isLocked ? (
                      <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                    ) : (
                      <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-[#092B63]'}`} />
                    )}
                  </div>
                  <div>
                    <div className="text-sm font-black leading-snug">{mod.titleSi}</div>
                    <div
                      className={`text-[11px] mt-1 ${
                        isLocked
                          ? 'text-slate-500'
                          : isActive
                          ? 'text-blue-100'
                          : 'text-slate-600'
                      }`}
                    >
                      {mod.subtitleSi}
                    </div>
                  </div>
                  <div
                    className={`pt-2 border-t text-[11px] font-bold flex items-center justify-between gap-2 tabular-nums ${
                      isLocked
                        ? 'border-slate-200 text-amber-800'
                        : isActive
                        ? 'border-white/20 text-blue-100'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {isLocked ? (
                      isWaitingCountdownHere ? (
                        <span className="inline-flex items-center gap-1 font-mono text-[#092B63]">
                          <Timer className="w-3.5 h-3.5 text-[#C51D3A]" />
                          <span>{formatCountdownHMS(msRemaining)}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          <span>පැය 24කින් විවෘත වේ</span>
                        </span>
                      )
                    ) : (
                      <>
                        <span>
                          පැවරුම්: {modScore}/{mod.totalQuestions}
                        </span>
                        {(modPassed || isCompletedChapter) && (
                          <span className="inline-flex items-center gap-1 text-emerald-500">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {isCompletedChapter && <span className="text-[10px]">සම්පූර්ණයි</span>}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Module Workspace */}
        {activeModule === 'hangul' && (
          <HangulLab
            bestAssignmentScore={progress.assignmentBestScores.hangul}
            onSaveAssignmentScore={(score) => handleSaveAssignmentScore('hangul', score)}
          />
        )}

        {activeModule === 'time' && (
          <TimeNumbersLab
            bestAssignmentScore={progress.assignmentBestScores.time}
            onSaveAssignmentScore={(score) => handleSaveAssignmentScore('time', score)}
          />
        )}

        {activeModule === 'grammar' && (
          <GrammarStudio
            studiedGrammarIds={progress.studiedGrammarIds}
            onToggleStudiedGrammar={handleToggleGrammar}
            bestAssignmentScore={progress.assignmentBestScores.grammar}
            onSaveAssignmentScore={(score) => handleSaveAssignmentScore('grammar', score)}
          />
        )}

        {activeModule === 'culture' && (
          <CultureEpsGuide
            studiedCultureIds={progress.studiedCultureIds}
            onToggleStudiedCulture={handleToggleCulture}
            bestAssignmentScore={progress.assignmentBestScores.culture}
            onSaveAssignmentScore={(score) => handleSaveAssignmentScore('culture', score)}
          />
        )}

        {activeModule === 'chapter1' && (
          <Chapter1SelfIntroLab
            bestAssignmentScore={progress.assignmentBestScores.chapter1}
            onSaveAssignmentScore={(score) => handleSaveAssignmentScore('chapter1', score)}
            visitedTabs={chapterStepProgressMap.chapter1?.visitedTabs}
            completedSets={chapterStepProgressMap.chapter1?.completedSets}
            savedSetScores={chapterStepProgressMap.chapter1?.setScores}
            onVisitTab={(tabId) => handleVisitChapterTab('chapter1', tabId)}
            onCompleteAssignmentSet={(setKey, score) =>
              void handleCompleteChapterSet('chapter1', setKey, score)
            }
          />
        )}

        {activeModule === 'chapter2' && (
          <Chapter2DailyItemsLab
            bestAssignmentScore={progress.assignmentBestScores.chapter2}
            onSaveAssignmentScore={(score) => handleSaveAssignmentScore('chapter2', score)}
            visitedTabs={chapterStepProgressMap.chapter2?.visitedTabs}
            completedSets={chapterStepProgressMap.chapter2?.completedSets}
            savedSetScores={chapterStepProgressMap.chapter2?.setScores}
            onVisitTab={(tabId) => handleVisitChapterTab('chapter2', tabId)}
            onCompleteAssignmentSet={(setKey, score) =>
              void handleCompleteChapterSet('chapter2', setKey, score)
            }
          />
        )}

        {activeModule === 'chapter3' && (
          <Chapter3LocationsLab
            bestAssignmentScore={progress.assignmentBestScores.chapter3}
            onSaveAssignmentScore={(score) => handleSaveAssignmentScore('chapter3', score)}
            visitedTabs={chapterStepProgressMap.chapter3?.visitedTabs}
            completedSets={chapterStepProgressMap.chapter3?.completedSets}
            savedSetScores={chapterStepProgressMap.chapter3?.setScores}
            onVisitTab={(tabId) => handleVisitChapterTab('chapter3', tabId)}
            onCompleteAssignmentSet={(setKey, score) =>
              void handleCompleteChapterSet('chapter3', setKey, score)
            }
          />
        )}

        {activeModule === 'chapter4' && (
          <Chapter4ActionsLab
            bestAssignmentScore={progress.assignmentBestScores.chapter4}
            onSaveAssignmentScore={(score) => handleSaveAssignmentScore('chapter4', score)}
            visitedTabs={chapterStepProgressMap.chapter4?.visitedTabs}
            completedSets={chapterStepProgressMap.chapter4?.completedSets}
            savedSetScores={chapterStepProgressMap.chapter4?.setScores}
            onVisitTab={(tabId) => handleVisitChapterTab('chapter4', tabId)}
            onCompleteAssignmentSet={(setKey, score) =>
              void handleCompleteChapterSet('chapter4', setKey, score)
            }
          />
        )}

        {activeModule === 'chapter5' && (
          <Chapter5DatesLab
            bestAssignmentScore={progress.assignmentBestScores.chapter5}
            onSaveAssignmentScore={(score) => handleSaveAssignmentScore('chapter5', score)}
            visitedTabs={chapterStepProgressMap.chapter5?.visitedTabs}
            completedSets={chapterStepProgressMap.chapter5?.completedSets}
            savedSetScores={chapterStepProgressMap.chapter5?.setScores}
            onVisitTab={(tabId) => handleVisitChapterTab('chapter5', tabId)}
            onCompleteAssignmentSet={(setKey, score) =>
              void handleCompleteChapterSet('chapter5', setKey, score)
            }
          />
        )}

        {/* Explicit Textbook Chapter Completion & 24-Hour Next-Lesson Unlock Bar */}
        {isTextbookChapter(activeModule) && activeTextbookMeta && (() => {
          const reqStatus = hasFinishedAllChapterRequirements(activeModule);
          const canCompleteNow = isPaidUnlimitedBeginner || reqStatus.ok;
          return (
            <div className="bg-white border-2 border-[#092B63]/20 rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
              <div className="space-y-1.5">
                <div className="text-xs font-black text-[#092B63] flex items-center gap-2">
                  {isCurrentChapterCompleted ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                  )}
                  <span>{activeTextbookMeta.titleSi}</span>
                </div>
                {isPaidUnlimitedBeginner ? (
                  <p className="text-xs text-slate-600">
                    {isCurrentChapterCompleted
                      ? 'ඔබ මෙම පාඩම සම්පූර්ණ කර ඇත. Unlimited පැකේජය යටතේ ඕනෑම පාඩමකට දැන්ම මාරු විය හැක.'
                      : 'මෙම පාඩම අධ්‍යයනය කර අවසන් නම් සම්පූර්ණ ලෙස සලකුණු කර ඊළඟ පාඩමට යන්න.'}
                  </p>
                ) : isCurrentChapterCompleted ? (
                  activeTextbookMeta.num < 5 ? (
                    hasPendingCountdown &&
                    nextChapterNumAfterUnlocked === activeTextbookMeta.num + 1 ? (
                      <p className="text-xs text-slate-700 leading-relaxed">
                        මෙම පාඩම සම්පූර්ණයි!{' '}
                        <strong>
                          {
                            BEGINNER_TEXTBOOK_CHAPTER_META.find(
                              (m) => m.num === activeTextbookMeta.num + 1
                            )?.shortTitleSi
                          }
                        </strong>{' '}
                        අන්ලොක් වීමට ඉතිරි කාලය:{' '}
                        <span className="font-mono font-black text-sm text-[#092B63] tabular-nums">
                          {formatCountdownHMS(msRemaining)}
                        </span>
                      </p>
                    ) : (
                      <p className="text-xs text-emerald-700 font-bold">
                        ✓ මෙම පාඩම සම්පූර්ණයි! ඊළඟ පාඩම දැන් විවෘත කර ඇත.
                      </p>
                    )
                  ) : (
                    <p className="text-xs text-emerald-700 font-bold">
                      ✓ විශිෂ්ටයි! ඔබ පෙළපොතේ පාඩම් 5ම සාර්ථකව අවසන් කර ඇත.
                    </p>
                  )
                ) : (
                  <div className="space-y-1">
                    <p className="text-xs text-slate-600 leading-relaxed">
                      මෙම පාඩමේ සියලුම කොටස් 9 අධ්‍යයනය කර පැවරුම් කට්ටල 3ම සම්පූර්ණ කළ පසු{' '}
                      {activeTextbookMeta.num < 5
                        ? 'ඊළඟ පාඩම පැය 24කින් අන්ලොක් වීමේ කාලගණනය ස්වයංක්‍රීයව ආරම්භ වේ.'
                        : 'පාඩම සම්පූර්ණ ලෙස සටහන් වේ.'}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold tabular-nums">
                      <span className={reqStatus.visitedCount >= 9 ? 'text-emerald-700' : 'text-slate-700'}>
                        පාඩම් කොටස්: {reqStatus.visitedCount}/9 {reqStatus.visitedCount >= 9 ? '✓' : ''}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className={reqStatus.completedSetsCount >= 3 ? 'text-emerald-700' : 'text-slate-700'}>
                        පැවරුම් කට්ටල: {reqStatus.completedSetsCount}/3 {reqStatus.completedSetsCount >= 3 ? '✓' : ''}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {!isCurrentChapterCompleted ? (
                  <button
                    type="button"
                    disabled={isCompletingChapter || !canCompleteNow}
                    onClick={() => void handleCompleteTextbookChapter(activeModule, false)}
                    className={`px-5 py-3 rounded-xl text-xs font-black inline-flex items-center gap-2 transition-colors ${
                      canCompleteNow
                        ? 'text-white bg-emerald-700 hover:bg-emerald-800 cursor-pointer disabled:opacity-60'
                        : 'text-slate-500 bg-slate-100 border border-slate-200 cursor-not-allowed'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {isCompletingChapter
                        ? 'සුරකිමින් පවතී...'
                        : canCompleteNow
                        ? 'මෙම පාඩම අවසන් කළා (Complete Lesson)'
                        : `පියවර 9/9 (${reqStatus.visitedCount}/9) & පැවරුම් 3/3 (${reqStatus.completedSetsCount}/3) අවසන් කරන්න`}
                    </span>
                  </button>
                ) : activeTextbookMeta.num < 5 &&
                  (isPaidUnlimitedBeginner || unlockedChapterCount >= activeTextbookMeta.num + 1) ? (
                  <button
                    type="button"
                    onClick={() =>
                      handleSelectModule(`chapter${activeTextbookMeta.num + 1}` as BeginnerTextbookChapterId)
                    }
                    className="px-5 py-3 rounded-xl text-xs font-black text-white bg-[#092B63] hover:bg-[#164B9B] inline-flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <span>ඊළඟ පාඩම ({activeTextbookMeta.num + 1} වන පාඩම) අරඹන්න →</span>
                  </button>
                ) : !isPaidUnlimitedBeginner ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCheckoutPackage('silver');
                      setActiveModal('checkout');
                    }}
                    className="px-4 py-3 rounded-xl text-xs font-extrabold text-white bg-[#092B63] hover:bg-[#164B9B] cursor-pointer transition-colors"
                  >
                    බලා නොසිට Unlimited විවෘත කරන්න →
                  </button>
                ) : null}
              </div>
            </div>
          );
        })()}

        {/* Next Step Callout Banner -> Direct Transition to Practice Bank & UBT */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-black text-slate-900">
              මූලික පාඩම් සම්පූර්ණද? ඊළඟ පියවරට යමු!
            </div>
            <p className="text-xs text-slate-600">
              අක්ෂර හා ව්‍යාකරණ පුහුණු වූ පසු ප්‍රශ්න 2,000+ බැංකුව හා සැබෑ UBT ආදර්ශ විභාග උත්සාහ කරන්න.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveView('questions')}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#092B63] bg-slate-100 hover:bg-slate-200 cursor-pointer"
            >
              ප්‍රශ්න බැංකුව (2000+)
            </button>
            <button
              type="button"
              onClick={() => setActiveView('ubt_exam')}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] cursor-pointer"
            >
              UBT විභාග අරඹන්න →
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
