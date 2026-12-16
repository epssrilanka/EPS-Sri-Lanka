import React, { Suspense, useEffect, useState } from 'react';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { useApp } from '../../context/AppContext';
import {
  CHAPTER2_ASSIGNMENT_SET_1,
  CHAPTER2_ASSIGNMENT_SET_2,
  CHAPTER2_ASSIGNMENT_SET_3,
  CHAPTER2_CULTURE_TIPS,
  CHAPTER2_DAILY_ITEMS,
  CHAPTER2_DEMONSTRATIVES,
  CHAPTER2_DIALOGUE_1,
  CHAPTER2_DIALOGUE_2,
  CHAPTER2_GRAMMAR1_DRILLS,
  CHAPTER2_GRAMMAR2_PICTURES,
  CHAPTER2_GRAMMAR2_SENTENCES,
  CHAPTER2_OFFICE_SUPPLIES,
  CHAPTER2_P61_MATCH_ITEMS,
  CHAPTER2_P64_DRILLS,
  CHAPTER2_PRONUNCIATION,
  CHAPTER2_TEACHER_LESSONS,
  CHAPTER2_TEXTBOOK_PDF_URL,
  type Chapter2VocabItem,
} from '../../data/beginnerCourse/chapter2DailyItemsData';
import { CHAPTER2_UBT_EXAMS } from '../../data/chapter2To4UbtExams';
import { BeginnerAssignmentRunner } from './BeginnerAssignmentRunner';
import { TeacherSectionGuide } from './TeacherSectionGuide';
import { useKoreanAudio, type TeacherAudioSegment } from './useKoreanAudio';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  FileText,
  Headphones,
  Laptop,
  Loader2,
  MessageSquare,
  ShoppingBag,
  Square,
  Volume2,
} from 'lucide-react';

const PdfViewerModal = lazyWithRetry(
  () => import('../PdfViewerModal').then((m) => ({ default: m.PdfViewerModal })),
  'PdfViewerModal'
);

interface Chapter2DailyItemsLabProps {
  bestAssignmentScore?: number;
  onSaveAssignmentScore: (score: number, total: number) => void;
  visitedTabs?: string[];
  completedSets?: string[];
  savedSetScores?: Record<string, number>;
  onVisitTab?: (tabId: string) => void;
  onCompleteAssignmentSet?: (setKey: 'set1' | 'set2' | 'set3', score: number) => void;
}

type Chapter2Tab =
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
  id: Chapter2Tab;
  stepNum: string;
  pageLabel: string;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'overview', stepNum: '01', pageLabel: 'p.60', label: 'හැඳින්වීම', icon: BookOpen },
  { id: 'vocab1', stepNum: '02', pageLabel: 'p.61', label: '어휘 1 · කාර්යාල භාණ්ඩ', icon: Briefcase },
  { id: 'grammar1', stepNum: '03', pageLabel: 'p.62', label: '문법 1 · 이에요/예요', icon: MessageSquare },
  { id: 'dialogue1', stepNum: '04', pageLabel: 'p.63', label: '대화 1 & 발음', icon: Headphones },
  { id: 'vocab2', stepNum: '05', pageLabel: 'p.64', label: '어휘 2 · දෛනික භාණ්ඩ', icon: ShoppingBag },
  { id: 'grammar2', stepNum: '06', pageLabel: 'p.65', label: '문법 2 · 이/가 아니에요', icon: BookOpen },
  { id: 'dialogue2', stepNum: '07', pageLabel: 'p.66', label: '대화 2 & 표현', icon: Headphones },
  { id: 'culture', stepNum: '08', pageLabel: 'p.67', label: '문화 · සාප්පු සවාරි උපදෙස්', icon: ShoppingBag },
  { id: 'practice_ubt', stepNum: '09', pageLabel: 'p.68–69', label: 'පැවරුම් & UBT විභාග 2', icon: Laptop },
];

