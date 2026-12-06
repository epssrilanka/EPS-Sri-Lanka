import React, { useMemo, useState } from 'react';
import {
  KOREAN_NUMBERS_1_TO_12,
  NATIVE_TENS,
  SINO_TENS,
  TIME_ASSIGNMENTS,
  TIME_DIALOGUES,
  TIME_PERIOD_WORDS,
  buildKoreanTimePhrase,
} from '../../data/beginnerCourse/timeNumbersData';
import { BeginnerAssignmentRunner } from './BeginnerAssignmentRunner';
import { useKoreanAudio } from './useKoreanAudio';
import { CheckCircle2, Clock, Hash, MessageCircle, Volume2 } from 'lucide-react';

interface TimeNumbersLabProps {
  bestAssignmentScore?: number;
  onSaveAssignmentScore: (score: number, total: number) => void;
}

type TimeTab = 'clock' | 'numbers' | 'dialogues' | 'assignments';

export const TimeNumbersLab: React.FC<TimeNumbersLabProps> = ({
  bestAssignmentScore,
  onSaveAssignmentScore,
}) => {
  const [activeTab, setActiveTab] = useState<TimeTab>('clock');
  const [hour12, setHour12] = useState<number>(11);
  const [minute, setMinute] = useState<number>(30);
  const [period, setPeriod] = useState<'AM' | 'PM' | 'NIGHT'>('AM');

  const { playingKey, playKorean } = useKoreanAudio();

  const builtTime = useMemo(
    () => buildKoreanTimePhrase(hour12, minute, period),
    [hour12, minute, period]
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
            { id: 'numbers', label: '2. මූලික හා සයිනෝ සංඛ්‍යා වගු', icon: Hash },
            { id: 'dialogues', label: '3. වේලාව විමසන ප්‍රශ්න හා පිළිතුරු', icon: MessageCircle },
            { id: 'assignments', label: `4. PDF පැවරුම් (${TIME_ASSIGNMENTS.length})`, icon: CheckCircle2 },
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
                වේලාව කීමේ ප්‍රධාන නීතිය (PDF සාරාංශය)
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

      {/* TAB 2: COMPLETE NUMBER TABLES */}
      {activeTab === 'numbers' && (
        <div className="space-y-5">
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

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="text-sm font-black text-slate-900">
                අංක 1 සිට 12 දක්වා — මූලික කොරියානු vs සයිනෝ කොරියානු සංඛ්‍යා
              </h3>
              <p className="text-xs text-slate-500">
                ඕනෑම අංකයක් මත ක්ලික් කර උච්චාරණය අසන්න.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-3">අංකය</th>
                    <th className="p-3">මූලික සංඛ්‍යා (Native)</th>
                    <th className="p-3">පැය (시) සමඟ</th>
                    <th className="p-3">සයිනෝ සංඛ්‍යා (Sino - 분/초)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {KOREAN_NUMBERS_1_TO_12.map((row) => (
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h4 className="text-sm font-black text-slate-900">දහයේ ගුණාකාර — සයිනෝ ක්‍රමය (මිනිත්තු සඳහා)</h4>
              <div className="grid grid-cols-3 gap-2">
                {SINO_TENS.map((t) => (
                  <button
                    key={t.num}
                    type="button"
                    onClick={() => playKorean(t.ko, `st_${t.num}`)}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-[#092B63] text-left cursor-pointer"
                  >
                    <div className="text-xs font-bold text-slate-500 tabular-nums">{t.num}</div>
                    <div className="text-sm font-black text-[#092B63]">{t.ko}</div>
                    <div className="text-[11px] text-slate-600">{t.si}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h4 className="text-sm font-black text-slate-900">දහයේ ගුණාකාර — මූලික කොරියානු (වයස/ගණන් කිරීම)</h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {NATIVE_TENS.map((t) => (
                  <button
                    key={t.num}
                    type="button"
                    onClick={() => playKorean(t.ko, `nt_${t.num}`)}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-[#092B63] text-left cursor-pointer"
                  >
                    <div className="text-xs font-bold text-slate-500 tabular-nums">{t.num}</div>
                    <div className="text-sm font-black text-[#092B63]">{t.ko}</div>
                    <div className="text-[11px] text-slate-600">{t.si}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: DIALOGUES FROM PDF */}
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

      {/* TAB 4: WORKSHEET & TIME ASSIGNMENTS */}
      {activeTab === 'assignments' && (
        <BeginnerAssignmentRunner
          titleSi="සංඛ්‍යා සහ වේලාව ගණනය කිරීමේ පැවරුම"
          subtitleSi="PDF පැවරුම් 12 ඇතුළුව වේලාව කියවීම හා සංඛ්‍යා භාවිතය පිළිබඳ ප්‍රශ්න 14ක්."
          questions={TIME_ASSIGNMENTS}
          bestScore={bestAssignmentScore}
          totalQuestionsCount={TIME_ASSIGNMENTS.length}
          onComplete={onSaveAssignmentScore}
        />
      )}
    </div>
  );
};
