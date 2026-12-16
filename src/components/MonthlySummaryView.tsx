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
      <div className="rounded-2xl border border-x-border bg-x-surface p-5 text-center">
        <BarChart3 className="mx-auto h-8 w-8 text-x-muted" />
        <h3 className="mt-2 text-sm font-bold text-x-text">{AppStrings.noTripsThisMonth(language)}</h3>
        <p className="mt-1 text-xs text-x-muted">
          {AppStrings.noTripsThisMonthDesc(language)}
        </p>
      </div>
    );
  }

  const maxWeeklyVal = Math.max(
    100,
    ...summary.weeklyTrends.flatMap((w) => [w.income, w.expense]),
  );

  const gross = Math.max(1, summary.totalGrossRent);
  const profitFrac = Math.min(1, Math.max(0, summary.totalProfit / gross));
  const commFrac = Math.min(1, Math.max(0, summary.totalDriverCommission / gross));
  const maintFrac = Math.min(1, Math.max(0, summary.totalMaintenance / gross));
  const gratFrac = Math.min(1, Math.max(0, summary.totalGratuity / gross));

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const profitLen = profitFrac * circumference;
  const commLen = commFrac * circumference;
  const maintLen = maintFrac * circumference;
  const gratLen = gratFrac * circumference;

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
    <div className="rounded-2xl border border-x-border bg-x-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-x-text">{AppStrings.monthlySummaryTitle(language)}</h3>
          <p className="text-[11px] text-x-muted">
            {AppStrings.monthlySummarySubtitle(language)}
          </p>
        </div>
        <span className="text-xs font-bold text-x-accent-fg">
          {summary.monthName}
        </span>
      </div>

      {/* Top Insights */}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-xl border border-x-border bg-x-bg p-2.5">
          <div className="text-[10px] text-x-muted">
            {AppStrings.totalGrossIncome(language)}
          </div>
          <div className="text-xs font-extrabold text-x-text tabular-nums">
            {formatTaka(summary.totalIncome)}
          </div>
        </div>
        <div className="rounded-xl border border-x-border bg-x-bg p-2.5">
          <div className="text-[10px] text-x-muted">
            {AppStrings.driverCommissionExpense(language)}
          </div>
          <div className="text-xs font-extrabold text-x-text tabular-nums">
            {formatTaka(summary.totalDriverCommission)}
          </div>
        </div>
        <div className="rounded-xl border border-x-border bg-x-bg p-2.5">
          <div className="text-[10px] text-x-muted">
            {AppStrings.totalExpensesAggregate(language)}
          </div>
          <div className="text-xs font-extrabold text-x-text tabular-nums">
            {formatTaka(summary.totalExpense)}
          </div>
        </div>
        <div className="rounded-xl border border-x-accent-border/40 bg-x-accent-soft p-2.5">
          <div className="text-[10px] text-x-muted">
            {AppStrings.netProfitMargin(language)}
          </div>
          <div className="text-xs font-extrabold text-x-accent-fg tabular-nums">
            {summary.profitMargin.toFixed(1)}%
          </div>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl border border-x-border bg-x-bg p-1">
        <button
          type="button"
          onClick={() => setTab('TRENDS')}
          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-bold transition ${
            tab === 'TRENDS'
              ? 'bg-x-accent text-white'
              : 'text-x-muted hover:text-x-text'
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
              ? 'bg-x-accent text-white'
              : 'text-x-muted hover:text-x-text'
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
              ? 'bg-x-accent text-white'
              : 'text-x-muted hover:text-x-text'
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
            <div className="mb-2 flex items-center justify-between text-[11px] text-x-muted">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-x-chart-primary" />
                  {isBn ? 'আয়' : 'Income'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs border border-x-border-strong bg-x-muted/50" />
                  {isBn ? 'খরচ' : 'Expense'}
                </span>
              </div>
              {selectedWeekIdx !== null && summary.weeklyTrends[selectedWeekIdx] && (
                <span className="rounded bg-x-accent px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                  {summary.weeklyTrends[selectedWeekIdx].weekLabel}: +
                  {formatTaka(summary.weeklyTrends[selectedWeekIdx].income)} / -
                  {formatTaka(summary.weeklyTrends[selectedWeekIdx].expense)}
                </span>
              )}
            </div>

            <div className="flex h-36 items-end justify-between gap-2 rounded-xl border border-x-border bg-x-bg px-3 pb-2 pt-4">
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
                      isSel ? 'bg-x-hover' : 'hover:bg-x-hover/50'
                    }`}
                  >
                    <div className="flex h-24 w-full items-end justify-center gap-1">
                      <div
                        style={{ height: `${incPct}%` }}
                        className="w-3 rounded-t bg-x-chart-primary transition-all"
                      />
                      <div
                        style={{ height: `${expPct}%` }}
                        className="w-3 rounded-t border border-x-border-strong bg-x-muted/50 transition-all"
                      />
                    </div>
                    <span className="mt-1.5 text-[10px] font-bold text-x-text">{w.weekLabel}</span>
                    <span className="text-[9px] text-x-muted">{w.dateRangeLabel}</span>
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
                  className="text-x-toggle-off"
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
                    className="text-x-chart-primary"
                  />
                )}
                {commLen > 0 && (
                  <circle
                    cx="65"
                    cy="65"
                    r={radius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="14"
                    strokeDasharray={`${commLen} ${circumference}`}
                    strokeDashoffset={-profitLen}
                    className="text-x-text"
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
                    strokeDashoffset={-(profitLen + commLen)}
                    className="text-x-muted"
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
                    strokeDashoffset={-(profitLen + commLen + maintLen)}
                    className="text-x-border-strong"
                  />
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-base font-extrabold text-x-accent-fg tabular-nums">
                  {summary.profitMargin.toFixed(1)}%
                </span>
                <span className="text-[9px] text-x-muted">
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
                  swatch: 'bg-x-chart-primary',
                },
                {
                  label: AppStrings.driverCommissionExpense(language),
                  amount: summary.totalDriverCommission,
                  pct: commFrac * 100,
                  swatch: 'bg-x-text',
                },
                {
                  label: AppStrings.maintenanceExpense(language),
                  amount: summary.totalMaintenance,
                  pct: maintFrac * 100,
                  swatch: 'bg-x-muted',
                },
                {
                  label: AppStrings.gratuityExpense(language),
                  amount: summary.totalGratuity,
                  pct: gratFrac * 100,
                  swatch: 'bg-x-toggle-off',
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between rounded-xl border border-x-border bg-x-bg px-3 py-2"
                >
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${row.swatch}`} />
                    <div>
                      <div className="text-xs font-bold text-x-text">{row.label}</div>
                      <div className="text-[10px] text-x-muted tabular-nums">
                        {formatTaka(row.amount)}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-x-text tabular-nums">
                    {row.pct.toFixed(1)}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'CURVE' && (
          <div>
            <div className="mb-2 flex items-center justify-between text-[11px] text-x-muted">
              <span>
                {isBn
                  ? 'ক্রমবর্ধমান লাভের গতিপথ (বিন্দুতে ট্যাপ করুন)'
                  : 'Cumulative profit trajectory (tap points)'}
              </span>
              {selectedDayIdx !== null && curveCoords[selectedDayIdx] && (
                <span className="rounded bg-x-accent px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                  {curveCoords[selectedDayIdx].label}: {formatTaka(curveCoords[selectedDayIdx].value)}
                </span>
              )}
            </div>
            <div className="rounded-xl border border-x-border bg-x-bg p-2">
              <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="h-36 w-full">
                {/* Zero baseline */}
                <line
                  x1={padX}
                  x2={svgWidth - padX}
                  y1={padY + plotH - ((0 - minCum) / rangeCum) * plotH}
                  y2={padY + plotH - ((0 - minCum) / rangeCum) * plotH}
                  stroke="currentColor"
                  strokeDasharray="4 4"
                  className="text-x-border-strong"
                />
                {linePath && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="text-x-chart-primary"
                  />
                )}
                {curveCoords.map((pt, idx) => (
                  <g key={pt.label} onClick={() => setSelectedDayIdx(idx)} className="cursor-pointer">
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={selectedDayIdx === idx ? 5.5 : 3.5}
                      fill="currentColor"
                      className="text-x-chart-primary"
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
        <div className="flex items-center gap-2 rounded-xl border border-x-border bg-x-bg p-2.5">
          <Trophy className="h-4 w-4 shrink-0 text-x-accent-fg" />
          <div className="min-w-0">
            <div className="truncate text-[10px] text-x-muted">{AppStrings.peakDayLabel(language)}</div>
            <div className="truncate text-xs font-bold text-x-text tabular-nums">
              {summary.peakEarningDate || '-'} ({formatTaka(summary.peakEarningAmount)})
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-x-border bg-x-bg p-2.5">
          <Calculator className="h-4 w-4 shrink-0 text-x-accent-fg" />
          <div className="min-w-0">
            <div className="truncate text-[10px] text-x-muted">
              {AppStrings.avgProfitPerTripLabel(language)}
            </div>
            <div className="truncate text-xs font-bold text-x-text tabular-nums">
              {formatTaka(summary.avgProfitPerTrip)}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-x-border bg-x-bg p-2.5">
          <Route className="h-4 w-4 shrink-0 text-x-accent-fg" />
          <div className="min-w-0">
            <div className="truncate text-[10px] text-x-muted">
              {isBn ? 'মোট দূরত্ব' : 'Total KM'}
            </div>
            <div className="truncate text-xs font-bold text-x-text tabular-nums">
              {summary.totalKm.toFixed(1)} km
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
