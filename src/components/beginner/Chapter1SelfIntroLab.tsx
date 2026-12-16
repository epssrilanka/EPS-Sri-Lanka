import React, { Suspense, useEffect, useState } from 'react';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { useApp } from '../../context/AppContext';
import {
  CHAPTER1_ASSIGNMENT_SET_1,
  CHAPTER1_ASSIGNMENT_SET_2,
  CHAPTER1_ASSIGNMENT_SET_3,
  CHAPTER1_CORE_WORDS_1,
  CHAPTER1_CORE_WORDS_2,
  CHAPTER1_COUNTRIES,
  CHAPTER1_DIALOGUE_1,
  CHAPTER1_DIALOGUE_2,
  CHAPTER1_OCCUPATIONS,
  CHAPTER1_P51_MATCH_ITEMS,
  CHAPTER1_P52_PRACTICE_CARDS,
  CHAPTER1_P54_MATCH_ITEMS,
  CHAPTER1_P55_EUN_NEUN_DRILLS,
  CHAPTER1_P55_SPEAK_ITEMS,
  CHAPTER1_TEACHER_LESSONS,
  CHAPTER1_TEXTBOOK_PDF_URL,
  type Chapter1CountryItem,
  type Chapter1OccupationItem,
} from '../../data/beginnerCourse/chapter1SelfIntroData';
import { CHAPTER1_UBT_EXAMS } from '../../data/chapter1UbtExams';
import {
  AlienRegistrationCardDiagram,
  CountryFlagSvg,
  GreetingEtiquetteIllustrationSvg,
  OccupationIllustrationSvg,
  VowelMouthDiagramSvg,
} from './Chapter1Illustrations';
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
  Flag,
  Handshake,
  Headphones,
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

interface Chapter1SelfIntroLabProps {
  bestAssignmentScore?: number;
  onSaveAssignmentScore: (score: number, total: number) => void;
  visitedTabs?: string[];
  completedSets?: string[];
  savedSetScores?: Record<string, number>;
  onVisitTab?: (tabId: string) => void;
  onCompleteAssignmentSet?: (setKey: 'set1' | 'set2' | 'set3', score: number) => void;
}

type Chapter1Tab =
  | 'overview'
  | 'countries'
  | 'grammar1'
  | 'dialogue1'
  | 'occupations'
  | 'grammar2'
  | 'dialogue2'
  | 'culture'
  | 'practice_ubt';

type AssignmentSetKey = 'set1' | 'set2' | 'set3';

const TAB_ORDER: {
  id: Chapter1Tab;
  stepNum: string;
  pageLabel: string;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'overview', stepNum: '01', pageLabel: 'p.50', label: 'හැඳින්වීම', icon: BookOpen },
  { id: 'countries', stepNum: '02', pageLabel: 'p.51', label: '어휘 1 · රටවල් 18', icon: Flag },
  { id: 'grammar1', stepNum: '03', pageLabel: 'p.52', label: '문법 1 · 입니다/입니까?', icon: MessageSquare },
  { id: 'dialogue1', stepNum: '04', pageLabel: 'p.53', label: '대화 1 & 발음', icon: Headphones },
  { id: 'occupations', stepNum: '05', pageLabel: 'p.54', label: '어휘 2 · රැකියා 16', icon: Briefcase },
  { id: 'grammar2', stepNum: '06', pageLabel: 'p.55', label: '문법 2 · 은/는', icon: BookOpen },
  { id: 'dialogue2', stepNum: '07', pageLabel: 'p.56', label: '대화 2 & 표현', icon: Headphones },
  { id: 'culture', stepNum: '08', pageLabel: 'p.57', label: '문화 · ආචාර සමාචාර', icon: Handshake },
  { id: 'practice_ubt', stepNum: '09', pageLabel: 'p.58–59', label: 'පැවරුම් & UBT විභාග 2', icon: Laptop },
];

