import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Flame,
  Sparkles,
  TrendingDown,
  TrendingUp,
  ArrowRight,
  Calendar,
  Eye,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getColomboDateKey } from '../utils/deviceId';

export type AnalyticsNavCategory =
  | 'beginner'
  | 'ubt_exam'
  | 'questions'
  | 'dictionary'
  | 'books';

interface StudentProgressAnalyticsHeroProps {
  onNavigateCategory?: (cat: AnalyticsNavCategory) => void;
}

type RangeDays = 7 | 14 | 30;

type SeriesKey =
  | 'beginner'
  | 'ubtExams'
  | 'questionsSolved'
  | 'dictionarySearches'
  | 'booksAudioVideo';

interface DayActivityPoint {
  date: string;
  shortLabel: string;
  fullLabel: string;
  beginner: number;
  ubtExams: number;
  questionsSolved: number;
  dictionarySearches: number;
  booksAudioVideo: number;
  total: number;
  prevTotal: number | null;
  deltaFromPrev: number | null;
  isDropDay: boolean;
  isBestDay: boolean;
  isToday: boolean;
}

interface SeriesConfig {
  key: SeriesKey;
  label: string;
  shortLabel: string;
  color: string;
  softBg: string;
  dotClass: string;
  navCategory: AnalyticsNavCategory;
}

const SERIES_CONFIGS: SeriesConfig[] = [
  {
    key: 'beginner',
    label: 'මුල සිට ඉගෙනුම',
    shortLabel: 'මුල සිට',
    color: '#E11D48',
    softBg: 'bg-rose-50 text-rose-700 border-rose-200',
    dotClass: 'bg-rose-600',
    navCategory: 'beginner',
  },
  {
    key: 'ubtExams',
    label: 'UBT විභාග',
    shortLabel: 'UBT',
    color: '#092B63',
    softBg: 'bg-blue-50 text-[#092B63] border-blue-200',
    dotClass: 'bg-[#092B63]',
    navCategory: 'ubt_exam',
  },
  {
    key: 'questionsSolved',
    label: 'ප්‍රශ්න බැංකුව',
    shortLabel: 'ප්‍රශ්න',
    color: '#059669',
    softBg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-600',
    navCategory: 'questions',
  },
  {
    key: 'dictionarySearches',
    label: 'ඩික්ෂනරිය',
    shortLabel: 'ඩික්ෂනරි',
    color: '#D97706',
    softBg: 'bg-amber-50 text-amber-700 border-amber-200',
    dotClass: 'bg-amber-600',
    navCategory: 'dictionary',
  },
  {
    key: 'booksAudioVideo',
    label: 'පොත් · ශබ්ද · වීඩියෝ',
    shortLabel: 'පොත්/Audio',
    color: '#4F46E5',
    softBg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    dotClass: 'bg-indigo-600',
    navCategory: 'books',
  },
];

const SINHALA_MONTHS_SHORT = [
  'ජන',
  'පෙබ',
  'මාර්',
  'අප්‍රේ',
  'මැයි',
  'ජූනි',
  'ජූලි',
  'අගෝ',
  'සැප්',
  'ඔක්',
  'නොවැ',
  'දෙසැ',
];

function shiftColomboDateKey(baseDateKey: string, deltaDays: number): string {
  const [y, m, d] = baseDateKey.split('-').map((n) => parseInt(n, 10));
  if (!y || !m || !d) return baseDateKey;
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function formatDateLabels(dateKey: string): { shortLabel: string; fullLabel: string } {
  const parts = dateKey.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return { shortLabel: dateKey, fullLabel: dateKey };
  }
  const [y, m, d] = parts;
  const monthShort = SINHALA_MONTHS_SHORT[Math.max(0, Math.min(11, m - 1))] || String(m);
  return {
    shortLabel: `${m}/${d}`,
    fullLabel: `${y} ${monthShort} ${d}`,
  };
}

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  let path = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    path += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(
      1
    )}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return path;
}

