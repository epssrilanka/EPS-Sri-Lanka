import React, { Suspense, useEffect, useState } from 'react';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { useApp } from '../../context/AppContext';
import {
  CHAPTER4_ASSIGNMENT_SET_1,
  CHAPTER4_ASSIGNMENT_SET_2,
  CHAPTER4_ASSIGNMENT_SET_3,
  CHAPTER4_CONJUGATION_DRILLS,
  CHAPTER4_CULTURE_ITEMS,
  CHAPTER4_DIALOGUE_1,
  CHAPTER4_DIALOGUE_2,
  CHAPTER4_NOUNS,
  CHAPTER4_OBJECT_DRILLS,
  CHAPTER4_P81_MATCH_ITEMS,
  CHAPTER4_TEACHER_LESSONS,
  CHAPTER4_TEXTBOOK_PDF_URL,
  CHAPTER4_VERBS,
  type Chapter4NounItem,
  type Chapter4VerbItem,
} from '../../data/beginnerCourse/chapter4ActionsData';
import { CHAPTER4_UBT_EXAMS } from '../../data/chapter2To4UbtExams';
import { BeginnerAssignmentRunner } from './BeginnerAssignmentRunner';
import { TeacherSectionGuide } from './TeacherSectionGuide';
import { useKoreanAudio, type TeacherAudioSegment } from './useKoreanAudio';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Coffee,
  FileText,
  Headphones,
  Home,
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

interface Chapter4ActionsLabProps {
  bestAssignmentScore?: number;
  onSaveAssignmentScore: (score: number, total: number) => void;
  visitedTabs?: string[];
  completedSets?: string[];
  savedSetScores?: Record<string, number>;
  onVisitTab?: (tabId: string) => void;
  onCompleteAssignmentSet?: (setKey: 'set1' | 'set2' | 'set3', score: number) => void;
}

type Chapter4Tab =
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
  id: Chapter4Tab;
  stepNum: string;
  pageLabel: string;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'overview', stepNum: '01', pageLabel: 'p.80', label: 'හැඳින්වීම', icon: BookOpen },
  { id: 'vocab1', stepNum: '02', pageLabel: 'p.81', label: '어휘 1 · ක්‍රියා පද 10', icon: Activity },
  { id: 'grammar1', stepNum: '03', pageLabel: 'p.82', label: '문법 1 · -아요/어요', icon: MessageSquare },
  { id: 'dialogue1', stepNum: '04', pageLabel: 'p.83', label: '대화 1 & 발음', icon: Headphones },
  { id: 'vocab2', stepNum: '05', pageLabel: 'p.84', label: '어휘 2 · නාම පද 12', icon: Coffee },
  { id: 'grammar2', stepNum: '06', pageLabel: 'p.85', label: '문법 2 · 을/를', icon: BookOpen },
  { id: 'dialogue2', stepNum: '07', pageLabel: 'p.86', label: '대화 2 & 표현', icon: Headphones },
  { id: 'culture', stepNum: '08', pageLabel: 'p.87', label: '문화 · 좌식 문화', icon: Home },
  { id: 'practice_ubt', stepNum: '09', pageLabel: 'p.88–89', label: 'පැවරුම් & UBT විභාග 2', icon: Laptop },
];

