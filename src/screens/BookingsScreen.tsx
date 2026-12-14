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

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 pb-12 pt-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <h1 className="text-lg font-extrabold">{AppStrings.bookingsTitle(language)}</h1>
        </div>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-black px-3.5 py-2 text-xs font-bold text-white dark:bg-white dark:text-black"
        >
          <Plus className="h-4 w-4" />
          <span>{isBn ? 'নতুন বুকিং' : 'New Booking'}</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-neutral-200 bg-neutral-100 p-1 dark:border-neutral-800 dark:bg-neutral-900">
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
            className={`rounded-lg py-1.5 text-xs font-bold transition ${
              filterTab === key
                ? 'bg-black text-white dark:bg-white dark:text-black'
                : 'text-neutral-600 dark:text-neutral-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Booking Cards */}
      {filteredBookings.length === 0 ? (
        <div className="rounded-2xl border border-neutral-200 bg-neutral-50 py-14 text-center dark:border-neutral-800 dark:bg-neutral-950">
          <Calendar className="mx-auto h-10 w-10 text-neutral-400" />
          <p className="mt-3 text-sm font-bold">
            {isBn ? 'কোনো বুকিং পাওয়া যায়নি' : 'No bookings found'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredBookings.map((b) => (
            <div
              key={b.id}
              className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-extrabold">{b.passengerName}</h3>
                    <span className="rounded border border-neutral-400 px-1.5 py-0.5 text-[10px] font-bold">
                      {b.status}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400">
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
                  className="rounded-lg border border-neutral-300 bg-white px-2 py-1 text-[11px] font-bold dark:border-neutral-700 dark:bg-neutral-900"
                >
                  <option value="CONFIRMED">CONFIRMED</option>
                  <option value="PENDING">PENDING</option>
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
              </div>

              <div className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {b.pickupLocation} → {b.dropLocation}
                </span>
              </div>

              {b.notes && (
                <p className="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400">{b.notes}</p>
              )}

              <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-2.5 text-center dark:border-neutral-800 dark:bg-neutral-900">
                <div>
                  <div className="text-[10px] text-neutral-500">{isBn ? 'মোট ভাড়া' : 'Fare'}</div>
                  <div className="text-xs font-extrabold tabular-nums">{formatTaka(b.totalFare)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-neutral-500">{isBn ? 'অগ্রিম' : 'Advance'}</div>
                  <div className="text-xs font-extrabold tabular-nums">{formatTaka(b.advancePaid)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-neutral-500">{isBn ? 'বাকি' : 'Due'}</div>
                  <div className="text-xs font-extrabold tabular-nums">{formatTaka(b.dueFare)}</div>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {b.passengerPhone && (
                  <a
                    href={`tel:${b.passengerPhone}`}
                    className="inline-flex items-center gap-1 rounded-xl border border-neutral-300 px-3 py-1.5 text-xs font-bold hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>{isBn ? 'কল' : 'Call'}</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => handleCopyBookingText(b)}
                  className="inline-flex items-center gap-1 rounded-xl border border-neutral-300 px-3 py-1.5 text-xs font-bold hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
                >
                  <Copy className="h-3.5 w-3.5" />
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
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-black px-3 py-1.5 text-xs font-bold text-white dark:bg-white dark:text-black"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{AppStrings.completeAndAddTrip(language)}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDeleteBooking(b.id)}
                  className="rounded-xl border border-neutral-300 p-1.5 text-neutral-500 hover:text-black dark:border-neutral-700 dark:hover:text-white"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-neutral-300 bg-white p-5 text-black dark:border-neutral-800 dark:bg-neutral-950 dark:text-white">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3 dark:border-neutral-800">
              <h2 className="text-base font-bold">{AppStrings.addBookingTitle(language)}</h2>
              <button type="button" onClick={() => setShowAddModal(false)} className="rounded-lg p-1">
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
                  className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
                />
                <input
                  value={passengerPhone}
                  onChange={(e) => setPassengerPhone(e.target.value)}
                  placeholder={AppStrings.passengerPhone(language)}
                  className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
                />
              </div>
              <input
                required
                value={pickupLocation}
                onChange={(e) => setPickupLocation(e.target.value)}
                placeholder={AppStrings.pickupPoint(language)}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
              />
              <input
                required
                value={dropLocation}
                onChange={(e) => setDropLocation(e.target.value)}
                placeholder={AppStrings.destinationPoint(language)}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="date"
                  value={tripDateStr}
                  onChange={(e) => setTripDateStr(e.target.value)}
                  className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
                />
                <input
                  value={tripTimeStr}
                  onChange={(e) => setTripTimeStr(e.target.value)}
                  placeholder="08:00 AM"
                  className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="number"
                  value={totalFare}
                  onChange={(e) => setTotalFare(e.target.value)}
                  placeholder={AppStrings.totalFareLabel(language)}
                  className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm tabular-nums dark:border-neutral-800 dark:bg-neutral-900"
                />
                <input
                  type="number"
                  value={advancePaid}
                  onChange={(e) => setAdvancePaid(e.target.value)}
                  placeholder={AppStrings.advancePaidLabel(language)}
                  className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm tabular-nums dark:border-neutral-800 dark:bg-neutral-900"
                />
              </div>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={isBn ? 'বিশেষ নোট (ঐচ্ছিক)' : 'Notes (Optional)'}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-black py-2.5 text-sm font-bold text-white dark:bg-white dark:text-black"
              >
                {isBn ? 'বুকিং সংরক্ষণ করুন' : 'Save Booking'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Convert to Trip Modal */}
      {convertTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-neutral-300 bg-white p-5 text-black dark:border-neutral-800 dark:bg-neutral-950 dark:text-white">
            <h2 className="text-base font-bold">{AppStrings.completeAndAddTrip(language)}</h2>
            <p className="mt-1 text-xs text-neutral-500">
              {convertTarget.pickupLocation} → {convertTarget.dropLocation} (
              {formatTaka(convertTarget.totalFare)})
            </p>
            <div className="mt-4 space-y-2.5">
              <input
                type="number"
                value={convGratuity}
                onChange={(e) => setConvGratuity(e.target.value)}
                placeholder={isBn ? 'ট্রিপ খরচ (৳)' : 'Trip Expense (৳)'}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
              />
              <input
                type="number"
                value={convMaint}
                onChange={(e) => setConvMaint(e.target.value)}
                placeholder={isBn ? 'মেইনটেনেন্স খরচ (৳)' : 'Maintenance Cost (৳)'}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
              />
              <input
                type="number"
                value={convKm}
                onChange={(e) => setConvKm(e.target.value)}
                placeholder={isBn ? 'দূরত্ব (KM)' : 'Distance (KM)'}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
              />
            </div>
            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConvertTarget(null)}
                className="flex-1 rounded-xl border border-neutral-300 py-2 text-xs font-bold dark:border-neutral-700"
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
                  );
                  setConvertTarget(null);
                }}
                className="flex-1 rounded-xl bg-black py-2 text-xs font-bold text-white dark:bg-white dark:text-black"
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
