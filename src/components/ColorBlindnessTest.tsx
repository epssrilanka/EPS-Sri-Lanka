import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  XCircle,
} from 'lucide-react';

export interface ColorBlindnessPlateSpec {
  id: number;
  targetNumber: string;
  options: { id: string; label: string }[];
  correctOptionId: string;
  plateType: string;
  plateTypeSi: string;
  fgColors: string[];
  bgColors: string[];
  seed: number;
}

export interface ColorBlindnessAnswerRecord {
  plateId: number;
  targetNumber: string;
  selectedOptionId: string | null;
  selectedLabel: string;
  correctOptionId: string;
  correctLabel: string;
  isCorrect: boolean;
  plateTypeSi: string;
}

export interface ColorBlindnessResult {
  totalPlates: number;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  passed: boolean; // true when >= 8 / 10
  timedOut: boolean;
  timeSpentSeconds: number;
  answers: ColorBlindnessAnswerRecord[];
}

interface DotItem {
  cx: number;
  cy: number;
  r: number;
  fill: string;
}

const DIGIT_BITMAPS: Record<string, string[]> = {
  '0': [
    '01110',
    '10001',
    '10011',
    '10101',
    '11001',
    '10001',
    '01110',
  ],
  '1': [
    '00100',
    '01100',
    '00100',
    '00100',
    '00100',
    '00100',
    '01110',
  ],
  '2': [
    '01110',
    '10001',
    '00001',
    '00110',
    '01000',
    '10000',
    '11111',
  ],
  '3': [
    '11110',
    '00001',
    '00001',
    '01110',
    '00001',
    '00001',
    '11110',
  ],
  '4': [
    '00010',
    '00110',
    '01010',
    '10010',
    '11111',
    '00010',
    '00010',
  ],
  '5': [
    '11111',
    '10000',
    '11110',
    '00001',
    '00001',
    '10001',
    '01110',
  ],
  '6': [
    '01110',
    '10000',
    '10000',
    '11110',
    '10001',
    '10001',
    '01110',
  ],
  '7': [
    '11111',
    '00001',
    '00010',
    '00100',
    '01000',
    '01000',
    '01000',
  ],
  '8': [
    '01110',
    '10001',
    '10001',
    '01110',
    '10001',
    '10001',
    '01110',
  ],
  '9': [
    '01110',
    '10001',
    '10001',
    '01111',
    '00001',
    '00001',
    '01110',
  ],
};

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function isPointInsideDigitMask(x: number, y: number, targetNumber: string): boolean {
  const digits = targetNumber.split('').filter((c) => DIGIT_BITMAPS[c]);
  if (digits.length === 0) return false;

  const isTwoDigit = digits.length >= 2;
  const colsPerDigit = 5;
  const rows = 7;
  const gapCols = isTwoDigit ? 1.5 : 0;
  const totalCols = digits.length * colsPerDigit + (digits.length - 1) * gapCols;

  const boxW = isTwoDigit ? 148 : 116;
  const boxH = 148;
  const startX = 130 - boxW / 2;
  const startY = 130 - boxH / 2;

  const cellW = boxW / totalCols;
  const cellH = boxH / rows;

  const relX = x - startX;
  const relY = y - startY;
  if (relX < 0 || relY < 0 || relX > boxW || relY > boxH) return false;

  const rIdx = Math.floor(relY / cellH);
  if (rIdx < 0 || rIdx >= rows) return false;

  const colFloat = relX / cellW;
  const spanPerDigit = colsPerDigit + gapCols;
  const digitIdx = Math.floor(colFloat / spanPerDigit);
  if (digitIdx < 0 || digitIdx >= digits.length) return false;

  const cFloat = colFloat - digitIdx * spanPerDigit;
  if (cFloat >= colsPerDigit) return false;

  const cIdx = Math.floor(cFloat);
  const bitmap = DIGIT_BITMAPS[digits[digitIdx]];
  if (!bitmap || bitmap[rIdx]?.[cIdx] !== '1') return false;

  // Soften sharp corners slightly to mimic organic circular dot shapes
  const cellCenterX = (digitIdx * spanPerDigit + cIdx + 0.5) * cellW;
  const cellCenterY = (rIdx + 0.5) * cellH;
  const dx = Math.abs(relX - cellCenterX) / (cellW * 0.58);
  const dy = Math.abs(relY - cellCenterY) / (cellH * 0.58);
  return dx * dx + dy * dy <= 1.28;
}

