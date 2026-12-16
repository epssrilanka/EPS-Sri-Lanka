import React, { Suspense, useEffect, useState } from 'react';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { useApp } from '../../context/AppContext';
import {
  CHAPTER5_ASSIGNMENT_SET_1,
  CHAPTER5_ASSIGNMENT_SET_2,
  CHAPTER5_ASSIGNMENT_SET_3,
  CHAPTER5_CULTURE_ITEMS,
  CHAPTER5_DATE_WORDS,
  CHAPTER5_DAYS_OF_WEEK,
  CHAPTER5_DIALOGUE_1,
  CHAPTER5_DIALOGUE_2,
  CHAPTER5_GRAMMAR1_DRILLS,
  CHAPTER5_GRAMMAR1_WEEK_QA,
  CHAPTER5_MAY_CALENDAR_QA,
  CHAPTER5_MONTHS,
  CHAPTER5_P91_CALENDAR_QUIZ,
  CHAPTER5_P94_DATE_CARDS,
  CHAPTER5_PAST_DRILLS,
  CHAPTER5_PRONUNCIATION,
  CHAPTER5_SINO_NUMBERS,
  CHAPTER5_TEACHER_LESSONS,
  CHAPTER5_TEXTBOOK_PDF_URL,
  CHAPTER5_TIME_WORDS_1,
  type Chapter5DayItem,
} from '../../data/beginnerCourse/chapter5DatesData';
import { CHAPTER5_UBT_EXAMS } from '../../data/chapter5UbtExams';
import { BeginnerAssignmentRunner } from './BeginnerAssignmentRunner';
import { TeacherSectionGuide } from './TeacherSectionGuide';
import { useKoreanAudio, type TeacherAudioSegment } from './useKoreanAudio';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  Globe,
  Headphones,
  History,
  Laptop,
  Loader2,
  MessageSquare,
  Square,
  Volume2,
} from 'lucide-react';

const PdfViewerModal = lazyWithRetry(
  () => import('../PdfViewerModal').then((m) => ({ default: m.PdfViewerModal })),
  'PdfViewerModal'
);

interface Chapter5DatesLabProps {
  bestAssignmentScore?: number;
  onSaveAssignmentScore: (score: number, total: number) => void;
  visitedTabs?: string[];
  completedSets?: string[];
  savedSetScores?: Record<string, number>;
  onVisitTab?: (tabId: string) => void;
  onCompleteAssignmentSet?: (setKey: 'set1' | 'set2' | 'set3', score: number) => void;
}

type Chapter5Tab =
  | 'overview'
  | 'vocab1'
  | 'grammar1'
  | 'dialogue1'
  | 'vocab2'
  | 'grammar2'
  | 'dialogue2'
  | 'culture'
  | 'practice_ubt';

type AssignmentSetKey = 'set1' | 'set2' | 'set3';

const TAB_ORDER: {
  id: Chapter5Tab;
  stepNum: string;
  pageLabel: string;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'overview', stepNum: '01', pageLabel: 'p.90', label: 'හැඳින්වීම', icon: BookOpen },
  { id: 'vocab1', stepNum: '02', pageLabel: 'p.91', label: '어휘 1 · 요일', icon: CalendarDays },
  { id: 'grammar1', stepNum: '03', pageLabel: 'p.92', label: '문법 1 · 에(시간)', icon: Clock },
  { id: 'dialogue1', stepNum: '04', pageLabel: 'p.93', label: '대화 1 & 발음', icon: Headphones },
  { id: 'vocab2', stepNum: '05', pageLabel: 'p.94', label: '어휘 2 · 월/날짜', icon: Calendar },
  { id: 'grammar2', stepNum: '06', pageLabel: 'p.95', label: '문법 2 · -았/었-', icon: History },
  { id: 'dialogue2', stepNum: '07', pageLabel: 'p.96', label: '대화 2 & 표현', icon: MessageSquare },
  { id: 'culture', stepNum: '08', pageLabel: 'p.97', label: '문화 · 양력과 음력', icon: Globe },
  { id: 'practice_ubt', stepNum: '09', pageLabel: 'p.98–99', label: 'පැවරුම් & UBT විභාග 2', icon: Laptop },
];

const PAST_TENSE_BUILDER_VERBS = [
  {
    id: 'go',
    dict: '가다',
    meaningSi: 'යනවා (ගියා)',
    ruleType: 'ㅏ/ㅗ → -았어요',
    stem: '가',
    suffix: '-았어요',
    result: '갔어요',
    sentenceKo: '어제 회사에 갔어요.',
    sentenceSi: 'ඊයේ සමාගමට ගියා.',
  },
  {
    id: 'come',
    dict: '오다',
    meaningSi: 'එනවා (ආවා)',
    ruleType: 'ㅏ/ㅗ → -았어요',
    stem: '오',
    suffix: '-았어요',
    result: '왔어요',
    sentenceKo: '친구가 기숙사에 왔어요.',
    sentenceSi: 'මිතුරා නේවාසිකාගාරයට ආවා.',
  },
  {
    id: 'see',
    dict: '보다',
    meaningSi: 'බලනවා (බැලුවා)',
    ruleType: 'ㅏ/ㅗ → -았어요',
    stem: '보',
    suffix: '-았어요',
    result: '봤어요',
    sentenceKo: '어제 텔레비전을 봤어요.',
    sentenceSi: 'ඊයේ ටීවී බැලුවා.',
  },
  {
    id: 'eat',
    dict: '먹다',
    meaningSi: 'කනවා (කෑවා)',
    ruleType: 'වෙනත් ස්වර → -었어요',
    stem: '먹',
    suffix: '-었어요',
    result: '먹었어요',
    sentenceKo: '생일에 케이크를 먹었어요.',
    sentenceSi: 'උපන්දිනයට කේක් කෑවා.',
  },
  {
    id: 'drink',
    dict: '마시다',
    meaningSi: 'බොනවා (බිව්වා)',
    ruleType: 'ㅣ + 었어요 → 였어요',
    stem: '마시',
    suffix: '-었어요',
    result: '마셨어요',
    sentenceKo: '어제 커피를 마셨어요.',
    sentenceSi: 'ඊයේ කෝපි බිව්වා.',
  },
  {
    id: 'work',
    dict: '일하다',
    meaningSi: 'වැඩ කරනවා (වැඩ කළා)',
    ruleType: '하다 → -했어요',
    stem: '일하',
    suffix: '-했어요',
    result: '일했어요',
    sentenceKo: '어제 공장에서 일했어요.',
    sentenceSi: 'ඊයේ කර්මාන්තශාලාවේ වැඩ කළා.',
  },
];

