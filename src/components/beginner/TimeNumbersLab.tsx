import React, { useMemo, useState } from 'react';
import {
  KOREAN_NUMBERS_1_TO_12,
  KOREAN_NUMBERS_13_TO_20,
  NATIVE_COUNTERS,
  NATIVE_TENS,
  SINO_COUNTERS,
  SINO_LARGE_NUMBERS,
  SINO_TENS,
  SINO_ZERO_TO_NINE,
  TIME_ASSIGNMENTS,
  TIME_DIALOGUES,
  TIME_PERIOD_WORDS,
  buildKoreanTimePhrase,
  buildNativeKoreanNumber,
  buildSinoKoreanNumber,
} from '../../data/beginnerCourse/timeNumbersData';
import { BeginnerAssignmentRunner } from './BeginnerAssignmentRunner';
import { useKoreanAudio } from './useKoreanAudio';
import { CheckCircle2, Clock, Hash, Layers, MessageCircle, Volume2 } from 'lucide-react';

interface TimeNumbersLabProps {
  bestAssignmentScore?: number;
  onSaveAssignmentScore: (score: number, total: number) => void;
}

type TimeTab = 'clock' | 'numbers' | 'counters' | 'dialogues' | 'assignments';

export const TimeNumbersLab: React.FC<TimeNumbersLabProps> = ({
  bestAssignmentScore,
  onSaveAssignmentScore,
}) => {
  const [activeTab, setActiveTab] = useState<TimeTab>('clock');
  const [hour12, setHour12] = useState<number>(11);
  const [minute, setMinute] = useState<number>(30);
  const [period, setPeriod] = useState<'AM' | 'PM' | 'NIGHT'>('AM');
  const [practiceSinoInput, setPracticeSinoInput] = useState<number>(2560);
  const [practiceNativeInput, setPracticeNativeInput] = useState<number>(24);
  const [counterViewMode, setCounterViewMode] = useState<'both' | 'sino' | 'native'>('both');

  const { playingKey, playKorean } = useKoreanAudio();

  const builtTime = useMemo(
    () => buildKoreanTimePhrase(hour12, minute, period),
    [hour12, minute, period]
  );

  const builtSino = useMemo(() => buildSinoKoreanNumber(practiceSinoInput), [practiceSinoInput]);
  const builtNative = useMemo(
    () => buildNativeKoreanNumber(practiceNativeInput),
    [practiceNativeInput]
  );

  const hourAngle = ((hour12 % 12) + minute / 60) * 30;
  const minuteAngle = minute * 6;

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="bg-white border border-slate-200 rounded-2xl p-2 flex flex-wrap gap-1.5">
        {(
          [
            { id: 'clock', label: '1. සජීවී ඔරලෝසු පුහුණුව (시 / 분)', icon: Clock },
            { id: 'numbers', label: '2. සම්පූර්ණ සංඛ්‍යා වගු (සයිනෝ & මූලික)', icon: Hash },
            { id: 'counters', label: '3. සියලුම ගණන් කිරීමේ ඒකක (Counters)', icon: Layers },
            { id: 'dialogues', label: '4. දෙබස් හා වාක්‍ය උදාහරණ', icon: MessageCircle },
            { id: 'assignments', label: `5. පැවරුම් (${TIME_ASSIGNMENTS.length})`, icon: CheckCircle2 },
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

      {/* TAB 1: INTERACTIVE ANALOG/DIGITAL CLOCK BUILDER */}
      {activeTab === 'clock' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Clock Visual & Live Readout */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col items-center text-center space-y-5">
            <svg viewBox="0 0 200 200" className="w-48 h-48" aria-label="Interactive Korean Clock">
              <circle cx="100" cy="100" r="92" fill="#F8FAFC" stroke="#092B63" strokeWidth="4" />
              {[...Array(12)].map((_, i) => {
                const ang = (i * 30 * Math.PI) / 180;
                const x1 = 100 + 78 * Math.sin(ang);
                const y1 = 100 - 78 * Math.cos(ang);
                const x2 = 100 + 86 * Math.sin(ang);
                const y2 = 100 - 86 * Math.cos(ang);
                const tx = 100 + 64 * Math.sin(ang);
                const ty = 100 - 64 * Math.cos(ang);
                const label = i === 0 ? 12 : i;
                return (
                  <g key={i}>
                    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#475569" strokeWidth="2.5" />
                    <text
                      x={tx}
                      y={ty + 4}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="800"
                      fill="#0F172A"
                    >
                      {label}
                    </text>
                  </g>
                );
              })}
              {/* Hour hand */}
              <line
                x1="100"
                y1="100"
                x2={100 + 44 * Math.sin((hourAngle * Math.PI) / 180)}
                y2={100 - 44 * Math.cos((hourAngle * Math.PI) / 180)}
                stroke="#092B63"
                strokeWidth="5"
                strokeLinecap="round"
              />
              {/* Minute hand */}
              <line
                x1="100"
                y1="100"
                x2={100 + 68 * Math.sin((minuteAngle * Math.PI) / 180)}
                y2={100 - 68 * Math.cos((minuteAngle * Math.PI) / 180)}
                stroke="#C51D3A"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <circle cx="100" cy="100" r="5" fill="#092B63" />
            </svg>

            <div className="w-full space-y-2 pt-2 border-t border-slate-100">
              <div className="text-xs font-bold text-slate-500 tabular-nums">
                {builtTime.sinhalaText}
              </div>
              <div className="text-xl sm:text-2xl font-black text-[#092B63] break-words">
                {builtTime.fullPhrase}
              </div>
              <div className="flex flex-wrap justify-center gap-2 text-xs pt-1">
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 font-bold text-slate-700">
                  {builtTime.periodKo} (වරුව)
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-blue-50 font-bold text-[#092B63]">
                  {builtTime.hourKo} (මූලික සංඛ්‍යා)
                </span>
                {builtTime.minuteKo && (
                  <span className="px-2.5 py-1 rounded-lg bg-rose-50 font-bold text-[#C51D3A]">
                    {builtTime.minuteKo} (සයිනෝ සංඛ්‍යා)
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => playKorean(builtTime.fullPhrase, 'clock_play')}
              className={`w-full py-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                playingKey === 'clock_play'
                  ? 'bg-[#164B9B] text-white'
                  : 'bg-[#092B63] text-white hover:bg-[#164B9B]'
              }`}
            >
              <Volume2 className="w-4 h-4" />
              <span>වේලාව කියවන හඬ අසන්න</span>
            </button>
          </div>

          {/* Clock Controls & Rules */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5">
              {/* Period Picker */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-700">1. දවසේ වේලාව (AM / PM / Night):</div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'AM', ko: '오전', si: 'පෙරවරු (AM)' },
                      { id: 'PM', ko: '오후', si: 'පස්වරු (PM)' },
                      { id: 'NIGHT', ko: '밤', si: 'රාත්‍රී (Night)' },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPeriod(p.id)}
                      className={`p-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                        period === p.id
                          ? 'bg-[#092B63] text-white border-[#092B63]'
                          : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-[#092B63]'
                      }`}
                    >
                      <div>{p.ko}</div>
                      <div className={`text-[10px] ${period === p.id ? 'text-blue-100' : 'text-slate-500'}`}>
                        {p.si}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Hour Picker */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-700">
                  2. පැය (시) — මූලික කොරියානු සංඛ්‍යා (한, 두, 세, 네...):
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setHour12(h)}
                      className={`py-2 rounded-lg border text-xs font-black tabular-nums cursor-pointer ${
                        hour12 === h
                          ? 'bg-[#092B63] text-white border-[#092B63]'
                          : 'bg-white text-slate-800 border-slate-200 hover:border-[#092B63]'
                      }`}
                    >
                      {h}
                    </button>
                  ))}
                </div>
              </div>

              {/* Minute Slider & Presets */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>3. මිනිත්තු (분) — සයිනෝ කොරියානු සංඛ්‍යා (일, 이, 삼...):</span>
                  <span className="text-[#C51D3A] tabular-nums">{minute} 분</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={59}
                  value={minute}
                  onChange={(e) => setMinute(Number(e.target.value))}
                  className="w-full accent-[#092B63] cursor-pointer"
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[0, 5, 10, 15, 20, 30, 40, 45, 50].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMinute(m)}
                      className={`px-2.5 py-1 rounded-lg border text-xs font-bold tabular-nums cursor-pointer ${
                        minute === m
                          ? 'bg-[#C51D3A] text-white border-[#C51D3A]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      :{String(m).padStart(2, '0')}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Golden Time Rule Box */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2.5">
              <div className="text-sm font-black text-slate-900">
                වේලාව කීමේ ප්‍රධාන නීතිය
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-200 space-y-1">
                  <div className="font-black text-[#092B63]">පැය (시) → මූලික සංඛ්‍යා</div>
                  <p className="text-slate-700">
                    1, 2, 3, 4, 11, 12 යන අංක <strong>시</strong> සමඟ එන විට <strong>한, 두, 세, 네, 열한, 열두</strong> ලෙස කෙටි වේ.
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-rose-50/60 border border-rose-200 space-y-1">
                  <div className="font-black text-[#C51D3A]">මිනිත්තු (분) හා තත්පර (초) → සයිනෝ සංඛ්‍යා</div>
                  <p className="text-slate-700">
                    일, 이, 삼, 사, 오, 육, 칠, 팔, 구, 십 භාවිතා වේ. මිනිත්තු 30 සඳහා <strong>반</strong> යෙදිය හැක.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: COMPLETE SINO & NATIVE NUMBER SYSTEMS + LIVE CONVERTER */}
      {activeTab === 'numbers' && (
        <div className="space-y-5">
          {/* Interactive Live Number Pronunciation Converter */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#C51D3A]">
                    Sino-Korean Generator (0 – 9,999)
                  </span>
                  <h3 className="text-sm font-black text-slate-900">
                    සයිනෝ (චීන) සංඛ්‍යා සජීවී පරිවර්තකය
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => playKorean(builtSino.ko.split(' ')[0], 'gen_sino')}
                  className="px-3 py-2 rounded-xl bg-[#C51D3A] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>උච්චාරණය</span>
                </button>
              </div>
              <input
                type="number"
                min={0}
                max={9999}
                value={practiceSinoInput}
                onChange={(e) => setPracticeSinoInput(Math.max(0, Math.min(9999, Number(e.target.value) || 0)))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-black text-slate-900 focus:outline-none focus:border-[#C51D3A] tabular-nums"
              />
              <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xl font-black text-[#C51D3A]">{builtSino.ko}</div>
                  <div className="text-xs font-bold text-slate-700 mt-0.5">
                    උච්චාරණය: {builtSino.si}
                  </div>
                </div>
                <span className="text-xs font-bold text-slate-500 tabular-nums">
                  {practiceSinoInput.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#092B63]">
                    Native Korean Generator (1 – 99)
                  </span>
                  <h3 className="text-sm font-black text-slate-900">
                    මූලික කොරියානු සංඛ්‍යා සජීවී පරිවර්තකය
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => playKorean(builtNative.counterKo, 'gen_native')}
                  className="px-3 py-2 rounded-xl bg-[#092B63] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>උච්චාරණය</span>
                </button>
              </div>
              <input
                type="number"
                min={1}
                max={99}
                value={practiceNativeInput}
                onChange={(e) => setPracticeNativeInput(Math.max(1, Math.min(99, Number(e.target.value) || 1)))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-black text-slate-900 focus:outline-none focus:border-[#092B63] tabular-nums"
              />
              <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 grid grid-cols-2 gap-3">
                <div>
                  <div className="text-[10px] font-bold text-slate-500 uppercase">සාමාන්‍ය ගණන් කිරීම</div>
                  <div className="text-base font-black text-[#092B63]">{builtNative.baseKo}</div>
                  <div className="text-[11px] font-semibold text-slate-700">{builtNative.baseSi}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-500 uppercase">ඒකක (시/개/살) සමඟ</div>
                  <div className="text-base font-black text-emerald-700">{builtNative.counterKo} ~</div>
                  <div className="text-[11px] font-semibold text-slate-700">{builtNative.counterSi}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {TIME_PERIOD_WORDS.map((item) => (
              <div key={item.ko} className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-lg font-black text-[#092B63]">{item.ko}</span>
                  <button
                    type="button"
                    onClick={() => playKorean(item.ko, `tp_${item.ko}`)}
                    className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-100 text-[#092B63] cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-xs font-bold text-slate-900">{item.si}</div>
                <p className="text-[11px] text-slate-600">{item.ruleSi}</p>
              </div>
            ))}
          </div>

          {/* 0-9 Sino Basics */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-black text-slate-900">
              චීන (සයිනෝ) මූලික ඉලක්කම් 0 – 9 (Sino-Korean Digits)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {SINO_ZERO_TO_NINE.map((d) => (
                <button
                  key={d.num}
                  type="button"
                  onClick={() => playKorean(d.ko.split(' ')[0], `sz_${d.num}`)}
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-[#C51D3A] text-left cursor-pointer"
                >
                  <div className="text-xs font-bold text-slate-500 tabular-nums">{d.num}</div>
                  <div className="text-base font-black text-[#C51D3A]">{d.ko}</div>
                  <div className="text-[11px] text-slate-700">{d.si}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Full 1-20 Side-by-side Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="text-sm font-black text-slate-900">
                අංක 1 සිට 20 දක්වා — මූලික කොරියානු vs සයිනෝ (චීන) කොරියානු සංඛ්‍යා
              </h3>
              <p className="text-xs text-slate-500">
                ඕනෑම අංකයක් මත ක්ලික් කර නිවැරදි උච්චාරණය අසන්න.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-3">අංකය</th>
                    <th className="p-3">මූලික සංඛ්‍යා (Native Korean)</th>
                    <th className="p-3">ඒකක (시 / 개) සමඟ</th>
                    <th className="p-3">සයිනෝ සංඛ්‍යා (Sino-Korean)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[...KOREAN_NUMBERS_1_TO_12, ...KOREAN_NUMBERS_13_TO_20].map((row) => (
                    <tr key={row.num} className="hover:bg-slate-50">
                      <td className="p-3 font-black text-slate-900 tabular-nums">{row.num}</td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => playKorean(row.nativeKo, `nat_${row.num}`)}
                          className="inline-flex items-center gap-1.5 font-bold text-[#092B63] hover:underline cursor-pointer"
                        >
                          <span>{row.nativeKo}</span>
                          <span className="text-slate-500 font-normal">({row.nativeSi})</span>
                          <Volume2 className="w-3 h-3" />
                        </button>
                      </td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => playKorean(row.nativeHourForm || '', `hr_${row.num}`)}
                          className="inline-flex items-center gap-1.5 font-bold text-emerald-700 hover:underline cursor-pointer"
                        >
                          <span>{row.nativeHourForm}</span>
                          <Volume2 className="w-3 h-3" />
                        </button>
                      </td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => playKorean(row.sinoKo, `sin_${row.num}`)}
                          className="inline-flex items-center gap-1.5 font-bold text-[#C51D3A] hover:underline cursor-pointer"
                        >
                          <span>{row.sinoKo}</span>
                          <span className="text-slate-500 font-normal">({row.sinoSi})</span>
                          <Volume2 className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* All Tens 10-90 + Large Sino Numbers 100 - 100,000,000 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h4 className="text-sm font-black text-slate-900">
                දහයේ ගුණාකාර (10 – 100) — සයිනෝ / චීන ක්‍රමය
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {SINO_TENS.map((t) => (
                  <button
                    key={t.num}
                    type="button"
                    onClick={() => playKorean(t.ko, `st_${t.num}`)}
                    className="p-2.5 rounded-xl bg-rose-50/50 border border-rose-200 hover:border-[#C51D3A] text-left cursor-pointer"
                  >
                    <div className="text-xs font-bold text-slate-500 tabular-nums">{t.num}</div>
                    <div className="text-sm font-black text-[#C51D3A]">{t.ko}</div>
                    <div className="text-[11px] text-slate-700">{t.si}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h4 className="text-sm font-black text-slate-900">
                දහයේ ගුණාකාර (10 – 90) — මූලික කොරියානු ක්‍රමය
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {NATIVE_TENS.map((t) => (
                  <button
                    key={t.num}
                    type="button"
                    onClick={() => playKorean(t.ko.split(' ')[0], `nt_${t.num}`)}
                    className="p-2.5 rounded-xl bg-blue-50/50 border border-blue-200 hover:border-[#092B63] text-left cursor-pointer"
                  >
                    <div className="text-xs font-bold text-slate-500 tabular-nums">{t.num}</div>
                    <div className="text-sm font-black text-[#092B63]">{t.ko}</div>
                    <div className="text-[11px] text-slate-700">{t.si}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h4 className="text-sm font-black text-slate-900">
              විශාල චීන (සයිනෝ) සංඛ්‍යා — සියය සිට කෝටි දක්වා (100 – 100,000,000)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {SINO_LARGE_NUMBERS.map((item) => (
                <button
                  key={item.numLabel}
                  type="button"
                  onClick={() => playKorean(item.exampleKo, `lg_${item.numericValue}`)}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-[#092B63] text-left space-y-1 cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-slate-500 tabular-nums">{item.numLabel}</span>
                    <Volume2 className="w-3.5 h-3.5 text-[#092B63]" />
                  </div>
                  <div className="text-base font-black text-[#092B63]">
                    {item.ko} <span className="text-xs font-semibold text-slate-600">({item.si})</span>
                  </div>
                  <div className="text-[11px] font-bold text-emerald-700">{item.exampleKo}</div>
                  <div className="text-[11px] text-slate-600">{item.exampleSi}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: COMPLETE SINO vs NATIVE COUNTERS WITH PRONUNCIATIONS & EXAMPLES */}
      {activeTab === 'counters' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-black text-slate-900">
                චීන (සයිනෝ) සහ කොරියානු (මූලික) සංඛ්‍යා වලින් ගණනය කරන සියලුම දේවල්
              </h3>
              <p className="text-xs text-slate-500">
                සෑම ඒකකයකම නිවැරදි සිංහල උච්චාරණය සහ උදාහරණ වල හඬ මත ක්ලික් කර සවන් දෙන්න.
              </p>
            </div>
            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
              {(
                [
                  { id: 'both', label: 'දෙකම පෙන්වන්න' },
                  { id: 'sino', label: `චීන / සයිනෝ (${SINO_COUNTERS.length})` },
                  { id: 'native', label: `මූලික කොරියානු (${NATIVE_COUNTERS.length})` },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setCounterViewMode(mode.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    counterViewMode === mode.id
                      ? 'bg-white text-[#092B63] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>

          {(counterViewMode === 'both' || counterViewMode === 'sino') && (
            <div className="space-y-3">
              <div className="bg-rose-50 border border-rose-200 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-black text-[#C51D3A]">
                    A. චීන (සයිනෝ) සංඛ්‍යා වලින් ගණනය කරන දේවල් (일, 이, 삼, 사, 오...)
                  </h4>
                  <p className="text-xs text-rose-900">
                    දිනය, මාසය, වර්ෂය, සතිය, මාස ගණන, මිනිත්තු, තත්පර, අංක, මහල්, ආහාර කොටස්, බර, දිග, පරිමාව, මුදල් සහ උමං දුම්රිය අංක.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-xs font-black text-[#C51D3A]">
                  ඒකක {SINO_COUNTERS.length}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {SINO_COUNTERS.map((counter) => (
                  <div
                    key={counter.id}
                    className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-lg font-black text-[#C51D3A]">
                            {counter.unitKo}{' '}
                            <span className="text-xs font-bold text-slate-600">
                              [{counter.unitPronunciationSi}]
                            </span>
                          </div>
                          <div className="text-xs font-extrabold text-slate-900 mt-0.5">
                            {counter.categorySi}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => playKorean(counter.unitKo, `su_${counter.id}`)}
                          className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-[#C51D3A] cursor-pointer shrink-0"
                          title="උච්චාරණය අසන්න"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">{counter.ruleSi}</p>
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-slate-100">
                      {counter.examples.map((ex, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => playKorean(ex.ko, `sex_${counter.id}_${i}`)}
                          className="w-full p-2.5 rounded-xl bg-slate-50 hover:bg-rose-50/70 border border-slate-200 flex items-center justify-between gap-2 text-left cursor-pointer"
                        >
                          <div>
                            <div className="text-xs font-black text-slate-900">
                              {ex.ko}{' '}
                              <span className="font-semibold text-[#C51D3A]">
                                ({ex.pronunciationSi})
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-600">{ex.meaningSi}</div>
                          </div>
                          <Volume2 className="w-3.5 h-3.5 text-[#C51D3A] shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(counterViewMode === 'both' || counterViewMode === 'native') && (
            <div className="space-y-3">
              <div className="bg-blue-50 border border-blue-200 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-black text-[#092B63]">
                    B. මූලික කොරියානු සංඛ්‍යා වලින් ගණනය කරන දේවල් (하나→한, 둘→두, 셋→세, 넷→네, 스물→스무)
                  </h4>
                  <p className="text-xs text-blue-950">
                    පැය, පැය ගණන, භාණ්ඩ, වාහන, බෝතල්, කෝප්ප, කොළ, පොත්, යුගල, සතුන්, පුද්ගලයන්, වයස, වාර ගණන සහ නිවාස.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-xs font-black text-[#092B63]">
                  ඒකක {NATIVE_COUNTERS.length}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {NATIVE_COUNTERS.map((counter) => (
                  <div
                    key={counter.id}
                    className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-lg font-black text-[#092B63]">
                            {counter.unitKo}{' '}
                            <span className="text-xs font-bold text-slate-600">
                              [{counter.unitPronunciationSi}]
                            </span>
                          </div>
                          <div className="text-xs font-extrabold text-slate-900 mt-0.5">
                            {counter.categorySi}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => playKorean(counter.unitKo, `nu_${counter.id}`)}
                          className="p-2 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#092B63] cursor-pointer shrink-0"
                          title="උච්චාරණය අසන්න"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">{counter.ruleSi}</p>
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-slate-100">
                      {counter.examples.map((ex, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => playKorean(ex.ko, `nex_${counter.id}_${i}`)}
                          className="w-full p-2.5 rounded-xl bg-slate-50 hover:bg-blue-50/70 border border-slate-200 flex items-center justify-between gap-2 text-left cursor-pointer"
                        >
                          <div>
                            <div className="text-xs font-black text-slate-900">
                              {ex.ko}{' '}
                              <span className="font-semibold text-[#092B63]">
                                ({ex.pronunciationSi})
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-600">{ex.meaningSi}</div>
                          </div>
                          <Volume2 className="w-3.5 h-3.5 text-[#092B63] shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: DIALOGUES */}
      {activeTab === 'dialogues' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {TIME_DIALOGUES.map((dlg, idx) => (
            <div key={idx} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold text-slate-500 uppercase">ප්‍රශ්නය {idx + 1}</div>
                  <div className="text-base font-black text-[#092B63] mt-0.5">{dlg.qKo}</div>
                  <div className="text-xs text-slate-600">{dlg.qSi}</div>
                </div>
                <button
                  type="button"
                  onClick={() => playKorean(dlg.qKo, `dq_${idx}`)}
                  className="p-2 rounded-lg bg-slate-100 hover:bg-blue-100 text-[#092B63] cursor-pointer shrink-0"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-black text-emerald-800">{dlg.aKo}</div>
                  <div className="text-xs text-slate-600">{dlg.aSi}</div>
                </div>
                <button
                  type="button"
                  onClick={() => playKorean(dlg.aKo, `da_${idx}`)}
                  className="p-2 rounded-lg bg-white border border-slate-200 hover:border-emerald-600 text-emerald-700 cursor-pointer shrink-0"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 5: WORKSHEET & NUMBER/COUNTER ASSIGNMENTS */}
      {activeTab === 'assignments' && (
        <BeginnerAssignmentRunner
          titleSi="සංඛ්‍යා, ගණන් කිරීමේ ඒකක සහ වේලාව පිළිබඳ පැවරුම"
          subtitleSi="වේලාව කියවීම, චීන (සයිනෝ) සංඛ්‍යා ඒකක සහ මූලික කොරියානු ඒකක පිළිබඳ ප්‍රශ්න 28ක්."
          questions={TIME_ASSIGNMENTS}
          bestScore={bestAssignmentScore}
          totalQuestionsCount={TIME_ASSIGNMENTS.length}
          onComplete={onSaveAssignmentScore}
        />
      )}
    </div>
  );
};
