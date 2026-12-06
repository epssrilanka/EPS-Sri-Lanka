import React, { useMemo, useState } from 'react';
import {
  CONJUGATION_FOUNDATIONS,
  CORE_PARTICLES_SUMMARY,
  GRAMMAR_88_LIST,
  GRAMMAR_ASSIGNMENTS,
  GRAMMAR_CATEGORY_TABS,
  type GrammarCategory,
} from '../../data/beginnerCourse/grammarCourseData';
import { BeginnerAssignmentRunner } from './BeginnerAssignmentRunner';
import { useKoreanAudio } from './useKoreanAudio';
import { BookOpen, CheckCircle2, Search, Sparkles, Volume2 } from 'lucide-react';

interface GrammarStudioProps {
  studiedGrammarIds: number[];
  onToggleStudiedGrammar: (num: number) => void;
  bestAssignmentScore?: number;
  onSaveAssignmentScore: (score: number, total: number) => void;
}

type GrammarTab = 'foundations' | 'grammar88' | 'assignments';

export const GrammarStudio: React.FC<GrammarStudioProps> = ({
  studiedGrammarIds,
  onToggleStudiedGrammar,
  bestAssignmentScore,
  onSaveAssignmentScore,
}) => {
  const [activeTab, setActiveTab] = useState<GrammarTab>('foundations');
  const [selectedCategory, setSelectedCategory] = useState<GrammarCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const { playingKey, playKorean } = useKoreanAudio();

  const filteredGrammar = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return GRAMMAR_88_LIST.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        item.pattern.toLowerCase().includes(q) ||
        item.meaningSi.toLowerCase().includes(q) ||
        item.exampleKo.toLowerCase().includes(q) ||
        String(item.num) === q
      );
    });
  }, [selectedCategory, searchQuery]);

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="bg-white border border-slate-200 rounded-2xl p-2 flex flex-wrap gap-1.5">
        {(
          [
            { id: 'foundations', label: '1. මූලික නීති සහ නිපාත (Foundations)', icon: Sparkles },
            {
              id: 'grammar88',
              label: `2. අත්‍යවශ්‍ය ව්‍යාකරණ 88 (${studiedGrammarIds.length}/88)`,
              icon: BookOpen,
            },
            { id: 'assignments', label: `3. ව්‍යාකරණ පැවරුම් (${GRAMMAR_ASSIGNMENTS.length})`, icon: CheckCircle2 },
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

      {/* TAB 1: CONJUGATION FOUNDATIONS & PARTICLES */}
      {activeTab === 'foundations' && (
        <div className="space-y-5">
          {CONJUGATION_FOUNDATIONS.map((block) => (
            <div key={block.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div>
                <h3 className="text-base font-black text-[#092B63]">{block.titleSi}</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{block.summarySi}</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {block.steps.map((st, idx) => (
                  <div key={idx} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-bold text-slate-700">{st.condition}</div>
                    <div className="text-xs font-black text-[#164B9B]">{st.result}</div>
                    <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-black text-slate-900">{st.exampleKo}</div>
                        <div className="text-[11px] text-slate-600">{st.exampleSi}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => playKorean(st.exampleKo, `fnd_${block.id}_${idx}`)}
                        className="p-2 rounded-lg bg-white border border-slate-200 hover:border-[#092B63] text-[#092B63] cursor-pointer shrink-0"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}

          {/* Core Particles Matrix */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div>
              <h3 className="text-base font-black text-slate-900">
                මූලික වාක්‍ය නිපාත 5 (Core Sentence Particles)
              </h3>
              <p className="text-xs text-slate-600">
                කොරියානු වාක්‍යයක කතෘ, කර්මය හා ස්ථානය පෙන්වීමට නාමපදයට පසුව එකතු කරන නිපාත.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {CORE_PARTICLES_SUMMARY.map((p) => (
                <div
                  key={p.particle}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="text-sm font-black text-[#092B63]">{p.particle}</div>
                    <div className="text-xs text-slate-700">{p.ruleSi}</div>
                    <div className="text-xs font-bold text-slate-900 pt-1">
                      {p.exKo} <span className="font-normal text-slate-600">· {p.exSi}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => playKorean(p.exKo, `prt_${p.particle}`)}
                    className="p-2 rounded-lg bg-white border border-slate-200 hover:border-[#092B63] text-[#092B63] cursor-pointer shrink-0"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: COMPLETE 88 GRAMMAR PATTERNS */}
      {activeTab === 'grammar88' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  හැමෝටම අත්‍යවශ්‍ය කොරියානු ව්‍යාකරණ 88 (PDF සම්පූර්ණ එකතුව)
                </h3>
                <p className="text-xs text-slate-500">
                  පාඩම් කළ ව්‍යාකරණ ලකුණු කර ඔබගේ ප්‍රගතිය සුරකින්න · පාඩම් කළ ගණන: {studiedGrammarIds.length}/88
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ව්‍යාකරණය හෝ සිංහල අරුත සොයන්න..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#092B63]"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {GRAMMAR_CATEGORY_TABS.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                    selectedCategory === cat.id
                      ? 'bg-[#092B63] text-white border-[#092B63]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {cat.labelSi}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredGrammar.map((item) => {
              const studied = studiedGrammarIds.includes(item.num);
              const isPlaying = playingKey === `gr_${item.num}`;
              return (
                <div
                  key={item.num}
                  className={`bg-white border rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 transition-colors ${
                    studied ? 'border-emerald-300 bg-emerald-50/20' : 'border-slate-200'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-bold text-slate-500 tabular-nums">
                          ව්‍යාකරණ #{item.num}
                        </div>
                        <div className="text-base font-black text-[#092B63]">{item.pattern}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleStudiedGrammar(item.num)}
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

                    <div className="text-xs font-bold text-slate-900">{item.meaningSi}</div>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.ruleSi}</p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-black text-slate-900 break-words">{item.exampleKo}</div>
                      <div className="text-[11px] text-slate-600">{item.exampleSi}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => playKorean(item.exampleKo, `gr_${item.num}`)}
                      className={`p-2 rounded-lg border cursor-pointer shrink-0 ${
                        isPlaying
                          ? 'bg-[#092B63] text-white border-[#092B63]'
                          : 'bg-white text-[#092B63] border-slate-200 hover:border-[#092B63]'
                      }`}
                      title="උදාහරණය අසන්න"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredGrammar.length === 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
              සෙවූ ව්‍යාකරණය හමු නොවීය. වෙනත් වචනයක් උත්සාහ කරන්න.
            </div>
          )}
        </div>
      )}

      {/* TAB 3: GRAMMAR ASSIGNMENTS */}
      {activeTab === 'assignments' && (
        <BeginnerAssignmentRunner
          titleSi="ව්‍යාකරණ හා වාක්‍ය ගොඩනැගීමේ පැවරුම"
          subtitleSi="නිපාත, ක්‍රියාපද කාල සහ ව්‍යාකරණ 88 ඇසුරින් සැකසූ ප්‍රශ්න 12."
          questions={GRAMMAR_ASSIGNMENTS}
          bestScore={bestAssignmentScore}
          totalQuestionsCount={GRAMMAR_ASSIGNMENTS.length}
          onComplete={onSaveAssignmentScore}
        />
      )}
    </div>
  );
};