export const Chapter5DatesLab: React.FC<Chapter5DatesLabProps> = ({
  bestAssignmentScore,
  onSaveAssignmentScore,
  visitedTabs = [],
  completedSets = [],
  savedSetScores,
  onVisitTab,
  onCompleteAssignmentSet,
}) => {
  const { setActiveExamId, setActiveView } = useApp();
  const [activeTab, setActiveTab] = useState<Chapter5Tab>('overview');
  const [selectedDay, setSelectedDay] = useState<Chapter5DayItem>(CHAPTER5_DAYS_OF_WEEK[2]);
  const [p91Selections, setP91Selections] = useState<Record<number, string>>({});
  const [showWeekAnswers, setShowWeekAnswers] = useState(false);
  const [showD1Answers, setShowD1Answers] = useState(false);
  const [showD2Answers, setShowD2Answers] = useState(false);
  const [d1PracticeIdx, setD1PracticeIdx] = useState<0 | 1>(0);
  const [d2PracticeIdx, setD2PracticeIdx] = useState<0 | 1>(0);
  const [flippedDateIds, setFlippedDateIds] = useState<Record<number, boolean>>({});
  const [pastBuilderIdx, setPastBuilderIdx] = useState<number>(0);
  const [showMayAnswers, setShowMayAnswers] = useState(false);
  const [selfChecks, setSelfChecks] = useState<Record<number, boolean>>({
    0: false,
    1: false,
    2: false,
  });
  const [activeAssignmentSet, setActiveAssignmentSet] = useState<AssignmentSetKey>('set1');
  const [assignmentSetScores, setAssignmentSetScores] = useState<Record<AssignmentSetKey, number>>({
    set1: 0,
    set2: 0,
    set3: 0,
  });
  const [showTextbookPdfModal, setShowTextbookPdfModal] = useState(false);

  const { playingKey, activeSegmentIdx, playKorean, playTeacherSequence, stopAudio } = useKoreanAudio();

  const currentStepIdx = TAB_ORDER.findIndex((t) => t.id === activeTab);
  const prevStep = currentStepIdx > 0 ? TAB_ORDER[currentStepIdx - 1] : null;
  const nextStep = currentStepIdx < TAB_ORDER.length - 1 ? TAB_ORDER[currentStepIdx + 1] : null;

  useEffect(() => {
    if (!savedSetScores) return;
    setAssignmentSetScores((prev) => ({
      set1: Math.max(prev.set1, Number(savedSetScores.set1 ?? 0)),
      set2: Math.max(prev.set2, Number(savedSetScores.set2 ?? 0)),
      set3: Math.max(prev.set3, Number(savedSetScores.set3 ?? 0)),
    }));
  }, [savedSetScores]);

  useEffect(() => {
    if (!visitedTabs.includes(activeTab)) {
      onVisitTab?.(activeTab);
    }
  }, [activeTab, visitedTabs, onVisitTab]);

  const handleTabChange = (next: Chapter5Tab) => {
    stopAudio();
    setActiveTab(next);
    onVisitTab?.(next);
  };

  const handleSaveSubAssignment = (setKey: AssignmentSetKey, score: number) => {
    const nextMap = {
      ...assignmentSetScores,
      [setKey]: Math.max(assignmentSetScores[setKey] || 0, score),
    };
    setAssignmentSetScores(nextMap);
    onCompleteAssignmentSet?.(setKey, score);
    const totalEarned = nextMap.set1 + nextMap.set2 + nextMap.set3;
    const totalCount =
      CHAPTER5_ASSIGNMENT_SET_1.length +
      CHAPTER5_ASSIGNMENT_SET_2.length +
      CHAPTER5_ASSIGNMENT_SET_3.length;
    onSaveAssignmentScore(totalEarned, totalCount);
  };

  const handleLaunchUbtExam = (examId: string) => {
    stopAudio();
    setActiveExamId(examId);
    setActiveView('ubt_exam');
  };

  const playDialogueSequentially = (
    lines: { korean: string; speaker: string }[],
    playKey: string
  ) => {
    if (playingKey === playKey) {
      stopAudio();
      return;
    }
    const segments: TeacherAudioSegment[] = lines.map((line) => ({
      lang: 'ko',
      text: line.korean,
      labelSi: line.speaker,
      koreanText: line.korean,
    }));
    playTeacherSequence(segments, playKey);
  };

  const activePastVerb = PAST_TENSE_BUILDER_VERBS[pastBuilderIdx] || PAST_TENSE_BUILDER_VERBS[0];

  const renderStepFooterNav = () => (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
      {prevStep ? (
        <button
          type="button"
          onClick={() => handleTabChange(prevStep.id)}
          className="px-4 py-3 rounded-xl bg-white border border-slate-200 hover:border-[#092B63] text-slate-800 text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-[#092B63]" />
          <span>
            පෙර කොටස: {prevStep.stepNum}. {prevStep.label} ({prevStep.pageLabel})
          </span>
        </button>
      ) : (
        <div />
      )}
      {nextStep && (
        <button
          type="button"
          onClick={() => handleTabChange(nextStep.id)}
          className="px-5 py-3 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>
            ඊළඟ කොටස: {nextStep.stepNum}. {nextStep.label} ({nextStep.pageLabel})
          </span>
          <ArrowRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );

  const activeQuizConfig =
    activeAssignmentSet === 'set1'
      ? {
          title: 'පැවරුම A · සතියේ දවස් 7, 에(시간) & ㅢ උච්චාරණය',
          subtitle: '요일, 어제/오늘/내일, කාල නිපාතය 에(시간) සහ පළමු දෙබස පරීක්ෂා කරන්න.',
          questions: CHAPTER5_ASSIGNMENT_SET_1,
        }
      : activeAssignmentSet === 'set2'
      ? {
          title: 'පැවරුම B · මාස 12 (유월/시월), දින & අතීත කාල -았/었-',
          subtitle: 'මාස කියවීම, දින සැකසීම, අතීත කාල -았/었- සහ දෙවන දෙබස පරීක්ෂාව.',
          questions: CHAPTER5_ASSIGNMENT_SET_2,
        }
      : {
          title: 'පැවරුම C · 양력/음력 සංස්කෘතිය සහ p.98–99 ශ්‍රවණ පුහුණුව',
          subtitle: 'සූර්ය/චන්ද්‍ර දින දර්ශන නීති සහ පොතේ 98–99 පිටු ආකෘති ප්‍රශ්න පුහුණුව.',
          questions: CHAPTER5_ASSIGNMENT_SET_3,
        };

  return (
    <div className="space-y-6">
      {/* Chapter 05 Top Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#C51D3A]">
              <span>2026–2027 නව විෂය නිර්දේශය</span>
              <span aria-hidden="true">·</span>
              <span>පොතේ පස්වන පාඩමේ අනුපිළිවෙළ (Pages 90–99)</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-[#092B63]">
              5. 날짜와 요일 (Dates and Days of the Week · දින සහ සතියේ දවස්)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-3xl leading-relaxed">
              පොතේ 90 පිටුවේ සිට 99 පිටුව දක්වා ඇති සැබෑ රූප රාමු, සතියේ දවස්, මාස 12, අතීත කාලය (-았/었-), දෙබස්, පැවරුම් කට්ටල 3 සහ UBT විභාග 2 පිළිවෙළට ඉගෙන ගන්න.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowTextbookPdfModal(true)}
              className="px-4 py-2.5 rounded-xl text-xs font-extrabold text-[#092B63] bg-slate-100 hover:bg-slate-200 border border-slate-200 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileText className="w-4 h-4" />
              <span>පාඩම 05 PDF පොත බලන්න</span>
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('practice_ubt')}
              className="px-4 py-2.5 rounded-xl text-xs font-extrabold text-white bg-[#092B63] hover:bg-[#164B9B] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Laptop className="w-4 h-4" />
              <span>පාඩම 05 UBT විභාග 2</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {TAB_ORDER.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            const visited = visitedTabs.includes(t.id);
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleTabChange(t.id)}
                className={`px-3 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                  active
                    ? 'bg-[#092B63] text-white border-[#092B63]'
                    : visited
                    ? 'bg-emerald-50/70 text-emerald-950 border-emerald-200 hover:bg-white hover:border-[#092B63]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white hover:border-[#092B63]'
                }`}
              >
                <span className={`tabular-nums text-[11px] ${active ? 'text-amber-300' : 'text-slate-400'}`}>
                  {t.stepNum}.
                </span>
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                <span className={`text-[10px] tabular-nums ${active ? 'text-blue-200' : 'text-slate-400'}`}>
                  ({t.pageLabel})
                </span>
                {visited && (
                  <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-emerald-300' : 'text-emerald-600'}`} />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <TeacherSectionGuide
        lesson={CHAPTER5_TEACHER_LESSONS[activeTab]}
        playingKey={playingKey}
        activeSegmentIdx={activeSegmentIdx}
        onPlaySequence={playTeacherSequence}
        onPlaySingle={playKorean}
        onStop={stopAudio}
        guideKey={`ch5_guide_${activeTab}`}
      />

      {/* STEP 01 (p.90): Cover & Lesson Objectives */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-7 bg-slate-100">
                <img
                  src="/assets/chapter5/scenes/cover_hero.jpg"
                  alt="5. 날짜와 요일 Dates and Days of the Week textbook cover scene Book p.90"
                  referrerPolicy="no-referrer"
                  className="w-full h-64 sm:h-80 lg:h-full object-cover"
                />
              </div>

              <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="text-xs font-bold text-[#C51D3A]">
                    පොතේ 90 වන පිටුව · 5. 날짜와 요일 (Dates and Days of the Week)
                  </div>

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => playKorean('4월 16일이 무슨 요일이에요?', 'ch5_p90_q')}
                      className="w-full p-3.5 rounded-xl bg-amber-50 border border-amber-200 hover:border-amber-400 text-left flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div>
                        <div className="text-sm font-black text-slate-900">4월 16일이 무슨 요일이에요?</div>
                        <div className="text-xs text-slate-600">අප්‍රේල් 16 මොන දවසද? (What day of the week is April 16?)</div>
                      </div>
                      <Volume2 className="w-4 h-4 text-[#092B63] shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => playKorean('화요일이에요.', 'ch5_p90_a')}
                      className="w-full p-3.5 rounded-xl bg-blue-50 border border-blue-200 hover:border-[#092B63] text-left flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div>
                        <div className="text-sm font-black text-[#092B63]">화요일이에요.</div>
                        <div className="text-xs text-slate-600">අඟහරුවාදා. (It is Tuesday.)</div>
                      </div>
                      <Volume2 className="w-4 h-4 text-[#092B63] shrink-0" />
                    </button>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-black text-slate-700">
                      සතියේ දවස් 7 ක්ෂණිකව අසන්න (Click any day):
                    </div>
                    <div className="grid grid-cols-7 gap-1.5">
                      {CHAPTER5_DAYS_OF_WEEK.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => playKorean(d.korean, `ch5_ov_day_${d.id}`)}
                          className={`p-2 rounded-xl border text-center cursor-pointer transition-colors ${
                            d.id === 'sun'
                              ? 'bg-red-50 border-red-200 text-red-700 hover:border-red-400'
                              : d.id === 'sat'
                              ? 'bg-blue-50 border-blue-200 text-[#092B63] hover:border-blue-400'
                              : 'bg-slate-50 border-slate-200 text-slate-900 hover:border-[#092B63]'
                          }`}
                        >
                          <div className="text-sm font-black">{d.shortKo}</div>
                          <div className="text-[10px] font-semibold mt-0.5 truncate">{d.meaningSi}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-black text-[#092B63]">학습 목표 · පාඩමේ ඉගෙනුම් අරමුණු</div>
                    <ul className="text-xs text-slate-700 space-y-1.5 leading-relaxed">
                      <li>• 날짜와 요일에 대해 묻고 답할 수 있다. (දින සහ සතියේ දවස් ගැන විමසීම හා පිළිතුරු දීම)</li>
                      <li>• 과거에 있었던 일에 대해 말할 수 있다. (අතීතයේ සිදු වූ දේවල් ගැන කතා කිරීම)</li>
                    </ul>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                    <div className="font-black text-amber-900">문법 ව්‍යාකරණ</div>
                    <div className="text-slate-700 mt-0.5">에(시간) · -았/었-</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200">
                    <div className="font-black text-[#092B63]">어휘 වචන</div>
                    <div className="text-slate-700 mt-0.5">요일 · 날짜 12개월</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                    <div className="font-black text-emerald-900">문화 සංස්කෘතිය</div>
                    <div className="text-slate-700 mt-0.5">양력과 음력</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 02 (p.91): Vocabulary 1 - Days of the Week & Time Words */}
      {activeTab === 'vocab1' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-900">
                  어휘 1 · 요일과 시간 표현 (Book Page 91)
                </h3>
                <p className="text-xs text-slate-500">
                  සතියේ දවසක් මත ක්ලික් කර නිවැරදි උච්චාරණය හා සිංහල තේරුම අසන්න.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  playKorean(
                    CHAPTER5_DAYS_OF_WEEK.map((d) => d.korean).join(', '),
                    'ch5_days_all'
                  )
                }
                className="px-4 py-2 rounded-xl bg-[#092B63] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Volume2 className="w-4 h-4" />
                <span>දවස් 7ම අසන්න</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
              {CHAPTER5_DAYS_OF_WEEK.map((day) => {
                const isSelected = selectedDay.id === day.id;
                const isPlaying = playingKey === `ch5_day_${day.id}`;
                return (
                  <button
                    key={day.id}
                    type="button"
                    onClick={() => {
                      setSelectedDay(day);
                      playKorean(day.korean, `ch5_day_${day.id}`);
                    }}
                    className={`p-3.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
                      isSelected || isPlaying
                        ? 'bg-[#092B63] text-white border-[#092B63]'
                        : day.id === 'sun'
                        ? 'bg-red-50/70 border-red-200 text-red-800 hover:border-red-400'
                        : day.id === 'sat'
                        ? 'bg-blue-50/70 border-blue-200 text-[#092B63] hover:border-[#092B63]'
                        : 'bg-slate-50 border-slate-200 text-slate-900 hover:border-[#092B63]'
                    }`}
                  >
                    <span className="text-lg font-black">{day.shortKo}</span>
                    <span className="text-sm font-black">{day.korean}</span>
                    <span
                      className={`text-[11px] font-semibold ${
                        isSelected ? 'text-amber-300' : 'text-slate-600'
                      }`}
                    >
                      {day.meaningSi}
                    </span>
                    <span
                      className={`text-[10px] ${
                        isSelected ? 'text-blue-200' : 'text-slate-500'
                      }`}
                    >
                      {day.pronSi}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-base font-black text-[#092B63]">
                  {selectedDay.korean}{' '}
                  <span className="text-xs font-semibold text-slate-600">({selectedDay.pronSi})</span>
                </div>
                <div className="text-xs font-bold text-slate-800">
                  {selectedDay.meaningSi} · {selectedDay.english}{' '}
                  {selectedDay.isWeekend ? '· 주말 (සති අන්තය)' : '· 평일 (සතියේ දිනය)'}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  playKorean(`오늘은 ${selectedDay.korean}이에요.`, 'ch5_day_selected_ex')
                }
                className="px-4 py-2 rounded-xl bg-[#092B63] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Volume2 className="w-4 h-4" />
                <span>오늘은 {selectedDay.korean}이에요.</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {CHAPTER5_TIME_WORDS_1.map((tw, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => playKorean(`${tw.korean}. ${tw.exampleKo}`, `ch5_tw_${idx}`)}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start justify-between gap-3 ${
                    playingKey === `ch5_tw_${idx}`
                      ? 'bg-blue-50 border-[#092B63]'
                      : 'bg-slate-50 border-slate-200 hover:border-[#092B63]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="text-sm font-black text-[#092B63]">
                      {tw.korean}{' '}
                      <span className="text-[11px] font-medium text-slate-500">({tw.pronSi})</span>
                    </div>
                    <div className="text-xs font-bold text-slate-800">{tw.meaningSi}</div>
                    <div className="text-[11px] text-slate-600">උදා: {tw.exampleKo}</div>
                  </div>
                  <Volume2 className="w-4 h-4 text-[#092B63] shrink-0 mt-1" />
                </button>
              ))}
            </div>

            <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-black text-amber-900">
                  TIP · 무슨 + 명사 (මොන / කුමන ... ද? · Book Page 91)
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  තෝරා ගැනීමේදී හෝ කුමන දෙයක්දැයි විමසීමේදී නාම පදයට ඉදිරියෙන් <strong>무슨</strong> යොදයි. (උදා: <strong>무슨 요일</strong>이에요? · <strong>무슨</strong> 음식 좋아해요? · <strong>무슨</strong> 일 해요?)
                </p>
              </div>
              <button
                type="button"
                onClick={() => playKorean('오늘이 무슨 요일이에요? 무슨 음식을 좋아해요?', 'ch5_tip_museun')}
                className="px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-xs font-extrabold text-amber-900 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Volume2 className="w-4 h-4" />
                <span>TIP අසන්න</span>
              </button>
            </div>
          </div>

          {/* p.91 Calendar Riddle Quiz */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="text-base font-black text-slate-900">
                연습 · 달력을 보고 빈칸에 알맞은 요일을 골라 보세요 (Book Page 91 Check)
              </h3>
              <p className="text-xs text-slate-500">
                어제 / 오늘 / 내일 සම්බන්ධතාවය අනුව නිවැරදි දවස තෝරන්න.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {CHAPTER5_P91_CALENDAR_QUIZ.map((q) => {
                const chosen = p91Selections[q.id];
                const isRight = chosen === q.answerKo;
                const itemOptions =
                  q.id === 1
                    ? ['수요일', '금요일', '토요일']
                    : q.id === 2
                    ? ['월요일', '수요일', '목요일']
                    : q.id === 3
                    ? ['목요일', '토요일', '일요일']
                    : ['월요일', '화요일', '수요일'];
                return (
                  <div
                    key={q.id}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-black text-[#092B63]">
                          {q.id}. {q.questionKo}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{q.hintSi}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => playKorean(q.questionKo, `ch5_p91_q_${q.id}`)}
                        className="p-1.5 rounded-lg bg-white border border-slate-200 text-[#092B63] cursor-pointer shrink-0"
                        aria-label={`Play question ${q.id}`}
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {itemOptions.map((opt) => {
                        const selected = chosen === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => {
                              setP91Selections((prev) => ({ ...prev, [q.id]: opt }));
                              playKorean(opt, `ch5_p91_opt_${q.id}_${opt}`);
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-extrabold border cursor-pointer ${
                              selected
                                ? opt === q.answerKo
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-[#C51D3A] text-white border-[#C51D3A]'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-[#092B63]'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {chosen && (
                      <div
                        className={`text-xs font-bold ${
                          isRight ? 'text-emerald-700' : 'text-[#C51D3A]'
                        }`}
                      >
                        {isRight ? `නිවැරදියි! ${q.fullKo}` : `වැරදියි — නිවැරදි පිළිතුර: ${q.meaningSi}`}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 03 (p.92): Grammar 1 - Time Particle 에(시간) */}
      {activeTab === 'grammar1' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                  문법 1 · කාල නිපාතය 에(시간) (Book Page 92)
                </div>
                <h3 className="text-lg font-black text-[#092B63]">
                  시간 명사 + 에 (යම් දවසක / දිනයක)
                </h3>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                  යම් ක්‍රියාවක් සිදුවන <strong>සතියේ දිනය, දිනය හෝ කාලය</strong> පෙන්වීමට කාල නාම පදය අගට <strong>에</strong> යොදයි. (උදා: 월요일<strong>에</strong>, 5월 1일<strong>에</strong>, 주말<strong>에</strong>)
                </p>
              </div>

              <div className="lg:col-span-5 p-4 rounded-xl bg-red-50 border border-red-200 space-y-2">
                <div className="text-xs font-black text-[#C51D3A]">
                  විශේෂ ව්‍යතිරේකය! ("에" නොයෙදෙන වචන 4)
                </div>
                <p className="text-xs text-slate-800 leading-relaxed">
                  <strong>어제</strong> (ඊයේ), <strong>오늘</strong> (අද), <strong>내일</strong> (හෙට), <strong>지금</strong> (දැන්) යන වචන සමඟ <strong>කිසිවිටෙක "에" නොයෙදේ!</strong>
                </p>
                <div className="text-xs font-bold text-[#092B63] pt-1">
                  • 오늘 영화를 봐요. (O) / 오늘에 (X)
                  <br />• 내일 병원에 가요. (O) / 내일에 (X)
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-black text-slate-900 mb-3">
                පොතේ 92 වන පිටුවේ සැබෑ රූප උදාහරණ 4 (Click to Listen)
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {CHAPTER5_GRAMMAR1_DRILLS.map((drill) => (
                  <button
                    key={drill.id}
                    type="button"
                    onClick={() => playKorean(drill.answerKo, `ch5_g1_drill_${drill.id}`)}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
                      playingKey === `ch5_g1_drill_${drill.id}`
                        ? 'bg-blue-50 border-[#092B63]'
                        : 'bg-slate-50 border-slate-200 hover:border-[#092B63]'
                    }`}
                  >
                    <div className="h-32 rounded-lg overflow-hidden bg-white border border-slate-200">
                      <img
                        src={drill.imageUrl}
                        alt={drill.answerKo}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="space-y-0.5">
                      <div className="text-[11px] font-bold text-[#C51D3A]">{drill.cueKo}</div>
                      <div className="text-sm font-black text-[#092B63]">{drill.answerKo}</div>
                      <div className="text-[11px] text-slate-600">{drill.meaningSi}</div>
                    </div>
                    <div className="text-[11px] font-extrabold text-[#092B63] inline-flex items-center gap-1">
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>ශබ්දය අසන්න</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Week strip practice */}
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-black text-slate-900">
                    주간 일정표 · සතියේ කාලසටහන අනුව පිළිතුරු දෙන්න (Book Page 92)
                  </h4>
                  <p className="text-xs text-slate-500">
                    සඳුදා සිට ඉරිදා දක්වා රූප බලා "요일에 뭐 해요?" ප්‍රශ්නයට පිළිතුරු පුහුණු වන්න.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowWeekAnswers((v) => !v)}
                  className="px-3.5 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-extrabold text-[#092B63] cursor-pointer"
                >
                  {showWeekAnswers ? 'පිළිතුරු සඟවන්න' : 'සියලු පිළිතුරු පෙන්වන්න'}
                </button>
              </div>

              <div className="rounded-xl overflow-hidden border border-slate-200 bg-white">
                <img
                  src="/assets/chapter5/scenes/week_strip.jpg"
                  alt="Monday to Sunday weekly activities strip Book p.92"
                  referrerPolicy="no-referrer"
                  className="w-full h-auto object-cover"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {CHAPTER5_GRAMMAR1_WEEK_QA.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      playKorean(`${item.questionKo} ${item.answerKo}`, `ch5_wkqa_${item.id}`)
                    }
                    className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all ${
                      playingKey === `ch5_wkqa_${item.id}`
                        ? 'bg-blue-50 border-[#092B63]'
                        : 'bg-white border-slate-200 hover:border-[#092B63]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-[#C51D3A]">{item.dayKo}</span>
                      <Volume2 className="w-3.5 h-3.5 text-[#092B63]" />
                    </div>
                    <div className="text-sm font-black text-slate-900 mt-1">{item.questionKo}</div>
                    {(showWeekAnswers || item.isExample) ? (
                      <div className="mt-1 space-y-0.5">
                        <div className="text-xs font-black text-[#092B63]">→ {item.answerKo}</div>
                        <div className="text-[11px] text-slate-600">{item.meaningSi}</div>
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-400 mt-1">
                        (පිළිතුර බැලීමට උඩ බොත්තම ඔබන්න හෝ ක්ලික් කර අසන්න)
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 04 (p.93): Dialogue 1 & Pronunciation */}
      {activeTab === 'dialogue1' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                  대화 1 · පළමු දෙබස (Book Page 93 · Track 48)
                </div>
                <h3 className="text-lg font-black text-slate-900">
                  칼로와 푸캄의 주말 계획 (කාලෝ සහ පුඛම්ගේ සති අන්ත සැලැස්ම)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => playDialogueSequentially(CHAPTER5_DIALOGUE_1, 'ch5_d1_full')}
                className={`px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  playingKey === 'ch5_d1_full'
                    ? 'bg-[#C51D3A] text-white'
                    : 'bg-[#092B63] text-white hover:bg-[#164B9B]'
                }`}
              >
                {playingKey === 'ch5_d1_full' ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>නවත්වන්න</span>
                  </>
                ) : (
                  <>
                    <Headphones className="w-4 h-4" />
                    <span>සම්පූර්ණ දෙබස අසන්න (Track 48)</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50">
                  <img
                    src="/assets/chapter5/scenes/dialogue1_scene.jpg"
                    alt="Carlo and Phukham weekend conversation Book p.93"
                    referrerPolicy="no-referrer"
                    className="w-full h-auto object-cover"
                  />
                </div>
              </div>

              <div className="lg:col-span-7 space-y-2.5">
                {CHAPTER5_DIALOGUE_1.map((line, idx) => {
                  const isLineActive =
                    playingKey === `ch5_d1_${idx}` ||
                    (playingKey === 'ch5_d1_full' && activeSegmentIdx === idx);
                  return (
                    <div
                      key={idx}
                      className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                        isLineActive ? 'bg-blue-50 border-[#092B63]' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-[11px] font-black text-[#C51D3A]">{line.speaker}</div>
                        <div className="text-sm sm:text-base font-black text-[#092B63]">{line.korean}</div>
                        <div className="text-[11px] text-slate-500">{line.pronSi}</div>
                        <div className="text-xs font-semibold text-slate-800">{line.meaningSi}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => playKorean(line.korean, `ch5_d1_${idx}`)}
                        className={`px-3 py-2.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0 ${
                          isLineActive
                            ? 'bg-[#092B63] text-white border-[#092B63]'
                            : 'bg-white text-[#092B63] border-slate-300 hover:border-[#092B63]'
                        }`}
                      >
                        <Volume2 className="w-4 h-4" />
                        <span>අසන්න</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-black text-[#092B63]">대답해 봐요! · පිළිතුරු දෙන්න</div>
                <button
                  type="button"
                  onClick={() => setShowD1Answers((v) => !v)}
                  className="px-3 py-1 rounded-lg bg-white border border-slate-300 text-xs font-bold text-[#092B63] cursor-pointer"
                >
                  {showD1Answers ? 'සඟවන්න' : 'පිළිතුරු පෙන්වන්න'}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                  <div className="font-bold">1. 푸캄 씨는 토요일에 뭐 해요?</div>
                  {showD1Answers && <div className="text-[#092B63] font-black pt-1">→ 한국어를 공부해요.</div>}
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                  <div className="font-bold">2. 푸캄 씨는 오늘 뭐 해요?</div>
                  {showD1Answers && <div className="text-[#092B63] font-black pt-1">→ 영화를 봐요.</div>}
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-black text-slate-900">
                  제시된 표현을 활용하여 대화해 보세요 (Book Page 93 Practice)
                </h4>
                <div className="flex items-center gap-1 p-1 bg-white rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setD1PracticeIdx(0)}
                    className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                      d1PracticeIdx === 0 ? 'bg-[#092B63] text-white' : 'text-slate-600'
                    }`}
                  >
                    운동 · 쉬다
                  </button>
                  <button
                    type="button"
                    onClick={() => setD1PracticeIdx(1)}
                    className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                      d1PracticeIdx === 1 ? 'bg-[#092B63] text-white' : 'text-slate-600'
                    }`}
                  >
                    친구를 만나다 · 영화를 보다
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-4 bg-white rounded-xl border border-slate-200 p-2">
                  <img
                    src="/assets/chapter5/scenes/dialogue1_practice.jpg"
                    alt="Weekend conversation cues Book p.93"
                    referrerPolicy="no-referrer"
                    className="w-full h-36 object-cover rounded-lg"
                  />
                </div>
                <div className="md:col-span-8 bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 text-xs sm:text-sm">
                    {d1PracticeIdx === 0 ? (
                      <>
                        <div><strong>가:</strong> 푸캄 씨, 주말에 뭐 해요?</div>
                        <div className="text-[#092B63] font-bold">
                          <strong>나:</strong> 토요일에 운동해요. 일요일에 쉬어요.
                        </div>
                      </>
                    ) : (
                      <>
                        <div><strong>가:</strong> 다라 씨, 주말에 뭐 해요?</div>
                        <div className="text-[#092B63] font-bold">
                          <strong>나:</strong> 토요일에 친구를 만나요. 일요일에 영화를 봐요.
                        </div>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      playKorean(
                        d1PracticeIdx === 0
                          ? '푸캄 씨, 주말에 뭐 해요? 토요일에 운동해요. 일요일에 쉬어요.'
                          : '다라 씨, 주말에 뭐 해요? 토요일에 친구를 만나요. 일요일에 영화를 봐요.',
                        `ch5_d1_pr_${d1PracticeIdx}`
                      )
                    }
                    className="px-4 py-2.5 rounded-xl bg-[#092B63] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>දෙබස අසන්න</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                발음 · Pronunciation (Book Page 93 · Track 49)
              </div>
              <h3 className="text-base sm:text-lg font-black text-slate-900">
                "ㅢ" සංයුක්ත ස්වරයේ විශේෂ උච්චාරණය (Non-initial [의/이] &amp; Possessive [의/에])
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {CHAPTER5_PRONUNCIATION.map((group) => (
                <div key={group.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="text-xs font-black text-[#092B63]">{group.titleSi}</div>
                  <div className="space-y-2">
                    {group.pairs.map((p, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => playKorean(p.ko, `ch5_pron_${group.id}_${idx}`)}
                        className="w-full p-2.5 rounded-lg bg-white border border-slate-200 hover:border-[#092B63] flex items-center justify-between text-xs cursor-pointer"
                      >
                        <span>
                          <strong className="text-[#092B63]">{p.ko}</strong> → {p.pronSi}{' '}
                          <span className="text-slate-500">({p.meaningSi})</span>
                        </span>
                        <Volume2 className="w-3.5 h-3.5 text-[#092B63]" />
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 05 (p.94): Vocabulary 2 - Months 12, Sino Numbers & Dates */}
      {activeTab === 'vocab2' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-900">
                  어휘 2 · 12개월 (මාස 12) සහ දින ප්‍රකාශ කිරීම (Book Page 94)
                </h3>
                <p className="text-xs text-slate-500">
                  විශේෂයෙන් <strong className="text-[#C51D3A]">6월 → 유월</strong> සහ <strong className="text-[#C51D3A]">10월 → 시월</strong> ලෙස වෙනස් වන ආකාරය ක්ලික් කර අසන්න!
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  playKorean(
                    CHAPTER5_MONTHS.map((m) => m.readKo).join(', '),
                    'ch5_months_all'
                  )
                }
                className="px-4 py-2 rounded-xl bg-[#092B63] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Volume2 className="w-4 h-4" />
                <span>මාස 12ම අසන්න</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
              {CHAPTER5_MONTHS.map((m) => {
                const isIrregular = m.month === 6 || m.month === 10;
                const isPlaying = playingKey === `ch5_m_${m.month}`;
                return (
                  <button
                    key={m.month}
                    type="button"
                    onClick={() => playKorean(m.readKo, `ch5_m_${m.month}`)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      isPlaying
                        ? 'bg-[#092B63] text-white border-[#092B63]'
                        : isIrregular
                        ? 'bg-red-50 border-red-300 text-slate-900 hover:border-[#C51D3A]'
                        : 'bg-slate-50 border-slate-200 text-slate-900 hover:border-[#092B63]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-sm font-black ${
                          isPlaying ? 'text-white' : isIrregular ? 'text-[#C51D3A]' : 'text-[#092B63]'
                        }`}
                      >
                        {m.ko} ({m.readKo})
                      </span>
                      <Volume2 className="w-3.5 h-3.5 shrink-0 opacity-80" />
                    </div>
                    <div className={`text-xs font-bold mt-0.5 ${isPlaying ? 'text-amber-300' : 'text-slate-700'}`}>
                      {m.meaningSi}
                    </div>
                    <div className={`text-[10px] mt-0.5 ${isPlaying ? 'text-blue-200' : 'text-slate-500'}`}>
                      {m.pronSi}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Sino numbers for dates */}
            <div className="space-y-2.5">
              <div className="text-xs font-black text-[#092B63]">
                දින කීමට යොදන චීන-කොරියානු සංඛ්‍යා (일 · 이 · 삼 · 사 ... 일)
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-12 gap-2">
                {CHAPTER5_SINO_NUMBERS.map((sn) => (
                  <button
                    key={sn.num}
                    type="button"
                    onClick={() => playKorean(`${sn.num}일`, `ch5_sn_${sn.num}`)}
                    className={`p-2 rounded-xl border text-center cursor-pointer transition-colors ${
                      playingKey === `ch5_sn_${sn.num}`
                        ? 'bg-[#092B63] text-white border-[#092B63]'
                        : 'bg-slate-50 border-slate-200 hover:border-[#092B63]'
                    }`}
                  >
                    <div className="text-xs font-black tabular-nums">{sn.num}일</div>
                    <div className="text-[11px] font-bold mt-0.5">{sn.ko}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Extra date words */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {CHAPTER5_DATE_WORDS.map((dw, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => playKorean(dw.korean.replace(/[·/]/g, ', '), `ch5_dw_${idx}`)}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start justify-between gap-2 ${
                    playingKey === `ch5_dw_${idx}`
                      ? 'bg-blue-50 border-[#092B63]'
                      : 'bg-slate-50 border-slate-200 hover:border-[#092B63]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="text-xs sm:text-sm font-black text-[#092B63]">{dw.korean}</div>
                    <div className="text-[11px] text-slate-500">{dw.pronSi}</div>
                    <div className="text-xs font-bold text-slate-800">{dw.meaningSi}</div>
                  </div>
                  <Volume2 className="w-4 h-4 text-[#092B63] shrink-0 mt-0.5" />
                </button>
              ))}
            </div>

            {/* Interactive Date Flashcards */}
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="text-sm font-black text-slate-900">
                연습 · පොතේ 94 පිටුවේ දින කියවීමේ කාඩ්පත් (ක්ලික් කර කියවන ආකාරය බලන්න හා අසන්න)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {CHAPTER5_P94_DATE_CARDS.map((card) => {
                  const flipped = Boolean(flippedDateIds[card.id]);
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => {
                        setFlippedDateIds((prev) => ({ ...prev, [card.id]: !prev[card.id] }));
                        playKorean(card.readingKo, `ch5_p94_card_${card.id}`);
                      }}
                      className={`p-4 rounded-xl border text-center cursor-pointer transition-all space-y-1.5 ${
                        flipped
                          ? 'bg-[#092B63] text-white border-[#092B63]'
                          : 'bg-white text-slate-900 border-slate-200 hover:border-[#092B63]'
                      }`}
                    >
                      <div className="text-lg font-black tabular-nums">{card.labelKo}</div>
                      {flipped ? (
                        <>
                          <div className="text-sm font-black text-amber-300">{card.readingKo}</div>
                          <div className="text-[11px] text-blue-100">
                            {card.pronSi} · {card.meaningSi}
                          </div>
                        </>
                      ) : (
                        <div className="text-[11px] text-slate-500">ක්ලික් කර කියවන විදිහ බලන්න</div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 06 (p.95): Grammar 2 - Past Tense -았/었- */}
      {activeTab === 'grammar2' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                문법 2 · අතීත කාලය -았/었- (Book Page 95)
              </div>
              <h3 className="text-lg font-black text-[#092B63]">
                동사/형용사 + -았어요 / -었어요 / -했어요 (සිදු වී අවසන් ක්‍රියා)
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-1">
                <div className="font-black text-amber-900">1. ㅏ / ㅗ ස්වර → -았어요</div>
                <div className="text-slate-700 leading-relaxed">
                  가다 → <strong>갔어요</strong> · 오다 → <strong>왔어요</strong> · 보다 → <strong>봤어요</strong> · 만나다 → <strong>만났어요</strong>
                </div>
              </div>
              <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 space-y-1">
                <div className="font-black text-[#092B63]">2. වෙනත් ස්වර → -었어요</div>
                <div className="text-slate-700 leading-relaxed">
                  먹다 → <strong>먹었어요</strong> · 읽다 → <strong>읽었어요</strong> · 마시다 → <strong>마셨어요</strong> (ㅣ+었→ㅕ)
                </div>
              </div>
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
                <div className="font-black text-emerald-900">3. 하다 ක්‍රියා → -했어요</div>
                <div className="text-slate-700 leading-relaxed">
                  일하다 → <strong>일했어요</strong> · 공부하다 → <strong>공부했어요</strong> · 운동하다 → <strong>운동했어요</strong>
                </div>
              </div>
            </div>

            {/* Interactive Past-Tense Builder */}
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-black text-slate-900">
                  අතීත කාල වරනැඟීමේ සජීවී පුවරුව (Interactive -았/었- Conjugator)
                </div>
                <span className="text-xs font-bold text-[#C51D3A]">{activePastVerb.ruleType}</span>
              </div>

              <div className="flex flex-wrap gap-2">
                {PAST_TENSE_BUILDER_VERBS.map((v, idx) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setPastBuilderIdx(idx);
                      playKorean(`${v.dict}, ${v.result}`, `ch5_past_btn_${v.id}`);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border cursor-pointer transition-colors ${
                      pastBuilderIdx === idx
                        ? 'bg-[#092B63] text-white border-[#092B63]'
                        : 'bg-white text-slate-800 border-slate-200 hover:border-[#092B63]'
                    }`}
                  >
                    {v.dict} ({v.meaningSi})
                  </button>
                ))}
              </div>

              <div className="p-4 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="text-base sm:text-lg font-black text-[#092B63]">
                    {activePastVerb.stem} + {activePastVerb.suffix} →{' '}
                    <span className="text-[#C51D3A]">{activePastVerb.result}</span>
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-slate-800">
                    {activePastVerb.sentenceKo}{' '}
                    <span className="font-normal text-slate-600">({activePastVerb.sentenceSi})</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => playKorean(activePastVerb.sentenceKo, `ch5_past_ex_${activePastVerb.id}`)}
                  className="px-4 py-2.5 rounded-xl bg-[#092B63] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>වාක්‍යය අසන්න</span>
                </button>
              </div>
            </div>

            {/* 4 Illustrated Past Tense Cards */}
            <div>
              <h4 className="text-sm font-black text-slate-900 mb-3">
                පොතේ 95 වන පිටුවේ අතීත කාල රූප උදාහරණ 4 (Click to Listen)
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {CHAPTER5_PAST_DRILLS.map((drill) => (
                  <button
                    key={drill.id}
                    type="button"
                    onClick={() => playKorean(drill.answerKo, `ch5_g2_drill_${drill.id}`)}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
                      playingKey === `ch5_g2_drill_${drill.id}`
                        ? 'bg-blue-50 border-[#092B63]'
                        : 'bg-slate-50 border-slate-200 hover:border-[#092B63]'
                    }`}
                  >
                    <div className="h-32 rounded-lg overflow-hidden bg-white border border-slate-200">
                      <img
                        src={drill.imageUrl}
                        alt={drill.answerKo}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="space-y-0.5">
                      <div className="text-[11px] font-bold text-[#C51D3A]">
                        {drill.prefixKo} · {drill.cueKo}
                      </div>
                      <div className="text-sm font-black text-[#092B63]">{drill.answerKo}</div>
                      <div className="text-[11px] text-slate-600">{drill.meaningSi}</div>
                    </div>
                    <div className="text-[11px] font-extrabold text-[#092B63] inline-flex items-center gap-1">
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>ශබ්දය අසන්න</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* May Calendar Past Activity Quiz */}
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-black text-slate-900">
                    5월 달력 · මැයි මාසයේ දින දර්ශනය බලා "뭐 했어요?" ප්‍රශ්නවලට පිළිතුරු දෙන්න (p.95)
                  </h4>
                  <p className="text-xs text-slate-500">
                    දින දර්ශනයේ ඇති රූප අනුව අතීත කාලයෙන් පිළිතුරු දෙන ආකාරය අසන්න.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMayAnswers((v) => !v)}
                  className="px-3.5 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-extrabold text-[#092B63] cursor-pointer"
                >
                  {showMayAnswers ? 'පිළිතුරු සඟවන්න' : 'පිළිතුරු පෙන්වන්න'}
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                <div className="lg:col-span-6 rounded-xl overflow-hidden border border-slate-200 bg-white">
                  <img
                    src="/assets/chapter5/scenes/may_calendar_quiz.jpg"
                    alt="May calendar past activities Book p.95"
                    referrerPolicy="no-referrer"
                    className="w-full h-auto object-cover"
                  />
                </div>
                <div className="lg:col-span-6 space-y-2.5">
                  {CHAPTER5_MAY_CALENDAR_QA.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        playKorean(`${item.questionKo} ${item.answerKo}`, `ch5_may_qa_${item.id}`)
                      }
                      className={`w-full p-3 rounded-xl border text-left cursor-pointer transition-all flex items-center justify-between gap-3 ${
                        playingKey === `ch5_may_qa_${item.id}`
                          ? 'bg-blue-50 border-[#092B63]'
                          : 'bg-white border-slate-200 hover:border-[#092B63]'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="text-xs sm:text-sm font-black text-slate-900">{item.questionKo}</div>
                        {(showMayAnswers || item.isExample) ? (
                          <div className="text-xs font-bold text-[#092B63]">
                            → {item.answerKo}{' '}
                            <span className="font-normal text-slate-600">({item.meaningSi})</span>
                          </div>
                        ) : (
                          <div className="text-[11px] text-slate-400">ක්ලික් කර ශබ්දය අසන්න</div>
                        )}
                      </div>
                      <Volume2 className="w-4 h-4 text-[#092B63] shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 07 (p.96): Dialogue 2 & Useful Expression */}
      {activeTab === 'dialogue2' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                  대화 2 · දෙවන දෙබස (Book Page 96 · Track 50)
                </div>
                <h3 className="text-lg font-black text-slate-900">
                  생일과 지난 일 이야기 (පුඔං සහ දාරාගේ උපන්දින කතාබහ)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => playDialogueSequentially(CHAPTER5_DIALOGUE_2, 'ch5_d2_full')}
                className={`px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  playingKey === 'ch5_d2_full'
                    ? 'bg-[#C51D3A] text-white'
                    : 'bg-[#092B63] text-white hover:bg-[#164B9B]'
                }`}
              >
                {playingKey === 'ch5_d2_full' ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>නවත්වන්න</span>
                  </>
                ) : (
                  <>
                    <Headphones className="w-4 h-4" />
                    <span>සම්පූර්ණ දෙබස අසන්න (Track 50)</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50">
                  <img
                    src="/assets/chapter5/scenes/dialogue2_scene.jpg"
                    alt="Phuong and Dara birthday conversation Book p.96"
                    referrerPolicy="no-referrer"
                    className="w-full h-auto object-cover"
                  />
                </div>
              </div>

              <div className="lg:col-span-7 space-y-2.5">
                {CHAPTER5_DIALOGUE_2.map((line, idx) => {
                  const isLineActive =
                    playingKey === `ch5_d2_${idx}` ||
                    (playingKey === 'ch5_d2_full' && activeSegmentIdx === idx);
                  return (
                    <div
                      key={idx}
                      className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                        isLineActive ? 'bg-blue-50 border-[#092B63]' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-[11px] font-black text-[#C51D3A]">{line.speaker}</div>
                        <div className="text-sm sm:text-base font-black text-[#092B63]">{line.korean}</div>
                        <div className="text-[11px] text-slate-500">{line.pronSi}</div>
                        <div className="text-xs font-semibold text-slate-800">{line.meaningSi}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => playKorean(line.korean, `ch5_d2_${idx}`)}
                        className={`px-3 py-2.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0 ${
                          isLineActive
                            ? 'bg-[#092B63] text-white border-[#092B63]'
                            : 'bg-white text-[#092B63] border-slate-300 hover:border-[#092B63]'
                        }`}
                      >
                        <Volume2 className="w-4 h-4" />
                        <span>අසන්න</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-black text-[#092B63]">대답해 봐요! · පිළිතුරු දෙන්න</div>
                <button
                  type="button"
                  onClick={() => setShowD2Answers((v) => !v)}
                  className="px-3 py-1 rounded-lg bg-white border border-slate-300 text-xs font-bold text-[#092B63] cursor-pointer"
                >
                  {showD2Answers ? 'සඟවන්න' : 'පිළිතුරු පෙන්වන්න'}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                  <div className="font-bold">1. 다라 씨 생일이 언제예요?</div>
                  {showD2Answers && <div className="text-[#092B63] font-black pt-1">→ 5월 20일이에요.</div>}
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                  <div className="font-bold">2. 다라 씨는 생일에 뭐 했어요?</div>
                  {showD2Answers && <div className="text-[#092B63] font-black pt-1">→ 친구하고 케이크를 먹었어요.</div>}
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-black text-slate-900">
                  제시된 표현을 활용하여 대화해 보세요 (Book Page 96 Practice)
                </h4>
                <div className="flex items-center gap-1 p-1 bg-white rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setD2PracticeIdx(0)}
                    className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                      d2PracticeIdx === 0 ? 'bg-[#092B63] text-white' : 'text-slate-600'
                    }`}
                  >
                    10월 1일 · 미역국
                  </button>
                  <button
                    type="button"
                    onClick={() => setD2PracticeIdx(1)}
                    className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                      d2PracticeIdx === 1 ? 'bg-[#092B63] text-white' : 'text-slate-600'
                    }`}
                  >
                    8월 25일 · 한국어 공부
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-4 bg-white rounded-xl border border-slate-200 p-2">
                  <img
                    src="/assets/chapter5/scenes/seaweed_soup.jpg"
                    alt="Korean birthday seaweed soup miyeokguk Book p.96"
                    referrerPolicy="no-referrer"
                    className="w-full h-36 object-cover rounded-lg"
                  />
                </div>
                <div className="md:col-span-8 bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 text-xs sm:text-sm">
                    {d2PracticeIdx === 0 ? (
                      <>
                        <div><strong>가:</strong> 생일이 언제예요? · <strong>나:</strong> 10월 1일(시월 일일)이에요.</div>
                        <div className="text-[#092B63] font-bold">
                          <strong>가:</strong> 생일에 뭐 했어요? · <strong>나:</strong> 미역국을 먹었어요.
                        </div>
                      </>
                    ) : (
                      <>
                        <div><strong>가:</strong> 언제 한국에 왔어요? · <strong>나:</strong> 8월 25일에 왔어요.</div>
                        <div className="text-[#092B63] font-bold">
                          <strong>가:</strong> 어제 뭐 했어요? · <strong>나:</strong> 도서관에서 한국어를 공부했어요.
                        </div>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      playKorean(
                        d2PracticeIdx === 0
                          ? '생일이 언제예요? 시월 일일이에요. 생일에 뭐 했어요? 미역국을 먹었어요.'
                          : '언제 한국에 왔어요? 팔월 이십오일에 왔어요. 어제 뭐 했어요? 도서관에서 한국어를 공부했어요.',
                        `ch5_d2_pr_${d2PracticeIdx}`
                      )
                    }
                    className="px-4 py-2.5 rounded-xl bg-[#092B63] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>දෙබස අසන්න</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#092B63]">
                유용한 표현 · Useful Expression (Book Page 96 · Track 51)
              </div>
              <div className="text-xl font-black text-[#092B63]">뭐 드시겠어요?</div>
              <p className="text-xs text-slate-700 leading-relaxed max-w-2xl">
                ආපනශාලාවකදී පාරිභෝගිකයාගෙන් "මොනවද ආහාරයට ගන්නේ / කැමති?" යැයි ගෞරවයෙන් විමසන විට භාවිතා කරයි.
                <br />
                <strong>가:</strong> 손님, 뭐 드시겠어요? · <strong>나:</strong> 비빔밥 주세요.
              </p>
            </div>
            <button
              type="button"
              onClick={() => playKorean('손님, 뭐 드시겠어요? 비빔밥 주세요.', 'ch5_t51')}
              className="px-4 py-2.5 rounded-xl bg-[#092B63] text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer shrink-0"
            >
              <Volume2 className="w-4 h-4" />
              <span>Track 51 අසන්න</span>
            </button>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 08 (p.97): Culture - Solar & Lunar Calendar */}
      {activeTab === 'culture' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                문화와 정보 · Book Page 97
              </div>
              <h3 className="text-lg font-black text-slate-900">
                양력과 음력 (සූර්ය දින දර්ශනය සහ චන්ද්‍ර දින දර්ශනය)
              </h3>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                <img
                  src="/assets/chapter5/culture/solar_lunar_cal.jpg"
                  alt="Korean February calendar showing Solar and Lunar dates Book p.97"
                  referrerPolicy="no-referrer"
                  className="w-full h-auto object-cover"
                />
              </div>

              <div className="lg:col-span-7 space-y-4">
                {CHAPTER5_CULTURE_ITEMS.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-1">
                      <div className="text-sm font-black text-[#092B63]">{item.titleKo}</div>
                      <div className="text-xs font-bold text-[#C51D3A]">{item.titleSi}</div>
                      <p className="text-xs text-slate-700 leading-relaxed">{item.bodySi}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => playKorean(item.audioKo, `ch5_cult_${item.id}`)}
                      className="text-xs font-extrabold text-[#092B63] inline-flex items-center gap-1.5 cursor-pointer self-start"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>කොරියානු විස්තරය අසන්න</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-3">
            <h4 className="text-sm sm:text-base font-black text-[#092B63]">
              확인해요 · ස්වයං ඇගයීම (Self Assessment · Book Page 97)
            </h4>
            <div className="space-y-2">
              {[
                {
                  ko: '날짜와 요일에 대해 묻고 답할 수 있다.',
                  si: 'දින, මාස සහ සතියේ දවස් පිළිබඳ විමසීමට හා පිළිතුරු දීමට හැකිය.',
                },
                {
                  ko: '과거에 있었던 일에 대해 말할 수 있다.',
                  si: 'අතීත කාල -았/었- භාවිතයෙන් අතීතයේ සිදු වූ දේවල් පැවසීමට හැකිය.',
                },
                {
                  ko: '한국의 양력과 음력 문화를 이해하고 구별할 수 있다.',
                  si: 'කොරියානු කැලැන්ඩරයේ 양력 (සූර්ය) හා 음력 (චන්ද්‍ර) වෙනස හඳුනා ගැනීමට හැකිය.',
                },
              ].map((item, idx) => (
                <label
                  key={idx}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3 cursor-pointer hover:border-[#092B63]"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(selfChecks[idx])}
                    onChange={(e) => setSelfChecks((prev) => ({ ...prev, [idx]: e.target.checked }))}
                    className="w-4 h-4 accent-[#092B63]"
                  />
                  <div className="text-xs">
                    <span className="font-black text-[#092B63]">{item.ko}</span>{' '}
                    <span className="text-slate-600">({item.si})</span>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 09 (p.98–99): 2 UBT Exams + 3 Assignments */}
      {activeTab === 'practice_ubt' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                EPS-TOPIK Reading &amp; Listening (Book p.98–99 Model)
              </div>
              <h3 className="text-lg sm:text-xl font-black text-slate-900">
                පස්වන පාඩමට අදාළ UBT විභාග 2 (ප්‍රශ්න 20 බැගින් · සැබෑ පොතේ රූප සමඟ)
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                5. 날짜와 요일 පාඩමේ පොතෙන් ලබාගත් සැබෑ රූප රාමු සහ දින දර්ශන සමඟ Reading 10 + Listening 10 බැගින් සැකසූ UBT විභාග පත්‍ර 2 මෙතැනින් අරඹන්න.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {CHAPTER5_UBT_EXAMS.map((ex, idx) => (
                <div
                  key={ex.id}
                  className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-[#C51D3A]">
                      <span>Chapter 05 UBT Mock 0{idx + 1}</span>
                      <span className="text-slate-500 tabular-nums">
                        ප්‍රශ්න {ex.questions.length} · මිනිත්තු {ex.durationMinutes}
                      </span>
                    </div>
                    <h4 className="text-base font-black text-[#092B63] leading-snug">{ex.sinhalaTitle}</h4>
                    <p className="text-xs text-slate-600 leading-relaxed">{ex.description}</p>
                    <div className="flex items-center gap-4 pt-1 text-xs font-bold text-slate-700 tabular-nums">
                      <span>Reading: 10</span>
                      <span aria-hidden="true">·</span>
                      <span>Listening: 10</span>
                      <span aria-hidden="true">·</span>
                      <span>ලකුණු: {ex.totalMarks}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleLaunchUbtExam(ex.id)}
                    className="w-full py-3 px-4 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>UBT විභාගය අරඹන්න (Start 20 Qs)</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
            <div>
              <h3 className="text-base font-black text-slate-900">
                පස්වන පාඩමේ පැවරුම් කට්ටල 3 (Chapter 05 Assignments)
              </h3>
              <p className="text-xs text-slate-600">
                පහත පැවරුම් 3ම සම්පූර්ණ කර ඔබේ මුළු ලකුණු ඉහළ නංවා ගන්න.
                {typeof bestAssignmentScore === 'number' && bestAssignmentScore > 0
                  ? ` (හොඳම මුළු ලකුණු: ${bestAssignmentScore}/24)`
                  : ''}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  { id: 'set1' as const, label: 'පැවරුම A · 요일 & 에(시간)', count: CHAPTER5_ASSIGNMENT_SET_1.length },
                  { id: 'set2' as const, label: 'පැවරුම B · මාස 12 & -았/었-', count: CHAPTER5_ASSIGNMENT_SET_2.length },
                  { id: 'set3' as const, label: 'පැවරුම C · 양력/음력 & ශ්‍රවණ', count: CHAPTER5_ASSIGNMENT_SET_3.length },
                ] as const
              ).map((s) => {
                const active = activeAssignmentSet === s.id;
                const sc = assignmentSetScores[s.id] || 0;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveAssignmentSet(s.id)}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-[#092B63] text-white border-[#092B63]'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-white'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-black">{s.label}</div>
                      <div
                        className={`text-[11px] mt-0.5 tabular-nums ${
                          active ? 'text-blue-100' : 'text-slate-500'
                        }`}
                      >
                        ප්‍රශ්න {s.count} · ලකුණු: {sc}/{s.count}
                      </div>
                    </div>
                    {(completedSets.includes(s.id) || sc > 0) && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <BeginnerAssignmentRunner
            titleSi={activeQuizConfig.title}
            subtitleSi={activeQuizConfig.subtitle}
            questions={activeQuizConfig.questions}
            bestScore={assignmentSetScores[activeAssignmentSet]}
            totalQuestionsCount={activeQuizConfig.questions.length}
            onComplete={(correctCount) => handleSaveSubAssignment(activeAssignmentSet, correctCount)}
          />

          {renderStepFooterNav()}
        </div>
      )}

      {showTextbookPdfModal && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center">
              <Loader2 className="w-8 h-8 text-white animate-spin" />
            </div>
          }
        >
          <PdfViewerModal
            title="New Syllabus 05 · 5. 날짜와 요일 (Pages 90–99)"
            rawPdfUrl={CHAPTER5_TEXTBOOK_PDF_URL}
            downloadUrl={null}
            onClose={() => setShowTextbookPdfModal(false)}
          />
        </Suspense>
      )}
    </div>
  );
};