export const Chapter4ActionsLab: React.FC<Chapter4ActionsLabProps> = ({
  bestAssignmentScore,
  onSaveAssignmentScore,
  visitedTabs = [],
  completedSets = [],
  savedSetScores,
  onVisitTab,
  onCompleteAssignmentSet,
}) => {
  const { setActiveExamId, setActiveView } = useApp();
  const [activeTab, setActiveTab] = useState<Chapter4Tab>('overview');
  const [selectedVerb, setSelectedVerb] = useState<Chapter4VerbItem>(CHAPTER4_VERBS[0]);
  const [selectedNoun, setSelectedNoun] = useState<Chapter4NounItem>(CHAPTER4_NOUNS[0]);
  const [placeGoIdx, setPlaceGoIdx] = useState<0 | 1 | 2>(0);
  const [conjChoices, setConjChoices] = useState<Record<number, '-아요' | '-어요' | '-해요' | '아요' | '어요' | '해요'>>({});
  const [objChoices, setObjChoices] = useState<Record<number, string>>({});
  const [builderNounIdx, setBuilderNounIdx] = useState<number>(0);
  const [nounFilterVerb, setNounFilterVerb] = useState<'all' | '먹다' | '마시다' | '보다' | '읽다'>('all');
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

  const handleTabChange = (next: Chapter4Tab) => {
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
      CHAPTER4_ASSIGNMENT_SET_1.length +
      CHAPTER4_ASSIGNMENT_SET_2.length +
      CHAPTER4_ASSIGNMENT_SET_3.length;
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

  const placeGoExamples = [
    { ko: '회사에 가요.', si: 'සමාගමට යනවා.' },
    { ko: '식당에 가요.', si: 'ආපනශාලාවට යනවා.' },
    { ko: '기숙사에 와요.', si: 'නේවාසිකාගාරයට එනවා.' },
  ];

  const builderNouns = CHAPTER4_NOUNS.slice(0, 8);
  const activeBuilderNoun = builderNouns[builderNounIdx] || CHAPTER4_NOUNS[0];
  const builtObjectSentenceKo = `저는 ${activeBuilderNoun.korean}${activeBuilderNoun.particle} ${activeBuilderNoun.verbPresentKo}.`;
  const builtObjectSentenceSi = `මම ${activeBuilderNoun.meaningSi} (${activeBuilderNoun.verbKo === '먹다' ? 'කනවා' : activeBuilderNoun.verbKo === '마시다' ? 'බොනවා' : activeBuilderNoun.verbKo === '보다' ? 'බලනවා' : 'කියවනවා'}).`;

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
          title: 'පැවරුම A · දෛනික ක්‍රියා පද 10 & -아요/어요',
          subtitle: 'හතරවන පාඩමේ 동작 동사, -아요/어요/해요 සහ "ㅢ" උච්චාරණ පරීක්ෂාව.',
          questions: CHAPTER4_ASSIGNMENT_SET_1,
        }
      : activeAssignmentSet === 'set2'
      ? {
          title: 'පැවරුම B · එදිනෙදා නාම පද 12, 을/를 සහ ස්වර සංකෝචනය',
          subtitle: '먹다/마시다/보다/읽다 නාම පද සහ කර්ම නිපාතය "을/를" පරීක්ෂා කරන්න.',
          questions: CHAPTER4_ASSIGNMENT_SET_2,
        }
      : {
          title: 'පැවරුම C · 좌식 · 온돌 සංස්කෘතිය සහ ශ්‍රවණ පුහුණුව',
          subtitle: '한국의 좌식 문화 සහ පොතේ 88–89 පිටු ආකෘති ප්‍රශ්න පුහුණුව.',
          questions: CHAPTER4_ASSIGNMENT_SET_3,
        };

  return (
    <div className="space-y-6">
      {/* Chapter 04 Top Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#C51D3A]">
              <span>2026–2027 නව විෂය නිර්දේශය</span>
              <span aria-hidden="true">·</span>
              <span>පොතේ හතරවන පාඩමේ අනුපිළිවෙළ (Pages 80–89)</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-[#092B63]">
              4. 동작과 사물 (Actions and Objects · ක්‍රියාවන් සහ වස්තූන්)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-3xl leading-relaxed">
              පොතේ 80 පිටුවේ සිට 89 පිටුව දක්වා ඇති සැබෑ රූප රාමු, දෙබස්, උච්චාරණය, ව්‍යාකරණ, පැවරුම් කට්ටල 3 සහ UBT විභාග 2 පිළිවෙළට ඉගෙන ගන්න.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowTextbookPdfModal(true)}
              className="px-4 py-2.5 rounded-xl text-xs font-extrabold text-[#092B63] bg-slate-100 hover:bg-slate-200 border border-slate-200 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-4 h-4" />
              <span>පාඩම 04 PDF පොත බලන්න</span>
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('practice_ubt')}
              className="px-4 py-2.5 rounded-xl text-xs font-extrabold text-white bg-[#092B63] hover:bg-[#164B9B] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Laptop className="w-4 h-4" />
              <span>පාඩම 04 UBT විභාග 2</span>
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
        lesson={CHAPTER4_TEACHER_LESSONS[activeTab]}
        playingKey={playingKey}
        activeSegmentIdx={activeSegmentIdx}
        onPlaySequence={playTeacherSequence}
        onPlaySingle={playKorean}
        onStop={stopAudio}
        guideKey={`ch4_guide_${activeTab}`}
      />

      {/* STEP 01 (p.80): Cover & Lesson Objectives */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-7 bg-slate-100">
                <img
                  src="/assets/chapter4/scenes/cover_hero.jpg"
                  alt="4. 동작과 사물 Actions and Objects textbook cover scene"
                  referrerPolicy="no-referrer"
                  className="w-full h-64 sm:h-80 lg:h-full object-cover"
                />
              </div>

              <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="text-xs font-bold text-[#C51D3A]">
                    පොතේ 80 වන පිටුව · 4. 동작과 사물 (Actions and Objects)
                  </div>

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => playKorean('지금 뭐 해요?', 'ch4_p80_q')}
                      className="w-full p-3.5 rounded-xl bg-amber-50 border border-amber-200 hover:border-amber-400 text-left flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div>
                        <div className="text-sm font-black text-slate-900">지금 뭐 해요?</div>
                        <div className="text-xs text-slate-600">දැන් මොකද කරන්නේ? (What are you doing now?)</div>
                      </div>
                      <Volume2 className="w-4 h-4 text-[#092B63] shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => playKorean('쇼핑해요.', 'ch4_p80_a')}
                      className="w-full p-3.5 rounded-xl bg-blue-50 border border-blue-200 hover:border-[#092B63] text-left flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div>
                        <div className="text-sm font-black text-[#092B63]">쇼핑해요.</div>
                        <div className="text-xs text-slate-600">බඩු ගන්නවා / සාප්පු යනවා. (I am shopping.)</div>
                      </div>
                      <Volume2 className="w-4 h-4 text-[#092B63] shrink-0" />
                    </button>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-black text-[#092B63]">학습 목표 · පාඩමේ ඉගෙනුම් අරමුණු</div>
                    <ul className="text-xs text-slate-700 space-y-1.5 leading-relaxed">
                      <li>• 일상적인 동작과 행동에 대해 묻고 답할 수 있다. (එදිනෙදා ක්‍රියාවන් පිළිබඳ විමසීම හා පිළිතුරු දීම)</li>
                      <li>• 먹는 음식이나 자주 보는 사물에 대해 말할 수 있다. (ආහාරපාන හා නිතර භාවිතා කරන දේවල් ගැන පැවසීම)</li>
                    </ul>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                    <div className="font-black text-amber-900">문법 ව්‍යාකරණ</div>
                    <div className="text-slate-700 mt-0.5">-아요/어요 · 을/를</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200">
                    <div className="font-black text-[#092B63]">어휘 වචන</div>
                    <div className="text-slate-700 mt-0.5">동사 10 · 명사 12</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                    <div className="font-black text-emerald-900">문화 සංස්කෘතිය</div>
                    <div className="text-slate-700 mt-0.5">한국의 좌식 문화</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 02 (p.81): Vocabulary 1 - Daily Action Verbs */}
      {activeTab === 'vocab1' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  어휘 1 · 일상 관련 동작 동사 10 (Book Page 81)
                </h3>
                <p className="text-xs text-slate-500">
                  ක්‍රියා පදයක් තෝරා එහි ශබ්දය හා වර්තමාන කාල (-아요/어요/해요) රූපය අසන්න.
                </p>
              </div>
              <div className="h-56 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center p-3">
                <img
                  src={selectedVerb.imageUrl}
                  alt={selectedVerb.dictionary}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200 flex items-center justify-between gap-3">
                <div>
                  <div className="text-lg font-black text-[#092B63]">
                    {selectedVerb.dictionary} → {selectedVerb.presentKo}{' '}
                    <span className="text-xs font-semibold text-slate-600">({selectedVerb.pronSi})</span>
                  </div>
                  <div className="text-xs font-bold text-slate-800">
                    {selectedVerb.meaningSi} · {selectedVerb.english}
                  </div>
                  <div className="text-xs text-slate-600 mt-1">
                    උදා: <strong>{selectedVerb.exampleKo}</strong> ({selectedVerb.exampleSi})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    playKorean(`${selectedVerb.dictionary}, ${selectedVerb.presentKo}. ${selectedVerb.exampleKo}`, `ch4_v_ex_${selectedVerb.id}`)
                  }
                  className="px-3.5 py-2.5 rounded-xl bg-[#092B63] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>අසන්න</span>
                </button>
              </div>

              <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2.5">
                <div className="text-xs font-black text-amber-900">
                  TIP · "장소 + 에 가다 / 오다" (ස්ථානයට යනවා / එනවා)
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  <strong>가다</strong> (යනවා) සහ <strong>오다</strong> (එනවා) ක්‍රියා සමඟ ගමනාන්තය පෙන්වීමට ස්ථානයට පසුව <strong>에</strong> යොදයි.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {placeGoExamples.map((ex, idx) => (
                    <button
                      key={ex.ko}
                      type="button"
                      onClick={() => {
                        setPlaceGoIdx(idx as 0 | 1 | 2);
                        playKorean(ex.ko, `ch4_tip_go_${idx}`);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                        placeGoIdx === idx
                          ? 'bg-[#092B63] text-white border-[#092B63]'
                          : 'bg-white text-slate-800 border-amber-300'
                      }`}
                    >
                      {ex.ko}
                    </button>
                  ))}
                </div>
                <div className="text-[11px] font-bold text-[#092B63]">
                  {placeGoExamples[placeGoIdx].ko} — {placeGoExamples[placeGoIdx].si}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h4 className="text-sm font-black text-slate-900">ක්‍රියා පද 10 (Book Page 81 Illustrations)</h4>
              <div className="grid grid-cols-2 sm:grid-cols-2 gap-3">
                {CHAPTER4_VERBS.map((v) => {
                  const sel = selectedVerb.id === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setSelectedVerb(v);
                        playKorean(`${v.dictionary}, ${v.presentKo}`, `ch4_v1_${v.id}`);
                      }}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                        sel
                          ? 'bg-blue-50 border-[#092B63]'
                          : 'bg-slate-50 border-slate-200 hover:bg-white hover:border-[#092B63]'
                      }`}
                    >
                      <div className="w-14 h-14 rounded-lg bg-white border border-slate-200 flex items-center justify-center p-1 shrink-0">
                        <img
                          src={v.imageUrl}
                          alt={v.dictionary}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-black text-[#092B63] truncate">{v.dictionary}</div>
                        <div className="text-[11px] font-bold text-slate-800 truncate">{v.meaningSi}</div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {v.presentKo} · {v.pronSi}
                        </div>
                      </div>
                      <Volume2 className="w-4 h-4 text-[#092B63] shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <h4 className="text-base font-black text-slate-900">
              그림과 알맞은 단어를 연결하세요 · පින්තූරයට අදාළ ක්‍රියාව හඳුනාගන්න (Book Page 81)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              {CHAPTER4_P81_MATCH_ITEMS.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => playKorean(item.korean, `ch4_p81_${item.id}`)}
                  className="p-3.5 rounded-xl bg-slate-50 hover:bg-blue-50/70 border border-slate-200 hover:border-[#092B63] text-left flex flex-col justify-between gap-2.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#C51D3A] tabular-nums">({idx + 1})</span>
                    <Volume2 className="w-4 h-4 text-[#092B63]" />
                  </div>
                  <div className="h-24 bg-white rounded-lg border border-slate-200 flex items-center justify-center p-1">
                    <img
                      src={item.imageUrl}
                      alt={item.korean}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div>
                    <div className="text-sm font-black text-[#092B63]">{item.korean}</div>
                    <div className="text-[11px] text-slate-600">{item.sinhala}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 03 (p.82): Grammar 1 - -아요/어요 */}
      {activeTab === 'grammar1' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                  문법 1 · Book Page 82
                </div>
                <h3 className="text-lg font-black text-slate-900">
                  -아요/어요 (වර්තමාන කාල ගෞරවනීය ප්‍රකාශනය)
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 space-y-1">
                  <div className="font-black text-[#092B63]">ㅏ, ㅗ → -아요</div>
                  <div className="text-slate-700">가다 → 가요 · 오다 → 와요 · 자다 → 자요</div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1">
                  <div className="font-black text-emerald-900">ㅓ, ㅜ, ㅣ → -어요</div>
                  <div className="text-slate-700">쉬다 → 쉬어요 · 먹다 → 먹어요</div>
                </div>
                <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1">
                  <div className="font-black text-amber-900">-하다 → -해요</div>
                  <div className="text-slate-700">일하다 → 일해요 · 공부하다 → 공부해요</div>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <div className="text-xs font-black text-slate-900">
                  1. 알맞은 것을 고르세요 · නිවැරදි ප්‍රත්‍යය තෝරන්න (Book Page 82)
                </div>
                {CHAPTER4_CONJUGATION_DRILLS.map((d) => {
                  const chosen = conjChoices[d.id];
                  const isOk = chosen === d.correct;
                  return (
                    <div
                      key={d.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="text-xs font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                        <span className="text-slate-400 tabular-nums">({d.id})</span>
                        <span className="font-black text-[#092B63]">{d.stem}</span>
                        <span>+</span>
                        {d.options.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => {
                              setConjChoices((prev) => ({ ...prev, [d.id]: opt }));
                              playKorean(d.resultKo, `ch4_g1_c_${d.id}`);
                            }}
                            className={`px-2.5 py-0.5 rounded-lg border text-xs font-black cursor-pointer ${
                              chosen === opt
                                ? opt === d.correct
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-[#C51D3A] text-white border-[#C51D3A]'
                                : 'bg-white text-[#092B63] border-slate-300'
                            }`}
                          >
                            -{opt}
                          </button>
                        ))}
                        <span>→ {d.resultKo}</span>
                      </div>
                      {chosen && (
                        <div className={`text-[11px] font-bold ${isOk ? 'text-emerald-700' : 'text-[#C51D3A]'}`}>
                          {isOk ? `නිවැරදියි · ${d.meaningSi}` : `-${d.correct} විය යුතුය`}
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
                  2. 그림을 보고 [보기]와 같이 대화하세요 · Book Page 82
                </div>
                <h3 className="text-base font-black text-slate-900">
                  පින්තූර බලා "지금 뭐 해요?" ප්‍රශ්නයට පිළිතුරු දෙන්න
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { id: 'exercise', img: '/assets/chapter4/verbs/exercise.jpg', q: '칼로 씨, 지금 뭐 해요?', a: '운동해요.', si: 'ව්‍යායාම කරනවා.', ex: true },
                  { id: 'sleep', img: '/assets/chapter4/verbs/sleep.jpg', q: '지금 뭐 해요?', a: '자요.', si: 'නිදා ගන්නවා.', ex: false },
                  { id: 'rest', img: '/assets/chapter4/verbs/rest.jpg', q: '지금 뭐 해요?', a: '쉬어요.', si: 'විවේක ගන්නවා.', ex: false },
                  { id: 'cook', img: '/assets/chapter4/verbs/cook.jpg', q: '지금 뭐 해요?', a: '요리해요.', si: 'උයනවා.', ex: false },
                  { id: 'call', img: '/assets/chapter4/verbs/call.jpg', q: '지금 뭐 해요?', a: '전화해요.', si: 'කෝල් කරනවා.', ex: false },
                ].map((card, i) => (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => playKorean(`${card.q} ${card.a}`, `ch4_g1_qa_${card.id}`)}
                    className="p-3 rounded-xl bg-slate-50 hover:bg-blue-50/70 border border-slate-200 hover:border-[#092B63] text-left flex items-center gap-3 cursor-pointer"
                  >
                    <div className="w-16 h-16 rounded-lg bg-white border border-slate-200 flex items-center justify-center p-1 shrink-0">
                      <img src={card.img} alt={card.a} referrerPolicy="no-referrer" className="w-full h-full object-contain" />
                    </div>
                    <div className="min-w-0 flex-1 text-xs space-y-0.5">
                      <div className="text-[10px] font-bold text-[#C51D3A]">
                        {card.ex ? '[보기]' : `(${i})`}
                      </div>
                      <div className="font-bold text-slate-700 truncate">{card.q}</div>
                      <div className="font-black text-[#092B63] text-sm">{card.a}</div>
                      <div className="text-[11px] text-slate-500">{card.si}</div>
                    </div>
                    <Volume2 className="w-4 h-4 text-[#092B63] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 04 (p.83): Dialogue 1 + Tip (뭐) + Practice + Pronunciation (ㅢ) */}
      {activeTab === 'dialogue1' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                  대화 1 · Book Page 83 (Track 43)
                </div>
                <h3 className="text-lg font-black text-slate-900">
                  පළමු දෙබස: ජින්සු (진수) සහ පුඔං (프엉)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => playDialogueSequentially(CHAPTER4_DIALOGUE_1, 'ch4_d1_full')}
                className={`px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  playingKey === 'ch4_d1_full'
                    ? 'bg-[#C51D3A] text-white'
                    : 'bg-[#092B63] text-white hover:bg-[#164B9B]'
                }`}
              >
                {playingKey === 'ch4_d1_full' ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>නවත්වන්න</span>
                  </>
                ) : (
                  <>
                    <Headphones className="w-4 h-4" />
                    <span>සම්පූර්ණ දෙබස අසන්න (Track 43)</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50">
                  <img
                    src="/assets/chapter4/scenes/dialogue1_scene.jpg"
                    alt="Cooking and exercising Dialogue 1 scene Book p.83"
                    referrerPolicy="no-referrer"
                    className="w-full h-auto object-cover"
                  />
                </div>
              </div>

              <div className="lg:col-span-7 space-y-2.5">
                {CHAPTER4_DIALOGUE_1.map((line, idx) => {
                  const isLineActive =
                    playingKey === `ch4_d1_${idx}` ||
                    (playingKey === 'ch4_d1_full' && activeSegmentIdx === idx);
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
                        onClick={() => playKorean(line.korean, `ch4_d1_${idx}`)}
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
                    onClick={() => setShowD1Answers((v) => !v)}
                    className="px-3 py-1 rounded-lg bg-white border border-slate-300 text-xs font-bold text-[#092B63] cursor-pointer"
                  >
                    {showD1Answers ? 'සඟවන්න' : 'පිළිතුරු පෙන්වන්න'}
                  </button>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                    <div className="font-bold">1. 다라 씨는 뭐 해요? (දාරා මොකද කරන්නේ?)</div>
                    {showD1Answers && <div className="text-[#092B63] font-black pt-1">→ 다라 씨는 요리해요.</div>}
                  </div>
                  <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                    <div className="font-bold">2. 닛차난 씨도 요리해요? (නිත්චනනුත් උයනවද?)</div>
                    {showD1Answers && <div className="text-[#092B63] font-black pt-1">→ 아니요, 닛차난 씨는 운동해요.</div>}
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2 text-xs">
                <div className="font-black text-amber-900">TIP · "뭐" = "무엇" (මොකක්ද / කුමක්ද)</div>
                <p className="text-slate-700 leading-relaxed">
                  <strong>뭐</strong> යනු <strong>무엇</strong> යන්නෙහි කෙටි කතාබහ රූපයයි. "뭐 해요?" යනු "මොකද කරන්නේ?" යන්නයි.
                </p>
                <div className="font-black text-[#092B63] pt-1">
                  예) 지금 뭐 해요? · 요리해요.
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-black text-slate-900">
                  제시된 표현을 활용하여 대화해 보세요 (Book Page 83 Practice)
                </h4>
                <div className="flex items-center gap-1 p-1 bg-white rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setD1PracticeIdx(0)}
                    className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                      d1PracticeIdx === 0 ? 'bg-[#092B63] text-white' : 'text-slate-600'
                    }`}
                  >
                    일하다 · 쉬다
                  </button>
                  <button
                    type="button"
                    onClick={() => setD1PracticeIdx(1)}
                    className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                      d1PracticeIdx === 1 ? 'bg-[#092B63] text-white' : 'text-slate-600'
                    }`}
                  >
                    공부하다 · 쇼핑하다
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-4 bg-white rounded-xl border border-slate-200 p-2">
                  <img
                    src="/assets/chapter4/scenes/dialogue1_practice.jpg"
                    alt="Factory break rest scene Book p.83"
                    referrerPolicy="no-referrer"
                    className="w-full h-36 object-cover rounded-lg"
                  />
                </div>
                <div className="md:col-span-8 bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 text-xs sm:text-sm">
                    {d1PracticeIdx === 0 ? (
                      <>
                        <div><strong>가:</strong> 아궁 씨는 뭐 해요? · <strong>나:</strong> 아궁 씨는 일해요.</div>
                        <div className="text-[#092B63] font-bold">
                          <strong>가:</strong> 마두 씨도 일해요? · <strong>나:</strong> 아니요, 마두 씨는 쉬어요.
                        </div>
                      </>
                    ) : (
                      <>
                        <div><strong>가:</strong> 유진 씨는 뭐 해요? · <strong>나:</strong> 유진 씨는 공부해요.</div>
                        <div className="text-[#092B63] font-bold">
                          <strong>가:</strong> 자하라 씨도 공부해요? · <strong>나:</strong> 아니요, 자하라 씨는 쇼핑해요.
                        </div>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      playKorean(
                        d1PracticeIdx === 0
                          ? '아궁 씨는 뭐 해요? 아궁 씨는 일해요. 마두 씨도 일해요? 아니요, 마두 씨는 쉬어요.'
                          : '유진 씨는 뭐 해요? 유진 씨는 공부해요. 자하라 씨도 공부해요? 아니요, 자하라 씨는 쇼핑해요.',
                        `ch4_d1_pr_${d1PracticeIdx}`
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
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#092B63]">
                  발음 · Book Page 83 Pronunciation (Track 44)
                </div>
                <h3 className="text-base sm:text-lg font-black text-slate-900">
                  "ㅢ" ස්වරයේ උච්චාරණ නීති 2 (මුලින් [의] · ව්‍යංජනයක් සමඟ [이])
                </h3>
              </div>
              <button
                type="button"
                onClick={() => playKorean('의자, 의미, 의지. 희망, 흰색, 띄어쓰기.', 'ch4_pron_all')}
                className="px-3.5 py-2 rounded-xl bg-[#092B63] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer self-start"
              >
                <Volume2 className="w-4 h-4" />
                <span>සියල්ල අසන්න (Track 44)</span>
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="text-xs font-black text-[#092B63]">(1) ㅇ සමඟ මුලින් පැමිණි විට [의] ලෙස</div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { ko: '의자', pron: '[의자]', si: 'පුටුව' },
                    { ko: '의미', pron: '[의미]', si: 'අර්ථය' },
                    { ko: '의지', pron: '[의지]', si: 'අධිෂ්ඨානය' },
                  ].map((w) => (
                    <button
                      key={w.ko}
                      type="button"
                      onClick={() => playKorean(w.ko, `ch4_pr_${w.ko}`)}
                      className="p-2.5 rounded-lg bg-white border border-slate-200 hover:border-[#092B63] text-center cursor-pointer"
                    >
                      <div className="text-base font-black text-[#092B63]">{w.ko}</div>
                      <div className="text-[10px] font-bold text-slate-500">{w.pron}</div>
                      <div className="text-[11px] text-slate-700">{w.si}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="text-xs font-black text-[#C51D3A]">(2) ව්‍යංජනයක් සමඟ පැමිණි විට [이] ලෙස</div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { ko: '희망', pron: '[히망]', si: 'බලාපොරොත්තුව' },
                    { ko: '흰색', pron: '[힌색]', si: 'සුදු පාට' },
                    { ko: '띄어쓰기', pron: '[띠어쓰기]', si: 'හිස්තැන් තැබීම' },
                  ].map((w) => (
                    <button
                      key={w.ko}
                      type="button"
                      onClick={() => playKorean(w.ko, `ch4_pr_${w.ko}`)}
                      className="p-2.5 rounded-lg bg-white border border-slate-200 hover:border-[#092B63] text-center cursor-pointer"
                    >
                      <div className="text-base font-black text-[#092B63]">{w.ko}</div>
                      <div className="text-[10px] font-bold text-[#C51D3A]">{w.pron}</div>
                      <div className="text-[11px] text-slate-700">{w.si}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 05 (p.84): Vocabulary 2 - Everyday Nouns */}
      {activeTab === 'vocab2' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-900">
                  어휘 2 · 일상 관련 명사 12 (Book Page 84)
                </h3>
                <p className="text-xs text-slate-500">
                  먹다 (කනවා) · 마시다 (බොනවා) · 보다 (බලනවා) · 읽다 (කියවනවා) යන ක්‍රියා 4 සමඟ යෙදෙන නාම පද.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['all', '먹다', '마시다', '보다', '읽다'] as const).map((grp) => (
                  <button
                    key={grp}
                    type="button"
                    onClick={() => setNounFilterVerb(grp)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                      nounFilterVerb === grp
                        ? 'bg-[#092B63] text-white border-[#092B63]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white'
                    }`}
                  >
                    {grp === 'all' ? 'සියල්ල (12)' : grp}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-5 space-y-3">
                <div className="h-52 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center p-3">
                  <img
                    src={selectedNoun.imageUrl}
                    alt={selectedNoun.korean}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-lg font-black text-[#092B63]">
                      {selectedNoun.korean}{' '}
                      <span className="text-xs font-semibold text-slate-600">({selectedNoun.pronSi})</span>
                    </div>
                    <div className="text-xs font-bold text-slate-800">
                      {selectedNoun.meaningSi} · {selectedNoun.english}
                    </div>
                    <div className="text-xs text-[#C51D3A] font-black mt-1">
                      {selectedNoun.korean}{selectedNoun.particle} {selectedNoun.verbPresentKo}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      playKorean(`${selectedNoun.korean}, ${selectedNoun.korean}${selectedNoun.particle} ${selectedNoun.verbPresentKo}`, `ch4_n_sel_${selectedNoun.id}`)
                    }
                    className="px-3.5 py-2.5 rounded-xl bg-[#092B63] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>අසන්න</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { ko: '지금', si: 'දැන් (Now)' },
                    { ko: '오늘', si: 'අද (Today)' },
                  ].map((tm) => (
                    <button
                      key={tm.ko}
                      type="button"
                      onClick={() => playKorean(tm.ko, `ch4_tm_${tm.ko}`)}
                      className="p-3 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 text-left flex items-center justify-between cursor-pointer"
                    >
                      <div>
                        <div className="text-sm font-black text-[#092B63]">{tm.ko}</div>
                        <div className="text-[11px] text-slate-600">{tm.si}</div>
                      </div>
                      <Volume2 className="w-4 h-4 text-[#092B63]" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {CHAPTER4_NOUNS.filter((n) => nounFilterVerb === 'all' || n.verbKo === nounFilterVerb).map(
                  (item) => {
                    const sel = selectedNoun.id === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSelectedNoun(item);
                          playKorean(`${item.korean}${item.particle} ${item.verbPresentKo}`, `ch4_v2_${item.id}`);
                        }}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                          sel
                            ? 'bg-blue-50 border-[#092B63]'
                            : 'bg-slate-50 border-slate-200 hover:bg-white hover:border-[#092B63]'
                        }`}
                      >
                        <div className="h-16 bg-white rounded-lg border border-slate-200 flex items-center justify-center p-1">
                          <img
                            src={item.imageUrl}
                            alt={item.korean}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-contain"
                          />
                        </div>
                        <div>
                          <div className="text-sm font-black text-[#092B63] truncate">{item.korean}</div>
                          <div className="text-[11px] font-bold text-slate-800 truncate">{item.meaningSi}</div>
                          <div className="text-[10px] text-[#C51D3A] font-bold">{item.verbKo}</div>
                        </div>
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2 text-xs">
              <div className="font-black text-amber-900">
                TIP · 모음 축약 (ස්වර සංකෝචනය · Vowel Contraction in -아요/어요)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-slate-800 font-bold pt-1">
                <div className="p-2 rounded-lg bg-white border border-amber-200">ㅏ + ㅏ → ㅏ (가+아요 → 가요)</div>
                <div className="p-2 rounded-lg bg-white border border-amber-200">ㅗ + ㅏ → ㅘ (보+아요 → 봐요)</div>
                <div className="p-2 rounded-lg bg-white border border-amber-200">ㅜ + ㅓ → ㅝ (배우+어요 → 배워요)</div>
                <div className="p-2 rounded-lg bg-white border border-amber-200">ㅣ + ㅓ → ㅕ (마시+어요 → 마셔요)</div>
              </div>
            </div>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 06 (p.85): Grammar 2 - 을/를 */}
      {activeTab === 'grammar2' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                  문법 2 · Book Page 85
                </div>
                <h3 className="text-lg font-black text-slate-900">
                  을/를 (කර්ම නිපාතය · Object Particle)
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-1">
                  <div className="text-sm font-black text-[#092B63]">받침 ○ → 을</div>
                  <div className="text-xs text-slate-700">밥 → 밥을 먹어요 · 물 → 물을 마셔요 · 책 → 책을 읽어요</div>
                </div>
                <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1">
                  <div className="text-sm font-black text-emerald-900">받침 × → 를</div>
                  <div className="text-xs text-slate-700">커피 → 커피를 마셔요 · 사과 → 사과를 먹어요</div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs space-y-1">
                <div className="font-black text-amber-900">TIP · "동작 명사 + 을/를 하다"</div>
                <p className="text-slate-700">
                  일하다 = 일을 하다 · 공부하다 = 공부를 하다 · 운동하다 = 운동을 하다 · 요리하다 = 요리를 하다
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-black text-slate-900">
                  1. [보기]와 같이 문장을 완성하세요 · නිවැරදි නාම පදය තෝරන්න (Book Page 85)
                </div>
                {CHAPTER4_OBJECT_DRILLS.map((d) => {
                  const chosen = objChoices[d.id];
                  const isOk = chosen === d.noun;
                  return (
                    <div
                      key={d.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="text-xs font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                        <span className="text-slate-400 tabular-nums">({d.id})</span>
                        {d.options.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => {
                              setObjChoices((prev) => ({ ...prev, [d.id]: opt }));
                              playKorean(`${d.noun}${d.particle} ${d.verb}`, `ch4_o_d_${d.id}`);
                            }}
                            className={`px-2.5 py-0.5 rounded-lg border text-xs font-black cursor-pointer ${
                              chosen === opt
                                ? opt === d.noun
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-[#C51D3A] text-white border-[#C51D3A]'
                                : 'bg-white text-[#092B63] border-slate-300'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                        <span>{d.particle} {d.verb}.</span>
                      </div>
                      {chosen && (
                        <div className={`text-[11px] font-bold ${isOk ? 'text-emerald-700' : 'text-[#C51D3A]'}`}>
                          {isOk ? `${d.noun}${d.particle} ${d.verb}` : `${d.noun} තෝරන්න`}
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
                  2. 그림을 보고 [보기]와 같이 대화해 보세요 · Sentence Builder (Book Page 85)
                </div>
                <h3 className="text-base font-black text-slate-900">
                  පින්තූර 8 ඇසුරෙන් "지금 뭐 해요?" වාක්‍ය සාදන්න
                </h3>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {builderNouns.map((n, idx) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setBuilderNounIdx(idx)}
                    className={`p-2 rounded-xl border text-center cursor-pointer transition-colors ${
                      builderNounIdx === idx
                        ? 'bg-[#092B63] text-white border-[#092B63]'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-white'
                    }`}
                  >
                    <div className="h-12 bg-white rounded-lg p-1 flex items-center justify-center mb-1">
                      <img src={n.imageUrl} alt={n.korean} referrerPolicy="no-referrer" className="h-full w-full object-contain" />
                    </div>
                    <div className="text-xs font-black">{n.korean}</div>
                  </button>
                ))}
              </div>

              <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 flex items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-slate-600">가: 지금 뭐 해요?</div>
                  <div className="text-base font-black text-[#092B63]">나: {builtObjectSentenceKo}</div>
                  <div className="text-xs text-slate-600">{builtObjectSentenceSi}</div>
                </div>
                <button
                  type="button"
                  onClick={() => playKorean(`지금 뭐 해요? ${builtObjectSentenceKo}`, 'ch4_obj_build')}
                  className="px-4 py-2.5 rounded-xl bg-[#092B63] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>අසන්න</span>
                </button>
              </div>
            </div>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 07 (p.86): Dialogue 2 + Practice + Useful Expression */}
      {activeTab === 'dialogue2' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                  대화 2 · Book Page 86 (Track 45)
                </div>
                <h3 className="text-lg font-black text-slate-900">
                  දෙවන දෙබස: පුඔං (프엉) සහ වංමින් (왕민)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => playDialogueSequentially(CHAPTER4_DIALOGUE_2, 'ch4_d2_full')}
                className={`px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  playingKey === 'ch4_d2_full'
                    ? 'bg-[#C51D3A] text-white'
                    : 'bg-[#092B63] text-white hover:bg-[#164B9B]'
                }`}
              >
                {playingKey === 'ch4_d2_full' ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>නවත්වන්න</span>
                  </>
                ) : (
                  <>
                    <Headphones className="w-4 h-4" />
                    <span>සම්පූර්ණ දෙබස අසන්න (Track 45)</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50">
                  <img
                    src="/assets/chapter4/scenes/dialogue2_scene.jpg"
                    alt="Watching TV and eating rice Dialogue 2 scene Book p.86"
                    referrerPolicy="no-referrer"
                    className="w-full h-auto object-cover"
                  />
                </div>
              </div>

              <div className="lg:col-span-7 space-y-2.5">
                {CHAPTER4_DIALOGUE_2.map((line, idx) => {
                  const isLineActive =
                    playingKey === `ch4_d2_${idx}` ||
                    (playingKey === 'ch4_d2_full' && activeSegmentIdx === idx);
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
                        onClick={() => playKorean(line.korean, `ch4_d2_${idx}`)}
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
                  <div className="font-bold">1. 왕민 씨는 지금 뭐 해요?</div>
                  {showD2Answers && <div className="text-[#092B63] font-black pt-1">→ 텔레비전을 봐요.</div>}
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                  <div className="font-bold">2. 프엉 씨도 텔레비전을 봐요?</div>
                  {showD2Answers && <div className="text-[#092B63] font-black pt-1">→ 아니요, 밥을 먹어요.</div>}
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-black text-slate-900">
                  제시된 표현을 활용하여 대화해 보세요 (Book Page 86 Practice)
                </h4>
                <div className="flex items-center gap-1 p-1 bg-white rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setD2PracticeIdx(0)}
                    className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                      d2PracticeIdx === 0 ? 'bg-[#092B63] text-white' : 'text-slate-600'
                    }`}
                  >
                    우유 · 커피
                  </button>
                  <button
                    type="button"
                    onClick={() => setD2PracticeIdx(1)}
                    className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                      d2PracticeIdx === 1 ? 'bg-[#092B63] text-white' : 'text-slate-600'
                    }`}
                  >
                    책 · 신문
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-4 bg-white rounded-xl border border-slate-200 p-2">
                  <img
                    src="/assets/chapter4/scenes/dialogue2_practice.jpg"
                    alt="Drinking milk coffee reading newspaper Book p.86"
                    referrerPolicy="no-referrer"
                    className="w-full h-36 object-cover rounded-lg"
                  />
                </div>
                <div className="md:col-span-8 bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 text-xs sm:text-sm">
                    {d2PracticeIdx === 0 ? (
                      <>
                        <div><strong>가:</strong> 민민아웅 씨, 지금 뭐 해요? · <strong>나:</strong> 저는 우유를 마셔요.</div>
                        <div className="text-[#092B63] font-bold">
                          <strong>나:</strong> 다라 씨도 우유를 마셔요? · <strong>가:</strong> 아니요, 저는 커피를 마셔요.
                        </div>
                      </>
                    ) : (
                      <>
                        <div><strong>가:</strong> 자하라 씨, 지금 뭐 해요? · <strong>나:</strong> 저는 책을 읽어요.</div>
                        <div className="text-[#092B63] font-bold">
                          <strong>나:</strong> 아지자 씨도 책을 읽어요? · <strong>가:</strong> 아니요, 저는 신문을 읽어요.
                        </div>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      playKorean(
                        d2PracticeIdx === 0
                          ? '민민아웅 씨, 지금 뭐 해요? 저는 우유를 마셔요. 다라 씨도 우유를 마셔요? 아니요, 저는 커피를 마셔요.'
                          : '자하라 씨, 지금 뭐 해요? 저는 책을 읽어요. 아지자 씨도 책을 읽어요? 아니요, 저는 신문을 읽어요.',
                        `ch4_d2_pr_${d2PracticeIdx}`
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
                유용한 표현 · Useful Expression (Book Page 86 · Track 46)
              </div>
              <div className="text-xl font-black text-[#092B63]">어서 오세요.</div>
              <p className="text-xs text-slate-700 leading-relaxed max-w-2xl">
                වෙළඳසැලකට හෝ නිවසකට පැමිණෙන අමුත්තන් "සාදරයෙන් පිළිගනිමු (Welcome)" යැයි පිළිගැනීමේදී භාවිතා කරයි.
                <br />
                <strong>가:</strong> 어서 오세요. 뭐 찾으세요? · <strong>나:</strong> 휴지 있어요?
              </p>
            </div>
            <button
              type="button"
              onClick={() => playKorean('어서 오세요. 뭐 찾으세요? 휴지 있어요?', 'ch4_t46')}
              className="px-4 py-2.5 rounded-xl bg-[#092B63] text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer shrink-0"
            >
              <Volume2 className="w-4 h-4" />
              <span>Track 46 අසන්න</span>
            </button>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 08 (p.87): Culture - Floor Sitting Culture */}
      {activeTab === 'culture' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                문화와 정보 · Book Page 87
              </div>
              <h3 className="text-lg font-black text-slate-900">
                한국의 좌식 문화 (කොරියානු බිම වාඩිවීමේ සංස්කෘතිය සහ 온돌)
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {CHAPTER4_CULTURE_ITEMS.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-3">
                    <div className="h-52 rounded-lg overflow-hidden border border-slate-200 bg-white">
                      <img
                        src={item.imageUrl}
                        alt={item.titleKo}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="text-sm font-black text-[#092B63]">{item.titleKo}</div>
                      <div className="text-xs font-bold text-[#C51D3A]">{item.titleSi}</div>
                      <p className="text-xs text-slate-700 leading-relaxed">{item.bodySi}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => playKorean(item.audioKo, `ch4_cult_${item.id}`)}
                    className="text-xs font-extrabold text-[#092B63] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>කොරියානු විස්තරය අසන්න</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-3">
            <h4 className="text-sm sm:text-base font-black text-[#092B63]">
              확인해요 · ස්වයං ඇගයීම (Self Assessment · Book Page 87)
            </h4>
            <div className="space-y-2">
              {[
                { ko: '일상적인 동작과 행동에 대해 묻고 답할 수 있다.', si: 'එදිනෙදා ක්‍රියාවන් පිළිබඳ විමසීමට හා පිළිතුරු දීමට හැකිය.' },
                { ko: '먹는 음식이나 자주 보는 사물에 대해 말할 수 있다.', si: 'ආහාර හා නිතර භාවිතා කරන වස්තූන් ගැන පැවසීමට හැකිය.' },
                { ko: '한국의 좌식 문화를 이해하고 설명할 수 있다.', si: 'කොරියානු 좌식 හා 온돌 සංස්කෘතිය පැහැදිලි කිරීමට හැකිය.' },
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

      {/* STEP 09 (p.88–89): 2 UBT Exams + 3 Assignments */}
      {activeTab === 'practice_ubt' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                EPS-TOPIK Reading & Listening (Book p.88–89 Model)
              </div>
              <h3 className="text-lg sm:text-xl font-black text-slate-900">
                හතරවන පාඩමට අදාළ UBT විභාග 2 (ප්‍රශ්න 20 බැගින් · සැබෑ පොතේ රූප සමඟ)
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                4. 동작과 사물 පාඩමේ පොතෙන් ලබාගත් සැබෑ රූප රාමු සමඟ Reading 10 + Listening 10 බැගින් සැකසූ UBT විභාග පත්‍ර 2 මෙතැනින් අරඹන්න.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {CHAPTER4_UBT_EXAMS.map((ex, idx) => (
                <div
                  key={ex.id}
                  className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-[#C51D3A]">
                      <span>Chapter 04 UBT Mock 0{idx + 1}</span>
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
                හතරවන පාඩමේ පැවරුම් කට්ටල 3 (Chapter 04 Assignments)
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
                  { id: 'set1' as const, label: 'පැවරුම A · ක්‍රියා පද & 아요/어요', count: CHAPTER4_ASSIGNMENT_SET_1.length },
                  { id: 'set2' as const, label: 'පැවරුම B · නාම පද 12 & 을/를', count: CHAPTER4_ASSIGNMENT_SET_2.length },
                  { id: 'set3' as const, label: 'පැවරුම C · 좌식/온돌 & ශ්‍රවණ', count: CHAPTER4_ASSIGNMENT_SET_3.length },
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
            title="New Syllabus 04 · 4. 동작과 사물 (Pages 80–89)"
            rawPdfUrl={CHAPTER4_TEXTBOOK_PDF_URL}
            downloadUrl={null}
            onClose={() => setShowTextbookPdfModal(false)}
          />
        </Suspense>
      )}
    </div>
  );
};