export const StudentProgressAnalyticsHero: React.FC<StudentProgressAnalyticsHeroProps> = ({
  onNavigateCategory,
}) => {
  const { currentUser, examAttempts, studentStudyProgress, packageUsageSummary } = useApp();
  const [rangeDays, setRangeDays] = useState<RangeDays>(14);
  const [visibleSeries, setVisibleSeries] = useState<Record<SeriesKey, boolean>>({
    beginner: true,
    ubtExams: true,
    questionsSolved: true,
    dictionarySearches: true,
    booksAudioVideo: true,
  });
  const [inspectedIndex, setInspectedIndex] = useState<number | null>(null);

  const todayKey = getColomboDateKey();

  // Build dense 30-day dataset first so streak & range slices are accurate
  const full30Days = useMemo(() => {
    const logMap = studentStudyProgress?.dailyActivityLog || {};

    // Index student's exam attempts by Colombo date
    const ubtCountByDate: Record<string, number> = {};
    if (currentUser) {
      for (const att of examAttempts) {
        if (att.userId !== currentUser.id || !att.date) continue;
        const dKey = getColomboDateKey(new Date(att.date));
        ubtCountByDate[dKey] = (ubtCountByDate[dKey] || 0) + 1;
      }
    }

    const rawPoints: Omit<
      DayActivityPoint,
      'prevTotal' | 'deltaFromPrev' | 'isDropDay' | 'isBestDay'
    >[] = [];

    for (let offset = -29; offset <= 0; offset++) {
      const dateKey = shiftColomboDateKey(todayKey, offset);
      const stored = logMap[dateKey];
      const { shortLabel, fullLabel } = formatDateLabels(dateKey);

      let beginner = Math.max(0, Number(stored?.beginner || 0));
      let ubtExams = Math.max(0, Number(stored?.ubtExams || 0), ubtCountByDate[dateKey] || 0);
      let questionsSolved = Math.max(0, Number(stored?.questionsSolved || 0));
      let dictionarySearches = Math.max(0, Number(stored?.dictionarySearches || 0));
      let booksAudioVideo = Math.max(0, Number(stored?.booksAudioVideo || 0));

      if (dateKey === todayKey) {
        ubtExams = Math.max(ubtExams, packageUsageSummary.ubt.used);
        questionsSolved = Math.max(
          questionsSolved,
          packageUsageSummary.questions.used,
          currentUser?.lastActiveDate === todayKey ? currentUser.dailyQuestionsSolvedToday || 0 : 0
        );
        dictionarySearches = Math.max(dictionarySearches, packageUsageSummary.dictionary.used);
        booksAudioVideo = Math.max(booksAudioVideo, packageUsageSummary.audio.used);
      }

      const total =
        beginner + ubtExams + questionsSolved + dictionarySearches + booksAudioVideo;

      rawPoints.push({
        date: dateKey,
        shortLabel,
        fullLabel,
        beginner,
        ubtExams,
        questionsSolved,
        dictionarySearches,
        booksAudioVideo,
        total,
        isToday: dateKey === todayKey,
      });
    }

    return rawPoints;
  }, [
    studentStudyProgress?.dailyActivityLog,
    examAttempts,
    currentUser,
    todayKey,
    packageUsageSummary,
  ]);

  // Compute study streak across the 30-day window
  const streakInfo = useMemo(() => {
    const todayPoint = full30Days[full30Days.length - 1];
    const yesterdayPoint = full30Days[full30Days.length - 2];
    let streak = 0;
    let cursor = todayPoint && todayPoint.total > 0 ? full30Days.length - 1 : full30Days.length - 2;
    while (cursor >= 0 && full30Days[cursor].total > 0) {
      streak++;
      cursor--;
    }
    const waitingForToday =
      Boolean(todayPoint && todayPoint.total === 0) &&
      Boolean(yesterdayPoint && yesterdayPoint.total > 0);
    return { streak, waitingForToday };
  }, [full30Days]);

  // Slice to selected timeframe (7 / 14 / 30 days) and annotate drops + peak
  const timelineDays: DayActivityPoint[] = useMemo(() => {
    const sliced = full30Days.slice(full30Days.length - rangeDays);
    const maxTotal = sliced.reduce((max, item) => (item.total > max ? item.total : max), 0);
    // Prefer latest occurrence if tied for best day
    let bestDateKey = '';
    if (maxTotal > 0) {
      for (let i = sliced.length - 1; i >= 0; i--) {
        if (sliced[i].total === maxTotal) {
          bestDateKey = sliced[i].date;
          break;
        }
      }
    }

    return sliced.map((item, idx) => {
      const prevTotal = idx > 0 ? sliced[idx - 1].total : null;
      const deltaFromPrev = prevTotal !== null ? item.total - prevTotal : null;
      const isDropDay = prevTotal !== null && prevTotal > 0 && item.total < prevTotal;
      const isBestDay = maxTotal > 0 && item.date === bestDateKey;
      return {
        ...item,
        prevTotal,
        deltaFromPrev,
        isDropDay,
        isBestDay,
      };
    });
  }, [full30Days, rangeDays]);

  const todayPoint = timelineDays[timelineDays.length - 1];
  const yesterdayPoint = timelineDays.length >= 2 ? timelineDays[timelineDays.length - 2] : undefined;
  const bestDayPoint = useMemo(
    () => timelineDays.find((d) => d.isBestDay) || null,
    [timelineDays]
  );

  // Period totals per section
  const periodTotals = useMemo(() => {
    const totals: Record<SeriesKey, number> & { overall: number } = {
      beginner: 0,
      ubtExams: 0,
      questionsSolved: 0,
      dictionarySearches: 0,
      booksAudioVideo: 0,
      overall: 0,
    };
    for (const d of timelineDays) {
      totals.beginner += d.beginner;
      totals.ubtExams += d.ubtExams;
      totals.questionsSolved += d.questionsSolved;
      totals.dictionarySearches += d.dictionarySearches;
      totals.booksAudioVideo += d.booksAudioVideo;
      totals.overall += d.total;
    }
    return totals;
  }, [timelineDays]);

  // Day-over-day comparison for drop alert
  const dropComparison = useMemo(() => {
    if (!todayPoint || !yesterdayPoint) {
      return { isDropped: false, dropCount: 0, dropPct: 0, vsLabel: 'ඊයේ' };
    }
    if (yesterdayPoint.total > 0 && todayPoint.total < yesterdayPoint.total) {
      const dropCount = yesterdayPoint.total - todayPoint.total;
      const dropPct = Math.round((dropCount / yesterdayPoint.total) * 100);
      return {
        isDropped: true,
        dropCount,
        dropPct,
        yesterdayTotal: yesterdayPoint.total,
        todayTotal: todayPoint.total,
        vsLabel: 'ඊයේ',
      };
    }
    return {
      isDropped: false,
      dropCount: 0,
      dropPct: 0,
      yesterdayTotal: yesterdayPoint.total,
      todayTotal: todayPoint.total,
      vsLabel: 'ඊයේ',
    };
  }, [todayPoint, yesterdayPoint]);

  const activeSeriesList = useMemo(
    () => SERIES_CONFIGS.filter((s) => visibleSeries[s.key]),
    [visibleSeries]
  );

  const toggleSeries = (key: SeriesKey) => {
    setVisibleSeries((prev) => {
      const enabledCount = Object.values(prev).filter(Boolean).length;
      if (prev[key] && enabledCount <= 1) {
        // Clicking the last remaining active line restores all lines
        return {
          beginner: true,
          ubtExams: true,
          questionsSolved: true,
          dictionarySearches: true,
          booksAudioVideo: true,
        };
      }
      return { ...prev, [key]: !prev[key] };
    });
  };

  const showAllSeries = () => {
    setVisibleSeries({
      beginner: true,
      ubtExams: true,
      questionsSolved: true,
      dictionarySearches: true,
      booksAudioVideo: true,
    });
  };

  const allSeriesVisible = activeSeriesList.length === SERIES_CONFIGS.length;

  // Chart Geometry (Responsive SVG ViewBox)
  const SVG_W = 860;
  const SVG_H = 264;
  const PAD_L = 38;
  const PAD_R = 20;
  const PAD_T = 28;
  const PAD_B = 34;
  const PLOT_W = SVG_W - PAD_L - PAD_R;
  const PLOT_H = SVG_H - PAD_T - PAD_B;

  const yMax = useMemo(() => {
    let maxVal = 0;
    for (const day of timelineDays) {
      for (const s of activeSeriesList) {
        const val = day[s.key];
        if (val > maxVal) maxVal = val;
      }
    }
    if (maxVal <= 4) return 4;
    if (maxVal <= 8) return 8;
    if (maxVal <= 12) return 12;
    const rawTop = Math.ceil(maxVal * 1.16);
    const step = Math.max(2, Math.ceil(rawTop / 4));
    return step * 4;
  }, [timelineDays, activeSeriesList]);

  const yTicks = useMemo(() => {
    return [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
      ratio,
      value: Math.round(yMax * ratio),
      y: PAD_T + PLOT_H * (1 - ratio),
    }));
  }, [yMax, PLOT_H]);

  const getX = (idx: number): number => {
    if (timelineDays.length <= 1) return PAD_L + PLOT_W / 2;
    return PAD_L + (idx / (timelineDays.length - 1)) * PLOT_W;
  };

  const getY = (val: number): number => {
    const clamped = Math.max(0, Math.min(yMax, val));
    return PAD_T + PLOT_H - (clamped / yMax) * PLOT_H;
  };

  const seriesPaths = useMemo(() => {
    return activeSeriesList.map((series) => {
      const coords = timelineDays.map((d, idx) => ({
        x: getX(idx),
        y: getY(d[series.key]),
        value: d[series.key],
      }));
      return {
        series,
        coords,
        pathD: buildSmoothPath(coords),
      };
    });
  }, [activeSeriesList, timelineDays, yMax]);

  const safeInspectedIndex =
    inspectedIndex !== null && inspectedIndex >= 0 && inspectedIndex < timelineDays.length
      ? inspectedIndex
      : timelineDays.length - 1;
  const inspectedDay = timelineDays[safeInspectedIndex];

  const bestDayDominantSection = useMemo(() => {
    if (!bestDayPoint) return null;
    let bestSeries = SERIES_CONFIGS[0];
    let bestVal = -1;
    for (const s of SERIES_CONFIGS) {
      if (bestDayPoint[s.key] > bestVal) {
        bestVal = bestDayPoint[s.key];
        bestSeries = s;
      }
    }
    return bestVal > 0 ? { series: bestSeries, value: bestVal } : null;
  }, [bestDayPoint]);

  const xLabelStride = rangeDays === 7 ? 1 : rangeDays === 14 ? 2 : 5;
  const bandWidth = timelineDays.length > 1 ? PLOT_W / (timelineDays.length - 1) : PLOT_W;

  const todayDelta = todayPoint?.deltaFromPrev ?? null;

  return (
    <section
      aria-label="සිසු දෛනික අධ්‍යාපන ප්‍රගති විශ්ලේෂණය"
      className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-5"
    >
      {/* Top Header + Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-extrabold uppercase tracking-wider text-[#092B63]">
              Daily Study Analytics
            </span>
            <span>·</span>
            <span className="tabular-nums">
              පසුගිය දින {rangeDays} · මුළු ක්‍රියාකාරකම්{' '}
              <strong className="text-slate-900">{periodTotals.overall}</strong>
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-black text-slate-900">
            දෛනික අධ්‍යාපන නියැලීම සහ ප්‍රගති විශ්ලේෂණ ප්‍රස්ථාරය
          </h2>
          <p className="text-xs text-slate-600">
            මුල සිට ඉගෙනුම, UBT විභාග, ප්‍රශ්න බැංකුව, ඩික්ෂනරිය සහ පොත්/ශබ්ද/වීඩියෝ භාවිතය වෙන වෙන වර්ණ ලයින් මගින් පෙන්වයි.
          </p>
        </div>

        {/* Timeframe Switcher */}
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 self-start lg:self-center shrink-0">
          {([7, 14, 30] as RangeDays[]).map((days) => {
            const active = rangeDays === days;
            return (
              <button
                key={days}
                type="button"
                onClick={() => {
                  setRangeDays(days);
                  setInspectedIndex(null);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#092B63] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                }`}
              >
                දින {days}
              </button>
            );
          })}
        </div>
      </div>

      {/* Summary KPI Row: Today + Streak + Best Day + Drop/Momentum Alert */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* 1. Today's Total Work */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-600">අද මුළු වැඩ ගණන</span>
            {todayDelta !== null && todayDelta < 0 ? (
              <TrendingDown className="w-4 h-4 text-rose-600 shrink-0" />
            ) : (
              <TrendingUp className="w-4 h-4 text-emerald-600 shrink-0" />
            )}
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900 tabular-nums">
              {todayPoint?.total || 0}
            </span>
            {todayDelta !== null && (
              <span
                className={`text-xs font-extrabold tabular-nums ${
                  todayDelta > 0
                    ? 'text-emerald-700'
                    : todayDelta < 0
                    ? 'text-rose-600'
                    : 'text-slate-500'
                }`}
              >
                {todayDelta > 0
                  ? `▲ +${todayDelta} ඊයේට වඩා`
                  : todayDelta < 0
                  ? `▼ ${todayDelta} ඊයේට වඩා`
                  : 'ඊයේ හා සමානයි'}
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-500 tabular-nums">
            ඊයේ කළ මුළු වැඩ: <strong className="text-slate-700">{yesterdayPoint?.total || 0}</strong>
          </div>
        </div>

        {/* 2. Continuous Study Streak */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-600">අඛණ්ඩ අධ්‍යාපන රිද්මය</span>
            <Flame
              className={`w-4 h-4 shrink-0 ${
                streakInfo.streak > 0 ? 'text-amber-500 eps-soft-float' : 'text-slate-400'
              }`}
            />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-black text-slate-900 tabular-nums">
              {streakInfo.streak}
            </span>
            <span className="text-xs font-bold text-slate-600">දින අඛණ්ඩව</span>
          </div>
          <div className="text-[11px] text-slate-500">
            {streakInfo.waitingForToday
              ? 'අදත් අවම එක් පුහුණුවක් සිදු කර රිද්මය රැක ගන්න!'
              : streakInfo.streak > 0
              ? 'දිනපතා පුහුණුවීම ඉහළ ප්‍රතිඵල ගෙන දෙයි.'
              : 'අද පළමු පුහුණුවෙන් ඔබේ Streak ආරම්භ කරන්න.'}
          </div>
        </div>

        {/* 3. Animated Best Day Spotlight */}
        <div
          className={`rounded-xl border p-4 flex flex-col justify-between gap-2 ${
            bestDayPoint
              ? 'border-emerald-200 bg-emerald-50/70'
              : 'border-slate-200 bg-slate-50/70'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-emerald-900">
              හොඳම ප්‍රගති දිනය (Best Day)
            </span>
            <Award
              className={`w-4 h-4 shrink-0 ${
                bestDayPoint ? 'text-amber-600 eps-soft-float' : 'text-slate-400'
              }`}
            />
          </div>
          {bestDayPoint ? (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-2xl font-black text-emerald-900 tabular-nums">
                  වැඩ {bestDayPoint.total}
                </span>
                <span className="text-xs font-bold text-emerald-800 tabular-nums">
                  {bestDayPoint.fullLabel}
                </span>
              </div>
              <div className="text-[11px] text-emerald-800 tabular-nums">
                වැඩිම අංශය:{' '}
                <strong>
                  {bestDayDominantSection
                    ? `${bestDayDominantSection.series.shortLabel} (${bestDayDominantSection.value})`
                    : '—'}
                </strong>
              </div>
            </>
          ) : (
            <>
              <div className="text-lg font-black text-slate-500">දත්ත රැස්වෙමින් පවතී</div>
              <div className="text-[11px] text-slate-500">
                පාඩම් හෝ ප්‍රශ්න කළ පසු Best Day මෙහි දිස්වේ
              </div>
            </>
          )}
        </div>

        {/* 4. Animated Drop Warning OR Momentum Status */}
        {dropComparison.isDropped ? (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-amber-900">
                වැඩ අඩු වීමේ අනතුරු ඇඟවීම
              </span>
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 eps-warning-beat" />
            </div>
            <div className="text-xs font-bold text-slate-900 leading-snug tabular-nums">
              ඊයේට වඩා අද වැඩ{' '}
              <span className="text-rose-700 font-black">
                {dropComparison.dropCount} කින් ({dropComparison.dropPct}%)
              </span>{' '}
              අඩු වී ඇත.
            </div>
            <button
              type="button"
              onClick={() => onNavigateCategory?.('questions')}
              className="w-full px-3 py-1.5 rounded-lg bg-[#092B63] hover:bg-[#164B9B] text-white text-[11px] font-bold transition-colors flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>දැන්ම පුහුණුව අරඹන්න</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#092B63]">අද ප්‍රගති තත්ත්වය</span>
              <Sparkles className="w-4 h-4 text-[#092B63] shrink-0" />
            </div>
            <div className="text-xs font-bold text-slate-900 leading-snug">
              {todayPoint && todayPoint.total > 0
                ? yesterdayPoint && yesterdayPoint.total > 0
                  ? 'නියමයි! ඊයේ මට්ටමට වඩා ඉදිරියෙන් සිටී.'
                  : 'අද ඔබගේ අධ්‍යාපන පුහුණු සාර්ථකව සිදුවෙමින් පවතී.'
                : 'අද තවම පුහුණුව ආරම්භ කර නැත — අදම වැඩ අරඹන්න!'}
            </div>
            <button
              type="button"
              onClick={() =>
                onNavigateCategory?.(todayPoint && todayPoint.total > 0 ? 'ubt_exam' : 'beginner')
              }
              className="w-full px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-blue-200 text-[#092B63] text-[11px] font-bold transition-colors flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>
                {todayPoint && todayPoint.total > 0
                  ? 'UBT විභාගයකට පිවිසෙන්න'
                  : 'මුල සිට පාඩම් අරඹන්න'}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Multi-Section Color Legend & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          {SERIES_CONFIGS.map((series) => {
            const active = visibleSeries[series.key];
            const sum = periodTotals[series.key];
            return (
              <button
                key={series.key}
                type="button"
                onClick={() => toggleSeries(series.key)}
                aria-pressed={active}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? series.softBg
                    : 'bg-slate-50 text-slate-400 border-slate-200 opacity-65 hover:opacity-90'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: active ? series.color : '#94a3b8' }}
                />
                <span>{series.label}</span>
                <span className="tabular-nums font-black opacity-85">({sum})</span>
              </button>
            );
          })}
        </div>

        {!allSeriesVisible && (
          <button
            type="button"
            onClick={showAllSeries}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#092B63] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>සියලුම සෙක්ෂන් පෙන්වන්න</span>
          </button>
        )}
      </div>

      {/* Multi-Line SVG Analytics Chart */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-2.5 sm:p-4">
        <div className="w-full overflow-x-auto">
          <svg
            key={`${rangeDays}-${activeSeriesList.map((s) => s.key).join('-')}`}
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            className="w-full min-w-[540px] h-auto select-none overflow-visible"
            role="img"
            aria-label={`පසුගිය දින ${rangeDays} සඳහා අංශ අනුව ප්‍රගති රේඛා සටහන`}
          >
            {/* Horizontal Y-axis gridlines & labels */}
            {yTicks.map((tick) => (
              <g key={tick.ratio}>
                <line
                  x1={PAD_L}
                  y1={tick.y}
                  x2={SVG_W - PAD_R}
                  y2={tick.y}
                  stroke={tick.ratio === 0 ? '#CBD5E1' : '#E2E8F0'}
                  strokeDasharray={tick.ratio === 0 ? undefined : '4 4'}
                  strokeWidth={1}
                />
                <text
                  x={PAD_L - 8}
                  y={tick.y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] font-bold"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {tick.value}
                </text>
              </g>
            ))}

            {/* Peak (Best Day) soft column highlight */}
            {timelineDays.map((day, idx) => {
              if (!day.isBestDay) return null;
              const cx = getX(idx);
              const colW = Math.min(36, Math.max(18, bandWidth * 0.72));
              return (
                <g key={`best-col-${day.date}`}>
                  <rect
                    x={cx - colW / 2}
                    y={PAD_T - 4}
                    width={colW}
                    height={PLOT_H + 4}
                    rx={8}
                    fill="#10B981"
                    fillOpacity={0.09}
                  />
                  {/* Animated Star/Crown Peak Marker above plot */}
                  <g transform={`translate(${cx}, ${PAD_T - 13})`}>
                    <circle
                      cx={0}
                      cy={0}
                      r={9}
                      fill="#FEF3C7"
                      stroke="#F59E0B"
                      strokeWidth={1.5}
                      className="eps-pulse-ring"
                    />
                    <circle cx={0} cy={0} r={8} fill="#FFFBEB" stroke="#D97706" strokeWidth={1.5} />
                    <text
                      x={0}
                      y={3.5}
                      textAnchor="middle"
                      className="fill-amber-600 text-[10px] font-black"
                    >
                      ★
                    </text>
                  </g>
                </g>
              );
            })}

            {/* Inspected Day Vertical Crosshair */}
            {inspectedDay && (
              <line
                x1={getX(safeInspectedIndex)}
                y1={PAD_T - 4}
                x2={getX(safeInspectedIndex)}
                y2={PAD_T + PLOT_H}
                stroke="#092B63"
                strokeOpacity={0.28}
                strokeWidth={1.5}
                strokeDasharray="3 3"
              />
            )}

            {/* Colored Section Lines */}
            {seriesPaths.map(({ series, coords, pathD }) => (
              <g key={series.key}>
                <path
                  d={pathD}
                  fill="none"
                  stroke={series.color}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="eps-draw-line"
                />
                {/* Vertices */}
                {coords.map((pt, idx) => {
                  const day = timelineDays[idx];
                  const isInspected = idx === safeInspectedIndex;
                  const showPoint =
                    rangeDays <= 14 || isInspected || day.isBestDay || pt.value > 0;
                  if (!showPoint) return null;
                  return (
                    <g key={`${series.key}-${day.date}`}>
                      {day.isBestDay && pt.value > 0 && (
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={6.5}
                          fill="none"
                          stroke="#F59E0B"
                          strokeWidth={1.6}
                          className="eps-pulse-ring"
                        />
                      )}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isInspected ? 4.5 : day.isBestDay && pt.value > 0 ? 4 : 2.75}
                        fill={isInspected ? series.color : '#FFFFFF'}
                        stroke={series.color}
                        strokeWidth={isInspected ? 2 : 2}
                      />
                    </g>
                  );
                })}
              </g>
            ))}

            {/* Drop-day pulsing markers along baseline */}
            {timelineDays.map((day, idx) => {
              if (!day.isDropDay) return null;
              const cx = getX(idx);
              const cy = PAD_T + PLOT_H;
              return (
                <g key={`drop-${day.date}`} transform={`translate(${cx}, ${cy})`}>
                  <circle
                    cx={0}
                    cy={0}
                    r={6.5}
                    fill="#FB7185"
                    fillOpacity={0.35}
                    className="eps-pulse-ring"
                  />
                  <circle cx={0} cy={0} r={3.5} fill="#E11D48" stroke="#FFFFFF" strokeWidth={1.2} />
                </g>
              );
            })}

            {/* X-Axis Dates */}
            {timelineDays.map((day, idx) => {
              const showLabel =
                idx === 0 ||
                idx === timelineDays.length - 1 ||
                idx % xLabelStride === 0 ||
                day.isBestDay;
              if (!showLabel) return null;
              const cx = getX(idx);
              return (
                <text
                  key={`xlabel-${day.date}`}
                  x={cx}
                  y={SVG_H - 10}
                  textAnchor="middle"
                  className={`text-[10px] font-bold ${
                    day.isToday
                      ? 'fill-[#092B63]'
                      : day.isBestDay
                      ? 'fill-emerald-700'
                      : 'fill-slate-400'
                  }`}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {day.isToday ? 'අද' : day.shortLabel}
                </text>
              );
            })}

            {/* Interactive Hover / Tap Hit Bands */}
            {timelineDays.map((day, idx) => {
              const cx = getX(idx);
              const left = Math.max(PAD_L - 8, cx - bandWidth / 2);
              const right = Math.min(SVG_W - PAD_R + 8, cx + bandWidth / 2);
              return (
                <rect
                  key={`hit-${day.date}`}
                  x={left}
                  y={PAD_T - 16}
                  width={Math.max(8, right - left)}
                  height={PLOT_H + 28}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setInspectedIndex(idx)}
                  onClick={() => setInspectedIndex(idx)}
                />
              );
            })}
          </svg>
        </div>

        {/* Chart Marker Legend (Best Day ★ & Drop Day Dot) */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 pt-2 border-t border-slate-200/70 text-[11px] text-slate-500">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="text-amber-600 font-black">★</span>
              <span>හොඳම දිනය (Best Day Highlight)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600 inline-block" />
              <span>කලින් දවසට වඩා වැඩ අඩු වූ දිනය (Drop Alert)</span>
            </span>
          </div>
          <span className="text-[11px] text-slate-400">
            ඕනෑම දිනයක් මත Hover / Click කර විස්තර බලන්න
          </span>
        </div>
      </div>

      {/* Selected Day Detailed Breakdown Inspector */}
      {inspectedDay && (
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-[#092B63] flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-black text-slate-900 tabular-nums">
                <span>
                  {inspectedDay.fullLabel} {inspectedDay.isToday ? '(අද)' : ''}
                </span>
                <span>·</span>
                <span className="text-[#092B63]">මුළු වැඩ: {inspectedDay.total}</span>
                {inspectedDay.isBestDay && (
                  <>
                    <span>·</span>
                    <span className="text-emerald-700 font-extrabold">★ හොඳම දිනය</span>
                  </>
                )}
                {inspectedDay.isDropDay && inspectedDay.deltaFromPrev !== null && (
                  <>
                    <span>·</span>
                    <span className="text-rose-600 font-extrabold">
                      ▼ කලින් දවසට වඩා {Math.abs(inspectedDay.deltaFromPrev)} ක් අඩුයි
                    </span>
                  </>
                )}
                {!inspectedDay.isDropDay &&
                  inspectedDay.deltaFromPrev !== null &&
                  inspectedDay.deltaFromPrev > 0 && (
                    <>
                      <span>·</span>
                      <span className="text-emerald-700 font-extrabold">
                        ▲ +{inspectedDay.deltaFromPrev} වර්ධනයක්
                      </span>
                    </>
                  )}
              </div>
              <div className="text-[11px] text-slate-500">
                තෝරාගත් දිනය තුළ සෑම අංශයකින්ම සිදු කළ වැඩ ප්‍රමාණය
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {SERIES_CONFIGS.map((series) => (
              <button
                key={`insp-${series.key}`}
                type="button"
                onClick={() => onNavigateCategory?.(series.navCategory)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-slate-50/70 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 truncate">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: series.color }}
                  />
                  <span className="truncate">{series.shortLabel}</span>
                </div>
                <div className="text-sm font-black text-slate-900 tabular-nums mt-0.5">
                  {inspectedDay[series.key]}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
