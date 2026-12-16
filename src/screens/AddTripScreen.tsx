import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Gauge,
  MapPin,
  Percent,
  Save,
  Wrench,
} from 'lucide-react';
import type { AppLanguage } from '../types/carHisab';
import { AppStrings, formatDateDdMmmYyyy, formatTaka } from '../i18n/appStrings';
import { parseDateStringToMillis } from '../hooks/useCarHisabStore';
import { COMMISSION_PRESETS, clampCommissionPercent, formatCommissionPercent } from '../utils/tripMath';

interface AddTripScreenProps {
  language: AppLanguage;
  tripDate: string;
  tripPlace: string;
  rentInput: string;
  commissionPercentInput: string;
  gratuityInput: string;
  maintenanceInput: string;
  kmInput: string;
  descInput: string;
  calculatedCommissionAmount: number;
  calculatedIncome: number;
  calculatedProfit: number;
  onDateChange: (val: string) => void;
  onPlaceChange: (val: string) => void;
  onRentChange: (val: string) => void;
  onCommissionPercentChange: (val: string) => void;
  onGratuityChange: (val: string) => void;
  onMaintenanceChange: (val: string) => void;
  onKmChange: (val: string) => void;
  onDescChange: (val: string) => void;
  onSaveTrip: () => boolean;
  onBack: () => void;
}

