import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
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
  Languages,
  MapPin,
  Package,
  RotateCcw,
  Sparkles,
  Activity,
} from 'lucide-react';

type BeginnerModuleId =
  | 'hangul'
  | 'time'
  | 'grammar'
  | 'culture'
  | 'chapter1'
  | 'chapter2'
  | 'chapter3'
  | 'chapter4'
  | 'chapter5';

interface BeginnerProgressState {
  assignmentBestScores: Partial<Record<BeginnerModuleId, number>>;
  studiedGrammarIds: number[];
  studiedCultureIds: number[];
}

const DEFAULT_PROGRESS: BeginnerProgressState = {
  assignmentBestScores: {},
  studiedGrammarIds: [],
  studiedCultureIds: [],
};

export const BeginnerKoreanSection: React.FC = () => {
  const { currentUser, setActiveView, recordStudyActivity } = useApp();
  const [activeModule, setActiveModule] = useState<BeginnerModuleId>('chapter1');

  const storageKey = useMemo(
    () => `eps_beginner_progress_${currentUser?.id || 'guest'}`,
    [currentUser?.id]
  );

  const [progress, setProgress] = useState<BeginnerProgressState>(DEFAULT_PROGRESS);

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

  const persistProgress = (next: BeginnerProgressState) => {
    setProgress(next);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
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

  return (
    <section className="py-8 sm:py-12 bg-slate-50 min-h-[calc(100vh-7rem)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Clean Page Header & Self-Study Progress Bar */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#C51D3A]">
                <Sparkles className="w-4 h-4" />
                <span>නොමිලේ ස්වයං-ඉගෙනුම් ඇකඩමිය · Zero-to-EPS Self Study</span>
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

          {/* 8-Step Learning Path Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            {modulesMeta.map((mod) => {
              const Icon = mod.icon;
              const isActive = activeModule === mod.id;
              const modScore = progress.assignmentBestScores[mod.id] ?? 0;
              const modPassed = modScore >= Math.ceil(mod.totalQuestions * 0.7);
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => setActiveModule(mod.id)}
                  className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
                    isActive
                      ? 'bg-[#092B63] text-white border-[#092B63] shadow-sm'
                      : 'bg-slate-50 hover:bg-white hover:border-[#092B63] border-slate-200 text-slate-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-extrabold uppercase tracking-wider ${
                        isActive ? 'text-amber-300' : 'text-[#C51D3A]'
                      }`}
                    >
                      {mod.stepNum}
                    </span>
                    <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-[#092B63]'}`} />
                  </div>
                  <div>
                    <div className="text-sm font-black leading-snug">{mod.titleSi}</div>
                    <div
                      className={`text-[11px] mt-1 ${
                        isActive ? 'text-blue-100' : 'text-slate-600'
                      }`}
                    >
                      {mod.subtitleSi}
                    </div>
                  </div>
                  <div
                    className={`pt-2 border-t text-[11px] font-bold flex items-center justify-between tabular-nums ${
                      isActive ? 'border-white/20 text-blue-100' : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <span>
                      පැවරුම්: {modScore}/{mod.totalQuestions}
                    </span>
                    {modPassed && (
                      <span className="inline-flex items-center gap-1 text-emerald-500">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </span>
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
          />
        )}

        {activeModule === 'chapter2' && (
          <Chapter2DailyItemsLab
            bestAssignmentScore={progress.assignmentBestScores.chapter2}
            onSaveAssignmentScore={(score) => handleSaveAssignmentScore('chapter2', score)}
          />
        )}

        {activeModule === 'chapter3' && (
          <Chapter3LocationsLab
            bestAssignmentScore={progress.assignmentBestScores.chapter3}
            onSaveAssignmentScore={(score) => handleSaveAssignmentScore('chapter3', score)}
          />
        )}

        {activeModule === 'chapter4' && (
          <Chapter4ActionsLab
            bestAssignmentScore={progress.assignmentBestScores.chapter4}
            onSaveAssignmentScore={(score) => handleSaveAssignmentScore('chapter4', score)}
          />
        )}

        {activeModule === 'chapter5' && (
          <Chapter5DatesLab
            bestAssignmentScore={progress.assignmentBestScores.chapter5}
            onSaveAssignmentScore={(score) => handleSaveAssignmentScore('chapter5', score)}
          />
        )}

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
