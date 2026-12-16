import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  MapPin,
  Phone,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { AppLanguage, BookingEntity, BookingStatus } from '../types/carHisab';
import { AppStrings, formatTaka } from '../i18n/appStrings';
import { parseDateStringToMillis } from '../hooks/useCarHisabStore';

interface BookingsScreenProps {
  language: AppLanguage;
  bookings: BookingEntity[];
  onAddBooking: (input: {
    passengerName: string;
    passengerPhone: string;
    pickupLocation: string;
    dropLocation: string;
    tripDateMillis: number;
    tripTimeString: string;
    totalFare: number;
    advancePaid: number;
    notes: string;
  }) => void;
  onUpdateStatus: (bookingId: number, status: BookingStatus) => void;
  onDeleteBooking: (bookingId: number) => void;
  onConvertToTrip: (
    booking: BookingEntity,
    gratuity: number,
    maintenanceCost: number,
    kmDriven: number,
    commissionPercent: number,
  ) => void;
  onToast: (msg: string) => void;
  onBack: () => void;
}

export function BookingsScreen({
  language,
  bookings,
  onAddBooking,
  onUpdateStatus,
  onDeleteBooking,
  onConvertToTrip,
  onToast,
  onBack,
}: BookingsScreenProps) {
  const isBn = language === 'BANGLA';
  const [filterTab, setFilterTab] = useState<'ALL' | 'UPCOMING' | 'COMPLETED' | 'CANCELLED'>('UPCOMING');
  const [showAddModal, setShowAddModal] = useState(false);
  const [convertTarget, setConvertTarget] = useState<BookingEntity | null>(null);

  // Add Form state
  const [passengerName, setPassengerName] = useState('');
  const [passengerPhone, setPassengerPhone] = useState('');
  const [pickupLocation, setPickupLocation] = useState('');
  const [dropLocation, setDropLocation] = useState('');
  const [tripDateStr, setTripDateStr] = useState(() => new Date().toISOString().slice(0, 10));
  const [tripTimeStr, setTripTimeStr] = useState('08:00 AM');
  const [totalFare, setTotalFare] = useState('');
  const [advancePaid, setAdvancePaid] = useState('');
  const [notes, setNotes] = useState('');

  // Convert Modal state
  const [convCommissionPct, setConvCommissionPct] = useState('');
  const [convGratuity, setConvGratuity] = useState('');
  const [convMaint, setConvMaint] = useState('');
  const [convKm, setConvKm] = useState('');

  const filteredBookings = useMemo(() => {
    switch (filterTab) {
      case 'UPCOMING':
        return bookings.filter((b) => b.status !== 'COMPLETED' && b.status !== 'CANCELLED');
      case 'COMPLETED':
        return bookings.filter((b) => b.status === 'COMPLETED');
      case 'CANCELLED':
        return bookings.filter((b) => b.status === 'CANCELLED');
      default:
        return bookings;
    }
  }, [bookings, filterTab]);

  const handleCopyBookingText = async (b: BookingEntity) => {
    const text = isBn
      ? `বুকিং নিশ্চিতকরণ:\nযাত্রী: ${b.passengerName}\nরুট: ${b.pickupLocation} → ${b.dropLocation}\nতারিখ: ${b.tripDateString} (${b.tripTimeString})\nমোট ভাড়া: ৳${b.totalFare}\nঅগ্রিম: ৳${b.advancePaid}\nবাকি: ৳${b.dueFare}`
      : `Booking Confirmation:\nPassenger: ${b.passengerName}\nRoute: ${b.pickupLocation} → ${b.dropLocation}\nDate: ${b.tripDateString} (${b.tripTimeString})\nTotal Fare: ৳${b.totalFare}\nAdvance: ৳${b.advancePaid}\nDue: ৳${b.dueFare}`;
    try {
      await navigator.clipboard.writeText(text);
      onToast(isBn ? 'বুকিং মেসেজ কপি করা হয়েছে!' : 'Booking confirmation copied!');
    } catch {
      onToast(isBn ? 'কপি করা সম্ভব হয়নি' : 'Copy unavailable');
    }
  };

  const statusColorClass = (status: BookingStatus) => {
    if (status === 'COMPLETED') return 'text-emerald-500';
    if (status === 'CANCELLED') return 'text-red-500';
    if (status === 'CONFIRMED') return 'text-x-accent-fg';
    return 'text-amber-500';
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 pb-12 pt-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-x-border-strong bg-x-surface text-x-text transition hover:bg-x-hover"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <h1 className="text-lg font-extrabold text-x-text">{AppStrings.bookingsTitle(language)}</h1>
        </div>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-x-accent px-3.5 py-2 text-xs font-bold text-white transition hover:bg-x-accent-hover"
        >
          <Plus className="h-4 w-4" />
          <span>{isBn ? 'নতুন বুকিং' : 'New Booking'}</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-x-border bg-x-surface p-1">
        {(
          [
            ['UPCOMING', isBn ? 'আসন্ন' : 'Upcoming'],
            ['ALL', isBn ? 'সব' : 'All'],
            ['COMPLETED', isBn ? 'সম্পন্ন' : 'Done'],
            ['CANCELLED', isBn ? 'বাতিল' : 'Cancelled'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilterTab(key)}
            className={`min-h-[36px] rounded-lg py-1.5 text-xs font-bold transition ${
              filterTab === key
                ? 'bg-x-accent text-white'
                : 'text-x-muted hover:text-x-text'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Booking Cards */}
      {filteredBookings.length === 0 ? (
        <div className="rounded-2xl border border-x-border bg-x-surface py-14 text-center">
          <Calendar className="mx-auto h-10 w-10 text-x-muted" />
          <p className="mt-3 text-sm font-bold text-x-text">
            {isBn ? 'কোনো বুকিং পাওয়া যায়নি' : 'No bookings found'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredBookings.map((b) => (
            <div
              key={b.id}
              className="rounded-2xl border border-x-border bg-x-surface p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-extrabold text-x-text">{b.passengerName}</h3>
                    <span className={`text-[11px] font-bold ${statusColorClass(b.status)}`}>
                      · {b.status}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-x-muted">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {b.tripDateString}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {b.tripTimeString}
                    </span>
                  </div>
                </div>

                <select
                  value={b.status}
                  onChange={(e) => onUpdateStatus(b.id, e.target.value as BookingStatus)}
                  className="rounded-lg border border-x-border-strong bg-x-bg px-2.5 py-1.5 text-[11px] font-bold text-x-text outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                >
                  <option value="CONFIRMED">CONFIRMED</option>
                  <option value="PENDING">PENDING</option>
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
              </div>

              <div className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold text-x-text">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-x-accent-fg" />
                <span>
                  {b.pickupLocation} → {b.dropLocation}
                </span>
              </div>

              {b.notes && (
                <p className="mt-1.5 text-xs text-x-muted">{b.notes}</p>
              )}

              <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-x-border bg-x-bg p-2.5 text-center">
                <div>
                  <div className="text-[10px] text-x-muted">{isBn ? 'মোট ভাড়া' : 'Fare'}</div>
                  <div className="text-xs font-extrabold text-x-text tabular-nums">{formatTaka(b.totalFare)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-x-muted">{isBn ? 'অগ্রিম' : 'Advance'}</div>
                  <div className="text-xs font-extrabold text-x-text tabular-nums">{formatTaka(b.advancePaid)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-x-muted">{isBn ? 'বাকি' : 'Due'}</div>
                  <div className={`text-xs font-extrabold tabular-nums ${b.dueFare > 0 ? 'text-amber-500' : 'text-x-text'}`}>
                    {formatTaka(b.dueFare)}
                  </div>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {b.passengerPhone && (
                  <a
                    href={`tel:${b.passengerPhone}`}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-x-border-strong bg-x-bg px-3 py-1.5 text-xs font-bold text-x-accent-fg transition hover:bg-x-hover"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>{isBn ? 'কল' : 'Call'}</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => handleCopyBookingText(b)}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-x-border-strong bg-x-bg px-3 py-1.5 text-xs font-bold text-x-text transition hover:bg-x-hover"
                >
                  <Copy className="h-3.5 w-3.5 text-x-accent-fg" />
                  <span>{isBn ? 'কপি মেসেজ' : 'Copy Info'}</span>
                </button>
                {b.status !== 'COMPLETED' && (
                  <button
                    type="button"
                    onClick={() => {
                      setConvGratuity('');
                      setConvMaint('');
                      setConvKm('');
                      setConvertTarget(b);
                    }}
                    className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-xl bg-x-accent px-3 py-1.5 text-xs font-bold text-white transition hover:bg-x-accent-hover"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{AppStrings.completeAndAddTrip(language)}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDeleteBooking(b.id)}
                  className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-x-border-strong bg-x-bg p-1.5 text-x-muted transition hover:border-red-500/50 hover:text-red-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Booking Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-x-border-strong bg-x-bg p-5 text-x-text">
            <div className="flex items-center justify-between border-b border-x-border pb-3">
              <h2 className="text-base font-bold text-x-text">{AppStrings.addBookingTitle(language)}</h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-x-muted transition hover:bg-x-hover hover:text-x-text"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!passengerName.trim() || !pickupLocation.trim() || !dropLocation.trim()) return;
                onAddBooking({
                  passengerName,
                  passengerPhone,
                  pickupLocation,
                  dropLocation,
                  tripDateMillis: parseDateStringToMillis(tripDateStr),
                  tripTimeString: tripTimeStr,
                  totalFare: Number.parseFloat(totalFare) || 0,
                  advancePaid: Number.parseFloat(advancePaid) || 0,
                  notes,
                });
                setPassengerName('');
                setPassengerPhone('');
                setPickupLocation('');
                setDropLocation('');
                setTotalFare('');
                setAdvancePaid('');
                setNotes('');
                setShowAddModal(false);
              }}
              className="mt-4 space-y-3"
            >
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  required
                  value={passengerName}
                  onChange={(e) => setPassengerName(e.target.value)}
                  placeholder={AppStrings.passengerName(language)}
                  className="rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                />
                <input
                  value={passengerPhone}
                  onChange={(e) => setPassengerPhone(e.target.value)}
                  placeholder={AppStrings.passengerPhone(language)}
                  className="rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                />
              </div>
              <input
                required
                value={pickupLocation}
                onChange={(e) => setPickupLocation(e.target.value)}
                placeholder={AppStrings.pickupPoint(language)}
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
              <input
                required
                value={dropLocation}
                onChange={(e) => setDropLocation(e.target.value)}
                placeholder={AppStrings.destinationPoint(language)}
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="date"
                  value={tripDateStr}
                  onChange={(e) => setTripDateStr(e.target.value)}
                  className="rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                />
                <input
                  value={tripTimeStr}
                  onChange={(e) => setTripTimeStr(e.target.value)}
                  placeholder="08:00 AM"
                  className="rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="number"
                  value={totalFare}
                  onChange={(e) => setTotalFare(e.target.value)}
                  placeholder={AppStrings.totalFareLabel(language)}
                  className="rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                />
                <input
                  type="number"
                  value={advancePaid}
                  onChange={(e) => setAdvancePaid(e.target.value)}
                  placeholder={AppStrings.advancePaidLabel(language)}
                  className="rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                />
              </div>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={isBn ? 'বিশেষ নোট (ঐচ্ছিক)' : 'Notes (Optional)'}
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
              <button
                type="submit"
                className="min-h-[44px] w-full rounded-xl bg-x-accent py-2.5 text-sm font-bold text-white transition hover:bg-x-accent-hover"
              >
                {isBn ? 'বুকিং সংরক্ষণ করুন' : 'Save Booking'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Convert to Trip Modal */}
      {convertTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-x-border-strong bg-x-bg p-5 text-x-text">
            <h2 className="text-base font-bold text-x-text">{AppStrings.completeAndAddTrip(language)}</h2>
            <p className="mt-1 text-xs text-x-muted">
              {convertTarget.pickupLocation} → {convertTarget.dropLocation} (
              {formatTaka(convertTarget.totalFare)})
            </p>
            <div className="mt-4 space-y-2.5">
              <input
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={convCommissionPct}
                onChange={(e) => setConvCommissionPct(e.target.value)}
                placeholder={isBn ? 'ড্রাইভার কমিশন (%)' : 'Driver Commission (%)'}
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
              <input
                type="number"
                value={convGratuity}
                onChange={(e) => setConvGratuity(e.target.value)}
                placeholder={isBn ? 'ট্রিপ খরচ (৳)' : 'Trip Expense (৳)'}
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
              <input
                type="number"
                value={convMaint}
                onChange={(e) => setConvMaint(e.target.value)}
                placeholder={isBn ? 'মেইনটেনেন্স খরচ (৳)' : 'Maintenance Cost (৳)'}
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
              <input
                type="number"
                value={convKm}
                onChange={(e) => setConvKm(e.target.value)}
                placeholder={isBn ? 'দূরত্ব (KM)' : 'Distance (KM)'}
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2.5 text-sm text-x-text placeholder:text-x-muted tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConvertTarget(null)}
                className="min-h-[42px] flex-1 rounded-xl border border-x-border-strong bg-x-surface py-2 text-xs font-bold text-x-text transition hover:bg-x-hover"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onConvertToTrip(
                    convertTarget,
                    Number.parseFloat(convGratuity) || 0,
                    Number.parseFloat(convMaint) || 0,
                    Number.parseFloat(convKm) || 0,
                    Number.parseFloat(convCommissionPct) || 0,
                  );
                  setConvCommissionPct('');
                  setConvGratuity('');
                  setConvMaint('');
                  setConvKm('');
                  setConvertTarget(null);
                }}
                className="min-h-[42px] flex-1 rounded-xl bg-x-accent py-2 text-xs font-bold text-white transition hover:bg-x-accent-hover"
              >
                {isBn ? 'নিশ্চিত করুন' : 'Convert'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