export const Chapter1SelfIntroLab: React.FC<Chapter1SelfIntroLabProps> = ({
  bestAssignmentScore,
  onSaveAssignmentScore,
  visitedTabs = [],
  completedSets = [],
  savedSetScores,
  onVisitTab,
  onCompleteAssignmentSet,
}) => {
  const { setActiveExamId, setActiveView } = useApp();
  const sriLankaIndex = Math.max(
    0,
    CHAPTER1_COUNTRIES.findIndex((c) => c.id === 'sri_lanka')
  );

  const [activeTab, setActiveTab] = useState<Chapter1Tab>('overview');
  const [selectedCountry, setSelectedCountry] = useState<Chapter1CountryItem>(
    CHAPTER1_COUNTRIES[sriLankaIndex]
  );
  const [selectedOccupation, setSelectedOccupation] = useState<Chapter1OccupationItem>(
    CHAPTER1_OCCUPATIONS[3]
  );
  const [builderName, setBuilderName] = useState('다린두');
  const [builderCountryIdx, setBuilderCountryIdx] = useState(sriLankaIndex);

  // p.51 & p.54 matching drills
  const [p51SelectedId, setP51SelectedId] = useState<string | null>(null);
  const [p51MatchedIds, setP51MatchedIds] = useState<string[]>([]);
  const [p54SelectedId, setP54SelectedId] = useState<string | null>(null);
  const [p54MatchedIds, setP54MatchedIds] = useState<string[]>([]);

  // p.53 & p.56 "Answer Me!" toggles + practice switcher
  const [showD1Answers, setShowD1Answers] = useState(false);
  const [d1PracticePerson, setD1PracticePerson] = useState<'phuong' | 'darindu'>('phuong');
  const [showD2Answers, setShowD2Answers] = useState(false);
  const [d2PracticePerson, setD2PracticePerson] = useState<'riri' | 'bat'>('riri');

  // p.55 Grammar 2 drill choices
  const [p55Choices, setP55Choices] = useState<Record<number, '은' | '는'>>({});

  // p.57 Self assessment checkboxes
  const [selfChecks, setSelfChecks] = useState<Record<number, boolean>>({
    0: false,
    1: false,
    2: false,
  });

  // p.58–59 Assignments & UBT tabs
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

  const { playingKey, activeSegmentIdx, playKorean, playTeacherSequence, stopAudio } =
    useKoreanAudio();

  const currentStepIdx = TAB_ORDER.findIndex((t) => t.id === activeTab);
  const prevStep = currentStepIdx > 0 ? TAB_ORDER[currentStepIdx - 1] : null;
  const nextStep = currentStepIdx < TAB_ORDER.length - 1 ? TAB_ORDER[currentStepIdx + 1] : null;

  const handleTabChange = (next: Chapter1Tab) => {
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
      CHAPTER1_ASSIGNMENT_SET_1.length +
      CHAPTER1_ASSIGNMENT_SET_2.length +
      CHAPTER1_ASSIGNMENT_SET_3.length;
    onSaveAssignmentScore(totalEarned, totalCount);
  };

  const handleLaunchChapterUbtExam = (examId: string) => {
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

  const builderCountry = CHAPTER1_COUNTRIES[builderCountryIdx] || CHAPTER1_COUNTRIES[sriLankaIndex];
  const builderSentenceKo = `안녕하세요? ${builderName.trim() || '다린두'}입니다. ${builderCountry.korean} 사람입니다.`;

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
          title: 'පැවරුම A · රටවල් කොඩි සහ 입니다/입니까? · 은/는',
          subtitle: 'නව විෂය නිර්දේශ පළමු පාඩමේ රටවල් 18 සහ මූලික ව්‍යාකරණ පරීක්ෂාව.',
          questions: CHAPTER1_ASSIGNMENT_SET_1,
        }
      : activeAssignmentSet === 'set2'
      ? {
          title: 'පැවරුම B · රැකියා නාම 16 සහ සංවාද පුහුණුව',
          subtitle: 'රැකියා නාම, 네/아니요 පිළිතුරු සහ දෙබස් අවබෝධය පරීක්ෂා කරන්න.',
          questions: CHAPTER1_ASSIGNMENT_SET_2,
        }
      : {
          title: 'පැවරුම C · කොරියානු ආචාර සමාචාර, හැඳුනුම්පත සහ ශ්‍රවණ',
          subtitle: '인사 예절, 외국인 등록증 සහ පළමු පාඩමේ ශ්‍රවණ ප්‍රශ්න පුහුණුව.',
          questions: CHAPTER1_ASSIGNMENT_SET_3,
        };

  return (
    <div className="space-y-6">
      {/* Chapter 01 Top Header & Exact Book Sequence Navigation */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#C51D3A]">
              <span>2026–2027 නව විෂය නිර්දේශය</span>
              <span aria-hidden="true">·</span>
              <span>පොතේ පළමු පාඩමේ අනුපිළිවෙළ (Pages 50–59)</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-[#092B63]">
              1. 자기소개 (Self Introduction · තමන්ව හඳුන්වා දීම)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-3xl leading-relaxed">
              පොතේ 50 පිටුවේ සිට 59 පිටුව දක්වා ඇති සැබෑ රූප රාමු, දෙබස්, උච්චාරණය, ව්‍යාකරණ, පැවරුම් කට්ටල 3 සහ UBT විභාග 2 පිළිවෙළට ඉගෙන ගන්න.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowTextbookPdfModal(true)}
              className="px-4 py-2.5 rounded-xl text-xs font-extrabold text-[#092B63] bg-slate-100 hover:bg-slate-200 border border-slate-200 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-4 h-4" />
              <span>පාඩම 01 PDF පොත බලන්න</span>
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('practice_ubt')}
              className="px-4 py-2.5 rounded-xl text-xs font-extrabold text-white bg-[#092B63] hover:bg-[#164B9B] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Laptop className="w-4 h-4" />
              <span>පාඩම 01 UBT විභාග 2</span>
            </button>
          </div>
        </div>

        {/* 9 Sequential Book-Order Steps */}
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
        lesson={CHAPTER1_TEACHER_LESSONS[activeTab]}
        playingKey={playingKey}
        activeSegmentIdx={activeSegmentIdx}
        onPlaySequence={playTeacherSequence}
        onPlaySingle={playKorean}
        onStop={stopAudio}
        guideKey={`ch1_guide_${activeTab}`}
      />

      {/* STEP 01 (p.50): Cover Photo, Intro Bubbles & Learning Objectives */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-7 bg-slate-100">
                <img
                  src="/assets/chapter1/scenes/cover_hero.jpg"
                  alt="1. 자기소개 Self Introduction textbook cover scene"
                  referrerPolicy="no-referrer"
                  className="w-full h-64 sm:h-80 lg:h-full object-cover"
                />
              </div>

              <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="text-xs font-bold text-[#C51D3A]">
                    පොතේ 50 වන පිටුව · 1. 자기소개 (Self Introduction)
                  </div>

                  {/* Cover Dialogue Bubbles with Audio */}
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => playKorean('어느 나라 사람입니까?', 'p50_q')}
                      className="w-full p-3.5 rounded-xl bg-amber-50 border border-amber-200 hover:border-amber-400 text-left flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div>
                        <div className="text-sm font-black text-slate-900">어느 나라 사람입니까?</div>
                        <div className="text-xs text-slate-600">ඔබ කුමන රටේ කෙනෙක්ද? (Where are you from?)</div>
                      </div>
                      <Volume2 className="w-4 h-4 text-[#092B63] shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => playKorean('저는 네팔 사람입니다.', 'p50_a')}
                      className="w-full p-3.5 rounded-xl bg-blue-50 border border-blue-200 hover:border-[#092B63] text-left flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div>
                        <div className="text-sm font-black text-[#092B63]">저는 네팔 사람입니다.</div>
                        <div className="text-xs text-slate-600">මම නේපාල ජාතිකයෙක්මි. (I am from Nepal.)</div>
                      </div>
                      <Volume2 className="w-4 h-4 text-[#092B63] shrink-0" />
                    </button>
                  </div>

                  {/* Learning Objectives */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-black text-[#092B63]">
                      학습 목표 · පාඩමේ ඉගෙනුම් අරමුණු
                    </div>
                    <ul className="text-xs text-slate-700 space-y-1.5 leading-relaxed">
                      <li>• 어느 나라 사람인지 묻고 대답할 수 있다. (රට විමසීම හා පිළිතුරු දීම)</li>
                      <li>• 직업이 무엇인지 묻고 대답할 수 있다. (රැකියාව විමසීම හා පිළිතුරු දීම)</li>
                    </ul>
                  </div>
                </div>

                {/* Syllabus Summary Grid */}
                <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                    <div className="font-black text-amber-900">문법 ව්‍යාකරණ</div>
                    <div className="text-slate-700 mt-0.5">입니다/입니까? · 은/는</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200">
                    <div className="font-black text-[#092B63]">어휘 වචන</div>
                    <div className="text-slate-700 mt-0.5">රටවල් 18 · රැකියා 16</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                    <div className="font-black text-emerald-900">문화 සංස්කෘතිය</div>
                    <div className="text-slate-700 mt-0.5">한국의 인사 예절</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 02 (p.51): Vocabulary 1 - 18 Countries & Matching */}
      {activeTab === 'countries' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  어휘 1 · 나라 이름 රටවල් 18 සහ ජාතික කොඩි (Book Page 51)
                </h3>
                <p className="text-xs text-slate-500">
                  පොතේ ඇති පිළිවෙළට සියලුම රටවල් 18 දක්වා ඇත. කොඩියක් මත ක්ලික් කර කොරියානු උච්චාරණය අසන්න.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {CHAPTER1_COUNTRIES.map((item) => {
                  const isSelected = selectedCountry.id === item.id;
                  const isPlaying = playingKey === `country_${item.id}`;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedCountry(item);
                        playKorean(item.korean, `country_${item.id}`);
                      }}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                        isSelected
                          ? 'bg-blue-50/80 border-[#092B63]'
                          : 'bg-slate-50/60 border-slate-200 hover:bg-white hover:border-slate-300'
                      }`}
                    >
                      <CountryFlagSvg country={item.id} className="w-12 h-8" />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-black text-[#092B63] truncate">
                          {item.korean}
                        </div>
                        <div className="text-[11px] font-bold text-slate-700 truncate">
                          {item.sinhalaName}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {item.sinhalaPron}
                        </div>
                      </div>
                      <Volume2
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isPlaying ? 'text-[#C51D3A]' : 'text-slate-400'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Country + Core Words 1 */}
            <div className="space-y-5">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-3.5">
                  <CountryFlagSvg country={selectedCountry.id} className="w-16 h-11" />
                  <div>
                    <div className="text-2xl font-black text-[#092B63]">{selectedCountry.korean}</div>
                    <div className="text-xs font-bold text-slate-600">
                      {selectedCountry.sinhalaName} · {selectedCountry.english}
                    </div>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                  <div className="font-bold text-slate-800">
                    සිංහල උච්චාරණය: <span className="text-[#092B63]">{selectedCountry.sinhalaPron}</span>
                  </div>
                  <p className="text-slate-600 leading-relaxed">{selectedCountry.teacherNoteSi}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    playKorean(`저는 ${selectedCountry.korean} 사람입니다.`, `country_ex_${selectedCountry.id}`)
                  }
                  className="w-full py-2.5 px-4 rounded-xl bg-[#092B63] text-white text-xs font-extrabold hover:bg-[#164B9B] inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>저는 {selectedCountry.korean} 사람입니다.</span>
                </button>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                <h4 className="text-sm font-black text-slate-900">
                  පොතේ 51 පිටුවේ අමතර මූලික වචන
                </h4>
                <div className="space-y-2">
                  {CHAPTER1_CORE_WORDS_1.map((w) => (
                    <button
                      key={w.korean}
                      type="button"
                      onClick={() => playKorean(w.exampleKo, `cw1_${w.korean}`)}
                      className="w-full p-2.5 rounded-xl bg-slate-50 hover:bg-blue-50/60 border border-slate-200 text-left flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div>
                        <div className="text-sm font-black text-[#092B63]">
                          {w.korean} <span className="text-xs font-semibold text-slate-500">({w.pronSi})</span>
                        </div>
                        <div className="text-xs text-slate-700 font-semibold">{w.meaningSi}</div>
                      </div>
                      <Volume2 className="w-4 h-4 text-[#092B63] shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* p.51 Bottom Flag Matching Exercise */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm sm:text-base font-black text-slate-900">
                  관계있는 것끼리 연결하세요 · ගැළපෙන රටේ නම යා කරන්න (Book Page 51)
                </h4>
                <p className="text-xs text-slate-600">
                  පළමුව කොඩියක් ක්ලික් කර, ඉන්පසු එයට ගැළපෙන කොරියානු රටේ නම ක්ලික් කරන්න. ({p51MatchedIds.length}/5 සම්පූර්ණයි)
                </p>
              </div>
              {p51MatchedIds.length === 5 && (
                <button
                  type="button"
                  onClick={() => {
                    setP51MatchedIds([]);
                    setP51SelectedId(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  නැවත උත්සාහ කරන්න
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {CHAPTER1_P51_MATCH_ITEMS.map((item, idx) => {
                const matched = p51MatchedIds.includes(item.id);
                const selected = p51SelectedId === item.id;
                return (
                  <button
                    key={`flag_${item.id}`}
                    type="button"
                    disabled={matched}
                    onClick={() => setP51SelectedId(item.id)}
                    className={`p-3 rounded-xl border flex flex-col items-center gap-2 cursor-pointer transition-all ${
                      matched
                        ? 'bg-emerald-50 border-emerald-400 opacity-75'
                        : selected
                        ? 'bg-blue-50 border-[#092B63] ring-2 ring-[#092B63]/20'
                        : 'bg-slate-50 border-slate-200 hover:border-[#092B63]'
                    }`}
                  >
                    <span className="text-[11px] font-bold text-slate-500 tabular-nums">({idx + 1})</span>
                    <CountryFlagSvg country={item.id} className="w-16 h-11" />
                    {matched && <span className="text-xs font-black text-emerald-700">{item.korean} ✓</span>}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {(['nepal', 'myanmar', 'vietnam', 'cambodia', 'indonesia'] as const).map((wordId) => {
                const info = CHAPTER1_P51_MATCH_ITEMS.find((x) => x.id === wordId)!;
                const matched = p51MatchedIds.includes(wordId);
                return (
                  <button
                    key={`word_${wordId}`}
                    type="button"
                    disabled={matched}
                    onClick={() => {
                      if (p51SelectedId === wordId) {
                        setP51MatchedIds((prev) => [...prev, wordId]);
                        setP51SelectedId(null);
                        playKorean(info.korean, `p51_match_${wordId}`);
                      } else {
                        playKorean(info.korean, `p51_word_${wordId}`);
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

      {/* STEP 03 (p.52): Grammar 1 (입니다 / 입니까?) + Character Illustrations */}
      {activeTab === 'grammar1' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                  문법 1 · Book Page 52
                </div>
                <h3 className="text-lg font-black text-slate-900">
                  입니다 (වේ / ප්‍රකාශය) සහ 입니까? (ද? / ප්‍රශ්නය)
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-1.5">
                  <div className="text-sm font-black text-[#092B63]">명사 + 입니다</div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    නම, රට හෝ රැකියාවක් ආචාරශීලීව ප්‍රකාශ කිරීමට යෙදේ. ("... වෙමි / ... ය.")
                  </p>
                  <button
                    type="button"
                    onClick={() => playKorean('저는 유수프입니다. 왕민입니다.', 'g1_ex1')}
                    className="text-xs font-extrabold text-[#092B63] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>유수프입니다 · 왕민입니다</span>
                  </button>
                </div>

                <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1.5">
                  <div className="text-sm font-black text-amber-900">명사 + 입니까?</div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    කෙනෙකුගේ රට, නම හෝ රැකියාව විමසන ප්‍රශ්නයක් ඇසීමට යෙදේ. ("... ද?")
                  </p>
                  <button
                    type="button"
                    onClick={() => playKorean('어느 나라 사람입니까? 저는 라오스 사람입니다.', 'g1_ex2')}
                    className="text-xs font-extrabold text-amber-900 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>어느 나라 사람입니까?</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Practice 1: Write to introduce yourself (p.52) */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#092B63]">
                  연습 1 · Book Page 52 Self Introduction Card
                </div>
                <h3 className="text-base font-black text-slate-900">
                  [보기] 아궁 උදාහරණය අනුව ඔබේ හැඳින්වීම සාදා අසන්න
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200 text-xs space-y-1">
                  <div className="font-black text-amber-900">[보기] · 이름: 아궁 · 국적: 동티모르</div>
                  <div className="text-slate-800 font-semibold leading-relaxed">
                    안녕하세요? 아궁입니다. 동티모르 사람입니다.
                  </div>
                  <button
                    type="button"
                    onClick={() => playKorean('안녕하세요? 아궁입니다. 동티모르 사람입니다.', 'p52_ex_agung')}
                    className="text-[#092B63] font-extrabold inline-flex items-center gap-1 pt-1 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>උදාහරණය අසන්න</span>
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <input
                    type="text"
                    value={builderName}
                    onChange={(e) => setBuilderName(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900"
                    placeholder="නම (උදා: 다린두)"
                  />
                  <select
                    value={builderCountryIdx}
                    onChange={(e) => setBuilderCountryIdx(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900"
                  >
                    {CHAPTER1_COUNTRIES.map((c, idx) => (
                      <option key={c.id} value={idx}>
                        {c.sinhalaName} ({c.korean})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="text-sm font-black text-[#092B63]">{builderSentenceKo}</div>
                <button
                  type="button"
                  onClick={() => playKorean(builderSentenceKo, 'g1_builder_play')}
                  className="px-3.5 py-2 rounded-lg bg-[#092B63] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>උච්චාරණය අසන්න</span>
                </button>
              </div>
            </div>
          </div>

          {/* Practice 2: Real Book p.52 Character + Flag Illustrations */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div>
              <h4 className="text-base font-black text-slate-900">
                2. [보기]와 같이 대화해 보세요 · රූප රාමු අනුව කතාබහ පුහුණු වන්න (Book Page 52)
              </h4>
              <p className="text-xs text-slate-600">
                පොතේ 52 පිටුවේ ඇති සැබෑ රූප රාමු 5 ක්ලික් කර “어느 나라 사람입니까? → ___ 사람입니다.” දෙබස අසන්න.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {CHAPTER1_P52_PRACTICE_CARDS.map((card) => {
                const qText = `어느 나라 사람입니까? ${card.labelKo} 사람입니다.`;
                const active = playingKey === `p52_card_${card.id}`;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => playKorean(qText, `p52_card_${card.id}`)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
                      active
                        ? 'bg-blue-50 border-[#092B63] ring-2 ring-[#092B63]/15'
                        : 'bg-slate-50 border-slate-200 hover:bg-white hover:border-[#092B63]'
                    }`}
                  >
                    <div className="w-full h-36 rounded-lg bg-white border border-slate-200 overflow-hidden flex items-center justify-center p-1">
                      <img
                        src={card.imageUrl}
                        alt={card.labelKo}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-sm font-black text-[#092B63]">{card.labelKo}</span>
                        <Volume2 className={`w-4 h-4 ${active ? 'text-[#C51D3A]' : 'text-[#092B63]'}`} />
                      </div>
                      <div className="text-[11px] font-bold text-slate-600">{card.labelSi}</div>
                      <div className="text-[11px] text-slate-700 bg-white rounded px-2 py-1 border border-slate-200">
                        가: 어느 나라 사람입니까?
                        <br />
                        나: <strong>{card.labelKo} 사람입니다.</strong>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 04 (p.53): Dialogue 1 WITH REAL PHOTO + Line Audio + Practice + Pronunciation */}
      {activeTab === 'dialogue1' && (
        <div className="space-y-6">
          {/* Dialogue 1 Photo + Audio Side-by-Side (Exact Book p.53 Layout) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                  대화 1 · Book Page 53 (Track 28)
                </div>
                <h3 className="text-lg font-black text-slate-900">
                  පළමු දෙබස: ආගුං (아궁) සහ මාධු (마두)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => playDialogueSequentially(CHAPTER1_DIALOGUE_1, 'dial1_full')}
                className={`px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  playingKey === 'dial1_full'
                    ? 'bg-[#C51D3A] text-white'
                    : 'bg-[#092B63] text-white hover:bg-[#164B9B]'
                }`}
              >
                {playingKey === 'dial1_full' ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>නවත්වන්න</span>
                  </>
                ) : (
                  <>
                    <Headphones className="w-4 h-4" />
                    <span>සම්පූර්ණ දෙබස අසන්න (Track 28)</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              {/* Real Photo from PDF p.53 */}
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50">
                  <img
                    src="/assets/chapter1/scenes/dialogue1_scene.jpg"
                    alt="Agung and Madhu having Dialogue 1 conversation (Book p.53)"
                    referrerPolicy="no-referrer"
                    className="w-full h-auto object-cover"
                  />
                </div>
              </div>

              {/* Dialogue Lines Right Beside the Photo with Individual Play Buttons */}
              <div className="lg:col-span-7 space-y-2.5">
                {CHAPTER1_DIALOGUE_1.map((line, idx) => {
                  const isLineActive =
                    playingKey === `dial1_${idx}` ||
                    (playingKey === 'dial1_full' && activeSegmentIdx === idx);
                  return (
                    <div
                      key={idx}
                      className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                        isLineActive
                          ? 'bg-blue-50 border-[#092B63] ring-2 ring-[#092B63]/15'
                          : 'bg-slate-50 border-slate-200'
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
                        onClick={() => playKorean(line.korean, `dial1_${idx}`)}
                        aria-label={`Play ${line.korean}`}
                        className={`px-3 py-2.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors ${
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

            {/* 대답해 봐요! Answer Me! */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-black text-[#092B63]">
                  대답해 봐요! · දෙබස අසා පිළිතුරු දෙන්න (Answer Me!)
                </div>
                <button
                  type="button"
                  onClick={() => setShowD1Answers((v) => !v)}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-[#092B63] hover:border-[#092B63] cursor-pointer"
                >
                  {showD1Answers ? 'පිළිතුරු සඟවන්න' : 'නිවැරදි පිළිතුරු පෙන්වන්න'}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-1">
                  <div className="font-bold text-slate-900">1. 아궁은 어느 나라 사람입니까?</div>
                  {showD1Answers && (
                    <div className="text-[#092B63] font-black pt-1">
                      → 동티모르 사람입니다. (නැගෙනහිර ටිමෝරයේ කෙනෙකි)
                    </div>
                  )}
                </div>
                <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-1">
                  <div className="font-bold text-slate-900">2. 마두는 어느 나라 사람입니까?</div>
                  {showD1Answers && (
                    <div className="text-[#092B63] font-black pt-1">
                      → 네팔 사람입니다. (නේපාල ජාතිකයෙකි)
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 제시된 표현 Practice with real Vietnam Woman illustration from p.53 */}
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-black text-slate-900">
                  제시된 표현을 활용하여 대화해 보세요 (Book Page 53 Practice)
                </h4>
                <div className="flex items-center gap-1 p-1 bg-white rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setD1PracticePerson('phuong')}
                    className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                      d1PracticePerson === 'phuong'
                        ? 'bg-[#092B63] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    프엉 · 베트남
                  </button>
                  <button
                    type="button"
                    onClick={() => setD1PracticePerson('darindu')}
                    className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                      d1PracticePerson === 'darindu'
                        ? 'bg-[#092B63] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    다린두 · 스리랑카
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-4 bg-white rounded-xl border border-slate-200 p-3 flex flex-col items-center gap-2">
                  {d1PracticePerson === 'phuong' ? (
                    <img
                      src="/assets/chapter1/practice/p53_vietnam_woman.jpg"
                      alt="프엉 (베트남 사람)"
                      referrerPolicy="no-referrer"
                      className="w-full max-w-[220px] h-auto rounded-lg object-contain"
                    />
                  ) : (
                    <div className="py-5 flex flex-col items-center gap-2">
                      <CountryFlagSvg country="sri_lanka" className="w-28 h-18" />
                      <span className="text-xs font-black text-[#092B63]">다린두 (스리랑카 사람)</span>
                    </div>
                  )}
                </div>

                <div className="md:col-span-8 bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 text-xs sm:text-sm">
                    <div>
                      <strong>가:</strong> 누구입니까?
                    </div>
                    <div className="text-[#092B63] font-bold">
                      <strong>나:</strong> {d1PracticePerson === 'phuong' ? '프엉' : '다린두'}입니다.
                    </div>
                    <div>
                      <strong>가:</strong> 어느 나라 사람입니까?
                    </div>
                    <div className="text-[#092B63] font-bold">
                      <strong>나:</strong> {d1PracticePerson === 'phuong' ? '베트남' : '스리랑카'} 사람입니다.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      playKorean(
                        d1PracticePerson === 'phuong'
                          ? '누구입니까? 프엉입니다. 어느 나라 사람입니까? 베트남 사람입니다.'
                          : '누구입니까? 다린두입니다. 어느 나라 사람입니까? 스리랑카 사람입니다.',
                        `d1_pr_${d1PracticePerson}`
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

          {/* Pronunciation Section (Book p.53 Bottom) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#092B63]">
                  발음 · Book Page 53 Pronunciation (Track 29)
                </div>
                <h3 className="text-base sm:text-lg font-black text-slate-900">
                  ස්වර 3ක මුඛ හැඩය සහ උච්චාරණ වෙනස (ㅏ : ㅓ : ㅗ)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => playKorean('아, 어, 오. 아기, 어제, 오리.', 'pron_all')}
                className="px-3.5 py-2 rounded-xl bg-[#092B63] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer self-start"
              >
                <Volume2 className="w-4 h-4" />
                <span>සියල්ල අසන්න (Track 29)</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {(
                [
                  { vowel: 'ㅏ' as const, syll: '아', word: '아기', pron: 'ආ · ආ-ගි', mean: 'ළදරුවා (Baby)' },
                  { vowel: 'ㅓ' as const, syll: '어', word: '어제', pron: 'ඔ/අ · ඔ-ජේ', mean: 'ඊයේ (Yesterday)' },
                  { vowel: 'ㅗ' as const, syll: '오', word: '오리', pron: 'ඕ · ඕ-රි', mean: 'තාරාවා (Duck)' },
                ] as const
              ).map((item) => (
                <button
                  key={item.vowel}
                  type="button"
                  onClick={() => playKorean(`${item.syll}. ${item.word}`, `pron_${item.vowel}`)}
                  className="p-4 rounded-xl bg-slate-50 hover:bg-blue-50/60 border border-slate-200 flex flex-col items-center gap-2 cursor-pointer"
                >
                  <div className="text-2xl font-black text-[#092B63]">
                    {item.syll} · {item.word}
                  </div>
                  <VowelMouthDiagramSvg vowel={item.vowel} />
                  <div className="text-xs font-bold text-slate-800">{item.pron}</div>
                  <div className="text-[11px] text-slate-600">{item.mean}</div>
                </button>
              ))}
            </div>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 05 (p.54): Vocabulary 2 - 16 Actual Textbook Occupations + Matching */}
      {activeTab === 'occupations' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  어휘 2 · 직업명 රැකියා නාම 16 සහ සැබෑ පොතේ රූප සටහන් (Book Page 54)
                </h3>
                <p className="text-xs text-slate-500">
                  සෑම රැකියා රූපයක්ම ක්ලික් කර කොරියානු උච්චාරණය හා 은/는 නිපාත යෙදෙන ආකාරය ඉගෙන ගන්න.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {CHAPTER1_OCCUPATIONS.map((occ) => {
                  const isSel = selectedOccupation.id === occ.id;
                  return (
                    <button
                      key={occ.id}
                      type="button"
                      onClick={() => {
                        setSelectedOccupation(occ);
                        playKorean(occ.korean, `occ_${occ.id}`);
                      }}
                      className={`p-3 rounded-xl border text-center flex flex-col items-center gap-2 transition-all cursor-pointer ${
                        isSel
                          ? 'bg-blue-50/80 border-[#092B63]'
                          : 'bg-slate-50/60 border-slate-200 hover:bg-white hover:border-slate-300'
                      }`}
                    >
                      <OccupationIllustrationSvg occupation={occ.id} className="w-16 h-16" />
                      <div>
                        <div className="text-sm font-black text-[#092B63]">{occ.korean}</div>
                        <div className="text-[11px] font-bold text-slate-800">{occ.sinhalaName}</div>
                        <div className="text-[10px] text-slate-500">{occ.sinhalaPron}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-5">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-3.5">
                  <OccupationIllustrationSvg occupation={selectedOccupation.id} className="w-16 h-16" />
                  <div>
                    <div className="text-2xl font-black text-[#092B63]">
                      {selectedOccupation.korean}
                    </div>
                    <div className="text-xs font-bold text-slate-600">
                      {selectedOccupation.sinhalaName} · {selectedOccupation.english}
                    </div>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                  <div className="font-bold text-slate-800">
                    උච්චාරණය: <span className="text-[#092B63]">{selectedOccupation.sinhalaPron}</span>
                  </div>
                  <div className="text-slate-600">
                    නිපාත නීතිය:{' '}
                    <strong className="text-slate-900">
                      {selectedOccupation.hasBatcheem
                        ? `${selectedOccupation.korean}은 (받침 ඇත)`
                        : `${selectedOccupation.korean}는 (받침 නැත)`}
                    </strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    playKorean(`저는 ${selectedOccupation.korean}입니다.`, `occ_ex_${selectedOccupation.id}`)
                  }
                  className="w-full py-2.5 px-4 rounded-xl bg-[#092B63] text-white text-xs font-extrabold hover:bg-[#164B9B] inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>저는 {selectedOccupation.korean}입니다.</span>
                </button>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                <h4 className="text-sm font-black text-slate-900">
                  පොතේ 54 පිටුවේ අමතර වචන (씨 · 저 · 아니요 · 네)
                </h4>
                <div className="space-y-2">
                  {CHAPTER1_CORE_WORDS_2.map((w) => (
                    <button
                      key={w.korean}
                      type="button"
                      onClick={() => playKorean(w.exampleKo, `cw2_${w.korean}`)}
                      className="w-full p-2.5 rounded-xl bg-slate-50 hover:bg-blue-50/60 border border-slate-200 text-left flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div>
                        <div className="text-sm font-black text-[#092B63]">
                          {w.korean} <span className="text-xs font-semibold text-slate-500">({w.pronSi})</span>
                        </div>
                        <div className="text-xs text-slate-700 font-semibold">{w.meaningSi}</div>
                      </div>
                      <Volume2 className="w-4 h-4 text-[#092B63] shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* p.54 Bottom Occupation Matching Exercise */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm sm:text-base font-black text-slate-900">
                  관계있는 것끼리 연결하세요 · රූපයට ගැළපෙන රැකියාව යා කරන්න (Book Page 54)
                </h4>
                <p className="text-xs text-slate-600">
                  පළමුව රූපයක් ක්ලික් කර, ඉන්පසු එයට ගැළපෙන කොරියානු රැකියා නාමය ක්ලික් කරන්න. ({p54MatchedIds.length}/5 සම්පූර්ණයි)
                </p>
              </div>
              {p54MatchedIds.length === 5 && (
                <button
                  type="button"
                  onClick={() => {
                    setP54MatchedIds([]);
                    setP54SelectedId(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  නැවත උත්සාහ කරන්න
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {CHAPTER1_P54_MATCH_ITEMS.map((item, idx) => {
                const matched = p54MatchedIds.includes(item.id);
                const selected = p54SelectedId === item.id;
                return (
                  <button
                    key={`occ_pic_${item.id}`}
                    type="button"
                    disabled={matched}
                    onClick={() => setP54SelectedId(item.id)}
                    className={`p-3 rounded-xl border flex flex-col items-center gap-2 cursor-pointer transition-all ${
                      matched
                        ? 'bg-emerald-50 border-emerald-400 opacity-75'
                        : selected
                        ? 'bg-blue-50 border-[#092B63] ring-2 ring-[#092B63]/20'
                        : 'bg-slate-50 border-slate-200 hover:border-[#092B63]'
                    }`}
                  >
                    <span className="text-[11px] font-bold text-slate-500 tabular-nums">({idx + 1})</span>
                    <OccupationIllustrationSvg occupation={item.id} className="w-16 h-16" />
                    {matched && <span className="text-xs font-black text-emerald-700">{item.korean} ✓</span>}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {(['farmer', 'fisherman', 'carpenter', 'technician', 'office_worker'] as const).map(
                (wordId) => {
                  const info = CHAPTER1_P54_MATCH_ITEMS.find((x) => x.id === wordId)!;
                  const matched = p54MatchedIds.includes(wordId);
                  return (
                    <button
                      key={`occ_word_${wordId}`}
                      type="button"
                      disabled={matched}
                      onClick={() => {
                        if (p54SelectedId === wordId) {
                          setP54MatchedIds((prev) => [...prev, wordId]);
                          setP54SelectedId(null);
                          playKorean(info.korean, `p54_match_${wordId}`);
                        } else {
                          playKorean(info.korean, `p54_word_${wordId}`);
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
                }
              )}
            </div>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 06 (p.55): Grammar 2 (은 / 는) + Interactive Drills + Real Pictures */}
      {activeTab === 'grammar2' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Grammar Rule + Examples */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                  문법 2 · Book Page 55
                </div>
                <h3 className="text-lg font-black text-slate-900">
                  은 / 는 (විෂය නිපාතය · Topic Particle)
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-1">
                  <div className="text-sm font-black text-[#092B63]">받침 ○ (හල් අකුරක් ඇත) → 은</div>
                  <p className="text-xs text-slate-700">
                    අවසන් අක්ෂරයට යටින් හල් අකුරක් (받침) ඇත්නම් <strong>은</strong> යොදන්න.
                  </p>
                  <div className="text-xs font-bold text-[#092B63] pt-1">උදා: 푸캄은 · 투안은</div>
                </div>
                <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1">
                  <div className="text-sm font-black text-emerald-900">받침 × (හල් අකුරක් නැත) → 는</div>
                  <p className="text-xs text-slate-700">
                    ස්වරයකින් අවසන් වන්නේ නම් (받침 නැති විට) <strong>는</strong> යොදන්න.
                  </p>
                  <div className="text-xs font-bold text-emerald-900 pt-1">උදා: 자야는 · 진수 씨는 · 자하라 씨는</div>
                </div>
              </div>

              {/* Practice 1 from Book p.55: Circle 은 / 는 */}
              <div className="space-y-2.5 pt-2">
                <div className="text-xs font-black text-slate-900">
                  1. 맞는 것에 ○ 하세요 · නිවැරදි නිපාතය තෝරන්න (Book Page 55)
                </div>
                <div className="space-y-2">
                  {CHAPTER1_P55_EUN_NEUN_DRILLS.map((d) => {
                    const chosen = p55Choices[d.id];
                    const isCorrect = chosen === d.correct;
                    return (
                      <div
                        key={d.id}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="text-xs sm:text-sm font-bold text-slate-900">
                          <span className="text-slate-400 mr-1.5 tabular-nums">({d.id})</span>
                          {d.prefixKo}{' '}
                          <span className="inline-flex items-center gap-1 mx-1">
                            {(['은', '는'] as const).map((opt) => {
                              const picked = chosen === opt;
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => {
                                    setP55Choices((prev) => ({ ...prev, [d.id]: opt }));
                                    playKorean(`${d.prefixKo}${opt} ${d.suffixKo}`, `p55_d_${d.id}`);
                                  }}
                                  className={`px-2.5 py-0.5 rounded-lg border text-xs font-black cursor-pointer ${
                                    picked
                                      ? opt === d.correct
                                        ? 'bg-emerald-600 text-white border-emerald-600'
                                        : 'bg-[#C51D3A] text-white border-[#C51D3A]'
                                      : 'bg-white text-[#092B63] border-slate-300 hover:border-[#092B63]'
                                  }`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </span>{' '}
                          {d.suffixKo}
                        </div>
                        {chosen && (
                          <div
                            className={`text-[11px] font-bold ${
                              isCorrect ? 'text-emerald-700' : 'text-[#C51D3A]'
                            }`}
                          >
                            {isCorrect ? `නිවැරදියි · ${d.meaningSi}` : d.reasonSi}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Practice 2 from Book p.55 with actual occupation images */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#092B63]">
                  2. [보기]와 같이 말해 보세요 · Book Page 55
                </div>
                <h3 className="text-base font-black text-slate-900">
                  පොතේ රූප රාමු අනුව වාක්‍ය ගොඩනගා අසන්න
                </h3>
              </div>
              <div className="space-y-3">
                {CHAPTER1_P55_SPEAK_ITEMS.map((ex, idx) => {
                  const sentence = `${ex.nameKo}${ex.particle} ${ex.occKo}입니다.`;
                  const active = playingKey === `p55_sp_${ex.nameKo}`;
                  return (
                    <div
                      key={ex.nameKo}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition-all ${
                        active ? 'bg-blue-50 border-[#092B63]' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <OccupationIllustrationSvg occupation={ex.occId} className="w-14 h-14" />
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-slate-500">
                            {ex.isExample ? '[보기]' : `(${idx})`} · 이름: {ex.nameKo} · 직업: {ex.occKo}
                          </div>
                          <div className="text-sm font-black text-[#092B63]">
                            {ex.nameKo}
                            <span className="text-[#C51D3A]">{ex.particle}</span> {ex.occKo}입니다.
                          </div>
                          <div className="text-xs text-slate-600">{ex.meaningSi}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => playKorean(sentence, `p55_sp_${ex.nameKo}`)}
                        className="px-3 py-2 rounded-xl bg-white border border-slate-300 hover:border-[#092B63] text-[#092B63] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Volume2 className="w-4 h-4" />
                        <span>අසන්න</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 07 (p.56): Dialogue 2 WITH REAL PHOTO + Line Audio + Useful Expression */}
      {activeTab === 'dialogue2' && (
        <div className="space-y-6">
          {/* Dialogue 2 Lines + Real Photo Side-by-Side (Exact Book p.56 Layout) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                  대화 2 · Book Page 56 (Track 30)
                </div>
                <h3 className="text-lg font-black text-slate-900">
                  දෙවන දෙබස: නිත්චනන් (닛차난) සහ කාලෝ (칼로)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => playDialogueSequentially(CHAPTER1_DIALOGUE_2, 'dial2_full')}
                className={`px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  playingKey === 'dial2_full'
                    ? 'bg-[#C51D3A] text-white'
                    : 'bg-[#092B63] text-white hover:bg-[#164B9B]'
                }`}
              >
                {playingKey === 'dial2_full' ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>නවත්වන්න</span>
                  </>
                ) : (
                  <>
                    <Headphones className="w-4 h-4" />
                    <span>සම්පූර්ණ දෙබස අසන්න (Track 30)</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              {/* Dialogue Lines beside Photo with Audio buttons */}
              <div className="lg:col-span-7 space-y-2.5 order-2 lg:order-1">
                {CHAPTER1_DIALOGUE_2.map((line, idx) => {
                  const isLineActive =
                    playingKey === `dial2_${idx}` ||
                    (playingKey === 'dial2_full' && activeSegmentIdx === idx);
                  return (
                    <div
                      key={idx}
                      className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                        isLineActive
                          ? 'bg-blue-50 border-[#092B63] ring-2 ring-[#092B63]/15'
                          : 'bg-slate-50 border-slate-200'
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
                        onClick={() => playKorean(line.korean, `dial2_${idx}`)}
                        aria-label={`Play ${line.korean}`}
                        className={`px-3 py-2.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors ${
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

              {/* Real Photo from PDF p.56 */}
              <div className="lg:col-span-5 order-1 lg:order-2">
                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50">
                  <img
                    src="/assets/chapter1/scenes/dialogue2_scene.jpg"
                    alt="Nitchanan and Carlo having Dialogue 2 conversation (Book p.56)"
                    referrerPolicy="no-referrer"
                    className="w-full h-auto object-cover"
                  />
                </div>
              </div>
            </div>

            {/* 대답해 봐요! Answer Me! */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-black text-[#092B63]">
                  대답해 봐요! · දෙවන දෙබස අසා පිළිතුරු දෙන්න (Answer Me!)
                </div>
                <button
                  type="button"
                  onClick={() => setShowD2Answers((v) => !v)}
                  className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-[#092B63] hover:border-[#092B63] cursor-pointer"
                >
                  {showD2Answers ? 'පිළිතුරු සඟවන්න' : 'නිවැරදි පිළිතුරු පෙන්වන්න'}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-1">
                  <div className="font-bold text-slate-900">1. 닛차난은 어느 나라 사람입니까?</div>
                  {showD2Answers && (
                    <div className="text-[#092B63] font-black pt-1">
                      → 태국 사람입니다. (තායිලන්ත ජාතිකයෙකි)
                    </div>
                  )}
                </div>
                <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-1">
                  <div className="font-bold text-slate-900">2. 칼로는 학생입니까?</div>
                  {showD2Answers && (
                    <div className="text-[#092B63] font-black pt-1">
                      → 아니요, 근로자입니다. (නැත, සේවකයෙකි)
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 제시된 표현 Practice with real Riri picture (p.56) */}
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-black text-slate-900">
                  제시된 표현을 활용하여 대화해 보세요 (Book Page 56 Practice)
                </h4>
                <div className="flex items-center gap-1 p-1 bg-white rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setD2PracticePerson('riri')}
                    className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                      d2PracticePerson === 'riri'
                        ? 'bg-[#092B63] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    리리 · 중국 · 학생
                  </button>
                  <button
                    type="button"
                    onClick={() => setD2PracticePerson('bat')}
                    className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                      d2PracticePerson === 'bat'
                        ? 'bg-[#092B63] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    바트 · 몽골 · 근로자
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-4 bg-white rounded-xl border border-slate-200 p-3 flex items-center justify-center gap-3">
                  <img
                    src={
                      d2PracticePerson === 'riri'
                        ? '/assets/chapter1/practice/p56_riri_student.jpg'
                        : '/assets/chapter1/occupations/worker.jpg'
                    }
                    alt={d2PracticePerson === 'riri' ? '리리 (중국 · 학생)' : '바트 (몽골 · 근로자)'}
                    referrerPolicy="no-referrer"
                    className="w-24 h-28 object-contain"
                  />
                  <div className="text-xs space-y-1 text-slate-700 font-semibold">
                    <div>이름: {d2PracticePerson === 'riri' ? '리리' : '바트'}</div>
                    <div>국적: {d2PracticePerson === 'riri' ? '중국' : '몽골'}</div>
                    <div>직업: {d2PracticePerson === 'riri' ? '학생' : '근로자'}</div>
                  </div>
                </div>

                <div className="md:col-span-8 bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 text-xs sm:text-sm">
                    {d2PracticePerson === 'riri' ? (
                      <>
                        <div>
                          <strong>가:</strong> 리리 씨, 리리 씨는 중국 사람입니까?
                        </div>
                        <div className="text-[#092B63] font-bold">
                          <strong>나:</strong> 네, 저는 중국 사람입니다.
                        </div>
                        <div>
                          <strong>가:</strong> 리리 씨는 회사원입니까?
                        </div>
                        <div className="text-[#092B63] font-bold">
                          <strong>나:</strong> 아니요, 저는 학생입니다.
                        </div>
                      </>
                    ) : (
                      <>
                        <div>
                          <strong>가:</strong> 바트 씨, 바트 씨는 몽골 사람입니까?
                        </div>
                        <div className="text-[#092B63] font-bold">
                          <strong>나:</strong> 네, 저는 몽골 사람입니다.
                        </div>
                        <div>
                          <strong>가:</strong> 바트 씨는 학생입니까?
                        </div>
                        <div className="text-[#092B63] font-bold">
                          <strong>나:</strong> 아니요, 저는 근로자입니다.
                        </div>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      playKorean(
                        d2PracticePerson === 'riri'
                          ? '리리 씨, 리리 씨는 중국 사람입니까? 네, 저는 중국 사람입니다. 리리 씨는 회사원입니까? 아니요, 저는 학생입니다.'
                          : '바트 씨, 바트 씨는 몽골 사람입니까? 네, 저는 몽골 사람입니다. 바트 씨는 학생입니까? 아니요, 저는 근로자입니다.',
                        `d2_pr_${d2PracticePerson}`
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

          {/* Useful Expression (p.56 Bottom) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#092B63]">
                유용한 표현 · Useful Expression (Book Page 56 · Track 31)
              </div>
              <div className="text-xl font-black text-[#092B63]">잘 부탁드립니다.</div>
              <p className="text-xs text-slate-700 leading-relaxed max-w-2xl">
                "ඉදිරියේදී හොඳින් කටයුතු කරමු / කාරුණිකව උදව් කරන්න" යන අරුතින් පළමු හමුවීමේදී තමන්ව හඳුන්වා දුන් පසු භාවිතා කරයි.
                <br />
                <strong>가:</strong> 안녕하세요? 처음 뵙겠습니다. · <strong>나:</strong> 안녕하세요? 잘 부탁드립니다.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                playKorean('안녕하세요? 처음 뵙겠습니다. 안녕하세요? 잘 부탁드립니다.', 'useful_exp_31')
              }
              className="px-4 py-2.5 rounded-xl bg-[#092B63] text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer shrink-0 self-start md:self-center"
            >
              <Volume2 className="w-4 h-4" />
              <span>Track 31 අසන්න</span>
            </button>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 08 (p.57): Culture & Information - Greeting Etiquette with Real Illustrations */}
      {activeTab === 'culture' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                문화와 정보 · Book Page 57
              </div>
              <h3 className="text-lg font-black text-slate-900">
                한국의 인사 예절 (කොරියානු ආචාර සමාචාර සහ සිරිත් විරිත්)
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-3">
                <div className="space-y-3">
                  <GreetingEtiquetteIllustrationSvg scene="bowing" />
                  <div className="space-y-1">
                    <div className="text-sm font-black text-[#092B63]">
                      01. වැඩිහිටියන්ට හිස නමා ආචාර කිරීම
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      වැඩිහිටියන්ට හා උසස් නිලධාරීන්ට හිස හෝ කොඳු නමා <strong>안녕하세요? / 안녕하십니까?</strong> කියා ගෞරවයෙන් ආචාර කරයි.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => playKorean('안녕하세요? 안녕하십니까?', 'etq_1')}
                  className="text-xs font-extrabold text-[#092B63] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>උච්චාරණය අසන්න</span>
                </button>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-3">
                <div className="space-y-3">
                  <GreetingEtiquetteIllustrationSvg scene="bowing_indoor" />
                  <div className="space-y-1">
                    <div className="text-sm font-black text-[#092B63]">
                      02. සේවා ස්ථානයේ ආචාර කිරීම
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      <strong>안녕하세요?, 안녕하십니까?</strong> යන්න උදේ, දවල්, රාත්‍රී ඕනෑම වේලාවක වෙනසක් නොමැතිව භාවිතා කරයි.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => playKorean('안녕하십니까?', 'etq_1b')}
                  className="text-xs font-extrabold text-[#092B63] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>안녕하십니까? අසන්න</span>
                </button>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-3">
                <div className="space-y-3">
                  <GreetingEtiquetteIllustrationSvg scene="friends" />
                  <div className="space-y-1">
                    <div className="text-sm font-black text-emerald-900">
                      03. මිතුරන්ට හා බාලයන්ට ආචාර කිරීම
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      සමීප මිතුරන්ට හෝ තමන්ට වඩා බාල අයට අත වනා සුහදව <strong>안녕?</strong> යැයි ආචාර කරයි.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => playKorean('안녕?', 'etq_2')}
                  className="text-xs font-extrabold text-emerald-800 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>안녕? අසන්න</span>
                </button>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-3">
                <div className="space-y-3">
                  <GreetingEtiquetteIllustrationSvg scene="handshake" />
                  <div className="space-y-1">
                    <div className="text-sm font-black text-amber-900">
                      04. ගෞරවනීය අතට අත දීම (악수)
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      වැඩිහිටියෙකු හෝ ප්‍රධානියෙකු සමඟ අතට අත දීමේදී <strong>වම් අතින් දකුණු අතට/වැලමිටට ආධාර කර</strong> අතට අත දෙයි.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => playKorean('왼손으로 오른팔을 받치고 악수합니다.', 'etq_3')}
                  className="text-xs font-extrabold text-amber-900 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>වැකිය අසන්න</span>
                </button>
              </div>
            </div>
          </div>

          {/* p.57 Bottom Self Assessment */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-3">
            <h4 className="text-sm sm:text-base font-black text-[#092B63]">
              확인해요 · ස්වයං ඇගයීම (Self Assessment · Book Page 57)
            </h4>
            <div className="space-y-2">
              {[
                { ko: '자기소개를 할 수 있다.', si: 'මට මාව කොරියානු භාෂාවෙන් හඳුන්වා දිය හැකිය.' },
                { ko: '어느 나라 사람인지 묻고 대답할 수 있다.', si: 'කුමන රටේ කෙනෙක්දැයි ඇසීමට හා පිළිතුරු දීමට හැකිය.' },
                { ko: '직업이 무엇인지 묻고 대답할 수 있다.', si: 'රැකියාව කුමක්දැයි ඇසීමට හා පිළිතුරු දීමට හැකිය.' },
              ].map((item, idx) => (
                <label
                  key={idx}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3 cursor-pointer hover:border-[#092B63]"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(selfChecks[idx])}
                    onChange={(e) =>
                      setSelfChecks((prev) => ({ ...prev, [idx]: e.target.checked }))
                    }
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

      {/* STEP 09 (p.58–59): Real Alien Registration Card + 3 Assignments + 2 UBT Mock Exams */}
      {activeTab === 'practice_ubt' && (
        <div className="space-y-6">
          {/* Real Alien Registration Card Diagram (Book p.58) */}
          <AlienRegistrationCardDiagram onSpeakKorean={(t, id) => playKorean(t, id)} />

          {/* Two Chapter 01 UBT Mock Exams (20 Questions Each with Real PDF Images) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                EPS-TOPIK Reading & Listening (Book p.58–59 Model)
              </div>
              <h3 className="text-lg sm:text-xl font-black text-slate-900">
                පළමු පාඩමට අදාළ UBT විභාග 2 (ප්‍රශ්න 20 බැගින් · සැබෑ පොතේ රූප සමඟ)
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                පළමු පාඩම (1. 자기소개) ආශ්‍රිත සැබෑ පොතේ රූප රාමු (කොඩි, රැකියා, ආචාර සමාචාර, 외국인 등록증) සමඟ Reading ප්‍රශ්න 10ක් සහ Listening ප්‍රශ්න 10ක් බැගින් සැකසූ UBT විභාග පත්‍ර 2 මෙතැනින් අරඹන්න.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {CHAPTER1_UBT_EXAMS.map((ex, idx) => (
                <div
                  key={ex.id}
                  className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-[#C51D3A]">
                      <span>Chapter 01 UBT Mock 0{idx + 1}</span>
                      <span className="text-slate-500 tabular-nums">
                        ප්‍රශ්න {ex.questions.length} · මිනිත්තු {ex.durationMinutes}
                      </span>
                    </div>
                    <h4 className="text-base font-black text-[#092B63] leading-snug">
                      {ex.sinhalaTitle}
                    </h4>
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
                    onClick={() => handleLaunchChapterUbtExam(ex.id)}
                    className="w-full py-3 px-4 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>UBT විභාගය අරඹන්න (Start 20 Qs)</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* 3 Interactive Assignment Sets */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
            <div>
              <h3 className="text-base font-black text-slate-900">
                පළමු පාඩමේ පැවරුම් කට්ටල 3 (Chapter 01 Assignments)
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
                  { id: 'set1' as const, label: 'පැවරුම A · රටවල් & ව්‍යාකරණ', count: CHAPTER1_ASSIGNMENT_SET_1.length },
                  { id: 'set2' as const, label: 'පැවරුම B · රැකියා & දෙබස්', count: CHAPTER1_ASSIGNMENT_SET_2.length },
                  { id: 'set3' as const, label: 'පැවරුම C · ආචාර & ශ්‍රවණ', count: CHAPTER1_ASSIGNMENT_SET_3.length },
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

      {/* Embedded Safe Textbook PDF Modal */}
      {showTextbookPdfModal && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center">
              <Loader2 className="w-8 h-8 text-white animate-spin" />
            </div>
          }
        >
          <PdfViewerModal
            title="New Syllabus 01 · 1. 자기소개 (Pages 50–59)"
            rawPdfUrl={CHAPTER1_TEXTBOOK_PDF_URL}
            downloadUrl={null}
            onClose={() => setShowTextbookPdfModal(false)}
          />
        </Suspense>
      )}
    </div>
  );
};
