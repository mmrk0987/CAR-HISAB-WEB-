import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Gauge,
  MapPin,
  Save,
  Wrench,
} from 'lucide-react';
import type { AppLanguage } from '../types/carHisab';
import { AppStrings, formatDateDdMmmYyyy, formatTaka } from '../i18n/appStrings';
import { parseDateStringToMillis } from '../hooks/useCarHisabStore';

interface AddTripScreenProps {
  language: AppLanguage;
  tripDate: string;
  tripPlace: string;
  rentInput: string;
  gratuityInput: string;
  maintenanceInput: string;
  kmInput: string;
  descInput: string;
  calculatedIncome: number;
  calculatedProfit: number;
  onDateChange: (val: string) => void;
  onPlaceChange: (val: string) => void;
  onRentChange: (val: string) => void;
  onGratuityChange: (val: string) => void;
  onMaintenanceChange: (val: string) => void;
  onKmChange: (val: string) => void;
  onDescChange: (val: string) => void;
  onSaveTrip: () => void;
  onBack: () => void;
}

export function AddTripScreen({
  language,
  tripDate,
  tripPlace,
  rentInput,
  gratuityInput,
  maintenanceInput,
  kmInput,
  descInput,
  calculatedIncome,
  calculatedProfit,
  onDateChange,
  onPlaceChange,
  onRentChange,
  onGratuityChange,
  onMaintenanceChange,
  onKmChange,
  onDescChange,
  onSaveTrip,
  onBack,
}: AddTripScreenProps) {
  const isBn = language === 'BANGLA';
  const [savedNotice, setSavedNotice] = useState(false);

  const rentVal = Number.parseFloat(rentInput) || 0;
  const maintVal = Number.parseFloat(maintenanceInput) || 0;
  const showHighMaintWarning = maintVal > rentVal * 0.5 && rentVal > 0;
  const isProfitable = calculatedProfit >= 0;

  const toInputDate = (str: string) => {
    const ms = parseDateStringToMillis(str);
    const d = new Date(ms);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate(),
    ).padStart(2, '0')}`;
  };

  return (
    <div className="mx-auto max-w-2xl px-4 pb-24 pt-4">
      <div className="mb-4 flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="text-lg font-extrabold">{AppStrings.addTripTitle(language)}</h1>
      </div>

      {/* Live Profit/Loss Summary Card */}
      <div className="mb-4 rounded-2xl border-2 border-black bg-neutral-50 p-4 dark:border-white dark:bg-neutral-950">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
              {AppStrings.liveCalculation(language)}
            </div>
            <div className="mt-1 text-2xl font-black tabular-nums">
              {isProfitable ? `+${formatTaka(calculatedProfit)}` : formatTaka(calculatedProfit)}
            </div>
            <div className="mt-0.5 text-xs font-semibold">
              {isProfitable
                ? AppStrings.calculatedProfit(language)
                : AppStrings.calculatedLoss(language)}
            </div>
          </div>
          <div className="rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-right dark:border-neutral-700 dark:bg-black">
            <div className="text-[10px] text-neutral-500">
              {AppStrings.calculatedIncome(language)}
            </div>
            <div className="text-base font-extrabold tabular-nums">
              {formatTaka(calculatedIncome)}
            </div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-3 border-t border-neutral-200 pt-2 text-[11px] text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
          <span>{AppStrings.formulaIncome(language)}</span>
          <span>•</span>
          <span>{AppStrings.formulaProfit(language)}</span>
        </div>
      </div>

      {showHighMaintWarning && (
        <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-black bg-neutral-100 px-4 py-3 text-xs font-semibold dark:border-white/50 dark:bg-neutral-900">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            {isBn
              ? 'সতর্কতা: মেইনটেন্যান্স খরচ মোট ভাড়ার ৫০% এর বেশি হয়েছে!'
              : 'Warning: Maintenance cost exceeds 50% of total rent!'}
          </span>
        </div>
      )}

      {savedNotice && (
        <div className="mb-4 flex items-center gap-2 rounded-xl bg-black px-4 py-3 text-xs font-bold text-white dark:bg-white dark:text-black">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{AppStrings.tripSavedSuccess(language)}</span>
        </div>
      )}

      <div className="space-y-3.5 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
        <div>
          <label className="mb-1 block text-xs font-semibold">{AppStrings.dateLabel(language)}</label>
          <div className="relative">
            <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
            <input
              type="date"
              value={toInputDate(tripDate)}
              onChange={(e) => {
                const ms = parseDateStringToMillis(e.target.value);
                onDateChange(formatDateDdMmmYyyy(ms));
              }}
              className="w-full rounded-xl border border-neutral-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold">{AppStrings.placeLabel(language)}</label>
          <div className="relative">
            <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
            <input
              type="text"
              value={tripPlace}
              onChange={(e) => onPlaceChange(e.target.value)}
              placeholder={AppStrings.placePlaceholder(language)}
              className="w-full rounded-xl border border-neutral-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold">{AppStrings.rentLabel(language)}</label>
            <input
              type="number"
              inputMode="decimal"
              value={rentInput}
              onChange={(e) => onRentChange(e.target.value)}
              placeholder="0"
              className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm font-bold tabular-nums outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {AppStrings.gratuityLabel(language)}
            </label>
            <input
              type="number"
              inputMode="decimal"
              value={gratuityInput}
              onChange={(e) => onGratuityChange(e.target.value)}
              placeholder="0"
              className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm font-bold tabular-nums outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {AppStrings.maintenanceLabel(language)}
            </label>
            <div className="relative">
              <Wrench className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
              <input
                type="number"
                inputMode="decimal"
                value={maintenanceInput}
                onChange={(e) => onMaintenanceChange(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-neutral-300 bg-white py-2.5 pl-9 pr-3 text-sm font-bold tabular-nums outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{AppStrings.kmLabel(language)}</label>
            <div className="relative">
              <Gauge className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
              <input
                type="number"
                inputMode="decimal"
                value={kmInput}
                onChange={(e) => onKmChange(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-neutral-300 bg-white py-2.5 pl-9 pr-3 text-sm font-bold tabular-nums outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold">{AppStrings.descLabel(language)}</label>
          <textarea
            rows={2}
            value={descInput}
            onChange={(e) => onDescChange(e.target.value)}
            placeholder={AppStrings.descPlaceholder(language)}
            className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            onSaveTrip();
            setSavedNotice(true);
            setTimeout(() => setSavedNotice(false), 2600);
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-black py-3.5 text-sm font-extrabold text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
        >
          <Save className="h-4 w-4" />
          <span>{AppStrings.saveTripBtn(language)}</span>
        </button>
      </div>
    </div>
  );
}
