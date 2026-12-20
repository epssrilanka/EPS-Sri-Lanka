import React, { Suspense, useState, useEffect, useRef } from 'react';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { useApp } from '../context/AppContext';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileText,
  Flag,
  Headphones,
  Laptop,
  ListChecks,
  Lock,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { PackageTier, Question, UBTExam } from '../types';
import confetti from 'canvas-confetti';
import { ProtectedQuestionImage } from './ProtectedQuestionImage';
import { preloadQuestionImageUrls } from '../utils/imageUtils';
import {
  isBasicStarterUbtExam,
  sortUbtExamsSimpleToComplex,
} from '../utils/ubtExamSanitizer';
import {
  ColorBlindnessResult,
  ColorBlindnessResultCard,
  ColorBlindnessTest,
} from './ColorBlindnessTest';
import {
  formatCountdownToNext8am,
  getColombo8amCycleKey,
  getNext8amColomboTimestamp,
} from '../utils/deviceId';

const getTodayColomboDate = (): string => {
  try {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' });
  } catch {
    return new Date().toISOString().split('T')[0];
  }
};

const getDailyAttemptStorageKey = (userId?: string): string =>
  `eps_ubt_daily_results_${getTodayColomboDate()}_${userId || 'guest'}`;

const readDailyAttemptCount = (userId?: string): number => {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(getDailyAttemptStorageKey(userId));
    const parsed = Number(raw || '0');
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
};

const writeDailyAttemptCount = (count: number, userId?: string): void => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getDailyAttemptStorageKey(userId), String(count));
  } catch {
    // Ignore storage quota restrictions
  }
};

const ProtectedPdfReader = lazyWithRetry(
  () => import('./ProtectedPdfReader').then((m) => ({ default: m.ProtectedPdfReader })),
  'ProtectedPdfReader'
);

const triggerExamPdfPrefetch = (rawUrl?: string) => {
  if (!rawUrl) return;
  import('../utils/pdfEngine')
    .then((m) => m.prefetchPdfOnIntent(rawUrl))
    .catch(() => {});
};