export function AddTripScreen({
  language,
  tripDate,
  tripPlace,
  rentInput,
  commissionPercentInput,
  gratuityInput,
  maintenanceInput,
  kmInput,
  descInput,
  calculatedCommissionAmount,
  calculatedIncome,
  calculatedProfit,
  onDateChange,
  onPlaceChange,
  onRentChange,
  onCommissionPercentChange,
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
  const rawPct = Number.parseFloat(commissionPercentInput);
  const parsedPct = Number.isFinite(rawPct) ? rawPct : 0;
  const effectivePct = clampCommissionPercent(parsedPct);
  const isOutOfRangePct = commissionPercentInput.trim() !== '' && (parsedPct < 0 || parsedPct > 100);
  const gratuityVal = Number.parseFloat(gratuityInput) || 0;
  const maintVal = Number.parseFloat(maintenanceInput) || 0;
  const showHighMaintWarning = maintVal > rentVal * 0.5 && rentVal > 0;
  const isProfitable = calculatedProfit >= 0;
  const rentAfterCommission = Math.round((rentVal - calculatedCommissionAmount) * 100) / 100;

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
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-x-border bg-x-surface text-x-text transition hover:border-x-accent-border"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="text-lg font-extrabold text-x-text">{AppStrings.addTripTitle(language)}</h1>
      </div>

      {/* Live Profit/Loss Summary Card */}
      <div className="mb-4 rounded-2xl border border-x-border bg-x-surface p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-x-muted">
              {AppStrings.liveCalculation(language)}
            </div>
            <div
              className={`mt-1 text-2xl font-black tabular-nums ${
                isProfitable ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
              }`}
            >
              {isProfitable ? `+${formatTaka(calculatedProfit)}` : formatTaka(calculatedProfit)}
            </div>
            <div
              className={`mt-0.5 text-xs font-semibold ${
                isProfitable ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
              }`}
            >
              {isProfitable
                ? AppStrings.calculatedProfit(language)
                : AppStrings.calculatedLoss(language)}
            </div>
          </div>
          <div className="rounded-xl border border-x-border bg-x-bg px-3.5 py-2 text-right">
            <div className="text-[10px] text-x-muted">
              {AppStrings.calculatedIncome(language)}
            </div>
            <div className="text-base font-extrabold text-x-accent-fg tabular-nums">
              {formatTaka(calculatedIncome)}
            </div>
          </div>
        </div>

        {/* Live Rent - Driver Commission Breakdown */}
        <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-x-border bg-x-bg p-2.5 text-xs">
          <div>
            <div className="text-[10px] text-x-muted">
              {isBn ? 'মোট ভাড়া' : 'Rent'}
            </div>
            <div className="font-bold text-x-text tabular-nums">{formatTaka(rentVal)}</div>
          </div>
          <div>
            <div className="text-[10px] text-x-muted">
              {isBn
                ? `কমিশন (${formatCommissionPercent(effectivePct)})`
                : `Comm. (${formatCommissionPercent(effectivePct)})`}
            </div>
            <div className="font-bold text-x-text tabular-nums">−{formatTaka(calculatedCommissionAmount)}</div>
          </div>
          <div className="text-right">
            <div className="text-[10px] text-x-muted">
              {isBn ? 'কমিশন বাদে' : 'After Comm.'}
            </div>
            <div className="font-extrabold text-x-text tabular-nums">{formatTaka(rentAfterCommission)}</div>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] text-x-muted">
          <span>{AppStrings.formulaIncome(language)}</span>
          <span aria-hidden="true">·</span>
          <span>{AppStrings.formulaProfit(language)}</span>
          {gratuityVal > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {isBn ? `খরচ: −${formatTaka(gratuityVal)}` : `Exp: −${formatTaka(gratuityVal)}`}
              </span>
            </>
          )}
        </div>
      </div>

      {showHighMaintWarning && (
        <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs font-semibold text-amber-800 dark:text-amber-300">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            {isBn
              ? 'সতর্কতা: মেইনটেন্যান্স খরচ মোট ভাড়ার ৫০% এর বেশি হয়েছে!'
              : 'Warning: Maintenance cost exceeds 50% of total rent!'}
          </span>
        </div>
      )}

      {savedNotice && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs font-bold text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{AppStrings.tripSavedSuccess(language)}</span>
        </div>
      )}

      <div className="space-y-3.5 rounded-2xl border border-x-border bg-x-surface p-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-x-text">{AppStrings.dateLabel(language)}</label>
          <div className="relative">
            <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-x-muted" />
            <input
              type="date"
              value={toInputDate(tripDate)}
              onChange={(e) => {
                const ms = parseDateStringToMillis(e.target.value);
                onDateChange(formatDateDdMmmYyyy(ms));
              }}
              className="w-full rounded-xl border border-x-border-strong bg-x-surface py-2.5 pl-10 pr-3 text-sm text-x-text outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-x-text">{AppStrings.placeLabel(language)}</label>
          <div className="relative">
            <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-x-muted" />
            <input
              type="text"
              value={tripPlace}
              onChange={(e) => onPlaceChange(e.target.value)}
              placeholder={AppStrings.placePlaceholder(language)}
              className="w-full rounded-xl border border-x-border-strong bg-x-surface py-2.5 pl-10 pr-3 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-x-text">{AppStrings.rentLabel(language)}</label>
            <input
              type="number"
              inputMode="decimal"
              value={rentInput}
              onChange={(e) => onRentChange(e.target.value)}
              placeholder="0"
              className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3.5 py-2.5 text-sm font-bold text-x-text placeholder:text-x-muted tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-x-text">
              {AppStrings.gratuityLabel(language)}
            </label>
            <input
              type="number"
              inputMode="decimal"
              value={gratuityInput}
              onChange={(e) => onGratuityChange(e.target.value)}
              placeholder="0"
              className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3.5 py-2.5 text-sm font-bold text-x-text placeholder:text-x-muted tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
            />
          </div>
        </div>

        {/* Driver Commission Percentage Selector + Live Commission Taka Preview */}
        <div className="rounded-xl border border-x-border bg-x-bg p-3">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-x-text">
              {AppStrings.driverCommissionLabel(language)}
            </label>
            <span className="text-xs font-extrabold text-x-text tabular-nums">
              {isBn ? 'কমিশন:' : 'Amount:'} −{formatTaka(calculatedCommissionAmount)}
            </span>
          </div>

          <div className="mt-2 grid grid-cols-6 gap-1.5">
            {COMMISSION_PRESETS.map((preset) => {
              const isSelected =
                (commissionPercentInput.trim() === '' && preset === 0) ||
                (commissionPercentInput.trim() !== '' && Math.abs(parsedPct - preset) < 0.001);
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onCommissionPercentChange(preset === 0 ? '' : String(preset))}
                  className={`min-h-[40px] rounded-lg border text-xs font-bold tabular-nums transition ${
                    isSelected
                      ? 'border-x-accent-border bg-x-accent text-white'
                      : 'border-x-border bg-x-surface text-x-muted hover:border-x-accent-border hover:text-x-text'
                  }`}
                >
                  {preset}%
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            <div className="relative">
              <Percent className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-x-muted" />
              <input
                type="number"
                inputMode="decimal"
                min="0"
                max="100"
                step="0.5"
                value={commissionPercentInput}
                onChange={(e) => onCommissionPercentChange(e.target.value)}
                placeholder={isBn ? 'কাস্টম % (যেমন: 15)' : 'Custom % (e.g. 15)'}
                className="w-full rounded-xl border border-x-border-strong bg-x-surface py-2.5 pl-8 pr-3 text-sm font-bold text-x-text placeholder:text-x-muted tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
            <div className="flex flex-col justify-center rounded-xl border border-x-border bg-x-surface px-3 py-1.5">
              <span className="text-[10px] text-x-muted">
                {AppStrings.driverCommissionAmountLabel(language)}
              </span>
              <span className="text-sm font-extrabold text-x-text tabular-nums">
                {formatTaka(calculatedCommissionAmount)}
              </span>
            </div>
          </div>

          {isOutOfRangePct && (
            <p className="mt-1.5 text-[11px] font-semibold text-red-600 dark:text-red-400">
              {isBn
                ? 'কমিশন ০% থেকে ১০০% এর মধ্যে হতে হবে।'
                : 'Commission percentage must be between 0% and 100%.'}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-x-text">
              {AppStrings.maintenanceLabel(language)}
            </label>
            <div className="relative">
              <Wrench className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-x-muted" />
              <input
                type="number"
                inputMode="decimal"
                value={maintenanceInput}
                onChange={(e) => onMaintenanceChange(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-x-border-strong bg-x-surface py-2.5 pl-9 pr-3 text-sm font-bold text-x-text placeholder:text-x-muted tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-x-text">{AppStrings.kmLabel(language)}</label>
            <div className="relative">
              <Gauge className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-x-muted" />
              <input
                type="number"
                inputMode="decimal"
                value={kmInput}
                onChange={(e) => onKmChange(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-x-border-strong bg-x-surface py-2.5 pl-9 pr-3 text-sm font-bold text-x-text placeholder:text-x-muted tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-x-text">{AppStrings.descLabel(language)}</label>
          <textarea
            rows={2}
            value={descInput}
            onChange={(e) => onDescChange(e.target.value)}
            placeholder={AppStrings.descPlaceholder(language)}
            className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3.5 py-2.5 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            if (onSaveTrip()) {
              setSavedNotice(true);
              setTimeout(() => setSavedNotice(false), 2600);
            }
          }}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-x-accent py-3.5 text-sm font-extrabold text-white transition hover:bg-x-accent-hover"
        >
          <Save className="h-4 w-4" />
          <span>{AppStrings.saveTripBtn(language)}</span>
        </button>
      </div>
    </div>
  );
}
