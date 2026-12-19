import React, { useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  FileQuestion,
  GraduationCap,
  Headphones,
  HelpCircle,
  Lock,
  RotateCcw,
  Search,
  Shuffle,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { Question } from '../types';
import { ProtectedQuestionImage } from './ProtectedQuestionImage';
import { getAudioEmbedInfo } from '../utils/imageUtils';
import { CURRICULUM_STAGES, CurriculumStageInfo } from '../data/pdfCurriculumQuestions';
import {
  cleanUbtPaperLabelFromExplanation,
  mixQuestionsAcrossPapers,
  sortQuestionsByStageProgress,
} from '../utils/ubtQuestionSync';
import {
  formatCountdownToNext8am,
  getColombo8amCycleKey,
} from '../utils/deviceId';
import { Clock, Sparkles } from 'lucide-react';

function parseListeningPrompt(questionKorean: string, isListening: boolean): {
  visibleKorean: string;
  spokenKorean: string;
  hasHiddenScript: boolean;
} {
  const raw = (questionKorean || '').trim();
  const match = raw.match(/\[음성:\s*([^\]]+)\]/);
  if (match && match[1]) {
    const spokenKorean = match[1].trim();
    const visibleKorean =
      raw.replace(/\[음성:\s*[^\]]+\]/g, '').trim() || '잘 듣고 알맞은 것을 고르십시오.';
    return { visibleKorean, spokenKorean, hasHiddenScript: true };
  }
  if (isListening && raw.length > 0 && raw.length <= 28 && !raw.includes('\n')) {
    return {
      visibleKorean: '잘 듣고 알맞은 것을 고르십시오.',
      spokenKorean: raw,
      hasHiddenScript: true,
    };
  }
  return { visibleKorean: raw, spokenKorean: raw, hasHiddenScript: false };
}

