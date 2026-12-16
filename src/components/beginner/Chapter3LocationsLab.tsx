import React, { Suspense, useEffect, useState } from 'react';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { useApp } from '../../context/AppContext';
import {
  CHAPTER3_ASSIGNMENT_SET_1,
  CHAPTER3_ASSIGNMENT_SET_2,
  CHAPTER3_ASSIGNMENT_SET_3,
  CHAPTER3_CITIES,
  CHAPTER3_DIALOGUE_1,
  CHAPTER3_DIALOGUE_2,
  CHAPTER3_FURNITURE_ELECTRONICS,
  CHAPTER3_GRAMMAR1_DRILLS,
  CHAPTER3_GRAMMAR1_ROOM_QA,
  CHAPTER3_GRAMMAR2_PICTURES,
  CHAPTER3_GRAMMAR2_SENTENCES,
  CHAPTER3_LOCATION_POINTERS,
  CHAPTER3_P71_DRILLS,
  CHAPTER3_P74_DRILLS,
  CHAPTER3_PLACES_HOUSE,
  CHAPTER3_PLACES_TOWN,
  CHAPTER3_TEACHER_LESSONS,
  CHAPTER3_TEXTBOOK_PDF_URL,
  type Chapter3VocabItem,
} from '../../data/beginnerCourse/chapter3LocationsData';
import { CHAPTER3_UBT_EXAMS } from '../../data/chapter2To4UbtExams';
import { BeginnerAssignmentRunner } from './BeginnerAssignmentRunner';
import { TeacherSectionGuide } from './TeacherSectionGuide';
import { useKoreanAudio, type TeacherAudioSegment } from './useKoreanAudio';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  FileText,
  Headphones,
  Home,
  Laptop,
  Loader2,
  MapPin,
  MessageSquare,
  Square,
  Volume2,
} from 'lucide-react';

const PdfViewerModal = lazyWithRetry(
  () => import('../PdfViewerModal').then((m) => ({ default: m.PdfViewerModal })),
  'PdfViewerModal'
);

interface Chapter3LocationsLabProps {
  bestAssignmentScore?: number;
  onSaveAssignmentScore: (score: number, total: number) => void;
  visitedTabs?: string[];
  completedSets?: string[];
  savedSetScores?: Record<string, number>;
  onVisitTab?: (tabId: string) => void;
  onCompleteAssignmentSet?: (setKey: 'set1' | 'set2' | 'set3', score: number) => void;
}

type Chapter3Tab =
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
  id: Chapter3Tab;
  stepNum: string;
  pageLabel: string;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'overview', stepNum: '01', pageLabel: 'p.70', label: 'හැඳින්වීම', icon: BookOpen },
  { id: 'vocab1', stepNum: '02', pageLabel: 'p.71', label: '어휘 1 · ගෘහ භාණ්ඩ 12', icon: Home },
  { id: 'grammar1', stepNum: '03', pageLabel: 'p.72', label: '문법 1 · 이/가 있어요', icon: MessageSquare },
  { id: 'dialogue1', stepNum: '04', pageLabel: 'p.73', label: '대화 1 & 발음', icon: Headphones },
  { id: 'vocab2', stepNum: '05', pageLabel: 'p.74', label: '어휘 2 · ස්ථාන 16', icon: MapPin },
  { id: 'grammar2', stepNum: '06', pageLabel: 'p.75', label: '문법 2 · 에(장소)', icon: BookOpen },
  { id: 'dialogue2', stepNum: '07', pageLabel: 'p.76', label: '대화 2 & 표현', icon: Headphones },
  { id: 'culture', stepNum: '08', pageLabel: 'p.77', label: '문화 · කොරියානු නගර', icon: Building2 },
  { id: 'practice_ubt', stepNum: '09', pageLabel: 'p.78–79', label: 'පැවරුම් & UBT විභාග 2', icon: Laptop },
];