function generatePlateDots(spec: ColorBlindnessPlateSpec): DotItem[] {
  const rand = createSeededRng(spec.seed);
  const dots: DotItem[] = [];
  const center = 130;
  const plateRadius = 114;
  const padding = 1.65;

  const radiusBuckets = [
    { min: 6.4, max: 8.2, attempts: 240 },
    { min: 4.5, max: 6.1, attempts: 420 },
    { min: 3.1, max: 4.3, attempts: 560 },
    { min: 2.1, max: 2.9, attempts: 680 },
  ];

  for (const bucket of radiusBuckets) {
    for (let i = 0; i < bucket.attempts; i++) {
      const r = bucket.min + rand() * (bucket.max - bucket.min);
      const angle = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * (plateRadius - r - 2);
      const cx = center + Math.cos(angle) * dist;
      const cy = center + Math.sin(angle) * dist;

      let overlaps = false;
      for (let j = 0; j < dots.length; j++) {
        const d = dots[j];
        const dx = cx - d.cx;
        const dy = cy - d.cy;
        const minDist = r + d.r + padding;
        if (dx * dx + dy * dy < minDist * minDist) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;

      const insideDigit = isPointInsideDigitMask(cx, cy, spec.targetNumber);
      const palette = insideDigit ? spec.fgColors : spec.bgColors;
      const fill = palette[Math.floor(rand() * palette.length)];

      dots.push({
        cx: Number(cx.toFixed(1)),
        cy: Number(cy.toFixed(1)),
        r: Number(r.toFixed(1)),
        fill,
      });
    }
  }

  return dots;
}

export const COLOR_BLINDNESS_PLATES: ColorBlindnessPlateSpec[] = [
  {
    id: 1,
    targetNumber: '12',
    options: [
      { id: '12', label: '12' },
      { id: '18', label: '18' },
      { id: '13', label: '13' },
      { id: 'none', label: 'අංකයක් නොපෙනේ' },
    ],
    correctOptionId: '12',
    plateType: 'Control Demonstration Plate',
    plateTypeSi: 'මූලික පාලන පරීක්ෂාව (Control Plate)',
    fgColors: ['#EA580C', '#F97316', '#C2410C', '#FB923C'],
    bgColors: ['#0D9488', '#14B8A6', '#2DD4BF', '#0F766E'],
    seed: 10112,
  },
  {
    id: 2,
    targetNumber: '8',
    options: [
      { id: '3', label: '3' },
      { id: '8', label: '8' },
      { id: '6', label: '6' },
      { id: 'none', label: 'අංකයක් නොපෙනේ' },
    ],
    correctOptionId: '8',
    plateType: 'Red-Green Deficiency Screening',
    plateTypeSi: 'රතු-කොළ වර්ණ දෘෂ්ටි පරීක්ෂාව',
    fgColors: ['#65A30D', '#84CC16', '#4D7C0F', '#A3E635'],
    bgColors: ['#DC2626', '#EF4444', '#E11D48', '#F97316'],
    seed: 20208,
  },
  {
    id: 3,
    targetNumber: '6',
    options: [
      { id: '5', label: '5' },
      { id: '8', label: '8' },
      { id: '6', label: '6' },
      { id: 'none', label: 'අංකයක් නොපෙනේ' },
    ],
    correctOptionId: '6',
    plateType: 'Red-Green Protan/Deutan Plate',
    plateTypeSi: 'රතු-කොළ වර්ණ වෙනස හඳුනාගැනීම',
    fgColors: ['#E11D48', '#F43F5E', '#BE123C', '#FB7185'],
    bgColors: ['#65A30D', '#4D7C0F', '#84CC16', '#78716C'],
    seed: 30306,
  },
  {
    id: 4,
    targetNumber: '29',
    options: [
      { id: '29', label: '29' },
      { id: '70', label: '70' },
      { id: '20', label: '20' },
      { id: 'none', label: 'අංකයක් නොපෙනේ' },
    ],
    correctOptionId: '29',
    plateType: 'Red-Green Confusion Transformation',
    plateTypeSi: 'රතු-කොළ ව්‍යාකූල අංක පරීක්ෂාව',
    fgColors: ['#DC2626', '#EA580C', '#B91C1C', '#F87171'],
    bgColors: ['#10B981', '#059669', '#34D399', '#6B7280'],
    seed: 40429,
  },
  {
    id: 5,
    targetNumber: '57',
    options: [
      { id: '35', label: '35' },
      { id: '57', label: '57' },
      { id: '51', label: '51' },
      { id: 'none', label: 'අංකයක් නොපෙනේ' },
    ],
    correctOptionId: '57',
    plateType: 'Deuteranopia / Protanopia Plate',
    plateTypeSi: 'කොළ-රතු සියුම් වෙනස පරීක්ෂාව',
    fgColors: ['#059669', '#10B981', '#047857', '#34D399'],
    bgColors: ['#EF4444', '#F97316', '#FB7185', '#D97706'],
    seed: 50557,
  },
  {
    id: 6,
    targetNumber: '5',
    options: [
      { id: '2', label: '2' },
      { id: '5', label: '5' },
      { id: '6', label: '6' },
      { id: 'none', label: 'අංකයක් නොපෙනේ' },
    ],
    correctOptionId: '5',
    plateType: 'Vanishing Red-Green Design',
    plateTypeSi: 'වර්ණ අන්ධතා අංක හඳුනාගැනීම',
    fgColors: ['#EA580C', '#D97706', '#F97316', '#C2410C'],
    bgColors: ['#4D7C0F', '#65A30D', '#0D9488', '#6B7280'],
    seed: 60605,
  },
  {
    id: 7,
    targetNumber: '3',
    options: [
      { id: '3', label: '3' },
      { id: '5', label: '5' },
      { id: '8', label: '8' },
      { id: 'none', label: 'අංකයක් නොපෙනේ' },
    ],
    correctOptionId: '3',
    plateType: 'Protan Screening Plate',
    plateTypeSi: 'රතු වර්ණ සංවේදීතා පරීක්ෂාව',
    fgColors: ['#DB2777', '#E11D48', '#BE185D', '#F43F5E'],
    bgColors: ['#65A30D', '#84CC16', '#4D7C0F', '#737373'],
    seed: 70703,
  },
  {
    id: 8,
    targetNumber: '15',
    options: [
      { id: '17', label: '17' },
      { id: '15', label: '15' },
      { id: '16', label: '16' },
      { id: 'none', label: 'අංකයක් නොපෙනේ' },
    ],
    correctOptionId: '15',
    plateType: 'Red-Green Diagnostic Plate',
    plateTypeSi: 'රතු-කොළ වර්ණ දෘෂ්ටි විනිශ්චය',
    fgColors: ['#65A30D', '#A3E635', '#4D7C0F', '#84CC16'],
    bgColors: ['#E11D48', '#EA580C', '#DC2626', '#B45309'],
    seed: 80815,
  },
  {
    id: 9,
    targetNumber: '74',
    options: [
      { id: '21', label: '21' },
      { id: '71', label: '71' },
      { id: '74', label: '74' },
      { id: 'none', label: 'අංකයක් නොපෙනේ' },
    ],
    correctOptionId: '74',
    plateType: 'Deutan / Protan Transformation Plate',
    plateTypeSi: 'කොළ-දුඹුරු වර්ණ පරීක්ෂාව',
    fgColors: ['#16A34A', '#65A30D', '#15803D', '#22C55E'],
    bgColors: ['#D97706', '#DC2626', '#EA580C', '#B45309'],
    seed: 90974,
  },
  {
    id: 10,
    targetNumber: '42',
    options: [
      { id: '42', label: '42' },
      { id: '24', label: '24' },
      { id: '4', label: '4' },
      { id: 'none', label: 'අංකයක් නොපෙනේ' },
    ],
    correctOptionId: '42',
    plateType: 'Blue-Yellow / Tritan & Mixed Plate',
    plateTypeSi: 'නිල්-කහ සහ සමස්ත වර්ණ පරීක්ෂාව',
    fgColors: ['#4F46E5', '#7C3AED', '#2563EB', '#6366F1'],
    bgColors: ['#D97706', '#16A34A', '#CA8A04', '#65A30D'],
    seed: 101042,
  },
];

const PRECOMPUTED_PLATE_DOTS: Record<number, DotItem[]> = Object.fromEntries(
  COLOR_BLINDNESS_PLATES.map((plate) => [plate.id, generatePlateDots(plate)])
);

const IshiharaPlateSvg: React.FC<{
  plate: ColorBlindnessPlateSpec;
  sizeClass?: string;
}> = React.memo(({ plate, sizeClass = 'w-56 h-56 sm:w-64 sm:h-64' }) => {
  const dots = PRECOMPUTED_PLATE_DOTS[plate.id] || [];
  return (
    <svg
      viewBox="0 0 260 260"
      className={`${sizeClass} rounded-full select-none shadow-inner bg-slate-100 border border-slate-200`}
      role="img"
      aria-label={`Color Vision Plate ${plate.id}`}
    >
      <circle cx="130" cy="130" r="126" fill="#F8FAFC" />
      <circle cx="130" cy="130" r="118" fill="#F1F5F9" />
      {dots.map((d, idx) => (
        <circle key={idx} cx={d.cx} cy={d.cy} r={d.r} fill={d.fill} />
      ))}
    </svg>
  );
});

IshiharaPlateSvg.displayName = 'IshiharaPlateSvg';

interface ColorBlindnessTestProps {
  examTitle: string;
  durationSeconds?: number; // defaults to 300 (5 minutes)
  onComplete: (result: ColorBlindnessResult) => void;
}

export const ColorBlindnessTest: React.FC<ColorBlindnessTestProps> = ({
  examTitle,
  durationSeconds = 300,
  onComplete,
}) => {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [timeLeft, setTimeLeft] = useState(durationSeconds);
  const [hasSubmitted, setHasSubmitted] = useState(false);

  const answersRef = useRef<Record<number, string>>({});
  const timeLeftRef = useRef<number>(durationSeconds);
  const completedRef = useRef(false);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    timeLeftRef.current = timeLeft;
  }, [timeLeft]);

  const finishTest = (timedOut: boolean) => {
    if (completedRef.current) return;
    completedRef.current = true;
    setHasSubmitted(true);

    const latest = answersRef.current;
    const records: ColorBlindnessAnswerRecord[] = COLOR_BLINDNESS_PLATES.map((plate) => {
      const selectedId = latest[plate.id] || null;
      const selectedOpt = plate.options.find((o) => o.id === selectedId);
      const correctOpt = plate.options.find((o) => o.id === plate.correctOptionId);
      const isCorrect = selectedId === plate.correctOptionId;
      return {
        plateId: plate.id,
        targetNumber: plate.targetNumber,
        selectedOptionId: selectedId,
        selectedLabel: selectedOpt ? selectedOpt.label : 'පිළිතුරු දී නැත',
        correctOptionId: plate.correctOptionId,
        correctLabel: correctOpt ? correctOpt.label : plate.targetNumber,
        isCorrect,
        plateTypeSi: plate.plateTypeSi,
      };
    });

    const correctCount = records.filter((r) => r.isCorrect).length;
    const answeredCount = records.filter((r) => r.selectedOptionId !== null).length;
    const wrongCount = Math.max(0, answeredCount - correctCount);
    const unansweredCount = Math.max(0, records.length - answeredCount);
    const spent = timedOut
      ? durationSeconds
      : Math.max(1, durationSeconds - timeLeftRef.current);

    onComplete({
      totalPlates: COLOR_BLINDNESS_PLATES.length,
      correctCount,
      wrongCount,
      unansweredCount,
      passed: correctCount >= 8,
      timedOut,
      timeSpentSeconds: spent,
      answers: records,
    });
  };

  useEffect(() => {
    if (hasSubmitted) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasSubmitted]);

  useEffect(() => {
    if (!hasSubmitted && timeLeft === 0) {
      finishTest(true);
    }
  }, [timeLeft, hasSubmitted]);

  const plate = COLOR_BLINDNESS_PLATES[currentIdx] || COLOR_BLINDNESS_PLATES[0];
  const answeredCount = Object.keys(answers).length;
  const mins = Math.floor(timeLeft / 60);
  const secs = timeLeft % 60;
  const timerLabel = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  return (
    <section className="py-6 sm:py-10 bg-slate-50 min-h-[80dvh]">
      <div className="max-w-5xl mx-auto px-3 sm:px-6 space-y-5">
        {/* Top Screening Header Bar */}
        <div className="bg-[#092B63] text-white rounded-2xl p-4 sm:p-5 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
              <Eye className="w-4 h-4 shrink-0" />
              <span className="truncate">
                EPS-TOPIK වෛද්‍ය සුදුසුකම් · 색맹 검사 (Color Blindness Test)
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-black truncate">
              වර්ණ අන්ධතා පරීක්ෂණය — ප්‍රශ්න 10 ({examTitle})
            </h2>
            <p className="text-[11px] text-blue-100">
              සෑම විභාගයකටම පසු අනිවාර්ය වර්ණ දෘෂ්ටි පරීක්ෂණයයි. ලැබී ඇති අමතර කාලය: විනාඩි 5කි.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div
              className={`px-3.5 py-2 rounded-xl border font-mono text-sm sm:text-base font-black tabular-nums flex items-center gap-2 ${
                timeLeft <= 30
                  ? 'bg-red-600 border-red-400 text-white animate-pulse'
                  : timeLeft <= 60
                  ? 'bg-amber-400 border-amber-300 text-slate-950'
                  : 'bg-white/10 border-white/25 text-amber-300'
              }`}
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span>{timerLabel}</span>
            </div>

            <button
              type="button"
              onClick={() => finishTest(false)}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black whitespace-nowrap cursor-pointer transition-colors"
            >
              අවසන් කරන්න (Finish)
            </button>
          </div>
        </div>

        {/* Main Screening Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Plate Display & Prompt */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black bg-[#092B63] text-white px-2.5 py-1 rounded-lg tabular-nums">
                  ප්‍රශ්නය {currentIdx + 1} / {COLOR_BLINDNESS_PLATES.length}
                </span>
                <span className="text-xs font-semibold text-slate-600">
                  {plate.plateTypeSi}
                </span>
              </div>
              <span className="text-xs font-bold text-slate-500 tabular-nums">
                පිළිතුරු දුන් ගණන: {answeredCount}/{COLOR_BLINDNESS_PLATES.length}
              </span>
            </div>

            <div className="text-center space-y-2">
              <p className="text-sm sm:text-base font-extrabold text-slate-900">
                아래 그림에 어떤 숫자가 보입니까?
              </p>
              <p className="text-xs sm:text-sm font-semibold text-slate-600">
                පහත රූප සටහනේ තිත් අතර ඔබට පෙනෙන අංකය නිවැරදිව තෝරන්න:
              </p>
            </div>

            <div className="flex justify-center py-2">
              <IshiharaPlateSvg plate={plate} />
            </div>

            {/* 4 Options Grid */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              {plate.options.map((opt, idx) => {
                const isSelected = answers[plate.id] === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setAnswers((prev) => ({ ...prev, [plate.id]: opt.id }));
                    }}
                    className={`min-h-[52px] px-3.5 py-3 rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#092B63] bg-blue-50 text-[#092B63] ring-2 ring-[#092B63]/30 shadow-xs'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-lg text-xs font-black flex items-center justify-center shrink-0 tabular-nums ${
                        isSelected
                          ? 'bg-[#092B63] text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span className="text-sm sm:text-base font-extrabold leading-tight">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Navigation Footer */}
            <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-bold text-slate-700 flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>පෙර ප්‍රශ්නය</span>
              </button>

              {currentIdx < COLOR_BLINDNESS_PLATES.length - 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    setCurrentIdx((i) => Math.min(COLOR_BLINDNESS_PLATES.length - 1, i + 1))
                  }
                  className="px-5 py-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-black flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <span>ඊළඟ ප්‍රශ්නය</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => finishTest(false)}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 whitespace-nowrap cursor-pointer shadow-sm"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>පරීක්ෂණය Submit කරන්න</span>
                </button>
              )}
            </div>
          </div>

          {/* Right: 10-Plate Navigator & Instructions */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                  වර්ණ පරීක්ෂණ ප්‍රශ්න (1–10)
                </h3>
                <span className="text-xs font-bold text-[#092B63] tabular-nums">
                  {answeredCount} / {COLOR_BLINDNESS_PLATES.length} සම්පූර්ණයි
                </span>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {COLOR_BLINDNESS_PLATES.map((p, idx) => {
                  const isCurr = idx === currentIdx;
                  const isDone = Boolean(answers[p.id]);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      className={`h-11 rounded-xl border text-xs font-black flex items-center justify-center gap-1 tabular-nums transition-all cursor-pointer ${
                        isCurr
                          ? 'bg-[#092B63] text-white border-[#092B63] ring-2 ring-[#092B63]/25'
                          : isDone
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <span>{idx + 1}</span>
                      {isDone && !isCurr && <Check className="w-3 h-3 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 text-[11px] text-slate-700 leading-relaxed space-y-1">
                <div className="font-extrabold text-[#092B63]">උපදෙස්:</div>
                <p>
                  • මෙම පරීක්ෂණය කොරියානු රැකියා (EPS-TOPIK) වෛද්‍ය පරීක්ෂණයට සූදානම් වීම සඳහාය.
                </p>
                <p>
                  • විනාඩි 5ක කාලය අවසන් වූ පසු ස්වයංක්‍රීයව Submit වී විභාග ප්‍රතිඵල සහ වර්ණ අන්ධතා ප්‍රතිඵල වෙන වෙනම පෙන්වනු ඇත.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export const ColorBlindnessResultCard: React.FC<{
  result: ColorBlindnessResult;
}> = ({ result }) => {
  const spentMins = Math.floor(result.timeSpentSeconds / 60);
  const spentSecs = result.timeSpentSeconds % 60;

  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-8 shadow-lg max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div className="flex items-start gap-3.5">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
              result.passed
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-amber-100 text-amber-700'
            }`}
          >
            {result.passed ? (
              <Eye className="w-6 h-6" />
            ) : (
              <AlertTriangle className="w-6 h-6" />
            )}
          </div>
          <div className="space-y-1">
            <div className="text-[11px] font-black uppercase tracking-wider text-slate-500">
              색맹 검사 결과 · වෙන් වූ වර්ණ අන්ධතා පරීක්ෂණ ප්‍රතිඵලය
            </div>
            <h3 className="text-lg sm:text-xl font-black text-slate-900">
              {result.passed
                ? 'වර්ණ දෘෂ්ටිය සාමාන්‍යයි (Normal Color Vision — PASS)'
                : 'වර්ණ දෘෂ්ටිය පිළිබඳ වෛද්‍ය පරීක්ෂණයක් නිර්දේශිතයි (Consult Eye Specialist)'}
            </h3>
            <p className="text-xs text-slate-600 tabular-nums">
              ගත වූ කාලය: විනාඩි {spentMins} තත්පර {spentSecs}
              {result.timedOut ? ' (කාලය අවසන් වී ස්වයංක්‍රීයව Submit විය)' : ''}
            </p>
          </div>
        </div>

        <div
          className={`px-4 py-2 rounded-xl border text-xs font-black flex items-center gap-2 shrink-0 self-start sm:self-center ${
            result.passed
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-amber-50 border-amber-300 text-amber-900'
          }`}
        >
          {result.passed ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{result.passed ? 'COLOR VISION PASS' : 'CONSULT SPECIALIST'}</span>
        </div>
      </div>

      {/* Separated Metrics Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4">
          <span className="text-xs font-bold text-blue-900 block">මුළු ලකුණු</span>
          <div className="text-2xl sm:text-3xl font-black text-[#092B63] tabular-nums mt-1">
            {result.correctCount}{' '}
            <span className="text-xs font-semibold text-blue-700">/ {result.totalPlates}</span>
          </div>
        </div>
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4">
          <span className="text-xs font-bold text-emerald-800 block">නිවැරදි රූප</span>
          <div className="text-2xl font-black text-emerald-700 tabular-nums mt-1">
            {result.correctCount}
          </div>
        </div>
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
          <span className="text-xs font-bold text-red-800 block">වැරදි රූප</span>
          <div className="text-2xl font-black text-red-700 tabular-nums mt-1">
            {result.wrongCount}
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
          <span className="text-xs font-bold text-slate-600 block">පිළිතුරු නොදුන්</span>
          <div className="text-2xl font-black text-slate-700 tabular-nums mt-1">
            {result.unansweredCount}
          </div>
        </div>
      </div>

      {/* Plate-by-plate Breakdown */}
      <div className="space-y-3 pt-2 border-t border-slate-100">
        <h4 className="text-xs sm:text-sm font-black text-slate-900">
          රූප සටහන් 10 හි සවිස්තරාත්මක විශ්ලේෂණය (Plate Review):
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {result.answers.map((rec) => {
            const spec = COLOR_BLINDNESS_PLATES.find((p) => p.id === rec.plateId);
            return (
              <div
                key={rec.plateId}
                className={`p-3 rounded-xl border flex items-center gap-3 ${
                  rec.isCorrect
                    ? 'bg-emerald-50/60 border-emerald-200'
                    : 'bg-red-50/60 border-red-200'
                }`}
              >
                {spec && (
                  <div className="shrink-0">
                    <IshiharaPlateSvg plate={spec} sizeClass="w-12 h-12" />
                  </div>
                )}
                <div className="min-w-0 flex-1 text-xs space-y-0.5">
                  <div className="flex items-center justify-between gap-2 font-black">
                    <span className="text-slate-900 tabular-nums">
                      රූපය {String(rec.plateId).padStart(2, '0')}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-extrabold ${
                        rec.isCorrect ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {rec.isCorrect ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      <span>{rec.isCorrect ? 'නිවැරදියි' : 'වැරදියි'}</span>
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 truncate">{rec.plateTypeSi}</div>
                  <div className="text-[11px] text-slate-700 tabular-nums">
                    ඔබ: <strong>{rec.selectedLabel}</strong> · නිවැරදි අංකය:{' '}
                    <strong className="text-[#092B63]">{rec.correctLabel}</strong>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
