import React, { useMemo, useState } from 'react';
import {
  BASIC_CONSONANTS,
  BASIC_VOWELS,
  BATCHEEM_GROUPS,
  COMPOUND_VOWELS,
  DOUBLE_CONSONANTS,
  HANGUL_ASSIGNMENTS,
  SELECTABLE_BATCHEEM_OPTIONS,
  composeHangulSyllable,
  getSyllableMatrixSinhala,
  type JamoItem,
} from '../../data/beginnerCourse/hangulData';
import { BeginnerAssignmentRunner } from './BeginnerAssignmentRunner';
import { useKoreanAudio } from './useKoreanAudio';
import { getKoreanPronunciation } from '../../utils/koreanPronunciation';
import { CheckCircle2, Eye, EyeOff, Grid, Layers, Sparkles, Volume2 } from 'lucide-react';

interface HangulLabProps {
  bestAssignmentScore?: number;
  onSaveAssignmentScore: (score: number, total: number) => void;
}

type HangulTab = 'letters' | 'matrix' | 'synthesizer' | 'batcheem' | 'assignments';
type MatrixType = 'basic_basic' | 'basic_compound' | 'double_basic' | 'double_compound';

export const HangulLab: React.FC<HangulLabProps> = ({
  bestAssignmentScore,
  onSaveAssignmentScore,
}) => {
  const [activeTab, setActiveTab] = useState<HangulTab>('letters');
  const [selectedJamo, setSelectedJamo] = useState<JamoItem>(BASIC_VOWELS[0]);
  const [matrixType, setMatrixType] = useState<MatrixType>('basic_basic');
  const [practiceBlankMode, setPracticeBlankMode] = useState(false);
  const [revealedCells, setRevealedCells] = useState<Record<string, boolean>>({});
  const [selectedCell, setSelectedCell] = useState<{
    char: string;
    readingSi: string;
    roman: string;
    formula: string;
  } | null>(null);

  // Live Syllable Synthesizer state
  const [synthInitial, setSynthInitial] = useState<string>('ㄱ');
  const [synthVowel, setSynthVowel] = useState<string>('ㅏ');
  const [synthFinal, setSynthFinal] = useState<string>('');

  const { playingKey, playKorean } = useKoreanAudio();

  const matrixRows = useMemo(() => {
    return matrixType === 'double_basic' || matrixType === 'double_compound'
      ? DOUBLE_CONSONANTS
      : BASIC_CONSONANTS;
  }, [matrixType]);

  const matrixCols = useMemo(() => {
    return matrixType === 'basic_compound' || matrixType === 'double_compound'
      ? COMPOUND_VOWELS
      : BASIC_VOWELS;
  }, [matrixType]);

  const synthesizedChar = useMemo(
    () => composeHangulSyllable(synthInitial, synthVowel, synthFinal),
    [synthInitial, synthVowel, synthFinal]
  );

  const synthesizedPhonetic = useMemo(() => {
    if (!synthesizedChar) return { romanized: '', sinhala: '' };
    const matrixSi = getSyllableMatrixSinhala(synthInitial, synthVowel, synthFinal);
    const engine = getKoreanPronunciation(synthesizedChar);
    return {
      sinhala: matrixSi || engine.sinhala,
      romanized: engine.romanized,
    };
  }, [synthesizedChar, synthInitial, synthVowel, synthFinal]);

  const handleSelectJamo = (item: JamoItem) => {
    setSelectedJamo(item);
    // Play a clean pronounceable syllable for consonants (consonant + ㅏ) or vowel (ㅇ + vowel)
    const soundSeed =
      item.type === 'basic_vowel' || item.type === 'compound_vowel'
        ? composeHangulSyllable('ㅇ', item.char, '')
        : composeHangulSyllable(item.char, 'ㅏ', '');
    playKorean(soundSeed || item.sampleWordKo, `jamo_${item.char}`);
  };

  const renderJamoGrid = (title: string, subtitle: string, items: JamoItem[]) => (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
      <div>
        <h3 className="text-sm font-black text-slate-900">{title}</h3>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>
      <div className="grid grid-cols-5 sm:grid-cols-7 lg:grid-cols-10 gap-2">
        {items.map((item) => {
          const isSelected = selectedJamo.char === item.char;
          return (
            <button
              key={item.char}
              type="button"
              onClick={() => handleSelectJamo(item)}
              className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                isSelected
                  ? 'bg-[#092B63] text-white border-[#092B63] shadow-sm'
                  : 'bg-slate-50 hover:bg-blue-50/70 border-slate-200 text-slate-900'
              }`}
            >
              <span className="text-xl sm:text-2xl font-black leading-none">{item.char}</span>
              <span
                className={`text-[11px] font-bold ${
                  isSelected ? 'text-amber-300' : 'text-[#164B9B]'
                }`}
              >
                {item.soundSi}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Sub-module Segmented Navigation */}
      <div className="bg-white border border-slate-200 rounded-2xl p-2 flex flex-wrap gap-1.5">
        {(
          [
            { id: 'letters', label: '1. ස්වර හා ව්‍යංජන (40)', icon: Layers },
            { id: 'matrix', label: '2. අක්ෂර නිපදවීම (වගු 4)', icon: Grid },
            { id: 'synthesizer', label: '3. අකුරු සෑදීමේ විද්‍යාගාරය', icon: Sparkles },
            { id: 'batcheem', label: '4. හල් අකුරු නීති (받침)', icon: CheckCircle2 },
            { id: 'assignments', label: `5. පැවරුම් (${HANGUL_ASSIGNMENTS.length})`, icon: Volume2 },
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
                active
                  ? 'bg-[#092B63] text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: ALL 40 HANGUL LETTERS */}
      {activeTab === 'letters' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-8 space-y-4">
            {renderJamoGrid(
              'මූලික ස්වර 10 (Basic Vowels)',
              'අක්ෂරයක් මත ක්ලික් කර සිංහල උච්චාරණය හා හඬ අසන්න',
              BASIC_VOWELS
            )}
            {renderJamoGrid(
              'සංයුක්ත ස්වර 11 (Compound Vowels)',
              'මූලික ස්වර දෙකක් එක්වී සෑදෙන ස්වර 11',
              COMPOUND_VOWELS
            )}
            {renderJamoGrid(
              'මූලික ව්‍යංජන 14 (Basic Consonants)',
              'වචන ආරම්භයේ, මැද හා හල් වීමේදී ශබ්ද වන ආකාරය',
              BASIC_CONSONANTS
            )}
            {renderJamoGrid(
              'සංයුක්ත (ද්විත්ව) ව්‍යංජන 5 (Double Consonants)',
              'හුස්ම තද කර උච්චාරණය කරන ද්විත්ව අක්ෂර 5',
              DOUBLE_CONSONANTS
            )}
          </div>

          {/* Sticky Inspector Panel */}
          <div className="xl:col-span-4 xl:sticky xl:top-32 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  තෝරාගත් අක්ෂරය
                </div>
                <div className="text-5xl font-black text-[#092B63] mt-1">{selectedJamo.char}</div>
              </div>
              <button
                type="button"
                onClick={() => handleSelectJamo(selectedJamo)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border cursor-pointer ${
                  playingKey === `jamo_${selectedJamo.char}`
                    ? 'bg-[#092B63] text-white border-[#092B63]'
                    : 'bg-blue-50 text-[#092B63] border-blue-200 hover:bg-blue-100'
                }`}
              >
                <Volume2 className="w-4 h-4" />
                <span>ශබ්දය අසන්න</span>
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="font-black text-slate-900 text-sm">{selectedJamo.nameSi}</div>
              <p className="text-slate-600 leading-relaxed">{selectedJamo.tipSi}</p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="text-[11px] font-bold text-slate-500 uppercase">උදාහරණ වචනය</div>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-lg font-black text-slate-900">{selectedJamo.sampleWordKo}</div>
                  <div className="text-xs text-slate-600">{selectedJamo.sampleWordSi}</div>
                </div>
                <button
                  type="button"
                  onClick={() => playKorean(selectedJamo.sampleWordKo, `sw_${selectedJamo.char}`)}
                  className="p-2 rounded-lg bg-white border border-slate-200 text-[#092B63] hover:border-[#092B63] cursor-pointer"
                  title="වචනය අසන්න"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 4 COMBINATORIAL MATRICES FROM THE PDFs */}
      {activeTab === 'matrix' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-black text-slate-900">
                අක්ෂර නිපදවීම — ව්‍යංජන හා ස්වර සංයෝජන වගු 4
              </h3>
              <p className="text-xs text-slate-600">
                PDF පොත් 4 හි සියලුම සංයෝජන වගු: ඕනෑම අකුරක් මත ක්ලික් කර උච්චාරණය හා හඬ පරීක්ෂා කරන්න.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPracticeBlankMode((p) => !p);
                  setRevealedCells({});
                }}
                className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer ${
                  practiceBlankMode
                    ? 'bg-amber-50 border-amber-400 text-amber-900'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {practiceBlankMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{practiceBlankMode ? 'හිස් පුහුණු පුවරුව (Self-Test On)' : 'හිස් පුහුණු පුවරුව (Self-Test)'}</span>
              </button>
            </div>
          </div>

          {/* 4 Matrix Switchers */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'basic_basic', label: 'වගුව 1: මූලික ව්‍යංජන × මූලික ස්වර (14×10)' },
                { id: 'basic_compound', label: 'වගුව 2: මූලික ව්‍යංජන × සංයුක්ත ස්වර (14×11)' },
                { id: 'double_basic', label: 'වගුව 3: සංයුක්ත ව්‍යංජන × මූලික ස්වර (5×10)' },
                { id: 'double_compound', label: 'වගුව 4: සංයුක්ත ව්‍යංජන × සංයුක්ත ස්වර (5×11)' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMatrixType(m.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                  matrixType === m.id
                    ? 'bg-[#092B63] text-white border-[#092B63]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {selectedCell && (
            <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4">
                <div className="text-3xl font-black text-[#092B63]">{selectedCell.char}</div>
                <div className="text-xs space-y-0.5">
                  <div className="font-bold text-slate-900">
                    {selectedCell.formula} · සිංහල හඬ: <strong className="text-[#092B63]">{selectedCell.readingSi}</strong> · ({selectedCell.roman})
                  </div>
                  <div className="text-slate-600">අකුර කියවීම පුහුණු වීමට හඬ නැවත අසන්න.</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => playKorean(selectedCell.char, `sel_${selectedCell.char}`)}
                className="px-3.5 py-2 rounded-lg text-xs font-bold bg-[#092B63] text-white flex items-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>අසන්න</span>
              </button>
            </div>
          )}

          {/* Matrix Table */}
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-center border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-800">
                  <th className="p-2 border-b border-r border-slate-200 font-black min-w-[64px] sticky left-0 bg-slate-100 z-10">
                    ව්‍යංජන \ ස්වර
                  </th>
                  {matrixCols.map((v) => (
                    <th key={v.char} className="p-2 border-b border-r border-slate-200 min-w-[66px]">
                      <div className="text-base font-black text-[#092B63]">{v.char}</div>
                      <div className="text-[10px] font-bold text-slate-600">{v.soundSi}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrixRows.map((c) => (
                  <tr key={c.char} className="hover:bg-slate-50/70">
                    <th className="p-2 border-b border-r border-slate-200 bg-slate-50 sticky left-0 z-10">
                      <div className="text-base font-black text-slate-900">{c.char}</div>
                      <div className="text-[10px] font-semibold text-slate-600">{c.soundSi}</div>
                    </th>
                    {matrixCols.map((v) => {
                      const syllable = composeHangulSyllable(c.char, v.char, '');
                      const readingSi = getSyllableMatrixSinhala(c.char, v.char, '');
                      const roman = getKoreanPronunciation(syllable).romanized;
                      const key = `${c.char}_${v.char}`;
                      const isHidden = practiceBlankMode && !revealedCells[key];
                      const isCellSelected = selectedCell?.char === syllable;

                      return (
                        <td key={key} className="p-1 border-b border-r border-slate-200">
                          <button
                            type="button"
                            onClick={() => {
                              if (practiceBlankMode) {
                                setRevealedCells((prev) => ({ ...prev, [key]: true }));
                              }
                              setSelectedCell({
                                char: syllable,
                                readingSi,
                                roman,
                                formula: `${c.char} + ${v.char}`,
                              });
                              playKorean(syllable, `cell_${syllable}`);
                            }}
                            className={`w-full py-1.5 px-1 rounded-lg transition-colors cursor-pointer flex flex-col items-center ${
                              isCellSelected
                                ? 'bg-[#092B63] text-white'
                                : isHidden
                                ? 'bg-slate-100 hover:bg-blue-50 text-slate-400'
                                : 'hover:bg-blue-50 text-slate-900'
                            }`}
                          >
                            {isHidden ? (
                              <span className="text-xs font-bold py-2">?</span>
                            ) : (
                              <>
                                <span className="text-base font-black leading-tight">{syllable}</span>
                                <span
                                  className={`text-[10px] font-semibold leading-tight ${
                                    isCellSelected ? 'text-amber-200' : 'text-slate-600'
                                  }`}
                                >
                                  {readingSi}
                                </span>
                              </>
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: LIVE INTERACTIVE SYLLABLE SYNTHESIZER */}
      {activeTab === 'synthesizer' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-6">
          <div>
            <h3 className="text-base font-black text-slate-900">
              කොරියානු අකුරු නිර්මාණ විද්‍යාගාරය (Interactive Syllable Builder)
            </h3>
            <p className="text-xs text-slate-600">
              ආරම්භක ව්‍යංජනය + ස්වරය + අවසන් හල් අකුර (받침) තෝරා අලුත් අක්ෂරය සෑදෙන ආකාරය හා හඬ අත්හදා බලන්න.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Result Card */}
            <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-2xl p-6 text-center space-y-4">
              <div className="text-xs font-bold text-slate-500">
                {synthInitial} + {synthVowel} {synthFinal ? `+ ${synthFinal}` : ''}
              </div>
              <div className="text-7xl font-black text-[#092B63] leading-none py-2">
                {synthesizedChar}
              </div>
              <div className="space-y-1">
                <div className="text-lg font-black text-slate-900">{synthesizedPhonetic.sinhala}</div>
                <div className="text-xs font-semibold text-slate-500 uppercase">
                  Romanized: {synthesizedPhonetic.romanized}
                </div>
              </div>
              <button
                type="button"
                onClick={() => playKorean(synthesizedChar, `synth_${synthesizedChar}`)}
                className="w-full py-3 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] flex items-center justify-center gap-2 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                <span>සෑදුණු අකුරේ හඬ අසන්න</span>
              </button>
            </div>

            {/* Pickers */}
            <div className="lg:col-span-7 space-y-4">
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-700">1. ආරම්භක ව්‍යංජනය තෝරන්න (초성):</div>
                <div className="flex flex-wrap gap-1.5">
                  {[...BASIC_CONSONANTS, ...DOUBLE_CONSONANTS].map((c) => (
                    <button
                      key={c.char}
                      type="button"
                      onClick={() => setSynthInitial(c.char)}
                      className={`w-10 h-10 rounded-lg border text-sm font-black cursor-pointer ${
                        synthInitial === c.char
                          ? 'bg-[#092B63] text-white border-[#092B63]'
                          : 'bg-white text-slate-800 border-slate-200 hover:border-[#092B63]'
                      }`}
                    >
                      {c.char}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-700">2. ස්වරය තෝරන්න (중성):</div>
                <div className="flex flex-wrap gap-1.5">
                  {[...BASIC_VOWELS, ...COMPOUND_VOWELS].map((v) => (
                    <button
                      key={v.char}
                      type="button"
                      onClick={() => setSynthVowel(v.char)}
                      className={`w-10 h-10 rounded-lg border text-sm font-black cursor-pointer ${
                        synthVowel === v.char
                          ? 'bg-[#164B9B] text-white border-[#164B9B]'
                          : 'bg-white text-slate-800 border-slate-200 hover:border-[#164B9B]'
                      }`}
                    >
                      {v.char}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-700">3. හල් අකුර (받침 - අත්‍යවශ්‍ය නොවේ):</div>
                <div className="flex flex-wrap gap-1.5">
                  {SELECTABLE_BATCHEEM_OPTIONS.map((opt) => (
                    <button
                      key={opt.char || 'none'}
                      type="button"
                      onClick={() => setSynthFinal(opt.char)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                        synthFinal === opt.char
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-600'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: BATCHEEM 7 FINAL SOUND RULES */}
      {activeTab === 'batcheem' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <h3 className="text-base font-black text-slate-900">
              හල් අකුරු උච්චාරණ නීති 7 (받침 — Final Consonants)
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              අක්ෂරයක යටින් පැමිණෙන සියලුම ව්‍යංජන අවසානයේ උච්චාරණය වන්නේ ප්‍රධාන ශබ්ද 7 කට පමණි (ㄱ, ㄴ, ㄷ, ㄹ, ㅁ, ㅂ, ㅇ).
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {BATCHEEM_GROUPS.map((grp) => (
              <div key={grp.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="w-10 h-10 rounded-xl bg-blue-50 text-[#092B63] font-black text-xl flex items-center justify-center">
                      {grp.representative}
                    </span>
                    <div>
                      <div className="text-sm font-black text-slate-900">
                        {grp.letters.join(' · ')}
                      </div>
                      <div className="text-xs font-bold text-emerald-700">අවසන් හඬ: {grp.soundSi}</div>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{grp.ruleSi}</p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  {grp.examples.map((ex) => (
                    <button
                      key={ex.ko}
                      type="button"
                      onClick={() => playKorean(ex.ko, `ex_${ex.ko}`)}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-[#092B63] text-left flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div>
                        <div className="text-sm font-black text-[#092B63]">{ex.ko}</div>
                        <div className="text-[11px] text-slate-600">
                          {ex.reading} · {ex.si}
                        </div>
                      </div>
                      <Volume2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: HANGUL ASSIGNMENTS */}
      {activeTab === 'assignments' && (
        <BeginnerAssignmentRunner
          titleSi="අක්ෂර මාලාව හා උච්චාරණ පැවරුම"
          subtitleSi="ස්වර, ව්‍යංජන, සංයුක්ත අක්ෂර සහ හල් අකුරු (받침) පිළිබඳ ඔබගේ දැනුම පරීක්ෂා කරන්න."
          questions={HANGUL_ASSIGNMENTS}
          bestScore={bestAssignmentScore}
          totalQuestionsCount={HANGUL_ASSIGNMENTS.length}
          onComplete={onSaveAssignmentScore}
        />
      )}
    </div>
  );
};