export const QuestionsPractice: React.FC = () => {
  const {
    questions,
    currentUser,
    canSolveQuestionToday,
    recordQuestionSolved,
    studentStudyProgress,
    syncStudyProgress,
    setActiveModal,
    setSelectedCheckoutPackage,
    setNotification,
    ensureQuestionsLoaded,
    isLoadingQuestions,
  } = useApp();

  const [sectionMode, setSectionMode] = useState<'new' | 'completed'>('new');
  const [activeTab, setActiveTab] = useState<'all' | 'reading' | 'listening'>('all');
  const [practiceOrder, setPracticeOrder] = useState<'progressive' | 'mixed'>('progressive');
  const [selectedSourceFilter, setSelectedSourceFilter] = useState<string>('ALL');
  const [shuffleSeed, setShuffleSeed] = useState<number>(() => Math.floor(Math.random() * 1_000_000) + 1);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswerSubmitted, setIsAnswerSubmitted] = useState(false);
  const [submittedQuestionHold, setSubmittedQuestionHold] = useState<Question | null>(null);
  const [showListeningScript, setShowListeningScript] = useState(false);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);
  const [countdownText, setCountdownText] = useState<string>(() => formatCountdownToNext8am().text);
  const lastCycleRef = React.useRef<string>(getColombo8amCycleKey());
  const questionCardTopRef = useRef<HTMLDivElement | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  React.useEffect(() => {
    void ensureQuestionsLoaded();
  }, [ensureQuestionsLoaded]);

  React.useEffect(() => {
    if (currentUser?.role === 'student' && currentUser.isActive === true) {
      void syncStudyProgress();
    }
  }, [currentUser?.id, currentUser?.isActive, currentUser?.packageTier, syncStudyProgress]);

  React.useEffect(() => {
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

  const stageInfoMap = useMemo(() => {
    const map = new Map<number, CurriculumStageInfo>();
    for (const s of CURRICULUM_STAGES) {
      map.set(s.stage, s);
    }
    return map;
  }, []);

  const isStudentWithBatch = Boolean(
    currentUser?.role === 'student' &&
      currentUser.isActive === true &&
      studentStudyProgress
  );
  const newQuestionIds = studentStudyProgress?.questionNewIds || [];
  const completedQuestionIds = studentStudyProgress?.questionCompletedIds || [];
  const newQuestionIdSet = useMemo(() => new Set(newQuestionIds), [newQuestionIds]);
  const completedQuestionIdSet = useMemo(() => new Set(completedQuestionIds), [completedQuestionIds]);

  // Base pool split cleanly into New (Daily Unlocked) and Completed for students
  const sectionBaseQuestions = useMemo(() => {
    if (!isStudentWithBatch) return questions;
    if (sectionMode === 'completed') {
      const byId = new Map(questions.map((q) => [q.id, q]));
      return [...completedQuestionIds]
        .reverse()
        .map((id) => byId.get(id))
        .filter(Boolean) as Question[];
    }
    // New section: preserve batch assignment order
    const byId = new Map(questions.map((q) => [q.id, q]));
    const batchList = newQuestionIds.map((id) => byId.get(id)).filter(Boolean) as Question[];
    return batchList.length > 0 ? batchList : questions.filter((q) => newQuestionIdSet.has(q.id));
  }, [
    questions,
    isStudentWithBatch,
    sectionMode,
    newQuestionIds,
    completedQuestionIds,
    newQuestionIdSet,
  ]);

  // Filter questions by Type, Stage/Photo filter, and Search Query, then sort progressively or mix across papers
  const filteredQuestions = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    const isStageFilter = selectedSourceFilter.startsWith('STAGE_');
    const stageTarget = isStageFilter ? Number(selectedSourceFilter.replace('STAGE_', '')) : null;

    const filtered = sectionBaseQuestions.filter((q) => {
      const matchType = activeTab === 'all' || q.type === activeTab;
      if (!matchType) return false;

      if (selectedSourceFilter === 'PHOTO') {
        const hasPhoto =
          Boolean(q.imageUrl) ||
          (Array.isArray(q.options) && q.options.some((o) => Boolean(o.imageUrl)));
        if (!hasPhoto) return false;
      } else if (stageTarget !== null) {
        if (!q.id.startsWith('q_pdf_') || Number(q.chapter) !== stageTarget) {
          return false;
        }
      }

      if (qLower) {
        const cleanExp = cleanUbtPaperLabelFromExplanation(q.explanationSinhala);
        const stInfo = q.id.startsWith('q_pdf_') ? stageInfoMap.get(Number(q.chapter)) : undefined;
        const haystack = [
          q.questionKorean,
          q.questionSinhala || '',
          cleanExp,
          stInfo ? `${stInfo.titleKorean} ${stInfo.titleSinhala}` : '',
          ...(q.options || []).map((o) => o.text || ''),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(qLower)) return false;
      }

      return true;
    });

    if (isStudentWithBatch && sectionMode === 'new' && currentUser?.packageTier !== 'premium') {
      // Preserve exact daily batch order (unless mixed requested)
      return practiceOrder === 'mixed' ? mixQuestionsAcrossPapers(filtered, shuffleSeed) : filtered;
    }

    if (practiceOrder === 'progressive') {
      return sortQuestionsByStageProgress(filtered);
    }
    return mixQuestionsAcrossPapers(filtered, shuffleSeed);
  }, [
    sectionBaseQuestions,
    isStudentWithBatch,
    sectionMode,
    currentUser?.packageTier,
    activeTab,
    selectedSourceFilter,
    searchQuery,
    practiceOrder,
    shuffleSeed,
    stageInfoMap,
  ]);

  const safeIndex =
    filteredQuestions.length === 0 ? 0 : Math.min(currentIndex, filteredQuestions.length - 1);
  const currentQuestion: Question | undefined =
    isAnswerSubmitted && submittedQuestionHold
      ? submittedQuestionHold
      : filteredQuestions[safeIndex] || filteredQuestions[0];

  const quota = canSolveQuestionToday();

  const scrollToQuestionTop = () => {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const el = questionCardTopRef.current;
        if (!el) return;
        const siteHeader = document.querySelector('header');
        const headerBottom = siteHeader ? Math.max(0, siteHeader.getBoundingClientRect().bottom) : 0;
        const stickyOffset = Math.max(headerBottom, 88) + 12;
        const targetTop = el.getBoundingClientRect().top + window.scrollY - stickyOffset;
        window.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
      });
    });
  };

  const stopOngoingAudio = () => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const resetSelectionState = (nextIdx = 0) => {
    stopOngoingAudio();
    setSelectedOption(null);
    setIsAnswerSubmitted(false);
    setSubmittedQuestionHold(null);
    setShowListeningScript(false);
    setCurrentIndex(nextIdx);
  };

  const handleReshuffle = () => {
    setPracticeOrder('mixed');
    setShuffleSeed((prev) => prev + Math.floor(Math.random() * 9973) + 1);
    resetSelectionState(0);
    scrollToQuestionTop();
  };

  const handleSelectOption = (optId: number) => {
    if (isAnswerSubmitted) return;
    setSelectedOption(optId);
  };

  const handleCheckAnswer = () => {
    if (!selectedOption || !currentQuestion) {
      setNotification('කරුණාකර පිළිතුරක් තෝරන්න.');
      return;
    }
    const isReviewingCompleted =
      isStudentWithBatch &&
      (sectionMode === 'completed' || completedQuestionIdSet.has(currentQuestion.id));

    if (!isReviewingCompleted && !quota.allowed) {
      setNotification('අද දින නව ප්‍රශ්න සීමාව සම්පූර්ණයි — හෙට උදෑසන 8:00ට අලුත් ප්‍රශ්න අන්ලොක් වේ.');
      return;
    }

    setSubmittedQuestionHold(currentQuestion);
    setIsAnswerSubmitted(true);
    if (!isReviewingCompleted) {
      recordQuestionSolved(currentQuestion.id);
    }
  };

  const handleNextQuestion = () => {
    const wasRemovedFromNew =
      submittedQuestionHold &&
      isStudentWithBatch &&
      sectionMode === 'new' &&
      !newQuestionIdSet.has(submittedQuestionHold.id);
    if (wasRemovedFromNew) {
      resetSelectionState(0);
    } else {
      const nextIdx = safeIndex < filteredQuestions.length - 1 ? safeIndex + 1 : 0;
      resetSelectionState(nextIdx);
    }
    scrollToQuestionTop();
  };

  const handlePrevQuestion = () => {
    const prevIdx = safeIndex > 0 ? safeIndex - 1 : Math.max(0, filteredQuestions.length - 1);
    resetSelectionState(prevIdx);
    scrollToQuestionTop();
  };

  const toggleBookmark = (id: string) => {
    if (bookmarkedIds.includes(id)) {
      setBookmarkedIds(bookmarkedIds.filter((b) => b !== id));
      setNotification('Bookmark ඉවත් කළා.');
    } else {
      setBookmarkedIds([...bookmarkedIds, id]);
      setNotification('ප්‍රශ්නය Bookmark කරන ලදී.');
    }
  };

  // Play audio for listening questions (real audioUrl if provided, else Korean TTS fallback)
  const playAudioForQuestion = (q: Question, rate = 0.85) => {
    const parsed = parseListeningPrompt(q.questionKorean, q.type === 'listening');
    const audioInfo = getAudioEmbedInfo(q.audioUrl);
    if (audioInfo.mode === 'native_audio' && audioInfo.src) {
      try {
        if (audioPlayerRef.current) {
          audioPlayerRef.current.pause();
        }
        const audio = new Audio(audioInfo.src);
        audio.playbackRate = rate < 0.75 ? 0.75 : 1;
        audioPlayerRef.current = audio;
        audio.play().catch(() => {
          speakKoreanText(parsed.spokenKorean, rate);
        });
        return;
      } catch {
        // fallback to speechSynthesis below
      }
    }
    speakKoreanText(parsed.spokenKorean, rate);
  };

  const speakKoreanText = (text: string, rate = 0.85) => {
    const clean = text.trim().slice(0, 220);
    if (!clean) return;

    const fallbackSpeech = () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          window.setTimeout(() => {
            try {
              const utterance = new SpeechSynthesisUtterance(clean);
              utterance.lang = 'ko-KR';
              utterance.rate = rate;
              window.speechSynthesis.speak(utterance);
            } catch {
              // ignore
            }
          }, 60);
        } catch {
          // ignore
        }
      }
    };

    try {
      stopOngoingAudio();
      const audio = new Audio(`/api/dictionary/tts?lang=ko&text=${encodeURIComponent(clean)}`);
      audio.playbackRate = rate < 0.78 ? 0.82 : 1.0;
      audioPlayerRef.current = audio;
      audio.onerror = () => fallbackSpeech();
      const playPromise = audio.play();
      if (playPromise) {
        playPromise.catch(() => fallbackSpeech());
      }
    } catch {
      fallbackSpeech();
    }
  };

  if (currentUser?.role === 'student' && currentUser.isActive !== true) {
    return (
      <section className="py-16 bg-white min-h-[500px]" id="questions">
        <div className="max-w-2xl mx-auto px-4">
          <div className="bg-white rounded-2xl border border-amber-200 p-6 sm:p-8 text-center space-y-4 shadow-xs">
            <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 mx-auto flex items-center justify-center">
              <Lock className="w-6 h-6" />
            </div>
            <div className="inline-block px-2.5 py-1 rounded-md bg-amber-100 text-amber-900 text-[11px] font-black uppercase tracking-wider">
              Pending Admin Activation
            </div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900">
              ප්‍රශ්න බැංකුව විවෘත කිරීමට Admin අනුමැතිය අවශ්‍යයි
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              ඔබගේ ගිණුම Admin විසින් සක්‍රිය කළ පසු දෛනික පුහුණු ප්‍රශ්න සඳහා පිවිසිය හැක.
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (isLoadingQuestions && questions.length === 0) {
    return (
      <section className="py-20 bg-white min-h-[500px] flex items-center justify-center px-4" id="questions">
        <div className="bg-slate-50 rounded-3xl border border-slate-200 p-8 max-w-md w-full text-center space-y-3">
          <div className="w-10 h-10 border-2 border-[#092B63] border-t-transparent rounded-full animate-spin mx-auto" />
          <h3 className="text-base font-extrabold text-slate-900">ප්‍රශ්න බැංකුව පූරණය වෙමින් පවතී...</h3>
          <p className="text-xs text-slate-500">දත්ත ඉතිරි කරගැනීම සඳහා ප්‍රශ්න අවශ්‍ය වූ විට පමණක් පූරණය කෙරේ.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="py-16 bg-white min-h-[700px]" id="questions">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header & Quota bar */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-200 pb-6">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-emerald-800 bg-emerald-50 px-3 py-1 rounded-md border border-emerald-200 mb-2">
              <FileQuestion className="w-3.5 h-3.5" />
              <span>ප්‍රශ්න බැංකුව ({questions.length})</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#092B63]">
              දෛනික EPS-TOPIK ප්‍රශ්න පුහුණුව
            </h2>
            <p className="text-slate-600 text-sm mt-1">
              UBT විභාග ප්‍රශ්න, ඡායාරූප සහ නිවැරදි පිළිතුරු සමඟ සවිස්තරාත්මක සිංහල විවරණයෙන් අධ්‍යයනය කරන්න.
            </p>
          </div>

          {/* User Quota Card */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 w-full md:w-auto md:min-w-[260px] shadow-2xs space-y-1.5">
            <div className="flex justify-between items-center text-xs font-bold">
              <span className="text-slate-700">දෛනික නව ප්‍රශ්න:</span>
              <span className="text-[#092B63] font-black tabular-nums">
                {currentUser?.role === 'admin' || currentUser?.packageTier === 'premium'
                  ? 'Unlimited'
                  : `${isStudentWithBatch ? newQuestionIds.length : quota.remaining} / ${quota.max} ඉතිරි`}
              </span>
            </div>
            <div className="text-[11px] text-slate-500">
              {currentUser
                ? `${currentUser.packageTier.toUpperCase()} පැකේජය (සම්පූර්ණ කළ: ${isStudentWithBatch ? completedQuestionIds.length : currentUser.totalQuestionsSolved})`
                : 'Free Guest (නොමිලේ පෙරදසුන් 5ක්)'}
            </div>
            {currentUser?.role === 'student' && currentUser.packageTier !== 'premium' && (
              <div className="text-[11px] font-bold text-indigo-800 flex items-center gap-1 tabular-nums">
                <Clock className="w-3 h-3 shrink-0" />
                <span>මීළඟ 8:00 AM අන්ලොක්: {countdownText}</span>
              </div>
            )}
            {!quota.allowed && (
              <button
                onClick={() => {
                  setSelectedCheckoutPackage(currentUser?.packageTier === 'free' ? 'silver' : 'premium');
                  setActiveModal('checkout');
                }}
                className="mt-1 text-xs font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 py-1 px-2.5 rounded-lg w-full text-center block transition-colors cursor-pointer"
              >
                වැඩි ප්‍රශ්න සඳහා Upgrade කරන්න →
              </button>
            )}
          </div>
        </div>

        {/* New vs Completed Question Bank Section Tabs (Active Students) */}
        {isStudentWithBatch && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-2 rounded-2xl border border-slate-200">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSectionMode('new');
                  resetSelectionState(0);
                }}
                className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-colors cursor-pointer ${
                  sectionMode === 'new'
                    ? 'bg-[#092B63] text-white shadow-xs'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>නව ප්‍රශ්න (New · {newQuestionIds.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSectionMode('completed');
                  resetSelectionState(0);
                }}
                className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-colors cursor-pointer ${
                  sectionMode === 'completed'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>සම්පූර්ණ කළ ප්‍රශ්න (Completed · {completedQuestionIds.length})</span>
              </button>
            </div>
            {studentStudyProgress?.questionCycleRecycled && (
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800">
                සියලු ප්‍රශ්න අවසන් · අතරින් පතරින් පුනරීක්ෂණ වටය
              </span>
            )}
          </div>
        )}

        {/* Filters */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl text-xs font-bold w-full sm:w-auto">
              <button
                onClick={() => {
                  setActiveTab('all');
                  resetSelectionState(0);
                }}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  activeTab === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                සියල්ල ({sectionBaseQuestions.length})
              </button>
              <button
                onClick={() => {
                  setActiveTab('reading');
                  resetSelectionState(0);
                }}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  activeTab === 'reading' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                කියවීම - Reading ({sectionBaseQuestions.filter((q) => q.type === 'reading').length})
              </button>
              <button
                onClick={() => {
                  setActiveTab('listening');
                  resetSelectionState(0);
                }}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  activeTab === 'listening' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ඇසීම - Listening ({sectionBaseQuestions.filter((q) => q.type === 'listening').length})
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
              <span>ප්‍රශ්නය:</span>
              <span className="text-slate-900 font-extrabold tabular-nums">
                {filteredQuestions.length > 0 ? `${safeIndex + 1} / ${filteredQuestions.length}` : '0 / 0'}
              </span>
            </div>
          </div>

          {/* Search, Stage/Photo Filter & Order Controls */}
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  resetSelectionState(0);
                }}
                placeholder="ප්‍රශ්නය, වචනය හෝ අදියර සොයන්න..."
                className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-xs font-medium text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#092B63]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    resetSelectionState(0);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedSourceFilter}
                onChange={(e) => {
                  setSelectedSourceFilter(e.target.value);
                  resetSelectionState(0);
                }}
                aria-label="Filter questions by stage or photo"
                className="w-full sm:w-auto sm:max-w-[270px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#092B63] cursor-pointer"
              >
                <option value="ALL">සියලුම අදියර සහ ප්‍රශ්න</option>
                <option value="PHOTO">📷 රූප සටහන් / ඡායාරූප සහිත ප්‍රශ්න</option>
                <optgroup label="කොරියානු අධ්‍යාපන අදියර (මූලික → සංකීර්ණ)">
                  {CURRICULUM_STAGES.map((st) => (
                    <option key={st.stage} value={`STAGE_${st.stage}`}>
                      අදියර {String(st.stage).padStart(2, '0')}: {st.titleKorean} — {st.titleSinhala}
                    </option>
                  ))}
                </optgroup>
              </select>

              <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setPracticeOrder('progressive');
                    resetSelectionState(0);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                    practiceOrder === 'progressive'
                      ? 'bg-[#092B63] text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>මූලික → සංකීර්ණ</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPracticeOrder('mixed');
                    resetSelectionState(0);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                    practiceOrder === 'mixed'
                      ? 'bg-[#092B63] text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>කලවමේ</span>
                </button>
              </div>

              {practiceOrder === 'mixed' && (
                <button
                  type="button"
                  onClick={handleReshuffle}
                  title="ප්‍රශ්න අලුතින් කලවම් කරන්න"
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-[#092B63] flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>කලවම් කරන්න</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Current Question Card */}
        {currentQuestion ? (
          <div
            ref={questionCardTopRef}
            className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 sm:p-8 space-y-6 scroll-mt-28"
          >
            {/* Question Header Meta */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="text-xs font-black bg-[#092B63] text-white px-2.5 py-1 rounded-md shrink-0">
                  ප්‍රශ්නය {safeIndex + 1}
                </span>
                {(() => {
                  const stageInfo = currentQuestion.id.startsWith('q_pdf_')
                    ? stageInfoMap.get(Number(currentQuestion.chapter))
                    : undefined;
                  if (!stageInfo) {
                    return (
                      <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2 py-1 rounded-md">
                        පාඩම (Chapter) {currentQuestion.chapter}
                      </span>
                    );
                  }
                  const levelText =
                    stageInfo.level === 'basic'
                      ? 'මූලික අදියර'
                      : stageInfo.level === 'intermediate'
                      ? 'අතරමැදි අදියර'
                      : 'සංකීර්ණ අදියර';
                  const levelColors =
                    stageInfo.level === 'basic'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : stageInfo.level === 'intermediate'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-rose-50 text-rose-800 border-rose-200';
                  return (
                    <>
                      <span className="text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-md break-words">
                        අදියර {String(stageInfo.stage).padStart(2, '0')}: {stageInfo.titleKorean} · {stageInfo.titleSinhala}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded border ${levelColors}`}
                      >
                        {levelText}
                      </span>
                    </>
                  );
                })()}
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider shrink-0 ${
                    currentQuestion.type === 'reading'
                      ? 'bg-blue-50 text-blue-700'
                      : 'bg-indigo-50 text-indigo-700'
                  }`}
                >
                  {currentQuestion.type === 'reading' ? '읽기 (Reading)' : '듣기 (Listening)'}
                </span>
              </div>

              <button
                onClick={() => toggleBookmark(currentQuestion.id)}
                className={`p-2 rounded-lg transition-colors cursor-pointer ${
                  bookmarkedIds.includes(currentQuestion.id)
                    ? 'text-amber-600 bg-amber-50'
                    : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100'
                }`}
                title="Bookmark ප්‍රශ්නය"
              >
                <Bookmark className="w-4 h-4" />
              </button>
            </div>

            {/* Question Text */}
            {(() => {
              const parsedPrompt = parseListeningPrompt(
                currentQuestion.questionKorean,
                currentQuestion.type === 'listening'
              );
              const showScriptNow = isAnswerSubmitted || showListeningScript;

              return (
                <div className="space-y-3">
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900 leading-snug whitespace-pre-line">
                    {parsedPrompt.visibleKorean}
                  </h3>
                  {currentQuestion.questionSinhala && (
                    <p className="text-xs sm:text-sm font-medium text-slate-600 leading-relaxed whitespace-pre-line">
                      {currentQuestion.questionSinhala}
                    </p>
                  )}

                  {/* Listening Audio Control if type is listening */}
                  {currentQuestion.type === 'listening' && (
                    <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-3.5 space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                            <Headphones className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="text-xs font-bold text-indigo-900">
                              ශ්‍රවණ පරීක්ෂණය (Audio Track)
                            </div>
                            <div className="text-[11px] text-indigo-700">
                              කොරියානු හඬට සවන් දී නිවැරදි පිළිතුර තෝරන්න
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => playAudioForQuestion(currentQuestion, 0.85)}
                            className="px-4 py-2 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
                          >
                            <Volume2 className="w-4 h-4" />
                            <span>හඬ අසන්න</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => playAudioForQuestion(currentQuestion, 0.62)}
                            className="px-3 py-2 rounded-lg bg-white hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold cursor-pointer"
                          >
                            සෙමින් (0.6x)
                          </button>
                          {parsedPrompt.hasHiddenScript && !isAnswerSubmitted && (
                            <button
                              type="button"
                              onClick={() => setShowListeningScript((prev) => !prev)}
                              className="px-3 py-2 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold cursor-pointer"
                            >
                              {showScriptNow ? 'පාඨය සඟවන්න' : 'පාඨය බලන්න'}
                            </button>
                          )}
                        </div>
                      </div>

                      {parsedPrompt.hasHiddenScript && showScriptNow && (
                        <div className="bg-white/90 border border-indigo-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-bold text-slate-900">
                          <span className="text-indigo-700 text-[11px] font-extrabold mr-2">
                            음성 대본 (ශ්‍රවණ පාඨය):
                          </span>
                          <span>{parsedPrompt.spokenKorean}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Question Image if any */}
                  {currentQuestion.imageUrl && (
                    <ProtectedQuestionImage url={currentQuestion.imageUrl} alt="Question Graphic" />
                  )}
                </div>
              );
            })()}

            {/* 4 Choices */}
            <div
              className={
                currentQuestion.options.some((o) => Boolean(o.imageUrl))
                  ? 'grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2'
                  : 'space-y-3 pt-2'
              }
            >
              {currentQuestion.options.map((opt) => {
                const isSelected = selectedOption === opt.id;
                const isCorrect = opt.id === currentQuestion.correctAnswer;

                let optionClasses = 'border-slate-200 bg-white text-slate-900 hover:border-blue-300';
                if (isSelected && !isAnswerSubmitted) {
                  optionClasses = 'border-[#092B63] bg-blue-50 text-[#092B63] ring-2 ring-[#092B63]/20 font-bold';
                } else if (isAnswerSubmitted) {
                  if (isCorrect) {
                    optionClasses = 'border-emerald-500 bg-emerald-50 text-emerald-950 font-bold ring-2 ring-emerald-500/30';
                  } else if (isSelected && !isCorrect) {
                    optionClasses = 'border-red-400 bg-red-50 text-red-950';
                  }
                }

                return (
                  <button
                    type="button"
                    key={opt.id}
                    onClick={() => handleSelectOption(opt.id)}
                    className={`w-full p-4 rounded-xl border text-left transition-all flex flex-col gap-2 text-xs sm:text-sm cursor-pointer ${optionClasses}`}
                  >
                    <div className="flex items-center justify-between w-full gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                            isSelected
                              ? 'bg-[#092B63] text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {opt.id}
                        </span>
                        {opt.text && <span className="min-w-0 break-words">{opt.text}</span>}
                      </div>

                      {isAnswerSubmitted && (
                        <div className="shrink-0">
                          {isCorrect ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                          ) : isSelected ? (
                            <XCircle className="w-5 h-5 text-red-500" />
                          ) : null}
                        </div>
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
                  </button>
                );
              })}
            </div>

            {/* Action Bar: Check Answer, Prev/Next, Reset */}
            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {filteredQuestions.length > 1 && (
                  <button
                    type="button"
                    onClick={handlePrevQuestion}
                    className="px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>පෙර</span>
                  </button>
                )}

                {!isAnswerSubmitted ? (
                  <button
                    type="button"
                    onClick={handleCheckAnswer}
                    disabled={
                      !selectedOption ||
                      (!quota.allowed &&
                        !(
                          isStudentWithBatch &&
                          (sectionMode === 'completed' ||
                            completedQuestionIdSet.has(currentQuestion.id))
                        ))
                    }
                    className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-50 disabled:cursor-not-allowed shadow-xs transition-colors cursor-pointer"
                  >
                    පිළිතුර පරීක්ෂා කරන්න
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>මීළඟ ප්‍රශ්නය</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {filteredQuestions.length > 1 && !isAnswerSubmitted && (
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="px-3.5 py-2 rounded-lg text-xs font-bold text-[#092B63] bg-blue-50 hover:bg-blue-100 flex items-center gap-1 cursor-pointer"
                  >
                    <span>ඊළඟ</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOption(null);
                    setIsAnswerSubmitted(false);
                  }}
                  className="p-2 text-slate-600 hover:text-slate-800 rounded-lg hover:bg-slate-100 text-xs flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            {/* Answer Explanation in Sinhala */}
            {isAnswerSubmitted && (
              <div
                className={`rounded-xl p-5 border text-xs leading-relaxed space-y-1.5 ${
                  selectedOption === currentQuestion.correctAnswer
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                    : 'bg-amber-50/80 border-amber-200 text-amber-950'
                }`}
              >
                <div className="font-extrabold flex items-center gap-1.5">
                  <HelpCircle className="w-4 h-4 text-emerald-700" />
                  <span>
                    {selectedOption === currentQuestion.correctAnswer
                      ? '✓ නිවැරදියි!'
                      : `✗ වැරදියි. නිවැරදි පිළිතුර විකල්ප අංක ${currentQuestion.correctAnswer} වේ.`}
                  </span>
                </div>
                {cleanUbtPaperLabelFromExplanation(currentQuestion.explanationSinhala) && (
                  <p className="text-slate-800">
                    {cleanUbtPaperLabelFromExplanation(currentQuestion.explanationSinhala)}
                  </p>
                )}
              </div>
            )}
          </div>
        ) : isStudentWithBatch &&
          sectionMode === 'new' &&
          newQuestionIds.length === 0 &&
          currentUser?.packageTier !== 'premium' ? (
          <div className="bg-white border-2 border-dashed border-amber-300 rounded-2xl p-8 sm:p-10 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 text-amber-700 mx-auto flex items-center justify-center">
              <Clock className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-black text-slate-900">
              අද දින නව ප්‍රශ්න සියල්ල සම්පූර්ණයි!
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
              නව ප්‍රශ්න කොටස සම්පූර්ණ කර ඇති බැවින් ඊළඟ දෛනික ප්‍රශ්න කොටස හෙට උදෑසන <strong>8:00ට</strong> (ශ්‍රී ලංකා වේලාවෙන්) අන්ලොක් වනු ඇත.
            </p>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-50 border border-blue-200 text-xs font-black text-[#092B63] tabular-nums">
              <Clock className="w-4 h-4 text-blue-700" />
              <span>ඉතිරි කාලය: {countdownText}</span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              {completedQuestionIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSectionMode('completed');
                    resetSelectionState(0);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  සම්පූර්ණ කළ ප්‍රශ්න පුනරීක්ෂණය කරන්න ({completedQuestionIds.length})
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSelectedCheckoutPackage(currentUser?.packageTier === 'free' ? 'silver' : 'gold');
                  setActiveModal('checkout');
                }}
                className="px-4 py-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-bold cursor-pointer"
              >
                වැඩි ප්‍රශ්න සඳහා පැකේජය Upgrade කරන්න →
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-slate-50 border border-dashed border-slate-300 rounded-2xl p-10 text-center space-y-3">
            <div className="text-sm font-bold text-slate-700">
              {isStudentWithBatch && sectionMode === 'completed' && completedQuestionIds.length === 0
                ? 'තවමත් සම්පූර්ණ කළ ප්‍රශ්න කිසිවක් නොමැත.'
                : 'තෝරාගත් පෙරහන සඳහා ප්‍රශ්න හමු නොවීය.'}
            </div>
            <button
              type="button"
              onClick={() => {
                if (isStudentWithBatch && sectionMode === 'completed' && completedQuestionIds.length === 0) {
                  setSectionMode('new');
                }
                setActiveTab('all');
                setSelectedSourceFilter('ALL');
                setSearchQuery('');
                resetSelectionState(0);
              }}
              className="px-4 py-2 rounded-xl bg-[#092B63] text-white text-xs font-bold cursor-pointer"
            >
              {isStudentWithBatch && sectionMode === 'completed' && completedQuestionIds.length === 0
                ? 'නව ප්‍රශ්න වෙත යන්න'
                : 'සියලුම ප්‍රශ්න පෙන්වන්න'}
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
