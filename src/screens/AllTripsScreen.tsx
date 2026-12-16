import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Car,
  ChevronRight,
  Download,
  Edit3,
  Folder,
  FolderOpen,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { AppLanguage, ExportFormat, TripEntity } from '../types/carHisab';
import { AppStrings, BENGALI_MONTHS, ENGLISH_MONTHS, formatTaka } from '../i18n/appStrings';
import { matchesTripSearch } from '../hooks/useCarHisabStore';
import { EditTripDialog } from '../components/EditTripDialog';
import { ExportDialog } from '../components/ExportDialog';

interface AllTripsScreenProps {
  language: AppLanguage;
  allTrips: TripEntity[];
  initialFolder?: { year: number; month: number } | null;
  onClearInitialFolder?: () => void;
  onUpdateTrip: (trip: TripEntity) => void;
  onDeleteTrip: (trip: TripEntity) => void;
  onExportTrips: (format: ExportFormat, trips: TripEntity[]) => void;
}

export function AllTripsScreen({
  language,
  allTrips,
  initialFolder,
  onClearInitialFolder,
  onUpdateTrip,
  onDeleteTrip,
  onExportTrips,
}: AllTripsScreenProps) {
  const isBn = language === 'BANGLA';

  const [selectedYear, setSelectedYear] = useState<number | null>(initialFolder?.year ?? null);
  const [selectedMonth, setSelectedMonth] = useState<number | null>(initialFolder?.month ?? null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [monthSearch, setMonthSearch] = useState('');

  const [tripToEdit, setTripToEdit] = useState<TripEntity | null>(null);
  const [tripToDelete, setTripToDelete] = useState<TripEntity | null>(null);
  const [showExportDialog, setShowExportDialog] = useState(false);

  useEffect(() => {
    if (initialFolder) {
      setSelectedYear(initialFolder.year);
      setSelectedMonth(initialFolder.month);
      onClearInitialFolder?.();
    }
  }, [initialFolder, onClearInitialFolder]);

  // Group trips by Year -> Month
  const yearGroups = useMemo(() => {
    const map = new Map<number, TripEntity[]>();
    for (const t of allTrips) {
      const y = new Date(t.dateMillis).getFullYear();
      const arr = map.get(y) || [];
      arr.push(t);
      map.set(y, arr);
    }
    return Array.from(map.entries()).sort((a, b) => b[0] - a[0]);
  }, [allTrips]);

  const monthGroupsForYear = useMemo(() => {
    if (selectedYear === null) return [];
    const map = new Map<number, TripEntity[]>();
    for (const t of allTrips) {
      const d = new Date(t.dateMillis);
      if (d.getFullYear() === selectedYear) {
        const m = d.getMonth();
        const arr = map.get(m) || [];
        arr.push(t);
        map.set(m, arr);
      }
    }
    return Array.from(map.entries()).sort((a, b) => b[0] - a[0]);
  }, [allTrips, selectedYear]);

  const globalResults = useMemo(() => {
    if (!globalSearch.trim()) return [];
    return allTrips.filter((t) => matchesTripSearch(t, globalSearch));
  }, [allTrips, globalSearch]);

  const tripsInSelectedMonth = useMemo(() => {
    if (selectedYear === null || selectedMonth === null) return [];
    return allTrips.filter((t) => {
      const d = new Date(t.dateMillis);
      return (
        d.getFullYear() === selectedYear &&
        d.getMonth() === selectedMonth &&
        matchesTripSearch(t, monthSearch)
      );
    });
  }, [allTrips, monthSearch, selectedMonth, selectedYear]);

  const selectedMonthName =
    selectedMonth !== null
      ? `${isBn ? BENGALI_MONTHS[selectedMonth] : ENGLISH_MONTHS[selectedMonth]} ${selectedYear}`
      : '';

  const renderTripCard = (trip: TripEntity) => {
    const isProfit = trip.profit >= 0;
    return (
      <div
        key={trip.id}
        className="rounded-2xl border border-x-border bg-x-surface p-4"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Car className="h-4 w-4 shrink-0 text-x-accent-fg" />
            <span className="truncate text-sm font-bold text-x-text">{trip.place}</span>
          </div>
          <span className="shrink-0 text-[11px] text-x-muted">{trip.dateString}</span>
        </div>

        {trip.description && (
          <p className="mt-1.5 line-clamp-2 text-xs text-x-muted">
            {trip.description}
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-x-border pt-2.5">
          <div className="text-xs text-x-text">
            <span className="font-semibold tabular-nums">
              {isBn ? 'ভাড়া:' : 'Rent:'} {formatTaka(trip.rent)}
            </span>
            {(trip.driverCommissionPercent > 0 || trip.driverCommissionAmount > 0) && (
              <span className="ml-2 text-x-muted tabular-nums">
                · {isBn ? 'কমিশন' : 'Comm'} ({trip.driverCommissionPercent}%): −
                {formatTaka(trip.driverCommissionAmount)}
              </span>
            )}
            {trip.kmDriven > 0 && (
              <span className="ml-2 text-x-muted tabular-nums">
                · {trip.kmDriven.toFixed(1)} {isBn ? 'কিমি' : 'km'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <span
              className={`rounded-lg border px-2.5 py-1 text-xs font-extrabold tabular-nums ${
                isProfit
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400'
              }`}
            >
              {isProfit
                ? `${isBn ? 'লাভ' : 'Profit'}: +${formatTaka(trip.profit)}`
                : `${isBn ? 'লোকসান' : 'Loss'}: ${formatTaka(trip.profit)}`}
            </span>
            <button
              type="button"
              onClick={() => setTripToEdit(trip)}
              className="rounded-lg border border-x-border p-1.5 text-x-accent-fg hover:bg-x-hover"
            >
              <Edit3 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setTripToDelete(trip)}
              className="rounded-lg border border-x-border p-1.5 text-x-muted hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-500"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 pb-24 pt-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {(selectedYear !== null || selectedMonth !== null) && (
            <button
              type="button"
              onClick={() => {
                if (selectedMonth !== null) setSelectedMonth(null);
                else setSelectedYear(null);
              }}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-x-border bg-x-surface text-x-text transition hover:border-x-accent-border"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div>
            <h1 className="text-lg font-extrabold text-x-text">
              {selectedMonth !== null
                ? selectedMonthName
                : selectedYear !== null
                  ? `${selectedYear}`
                  : AppStrings.allTripsTitle(language)}
            </h1>
            <p className="text-[11px] text-x-muted">
              {isBn
                ? `মোট সংরক্ষিত ট্রিপ: ${allTrips.length} টি`
                : `Total saved trips: ${allTrips.length}`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowExportDialog(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-x-accent px-3.5 py-2 text-xs font-bold text-white transition hover:bg-x-accent-hover"
        >
          <Download className="h-3.5 w-3.5" />
          <span>{isBn ? 'এক্সপোর্ট' : 'Export'}</span>
        </button>
      </div>

      {/* Global Search (Root or Year View) */}
      {selectedMonth === null && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-x-muted" />
          <input
            type="text"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            placeholder={
              isBn ? 'তারিখ (০৫ মে), মাস বা গন্তব্য খুঁজুন...' : 'Search by date, month, or destination...'
            }
            className="w-full rounded-xl border border-x-border-strong bg-x-surface py-2.5 pl-10 pr-10 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
          />
          {globalSearch && (
            <button
              type="button"
              onClick={() => setGlobalSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-x-muted hover:text-x-text"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {/* Search Results View */}
      {globalSearch.trim() !== '' && selectedMonth === null ? (
        <div className="space-y-3">
          <div className="text-xs font-bold text-x-muted">
            {isBn ? `খুঁজে পাওয়া গেছে: ${globalResults.length} টি` : `Found: ${globalResults.length} trips`}
          </div>
          {globalResults.length === 0 ? (
            <div className="rounded-2xl border border-x-border bg-x-surface py-12 text-center">
              <p className="text-sm font-bold text-x-text">{AppStrings.noTripsFound(language)}</p>
            </div>
          ) : (
            globalResults.map(renderTripCard)
          )}
        </div>
      ) : selectedYear === null ? (
        /* Level 0: Year Folders */
        yearGroups.length === 0 ? (
          <div className="rounded-2xl border border-x-border bg-x-surface py-14 text-center">
            <FolderOpen className="mx-auto h-10 w-10 text-x-muted" />
            <h3 className="mt-3 text-sm font-bold text-x-text">{AppStrings.noTripsFound(language)}</h3>
            <p className="mt-1 text-xs text-x-muted">{AppStrings.noTripsSub(language)}</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {yearGroups.map(([year, list]) => {
              const profit = list.reduce((s, t) => s + t.profit, 0);
              return (
                <button
                  key={year}
                  type="button"
                  onClick={() => setSelectedYear(year)}
                  className="flex w-full items-center justify-between rounded-2xl border border-x-border bg-x-surface p-4 text-left transition hover:border-x-accent-border"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-x-accent text-white">
                      <Folder className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-base font-extrabold text-x-text tabular-nums">{year}</div>
                      <div className="text-xs text-x-muted">
                        {list.length} {isBn ? 'টি ট্রিপ' : 'trips'} ·{' '}
                        {isBn ? 'নীট লাভ:' : 'Profit:'} {formatTaka(profit)}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 text-x-muted" />
                </button>
              );
            })}
          </div>
        )
      ) : selectedMonth === null ? (
        /* Level 1: Month Folders */
        <div className="space-y-2.5">
          {monthGroupsForYear.map(([monthIdx, list]) => {
            const label = isBn ? BENGALI_MONTHS[monthIdx] : ENGLISH_MONTHS[monthIdx];
            const profit = list.reduce((s, t) => s + t.profit, 0);
            return (
              <button
                key={monthIdx}
                type="button"
                onClick={() => setSelectedMonth(monthIdx)}
                className="flex w-full items-center justify-between rounded-2xl border border-x-border bg-x-surface p-4 text-left transition hover:border-x-accent-border"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-x-border bg-x-bg text-x-accent-fg">
                    <FolderOpen className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-x-text">
                      {label} {selectedYear}
                    </div>
                    <div className="text-xs text-x-muted tabular-nums">
                      {list.length} {isBn ? 'টি ট্রিপ' : 'trips'} · {formatTaka(profit)}
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-x-muted" />
              </button>
            );
          })}
        </div>
      ) : (
        /* Level 2: Trips inside Month */
        <div className="space-y-3">
          <div className="rounded-2xl border border-x-border bg-x-surface p-4">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <div className="text-[11px] text-x-muted">{isBn ? 'মোট ভাড়া' : 'Total Rent'}</div>
                <div className="text-base font-extrabold text-x-text tabular-nums">
                  {formatTaka(tripsInSelectedMonth.reduce((s, t) => s + t.rent, 0))}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-x-muted">
                  {isBn ? 'ড্রাইভার কমিশন' : 'Driver Comm.'}
                </div>
                <div className="text-base font-extrabold text-x-text tabular-nums">
                  {formatTaka(
                    tripsInSelectedMonth.reduce((s, t) => s + (t.driverCommissionAmount || 0), 0),
                  )}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-x-muted">{isBn ? 'নীট প্রফিট' : 'Net Profit'}</div>
                <div className="text-base font-extrabold text-x-accent-fg tabular-nums">
                  {formatTaka(tripsInSelectedMonth.reduce((s, t) => s + t.profit, 0))}
                </div>
              </div>
            </div>
            {tripsInSelectedMonth.length > 0 && (
              <button
                type="button"
                onClick={() => setShowExportDialog(true)}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-x-accent py-2.5 text-xs font-bold text-white transition hover:bg-x-accent-hover"
              >
                <Download className="h-4 w-4" />
                <span>
                  {isBn
                    ? 'এই মাসের হিসাব ডাউনলোড (PDF ও CSV)'
                    : `Download ${selectedMonthName} Statement (PDF / CSV)`}
                </span>
              </button>
            )}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-x-muted" />
            <input
              type="text"
              value={monthSearch}
              onChange={(e) => setMonthSearch(e.target.value)}
              placeholder={isBn ? 'গন্তব্য বা স্থান খুঁজুন...' : 'Filter destination...'}
              className="w-full rounded-xl border border-x-border-strong bg-x-surface py-2.5 pl-10 pr-3 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
            />
          </div>

          {tripsInSelectedMonth.length === 0 ? (
            <div className="rounded-2xl border border-x-border bg-x-surface py-12 text-center">
              <p className="text-sm font-bold text-x-text">
                {isBn ? 'এই মাসে কোনো ট্রিপ এন্ট্রি নেই' : 'No trip entries found in this month'}
              </p>
            </div>
          ) : (
            tripsInSelectedMonth.map(renderTripCard)
          )}
        </div>
      )}

      {/* Delete Confirm Dialog */}
      {tripToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-x-border bg-x-surface p-5 text-x-text">
            <h2 className="text-base font-bold">
              {isBn ? 'ট্রিপ মুছে ফেলবেন?' : 'Delete Trip?'}
            </h2>
            <p className="mt-2 text-xs text-x-muted">
              {isBn
                ? `আপনি কি নিশ্চিত যে '${tripToDelete.place}' ট্রিপটি মুছে ফেলতে চান?`
                : `Are you sure you want to delete '${tripToDelete.place}'?`}
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setTripToDelete(null)}
                className="flex-1 rounded-xl border border-x-border-strong bg-x-bg py-2 text-xs font-bold text-x-text transition hover:bg-x-hover"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteTrip(tripToDelete);
                  setTripToDelete(null);
                }}
                className="flex-1 rounded-xl bg-red-600 py-2 text-xs font-bold text-white transition hover:bg-red-700"
              >
                {isBn ? 'মুছুন' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {tripToEdit && (
        <EditTripDialog
          trip={tripToEdit}
          language={language}
          isMaintenanceMode={tripToEdit.rent === 0 && tripToEdit.maintenanceCost > 0}
          onDismiss={() => setTripToEdit(null)}
          onSaveTrip={(updated) => {
            onUpdateTrip(updated);
            setTripToEdit(null);
          }}
        />
      )}

      {showExportDialog && (
        <ExportDialog
          language={language}
          allTrips={allTrips}
          filteredTrips={
            globalSearch.trim()
              ? globalResults
              : selectedMonth !== null
                ? tripsInSelectedMonth
                : allTrips
          }
          initialScope={globalSearch.trim() || selectedMonth !== null ? 'FILTERED' : 'CURRENT_MONTH'}
          onDismiss={() => setShowExportDialog(false)}
          onPerformExport={(fmt, list) => {
            setShowExportDialog(false);
            onExportTrips(fmt, list);
          }}
        />
      )}
    </div>
  );
}
