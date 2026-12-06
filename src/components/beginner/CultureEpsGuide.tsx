import React, { useMemo, useState } from 'react';
import {
  CULTURE_60_LESSONS,
  CULTURE_ASSIGNMENTS,
  CULTURE_TRACK_TABS,
  SAFETY_SIGN_CARDS,
  type CultureTrackId,
} from '../../data/beginnerCourse/cultureEpsData';
import { BeginnerAssignmentRunner } from './BeginnerAssignmentRunner';
import { useKoreanAudio } from './useKoreanAudio';
import {
  AlertTriangle,
  Ban,
  BookOpen,
  CheckCircle2,
  DoorOpen,
  Search,
  ShieldAlert,
  Volume2,
} from 'lucide-react';

interface CultureEpsGuideProps {
  studiedCultureIds: number[];
  onToggleStudiedCulture: (num: number) => void;
  bestAssignmentScore?: number;
  onSaveAssignmentScore: (score: number, total: number) => void;
}

type CultureTab = 'lessons' | 'signs' | 'assignments';

export const CultureEpsGuide: React.FC<CultureEpsGuideProps> = ({
  studiedCultureIds,
  onToggleStudiedCulture,
  bestAssignmentScore,
  onSaveAssignmentScore,
}) => {
  const [activeTab, setActiveTab] = useState<CultureTab>('lessons');
  const [track, setTrack] = useState<CultureTrackId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [signFilter, setSignFilter] = useState<'all' | 'prohibition' | 'evacuation' | 'mandatory' | 'emergency'>('all');

  const { playingKey, playKorean } = useKoreanAudio();

  const filteredLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CULTURE_60_LESSONS.filter((l) => {
      if (track !== 'all' && l.track !== track) return false;
      if (!q) return true;
      return (
        l.titleSi.toLowerCase().includes(q) ||
        l.titleKo.toLowerCase().includes(q) ||
        l.summarySi.toLowerCase().includes(q) ||
        String(l.num) === q
      );
    });
  }, [track, searchQuery]);

  const filteredSigns = useMemo(() => {
    return SAFETY_SIGN_CARDS.filter((s) => (signFilter === 'all' ? true : s.category === signFilter));
  }, [signFilter]);

  const renderSignBadgeVisual = (category: 'prohibition' | 'evacuation' | 'mandatory' | 'emergency') => {
    if (category === 'prohibition') {
      return (
        <div className="w-12 h-12 rounded-full border-4 border-red-600 bg-white flex items-center justify-center shrink-0">
          <Ban className="w-6 h-6 text-red-600" />
        </div>
      );
    }
    if (category === 'evacuation') {
      return (
        <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
          <DoorOpen className="w-6 h-6" />
        </div>
      );
    }
    if (category === 'mandatory') {
      return (
        <div className="w-12 h-12 rounded-full bg-[#164B9B] text-white flex items-center justify-center shrink-0">
          <ShieldAlert className="w-6 h-6" />
        </div>
      );
    }
    return (
      <div className="w-12 h-12 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
        <AlertTriangle className="w-6 h-6" />
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="bg-white border border-slate-200 rounded-2xl p-2 flex flex-wrap gap-1.5">
        {(
          [
            { id: 'lessons', label: `1. සංස්කෘතිය හා EPS පාඩම් 60 (${studiedCultureIds.length}/60)`, icon: BookOpen },
            { id: 'signs', label: '2. වැඩබිම් ආරක්ෂක සංඥා (පාඩම් 53–56)', icon: ShieldAlert },
            { id: 'assignments', label: `3. සංස්කෘතික හා නීති පැවරුම් (${CULTURE_ASSIGNMENTS.length})`, icon: CheckCircle2 },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                active ? 'bg-[#092B63] text-white' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: ALL 60 CULTURE & EPS LESSONS */}
      {activeTab === 'lessons' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  කොරියානු සංස්කෘතිය, එදිනෙදා ජීවිතය සහ EPS නීති — පාඩම් 60
                </h3>
                <p className="text-xs text-slate-500">
                  කොරියානු ජීවන රටාව, වැඩබිම් ආරක්ෂාව, රක්ෂණ සහ වීසා නීති සිංහලෙන් පාඩම් කරන්න · {studiedCultureIds.length}/60 සම්පූර්ණයි
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="පාඩම හෝ මාතෘකාව සොයන්න..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#092B63]"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CULTURE_TRACK_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTrack(t.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                    track === t.id
                      ? 'bg-[#092B63] text-white border-[#092B63]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {t.labelSi}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredLessons.map((lesson) => {
              const studied = studiedCultureIds.includes(lesson.num);
              return (
                <div
                  key={lesson.num}
                  className={`bg-white border rounded-2xl p-5 flex flex-col justify-between gap-3 ${
                    studied ? 'border-emerald-300 bg-emerald-50/20' : 'border-slate-200'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-bold text-slate-500 tabular-nums">
                          පාඩම #{lesson.num} · {lesson.titleKo}
                        </div>
                        <h4 className="text-sm font-black text-slate-900 mt-0.5">{lesson.titleSi}</h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleStudiedCulture(lesson.num)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer shrink-0 flex items-center gap-1 ${
                          studied
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-600'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{studied ? 'පාඩම් කළා' : 'ලකුණු කරන්න'}</span>
                      </button>
                    </div>

                    <p className="text-xs text-slate-700 leading-relaxed">{lesson.summarySi}</p>

                    <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
                      {lesson.keyPointsSi.map((kp, idx) => (
                        <li key={idx}>{kp}</li>
                      ))}
                    </ul>
                  </div>

                  {lesson.keywordsKo.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
                      {lesson.keywordsKo.map((kw, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => playKorean(kw.ko, `ckw_${lesson.num}_${idx}`)}
                          className={`px-2.5 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 cursor-pointer ${
                            playingKey === `ckw_${lesson.num}_${idx}`
                              ? 'bg-[#092B63] text-white border-[#092B63]'
                              : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-[#092B63]'
                          }`}
                        >
                          <Volume2 className="w-3 h-3 shrink-0" />
                          <span className="font-bold">{kw.ko}</span>
                          <span className="opacity-75">· {kw.si}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: SAFETY SIGNS 53-56 VISUAL WALL */}
      {activeTab === 'signs' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
            <h3 className="text-base font-black text-slate-900">
              කර්මාන්තශාලා සහ වැඩබිම් ආරක්ෂක සංඥා (පාඩම් 53–56)
            </h3>
            <p className="text-xs text-slate-600">
              EPS-TOPIK විභාගයේ අනිවාර්යයෙන්ම පැමිණෙන තහනම් (රතු), අනිවාර්ය උපදෙස් (නිල්), හදිසි පිටවීම් සහ ප්‍රථමාධාර (කොළ) සංඥා.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'සියලුම සංඥා' },
                  { id: 'prohibition', label: '#53 තහනම් සංඥා (금지)' },
                  { id: 'mandatory', label: '#55 අනිවාර්ය පැළඳීම් (지시)' },
                  { id: 'evacuation', label: '#54 හදිසි පිටවීම් (대피로)' },
                  { id: 'emergency', label: '#56 හදිසි ප්‍රතිකාර (비상)' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSignFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                    signFilter === f.id
                      ? 'bg-[#092B63] text-white border-[#092B63]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredSigns.map((sign) => (
              <div
                key={sign.id}
                className="bg-white border border-slate-200 rounded-2xl p-4 flex items-start gap-3.5 hover:border-[#092B63] transition-colors"
              >
                {renderSignBadgeVisual(sign.category)}
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      පාඩම #{sign.lessonNum} · {sign.codeSymbol}
                    </span>
                    <button
                      type="button"
                      onClick={() => playKorean(sign.titleKo, `sg_${sign.id}`)}
                      className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-100 text-[#092B63] cursor-pointer"
                      title="හඬ අසන්න"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="text-base font-black text-[#092B63]">{sign.titleKo}</div>
                  <div className="text-xs font-bold text-slate-900">{sign.titleSi}</div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">{sign.meaningSi}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: CULTURE & EPS ASSIGNMENTS */}
      {activeTab === 'assignments' && (
        <BeginnerAssignmentRunner
          titleSi="සංස්කෘතිය, ආරක්ෂක සංඥා සහ EPS නීති පැවරුම"
          subtitleSi="කොරියානු ආචාර ධර්ම, ආරක්ෂක සංඥා, වීසා සහ රක්ෂණ පිළිබඳ ප්‍රශ්න 12."
          questions={CULTURE_ASSIGNMENTS}
          bestScore={bestAssignmentScore}
          totalQuestionsCount={CULTURE_ASSIGNMENTS.length}
          onComplete={onSaveAssignmentScore}
        />
      )}
    </div>
  );
};
