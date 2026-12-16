import { useState } from 'react';
import { Calendar, MapPin, Save, Wrench, X } from 'lucide-react';
import type { AppLanguage, TripEntity } from '../types/carHisab';
import { AppStrings, formatDateDdMmmYyyy, formatTaka } from '../i18n/appStrings';
import { parseDateStringToMillis } from '../hooks/useCarHisabStore';
import { COMMISSION_PRESETS, computeTripFinancials } from '../utils/tripMath';

interface EditTripDialogProps {
  trip: TripEntity;
  language: AppLanguage;
  isMaintenanceMode?: boolean;
  onDismiss: () => void;
  onSaveTrip: (updated: TripEntity) => void;
}

export function EditTripDialog({
  trip,
  language,
  isMaintenanceMode = false,
  onDismiss,
  onSaveTrip,
}: EditTripDialogProps) {
  const isBn = language === 'BANGLA';

  const toDateInput = (ms: number) => {
    const d = new Date(ms > 0 ? ms : Date.now());
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const [dateInput, setDateInput] = useState(toDateInput(trip.dateMillis));
  const [place, setPlace] = useState(trip.place);
  const [rent, setRent] = useState(trip.rent > 0 ? String(Math.round(trip.rent)) : '');
  const [commissionPct, setCommissionPct] = useState(
    trip.driverCommissionPercent > 0 ? String(trip.driverCommissionPercent) : '',
  );
  const [gratuity, setGratuity] = useState(trip.gratuity > 0 ? String(Math.round(trip.gratuity)) : '');
  const [maintenance, setMaintenance] = useState(
    trip.maintenanceCost > 0 ? String(Math.round(trip.maintenanceCost)) : '',
  );
  const [km, setKm] = useState(trip.kmDriven > 0 ? String(trip.kmDriven) : '');
  const [desc, setDesc] = useState(trip.description);

  const rentVal = Number.parseFloat(rent) || 0;
  const rawPct = Number.parseFloat(commissionPct);
  const parsedPct = Number.isFinite(rawPct) ? rawPct : 0;
  const gratuityVal = Number.parseFloat(gratuity) || 0;
  const maintenanceVal = Number.parseFloat(maintenance) || 0;

  const financials = computeTripFinancials({
    rent: rentVal,
    commissionPercent: parsedPct,
    gratuity: gratuityVal,
    maintenanceCost: maintenanceVal,
  });
  const calculatedCommission = financials.driverCommissionAmount;
  const calculatedIncome = financials.income;
  const calculatedProfit = financials.profit;
  const isProfitable = calculatedProfit >= 0;

  const handleSave = () => {
    const millis = parseDateStringToMillis(dateInput);
    onSaveTrip({
      ...trip,
      dateMillis: millis,
      dateString: formatDateDdMmmYyyy(millis),
      place: place.trim() || trip.place,
      rent: financials.rent,
      driverCommissionPercent: financials.driverCommissionPercent,
      driverCommissionAmount: financials.driverCommissionAmount,
      gratuity: financials.gratuity,
      maintenanceCost: financials.maintenanceCost,
      kmDriven: Number.parseFloat(km) || 0,
      description: desc.trim(),
      passengerName: '',
      passengerPhone: '',
      income: calculatedIncome,
      profit: calculatedProfit,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-x-border-strong bg-x-bg p-5 text-x-text">
        <div className="flex items-center justify-between border-b border-x-border pb-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-x-accent-border/40 bg-x-accent-soft text-x-accent-fg">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">
                {isMaintenanceMode
                  ? isBn
                    ? 'মেইনটেনেন্স খরচ এডিট'
                    : 'Edit Maintenance Record'
                  : isBn
                    ? 'ট্রিপ এডিট করুন'
                    : 'Edit Saved Trip'}
              </h2>
              <p className="text-xs text-x-muted">
                {isBn ? 'তথ্য পরিবর্তন করে আপডেট করুন' : 'Update trip details'}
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

        <div className="mt-4 space-y-3.5">
          {(!isMaintenanceMode || rentVal > 0) && (
            <div className="flex items-center justify-between rounded-xl border border-x-border bg-x-surface px-4 py-3">
              <div>
                <div className="text-[11px] text-x-muted">
                  {isBn ? 'হিসাব অনুযায়ী লাভ/লোকসান' : 'Calculated Profit/Loss'}
                </div>
                <div
                  className={`text-lg font-extrabold tabular-nums ${
                    isProfitable ? 'text-emerald-500' : 'text-red-500'
                  }`}
                >
                  {isProfitable ? `+${formatTaka(calculatedProfit)}` : formatTaka(calculatedProfit)}
                </div>
              </div>
              <div className="rounded-lg border border-x-border bg-x-bg px-3 py-1 text-xs font-semibold text-x-accent-fg tabular-nums">
                {isBn ? 'আয়' : 'Income'}: {formatTaka(calculatedIncome)}
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-x-muted">
              {isBn ? 'তারিখ' : 'Date'}
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-x-muted" />
              <input
                type="date"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="w-full rounded-xl border border-x-border-strong bg-x-surface py-2.5 pl-10 pr-3 text-sm text-x-text outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-x-muted">
              {AppStrings.placeLabel(language)}
            </label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-x-muted" />
              <input
                type="text"
                value={place}
                onChange={(e) => setPlace(e.target.value)}
                placeholder={isBn ? 'যেমন: ঢাকা টু গাজীপুর' : 'e.g. Dhaka to Gazipur'}
                className="w-full rounded-xl border border-x-border-strong bg-x-surface py-2.5 pl-10 pr-3 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
          </div>

          {!isMaintenanceMode && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-x-muted">
                    {isBn ? 'মোট ভাড়া (৳)' : 'Total Rent (৳)'}
                  </label>
                  <input
                    type="number"
                    value={rent}
                    onChange={(e) => setRent(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-x-muted">
                    {isBn ? 'ট্রিপ খরচ (৳)' : 'Trip Cost (৳)'}
                  </label>
                  <input
                    type="number"
                    value={gratuity}
                    onChange={(e) => setGratuity(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-x-border bg-x-surface p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-x-muted">
                    {AppStrings.driverCommissionLabel(language)}
                  </span>
                  <span className="font-extrabold text-x-text tabular-nums">
                    −{formatTaka(calculatedCommission)}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-6 gap-1">
                  {COMMISSION_PRESETS.map((preset) => {
                    const active =
                      (commissionPct.trim() === '' && preset === 0) ||
                      (commissionPct.trim() !== '' && Math.abs(parsedPct - preset) < 0.001);
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setCommissionPct(preset === 0 ? '' : String(preset))}
                        className={`min-h-[36px] rounded-lg border text-[11px] font-bold tabular-nums transition ${
                          active
                            ? 'border-x-accent-border bg-x-accent text-white'
                            : 'border-x-border-strong bg-x-bg text-x-text hover:bg-x-hover'
                        }`}
                      >
                        {preset}%
                      </button>
                    );
                  })}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={commissionPct}
                    onChange={(e) => setCommissionPct(e.target.value)}
                    placeholder={isBn ? 'কাস্টম %' : 'Custom %'}
                    className="w-full rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-sm text-x-text placeholder:text-x-muted tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                  />
                  <div className="flex items-center justify-between rounded-xl border border-x-border bg-x-bg px-3 py-2 text-xs">
                    <span className="text-x-muted">{isBn ? 'টাকা' : '৳'}</span>
                    <span className="font-extrabold text-x-text tabular-nums">{formatTaka(calculatedCommission)}</span>
                  </div>
                </div>
              </div>
            </>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-x-muted">
                {isBn ? 'মেইনটেনেন্স খরচ (৳)' : 'Maintenance Cost (৳)'}
              </label>
              <input
                type="number"
                value={maintenance}
                onChange={(e) => setMaintenance(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-x-muted">
                {isBn ? 'দূরত্ব (কিমি)' : 'Distance (Km)'}
              </label>
              <input
                type="number"
                value={km}
                onChange={(e) => setKm(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-x-muted">
              {isBn ? 'নোট বা বিবরণ' : 'Notes / Description'}
            </label>
            <textarea
              rows={2}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder={isBn ? 'ট্রিপ বা খরচের বিবরণ' : 'Trip details'}
              className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
            />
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
            onClick={handleSave}
            className="flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-xl bg-x-accent py-2.5 text-sm font-bold text-white transition hover:bg-x-accent-hover"
          >
            <Save className="h-4 w-4" />
            {isBn ? 'আপডেট করুন' : 'Update'}
          </button>
        </div>
      </div>
    </div>
  );
}