export const Chapter2DailyItemsLab: React.FC<Chapter2DailyItemsLabProps> = ({
  bestAssignmentScore,
  onSaveAssignmentScore,
  visitedTabs = [],
  completedSets = [],
  savedSetScores,
  onVisitTab,
  onCompleteAssignmentSet,
}) => {
  const { setActiveExamId, setActiveView } = useApp();
  const [activeTab, setActiveTab] = useState<Chapter2Tab>('overview');
  const [selectedOfficeItem, setSelectedOfficeItem] = useState<Chapter2VocabItem>(
    CHAPTER2_OFFICE_SUPPLIES[0]
  );
  const [selectedDailyItem, setSelectedDailyItem] = useState<Chapter2VocabItem>(
    CHAPTER2_DAILY_ITEMS[2]
  );
  const [p61SelectedId, setP61SelectedId] = useState<string | null>(null);
  const [p61MatchedIds, setP61MatchedIds] = useState<string[]>([]);
  const [builderDemoIdx, setBuilderDemoIdx] = useState(0);
  const [builderItemIdx, setBuilderItemIdx] = useState(9);
  const [g2Choices, setG2Choices] = useState<Record<number, '이 아니에요' | '가 아니에요'>>({});
  const [showD1Answers, setShowD1Answers] = useState(false);
  const [showD2Answers, setShowD2Answers] = useState(false);
  const [d1PracticeIdx, setD1PracticeIdx] = useState<0 | 1>(0);
  const [d2PracticeIdx, setD2PracticeIdx] = useState<0 | 1>(0);
  const [selfChecks, setSelfChecks] = useState<Record<number, boolean>>({ 0: false, 1: false, 2: false });
  const [activeAssignmentSet, setActiveAssignmentSet] = useState<AssignmentSetKey>('set1');
  const [assignmentSetScores, setAssignmentSetScores] = useState<Record<AssignmentSetKey, number>>({
    set1: Number(savedSetScores?.set1 ?? 0),
    set2: Number(savedSetScores?.set2 ?? 0),
    set3: Number(savedSetScores?.set3 ?? 0),
  });
  const [showTextbookPdfModal, setShowTextbookPdfModal] = useState(false);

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

  const { playingKey, activeSegmentIdx, playKorean, playTeacherSequence, stopAudio } = useKoreanAudio();

  const currentStepIdx = TAB_ORDER.findIndex((t) => t.id === activeTab);
  const prevStep = currentStepIdx > 0 ? TAB_ORDER[currentStepIdx - 1] : null;
  const nextStep = currentStepIdx < TAB_ORDER.length - 1 ? TAB_ORDER[currentStepIdx + 1] : null;

  const handleTabChange = (next: Chapter2Tab) => {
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
      CHAPTER2_ASSIGNMENT_SET_1.length +
      CHAPTER2_ASSIGNMENT_SET_2.length +
      CHAPTER2_ASSIGNMENT_SET_3.length;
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

  const demoPrefixes = ['이건', '그건', '저건'];
  const builtObj = CHAPTER2_OFFICE_SUPPLIES[builderItemIdx] || CHAPTER2_OFFICE_SUPPLIES[9];
  const cleanNoun = builtObj.korean.split('/')[0].trim();
  const builtCopula = builtObj.hasBatcheem ? '이에요.' : '예요.';
  const builtDialogKo = `${demoPrefixes[builderDemoIdx]} 뭐예요? ${cleanNoun}${builtCopula}`;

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
          title: 'පැවරුම A · කාර්යාල භාණ්ඩ, 지시어 & 이에요/예요',
          subtitle: 'දෙවන පාඩමේ 사무실 물건, 이것/그것/저것 සහ 이에요/예요 ව්‍යාකරණ පරීක්ෂාව.',
          questions: CHAPTER2_ASSIGNMENT_SET_1,
        }
      : activeAssignmentSet === 'set2'
      ? {
          title: 'පැවරුම B · දෛනික භාණ්ඩ 12, 이/가 아니에요 & 소유격 의',
          subtitle: '생활용품, නැත යන ව්‍යාකරණය සහ දෙවන දෙබස පරීක්ෂා කරන්න.',
          questions: CHAPTER2_ASSIGNMENT_SET_2,
        }
      : {
          title: 'පැවරුම C · කොරියාවේ සාප්පු උපදෙස් සහ ශ්‍රවණ පුහුණුව',
          subtitle: '마트/당근 වෙළඳාම සහ 68–69 පිටු ආකෘති ප්‍රශ්න පුහුණුව.',
          questions: CHAPTER2_ASSIGNMENT_SET_3,
        };

  return (
    <div className="space-y-6">
      {/* Chapter 02 Top Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#C51D3A]">
              <span>2026–2027 නව විෂය නිර්දේශය</span>
              <span aria-hidden="true">·</span>
              <span>පොතේ දෙවන පාඩමේ අනුපිළිවෙළ (Pages 60–69)</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-[#092B63]">
              2. 생활용품 (Daily Necessities · දෛනික අවශ්‍ය ද්‍රව්‍ය)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-3xl leading-relaxed">
              පොතේ 60 පිටුවේ සිට 69 පිටුව දක්වා ඇති සැබෑ රූප රාමු, දෙබස්, උච්චාරණය, ව්‍යාකරණ, පැවරුම් කට්ටල 3 සහ UBT විභාග 2 පිළිවෙළට ඉගෙන ගන්න.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowTextbookPdfModal(true)}
              className="px-4 py-2.5 rounded-xl text-xs font-extrabold text-[#092B63] bg-slate-100 hover:bg-slate-200 border border-slate-200 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-4 h-4" />
              <span>පාඩම 02 PDF පොත බලන්න</span>
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('practice_ubt')}
              className="px-4 py-2.5 rounded-xl text-xs font-extrabold text-white bg-[#092B63] hover:bg-[#164B9B] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Laptop className="w-4 h-4" />
              <span>පාඩම 02 UBT විභාග 2</span>
            </button>
          </div>
        </div>

        {/* 9 Sequential Steps */}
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
        lesson={CHAPTER2_TEACHER_LESSONS[activeTab]}
        playingKey={playingKey}
        activeSegmentIdx={activeSegmentIdx}
        onPlaySequence={playTeacherSequence}
        onPlaySingle={playKorean}
        onStop={stopAudio}
        guideKey={`ch2_guide_${activeTab}`}
      />

      {/* STEP 01 (p.60): Cover Photo, Bubbles & Learning Objectives */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-7 bg-slate-100">
                <img
                  src="/assets/chapter2/scenes/cover_hero.jpg"
                  alt="2. 생활용품 Daily Necessities textbook cover scene"
                  referrerPolicy="no-referrer"
                  className="w-full h-64 sm:h-80 lg:h-full object-cover"
                />
              </div>

              <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="text-xs font-bold text-[#C51D3A]">
                    පොතේ 60 වන පිටුව · 2. 생활용품 (Daily Necessities)
                  </div>

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => playKorean('이건 뭐예요?', 'ch2_p60_q')}
                      className="w-full p-3.5 rounded-xl bg-amber-50 border border-amber-200 hover:border-amber-400 text-left flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div>
                        <div className="text-sm font-black text-slate-900">이건 뭐예요?</div>
                        <div className="text-xs text-slate-600">මේක මොකක්ද? (What is this?)</div>
                      </div>
                      <Volume2 className="w-4 h-4 text-[#092B63] shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => playKorean('시계예요.', 'ch2_p60_a')}
                      className="w-full p-3.5 rounded-xl bg-blue-50 border border-blue-200 hover:border-[#092B63] text-left flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div>
                        <div className="text-sm font-black text-[#092B63]">시계예요.</div>
                        <div className="text-xs text-slate-600">ඔරලෝසුවක්. (It is a clock.)</div>
                      </div>
                      <Volume2 className="w-4 h-4 text-[#092B63] shrink-0" />
                    </button>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-black text-[#092B63]">
                      학습 목표 · පාඩමේ ඉගෙනුම් අරමුණු
                    </div>
                    <ul className="text-xs text-slate-700 space-y-1.5 leading-relaxed">
                      <li>• 물건의 이름을 묻고 대답할 수 있다. (භාණ්ඩවල නම් විමසීම හා පිළිතුරු දීම)</li>
                      <li>• 지시어로 묻고 대답할 수 있다. (නිර්දේශන සර්වනාමවලින් ප්‍රශ්න ඇසීම හා පිළිතුරු දීම)</li>
                    </ul>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                    <div className="font-black text-amber-900">문법 ව්‍යාකරණ</div>
                    <div className="text-slate-700 mt-0.5">이에요/예요 · 이/가 아니에요</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200">
                    <div className="font-black text-[#092B63]">어휘 වචන</div>
                    <div className="text-slate-700 mt-0.5">사무실 물건 11 · 생활용품 12</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                    <div className="font-black text-emerald-900">문화 සංස්කෘතිය</div>
                    <div className="text-slate-700 mt-0.5">생필품 알뜰 구입 팁</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 02 (p.61): Vocabulary 1 - Demonstratives, Office Desk Scene, 11 Words & Matching */}
      {activeTab === 'vocab1' && (
        <div className="space-y-6">
          {/* Demonstratives with Real Textbook Crops */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                지시어 · Book Page 61 Demonstratives
              </div>
              <h3 className="text-base sm:text-lg font-black text-slate-900">
                이것 · 저것 · 그것 · 무엇/뭐 (මෙය, අරක, ඕක, කුමක්ද)
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {CHAPTER2_DEMONSTRATIVES.map((d) => {
                const active = playingKey === `ch2_demo_${d.id}`;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => playKorean(d.korean, `ch2_demo_${d.id}`)}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-2.5 ${
                      active ? 'bg-blue-50 border-[#092B63]' : 'bg-slate-50 border-slate-200 hover:bg-white'
                    }`}
                  >
                    <div className="w-full h-32 rounded-lg bg-white border border-slate-200 overflow-hidden flex items-center justify-center">
                      <img
                        src={d.imageUrl}
                        alt={d.korean}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-base font-black text-[#092B63]">{d.korean}</span>
                        <Volume2 className={`w-4 h-4 ${active ? 'text-[#C51D3A]' : 'text-[#092B63]'}`} />
                      </div>
                      <div className="text-xs font-bold text-slate-800">{d.meaningSi}</div>
                      <div className="text-[11px] text-slate-500">
                        {d.pronSi} · {d.english}
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed pt-0.5">{d.ruleSi}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Office Supplies Desk Scene + 11 Items */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  어휘 1 · 사무실 물건 කාර්යාල භාණ්ඩ 11 (Book Page 61)
                </h3>
                <p className="text-xs text-slate-500">
                  පොතේ 61 පිටුවේ අංක 1 සිට 11 දක්වා දැක්වෙන රූප රාමුව බලමින් වචන ක්ලික් කර අසන්න.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
                <img
                  src="/assets/chapter2/scenes/vocab1_desk.jpg"
                  alt="Office supplies numbered illustration Book Page 61"
                  referrerPolicy="no-referrer"
                  className="w-full h-auto object-contain"
                />
              </div>

              <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200 flex items-center justify-between gap-3">
                <div>
                  <div className="text-lg font-black text-[#092B63]">
                    {selectedOfficeItem.num}. {selectedOfficeItem.korean}{' '}
                    <span className="text-xs font-semibold text-slate-600">
                      ({selectedOfficeItem.pronSi})
                    </span>
                  </div>
                  <div className="text-xs font-bold text-slate-800">
                    {selectedOfficeItem.meaningSi} · {selectedOfficeItem.english}
                  </div>
                  <div className="text-xs text-slate-600 mt-1">
                    උදා: <strong>{selectedOfficeItem.exampleKo}</strong> ({selectedOfficeItem.exampleSi})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => playKorean(selectedOfficeItem.exampleKo, `ch2_o_ex_${selectedOfficeItem.id}`)}
                  className="px-3.5 py-2.5 rounded-xl bg-[#092B63] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>අසන්න</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h4 className="text-sm font-black text-slate-900">
                අංක 1–11 කාර්යාල භාණ්ඩ ලැයිස්තුව
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {CHAPTER2_OFFICE_SUPPLIES.map((item) => {
                  const sel = selectedOfficeItem.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedOfficeItem(item);
                        playKorean(item.korean.split('/')[0].trim(), `ch2_v1_${item.id}`);
                      }}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        sel
                          ? 'bg-blue-50 border-[#092B63]'
                          : 'bg-slate-50 border-slate-200 hover:bg-white hover:border-[#092B63]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-black text-[#092B63] truncate">
                          <span className="text-xs text-slate-400 mr-1.5 tabular-nums">{item.num}.</span>
                          {item.korean}
                        </div>
                        <div className="text-[11px] font-bold text-slate-800 truncate">{item.meaningSi}</div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {item.pronSi} · {item.hasBatcheem ? '받침 ○ (이에요)' : '받침 × (예요)'}
                        </div>
                      </div>
                      <Volume2 className="w-4 h-4 text-[#092B63] shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* p.61 Bottom Matching Exercise */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm sm:text-base font-black text-slate-900">
                  관계있는 것끼리 연결하세요 · ගැළපෙන වස්තුව හා නම යා කරන්න (Book Page 61)
                </h4>
                <p className="text-xs text-slate-600">
                  පළමුව රූපයක් ක්ලික් කර, ඉන්පසු එයට ගැළපෙන කොරියානු වචනය ක්ලික් කරන්න. ({p61MatchedIds.length}/4 සම්පූර්ණයි)
                </p>
              </div>
              {p61MatchedIds.length === 4 && (
                <button
                  type="button"
                  onClick={() => {
                    setP61MatchedIds([]);
                    setP61SelectedId(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  නැවත උත්සාහ කරන්න
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {CHAPTER2_P61_MATCH_ITEMS.map((item, idx) => {
                const matched = p61MatchedIds.includes(item.id);
                const selected = p61SelectedId === item.id;
                return (
                  <button
                    key={`p61_pic_${item.id}`}
                    type="button"
                    disabled={matched}
                    onClick={() => setP61SelectedId(item.id)}
                    className={`p-3 rounded-xl border flex flex-col items-center gap-2 cursor-pointer transition-all ${
                      matched
                        ? 'bg-emerald-50 border-emerald-400 opacity-75'
                        : selected
                        ? 'bg-blue-50 border-[#092B63] ring-2 ring-[#092B63]/20'
                        : 'bg-slate-50 border-slate-200 hover:border-[#092B63]'
                    }`}
                  >
                    <span className="text-[11px] font-bold text-slate-500 tabular-nums">({idx + 1})</span>
                    <img
                      src={item.imageUrl}
                      alt={item.korean}
                      referrerPolicy="no-referrer"
                      className="w-24 h-20 object-contain"
                    />
                    {matched && <span className="text-xs font-black text-emerald-700">{item.korean} ✓</span>}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(['calendar', 'glasses', 'ballpen', 'computer'] as const).map((wordId) => {
                const info = CHAPTER2_P61_MATCH_ITEMS.find((x) => x.id === wordId)!;
                const matched = p61MatchedIds.includes(wordId);
                return (
                  <button
                    key={`p61_w_${wordId}`}
                    type="button"
                    disabled={matched}
                    onClick={() => {
                      if (p61SelectedId === wordId) {
                        setP61MatchedIds((prev) => [...prev, wordId]);
                        setP61SelectedId(null);
                        playKorean(info.korean, `p61_ok_${wordId}`);
                      } else {
                        playKorean(info.korean, `p61_w_${wordId}`);
                      }
                    }}
                    className={`p-3 rounded-xl border text-center cursor-pointer transition-all ${
                      matched
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                        : 'bg-white border-slate-200 hover:border-[#092B63] text-[#092B63]'
                    }`}
                  >
                    <div className="text-sm font-black">{info.korean}</div>
                    <div className="text-[11px] text-slate-500">{info.sinhala}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 03 (p.62): Grammar 1 (이에요/예요) + Interactive Builder */}
      {activeTab === 'grammar1' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                  문법 1 · Book Page 62
                </div>
                <h3 className="text-lg font-black text-slate-900">
                  이에요 / 예요 (සුහදශීලීව "... වේ / ... ය")
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  "입니다" යනු විධිමත් (රැස්වීම්/ඉදිරිපත් කිරීම්) ස්ථාන සඳහා වන අතර, "이에요/예요" යනු එදිනෙදා මිතුරන්/හිතවතුන් සමඟ ආචාරශීලීව කතා කිරීමට යොදන ආකාරයයි.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-1.5">
                  <div className="text-sm font-black text-[#092B63]">받침 ○ (හල් ඇත) → 이에요</div>
                  <div className="text-xs text-slate-700">컵 → 컵이에요 · 안경 → 안경이에요</div>
                  <button
                    type="button"
                    onClick={() => playKorean('그건 안경이에요. 프엉 씨는 베트남 사람이에요.', 'ch2_g1_b')}
                    className="text-xs font-extrabold text-[#092B63] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>උදාහරණ අසන්න</span>
                  </button>
                </div>

                <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                  <div className="text-sm font-black text-emerald-900">받침 × (හල් නැත) → 예요</div>
                  <div className="text-xs text-slate-700">시계 → 시계예요 · 계산기 → 계산기예요</div>
                  <button
                    type="button"
                    onClick={() => playKorean('이건 계산기예요. 시계예요.', 'ch2_g1_nb')}
                    className="text-xs font-extrabold text-emerald-900 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>උදාහරණ අසන්න</span>
                  </button>
                </div>
              </div>

              {/* Exercise 2 Desk Builder */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="text-xs font-black text-[#092B63]">
                  2. 그림을 보고 [보기]와 같이 대화해 보세요 (Book p.62 Desk Builder)
                </div>
                <img
                  src="/assets/chapter2/scenes/grammar1_desk.jpg"
                  alt="Desk objects practice scene Book p.62"
                  referrerPolicy="no-referrer"
                  className="w-full max-h-44 object-contain rounded-lg bg-white border border-slate-200"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={builderDemoIdx}
                    onChange={(e) => setBuilderDemoIdx(Number(e.target.value))}
                    className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900"
                  >
                    {demoPrefixes.map((p, i) => (
                      <option key={p} value={i}>
                        {p} (මේක/ඕක/අරක)
                      </option>
                    ))}
                  </select>
                  <select
                    value={builderItemIdx}
                    onChange={(e) => setBuilderItemIdx(Number(e.target.value))}
                    className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900"
                  >
                    {CHAPTER2_OFFICE_SUPPLIES.map((it, i) => (
                      <option key={it.id} value={i}>
                        {it.korean} ({it.meaningSi})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="p-3 rounded-lg bg-white border border-blue-200 flex items-center justify-between gap-2">
                  <div className="text-xs sm:text-sm font-black text-[#092B63]">{builtDialogKo}</div>
                  <button
                    type="button"
                    onClick={() => playKorean(builtDialogKo, 'ch2_g1_build')}
                    className="px-3 py-1.5 rounded-lg bg-[#092B63] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>අසන්න</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Exercise 1 Picture Conversations */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#092B63]">
                  1. 그림을 보고 대화를 완성하세요 · Book Page 62
                </div>
                <h3 className="text-base font-black text-slate-900">
                  පින්තූර 4 බලා කතාබහ සම්පූර්ණ කර අසන්න
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {CHAPTER2_GRAMMAR1_DRILLS.map((d, idx) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => playKorean(`${d.questionKo} ${d.answerKo}`, `ch2_${d.id}`)}
                    className="p-3.5 rounded-xl bg-slate-50 hover:bg-blue-50/70 border border-slate-200 hover:border-[#092B63] text-left flex flex-col justify-between gap-2.5 cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-400 tabular-nums">({idx + 1})</span>
                      <Volume2 className="w-4 h-4 text-[#092B63]" />
                    </div>
                    <div className="h-24 bg-white rounded-lg border border-slate-200 flex items-center justify-center p-1">
                      <img
                        src={d.imageUrl}
                        alt={d.answerKo}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="space-y-1 text-xs">
                      <div className="font-bold text-slate-700">가: {d.questionKo}</div>
                      <div className="font-black text-[#092B63]">나: {d.answerKo}</div>
                      <div className="text-[11px] text-slate-500">{d.answerSi}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 04 (p.63): Dialogue 1 + Tip + Practice + Pronunciation */}
      {activeTab === 'dialogue1' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                  대화 1 · Book Page 63 (Track 33)
                </div>
                <h3 className="text-lg font-black text-slate-900">
                  පළමු දෙබස: සහරා (자하라) සහ යුජින් (유진)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => playDialogueSequentially(CHAPTER2_DIALOGUE_1, 'ch2_d1_full')}
                className={`px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  playingKey === 'ch2_d1_full'
                    ? 'bg-[#C51D3A] text-white'
                    : 'bg-[#092B63] text-white hover:bg-[#164B9B]'
                }`}
              >
                {playingKey === 'ch2_d1_full' ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>නවත්වන්න</span>
                  </>
                ) : (
                  <>
                    <Headphones className="w-4 h-4" />
                    <span>සම්පූර්ණ දෙබස අසන්න (Track 33)</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50">
                  <img
                    src="/assets/chapter2/scenes/dialogue1_scene.jpg"
                    alt="Dialogue 1 Calendar and Clock scene (Book p.63)"
                    referrerPolicy="no-referrer"
                    className="w-full h-auto object-cover"
                  />
                </div>
              </div>

              <div className="lg:col-span-7 space-y-2.5">
                {CHAPTER2_DIALOGUE_1.map((line, idx) => {
                  const isLineActive =
                    playingKey === `ch2_d1_${idx}` ||
                    (playingKey === 'ch2_d1_full' && activeSegmentIdx === idx);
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
                        onClick={() => playKorean(line.korean, `ch2_d1_${idx}`)}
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

            {/* Answer Me + Tip */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-black text-[#092B63]">
                    대답해 봐요! · දෙබස අසා පිළිතුරු දෙන්න
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowD1Answers((v) => !v)}
                    className="px-3 py-1 rounded-lg bg-white border border-slate-300 text-xs font-bold text-[#092B63] cursor-pointer"
                  >
                    {showD1Answers ? 'සඟවන්න' : 'පිළිතුරු පෙන්වන්න'}
                  </button>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                    <div className="font-bold">1. 이건 달력이에요? (මේක කැලැන්ඩරයක්ද?)</div>
                    {showD1Answers && <div className="text-[#092B63] font-black pt-1">→ 네, 달력이에요.</div>}
                  </div>
                  <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                    <div className="font-bold">2. 저건 뭐예요? (අරක මොකක්ද?)</div>
                    {showD1Answers && <div className="text-[#092B63] font-black pt-1">→ 시계예요. (ඔරලෝසුවක්)</div>}
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2 text-xs">
                <div className="font-black text-amber-900">TIP · කෙටි යෙදුම් (이건, 그건, 저건)</div>
                <p className="text-slate-700 leading-relaxed">
                  ලිවීමේදී <strong>이것은, 그것은, 저것은</strong> ලෙස ලිව්වද, කතා කිරීමේදී පහසුවෙන් කෙටි කර භාවිතා කරයි:
                </p>
                <div className="grid grid-cols-2 gap-2 font-bold text-[#092B63] pt-1">
                  <div>이것은 → 이건 · 이것은? 이게</div>
                  <div>그것은 → 그건 · 그것이 → 그게</div>
                  <div>저것은 → 저건 · 저것이 → 저게</div>
                  <div>예) 이게 휴대폰이에요.</div>
                </div>
              </div>
            </div>

            {/* Practice Speaking using Book p.63 Photo */}
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-black text-slate-900">
                  제시된 표현을 활용하여 대화해 보세요 (Book Page 63 Practice)
                </h4>
                <div className="flex items-center gap-1 p-1 bg-white rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setD1PracticeIdx(0)}
                    className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                      d1PracticeIdx === 0 ? 'bg-[#092B63] text-white' : 'text-slate-600'
                    }`}
                  >
                    안경 · 컵
                  </button>
                  <button
                    type="button"
                    onClick={() => setD1PracticeIdx(1)}
                    className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                      d1PracticeIdx === 1 ? 'bg-[#092B63] text-white' : 'text-slate-600'
                    }`}
                  >
                    컴퓨터 · 계산기
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-4 bg-white rounded-xl border border-slate-200 p-2">
                  <img
                    src="/assets/chapter2/scenes/dialogue1_practice.jpg"
                    alt="Laptop glasses calculator and cup on desk"
                    referrerPolicy="no-referrer"
                    className="w-full h-36 object-cover rounded-lg"
                  />
                </div>
                <div className="md:col-span-8 bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 text-xs sm:text-sm">
                    {d1PracticeIdx === 0 ? (
                      <>
                        <div><strong>가:</strong> 이건 뭐예요?</div>
                        <div className="text-[#092B63] font-bold"><strong>나:</strong> 이건 안경이에요. 저건 뭐예요?</div>
                        <div><strong>가:</strong> 저건 컵이에요.</div>
                      </>
                    ) : (
                      <>
                        <div><strong>가:</strong> 저건 뭐예요?</div>
                        <div className="text-[#092B63] font-bold"><strong>나:</strong> 저건 컴퓨터예요. 이건 뭐예요?</div>
                        <div><strong>가:</strong> 이건 계산기예요.</div>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      playKorean(
                        d1PracticeIdx === 0
                          ? '이건 뭐예요? 이건 안경이에요. 저건 뭐예요? 저건 컵이에요.'
                          : '저건 뭐예요? 저건 컴퓨터예요. 이건 뭐예요? 이건 계산기예요.',
                        `ch2_d1_pr_${d1PracticeIdx}`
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

          {/* Pronunciation (ㅜ, ㅡ) Track 34 */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#092B63]">
                  발음 · Book Page 63 Pronunciation (Track 34)
                </div>
                <h3 className="text-base sm:text-lg font-black text-slate-900">
                  ㅜ (තොල් රවුම් කර) සහ ㅡ (තොල් පැතලි කර) උච්චාරණය
                </h3>
              </div>
              <button
                type="button"
                onClick={() => playKorean('우, 으. 구름, 그네, 구두, 그림.', 'ch2_pron_all')}
                className="px-3.5 py-2 rounded-xl bg-[#092B63] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer self-start"
              >
                <Volume2 className="w-4 h-4" />
                <span>සියල්ල අසන්න (Track 34)</span>
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {CHAPTER2_PRONUNCIATION.map((group) => (
                <div key={group.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="text-xs font-black text-[#092B63]">{group.titleSi}</div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {group.pairs.map((p) => (
                      <button
                        key={p.ko}
                        type="button"
                        onClick={() => playKorean(p.ko, `ch2_pr_${p.ko}`)}
                        className="p-3 rounded-xl bg-white border border-slate-200 hover:border-[#092B63] text-left flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div>
                          <div className="text-base font-black text-[#092B63]">{p.ko}</div>
                          <div className="text-[11px] font-bold text-slate-700">{p.pronSi}</div>
                          <div className="text-[10px] text-slate-500">{p.meaningSi}</div>
                        </div>
                        <Volume2 className="w-4 h-4 text-[#092B63] shrink-0" />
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

      {/* STEP 05 (p.64): Vocabulary 2 - 12 Daily Necessities + 6 Picture Conversations */}
      {activeTab === 'vocab2' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  어휘 2 · 생활용품 දෛනික භාණ්ඩ 12 (Book Page 64)
                </h3>
                <p className="text-xs text-slate-500">
                  පොතේ 64 පිටුවේ අංක 1 සිට 12 දක්වා කාමරයේ ඇති භාණ්ඩ බලමින් වචන උච්චාරණය කරන්න.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
                <img
                  src="/assets/chapter2/scenes/vocab2_room.jpg"
                  alt="Daily necessities bedroom illustration Book p.64"
                  referrerPolicy="no-referrer"
                  className="w-full h-auto object-contain"
                />
              </div>
              <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200 flex items-center justify-between gap-3">
                <div>
                  <div className="text-lg font-black text-[#092B63]">
                    {selectedDailyItem.num}. {selectedDailyItem.korean}{' '}
                    <span className="text-xs font-semibold text-slate-600">({selectedDailyItem.pronSi})</span>
                  </div>
                  <div className="text-xs font-bold text-slate-800">
                    {selectedDailyItem.meaningSi} · {selectedDailyItem.english}
                  </div>
                  <div className="text-xs text-slate-600 mt-1">
                    උදා: <strong>{selectedDailyItem.exampleKo}</strong> ({selectedDailyItem.exampleSi})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => playKorean(selectedDailyItem.exampleKo, `ch2_d_ex_${selectedDailyItem.id}`)}
                  className="px-3.5 py-2.5 rounded-xl bg-[#092B63] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>අසන්න</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h4 className="text-sm font-black text-slate-900">අංක 1–12 දෛනික භාණ්ඩ ලැයිස්තුව</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {CHAPTER2_DAILY_ITEMS.map((item) => {
                  const sel = selectedDailyItem.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedDailyItem(item);
                        playKorean(item.korean, `ch2_v2_${item.id}`);
                      }}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        sel
                          ? 'bg-blue-50 border-[#092B63]'
                          : 'bg-slate-50 border-slate-200 hover:bg-white hover:border-[#092B63]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-black text-[#092B63] truncate">
                          <span className="text-xs text-slate-400 mr-1.5 tabular-nums">{item.num}.</span>
                          {item.korean}
                        </div>
                        <div className="text-[11px] font-bold text-slate-800 truncate">{item.meaningSi}</div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {item.pronSi} · {item.hasBatcheem ? '받침 ○ (이)' : '받침 × (가)'}
                        </div>
                      </div>
                      <Volume2 className="w-4 h-4 text-[#092B63] shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* p.64 Bottom Picture Practice */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <h4 className="text-base font-black text-slate-900">
              그림을 보고 [보기]와 같이 대화를 완성하세요 · පින්තූර අනුව කතාබහ (Book Page 64)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {CHAPTER2_P64_DRILLS.map((d, idx) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => playKorean(`${d.questionKo} ${d.answerKo}`, `ch2_${d.id}`)}
                  className="p-3.5 rounded-xl bg-slate-50 hover:bg-blue-50/70 border border-slate-200 hover:border-[#092B63] text-left flex flex-col justify-between gap-2.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#C51D3A]">
                      {d.isExample ? '[보기] උදාහරණය' : `(${idx})`}
                    </span>
                    <Volume2 className="w-4 h-4 text-[#092B63]" />
                  </div>
                  <div className="h-24 bg-white rounded-lg border border-slate-200 flex items-center justify-center p-1">
                    <img
                      src={d.imageUrl}
                      alt={d.answerKo}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="font-bold text-slate-700">가: {d.questionKo}</div>
                    <div className="font-black text-[#092B63]">나: {d.answerKo}</div>
                    <div className="text-[11px] text-slate-500">{d.answerSi}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 06 (p.65): Grammar 2 (이/가 아니에요) */}
      {activeTab === 'grammar2' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                  문법 2 · Book Page 65
                </div>
                <h3 className="text-lg font-black text-slate-900">
                  이/가 아니에요 ("... නොවේ" · ප්‍රතික්ෂේප කිරීම)
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  "이에요/예요" හි නැත යන අර්ථය දෙන රූපයයි. විධිමත් අවස්ථාවලදී "이/가 아닙니다" ලෙස යෙදේ.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-1">
                  <div className="text-sm font-black text-[#092B63]">받침 ○ → 이 아니에요</div>
                  <div className="text-xs text-slate-700">지갑 → 지갑이 아니에요</div>
                </div>
                <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1">
                  <div className="text-sm font-black text-emerald-900">받침 × → 가 아니에요</div>
                  <div className="text-xs text-slate-700">의사 → 의사가 아니에요</div>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <div className="text-xs font-black text-slate-900">
                  1. [보기]와 같이 문장을 완성하세요 · නිවැරදි ආකාරය තෝරන්න (Book Page 65)
                </div>
                {CHAPTER2_GRAMMAR2_SENTENCES.map((item) => {
                  const chosen = g2Choices[item.id];
                  const expected = `${item.particle} 아니에요`;
                  const isOk = chosen === expected;
                  return (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="text-xs font-bold text-slate-900">
                        <span className="text-slate-400 mr-1.5 tabular-nums">({item.id})</span>
                        {item.prefixKo} {item.noun}
                        <span className="inline-flex gap-1 mx-1.5">
                          {(['이 아니에요', '가 아니에요'] as const).map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => {
                                setG2Choices((prev) => ({ ...prev, [item.id]: opt }));
                                playKorean(item.fullKo, `ch2_g2_s_${item.id}`);
                              }}
                              className={`px-2 py-0.5 rounded-lg border text-[11px] font-black cursor-pointer ${
                                chosen === opt
                                  ? opt === expected
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : 'bg-[#C51D3A] text-white border-[#C51D3A]'
                                  : 'bg-white text-[#092B63] border-slate-300'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </span>
                      </div>
                      {chosen && (
                        <div className={`text-[11px] font-bold ${isOk ? 'text-emerald-700' : 'text-[#C51D3A]'}`}>
                          {isOk ? `නිවැරදියි · ${item.meaningSi}` : `${expected} විය යුතුය`}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#092B63]">
                  2. 그림을 보고 [보기]와 같이 대화해 보세요 · Book Page 65
                </div>
                <h3 className="text-base font-black text-slate-900">
                  පින්තූර අනුව ප්‍රතික්ෂේප කර නිවැරදි නම පැවසීම
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {CHAPTER2_GRAMMAR2_PICTURES.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => playKorean(`${p.questionKo} ${p.answerKo}`, `ch2_${p.id}`)}
                    className="p-3.5 rounded-xl bg-slate-50 hover:bg-blue-50/70 border border-slate-200 hover:border-[#092B63] text-left flex flex-col justify-between gap-2.5 cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-[#C51D3A]">
                        {p.isExample ? '[보기] උදාහරණය' : `(${idx})`}
                      </span>
                      <Volume2 className="w-4 h-4 text-[#092B63]" />
                    </div>
                    <div className="h-24 bg-white rounded-lg border border-slate-200 flex items-center justify-center p-1">
                      <img
                        src={p.imageUrl}
                        alt={p.answerKo}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="space-y-1 text-xs">
                      <div className="font-bold text-slate-700">가: {p.questionKo}</div>
                      <div className="font-black text-[#092B63]">나: {p.answerKo}</div>
                      <div className="text-[11px] text-slate-500">{p.answerSi}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 07 (p.66): Dialogue 2 + Tip (의) + Practice + Useful Expression */}
      {activeTab === 'dialogue2' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                  대화 2 · Book Page 66 (Track 35)
                </div>
                <h3 className="text-lg font-black text-slate-900">
                  දෙවන දෙබස: යූසුෆ් (유수프) සහ ආගුං (아궁)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => playDialogueSequentially(CHAPTER2_DIALOGUE_2, 'ch2_d2_full')}
                className={`px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  playingKey === 'ch2_d2_full'
                    ? 'bg-[#C51D3A] text-white'
                    : 'bg-[#092B63] text-white hover:bg-[#164B9B]'
                }`}
              >
                {playingKey === 'ch2_d2_full' ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>නවත්වන්න</span>
                  </>
                ) : (
                  <>
                    <Headphones className="w-4 h-4" />
                    <span>සම්පූර්ණ දෙබස අසන්න (Track 35)</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50">
                  <img
                    src="/assets/chapter2/scenes/dialogue2_scene.jpg"
                    alt="Dormitory bunk bed and backpack Dialogue 2 scene (Book p.66)"
                    referrerPolicy="no-referrer"
                    className="w-full h-auto object-cover"
                  />
                </div>
              </div>

              <div className="lg:col-span-7 space-y-2.5">
                {CHAPTER2_DIALOGUE_2.map((line, idx) => {
                  const isLineActive =
                    playingKey === `ch2_d2_${idx}` ||
                    (playingKey === 'ch2_d2_full' && activeSegmentIdx === idx);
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
                        onClick={() => playKorean(line.korean, `ch2_d2_${idx}`)}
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

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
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
                <div className="space-y-2 text-xs">
                  <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                    <div className="font-bold">1. 이건 누구의 가방이에요? (මේක කාගේ බෑගයද?)</div>
                    {showD2Answers && <div className="text-[#092B63] font-black pt-1">→ 아궁 씨의 가방이에요.</div>}
                  </div>
                  <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                    <div className="font-bold">2. 이건 아궁 씨의 가족사진이에요?</div>
                    {showD2Answers && <div className="text-[#092B63] font-black pt-1">→ 아니요, 마두 씨의 가족사진이에요.</div>}
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2 text-xs">
                <div className="font-black text-amber-900">TIP · අයිතිය හඟවන "의" (-ගේ)</div>
                <p className="text-slate-700 leading-relaxed">
                  "නාම පද + 의 + නාම පද" ආකාරයෙන් අයිතිකරු පෙන්වයි. සර්වනාම සමඟ පහත පරිදි කෙටි වේ:
                </p>
                <div className="font-black text-[#092B63] pt-1">
                  저의 → 제 (මගේ) · 나의 → 내 (මගේ) · 너의 → 네 (ඔයාගේ)
                  <div className="text-slate-700 font-semibold pt-0.5">예) 그건 제 열쇠예요. (ඕක මගේ යතුර)</div>
                </div>
              </div>
            </div>

            {/* Practice Speaking p.66 */}
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-black text-slate-900">
                  제시된 표현을 활용하여 대화해 보세요 (Book Page 66 Practice)
                </h4>
                <div className="flex items-center gap-1 p-1 bg-white rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setD2PracticeIdx(0)}
                    className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                      d2PracticeIdx === 0 ? 'bg-[#092B63] text-white' : 'text-slate-600'
                    }`}
                  >
                    화장품 · 빗
                  </button>
                  <button
                    type="button"
                    onClick={() => setD2PracticeIdx(1)}
                    className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                      d2PracticeIdx === 1 ? 'bg-[#092B63] text-white' : 'text-slate-600'
                    }`}
                  >
                    볼펜 · 연필
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-4 bg-white rounded-xl border border-slate-200 p-2">
                  <img
                    src="/assets/chapter2/scenes/dialogue2_practice.jpg"
                    alt="Bedside drawer mirror cosmetics brush"
                    referrerPolicy="no-referrer"
                    className="w-full h-36 object-contain rounded-lg"
                  />
                </div>
                <div className="md:col-span-8 bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 text-xs sm:text-sm">
                    {d2PracticeIdx === 0 ? (
                      <>
                        <div><strong>가:</strong> 이건 화장품이에요?</div>
                        <div className="text-[#092B63] font-bold"><strong>나:</strong> 아니요, 그건 화장품이 아니에요.</div>
                        <div><strong>가:</strong> 이건 뭐예요? · <strong>나:</strong> 빗이에요.</div>
                      </>
                    ) : (
                      <>
                        <div><strong>가:</strong> 이건 볼펜이에요?</div>
                        <div className="text-[#092B63] font-bold"><strong>나:</strong> 아니요, 그건 볼펜이 아니에요.</div>
                        <div><strong>가:</strong> 이건 뭐예요? · <strong>나:</strong> 연필이에요.</div>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      playKorean(
                        d2PracticeIdx === 0
                          ? '이건 화장품이에요? 아니요, 그건 화장품이 아니에요. 이건 뭐예요? 빗이에요.'
                          : '이건 볼펜이에요? 아니요, 그건 볼펜이 아니에요. 이건 뭐예요? 연필이에요.',
                        `ch2_d2_pr_${d2PracticeIdx}`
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

          {/* Useful Expression Track 36 */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#092B63]">
                유용한 표현 · Useful Expression (Book Page 66 · Track 36)
              </div>
              <div className="text-xl font-black text-[#092B63]">내일 뵙겠습니다.</div>
              <p className="text-xs text-slate-700 leading-relaxed max-w-2xl">
                "හෙට හමුවෙමු (See you tomorrow)" යන අරුතින් රැකියාව නිම වී පිටව යන විට ගෞරවයෙන් පවසයි.
                <br />
                <strong>가:</strong> 지금 퇴근하세요? 조심해서 가요. · <strong>나:</strong> 네, 반장님. 내일 뵙겠습니다.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                playKorean('지금 퇴근하세요? 조심해서 가요. 네, 반장님. 내일 뵙겠습니다.', 'ch2_t36')
              }
              className="px-4 py-2.5 rounded-xl bg-[#092B63] text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer shrink-0"
            >
              <Volume2 className="w-4 h-4" />
              <span>Track 36 අසන්න</span>
            </button>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 08 (p.67): Culture & Self Assessment */}
      {activeTab === 'culture' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                문화와 정보 · Book Page 67
              </div>
              <h3 className="text-lg font-black text-slate-900">
                한국에서 알뜰하게 생필품을 구입하는 팁 (කොරියාවේ අඩු මිලට දෛනික භාණ්ඩ මිලදී ගැනීමේ උපදෙස්)
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {CHAPTER2_CULTURE_TIPS.map((tip) => (
                <div
                  key={tip.id}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-3">
                    <div className="h-44 rounded-lg overflow-hidden border border-slate-200 bg-white">
                      <img
                        src={tip.imageUrl}
                        alt={tip.titleKo}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="text-sm font-black text-[#092B63]">{tip.titleSi}</div>
                      <div className="text-xs font-bold text-slate-600">{tip.titleKo}</div>
                      <p className="text-xs text-slate-700 leading-relaxed">{tip.bodySi}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => playKorean(tip.audioKo, `ch2_cult_${tip.id}`)}
                    className="text-xs font-extrabold text-[#092B63] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>කොරියානු වාක්‍යය අසන්න</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-3">
            <h4 className="text-sm sm:text-base font-black text-[#092B63]">
              확인해요 · ස්වයං ඇගයීම (Self Assessment · Book Page 67)
            </h4>
            <div className="space-y-2">
              {[
                { ko: '물건의 이름을 묻고 대답할 수 있다.', si: 'මට භාණ්ඩවල නම් විමසීමට හා පිළිතුරු දීමට හැකිය.' },
                { ko: '사무실 물건, 생활용품과 관련된 어휘들을 말할 수 있다.', si: 'කාර්යාල හා දෛනික භාණ්ඩ වචන භාවිතා කළ හැකිය.' },
                { ko: '지시어로 묻고 대답할 수 있다.', si: '이것, 그것, 저것 මඟින් ප්‍රශ්න ඇසීමට හා පිළිතුරු දීමට හැකිය.' },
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

      {/* STEP 09 (p.68–69): 2 UBT Exams + 3 Interactive Assignments */}
      {activeTab === 'practice_ubt' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                EPS-TOPIK Reading & Listening (Book p.68–69 Model)
              </div>
              <h3 className="text-lg sm:text-xl font-black text-slate-900">
                දෙවන පාඩමට අදාළ UBT විභාග 2 (ප්‍රශ්න 20 බැගින් · සැබෑ පොතේ රූප සමඟ)
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                2. 생활용품 පාඩමේ පොතෙන් ලබාගත් සැබෑ රූප රාමු සමඟ Reading 10 + Listening 10 බැගින් සැකසූ UBT විභාග පත්‍ර 2 මෙතැනින් අරඹන්න.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {CHAPTER2_UBT_EXAMS.map((ex, idx) => (
                <div
                  key={ex.id}
                  className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-[#C51D3A]">
                      <span>Chapter 02 UBT Mock 0{idx + 1}</span>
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
                දෙවන පාඩමේ පැවරුම් කට්ටල 3 (Chapter 02 Assignments)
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
                  { id: 'set1' as const, label: 'පැවරුම A · කාර්යාල භාණ්ඩ', count: CHAPTER2_ASSIGNMENT_SET_1.length },
                  { id: 'set2' as const, label: 'පැවරුම B · දෛනික භාණ්ඩ & ව්‍යාකරණ', count: CHAPTER2_ASSIGNMENT_SET_2.length },
                  { id: 'set3' as const, label: 'පැවරුම C · සාප්පු සවාරි & ශ්‍රවණ', count: CHAPTER2_ASSIGNMENT_SET_3.length },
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
            title="New Syllabus 02 · 2. 생활용품 (Pages 60–69)"
            rawPdfUrl={CHAPTER2_TEXTBOOK_PDF_URL}
            downloadUrl={null}
            onClose={() => setShowTextbookPdfModal(false)}
          />
        </Suspense>
      )}
    </div>
  );
};
