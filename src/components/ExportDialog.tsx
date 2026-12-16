import { useMemo, useState } from 'react';
import { CheckCircle2, FileDown, FileSpreadsheet, FileText, Share2, X } from 'lucide-react';
import type { AppLanguage, ExportFormat, ExportScope, TripEntity } from '../types/carHisab';
import { AppStrings, formatTaka } from '../i18n/appStrings';

interface ExportDialogProps {
  language: AppLanguage;
  allTrips: TripEntity[];
  filteredTrips?: TripEntity[];
  initialScope?: ExportScope;
  onDismiss: () => void;
  onPerformExport: (format: ExportFormat, trips: TripEntity[]) => void;
}

export function ExportDialog({
  language,
  allTrips,
  filteredTrips = [],
  initialScope = 'CURRENT_MONTH',
  onDismiss,
  onPerformExport,
}: ExportDialogProps) {
  const isBn = language === 'BANGLA';
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('PDF');

  const currentMonthTrips = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    return allTrips.filter((t) => {
      const d = new Date(t.dateMillis);
      return d.getFullYear() === y && d.getMonth() === m;
    });
  }, [allTrips]);

  const isSpecialFilteredSubset =
    filteredTrips.length > 0 &&
    filteredTrips.length !== allTrips.length &&
    filteredTrips.length !== currentMonthTrips.length;

  const [selectedScope, setSelectedScope] = useState<ExportScope>(() => {
    if (initialScope === 'FILTERED' && !isSpecialFilteredSubset) return 'CURRENT_MONTH';
    return initialScope;
  });

  const targetTrips =
    selectedScope === 'CURRENT_MONTH'
      ? currentMonthTrips
      : selectedScope === 'ALL'
        ? allTrips
        : filteredTrips;

  const totalRent = targetTrips.reduce((s, t) => s + t.rent, 0);
  const totalCommission = targetTrips.reduce((s, t) => s + (t.driverCommissionAmount || 0), 0);
  const totalProfit = targetTrips.reduce((s, t) => s + t.profit, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-x-border-strong bg-x-bg p-5 text-x-text">
        <div className="flex items-center justify-between border-b border-x-border pb-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-x-accent-border/40 bg-x-accent-soft text-x-accent-fg">
              <Share2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">{AppStrings.exportTitle(language)}</h2>
              <p className="text-xs text-x-muted">
                {isBn ? 'অ্যাকাউন্টিং ও অডিট রিপোর্ট' : 'Accounting & Audit Records'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-lg p-1.5 text-x-muted transition hover:bg-x-hover hover:text-x-text"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <p className="text-xs leading-relaxed text-x-muted">
            {AppStrings.exportSubtitle(language)}
          </p>

          <div>
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-x-muted">
              {AppStrings.exportFormatLabel(language)}
            </div>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setSelectedFormat('PDF')}
                className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                  selectedFormat === 'PDF'
                    ? 'border-x-accent-border bg-x-accent-soft'
                    : 'border-x-border bg-x-surface hover:border-x-border-strong'
                }`}
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                    selectedFormat === 'PDF'
                      ? 'bg-x-accent text-white'
                      : 'border border-x-border-strong bg-x-bg text-x-text'
                  }`}
                >
                  <FileText className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-x-text">{AppStrings.exportPdf(language)}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        selectedFormat === 'PDF'
                          ? 'bg-x-accent text-white'
                          : 'border border-x-border-strong text-x-muted'
                      }`}
                    >
                      PDF
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-x-muted">
                    {AppStrings.exportPdfSub(language)}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSelectedFormat('CSV')}
                className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                  selectedFormat === 'CSV'
                    ? 'border-x-accent-border bg-x-accent-soft'
                    : 'border-x-border bg-x-surface hover:border-x-border-strong'
                }`}
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                    selectedFormat === 'CSV'
                      ? 'bg-x-accent text-white'
                      : 'border border-x-border-strong bg-x-bg text-x-text'
                  }`}
                >
                  <FileSpreadsheet className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-x-text">{AppStrings.exportCsv(language)}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        selectedFormat === 'CSV'
                          ? 'bg-x-accent text-white'
                          : 'border border-x-border-strong text-x-muted'
                      }`}
                    >
                      CSV
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-x-muted">
                    {AppStrings.exportCsvSub(language)}
                  </p>
                </div>
              </button>
            </div>
          </div>

          <div>
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-x-muted">
              {AppStrings.exportScopeLabel(language)}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSelectedScope('CURRENT_MONTH')}
                className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  selectedScope === 'CURRENT_MONTH'
                    ? 'border-x-accent-border bg-x-accent text-white'
                    : 'border-x-border-strong bg-x-surface text-x-text hover:bg-x-hover'
                }`}
              >
                {selectedScope === 'CURRENT_MONTH' && <CheckCircle2 className="h-3.5 w-3.5" />}
                <span>
                  {isBn
                    ? `চলতি মাস (${currentMonthTrips.length}টি)`
                    : `This Month (${currentMonthTrips.length})`}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedScope('ALL')}
                className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  selectedScope === 'ALL'
                    ? 'border-x-accent-border bg-x-accent text-white'
                    : 'border-x-border-strong bg-x-surface text-x-text hover:bg-x-hover'
                }`}
              >
                {selectedScope === 'ALL' && <CheckCircle2 className="h-3.5 w-3.5" />}
                <span>
                  {isBn ? `সকল ট্রিপ (${allTrips.length}টি)` : `All Trips (${allTrips.length})`}
                </span>
              </button>
            </div>
            {isSpecialFilteredSubset && (
              <button
                type="button"
                onClick={() => setSelectedScope('FILTERED')}
                className={`mt-2 flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  selectedScope === 'FILTERED'
                    ? 'border-x-accent-border bg-x-accent text-white'
                    : 'border-x-border-strong bg-x-surface text-x-text hover:bg-x-hover'
                }`}
              >
                {selectedScope === 'FILTERED' && <CheckCircle2 className="h-3.5 w-3.5" />}
                <span>{AppStrings.exportScopeFiltered(language, filteredTrips.length)}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-x-border bg-x-surface p-3 sm:grid-cols-4">
            <div>
              <div className="text-[10px] text-x-muted">
                {isBn ? 'নির্বাচিত ট্রিপ' : 'Selected'}
              </div>
              <div className="text-sm font-bold text-x-text tabular-nums">
                {targetTrips.length} {isBn ? 'টি' : 'trips'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-x-muted">
                {isBn ? 'মোট ভাড়া' : 'Total Rent'}
              </div>
              <div className="text-sm font-bold text-x-text tabular-nums">{formatTaka(totalRent)}</div>
            </div>
            <div>
              <div className="text-[10px] text-x-muted">
                {isBn ? 'ড্রাইভার কমিশন' : 'Commission'}
              </div>
              <div className="text-sm font-bold text-x-text tabular-nums">{formatTaka(totalCommission)}</div>
            </div>
            <div>
              <div className="text-[10px] text-x-muted">
                {isBn ? 'মোট লাভ' : 'Net Profit'}
              </div>
              <div
                className={`text-sm font-extrabold tabular-nums ${
                  totalProfit >= 0 ? 'text-emerald-500' : 'text-red-500'
                }`}
              >
                {formatTaka(totalProfit)}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[40px] flex-1 rounded-xl border border-x-border-strong bg-x-bg py-2.5 text-sm font-semibold text-x-text transition hover:bg-x-hover"
          >
            {isBn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={targetTrips.length === 0}
            onClick={() => {
              onPerformExport(selectedFormat, targetTrips);
              onDismiss();
            }}
            className="flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-xl bg-x-accent py-2.5 text-sm font-bold text-white transition hover:bg-x-accent-hover disabled:bg-x-toggle-off disabled:text-x-muted"
          >
            <FileDown className="h-4 w-4" />
            {AppStrings.exportBtn(language)}
          </button>
        </div>
      </div>
    </div>
  );
}