export const UBTExamSimulator: React.FC = () => {
  const {
    exams,
    packages,
    activeExamId,
    setActiveExamId,
    currentUser,
    examAttempts,
    recordExamAttempt,
    canStartUbtExamToday,
    studentStudyProgress,
    syncStudyProgress,
    setActiveModal,
    setSelectedCheckoutPackage,
    setNotification,
    ensureExamLoaded,
  } = useApp();

  const paidPackagePrices = packages
    .filter((p) => p.tier !== 'free' && p.discountedPrice > 0)
    .map((p) => p.discountedPrice);
  const lowestPaidPrice = paidPackagePrices.length > 0 ? Math.min(...paidPackagePrices) : 1500;

  // Lobby filter tab
  const [lobbyFilter, setLobbyFilter] = useState<'all' | 'ubt' | 'omr'>('all');
  const [countdownText, setCountdownText] = useState<string>(() => formatCountdownToNext8am().text);
  const lastCycleRef = useRef<string>(getColombo8amCycleKey());

  // Selected Exam
  const exam = exams.find((e) => e.id === activeExamId);
  const isOmrExam = exam?.examMode === 'omr';
  const [isLoadingExamDetail, setIsLoadingExamDetail] = useState(false);

  useEffect(() => {
    if (!exam || exam.examMode === 'omr' || exam.questions.length > 0) {
      setIsLoadingExamDetail(false);
      return;
    }
    let cancelled = false;
    setIsLoadingExamDetail(true);
    void ensureExamLoaded(exam.id)
      .then((loaded) => {
        if (!cancelled && loaded && loaded.questions.length > 1) {
          setHasReachedEnd(false);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingExamDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [exam?.id, exam?.examMode, exam?.questions.length, ensureExamLoaded]);

  // Exam taking state
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<string, number>>({});
  const userAnswersRef = useRef<Record<string, number>>({});
  const questionTopRef = useRef<HTMLDivElement | null>(null);
  const ubtHeaderRef = useRef<HTMLDivElement | null>(null);
  const resultsTopRef = useRef<HTMLDivElement | null>(null);
  const [flaggedQuestions, setFlaggedQuestions] = useState<string[]>([]);
  const [timeLeftSeconds, setTimeLeftSeconds] = useState(50 * 60);
  const [examPhase, setExamPhase] = useState<'taking' | 'color_blindness' | 'results'>('taking');
  const [colorBlindnessResult, setColorBlindnessResult] = useState<ColorBlindnessResult | null>(
    null
  );
  const [submittedByTimeout, setSubmittedByTimeout] = useState(false);
  const [audioPlayCount, setAudioPlayCount] = useState<Record<string, number>>({});
  const [showSinhalaMeaning, setShowSinhalaMeaning] = useState(false);
  const [fontSize, setFontSize] = useState<'normal' | 'large' | 'xlarge'>('normal');
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [hasReachedEnd, setHasReachedEnd] = useState(false);
  const [colorTestAttemptSeed, setColorTestAttemptSeed] = useState(1);
  const [omrMobileView, setOmrMobileView] = useState<'pdf' | 'sheet'>('pdf');
  const ttsBlobUrlCacheRef = useRef<Map<string, string>>(new Map());
  const ttsInflightRef = useRef<Map<string, Promise<string | null>>>(new Map());
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const [lastScore, setLastScore] = useState<{
    reading: number;
    listening: number;
    total: number;
    totalMarks: number;
    correctCount: number;
    wrongCount: number;
    unansweredCount: number;
    passed: boolean;
  } | null>(null);

  useEffect(() => {
    userAnswersRef.current = userAnswers;
  }, [userAnswers]);

  // Pre-warm any OMR exam PDFs silently on mount
  useEffect(() => {
    const omrUrls = exams
      .filter((ex) => ex.examMode === 'omr' && ex.omrPdfUrl)
      .map((ex) => ex.omrPdfUrl as string);
    if (omrUrls.length > 0) {
      import('../utils/pdfEngine')
        .then((m) => m.warmPdfCatalog(omrUrls, omrUrls.slice(0, 2)))
        .catch(() => {});
    }
  }, [exams]);

  // Sync daily 8 AM study progress on mount & rollover
  useEffect(() => {
    if (currentUser?.role === 'student' && currentUser.isActive === true) {
      void syncStudyProgress();
    }
  }, [currentUser?.id, currentUser?.isActive, currentUser?.packageTier, syncStudyProgress]);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setCountdownText(formatCountdownToNext8am(now).text);
      const currentCycle = getColombo8amCycleKey(now);
      if (currentCycle !== lastCycleRef.current) {
        lastCycleRef.current = currentCycle;
        if (currentUser?.role === 'student' && currentUser.isActive === true) {
          void syncStudyProgress();
        }
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [currentUser?.role, currentUser?.isActive, syncStudyProgress]);

  const [dailyAttemptOrdinal, setDailyAttemptOrdinal] = useState<number>(() =>
    readDailyAttemptCount(currentUser?.id)
  );
  const [unlockedForCurrentAttempt, setUnlockedForCurrentAttempt] = useState<boolean>(true);

  const isInactiveStudent = currentUser?.role === 'student' && currentUser.isActive !== true;
  const userTier: PackageTier = currentUser?.packageTier || 'free';
  const isPaidMember = Boolean(
    currentUser &&
      currentUser.isActive === true &&
      userTier !== 'free' &&
      currentUser.packageValidUntil !== 'expired' &&
      currentUser.packageValidUntil !== 'pending'
  );
  const isPaidOrAdmin = currentUser?.role === 'admin' || isPaidMember;
  // Immediate score shown upon completion of every allowed exam
  const canViewExamResults = !isInactiveStudent && unlockedForCurrentAttempt;
  const ubtQuota = canStartUbtExamToday();

  const newExamIdSet = new Set(studentStudyProgress?.ubtNewExamIds || []);
  const completedExamIdSet = new Set(studentStudyProgress?.ubtCompletedExamIds || []);

  const normalizeTtsText = (raw?: string | null): string =>
    String(raw || '')
      .replace(/[\r\n\t]+/g, ' ')
      .trim()
      .slice(0, 220);

  const preloadKoreanAudioUrl = (rawText?: string | null): Promise<string | null> => {
    const clean = normalizeTtsText(rawText);
    if (!clean) return Promise.resolve(null);
    const cached = ttsBlobUrlCacheRef.current.get(clean);
    if (cached) return Promise.resolve(cached);
    const pending = ttsInflightRef.current.get(clean);
    if (pending) return pending;

    const job = (async () => {
      try {
        const res = await fetch(`/api/dictionary/tts?lang=ko&text=${encodeURIComponent(clean)}`, {
          cache: 'force-cache',
        });
        if (!res.ok) return null;
        const blob = await res.blob();
        if (!blob || blob.size < 64) return null;
        const blobUrl = URL.createObjectURL(blob);
        ttsBlobUrlCacheRef.current.set(clean, blobUrl);
        return blobUrl;
      } catch {
        return null;
      } finally {
        ttsInflightRef.current.delete(clean);
      }
    })();

    ttsInflightRef.current.set(clean, job);
    return job;
  };

  const extractExamAudioSnippets = (qs: Question[]): string[] => {
    const snippets: string[] = [];
    const seen = new Set<string>();
    const addSnippet = (raw?: string | null) => {
      const clean = normalizeTtsText(raw);
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        snippets.push(clean);
      }
    };
    for (const q of qs) {
      if (q.audioScriptKorean) addSnippet(q.audioScriptKorean);
      else if (q.type === 'listening' && q.questionKorean) addSnippet(q.questionKorean);
      if (Array.isArray(q.options)) {
        for (const opt of q.options) {
          if (opt.audioScriptKorean) addSnippet(opt.audioScriptKorean);
        }
      }
    }
    return snippets;
  };

  const preloadExamAudioWindow = (ex: UBTExam, centerIdx = 0, aheadCount = 4) => {
    if (!ex || ex.examMode === 'omr' || ex.questions.length === 0) return;
    const startIdx = Math.max(0, centerIdx - 1);
    const endIdx = Math.min(ex.questions.length - 1, centerIdx + aheadCount);
    const windowQs = ex.questions.slice(startIdx, endIdx + 1);
    const snippets = extractExamAudioSnippets(windowQs);
    snippets.forEach((txt) => {
      void preloadKoreanAudioUrl(txt);
    });
  };

  useEffect(() => {
    const cacheMap = ttsBlobUrlCacheRef.current;
    return () => {
      if (activeAudioRef.current) {
        try {
          activeAudioRef.current.pause();
        } catch {}
        activeAudioRef.current = null;
      }
      cacheMap.forEach((blobUrl) => {
        try {
          URL.revokeObjectURL(blobUrl);
        } catch {}
      });
      cacheMap.clear();
    };
  }, []);

  // Eagerly preload question & option images + audio around the active question index for instant transitions & 0ms audio playback
  useEffect(() => {
    if (!exam || exam.examMode === 'omr' || exam.questions.length === 0) return;
    const urlsToPreload: (string | undefined)[] = [];
    const startIdx = Math.max(0, currentQuestionIndex - 1);
    const endIdx = Math.min(exam.questions.length - 1, currentQuestionIndex + 5);
    for (let i = startIdx; i <= endIdx; i++) {
      const q = exam.questions[i];
      if (!q) continue;
      if (q.imageUrl) urlsToPreload.push(q.imageUrl);
      q.options.forEach((opt) => {
        if (opt.imageUrl) urlsToPreload.push(opt.imageUrl);
      });
    }
    if (urlsToPreload.length > 0) {
      preloadQuestionImageUrls(urlsToPreload);
    }
    preloadExamAudioWindow(exam, currentQuestionIndex, 5);
  }, [exam, currentQuestionIndex]);

  // Background-warm all listening tracks in the active exam in gentle batches so later listening questions are already cached on click
  useEffect(() => {
    if (!exam || exam.examMode === 'omr' || examPhase !== 'taking') return;
    let cancelled = false;
    const allAudioSnippets = extractExamAudioSnippets(exam.questions);
    if (allAudioSnippets.length === 0) return;

    void (async () => {
      for (let i = 0; i < allAudioSnippets.length; i += 3) {
        if (cancelled) break;
        const batch = allAudioSnippets.slice(i, i + 3);
        await Promise.allSettled(batch.map((snippet) => preloadKoreanAudioUrl(snippet)));
        if (cancelled) break;
        await new Promise((r) => setTimeout(r, 80));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [exam?.id, examPhase]);

  const hasExamAccess = (ex: UBTExam) => {
    if (currentUser?.role === 'admin') return true;
    if (
      currentUser?.role === 'student' &&
      currentUser.isActive === true &&
      (newExamIdSet.has(ex.id) || completedExamIdSet.has(ex.id))
    ) {
      return true;
    }
    if (ex.examMode === 'omr') {
      if (ex.isFreeOnHomepage) return true;
      const allowed = ex.omrAllowedTiers || ['silver', 'gold', 'premium'];
      if (!currentUser || !isPaidMember) return allowed.includes('free');
      return allowed.includes(userTier);
    }
    if (ex.isFreeOnHomepage || ex.packageTier === 'all' || ex.packageTier === 'free') return true;
    if (!currentUser || !isPaidMember) return false;
    const tierRank: Record<string, number> = { free: 0, silver: 1, gold: 2, premium: 3 };
    return (tierRank[userTier] ?? 0) >= (tierRank[ex.packageTier] ?? 99);
  };

  // Reset exam on new exam select
  useEffect(() => {
    if (activeAudioRef.current) {
      try {
        activeAudioRef.current.pause();
      } catch {}
      activeAudioRef.current = null;
    }
    if (exam) {
      setCurrentQuestionIndex(0);
      setHasReachedEnd(exam.questions.length <= 1);
      setUserAnswers({});
      userAnswersRef.current = {};
      setFlaggedQuestions([]);
      setTimeLeftSeconds((exam.durationMinutes || 50) * 60);
      setExamPhase('taking');
      setColorBlindnessResult(null);
      setSubmittedByTimeout(false);
      setShowSubmitConfirm(false);
      setOmrMobileView('pdf');
      setLastScore(null);
      setAudioPlayCount({});
      setShowSinhalaMeaning(false);
    }
  }, [activeExamId]);

  useEffect(() => {
    if (exam && exam.examMode !== 'omr' && exam.questions.length > 0) {
      if (currentQuestionIndex >= exam.questions.length - 1) {
        setHasReachedEnd(true);
      }
    }
  }, [exam?.id, exam?.examMode, exam?.questions.length, currentQuestionIndex]);

  const handleFinishExam = (autoByTimeout = false) => {
    if (!exam || examPhase !== 'taking') return;
    setShowSubmitConfirm(false);
    setSubmittedByTimeout(autoByTimeout);

    const todayStr = getTodayColomboDate();
    const dbTodayCount = currentUser
      ? examAttempts.filter((a) => a.userId === currentUser.id && a.date.startsWith(todayStr)).length
      : 0;
    const nextOrdinal = Math.max(readDailyAttemptCount(currentUser?.id), dbTodayCount) + 1;
    writeDailyAttemptCount(nextOrdinal, currentUser?.id);
    setDailyAttemptOrdinal(nextOrdinal);
    setUnlockedForCurrentAttempt(!isInactiveStudent);

    const latestAnswers = userAnswersRef.current;

    if (exam.examMode === 'omr') {
      const totalQs = exam.omrTotalQuestions || 40;
      const answerKey = exam.omrAnswerKey || {};
      const maxMarks = exam.totalMarks || 200;

      let correctCount = 0;
      let wrongCount = 0;
      let unansweredCount = 0;

      for (let i = 1; i <= totalQs; i++) {
        const chosen = latestAnswers[String(i)];
        if (chosen === undefined) {
          unansweredCount += 1;
        } else if (chosen === answerKey[i]) {
          correctCount += 1;
        } else {
          wrongCount += 1;
        }
      }

      const totalScore = Math.round((correctCount / (totalQs || 1)) * maxMarks);
      const readingScore = Math.round(totalScore / 2);
      const listeningScore = totalScore - readingScore;
      const passThreshold = Math.round(maxMarks * 0.55);
      const passed = totalScore >= passThreshold;

      setLastScore({
        reading: readingScore,
        listening: listeningScore,
        total: totalScore,
        totalMarks: maxMarks,
        correctCount,
        wrongCount,
        unansweredCount,
        passed,
      });

      if (currentUser) {
        recordExamAttempt({
          examId: exam.id,
          examTitle: exam.title,
          userId: currentUser.id,
          readingScore,
          listeningScore,
          totalScore,
          totalQuestions: totalQs,
          correctAnswersCount: correctCount,
          passed,
          userAnswers: latestAnswers,
        });
      }

      setColorBlindnessResult(null);
      setColorTestAttemptSeed((s) => s + 1);
      setExamPhase('color_blindness');
      setNotification(
        autoByTimeout
          ? 'විභාග කාලය අවසන් වූ බැවින් OMR පිළිතුරු Submit විය. දැන් විනාඩි 5ක වර්ණ අන්ධතා පරීක්ෂණය ආරම්භ වේ!'
          : 'OMR විභාගය Submit විය! දැන් ප්‍රශ්න 10ක වර්ණ අන්ධතා පරීක්ෂණය සඳහා විනාඩි 5ක් හිමිවේ.'
      );
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // Standard Question-by-Question UBT Calculation
    let readingScore = 0;
    let listeningScore = 0;
    let correctCount = 0;
    let answeredCount = 0;

    exam.questions.forEach((q) => {
      const selected = latestAnswers[q.id];
      if (selected !== undefined) answeredCount += 1;
      if (selected === q.correctAnswer) {
        correctCount += 1;
        const markPerQ = (exam.totalMarks || 200) / (exam.questions.length || 1);
        if (q.type === 'reading') readingScore += markPerQ;
        else listeningScore += markPerQ;
      }
    });

    const totalScore = Math.round(readingScore + listeningScore);
    const maxMarks = exam.totalMarks || 200;
    const passed = totalScore >= Math.round(maxMarks * 0.55);

    const scoreData = {
      reading: Math.round(readingScore),
      listening: Math.round(listeningScore),
      total: totalScore,
      totalMarks: maxMarks,
      correctCount,
      wrongCount: Math.max(0, answeredCount - correctCount),
      unansweredCount: Math.max(0, exam.questions.length - answeredCount),
      passed,
    };

    setLastScore(scoreData);

    if (currentUser) {
      recordExamAttempt({
        examId: exam.id,
        examTitle: exam.title,
        userId: currentUser.id,
        readingScore: scoreData.reading,
        listeningScore: scoreData.listening,
        totalScore: scoreData.total,
        totalQuestions: exam.questions.length,
        correctAnswersCount: correctCount,
        passed,
        userAnswers: latestAnswers,
      });
    }

    setColorBlindnessResult(null);
    setColorTestAttemptSeed((s) => s + 1);
    setExamPhase('color_blindness');
    setNotification(
      autoByTimeout
        ? 'විභාග කාලය අවසන් වූ බැවින් පිළිතුරු Submit විය. දැන් විනාඩි 5ක වර්ණ අන්ධතා පරීක්ෂණය ආරම්භ වේ!'
        : 'විභාගය Submit විය! දැන් ප්‍රශ්න 10ක වර්ණ අන්ධතා පරීක්ෂණය සඳහා විනාඩි 5ක් හිමිවේ.'
    );
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCompleteColorBlindness = (cbRes: ColorBlindnessResult) => {
    setColorBlindnessResult(cbRes);
    setExamPhase('results');
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
    if (canViewExamResults && lastScore?.passed && cbRes.passed) {
      try {
        confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
      } catch {}
    }
  };

  // Timer countdown (decrements 1s/tick; auto-submit effect handles zero cleanly without stale closures)
  useEffect(() => {
    if (!exam || examPhase !== 'taking') return;
    const interval = setInterval(() => {
      setTimeLeftSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [exam?.id, examPhase]);

  useEffect(() => {
    if (exam && examPhase === 'taking' && timeLeftSeconds === 0) {
      handleFinishExam(true);
    }
  }, [timeLeftSeconds, exam?.id, examPhase]);

  const handleSelectAnswer = (qKey: string, optId: number, allowToggleOff = false) => {
    if (examPhase !== 'taking') return;
    setUserAnswers((prev) => {
      const next = { ...prev };
      if (allowToggleOff && next[qKey] === optId) {
        delete next[qKey];
      } else {
        next[qKey] = optId;
      }
      userAnswersRef.current = next;
      return next;
    });
  };

  const toggleFlag = (qKey: string) => {
    if (flaggedQuestions.includes(qKey)) {
      setFlaggedQuestions(flaggedQuestions.filter((id) => id !== qKey));
    } else {
      setFlaggedQuestions([...flaggedQuestions, qKey]);
    }
  };

  const scrollElementBelowStickyHeader = (targetEl: HTMLElement | null) => {
    if (!targetEl) return;
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const siteHeader = document.querySelector('header');
        const siteHeaderBottom = siteHeader ? Math.max(0, siteHeader.getBoundingClientRect().bottom) : 0;
        const ubtHeaderRect = ubtHeaderRef.current ? ubtHeaderRef.current.getBoundingClientRect() : null;
        const ubtBottom = ubtHeaderRect && ubtHeaderRect.top <= 16 ? Math.max(0, ubtHeaderRect.bottom) : 0;
        const stickyOffset = Math.max(siteHeaderBottom, ubtBottom, 88) + 12;
        const targetTop = targetEl.getBoundingClientRect().top + window.scrollY - stickyOffset;
        window.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
      });
    });
  };

  const goToQuestion = (nextIndex: number) => {
    if (!exam || exam.questions.length === 0) return;
    const clamped = Math.max(0, Math.min(exam.questions.length - 1, nextIndex));
    setCurrentQuestionIndex(clamped);
    scrollElementBelowStickyHeader(questionTopRef.current);
  };

  useEffect(() => {
    if (examPhase === 'results' && resultsTopRef.current) {
      scrollElementBelowStickyHeader(resultsTopRef.current);
    }
  }, [examPhase]);

  const handlePlayAudio = (qId: string, text: string) => {
    const currentPlays = audioPlayCount[qId] || 0;
    if (currentPlays >= 2) {
      setNotification('මෙම ප්‍රශ්නය සඳහා උපරිම ශ්‍රවණ වාර ගණන (2 වතාවක්) සම්පූර්ණයි.');
      return;
    }
    setAudioPlayCount((prev) => ({ ...prev, [qId]: currentPlays + 1 }));

    if (activeAudioRef.current) {
      try {
        activeAudioRef.current.pause();
        activeAudioRef.current.currentTime = 0;
      } catch {}
      activeAudioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }

    const clean = normalizeTtsText(text);
    const fallbackSpeech = () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          const utterance = new SpeechSynthesisUtterance(clean || text);
          utterance.lang = 'ko-KR';
          utterance.rate = 0.85;
          window.speechSynthesis.speak(utterance);
        } catch {}
      }
    };

    try {
      const cachedBlobUrl = ttsBlobUrlCacheRef.current.get(clean);
      const srcUrl =
        cachedBlobUrl ||
        `/api/dictionary/tts?lang=ko&text=${encodeURIComponent(clean)}`;
      if (!cachedBlobUrl) {
        void preloadKoreanAudioUrl(clean);
      }
      const audio = new Audio(srcUrl);
      audio.preload = 'auto';
      activeAudioRef.current = audio;
      audio.onerror = () => fallbackSpeech();
      const playPromise = audio.play();
      if (playPromise) {
        playPromise.catch(() => fallbackSpeech());
      }
    } catch {
      fallbackSpeech();
    }
  };

  // Format timer
  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleStartExamClick = (ex: UBTExam) => {
    if (isInactiveStudent) {
      setNotification('ඔබගේ ගිණුම Admin අනුමැතිය බලාපොරොත්තුවෙන් පවතී.');
      return;
    }
    if (!hasExamAccess(ex)) {
      setNotification('මෙම විභාග පත්‍රය විවෘත කිරීමට ඔබගේ පැකේජය Upgrade කරන්න.');
      setSelectedCheckoutPackage('silver');
      setActiveModal('checkout');
      return;
    }
    const isAlreadyUnlockedOrCompleted = newExamIdSet.has(ex.id) || completedExamIdSet.has(ex.id);
    const latestUbtQuota = canStartUbtExamToday();
    if (!isAlreadyUnlockedOrCompleted && !latestUbtQuota.allowed) {
      setNotification(
        `අද දින නව UBT විභාග සීමාව සම්පූර්ණයි. ඊළඟ විභාගය උදෑසන 8:00ට අන්ලොක් වේ.`
      );
      setSelectedCheckoutPackage(userTier === 'free' ? 'silver' : 'gold');
      setActiveModal('checkout');
      return;
    }
    setActiveExamId(ex.id);
  };

  if (isInactiveStudent) {
    return (
      <section className="py-16 bg-slate-50 min-h-[500px]">
        <div className="max-w-2xl mx-auto px-4">
          <div className="bg-white rounded-2xl border border-amber-200 p-6 sm:p-8 text-center space-y-4 shadow-xs">
            <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 mx-auto flex items-center justify-center">
              <Lock className="w-6 h-6" />
            </div>
            <div className="inline-block px-2.5 py-1 rounded-md bg-amber-100 text-amber-900 text-[11px] font-black uppercase tracking-wider">
              Pending Admin Activation
            </div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900">
              UBT විභාග සඳහා Admin අනුමැතිය අවශ්‍යයි
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              ඔබගේ ගිණුම Admin විසින් සක්‍රිය කළ පසු ඔබගේ පැකේජයට අදාළ දෛනික UBT විභාග ආරම්භ කළ හැක.
            </p>
          </div>
        </div>
      </section>
    );
  }

  // ==================== EXAM SELECTION LOBBY ====================
  if (!exam) {
    const omrCount = exams.filter((e) => e.examMode === 'omr').length;
    const ubtCount = exams.filter((e) => e.examMode !== 'omr').length;
    const filteredExams = sortUbtExamsSimpleToComplex(
      exams.filter((ex) =>
        lobbyFilter === 'all' ? true : lobbyFilter === 'omr' ? ex.examMode === 'omr' : ex.examMode !== 'omr'
      )
    );

    const isStudentWithDailyBatch =
      currentUser?.role === 'student' &&
      currentUser.isActive === true &&
      Boolean(studentStudyProgress);

    const examById = new Map(filteredExams.map((e) => [e.id, e]));
    const newExams = isStudentWithDailyBatch
      ? sortUbtExamsSimpleToComplex(
          studentStudyProgress!.ubtNewExamIds
            .map((id) => examById.get(id))
            .filter(Boolean) as UBTExam[]
        )
      : filteredExams;

    const completedExams = isStudentWithDailyBatch
      ? sortUbtExamsSimpleToComplex(
          studentStudyProgress!.ubtCompletedExamIds
            .map((id) => examById.get(id))
            .filter(Boolean) as UBTExam[]
        )
      : [];

    const latestAttemptMap = new Map<string, (typeof examAttempts)[number]>();
    if (currentUser) {
      for (const att of examAttempts) {
        if (att.userId !== currentUser.id) continue;
        if (!latestAttemptMap.has(att.examId)) {
          latestAttemptMap.set(att.examId, att);
        }
      }
    }

    const renderExamCard = (ex: UBTExam, isCompletedSection = false) => {
      const isOmr = ex.examMode === 'omr';
      const allowed = hasExamAccess(ex);
      const qCount = isOmr ? ex.omrTotalQuestions || 40 : (ex.questionCount || ex.questions.length);
      const attemptInfo = latestAttemptMap.get(ex.id);

      return (
        <div
          key={`${isCompletedSection ? 'comp' : 'new'}_${ex.id}`}
          className={`bg-white rounded-2xl border p-4 sm:p-6 flex flex-col justify-between transition-all ${
            isCompletedSection
              ? 'border-emerald-200 hover:border-emerald-400 hover:shadow-md'
              : isOmr
              ? 'border-indigo-200 hover:border-indigo-400 hover:shadow-md'
              : 'border-slate-200 hover:border-blue-300 hover:shadow-md'
          }`}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                {isCompletedSection && (
                  <span className="text-[10px] font-black px-2.5 py-0.5 rounded uppercase tracking-wider bg-emerald-600 text-white">
                    ✓ සම්පූර්ණයි
                  </span>
                )}
                {isOmr ? (
                  <span className="text-[10px] font-black px-2.5 py-0.5 rounded uppercase tracking-wider bg-indigo-700 text-white">
                    OMR PDF + Sheet
                  </span>
                ) : null}
                <span
                  className={`text-[10px] font-bold px-2.5 py-0.5 rounded uppercase tracking-wider ${
                    ex.packageTier === 'all'
                      ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                      : ex.packageTier === 'free'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : ex.packageTier === 'silver'
                      ? 'bg-blue-50 text-blue-800 border border-blue-200'
                      : ex.packageTier === 'gold'
                      ? 'bg-amber-50 text-amber-800 border border-amber-200'
                      : 'bg-purple-50 text-purple-800 border border-purple-200'
                  }`}
                >
                  {isOmr && ex.omrAllowedTiers
                    ? ex.omrAllowedTiers.join(' / ')
                    : ex.packageTier === 'all'
                    ? 'සියලුම පැකේජ'
                    : ex.packageTier === 'free'
                    ? 'නොමිලේ (Free Exam)'
                    : `${ex.packageTier.toUpperCase()} Package`}
                </span>
              </div>
              <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                <span>{ex.durationMinutes} Mins</span>
              </span>
            </div>

            <h3 className="text-lg font-bold text-slate-900">{ex.title}</h3>
            {ex.sinhalaTitle && (
              <p className="text-xs font-medium text-slate-600">{ex.sinhalaTitle}</p>
            )}
            {ex.description && (
              <p className="text-xs text-slate-500 leading-relaxed">{ex.description}</p>
            )}

            {isCompletedSection && attemptInfo && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-emerald-900">ඔබ ලබාගත් ලකුණු:</span>
                <span className="font-black text-[#092B63] tabular-nums">
                  {attemptInfo.totalScore} / {ex.totalMarks} ({attemptInfo.passed ? 'PASS ✓' : 'FAIL'})
                </span>
              </div>
            )}
          </div>

          <div className="pt-5 sm:pt-6 border-t border-slate-100 flex flex-wrap items-center justify-between mt-4 gap-2.5">
            <span className="text-xs font-bold text-slate-700">
              {qCount > 0 ? `ප්‍රශ්න ${qCount}ක් · ` : ''}ලකුණු {ex.totalMarks}
            </span>
            <button
              type="button"
              onMouseEnter={() => {
                if (allowed) {
                  if (isOmr && ex.omrPdfUrl) triggerExamPdfPrefetch(ex.omrPdfUrl);
                  else preloadExamAudioWindow(ex, 0, 5);
                }
              }}
              onFocus={() => {
                if (allowed) {
                  if (isOmr && ex.omrPdfUrl) triggerExamPdfPrefetch(ex.omrPdfUrl);
                  else preloadExamAudioWindow(ex, 0, 5);
                }
              }}
              onTouchStart={() => {
                if (allowed) {
                  if (isOmr && ex.omrPdfUrl) triggerExamPdfPrefetch(ex.omrPdfUrl);
                  else preloadExamAudioWindow(ex, 0, 5);
                }
              }}
              onClick={() => handleStartExamClick(ex)}
              className={`w-full sm:w-auto justify-center px-4 py-2 rounded-xl text-xs font-bold text-white transition-colors shadow-2xs flex items-center gap-1.5 cursor-pointer ${
                !allowed
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : isCompletedSection
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : isOmr
                  ? 'bg-indigo-700 hover:bg-indigo-800'
                  : 'bg-[#092B63] hover:bg-[#164B9B]'
              }`}
            >
              {!allowed && <Lock className="w-3.5 h-3.5" />}
              <span>
                {!allowed
                  ? 'පැකේජය Upgrade කරන්න'
                  : isCompletedSection
                  ? 'නැවත පුහුණු වන්න →'
                  : isOmr
                  ? 'OMR විභාගය අරඹන්න →'
                  : 'විභාගය අරඹන්න →'}
              </span>
            </button>
          </div>
        </div>
      );
    };

    return (
      <section className="py-16 bg-slate-50 min-h-[700px]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-[#092B63] bg-blue-50 px-3 py-1 rounded-md border border-blue-200">
              <Laptop className="w-3.5 h-3.5 text-blue-700" />
              <span>UBT & OMR Online Exams</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-[#092B63]">
              සැබෑ UBT & OMR විභාග අනුකරණය
            </h2>
            <p className="text-slate-600 text-sm">
              කොරියාවේ EPS-TOPIK UBT පරිගණක විභාග මෙන්ම PDF ප්‍රශ්න පත්‍ර + OMR Answer Sheet විභාග අත්හදා බලන්න.
            </p>
            {currentUser?.role === 'student' && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {ubtQuota.max < 9999 && (
                  <div className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 bg-white border border-slate-200 px-3.5 py-1.5 rounded-lg tabular-nums">
                    <span>අද නව විභාග ඉතිරි:</span>
                    <strong className={newExams.length > 0 ? 'text-[#092B63]' : 'text-amber-700'}>
                      {studentStudyProgress ? newExams.length : ubtQuota.remaining} / {ubtQuota.max}
                    </strong>
                  </div>
                )}
                {userTier !== 'premium' && (
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#092B63] bg-blue-50 border border-blue-200 px-3.5 py-1.5 rounded-lg tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                    <span>මීළඟ උදෑසන 8:00 අන්ලොක්: {countdownText}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Section Switcher Tabs */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {[
              { id: 'all' as const, label: `සියලුම විභාග (${exams.length})` },
              { id: 'ubt' as const, label: `UBT පරිගණක විභාග (${ubtCount})` },
              { id: 'omr' as const, label: `OMR PDF විභාග (${omrCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLobbyFilter(tab.id)}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  lobbyFilter === tab.id
                    ? 'bg-[#092B63] text-white border-[#092B63] shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {isStudentWithDailyBatch ? (
            <div className="space-y-10">
              {/* Section 1: New Daily Unlocked Exams */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <h3 className="text-lg font-black text-[#092B63] flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      <span>1. නව විභාග (New · {newExams.length})</span>
                    </h3>
                    <p className="text-xs text-slate-500">
                      ඔබගේ පැකේජයට අනුව දිනකට අන්ලොක් වන නව UBT විභාග. සියල්ල සම්පූර්ණ කළ පසු ඊළඟ උදෑසන 8:00ට අලුත් වේ.
                    </p>
                  </div>
                  {studentStudyProgress?.ubtCycleRecycled && (
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800">
                      අතරින් පතරින් පුනරීක්ෂණ වටය
                    </span>
                  )}
                </div>

                {newExams.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {newExams.map((ex) => renderExamCard(ex, false))}
                  </div>
                ) : (
                  <div className="bg-white rounded-2xl border-2 border-dashed border-amber-300 p-6 sm:p-8 text-center space-y-3">
                    <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 text-amber-700 mx-auto flex items-center justify-center">
                      <Clock className="w-6 h-6" />
                    </div>
                    <h4 className="text-base sm:text-lg font-black text-slate-900">
                      අද දින නව UBT විභාග සම්පූර්ණයි!
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
                      නව කොටසේ විභාග සියල්ල අවසන් කර ඇත. ඊළඟ දෛනික විභාග කොටස හෙට උදෑසන <strong>8:00ට</strong> (ශ්‍රී ලංකා වේලාවෙන්) අන්ලොක් වනු ඇත.
                    </p>
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-50 border border-blue-200 text-xs font-black text-[#092B63] tabular-nums">
                      <Clock className="w-4 h-4 text-blue-700" />
                      <span>ඉතිරි කාලය: {countdownText}</span>
                    </div>
                    {userTier !== 'premium' && (
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCheckoutPackage(userTier === 'free' ? 'silver' : userTier === 'silver' ? 'gold' : 'premium');
                            setActiveModal('checkout');
                          }}
                          className="px-5 py-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-extrabold cursor-pointer"
                        >
                          වැඩි දෛනික විභාග සඳහා පැකේජය Upgrade කරන්න →
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Section 2: Completed Exams */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <h3 className="text-lg font-black text-emerald-800 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>2. සම්පූර්ණ කළ විභාග (Completed · {completedExams.length})</span>
                    </h3>
                    <p className="text-xs text-slate-500">
                      ඔබ දැනටමත් අවසන් කළ විභාග හා ලබාගත් ලකුණු මෙහි දැක්වේ. අවශ්‍ය නම් නැවත පුහුණු විය හැක.
                    </p>
                  </div>
                </div>

                {completedExams.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {completedExams.map((ex) => renderExamCard(ex, true))}
                  </div>
                ) : (
                  <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                    තවමත් සම්පූර්ණ කළ UBT විභාග කිසිවක් නොමැත. ඉහත නව විභාග කොටසින් විභාගයක් ආරම්භ කරන්න.
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Guest or Admin Lobby Grid */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredExams.map((ex) => renderExamCard(ex, false))}
            </div>
          )}
        </div>
      </section>
    );
  }

  // ==================== MANDATORY POST-EXAM COLOR BLINDNESS TEST (10 QUESTIONS / 5 MIN) ====================
  if (examPhase === 'color_blindness') {
    return (
      <ColorBlindnessTest
        examTitle={exam.title}
        attemptSeed={`${exam.id}_${colorTestAttemptSeed}`}
        durationSeconds={300}
        onComplete={handleCompleteColorBlindness}
      />
    );
  }

  // Wait for lazy-loaded UBT exam questions before rendering the exam workspace
  if (!isOmrExam && exam.questions.length === 0) {
    return (
      <section className="py-20 bg-slate-50 min-h-[60vh] flex items-center justify-center px-4">
        <div className="bg-white rounded-3xl border border-slate-200 p-8 sm:p-10 max-w-md w-full text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center mx-auto">
            <div className="w-6 h-6 border-2 border-[#092B63] border-t-transparent rounded-full animate-spin" />
          </div>
          <h3 className="text-lg font-extrabold text-slate-900">
            {isLoadingExamDetail ? 'විභාග ප්‍රශ්න පූරණය වෙමින් පවතී...' : 'ප්‍රශ්න පත්‍රය සූදානම් කරමින් පවතී...'}
          </h3>
          <p className="text-xs text-slate-500">
            දත්ත ඉතිරි කරගැනීම සඳහා මෙම ප්‍රශ්න පත්‍රය අවශ්‍ය වූ විට පමණක් පූරණය කෙරේ. කරුණාකර තත්පර කිහිපයක් රැඳී සිටින්න.
          </p>
          <button
            type="button"
            onClick={() => setActiveExamId(null)}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            ← ආපසු විභාග ලැයිස්තුවට
          </button>
        </div>
      </section>
    );
  }

  // ==================== OMR SPLIT-SCREEN EXAM WORKSPACE ====================
  if (isOmrExam) {
    const totalQs = exam.omrTotalQuestions || 40;
    const answerKey = exam.omrAnswerKey || {};
    const answeredCount = Array.from({ length: totalQs }, (_, i) => i + 1).filter(
      (n) => userAnswers[String(n)] !== undefined
    ).length;
    const totalDurationSecs = (exam.durationMinutes || 50) * 60;
    const timeProgressPct = Math.max(
      0,
      Math.min(100, Math.round((timeLeftSeconds / Math.max(1, totalDurationSecs)) * 100))
    );
    const canViewOmrResults = canViewExamResults;

    return (
      <div className="min-h-screen bg-slate-100 pb-10">
        {/* Authentic OMR Exam Top Bar */}
        <div className="bg-[#092B63] text-white px-4 py-3 shadow-md sticky top-0 z-30">
          <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setActiveExamId(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
                title="විභාග ලැයිස්තුවට"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="w-10 h-10 rounded-lg bg-indigo-500/40 border border-white/30 flex items-center justify-center font-black text-xs shrink-0">
                OMR
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold flex items-center gap-2 flex-wrap">
                  <span className="truncate">{currentUser?.name || 'GUEST CANDIDATE'}</span>
                  <span className="text-[10px] bg-indigo-800 text-indigo-100 px-1.5 py-0.5 rounded font-bold uppercase">
                    OMR PDF Exam
                  </span>
                </div>
                <div className="text-[11px] text-blue-200 truncate max-w-[180px] sm:max-w-md">
                  {exam.title}
                </div>
              </div>
            </div>

            {examPhase === 'taking' && (
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <div
                  className={`flex items-center gap-2 px-4 py-1.5 rounded-xl border text-sm font-black font-mono tracking-widest ${
                    timeLeftSeconds < 300
                      ? 'bg-red-600/90 border-red-400 text-white animate-pulse'
                      : 'bg-white/10 border-white/20 text-amber-300'
                  }`}
                >
                  <Clock className="w-4 h-4" />
                  <span>{formatTime(timeLeftSeconds)}</span>
                </div>

                <button
                  type="button"
                  onClick={() => setShowSubmitConfirm(true)}
                  className="px-4 py-2 rounded-lg text-xs font-black text-slate-950 bg-amber-400 hover:bg-amber-300 transition-colors shadow-2xs cursor-pointer"
                >
                  Submit කරන්න
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="max-w-[1600px] mx-auto px-3 sm:px-6 mt-5">
          {/* Post-Submission Result / Lock Gate */}
          {examPhase === 'results' && lastScore ? (
            <div ref={resultsTopRef} className="space-y-6">
              {!canViewOmrResults ? (
                /* FREE STUDENTS (INCLUDING VIDEO-ONLY FREE) & GUESTS: Both Paper & Color Blindness Results Locked */
                <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-lg max-w-4xl mx-auto text-center space-y-5">
                  {submittedByTimeout && (
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold flex items-center justify-center gap-2 text-center">
                      <Clock className="w-4 h-4 shrink-0" />
                      <span>විභාග කාලය අවසන් වූ බැවින් ඔබගේ OMR පිළිතුරු පත්‍රය ස්වයංක්‍රීයව Submit විය.</span>
                    </div>
                  )}
                  <div className="w-16 h-16 rounded-full bg-amber-100 text-amber-700 mx-auto flex items-center justify-center">
                    <Lock className="w-8 h-8" />
                  </div>
                  <div className="space-y-2">
                    <span className="inline-block text-[11px] font-black uppercase bg-emerald-100 text-emerald-800 px-3 py-1 rounded-md">
                      ✓ OMR විභාගය ({answeredCount}/{totalQs}) හා වර්ණ අන්ධතා පරීක්ෂණය (10/10) සම්පූර්ණයි
                    </span>
                    <h3 className="text-xl sm:text-2xl font-black text-slate-900 pt-1">
                      අද දින නොමිලේ ප්‍රතිඵල අවස්ථා 3 සම්පූර්ණයි — 4 වන විභාගයේ සිට පැකේජයක් අවශ්‍යයි
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
                      Free සිසුන් සඳහා දිනකට පළමු විභාග 3හි ලකුණු සහ ප්‍රතිඵල නොමිලේ පෙන්වන අතර, අද ඔබ සිදු කළ <strong>{dailyAttemptOrdinal} වන විභාගයේ</strong> සිට විභාග ලකුණු හා විවරණය බැලීමට <strong>Silver, Gold හෝ Premium</strong> පැකේජයක් මිලදී ගන්න.
                    </p>
                  </div>

                  <div className="pt-2 flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCheckoutPackage('silver');
                        setActiveModal('checkout');
                      }}
                      className="px-6 py-3 rounded-xl text-xs sm:text-sm font-black text-white bg-[#092B63] hover:bg-[#164B9B] shadow-md flex items-center gap-2 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 text-amber-300" />
                      <span>Silver / Gold / Premium පැකේජයක් ගන්න →</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveExamId(null)}
                      className="px-5 py-3 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                    >
                      විභාග ලැයිස්තුවට
                    </button>
                  </div>
                </div>
              ) : (
                /* SILVER / GOLD / PREMIUM & ADMIN: Clearly Separated Card 1 (OMR Exam Score) & Card 2 (Color Blindness Test Result) */
                <>
                  <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-lg max-w-4xl mx-auto space-y-6">
                    {submittedByTimeout && (
                      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold flex items-center justify-center gap-2 text-center">
                        <Clock className="w-4 h-4 shrink-0" />
                        <span>විභාග කාලය අවසන් වූ බැවින් ඔබගේ OMR පිළිතුරු පත්‍රය ස්වයංක්‍රීයව Submit විය.</span>
                      </div>
                    )}
                  <div className="text-center space-y-2">
                    <div
                      className={`w-16 h-16 rounded-full mx-auto flex items-center justify-center ${
                        lastScore.passed
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      <Award className="w-10 h-10" />
                    </div>
                    <h3 className="text-2xl font-black text-slate-900">
                      {lastScore.passed
                        ? 'සුබ පැතුම්! ඔබ OMR විභාගය සමත් විය (PASS)'
                        : 'නැවත උත්සාහ කරන්න (FAIL)'}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {exam.title} - අවසන් OMR ප්‍රතිඵල පත්‍රය
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                    <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4">
                      <span className="text-xs font-bold text-blue-900">මුළු ලකුණු</span>
                      <div className="text-3xl font-black text-[#092B63] tabular-nums mt-1">
                        {lastScore.total}{' '}
                        <span className="text-xs font-semibold text-blue-600">
                          / {lastScore.totalMarks}
                        </span>
                      </div>
                    </div>
                    <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4">
                      <span className="text-xs font-bold text-emerald-800">නිවැරදි පිළිතුරු</span>
                      <div className="text-2xl font-black text-emerald-700 tabular-nums mt-1">
                        {lastScore.correctCount}
                      </div>
                    </div>
                    <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
                      <span className="text-xs font-bold text-red-800">වැරදි පිළිතුරු</span>
                      <div className="text-2xl font-black text-red-700 tabular-nums mt-1">
                        {lastScore.wrongCount}
                      </div>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
                      <span className="text-xs font-bold text-slate-600">පිළිතුරු නොදුන්</span>
                      <div className="text-2xl font-black text-slate-700 tabular-nums mt-1">
                        {lastScore.unansweredCount}
                      </div>
                    </div>
                  </div>

                  {/* Full Question-by-Question OMR Comparison Grid */}
                  <div className="space-y-3 pt-4 border-t border-slate-200">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-bold text-slate-900 text-sm">
                        OMR පිළිතුරු පත්‍ර සැසඳීම (Answer Sheet Review)
                      </h4>
                      <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded">
                        ⭐ Unlocked for {userTier.toUpperCase()} Member
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
                      {Array.from({ length: totalQs }, (_, idx) => idx + 1).map((qNum) => {
                        const chosen = userAnswers[String(qNum)];
                        const correct = answerKey[qNum];
                        const isRight = chosen === correct;
                        return (
                          <div
                            key={qNum}
                            className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                              isRight
                                ? 'bg-emerald-50/70 border-emerald-200'
                                : chosen === undefined
                                ? 'bg-slate-50 border-slate-200'
                                : 'bg-red-50/70 border-red-200'
                            }`}
                          >
                            <span className="font-black text-slate-800 tabular-nums">
                              Q{String(qNum).padStart(2, '0')}
                            </span>
                            <div className="text-right tabular-nums">
                              <div className="font-bold">
                                ඔබ: <span className={isRight ? 'text-emerald-700' : 'text-red-700'}>{chosen || '—'}</span>{' '}
                                | නිවැරදි: <span className="text-[#092B63]">{correct}</span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  </div>

                  {colorBlindnessResult && (
                    <ColorBlindnessResultCard result={colorBlindnessResult} />
                  )}

                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveExamId(null)}
                      className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] cursor-pointer"
                    >
                      විභාග ලැයිස්තුවට ආපසු යන්න
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            /* ACTIVE SPLIT-SCREEN OMR WORKSPACE */
            <div className="space-y-4">
              {/* Mobile Tab Switcher (PDF vs Answer Sheet) */}
              <div className="lg:hidden grid grid-cols-2 gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-xs">
                <button
                  type="button"
                  onClick={() => setOmrMobileView('pdf')}
                  className={`py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                    omrMobileView === 'pdf'
                      ? 'bg-[#092B63] text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <FileText className="w-4 h-4" />
                  <span>ප්‍රශ්න පත්‍රය (PDF)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOmrMobileView('sheet')}
                  className={`py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${
                    omrMobileView === 'sheet'
                      ? 'bg-indigo-700 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <ListChecks className="w-4 h-4" />
                  <span>OMR Sheet ({answeredCount}/{totalQs})</span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* LEFT SIDE: Embedded Protected PDF Reader (Download & Share Disabled) */}
                <div
                  className={`lg:col-span-7 ${
                    omrMobileView === 'pdf' ? 'block' : 'hidden lg:block'
                  }`}
                >
                  <Suspense fallback={null}>
                    <ProtectedPdfReader
                      title={exam.title}
                      rawPdfUrl={exam.omrPdfUrl || ''}
                      className="h-[calc(100vh-11rem)] min-h-[560px]"
                    />
                  </Suspense>
                </div>

                {/* RIGHT SIDE: Live Countdown + Interactive OMR Answer Sheet */}
                <div
                  className={`lg:col-span-5 ${
                    omrMobileView === 'sheet' ? 'block' : 'hidden lg:block'
                  }`}
                >
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col lg:h-[calc(100vh-11rem)] lg:min-h-[560px] overflow-hidden">
                    {/* Timer & Progress Sticky Header */}
                    <div className="p-4 sm:p-5 bg-slate-50 border-b border-slate-200 space-y-3 shrink-0">
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div>
                          <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                            OMR Answer Sheet
                          </div>
                          <h4 className="font-black text-slate-900 text-sm sm:text-base">
                            පිළිතුරු පත්‍රය (ප්‍රශ්න {totalQs})
                          </h4>
                        </div>

                        <div
                          className={`px-3.5 py-2 rounded-xl border text-right shrink-0 ${
                            timeLeftSeconds < 300
                              ? 'bg-red-50 border-red-300 text-red-700 animate-pulse'
                              : 'bg-blue-50 border-blue-200 text-[#092B63]'
                          }`}
                        >
                          <div className="text-[10px] font-bold uppercase">ඉතිරි කාලය</div>
                          <div className="text-lg font-black font-mono tabular-nums leading-tight">
                            {formatTime(timeLeftSeconds)}
                          </div>
                        </div>
                      </div>

                      {/* Time bar */}
                      <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-500 ${
                            timeLeftSeconds < 300 ? 'bg-red-600' : 'bg-[#092B63]'
                          }`}
                          style={{ width: `${timeProgressPct}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-xs font-bold text-slate-600 tabular-nums">
                        <span>
                          ලකුණු කළ ප්‍රශ්න:{' '}
                          <strong className="text-emerald-700">
                            {answeredCount} / {totalQs}
                          </strong>
                        </span>
                        <span>ඉතිරි: {totalQs - answeredCount}</span>
                      </div>
                    </div>

                    {/* Scrollable OMR Bubble Rows */}
                    <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2">
                      {Array.from({ length: totalQs }, (_, idx) => idx + 1).map((qNum) => {
                        const qKey = String(qNum);
                        const chosen = userAnswers[qKey];
                        const isFlagged = flaggedQuestions.includes(qKey);

                        return (
                          <div
                            key={qNum}
                            className={`px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                              isFlagged
                                ? 'bg-amber-50/70 border-amber-300'
                                : chosen
                                ? 'bg-blue-50/50 border-blue-200'
                                : 'bg-white border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-xs tabular-nums shrink-0 ${
                                  chosen
                                    ? 'bg-[#092B63] text-white'
                                    : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {String(qNum).padStart(2, '0')}
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleFlag(qKey)}
                                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                  isFlagged
                                    ? 'text-amber-600 bg-amber-100'
                                    : 'text-slate-300 hover:text-amber-600 hover:bg-slate-100'
                                }`}
                                title="පසුව පරීක්ෂා කිරීමට සලකුණු කරන්න"
                              >
                                <Flag className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {/* 4 OMR Bubbles */}
                            <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
                              {[1, 2, 3, 4].map((opt) => {
                                const isSelected = chosen === opt;
                                return (
                                  <button
                                    key={opt}
                                    type="button"
                                    onClick={() => handleSelectAnswer(qKey, opt, true)}
                                    className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full font-black text-xs border-2 transition-all cursor-pointer flex items-center justify-center ${
                                      isSelected
                                        ? 'bg-[#092B63] text-white border-[#092B63] shadow-sm scale-105'
                                        : 'bg-white text-slate-700 border-slate-300 hover:border-[#092B63] hover:bg-blue-50/40'
                                    }`}
                                    aria-label={`Question ${qNum} Option ${opt}`}
                                  >
                                    {opt}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Submit Footer */}
                    <div className="p-4 border-t border-slate-200 bg-slate-50 shrink-0">
                      <button
                        type="button"
                        onClick={() => setShowSubmitConfirm(true)}
                        className="w-full py-3 rounded-xl text-xs sm:text-sm font-black text-white bg-[#092B63] hover:bg-[#164B9B] shadow-sm transition-colors cursor-pointer"
                      >
                        විභාගය අවසන් කර Submit කරන්න
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Submit Re-Confirmation Modal (when submitted before timer ends) */}
        {showSubmitConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/75 backdrop-blur-xs">
            <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4">
              <div className="w-12 h-12 rounded-full bg-blue-50 text-[#092B63] mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>

              <div className="text-center space-y-1.5">
                <h4 className="font-extrabold text-slate-900 text-base">
                  OMR විභාගය Submit කිරීමට තහවුරු කරන්න
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  ඔබ ප්‍රශ්න <strong>{totalQs}</strong>කින්{' '}
                  <strong className="text-emerald-700">{answeredCount}</strong>කට පිළිතුරු ලකුණු කර ඇත.
                  {totalQs - answeredCount > 0 && (
                    <span className="block text-amber-700 font-bold mt-1">
                      ⚠ තවම පිළිතුරු ලකුණු නොකළ ප්‍රශ්න {totalQs - answeredCount}ක් ඇත!
                    </span>
                  )}
                </p>
                <p className="text-[11px] font-bold text-slate-500 font-mono">
                  ඉතිරි කාලය: {formatTime(timeLeftSeconds)}
                </p>
              </div>

              <div className="flex gap-2 justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setShowSubmitConfirm(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                >
                  නැවත පරීක්ෂා කරන්න
                </button>
                <button
                  type="button"
                  onClick={() => handleFinishExam(false)}
                  className="px-5 py-2.5 rounded-xl text-xs font-black text-white bg-[#092B63] hover:bg-[#164B9B] shadow-xs cursor-pointer"
                >
                  ඔව්, විභාගය Submit කරන්න
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== STANDARD UBT QUESTION-BY-QUESTION EXAM VIEW ====================
  const currentQ: Question = exam.questions[currentQuestionIndex] || exam.questions[0];
  const isQuestionAnswered = (qId: string) => userAnswers[qId] !== undefined;
  const isStarterMeaningExam = isBasicStarterUbtExam(exam);
  const hasStarterSinhalaContent = Boolean(
    isStarterMeaningExam &&
      (currentQ.questionSinhala ||
        (currentQ.vocabGlossarySinhala && currentQ.vocabGlossarySinhala.length > 0) ||
        (currentQ.optionMeaningsSinhala && currentQ.optionMeaningsSinhala.length > 0))
  );

  const fontSizes = {
    normal: { title: 'text-lg sm:text-xl', text: 'text-xs sm:text-sm' },
    large: { title: 'text-xl sm:text-2xl', text: 'text-sm sm:text-base' },
    xlarge: { title: 'text-2xl sm:text-3xl', text: 'text-base sm:text-lg' },
  };

  return (
    <div className="min-h-screen bg-slate-100 pb-12">
      {/* Authentic UBT Top Header */}
      <div ref={ubtHeaderRef} className="bg-[#092B63] text-white px-4 py-3 shadow-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              onClick={() => setActiveExamId(null)}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors shrink-0"
              title="විභාගයෙන් ඉවත් වන්න"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-white/20 border border-white/30 flex items-center justify-center font-black text-xs shrink-0">
              UBT
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="truncate">{currentUser?.name || 'GUEST CANDIDATE'}</span>
                <span className="text-[10px] bg-blue-800 text-blue-200 px-1.5 py-0.5 rounded font-mono">
                  INDEX: EPS-LK-2026-9041
                </span>
              </div>
              <div className="text-[11px] text-blue-200 truncate max-w-[175px] sm:max-w-md">{exam.title}</div>
            </div>
          </div>

          {examPhase === 'taking' && (
            <div
              className={`flex items-center gap-2 px-3 sm:px-4 py-1.5 rounded-xl border text-xs sm:text-sm font-black font-mono tracking-widest ${
                timeLeftSeconds < 300
                  ? 'bg-red-600/90 border-red-400 text-white animate-pulse'
                  : 'bg-white/10 border-white/20 text-amber-300'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>{formatTime(timeLeftSeconds)}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-white/10 rounded-lg p-1 text-xs">
              <button
                onClick={() => setFontSize('normal')}
                className={`px-2 py-0.5 rounded font-bold ${fontSize === 'normal' ? 'bg-white text-slate-900' : 'text-white'}`}
                title="Normal Font"
              >
                A
              </button>
              <button
                onClick={() => setFontSize('large')}
                className={`px-2 py-0.5 rounded font-bold text-sm ${fontSize === 'large' ? 'bg-white text-slate-900' : 'text-white'}`}
                title="Large Font"
              >
                A+
              </button>
              <button
                onClick={() => setFontSize('xlarge')}
                className={`px-2 py-0.5 rounded font-bold text-base ${fontSize === 'xlarge' ? 'bg-white text-slate-900' : 'text-white'}`}
                title="Extra Large"
              >
                A++
              </button>
            </div>

            {examPhase === 'taking' && (
              <button
                onClick={() => setShowSubmitConfirm(true)}
                className="px-4 py-1.5 rounded-lg text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 transition-colors shadow-2xs"
              >
                විභාගය අවසන් කරන්න (Submit)
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6">
        {examPhase === 'results' && lastScore ? (
          <div ref={resultsTopRef} className="space-y-6">
            {!canViewExamResults ? (
              /* FREE STUDENTS (INCLUDING VIDEO-ONLY FREE) & GUESTS: Both Paper & Color Blindness Results Locked */
              <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-lg max-w-3xl mx-auto text-center space-y-5">
                {submittedByTimeout && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold flex items-center justify-center gap-2 text-center">
                    <Clock className="w-4 h-4 shrink-0" />
                    <span>විභාග කාලය අවසන් වූ බැවින් ඔබගේ පිළිතුරු ස්වයංක්‍රීයව Submit විය.</span>
                  </div>
                )}

                <div className="w-16 h-16 rounded-full bg-amber-100 text-amber-700 mx-auto flex items-center justify-center">
                  <Lock className="w-8 h-8" />
                </div>

                <div className="space-y-2">
                  <span className="inline-block text-[11px] font-black uppercase bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full">
                    ✓ UBT විභාගය හා වර්ණ අන්ධතා පරීක්ෂණය (10/10) සාර්ථකව Submit විය
                  </span>
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900 pt-1">
                    අද දින නොමිලේ ප්‍රතිඵල අවස්ථා 3 සම්පූර්ණයි — 4 වන විභාගයේ සිට පැකේජයක් අවශ්‍යයි
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
                    Free සිසුන් සඳහා දිනකට පළමු විභාග 3හි ලකුණු හා විවරණ නොමිලේ පෙන්වයි. අද ඔබ සිදු කළ <strong>{dailyAttemptOrdinal} වන විභාගයේ</strong> සිට ලකුණු, සමත්/අසමත් තත්ත්වය, පිළිතුරු විවරණය සහ වර්ණ අන්ධතා පරීක්ෂණ ප්‍රතිඵල බැලීමට <strong>Silver, Gold හෝ Premium</strong> පැකේජයක් මිලදී ගන්න.
                  </p>
                </div>

                <div className="pt-2 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCheckoutPackage('silver');
                      setActiveModal('checkout');
                    }}
                    className="w-full sm:w-auto px-6 py-3 rounded-xl text-xs sm:text-sm font-black text-white bg-[#092B63] hover:bg-[#164B9B] shadow-md flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>Silver / Gold / Premium පැකේජයක් ගන්න (රු. {lowestPaidPrice.toLocaleString()} සිට) →</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveExamId(null)}
                    className="w-full sm:w-auto px-5 py-3 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                  >
                    විභාග ලැයිස්තුවට
                  </button>
                </div>
              </div>
            ) : (
              /* SILVER / GOLD / PREMIUM & ADMIN: Clearly Separated Card 1 (Paper Score + Review) & Card 2 (Color Blindness Test Result) */
              <>
                <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-8 shadow-lg max-w-4xl mx-auto space-y-6">
                  {submittedByTimeout && (
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold flex items-center justify-center gap-2 text-center">
                      <Clock className="w-4 h-4 shrink-0" />
                      <span>විභාග කාලය අවසන් වූ බැවින් ඔබගේ පිළිතුරු ස්වයංක්‍රීයව Submit විය.</span>
                    </div>
                  )}

                  <div className="text-center space-y-2">
                    <div
                      className={`w-16 h-16 rounded-full mx-auto flex items-center justify-center ${
                        lastScore.passed ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                      }`}
                    >
                      <Award className="w-10 h-10" />
                    </div>
                    <div className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                      시험 성적 · විභාග ප්‍රශ්න පත්‍ර ප්‍රතිඵලය
                    </div>
                    <h3 className="text-xl sm:text-2xl font-black text-slate-900">
                      {lastScore.passed ? 'සුබ පැතුම්! ඔබ විභාගය සමත් විය (PASS)' : 'නැවත උත්සාහ කරන්න (FAIL)'}
                    </h3>
                    <p className="text-xs text-slate-600">{exam.title} - අවසන් ප්‍රතිඵල පත්‍රය</p>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 sm:gap-3 text-center">
                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-2.5 sm:p-4">
                      <span className="text-[10px] sm:text-xs font-bold text-slate-600 block">කියවීම (Reading)</span>
                      <div className="text-lg sm:text-2xl font-black text-[#092B63] tabular-nums mt-1">
                        {lastScore.reading} <span className="text-[10px] sm:text-xs font-semibold text-slate-500">/ 100</span>
                      </div>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-2.5 sm:p-4">
                      <span className="text-[10px] sm:text-xs font-bold text-slate-600 block">ඇසීම (Listening)</span>
                      <div className="text-lg sm:text-2xl font-black text-[#164B9B] tabular-nums mt-1">
                        {lastScore.listening} <span className="text-[10px] sm:text-xs font-semibold text-slate-500">/ 100</span>
                      </div>
                    </div>
                    <div className="bg-blue-50 border border-blue-200 rounded-2xl p-2.5 sm:p-4">
                      <span className="text-[10px] sm:text-xs font-bold text-blue-900 block">මුළු ලකුණු (Total)</span>
                      <div className="text-xl sm:text-3xl font-black text-[#092B63] tabular-nums mt-1">
                        {lastScore.total} <span className="text-[10px] sm:text-xs font-semibold text-blue-700">/ {lastScore.totalMarks}</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4 pt-4 border-t border-slate-200">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-bold text-slate-900 text-sm">
                        සවිස්තරාත්මක ප්‍රශ්න හා පිළිතුරු විවරණය (Full Solutions):
                      </h4>
                      <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded">
                        {isPaidOrAdmin
                          ? `⭐ Unlocked (${userTier.toUpperCase()} Member)`
                          : '✓ ක්ෂණික ප්‍රතිඵල (Completed)'}
                      </span>
                    </div>

                    <div className="space-y-4">
                      {exam.questions.map((q, idx) => {
                        const userChoice = userAnswers[q.id];
                        const isCorrect = userChoice === q.correctAnswer;
                        return (
                          <div
                            key={q.id}
                            className={`p-4 rounded-xl border text-xs space-y-2 ${
                              isCorrect ? 'bg-emerald-50/50 border-emerald-200' : 'bg-red-50/50 border-red-200'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                              <span className="text-slate-900">
                                ප්‍රශ්නය {idx + 1} ({q.type === 'reading' ? 'Reading' : 'Listening'})
                              </span>
                              <span className={isCorrect ? 'text-emerald-700 font-extrabold' : 'text-red-700 font-extrabold'}>
                                {isCorrect ? '✓ නිවැරදියි' : '✗ වැරදියි'}
                              </span>
                            </div>
                            <p className="font-semibold text-slate-800 whitespace-pre-line">{q.questionKorean}</p>
                            {q.audioScriptKorean && (
                              <p className="text-[11px] text-indigo-800 bg-indigo-50/70 px-2.5 py-1.5 rounded-lg border border-indigo-200/70">
                                🎧 음성 대본: {q.audioScriptKorean}
                              </p>
                            )}
                            {q.options.some((o) => Boolean(o.audioScriptKorean)) && (
                              <div className="bg-white/80 p-2.5 rounded-lg border border-slate-200/80 space-y-1 text-[11px] text-slate-700">
                                <div className="font-bold text-slate-800">음성 보기 내용:</div>
                                {q.options.map((o) => (
                                  <div key={o.id}>
                                    <strong>{o.id}.</strong> {o.audioScriptKorean || o.text}
                                  </div>
                                ))}
                              </div>
                            )}
                            {q.questionSinhala && (
                              <p className="text-slate-600 whitespace-pre-line bg-white/80 p-2.5 rounded-lg border border-slate-200/80">
                                {q.questionSinhala}
                              </p>
                            )}
                            <div className="text-slate-600">
                              <span>ඔබ තේරූ පිළිතුර: <strong>විකල්ප {userChoice || 'පිළිතුරු දී නැත'}</strong></span> ·{' '}
                              <span>නිවැරදි පිළිතුර: <strong>විකල්ප {q.correctAnswer}</strong></span>
                            </div>
                            {q.explanationSinhala && (
                              <div className="text-[11px] text-slate-700 bg-white p-2 rounded-lg border border-slate-100">
                                💡 විවරණය: {q.explanationSinhala}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Separated Card 2: Color Blindness Screening Result */}
                {colorBlindnessResult && (
                  <ColorBlindnessResultCard result={colorBlindnessResult} />
                )}

                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveExamId(null)}
                    className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] cursor-pointer"
                  >
                    විභාග ලැයිස්තුවට ආපසු යන්න
                  </button>
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div
              ref={questionTopRef}
              className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-8 space-y-6 scroll-mt-28 min-w-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black bg-[#092B63] text-white px-3 py-1 rounded-md">
                    Question {currentQuestionIndex + 1}
                  </span>
                  <span className="text-xs font-bold text-slate-500">
                    {currentQ.type === 'reading' ? '읽기 (Reading)' : '듣기 (Listening)'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {hasStarterSinhalaContent && (
                    <button
                      type="button"
                      onClick={() => setShowSinhalaMeaning((prev) => !prev)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer border ${
                        showSinhalaMeaning
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : 'bg-blue-50 text-[#092B63] border-blue-200 hover:bg-blue-100'
                      }`}
                    >
                      {showSinhalaMeaning ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {showSinhalaMeaning ? 'සිංහල තේරුම සඟවන්න' : 'සිංහල තේරුම බලන්න'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => toggleFlag(currentQ.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      flaggedQuestions.includes(currentQ.id)
                        ? 'bg-amber-100 text-amber-800 border border-amber-300'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>{flaggedQuestions.includes(currentQ.id) ? 'Flagged (සලකුණු කළා)' : 'Review Later'}</span>
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className={`${fontSizes[fontSize].title} font-black text-slate-900 leading-snug whitespace-pre-line`}>
                  {currentQ.questionKorean}
                </h3>

                {hasStarterSinhalaContent && showSinhalaMeaning && (
                  <div
                    className={`p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 text-slate-800 leading-relaxed space-y-3 ${fontSizes[fontSize].text}`}
                  >
                    {currentQ.questionSinhala && (
                      <div className="whitespace-pre-line font-semibold text-slate-900">
                        <span className="block text-[11px] font-black uppercase tracking-wider text-emerald-800 mb-1">
                          සිංහල අර්ථය (ප්‍රශ්නය)
                        </span>
                        {currentQ.questionSinhala}
                      </div>
                    )}

                    {currentQ.vocabGlossarySinhala && currentQ.vocabGlossarySinhala.length > 0 && (
                      <div className="pt-2 border-t border-emerald-200/80 space-y-1.5">
                        <div className="text-[11px] font-black uppercase tracking-wider text-emerald-800">
                          වචනවල සිංහල තේරුම (Korean → Sinhala)
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {currentQ.vocabGlossarySinhala.map((entry, gIdx) => (
                            <div
                              key={`${entry.ko}_${gIdx}`}
                              className="bg-white/90 px-2.5 py-1.5 rounded-lg border border-emerald-200/70 flex items-center justify-between gap-2 text-xs"
                            >
                              <span className="font-bold text-[#092B63] shrink-0">{entry.ko}</span>
                              <span className="text-slate-700 text-right">{entry.si}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {currentQ.type === 'listening' && (
                  <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
                        <Headphones className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-indigo-900">
                          {currentQ.options.some((o) => Boolean(o.audioScriptKorean))
                            ? 'ශ්‍රවණ ප්‍රශ්නය සහ ශ්‍රවණ පිළිතුරු (Listening Question + Audio Options)'
                            : 'ශ්‍රවණ ප්‍රශ්නය (Audio Question)'}
                        </div>
                        <div className="text-[11px] text-indigo-700">
                          ශ්‍රවණය කළ වාර ගණන: {audioPlayCount[currentQ.id] || 0} / 2 (උපරිම 2 වතාවකි)
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handlePlayAudio(currentQ.id, currentQ.audioScriptKorean || currentQ.questionKorean)}
                      disabled={(audioPlayCount[currentQ.id] || 0) >= 2}
                      className="px-4 py-2 rounded-lg bg-indigo-700 hover:bg-indigo-800 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                      <span>문제 듣기 (Play Track)</span>
                    </button>
                  </div>
                )}

                {currentQ.imageUrl && (
                  <ProtectedQuestionImage url={currentQ.imageUrl} alt="Exam Question" />
                )}
              </div>

              <div
                className={
                  currentQ.options.some((o) => Boolean(o.imageUrl))
                    ? 'grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2'
                    : 'space-y-3 pt-2'
                }
              >
                {currentQ.options.map((opt, optIdx) => {
                  const isSelected = userAnswers[currentQ.id] === opt.id;
                  const optAudioKey = `${currentQ.id}_opt_${opt.id}`;
                  const optAudioPlays = audioPlayCount[optAudioKey] || 0;
                  const optSinhalaMeaning =
                    hasStarterSinhalaContent && showSinhalaMeaning
                      ? currentQ.optionMeaningsSinhala?.[optIdx]
                      : undefined;

                  return (
                    <div
                      key={opt.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleSelectAnswer(currentQ.id, opt.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectAnswer(currentQ.id, opt.id);
                        }
                      }}
                      className={`w-full p-4 rounded-xl border text-left transition-all flex flex-col gap-2 cursor-pointer select-none ${fontSizes[fontSize].text} ${
                        isSelected
                          ? 'border-[#092B63] bg-blue-50/70 font-bold text-[#092B63] ring-2 ring-[#092B63]/20 shadow-2xs'
                          : 'border-slate-200 bg-white hover:border-slate-300 text-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 w-full">
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                              isSelected ? 'bg-[#092B63] text-white' : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {opt.id}
                          </span>
                          <div className="min-w-0">
                            {opt.text && <span className="block min-w-0 break-words">{opt.text}</span>}
                            {optSinhalaMeaning && (
                              <span className="block text-[11px] font-medium text-emerald-700 mt-0.5">
                                {optSinhalaMeaning}
                              </span>
                            )}
                          </div>
                        </div>

                        {opt.audioScriptKorean && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handlePlayAudio(optAudioKey, opt.audioScriptKorean!);
                            }}
                            disabled={optAudioPlays >= 2}
                            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
                            title={`Option ${opt.id} audio`}
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>듣기 ({optAudioPlays}/2)</span>
                          </button>
                        )}
                      </div>

                      {opt.imageUrl && (
                        <div className="w-full flex justify-center pt-1">
                          <ProtectedQuestionImage
                            url={opt.imageUrl}
                            alt={`Option ${opt.id}`}
                            size="option"
                            allowParentClick
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="pt-6 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => goToQuestion(currentQuestionIndex - 1)}
                  disabled={currentQuestionIndex === 0}
                  className="flex-1 sm:flex-initial justify-center px-3.5 sm:px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                  <span>කලින් ප්‍රශ්නය</span>
                </button>

                <span className="text-xs font-bold text-slate-600 tabular-nums">
                  {currentQuestionIndex + 1} of {exam.questions.length}
                </span>

                {(() => {
                  const totalQs = exam.questions.length;
                  const lastIdx = Math.max(0, totalQs - 1);
                  const isLastQuestion = currentQuestionIndex >= lastIdx;
                  const unansweredIndices: number[] = [];
                  exam.questions.forEach((q, idx) => {
                    if (userAnswers[q.id] === undefined) {
                      unansweredIndices.push(idx);
                    }
                  });
                  const allQuestionsAnswered = totalQs > 0 && unansweredIndices.length === 0;
                  const nextUnansweredIndex =
                    unansweredIndices.find((idx) => idx > currentQuestionIndex) ??
                    unansweredIndices.find((idx) => idx !== currentQuestionIndex) ??
                    -1;

                  // When all questions are answered and user reached the final question (or swept back to complete the last skipped question), change button to Submit
                  if (allQuestionsAnswered && (isLastQuestion || hasReachedEnd)) {
                    return (
                      <button
                        type="button"
                        onClick={() => setShowSubmitConfirm(true)}
                        className="flex-1 sm:flex-initial justify-center px-4 sm:px-5 py-2.5 rounded-xl text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>විභාගය Submit කරන්න</span>
                      </button>
                    );
                  }

                  // When on last question (or sweeping unanswered questions after reaching end), jump directly to the next unanswered question
                  if (isLastQuestion || hasReachedEnd) {
                    const hasOtherUnanswered = nextUnansweredIndex !== -1;
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          if (hasOtherUnanswered) {
                            goToQuestion(nextUnansweredIndex);
                          }
                        }}
                        disabled={!hasOtherUnanswered}
                        className="flex-1 sm:flex-initial justify-center px-3.5 sm:px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-40 transition-colors flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                        title={
                          hasOtherUnanswered
                            ? `පිළිතුරු නොදුන් ප්‍රශ්න ${nextUnansweredIndex + 1} වෙත යන්න`
                            : 'මෙම ප්‍රශ්නයට පිළිතුරක් තෝරන්න'
                        }
                      >
                        <span>
                          {hasOtherUnanswered
                            ? `ඊළඟ ප්‍රශ්නය (මගහැරුණු ${nextUnansweredIndex + 1})`
                            : 'ඊළඟ ප්‍රශ්නය (Next)'}
                        </span>
                        <ArrowRight className="w-4 h-4 shrink-0" />
                      </button>
                    );
                  }

                  return (
                    <button
                      type="button"
                      onClick={() => goToQuestion(currentQuestionIndex + 1)}
                      className="flex-1 sm:flex-initial justify-center px-3.5 sm:px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>ඊළඟ ප්‍රශ්නය (Next)</span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </button>
                  );
                })()}
              </div>
            </div>

            <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h4 className="font-extrabold text-slate-900 text-sm">ප්‍රශ්න සිතියම (Question Grid)</h4>
                <div className="text-[11px] font-bold text-slate-500">
                  පිළිතුරු දුන්: {Object.keys(userAnswers).length} / {exam.questions.length}
                </div>
              </div>

              <div className="flex flex-wrap gap-3 text-[10px] font-semibold text-slate-500">
                <div className="flex items-center gap-1">
                  <span className="w-3 h-3 rounded-full bg-emerald-500" />
                  <span>Answered</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="w-3 h-3 rounded-full bg-amber-400" />
                  <span>Flagged</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="w-3 h-3 rounded-full bg-slate-200" />
                  <span>Unanswered</span>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                {exam.questions.map((q, idx) => {
                  const answered = isQuestionAnswered(q.id);
                  const flagged = flaggedQuestions.includes(q.id);
                  const isCurrent = idx === currentQuestionIndex;

                  let btnStyle = 'bg-slate-100 text-slate-700 hover:bg-slate-200';
                  if (answered) {
                    btnStyle = 'bg-emerald-600 text-white font-bold';
                  }
                  if (flagged) {
                    btnStyle = 'bg-amber-400 text-slate-950 font-black';
                  }
                  if (isCurrent) {
                    btnStyle += ' ring-2 ring-[#092B63] ring-offset-2';
                  }

                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => goToQuestion(idx)}
                      className={`h-9 rounded-lg text-xs transition-all flex items-center justify-center font-bold cursor-pointer ${btnStyle}`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              <div className="pt-4 border-t border-slate-100">
                <button
                  onClick={() => setShowSubmitConfirm(true)}
                  className="w-full py-3 rounded-xl text-xs font-black uppercase tracking-wider text-white bg-[#092B63] hover:bg-[#164B9B] shadow-xs transition-colors"
                >
                  විභාගය අවසන් කර Submit කරන්න
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {showSubmitConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/75 backdrop-blur-xs">
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-4 sm:p-6 space-y-4">
            <div className="w-12 h-12 rounded-full bg-blue-50 text-[#092B63] mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h4 className="font-extrabold text-slate-900 text-base">
                විභාගය අවසන් කිරීමට අවශ්‍යද?
              </h4>
              <p className="text-xs text-slate-600">
                ඔබ ප්‍රශ්න {exam.questions.length}කින් {Object.keys(userAnswers).length}කට පිළිතුරු ලබාදී ඇත.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 justify-center pt-2">
              <button
                type="button"
                onClick={() => setShowSubmitConfirm(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                නැවත ප්‍රශ්න පත්‍රයට
              </button>
              <button
                onClick={() => handleFinishExam(false)}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] shadow-xs"
              >
                ඔව්, Submit කරන්න
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
