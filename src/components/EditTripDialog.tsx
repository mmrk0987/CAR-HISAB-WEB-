import { useState } from 'react';
import { Calendar, MapPin, Save, Wrench, X } from 'lucide-react';
import type { AppLanguage, TripEntity } from '../types/carHisab';
import { AppStrings, formatDateDdMmmYyyy, formatTaka } from '../i18n/appStrings';
import { parseDateStringToMillis } from '../hooks/useCarHisabStore';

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
  const [gratuity, setGratuity] = useState(trip.gratuity > 0 ? String(Math.round(trip.gratuity)) : '');
  const [maintenance, setMaintenance] = useState(
    trip.maintenanceCost > 0 ? String(Math.round(trip.maintenanceCost)) : '',
  );
  const [km, setKm] = useState(trip.kmDriven > 0 ? String(trip.kmDriven) : '');
  const [desc, setDesc] = useState(trip.description);

  const rentVal = Number.parseFloat(rent) || 0;
  const gratuityVal = Number.parseFloat(gratuity) || 0;
  const maintenanceVal = Number.parseFloat(maintenance) || 0;
  const calculatedIncome = rentVal - gratuityVal;
  const calculatedProfit = calculatedIncome - maintenanceVal;
  const isProfitable = calculatedProfit >= 0;

  const handleSave = () => {
    const millis = parseDateStringToMillis(dateInput);
    onSaveTrip({
      ...trip,
      dateMillis: millis,
      dateString: formatDateDdMmmYyyy(millis),
      place: place.trim() || trip.place,
      rent: rentVal,
      gratuity: gratuityVal,
      maintenanceCost: maintenanceVal,
      kmDriven: Number.parseFloat(km) || 0,
      description: desc.trim(),
      passengerName: '',
      passengerPhone: '',
      income: calculatedIncome,
      profit: calculatedProfit,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-neutral-300 bg-white p-5 text-black shadow-2xl dark:border-neutral-800 dark:bg-neutral-950 dark:text-white">
        <div className="flex items-center justify-between border-b border-neutral-200 pb-3 dark:border-neutral-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-300 bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900">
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
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {isBn ? 'তথ্য পরিবর্তন করে আপডেট করুন' : 'Update trip details'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-black dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5">
          {(!isMaintenanceMode || rentVal > 0) && (
            <div className="flex items-center justify-between rounded-xl border border-black bg-neutral-100 px-4 py-3 dark:border-white/30 dark:bg-neutral-900">
              <div>
                <div className="text-[11px] text-neutral-600 dark:text-neutral-400">
                  {isBn ? 'হিসাব অনুযায়ী লাভ/লোকসান' : 'Calculated Profit/Loss'}
                </div>
                <div className="text-lg font-extrabold tabular-nums">
                  {isProfitable ? `+${formatTaka(calculatedProfit)}` : formatTaka(calculatedProfit)}
                </div>
              </div>
              <div className="rounded-lg border border-neutral-300 bg-white px-3 py-1 text-xs font-semibold tabular-nums dark:border-neutral-700 dark:bg-black">
                {isBn ? 'আয়' : 'Income'}: {formatTaka(calculatedIncome)}
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              {isBn ? 'তারিখ' : 'Date'}
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
              <input
                type="date"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="w-full rounded-xl border border-neutral-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              {AppStrings.placeLabel(language)}
            </label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
              <input
                type="text"
                value={place}
                onChange={(e) => setPlace(e.target.value)}
                placeholder={isBn ? 'যেমন: ঢাকা টু গাজীপুর' : 'e.g. Dhaka to Gazipur'}
                className="w-full rounded-xl border border-neutral-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
              />
            </div>
          </div>

          {!isMaintenanceMode && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  {isBn ? 'মোট ভাড়া (৳)' : 'Total Rent (৳)'}
                </label>
                <input
                  type="number"
                  value={rent}
                  onChange={(e) => setRent(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm tabular-nums outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  {isBn ? 'ট্রিপ খরচ (৳)' : 'Trip Cost (৳)'}
                </label>
                <input
                  type="number"
                  value={gratuity}
                  onChange={(e) => setGratuity(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm tabular-nums outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                {isBn ? 'মেইনটেনেন্স খরচ (৳)' : 'Maintenance Cost (৳)'}
              </label>
              <input
                type="number"
                value={maintenance}
                onChange={(e) => setMaintenance(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm tabular-nums outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                {isBn ? 'দূরত্ব (কিমি)' : 'Distance (Km)'}
              </label>
              <input
                type="number"
                value={km}
                onChange={(e) => setKm(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm tabular-nums outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              {isBn ? 'নোট বা বিবরণ' : 'Notes / Description'}
            </label>
            <textarea
              rows={2}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder={isBn ? 'ট্রিপ বা খরচের বিবরণ' : 'Trip details'}
              className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
            />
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
            onClick={handleSave}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-black py-2.5 text-sm font-bold text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
          >
            <Save className="h-4 w-4" />
            {isBn ? 'আপডেট করুন' : 'Update'}
          </button>
        </div>
      </div>
    </div>
  );
}
