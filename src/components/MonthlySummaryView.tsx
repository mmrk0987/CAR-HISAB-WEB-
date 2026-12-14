import { useState } from 'react';
import { BarChart3, PieChart, TrendingUp, Trophy, Route, Calculator } from 'lucide-react';
import type { AppLanguage, MonthlySummaryData } from '../types/carHisab';
import { AppStrings, formatTaka } from '../i18n/appStrings';

interface MonthlySummaryViewProps {
  summary: MonthlySummaryData;
  language: AppLanguage;
}

export function MonthlySummaryView({ summary, language }: MonthlySummaryViewProps) {
  const isBn = language === 'BANGLA';
  const [tab, setTab] = useState<'TRENDS' | 'RATIO' | 'CURVE'>('TRENDS');
  const [selectedWeekIdx, setSelectedWeekIdx] = useState<number | null>(null);
  const [selectedDayIdx, setSelectedDayIdx] = useState<number | null>(null);

  if (!summary.hasTrips) {
    return (
      <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-5 text-center dark:border-neutral-800 dark:bg-neutral-950">
        <BarChart3 className="mx-auto h-8 w-8 text-neutral-400" />
        <h3 className="mt-2 text-sm font-bold">{AppStrings.noTripsThisMonth(language)}</h3>
        <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
          {AppStrings.noTripsThisMonthDesc(language)}
        </p>
      </div>
    );
  }

  const maxWeeklyVal = Math.max(
    100,
    ...summary.weeklyTrends.flatMap((w) => [w.income, w.expense]),
  );

  // Donut calculations (monochrome shades: solid black/white, neutral-500, neutral-300/700)
  const gross = Math.max(1, summary.totalGrossRent);
  const profitFrac = Math.min(1, Math.max(0, summary.totalProfit / gross));
  const maintFrac = Math.min(1, Math.max(0, summary.totalMaintenance / gross));
  const gratFrac = Math.min(1, Math.max(0, summary.totalGratuity / gross));

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const profitLen = profitFrac * circumference;
  const maintLen = maintFrac * circumference;
  const gratLen = gratFrac * circumference;

  // Curve points
  const cumPts = summary.cumulativeProfits;
  const maxCum = Math.max(100, ...cumPts.map((p) => p.value));
  const minCum = Math.min(0, ...cumPts.map((p) => p.value));
  const rangeCum = Math.max(100, maxCum - minCum);

  const svgWidth = 340;
  const svgHeight = 130;
  const padX = 16;
  const padY = 14;
  const plotW = svgWidth - padX * 2;
  const plotH = svgHeight - padY * 2;

  const curveCoords = cumPts.map((p, idx) => {
    const x = cumPts.length === 1 ? svgWidth / 2 : padX + (idx / (cumPts.length - 1)) * plotW;
    const y = padY + plotH - ((p.value - minCum) / rangeCum) * plotH;
    return { x, y, ...p };
  });

  const linePath = curveCoords
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold">{AppStrings.monthlySummaryTitle(language)}</h3>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
            {AppStrings.monthlySummarySubtitle(language)}
          </p>
        </div>
        <span className="rounded-full border border-neutral-300 px-2.5 py-0.5 text-[11px] font-bold dark:border-neutral-700">
          {summary.monthName}
        </span>
      </div>

      {/* Top Insights */}
      <div className="mt-3 grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-2.5 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="text-[10px] text-neutral-500 dark:text-neutral-400">
            {AppStrings.totalGrossIncome(language)}
          </div>
          <div className="text-xs font-extrabold tabular-nums">
            {formatTaka(summary.totalIncome)}
          </div>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-2.5 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="text-[10px] text-neutral-500 dark:text-neutral-400">
            {AppStrings.totalExpensesAggregate(language)}
          </div>
          <div className="text-xs font-extrabold tabular-nums">
            {formatTaka(summary.totalExpense)}
          </div>
        </div>
        <div className="rounded-xl border border-black bg-neutral-100 p-2.5 dark:border-white/30 dark:bg-neutral-900">
          <div className="text-[10px] text-neutral-600 dark:text-neutral-400">
            {AppStrings.netProfitMargin(language)}
          </div>
          <div className="text-xs font-extrabold tabular-nums">
            {summary.profitMargin.toFixed(1)}%
          </div>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl border border-neutral-200 bg-neutral-100 p-1 dark:border-neutral-800 dark:bg-neutral-900">
        <button
          type="button"
          onClick={() => setTab('TRENDS')}
          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-bold transition ${
            tab === 'TRENDS'
              ? 'bg-black text-white dark:bg-white dark:text-black'
              : 'text-neutral-600 dark:text-neutral-400'
          }`}
        >
          <BarChart3 className="h-3.5 w-3.5" />
          <span className="truncate">{AppStrings.monthlyTrendsTab(language)}</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('RATIO')}
          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-bold transition ${
            tab === 'RATIO'
              ? 'bg-black text-white dark:bg-white dark:text-black'
              : 'text-neutral-600 dark:text-neutral-400'
          }`}
        >
          <PieChart className="h-3.5 w-3.5" />
          <span className="truncate">{AppStrings.monthlyBreakdownTab(language)}</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('CURVE')}
          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-bold transition ${
            tab === 'CURVE'
              ? 'bg-black text-white dark:bg-white dark:text-black'
              : 'text-neutral-600 dark:text-neutral-400'
          }`}
        >
          <TrendingUp className="h-3.5 w-3.5" />
          <span className="truncate">{AppStrings.monthlyProfitCurveTab(language)}</span>
        </button>
      </div>

      {/* Chart Content */}
      <div className="mt-4">
        {tab === 'TRENDS' && (
          <div>
            <div className="mb-2 flex items-center justify-between text-[11px] text-neutral-600 dark:text-neutral-400">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-black dark:bg-white" />
                  {isBn ? 'আয়' : 'Income'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs border border-black bg-neutral-300 dark:border-white dark:bg-neutral-600" />
                  {isBn ? 'খরচ' : 'Expense'}
                </span>
              </div>
              {selectedWeekIdx !== null && summary.weeklyTrends[selectedWeekIdx] && (
                <span className="rounded bg-black px-2 py-0.5 text-[10px] font-bold text-white tabular-nums dark:bg-white dark:text-black">
                  {summary.weeklyTrends[selectedWeekIdx].weekLabel}: +
                  {formatTaka(summary.weeklyTrends[selectedWeekIdx].income)} / -
                  {formatTaka(summary.weeklyTrends[selectedWeekIdx].expense)}
                </span>
              )}
            </div>

            <div className="flex h-36 items-end justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 pb-2 pt-4 dark:border-neutral-800 dark:bg-neutral-900">
              {summary.weeklyTrends.map((w, idx) => {
                const incPct = Math.max(4, Math.round((w.income / maxWeeklyVal) * 100));
                const expPct = Math.max(4, Math.round((w.expense / maxWeeklyVal) * 100));
                const isSel = selectedWeekIdx === idx;
                return (
                  <button
                    key={w.weekNumber}
                    type="button"
                    onClick={() => setSelectedWeekIdx(isSel ? null : idx)}
                    className={`flex h-full flex-1 flex-col items-center justify-end rounded-lg p-1 transition ${
                      isSel ? 'bg-neutral-200/70 dark:bg-neutral-800' : ''
                    }`}
                  >
                    <div className="flex h-24 w-full items-end justify-center gap-1">
                      <div
                        style={{ height: `${incPct}%` }}
                        className="w-3 rounded-t bg-black transition-all dark:bg-white"
                      />
                      <div
                        style={{ height: `${expPct}%` }}
                        className="w-3 rounded-t border border-black bg-neutral-300 transition-all dark:border-white/50 dark:bg-neutral-600"
                      />
                    </div>
                    <span className="mt-1.5 text-[10px] font-bold">{w.weekLabel}</span>
                    <span className="text-[9px] text-neutral-500">{w.dateRangeLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'RATIO' && (
          <div className="flex flex-col items-center gap-4 sm:flex-row">
            <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
              <svg viewBox="0 0 130 130" className="h-full w-full -rotate-90">
                <circle
                  cx="65"
                  cy="65"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="14"
                  className="text-neutral-200 dark:text-neutral-800"
                />
                {profitLen > 0 && (
                  <circle
                    cx="65"
                    cy="65"
                    r={radius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="14"
                    strokeDasharray={`${profitLen} ${circumference}`}
                    className="text-black dark:text-white"
                  />
                )}
                {maintLen > 0 && (
                  <circle
                    cx="65"
                    cy="65"
                    r={radius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="14"
                    strokeDasharray={`${maintLen} ${circumference}`}
                    strokeDashoffset={-profitLen}
                    className="text-neutral-500 dark:text-neutral-400"
                  />
                )}
                {gratLen > 0 && (
                  <circle
                    cx="65"
                    cy="65"
                    r={radius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="14"
                    strokeDasharray={`${gratLen} ${circumference}`}
                    strokeDashoffset={-(profitLen + maintLen)}
                    className="text-neutral-300 dark:text-neutral-600"
                  />
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-base font-extrabold tabular-nums">
                  {summary.profitMargin.toFixed(1)}%
                </span>
                <span className="text-[9px] text-neutral-500">
                  {AppStrings.netProfitMargin(language)}
                </span>
              </div>
            </div>

            <div className="w-full flex-1 space-y-2">
              {[
                {
                  label: AppStrings.netProfitShare(language),
                  amount: summary.totalProfit,
                  pct: profitFrac * 100,
                  swatch: 'bg-black dark:bg-white',
                },
                {
                  label: AppStrings.maintenanceExpense(language),
                  amount: summary.totalMaintenance,
                  pct: maintFrac * 100,
                  swatch: 'bg-neutral-500',
                },
                {
                  label: AppStrings.gratuityExpense(language),
                  amount: summary.totalGratuity,
                  pct: gratFrac * 100,
                  swatch: 'bg-neutral-300 dark:bg-neutral-700',
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 dark:border-neutral-800 dark:bg-neutral-900"
                >
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${row.swatch}`} />
                    <div>
                      <div className="text-xs font-bold">{row.label}</div>
                      <div className="text-[10px] text-neutral-500 tabular-nums">
                        {formatTaka(row.amount)}
                      </div>
                    </div>
                  </div>
                  <span className="rounded border border-neutral-300 px-2 py-0.5 text-[10px] font-bold tabular-nums dark:border-neutral-700">
                    {row.pct.toFixed(1)}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'CURVE' && (
          <div>
            <div className="mb-2 flex items-center justify-between text-[11px] text-neutral-600 dark:text-neutral-400">
              <span>
                {isBn
                  ? 'ক্রমবর্ধমান লাভের গতিপথ (বিন্দুতে ট্যাপ করুন)'
                  : 'Cumulative profit trajectory (tap points)'}
              </span>
              {selectedDayIdx !== null && curveCoords[selectedDayIdx] && (
                <span className="rounded bg-black px-2 py-0.5 text-[10px] font-bold text-white tabular-nums dark:bg-white dark:text-black">
                  {curveCoords[selectedDayIdx].label}: {formatTaka(curveCoords[selectedDayIdx].value)}
                </span>
              )}
            </div>
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-2 dark:border-neutral-800 dark:bg-neutral-900">
              <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="h-36 w-full">
                {/* Zero baseline */}
                <line
                  x1={padX}
                  x2={svgWidth - padX}
                  y1={padY + plotH - ((0 - minCum) / rangeCum) * plotH}
                  y2={padY + plotH - ((0 - minCum) / rangeCum) * plotH}
                  stroke="currentColor"
                  strokeDasharray="4 4"
                  className="text-neutral-300 dark:text-neutral-700"
                />
                {linePath && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="text-black dark:text-white"
                  />
                )}
                {curveCoords.map((pt, idx) => (
                  <g key={pt.label} onClick={() => setSelectedDayIdx(idx)} className="cursor-pointer">
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={selectedDayIdx === idx ? 5.5 : 3.5}
                      fill="currentColor"
                      className="text-black dark:text-white"
                    />
                  </g>
                ))}
              </svg>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Insight Chips */}
      <div className="mt-3 grid grid-cols-3 gap-2">
        <div className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-2.5 dark:border-neutral-800 dark:bg-neutral-900">
          <Trophy className="h-4 w-4 shrink-0" />
          <div className="min-w-0">
            <div className="truncate text-[10px] text-neutral-500">{AppStrings.peakDayLabel(language)}</div>
            <div className="truncate text-xs font-bold tabular-nums">
              {summary.peakEarningDate || '-'} ({formatTaka(summary.peakEarningAmount)})
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-2.5 dark:border-neutral-800 dark:bg-neutral-900">
          <Calculator className="h-4 w-4 shrink-0" />
          <div className="min-w-0">
            <div className="truncate text-[10px] text-neutral-500">
              {AppStrings.avgProfitPerTripLabel(language)}
            </div>
            <div className="truncate text-xs font-bold tabular-nums">
              {formatTaka(summary.avgProfitPerTrip)}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-2.5 dark:border-neutral-800 dark:bg-neutral-900">
          <Route className="h-4 w-4 shrink-0" />
          <div className="min-w-0">
            <div className="truncate text-[10px] text-neutral-500">
              {isBn ? 'মোট দূরত্ব' : 'Total KM'}
            </div>
            <div className="truncate text-xs font-bold tabular-nums">
              {summary.totalKm.toFixed(1)} km
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
