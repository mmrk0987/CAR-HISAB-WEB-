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
  const totalProfit = targetTrips.reduce((s, t) => s + t.profit, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-neutral-300 bg-white p-5 text-black shadow-2xl dark:border-neutral-800 dark:bg-neutral-950 dark:text-white">
        <div className="flex items-center justify-between border-b border-neutral-200 pb-3 dark:border-neutral-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-neutral-300 bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900">
              <Share2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">{AppStrings.exportTitle(language)}</h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {isBn ? 'অ্যাকাউন্টিং ও অডিট রিপোর্ট' : 'Accounting & Audit Records'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
            {AppStrings.exportSubtitle(language)}
          </p>

          <div>
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              {AppStrings.exportFormatLabel(language)}
            </div>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setSelectedFormat('PDF')}
                className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                  selectedFormat === 'PDF'
                    ? 'border-black bg-neutral-100 dark:border-white dark:bg-neutral-900'
                    : 'border-neutral-200 hover:border-neutral-400 dark:border-neutral-800 dark:hover:border-neutral-600'
                }`}
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-black text-white dark:bg-white dark:text-black">
                  <FileText className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold">{AppStrings.exportPdf(language)}</span>
                    <span className="rounded bg-black px-1.5 py-0.5 text-[10px] font-bold text-white dark:bg-white dark:text-black">
                      PDF
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                    {AppStrings.exportPdfSub(language)}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSelectedFormat('CSV')}
                className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                  selectedFormat === 'CSV'
                    ? 'border-black bg-neutral-100 dark:border-white dark:bg-neutral-900'
                    : 'border-neutral-200 hover:border-neutral-400 dark:border-neutral-800 dark:hover:border-neutral-600'
                }`}
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-neutral-300 bg-white text-black dark:border-neutral-700 dark:bg-black dark:text-white">
                  <FileSpreadsheet className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold">{AppStrings.exportCsv(language)}</span>
                    <span className="rounded border border-neutral-400 px-1.5 py-0.5 text-[10px] font-bold">
                      CSV
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                    {AppStrings.exportCsvSub(language)}
                  </p>
                </div>
              </button>
            </div>
          </div>

          <div>
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              {AppStrings.exportScopeLabel(language)}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSelectedScope('CURRENT_MONTH')}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
                  selectedScope === 'CURRENT_MONTH'
                    ? 'border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                    : 'border-neutral-300 text-neutral-700 dark:border-neutral-800 dark:text-neutral-300'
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
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
                  selectedScope === 'ALL'
                    ? 'border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                    : 'border-neutral-300 text-neutral-700 dark:border-neutral-800 dark:text-neutral-300'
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
                className={`mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
                  selectedScope === 'FILTERED'
                    ? 'border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                    : 'border-neutral-300 text-neutral-700 dark:border-neutral-800 dark:text-neutral-300'
                }`}
              >
                {selectedScope === 'FILTERED' && <CheckCircle2 className="h-3.5 w-3.5" />}
                <span>{AppStrings.exportScopeFiltered(language, filteredTrips.length)}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-900">
            <div>
              <div className="text-[10px] text-neutral-500 dark:text-neutral-400">
                {isBn ? 'নির্বাচিত ট্রিপ' : 'Selected'}
              </div>
              <div className="text-sm font-bold tabular-nums">
                {targetTrips.length} {isBn ? 'টি' : 'trips'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-neutral-500 dark:text-neutral-400">
                {isBn ? 'মোট ভাড়া' : 'Total Rent'}
              </div>
              <div className="text-sm font-bold tabular-nums">{formatTaka(totalRent)}</div>
            </div>
            <div>
              <div className="text-[10px] text-neutral-500 dark:text-neutral-400">
                {isBn ? 'মোট লাভ' : 'Net Profit'}
              </div>
              <div className="text-sm font-extrabold tabular-nums">{formatTaka(totalProfit)}</div>
            </div>
          </div>
        </div>

        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={onDismiss}
            className="flex-1 rounded-xl border border-neutral-300 py-2.5 text-sm font-semibold hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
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
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-black py-2.5 text-sm font-bold text-white hover:bg-neutral-800 disabled:opacity-40 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
          >
            <FileDown className="h-4 w-4" />
            {AppStrings.exportBtn(language)}
          </button>
        </div>
      </div>
    </div>
  );
}