export const Chapter3LocationsLab: React.FC<Chapter3LocationsLabProps> = ({
  bestAssignmentScore,
  onSaveAssignmentScore,
  visitedTabs = [],
  completedSets = [],
  savedSetScores,
  onVisitTab,
  onCompleteAssignmentSet,
}) => {
  const { setActiveExamId, setActiveView } = useApp();
  const [activeTab, setActiveTab] = useState<Chapter3Tab>('overview');
  const [selectedFurniture, setSelectedFurniture] = useState<Chapter3VocabItem>(
    CHAPTER3_FURNITURE_ELECTRONICS[0]
  );
  const [selectedPlace, setSelectedPlace] = useState<Chapter3VocabItem>(CHAPTER3_PLACES_TOWN[0]);
  const [g1Choices, setG1Choices] = useState<Record<number, '이' | '가'>>({});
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

  const handleTabChange = (next: Chapter3Tab) => {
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
      CHAPTER3_ASSIGNMENT_SET_1.length +
      CHAPTER3_ASSIGNMENT_SET_2.length +
      CHAPTER3_ASSIGNMENT_SET_3.length;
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
          title: 'පැවරුම A · ගෘහ භාණ්ඩ, විද්‍යුත් උපකරණ & 이/가 있어요',
          subtitle: 'තෙවන පාඩමේ 가구와 전자제품 සහ 이/가 있어요/없어요 ව්‍යාකරණ පරීක්ෂාව.',
          questions: CHAPTER3_ASSIGNMENT_SET_1,
        }
      : activeAssignmentSet === 'set2'
      ? {
          title: 'පැවරුම B · ස්ථාන 16, 장소 에 සහ දෙබස් පුහුණුව',
          subtitle: '장소 නාම, නිවසේ කොටස් සහ ස්ථාන නිපාතය "에" පරීක්ෂා කරන්න.',
          questions: CHAPTER3_ASSIGNMENT_SET_2,
        }
      : {
          title: 'පැවරුම C · කොරියාවේ නගර සහ ශ්‍රවණ පුහුණුව',
          subtitle: '서울, 세종, 부산 නගර තොරතුරු සහ 78–79 පිටු ආකෘති ප්‍රශ්න.',
          questions: CHAPTER3_ASSIGNMENT_SET_3,
        };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#C51D3A]">
              <span>2026–2027 නව විෂය නිර්දේශය</span>
              <span aria-hidden="true">·</span>
              <span>පොතේ තෙවන පාඩමේ අනුපිළිවෙළ (Pages 70–79)</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-[#092B63]">
              3. 위치와 장소 (Locations and Places · ස්ථාන සහ පිහිටීම)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-3xl leading-relaxed">
              පොතේ 70 පිටුවේ සිට 79 පිටුව දක්වා ඇති සැබෑ රූප රාමු, දෙබස්, උච්චාරණය, ව්‍යාකරණ, පැවරුම් කට්ටල 3 සහ UBT විභාග 2 පිළිවෙළට ඉගෙන ගන්න.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowTextbookPdfModal(true)}
              className="px-4 py-2.5 rounded-xl text-xs font-extrabold text-[#092B63] bg-slate-100 hover:bg-slate-200 border border-slate-200 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-4 h-4" />
              <span>පාඩම 03 PDF පොත බලන්න</span>
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('practice_ubt')}
              className="px-4 py-2.5 rounded-xl text-xs font-extrabold text-white bg-[#092B63] hover:bg-[#164B9B] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Laptop className="w-4 h-4" />
              <span>පාඩම 03 UBT විභාග 2</span>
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
        lesson={CHAPTER3_TEACHER_LESSONS[activeTab]}
        playingKey={playingKey}
        activeSegmentIdx={activeSegmentIdx}
        onPlaySequence={playTeacherSequence}
        onPlaySingle={playKorean}
        onStop={stopAudio}
        guideKey={`ch3_guide_${activeTab}`}
      />

      {/* STEP 01 (p.70) */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-7 bg-slate-100">
                <img
                  src="/assets/chapter3/scenes/cover_hero.jpg"
                  alt="3. 위치와 장소 Locations and Places textbook cover scene"
                  referrerPolicy="no-referrer"
                  className="w-full h-64 sm:h-80 lg:h-full object-cover"
                />
              </div>

              <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="text-xs font-bold text-[#C51D3A]">
                    පොතේ 70 වන පිටුව · 3. 위치와 장소 (Locations and Places)
                  </div>

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => playKorean('텔레비전은 어디에 있어요?', 'ch3_p70_q')}
                      className="w-full p-3.5 rounded-xl bg-amber-50 border border-amber-200 hover:border-amber-400 text-left flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div>
                        <div className="text-sm font-black text-slate-900">텔레비전은 어디에 있어요?</div>
                        <div className="text-xs text-slate-600">රූපවාහිනිය කොහේද තියෙන්නේ?</div>
                      </div>
                      <Volume2 className="w-4 h-4 text-[#092B63] shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => playKorean('거실에 있어요.', 'ch3_p70_a')}
                      className="w-full p-3.5 rounded-xl bg-blue-50 border border-blue-200 hover:border-[#092B63] text-left flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div>
                        <div className="text-sm font-black text-[#092B63]">거실에 있어요.</div>
                        <div className="text-xs text-slate-600">සාලයේ තියෙනවා. (It is in the living room.)</div>
                      </div>
                      <Volume2 className="w-4 h-4 text-[#092B63] shrink-0" />
                    </button>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-black text-[#092B63]">학습 목표 · පාඩමේ ඉගෙනුම් අරමුණු</div>
                    <ul className="text-xs text-slate-700 space-y-1.5 leading-relaxed">
                      <li>• 집에 있는 물건에 대해 말할 수 있다. (නිවසේ ඇති භාණ්ඩ ගැන පැවසීම)</li>
                      <li>• 사람이나 물건이 있는 장소에 대해 말할 수 있다. (පුද්ගලයෙකු හෝ වස්තුවක් ඇති ස්ථානය පැවසීම)</li>
                    </ul>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                    <div className="font-black text-amber-900">문법 ව්‍යාකරණ</div>
                    <div className="text-slate-700 mt-0.5">이/가 있어요 · 에(장소)</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200">
                    <div className="font-black text-[#092B63]">어휘 වචන</div>
                    <div className="text-slate-700 mt-0.5">가구 12 · 장소 16</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                    <div className="font-black text-emerald-900">문화 සංස්කෘතිය</div>
                    <div className="text-slate-700 mt-0.5">한국의 도시</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 02 (p.71): Furniture & Electronics */}
      {activeTab === 'vocab1' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  어휘 1 · 가구와 전자제품 ගෘහ භාණ්ඩ සහ විද්‍යුත් උපකරණ 12 (Book Page 71)
                </h3>
                <p className="text-xs text-slate-500">
                  නිදන කාමරය (1–5) සහ සාලය/මුළුතැන්ගෙය (6–12) රූප රාමු දෙක සමඟ වචන ඉගෙන ගන්න.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <img
                  src="/assets/chapter3/scenes/vocab1_bedroom.jpg"
                  alt="Bedroom items 1 to 5 Book p.71"
                  referrerPolicy="no-referrer"
                  className="w-full h-44 object-contain rounded-xl border border-slate-200 bg-slate-50"
                />
                <img
                  src="/assets/chapter3/scenes/vocab1_living.jpg"
                  alt="Living and kitchen items 6 to 12 Book p.71"
                  referrerPolicy="no-referrer"
                  className="w-full h-44 object-contain rounded-xl border border-slate-200 bg-slate-50"
                />
              </div>
              <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200 flex items-center justify-between gap-3">
                <div>
                  <div className="text-lg font-black text-[#092B63]">
                    {selectedFurniture.num}. {selectedFurniture.korean}{' '}
                    <span className="text-xs font-semibold text-slate-600">({selectedFurniture.pronSi})</span>
                  </div>
                  <div className="text-xs font-bold text-slate-800">
                    {selectedFurniture.meaningSi} · {selectedFurniture.english}
                  </div>
                  <div className="text-xs text-slate-600 mt-1">
                    උදා: <strong>{selectedFurniture.exampleKo}</strong> ({selectedFurniture.exampleSi})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => playKorean(selectedFurniture.exampleKo, `ch3_f_ex_${selectedFurniture.id}`)}
                  className="px-3.5 py-2.5 rounded-xl bg-[#092B63] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>අසන්න</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h4 className="text-sm font-black text-slate-900">අංක 1–12 ගෘහ භාණ්ඩ සහ විද්‍යුත් උපකරණ</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {CHAPTER3_FURNITURE_ELECTRONICS.map((item) => {
                  const sel = selectedFurniture.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedFurniture(item);
                        playKorean(item.korean, `ch3_v1_${item.id}`);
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

          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <h4 className="text-base font-black text-slate-900">
              그림을 보고 [보기]와 같이 대화를 완성하세요 (Book Page 71)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {CHAPTER3_P71_DRILLS.map((d, idx) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => playKorean(`${d.questionKo} ${d.answerKo}`, `ch3_${d.id}`)}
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

      {/* STEP 03 (p.72): Grammar 1 - 이/가 있어요, 없어요 */}
      {activeTab === 'grammar1' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                  문법 1 · Book Page 72
                </div>
                <h3 className="text-lg font-black text-slate-900">
                  이/가 있어요, 없어요 (ඇත / නැත · පැවැත්ම සහ අයිතිය)
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-1">
                  <div className="text-sm font-black text-[#092B63]">받침 ○ → 이 있어요 / 없어요</div>
                  <div className="text-xs text-slate-700">책상 → 책상이 있어요 · 옷장이 있어요</div>
                </div>
                <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1">
                  <div className="text-sm font-black text-emerald-900">받침 × → 가 있어요 / 없어요</div>
                  <div className="text-xs text-slate-700">소파 → 소파가 있어요 · 냉장고가 없어요</div>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <div className="text-xs font-black text-slate-900">
                  1. [보기]와 같이 문장을 쓰세요 · නිවැරදි නිපාතය තෝරන්න (Book Page 72)
                </div>
                {CHAPTER3_GRAMMAR1_DRILLS.map((d) => {
                  const chosen = g1Choices[d.id];
                  const isOk = chosen === d.particle;
                  return (
                    <div
                      key={d.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="text-xs font-bold text-slate-900">
                        <span className="text-slate-400 mr-1.5 tabular-nums">({d.id})</span>
                        {d.noun}, {d.exists ? '○' : '×'} → {d.noun}
                        <span className="inline-flex gap-1 mx-1.5">
                          {(['이', '가'] as const).map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => {
                                setG1Choices((prev) => ({ ...prev, [d.id]: opt }));
                                playKorean(d.answerKo, `ch3_g1_d_${d.id}`);
                              }}
                              className={`px-2.5 py-0.5 rounded-lg border text-xs font-black cursor-pointer ${
                                chosen === opt
                                  ? opt === d.particle
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : 'bg-[#C51D3A] text-white border-[#C51D3A]'
                                  : 'bg-white text-[#092B63] border-slate-300'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </span>
                        {d.exists ? '있어요.' : '없어요.'}
                      </div>
                      {chosen && (
                        <div className={`text-[11px] font-bold ${isOk ? 'text-emerald-700' : 'text-[#C51D3A]'}`}>
                          {isOk ? `නිවැරදියි · ${d.meaningSi}` : `${d.particle} විය යුතුය`}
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
                  2. 그림을 보고 [보기]와 같이 대화해 보세요 · Book Page 72
                </div>
                <h3 className="text-base font-black text-slate-900">
                  පොතේ 72 පිටුවේ කාමර ඡායාරූපය අනුව ප්‍රශ්න හා පිළිතුරු
                </h3>
              </div>
              <img
                src="/assets/chapter3/scenes/grammar1_room.jpg"
                alt="Living room with AC, TV, sofa Book p.72"
                referrerPolicy="no-referrer"
                className="w-full h-48 object-cover rounded-xl border border-slate-200"
              />
              <div className="space-y-2">
                {CHAPTER3_GRAMMAR1_ROOM_QA.map((qa, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => playKorean(`${qa.q} ${qa.a}`, `ch3_rqa_${i}`)}
                    className="w-full p-3 rounded-xl bg-slate-50 hover:bg-blue-50/70 border border-slate-200 hover:border-[#092B63] text-left flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="text-xs space-y-0.5">
                      <div className="font-bold text-slate-800">
                        {qa.isExample ? '[보기] ' : `(${i}) `}가: {qa.q}
                      </div>
                      <div className="font-black text-[#092B63]">나: {qa.a}</div>
                      <div className="text-[11px] text-slate-500">{qa.si}</div>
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

      {/* STEP 04 (p.73): Dialogue 1 + Tip (도) + Practice + Pronunciation */}
      {activeTab === 'dialogue1' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                  대화 1 · Book Page 73 (Track 38)
                </div>
                <h3 className="text-lg font-black text-slate-900">
                  පළමු දෙබස: දාරා (다라) සහ පුඔං (프엉)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => playDialogueSequentially(CHAPTER3_DIALOGUE_1, 'ch3_d1_full')}
                className={`px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  playingKey === 'ch3_d1_full'
                    ? 'bg-[#C51D3A] text-white'
                    : 'bg-[#092B63] text-white hover:bg-[#164B9B]'
                }`}
              >
                {playingKey === 'ch3_d1_full' ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>නවත්වන්න</span>
                  </>
                ) : (
                  <>
                    <Headphones className="w-4 h-4" />
                    <span>සම්පූර්ණ දෙබස අසන්න (Track 38)</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50">
                  <img
                    src="/assets/chapter3/scenes/dialogue1_scene.jpg"
                    alt="Bedroom with bed and curtains Dialogue 1 scene Book p.73"
                    referrerPolicy="no-referrer"
                    className="w-full h-auto object-cover"
                  />
                </div>
              </div>

              <div className="lg:col-span-7 space-y-2.5">
                {CHAPTER3_DIALOGUE_1.map((line, idx) => {
                  const isLineActive =
                    playingKey === `ch3_d1_${idx}` ||
                    (playingKey === 'ch3_d1_full' && activeSegmentIdx === idx);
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
                        onClick={() => playKorean(line.korean, `ch3_d1_${idx}`)}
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
                    <div className="font-bold">1. 옷장이 있어요? (ඇඳුම් අල්මාරියක් තියෙනවද?)</div>
                    {showD1Answers && <div className="text-[#092B63] font-black pt-1">→ 아니요, 옷장은 없어요.</div>}
                  </div>
                  <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                    <div className="font-bold">2. 소파가 있어요? (සෝෆාවක් තියෙනවද?)</div>
                    {showD1Answers && <div className="text-[#092B63] font-black pt-1">→ 네, 소파가 있어요.</div>}
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2 text-xs">
                <div className="font-black text-amber-900">TIP · "도" (-ත් / -ද · එකතු කිරීම)</div>
                <p className="text-slate-700 leading-relaxed">
                  දැනටමත් පවතින දෙයකට තවත් දෙයක් අමතරව ඇති බව පැවසීමට නාම පදයට පසුව <strong>도</strong> යොදයි.
                </p>
                <div className="font-black text-[#092B63] pt-1">
                  예) 방에 책상이 있어요. 의자도 있어요.
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-black text-slate-900">
                  제시된 표현을 활용하여 대화해 보세요 (Book Page 73 Practice)
                </h4>
                <div className="flex items-center gap-1 p-1 bg-white rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setD1PracticeIdx(0)}
                    className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                      d1PracticeIdx === 0 ? 'bg-[#092B63] text-white' : 'text-slate-600'
                    }`}
                  >
                    전자레인지 · 냉장고
                  </button>
                  <button
                    type="button"
                    onClick={() => setD1PracticeIdx(1)}
                    className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                      d1PracticeIdx === 1 ? 'bg-[#092B63] text-white' : 'text-slate-600'
                    }`}
                  >
                    책상 · 의자
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-4 bg-white rounded-xl border border-slate-200 p-2">
                  <img
                    src="/assets/chapter3/scenes/dialogue1_practice.jpg"
                    alt="Kitchen fridge table chair scene"
                    referrerPolicy="no-referrer"
                    className="w-full h-36 object-cover rounded-lg"
                  />
                </div>
                <div className="md:col-span-8 bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 text-xs sm:text-sm">
                    {d1PracticeIdx === 0 ? (
                      <>
                        <div><strong>가:</strong> 전자레인지가 있어요?</div>
                        <div className="text-[#092B63] font-bold"><strong>나:</strong> 아니요, 전자레인지가 없어요.</div>
                        <div><strong>가:</strong> 뭐가 있어요? · <strong>나:</strong> 냉장고가 있어요.</div>
                      </>
                    ) : (
                      <>
                        <div><strong>가:</strong> 책상이 있어요?</div>
                        <div className="text-[#092B63] font-bold"><strong>나:</strong> 아니요, 책상이 없어요.</div>
                        <div><strong>가:</strong> 뭐가 있어요? · <strong>나:</strong> 의자가 있어요.</div>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      playKorean(
                        d1PracticeIdx === 0
                          ? '전자레인지가 있어요? 아니요, 전자레인지가 없어요. 뭐가 있어요? 냉장고가 있어요.'
                          : '책상이 있어요? 아니요, 책상이 없어요. 뭐가 있어요? 의자가 있어요.',
                        `ch3_d1_pr_${d1PracticeIdx}`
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
                  발음 · Book Page 73 Pronunciation (Track 39)
                </div>
                <h3 className="text-base sm:text-lg font-black text-slate-900">
                  සංයුක්ත ස්වර ㅚ (වේ) සහ ㅟ (වි) උච්චාරණය
                </h3>
              </div>
              <button
                type="button"
                onClick={() => playKorean('외, 위. 외국, 외모, 해외, 가위, 바위.', 'ch3_pron_all')}
                className="px-3.5 py-2 rounded-xl bg-[#092B63] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer self-start"
              >
                <Volume2 className="w-4 h-4" />
                <span>සියල්ල අසන්න (Track 39)</span>
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { ko: '외국', pron: 'වේ-ගුක්', si: 'විදේශය' },
                { ko: '외모', pron: 'වේ-මෝ', si: 'බාහිර පෙනුම' },
                { ko: '해외', pron: 'හේ-වේ', si: 'එතෙර / විදේශ' },
                { ko: '가위', pron: 'කා-වි', si: 'කතුර' },
                { ko: '바위', pron: 'පා-වි', si: 'පර්වතය (ගල)' },
              ].map((w) => (
                <button
                  key={w.ko}
                  type="button"
                  onClick={() => playKorean(w.ko, `ch3_pr_${w.ko}`)}
                  className="p-3.5 rounded-xl bg-slate-50 hover:bg-blue-50/70 border border-slate-200 text-center space-y-1 cursor-pointer"
                >
                  <div className="text-lg font-black text-[#092B63]">{w.ko}</div>
                  <div className="text-[11px] font-bold text-slate-700">{w.pron}</div>
                  <div className="text-[11px] text-slate-500">{w.si}</div>
                </button>
              ))}
            </div>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 05 (p.74): Vocabulary 2 - Places */}
      {activeTab === 'vocab2' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  어휘 2 · 장소 ස්ථාන නාම 16 (Book Page 74)
                </h3>
                <p className="text-xs text-slate-500">
                  නගරයේ ස්ථාන 1–11 සහ නිවසේ කොටස් 12–16 සිතියමෙන් බලා උච්චාරණය කරන්න.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <img
                  src="/assets/chapter3/scenes/vocab2_map.jpg"
                  alt="Town map places 1 to 11 Book p.74"
                  referrerPolicy="no-referrer"
                  className="w-full h-44 object-contain rounded-xl border border-slate-200 bg-slate-50"
                />
                <img
                  src="/assets/chapter3/scenes/vocab2_house.jpg"
                  alt="House rooms 12 to 16 Book p.74"
                  referrerPolicy="no-referrer"
                  className="w-full h-44 object-contain rounded-xl border border-slate-200 bg-slate-50"
                />
              </div>

              {/* Pointer Words */}
              <div className="grid grid-cols-5 gap-2">
                {CHAPTER3_LOCATION_POINTERS.map((pt) => (
                  <button
                    key={pt.korean}
                    type="button"
                    onClick={() => playKorean(pt.korean, `ch3_pt_${pt.korean}`)}
                    className="p-2 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 text-center cursor-pointer"
                  >
                    <div className="text-xs font-black text-[#092B63]">{pt.korean}</div>
                    <div className="text-[10px] text-slate-600">{pt.meaningSi.split('(')[0]}</div>
                  </button>
                ))}
              </div>

              <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200 flex items-center justify-between gap-3">
                <div>
                  <div className="text-lg font-black text-[#092B63]">
                    {selectedPlace.num}. {selectedPlace.korean}{' '}
                    <span className="text-xs font-semibold text-slate-600">({selectedPlace.pronSi})</span>
                  </div>
                  <div className="text-xs font-bold text-slate-800">
                    {selectedPlace.meaningSi} · {selectedPlace.english}
                  </div>
                  <div className="text-xs text-slate-600 mt-1">
                    උදා: <strong>{selectedPlace.exampleKo}</strong> ({selectedPlace.exampleSi})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => playKorean(selectedPlace.exampleKo, `ch3_p_ex_${selectedPlace.id}`)}
                  className="px-3.5 py-2.5 rounded-xl bg-[#092B63] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>අසන්න</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h4 className="text-sm font-black text-slate-900">ස්ථාන 1–16 (Town & House)</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[...CHAPTER3_PLACES_TOWN, ...CHAPTER3_PLACES_HOUSE].map((item) => {
                  const sel = selectedPlace.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedPlace(item);
                        playKorean(item.korean, `ch3_v2_${item.id}`);
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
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
              그림을 보고 [보기]와 같이 대화를 완성하세요 · "여기는 어디예요?" (Book Page 74)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              {CHAPTER3_P74_DRILLS.map((d, idx) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => playKorean(`${d.questionKo} ${d.answerKo}`, `ch3_${d.id}`)}
                  className="p-3 rounded-xl bg-slate-50 hover:bg-blue-50/70 border border-slate-200 hover:border-[#092B63] text-left flex flex-col justify-between gap-2 cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#C51D3A]">
                      {d.isExample ? '[보기]' : `(${idx})`}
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
                  <div className="space-y-0.5 text-xs">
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

      {/* STEP 06 (p.75): Grammar 2 - 에(장소) */}
      {activeTab === 'grammar2' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                  문법 2 · Book Page 75
                </div>
                <h3 className="text-lg font-black text-slate-900">
                  에 (장소 · ස්ථාන නිපාතය "-හි / -එහි")
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  පුද්ගලයෙකු හෝ වස්තුවක් පවතින ස්ථානය පෙන්වීමට ස්ථාන නාම පදයට පසුව <strong>에</strong> යොදා 있어요/없어요 සමඟ භාවිතා කරයි.
                </p>
              </div>

              <div className="space-y-2">
                {CHAPTER3_GRAMMAR2_SENTENCES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => playKorean(s.sentenceKo, `ch3_g2s_${s.id}`)}
                    className="w-full p-3 rounded-xl bg-slate-50 hover:bg-blue-50/70 border border-slate-200 hover:border-[#092B63] text-left flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="text-xs">
                      <span className="font-bold text-slate-500 mr-2">
                        {s.isExample ? '[보기]' : `(${s.id})`} {s.place}, {s.item} →
                      </span>
                      <span className="font-black text-[#092B63]">{s.sentenceKo}</span>
                      <div className="text-[11px] text-slate-500 mt-0.5">{s.meaningSi}</div>
                    </div>
                    <Volume2 className="w-4 h-4 text-[#092B63] shrink-0" />
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#092B63]">
                  2. 그림을 보고 [보기]와 같이 대화를 완성하세요 · Book Page 75
                </div>
                <h3 className="text-base font-black text-slate-900">
                  පුද්ගලයා සිටින ස්ථානය විමසීම හා පිළිතුරු දීම
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {CHAPTER3_GRAMMAR2_PICTURES.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => playKorean(`${p.questionKo} ${p.answerKo}`, `ch3_${p.id}`)}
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
                    <div className="space-y-0.5 text-xs">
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

      {/* STEP 07 (p.76): Dialogue 2 + Practice + Useful Expression */}
      {activeTab === 'dialogue2' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                  대화 2 · Book Page 76 (Track 40)
                </div>
                <h3 className="text-lg font-black text-slate-900">
                  දෙවන දෙබස: මාධු (마두) සහ සහරා (자하라)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => playDialogueSequentially(CHAPTER3_DIALOGUE_2, 'ch3_d2_full')}
                className={`px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  playingKey === 'ch3_d2_full'
                    ? 'bg-[#C51D3A] text-white'
                    : 'bg-[#092B63] text-white hover:bg-[#164B9B]'
                }`}
              >
                {playingKey === 'ch3_d2_full' ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>නවත්වන්න</span>
                  </>
                ) : (
                  <>
                    <Headphones className="w-4 h-4" />
                    <span>සම්පූර්ණ දෙබස අසන්න (Track 40)</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50">
                  <img
                    src="/assets/chapter3/scenes/dialogue2_scene.jpg"
                    alt="Restaurant and Hair Salon Dialogue 2 scene Book p.76"
                    referrerPolicy="no-referrer"
                    className="w-full h-auto object-cover"
                  />
                </div>
              </div>

              <div className="lg:col-span-7 space-y-2.5">
                {CHAPTER3_DIALOGUE_2.map((line, idx) => {
                  const isLineActive =
                    playingKey === `ch3_d2_${idx}` ||
                    (playingKey === 'ch3_d2_full' && activeSegmentIdx === idx);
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
                        onClick={() => playKorean(line.korean, `ch3_d2_${idx}`)}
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
                  <div className="font-bold">1. 닛차난 씨는 식당에 있어요?</div>
                  {showD2Answers && <div className="text-[#092B63] font-black pt-1">→ 네, 식당에 있어요.</div>}
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                  <div className="font-bold">2. 아지자 씨는 어디에 있어요?</div>
                  {showD2Answers && <div className="text-[#092B63] font-black pt-1">→ 미용실에 있어요.</div>}
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-black text-slate-900">
                  제시된 표현을 활용하여 대화해 보세요 (Book Page 76 Practice)
                </h4>
                <div className="flex items-center gap-1 p-1 bg-white rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setD2PracticeIdx(0)}
                    className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                      d2PracticeIdx === 0 ? 'bg-[#092B63] text-white' : 'text-slate-600'
                    }`}
                  >
                    사무실 · 컴퓨터
                  </button>
                  <button
                    type="button"
                    onClick={() => setD2PracticeIdx(1)}
                    className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                      d2PracticeIdx === 1 ? 'bg-[#092B63] text-white' : 'text-slate-600'
                    }`}
                  >
                    거실 · 소파
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-4 bg-white rounded-xl border border-slate-200 p-2">
                  <img
                    src="/assets/chapter3/scenes/dialogue2_practice.jpg"
                    alt="Office monitor desk Book p.76"
                    referrerPolicy="no-referrer"
                    className="w-full h-36 object-cover rounded-lg"
                  />
                </div>
                <div className="md:col-span-8 bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 text-xs sm:text-sm">
                    {d2PracticeIdx === 0 ? (
                      <>
                        <div><strong>가:</strong> 여기는 어디예요? · <strong>나:</strong> 여기는 사무실이에요.</div>
                        <div className="text-[#092B63] font-bold">
                          <strong>가:</strong> 사무실에 뭐가 있어요? · <strong>나:</strong> 컴퓨터가 있어요.
                        </div>
                      </>
                    ) : (
                      <>
                        <div><strong>가:</strong> 여기는 어디예요? · <strong>나:</strong> 여기는 거실이에요.</div>
                        <div className="text-[#092B63] font-bold">
                          <strong>가:</strong> 거실에 뭐가 있어요? · <strong>나:</strong> 소파가 있어요.
                        </div>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      playKorean(
                        d2PracticeIdx === 0
                          ? '여기는 어디예요? 여기는 사무실이에요. 사무실에 뭐가 있어요? 컴퓨터가 있어요.'
                          : '여기는 어디예요? 여기는 거실이에요. 거실에 뭐가 있어요? 소파가 있어요.',
                        `ch3_d2_pr_${d2PracticeIdx}`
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
                유용한 표현 · Useful Expression (Book Page 76 · Track 41)
              </div>
              <div className="text-xl font-black text-[#092B63]">알겠습니다.</div>
              <p className="text-xs text-slate-700 leading-relaxed max-w-2xl">
                "තේරුණා / එසේය (Understood)" යන අරුතින් උපදෙසක් හෝ කාර්යයක් භාර ගැනීමේදී භාවිතා කරයි.
                <br />
                <strong>가:</strong> 디안 씨, 이따 두 시에 전화하세요. · <strong>나:</strong> 네, 반장님. 알겠습니다.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                playKorean('디안 씨, 이따 두 시에 전화하세요. 네, 반장님. 알겠습니다.', 'ch3_t41')
              }
              className="px-4 py-2.5 rounded-xl bg-[#092B63] text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer shrink-0"
            >
              <Volume2 className="w-4 h-4" />
              <span>Track 41 අසන්න</span>
            </button>
          </div>

          {renderStepFooterNav()}
        </div>
      )}

      {/* STEP 08 (p.77): Culture - Korea's Cities */}
      {activeTab === 'culture' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                문화와 정보 · Book Page 77
              </div>
              <h3 className="text-lg font-black text-slate-900">
                한국의 도시 (දකුණු කොරියාවේ ප්‍රධාන නගර)
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {CHAPTER3_CITIES.map((city) => (
                <div
                  key={city.nameKo}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-3">
                    <div className="h-52 rounded-lg overflow-hidden border border-slate-200 bg-white">
                      <img
                        src={city.imageUrl}
                        alt={city.nameKo}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="text-base font-black text-[#092B63]">{city.nameKo}</div>
                      <div className="text-xs font-bold text-[#C51D3A]">{city.roleSi}</div>
                      <p className="text-xs text-slate-700 leading-relaxed">{city.descSi}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => playKorean(city.audioKo, `ch3_city_${city.nameKo}`)}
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
              확인해요 · ස්වයං ඇගයීම (Self Assessment · Book Page 77)
            </h4>
            <div className="space-y-2">
              {[
                { ko: '집에 있는 물건의 이름을 말할 수 있다.', si: 'නිවසේ ඇති භාණ්ඩවල නම් කීමට හැකිය.' },
                { ko: '사람이나 물건이 있는 장소를 말할 수 있다.', si: 'පුද්ගලයන් හෝ භාණ්ඩ ඇති ස්ථාන පැවසීමට හැකිය.' },
                { ko: '장소를 묻고 대답할 수 있다.', si: 'ස්ථානය විමසීමට හා පිළිතුරු දීමට හැකිය.' },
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

      {/* STEP 09 (p.78–79) */}
      {activeTab === 'practice_ubt' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                EPS-TOPIK Reading & Listening (Book p.78–79 Model)
              </div>
              <h3 className="text-lg sm:text-xl font-black text-slate-900">
                තෙවන පාඩමට අදාළ UBT විභාග 2 (ප්‍රශ්න 20 බැගින් · සැබෑ පොතේ රූප සමඟ)
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                3. 위치와 장소 පාඩමේ පොතෙන් ලබාගත් සැබෑ රූප රාමු සමඟ Reading 10 + Listening 10 බැගින් සැකසූ UBT විභාග පත්‍ර 2 මෙතැනින් අරඹන්න.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {CHAPTER3_UBT_EXAMS.map((ex, idx) => (
                <div
                  key={ex.id}
                  className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-[#C51D3A]">
                      <span>Chapter 03 UBT Mock 0{idx + 1}</span>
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
                තෙවන පාඩමේ පැවරුම් කට්ටල 3 (Chapter 03 Assignments)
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
                  { id: 'set1' as const, label: 'පැවරුම A · ගෘහ භාණ්ඩ & 있어요', count: CHAPTER3_ASSIGNMENT_SET_1.length },
                  { id: 'set2' as const, label: 'පැවරුම B · ස්ථාන 16 & 에', count: CHAPTER3_ASSIGNMENT_SET_2.length },
                  { id: 'set3' as const, label: 'පැවරුම C · නගර & ශ්‍රවණ', count: CHAPTER3_ASSIGNMENT_SET_3.length },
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
            title="New Syllabus 03 · 3. 위치와 장소 (Pages 70–79)"
            rawPdfUrl={CHAPTER3_TEXTBOOK_PDF_URL}
            downloadUrl={null}
            onClose={() => setShowTextbookPdfModal(false)}
          />
        </Suspense>
      )}
    </div>
  );
};
