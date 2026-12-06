import React, { useMemo, useState } from 'react';
import { PublisherSaleRecord } from '../types';
import { BarChart3, TrendingUp } from 'lucide-react';

export type EarningsTimeframe = 'daily' | 'weekly' | 'monthly' | 'yearly';

interface ChartBucket {
  key: string;
  label: string;
  fullLabel: string;
  earnings: number;
  count: number;
}

interface PublisherEarningsChartProps {
  sales: PublisherSaleRecord[];
}

function getColomboParts(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return {
      year: now.getFullYear(),
      month: now.getMonth(),
      day: now.getDate(),
      dateObj: now,
    };
  }
  const shifted = new Date(d.getTime() + 5.5 * 3600 * 1000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    dateObj: shifted,
  };
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const PublisherEarningsChart: React.FC<PublisherEarningsChartProps> = ({ sales }) => {
  const [timeframe, setTimeframe] = useState<EarningsTimeframe>('daily');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const buckets: ChartBucket[] = useMemo(() => {
    const nowShifted = new Date(Date.now() + 5.5 * 3600 * 1000);
    const curY = nowShifted.getUTCFullYear();
    const curM = nowShifted.getUTCMonth();
    const curD = nowShifted.getUTCDate();

    const list: ChartBucket[] = [];

    if (timeframe === 'daily') {
      for (let i = 13; i >= 0; i--) {
        const dt = new Date(Date.UTC(curY, curM, curD - i));
        const y = dt.getUTCFullYear();
        const m = dt.getUTCMonth();
        const d = dt.getUTCDate();
        const key = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        list.push({
          key,
          label: `${String(d).padStart(2, '0')}/${String(m + 1).padStart(2, '0')}`,
          fullLabel: `${y} ${MONTH_SHORT[m]} ${d}`,
          earnings: 0,
          count: 0,
        });
      }
      const map = new Map(list.map((b) => [b.key, b]));
      for (const s of sales) {
        const p = getColomboParts(s.earnedAt);
        const key = `${p.year}-${String(p.month + 1).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
        const bucket = map.get(key);
        if (bucket) {
          bucket.earnings += Number(s.commissionAmount || 0);
          bucket.count += 1;
        }
      }
      return list;
    }

    if (timeframe === 'weekly') {
      // Last 12 weeks ending this week (Monday start)
      const dayOfWeek = (nowShifted.getUTCDay() + 6) % 7; // Mon=0..Sun=6
      const thisMonday = new Date(Date.UTC(curY, curM, curD - dayOfWeek));
      for (let i = 11; i >= 0; i--) {
        const weekStart = new Date(thisMonday.getTime() - i * 7 * 86400000);
        const y = weekStart.getUTCFullYear();
        const m = weekStart.getUTCMonth();
        const d = weekStart.getUTCDate();
        const key = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        list.push({
          key,
          label: `${d} ${MONTH_SHORT[m]}`,
          fullLabel: `Week of ${d} ${MONTH_SHORT[m]} ${y}`,
          earnings: 0,
          count: 0,
        });
      }
      const map = new Map(list.map((b) => [b.key, b]));
      for (const s of sales) {
        const p = getColomboParts(s.earnedAt);
        const dow = (p.dateObj.getUTCDay() + 6) % 7;
        const wk = new Date(Date.UTC(p.year, p.month, p.day - dow));
        const key = `${wk.getUTCFullYear()}-${String(wk.getUTCMonth() + 1).padStart(2, '0')}-${String(wk.getUTCDate()).padStart(2, '0')}`;
        const bucket = map.get(key);
        if (bucket) {
          bucket.earnings += Number(s.commissionAmount || 0);
          bucket.count += 1;
        }
      }
      return list;
    }

    if (timeframe === 'monthly') {
      for (let i = 11; i >= 0; i--) {
        const dt = new Date(Date.UTC(curY, curM - i, 1));
        const y = dt.getUTCFullYear();
        const m = dt.getUTCMonth();
        const key = `${y}-${String(m + 1).padStart(2, '0')}`;
        list.push({
          key,
          label: MONTH_SHORT[m],
          fullLabel: `${MONTH_SHORT[m]} ${y}`,
          earnings: 0,
          count: 0,
        });
      }
      const map = new Map(list.map((b) => [b.key, b]));
      for (const s of sales) {
        const p = getColomboParts(s.earnedAt);
        const key = `${p.year}-${String(p.month + 1).padStart(2, '0')}`;
        const bucket = map.get(key);
        if (bucket) {
          bucket.earnings += Number(s.commissionAmount || 0);
          bucket.count += 1;
        }
      }
      return list;
    }

    // Yearly (last 5 years including current year)
    for (let i = 4; i >= 0; i--) {
      const y = curY - i;
      const key = String(y);
      list.push({
        key,
        label: key,
        fullLabel: `Year ${key}`,
        earnings: 0,
        count: 0,
      });
    }
    const map = new Map(list.map((b) => [b.key, b]));
    for (const s of sales) {
      const p = getColomboParts(s.earnedAt);
      const bucket = map.get(String(p.year));
      if (bucket) {
        bucket.earnings += Number(s.commissionAmount || 0);
        bucket.count += 1;
      }
    }
    return list;
  }, [sales, timeframe]);

  const maxEarnings = useMemo(() => {
    const m = Math.max(0, ...buckets.map((b) => b.earnings));
    if (m === 0) return 1000;
    const mag = Math.pow(10, Math.floor(Math.log10(m)));
    return Math.ceil((m * 1.15) / (mag / 2)) * (mag / 2);
  }, [buckets]);

  const totalPeriodEarnings = buckets.reduce((acc, b) => acc + b.earnings, 0);
  const totalPeriodCount = buckets.reduce((acc, b) => acc + b.count, 0);
  const peakBucket = buckets.reduce(
    (best, cur) => (cur.earnings > best.earnings ? cur : best),
    buckets[0] || { key: '', label: '-', fullLabel: '-', earnings: 0, count: 0 }
  );

  // SVG dimensions
  const width = 760;
  const height = 270;
  const padL = 62;
  const padR = 24;
  const padT = 22;
  const padB = 40;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const points = buckets.map((b, i) => {
    const x = buckets.length <= 1 ? padL + plotW / 2 : padL + (i / (buckets.length - 1)) * plotW;
    const y = padT + plotH - (b.earnings / maxEarnings) * plotH;
    return { x, y, ...b, idx: i };
  });

  const linePath =
    points.length > 0
      ? points.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ')
      : '';
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const activePoint = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#092B63] font-black text-base">
            <BarChart3 className="w-5 h-5 text-[#092B63]" />
            <span>Earnings Growth Chart</span>
          </div>
          <p className="text-xs text-slate-600">
            Track commission earnings from student enrollments via your Promo Code across Daily, Weekly, Monthly, and Yearly intervals.
          </p>
        </div>

        {/* Timeframe Selector */}
        <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200 self-start sm:self-auto">
          {(
            [
              { id: 'daily', label: 'Daily' },
              { id: 'weekly', label: 'Weekly' },
              { id: 'monthly', label: 'Monthly' },
              { id: 'yearly', label: 'Yearly' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTimeframe(t.id);
                setHoveredIdx(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                timeframe === t.id
                  ? 'bg-[#092B63] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Period Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3">
          <div className="text-[11px] font-bold text-slate-500">Total Earnings in Period</div>
          <div className="text-lg font-black text-[#092B63] tabular-nums mt-0.5">
            LKR {totalPeriodEarnings.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3">
          <div className="text-[11px] font-bold text-slate-500">Student Enrollments</div>
          <div className="text-lg font-black text-slate-900 tabular-nums mt-0.5">
            {totalPeriodCount} {totalPeriodCount === 1 ? 'Student' : 'Students'}
          </div>
        </div>
        <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 px-4 py-3">
          <div className="text-[11px] font-bold text-emerald-800 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Peak Earning Period</span>
          </div>
          <div className="text-sm font-black text-emerald-900 tabular-nums mt-0.5">
            {peakBucket.earnings > 0
              ? `${peakBucket.fullLabel} · LKR ${peakBucket.earnings.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
              : 'No earnings recorded yet'}
          </div>
        </div>
      </div>

      {/* Interactive SVG Area Chart */}
      <div className="relative w-full overflow-x-auto">
        <div className="min-w-[540px] relative">
          {activePoint && (
            <div
              className="pointer-events-none absolute z-10 bg-slate-900 text-white rounded-xl px-3 py-2 text-[11px] shadow-lg border border-slate-700"
              style={{
                left: `${Math.min(78, Math.max(10, (activePoint.x / width) * 100))}%`,
                top: '8px',
                transform: 'translateX(-50%)',
              }}
            >
              <div className="font-bold text-amber-300">{activePoint.fullLabel}</div>
              <div className="font-black text-sm tabular-nums">
                LKR {activePoint.earnings.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className="text-slate-300 tabular-nums">Enrollments: {activePoint.count}</div>
            </div>
          )}

          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto block select-none"
            role="img"
            aria-label="Publisher Earnings Growth Chart"
          >
            <defs>
              <linearGradient id="epsPubChartGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#092B63" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#092B63" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Horizontal Y-Axis Gridlines & Labels */}
            {yTicks.map((ratio) => {
              const yVal = padT + plotH - ratio * plotH;
              const tickAmount = Math.round(maxEarnings * ratio);
              return (
                <g key={ratio}>
                  <line
                    x1={padL}
                    y1={yVal}
                    x2={width - padR}
                    y2={yVal}
                    stroke="#E2E8F0"
                    strokeDasharray={ratio === 0 ? undefined : '4 4'}
                    strokeWidth={1}
                  />
                  <text
                    x={padL - 8}
                    y={yVal + 4}
                    textAnchor="end"
                    fontSize="10"
                    fontWeight="600"
                    fill="#64748B"
                  >
                    {tickAmount >= 1000 ? `${(tickAmount / 1000).toFixed(tickAmount % 1000 === 0 ? 0 : 1)}k` : tickAmount}
                  </text>
                </g>
              );
            })}

            {/* Y-axis unit */}
            <text x={padL - 8} y={12} textAnchor="end" fontSize="10" fontWeight="700" fill="#092B63">
              LKR
            </text>

            {/* Area Fill & Line */}
            {areaPath && <path d={areaPath} fill="url(#epsPubChartGrad)" />}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke="#092B63"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Hover vertical guide */}
            {activePoint && (
              <line
                x1={activePoint.x}
                y1={padT}
                x2={activePoint.x}
                y2={padT + plotH}
                stroke="#164B9B"
                strokeDasharray="3 3"
                strokeWidth={1.5}
              />
            )}

            {/* Data Points & X-Axis Labels */}
            {points.map((pt, i) => {
              const isHovered = hoveredIdx === i;
              const showLabel =
                buckets.length <= 12 || i % 2 === 0 || i === buckets.length - 1;
              return (
                <g key={pt.key}>
                  {showLabel && (
                    <text
                      x={pt.x}
                      y={height - 12}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight={isHovered ? '700' : '600'}
                      fill={isHovered ? '#092B63' : '#64748B'}
                    >
                      {pt.label}
                    </text>
                  )}

                  {/* Point */}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isHovered ? 6 : pt.earnings > 0 ? 4 : 2.5}
                    fill={isHovered ? '#D97706' : pt.earnings > 0 ? '#092B63' : '#94A3B8'}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />

                  {/* Wide invisible hit target */}
                  <rect
                    x={pt.x - (plotW / Math.max(1, buckets.length)) / 2}
                    y={padT}
                    width={plotW / Math.max(1, buckets.length)}
                    height={plotH + padB}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(i)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={() => setHoveredIdx(isHovered ? null : i)}
                  />
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
};
