import { useState } from 'react';
import { Check, Plus, Save, X } from 'lucide-react';
import type {
  AppLanguage,
  BookingEntity,
  BookingStatus,
  PaymentRequestEntity,
  PaymentRequestStatus,
  TripEntity,
  UserProfile,
} from '../types/carHisab';
import { formatDateDdMmmYyyy, formatTaka } from '../i18n/appStrings';
import { parseDateStringToMillis } from '../hooks/useCarHisabStore';
import { computeTripFinancials } from '../utils/tripMath';

function toDateInputValue(millis: number): string {
  const d = new Date(millis > 0 ? millis : Date.now());
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function AdminCreateUserModal({
  language,
  onDismiss,
  onCreate,
}: {
  language: AppLanguage;
  onDismiss: () => void;
  onCreate: (uid: string, profile: UserProfile) => Promise<void>;
}) {
  const isBn = language === 'BANGLA';
  const [uid, setUid] = useState(() => `usr_${Date.now()}`);
  const [driverName, setDriverName] = useState('');
  const [driverEmail, setDriverEmail] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [bKashNumber, setBKashNumber] = useState('');
  const [nidNumber, setNidNumber] = useState('');
  const [address, setAddress] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [carName, setCarName] = useState('');
  const [carModel, setCarModel] = useState('');
  const [carNumber, setCarNumber] = useState('');
  const [planName, setPlanName] = useState('৬ মাস ফ্রি ট্রায়াল');
  const [days, setDays] = useState('180');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!driverName.trim()) return;
    setSaving(true);
    const now = Date.now();
    const durationDays = Math.max(0, Number.parseInt(days, 10) || 0);
    const profile: UserProfile = {
      carName: carName.trim(),
      carModel: carModel.trim(),
      carNumber: carNumber.trim(),
      driverName: driverName.trim(),
      driverNameBangla: driverName.trim(),
      driverNameEnglish: driverName.trim(),
      birthDate: '',
      driverPhone: driverPhone.trim(),
      driverEmail: driverEmail.trim().toLowerCase(),
      bKashNumber: bKashNumber.trim(),
      nidNumber: nidNumber.trim(),
      address: address.trim(),
      emergencyContact: emergencyContact.trim(),
      profileImageUri: null,
      rememberEmail: true,
      savedEmail: driverEmail.trim().toLowerCase(),
      nidFrontAttached: false,
      nidBackAttached: false,
      selfieAttached: false,
      isProfileCompleted: true,
      isLoggedIn: false,
      isFreeTrialActive: durationDays > 0,
      trialMonthsRemaining: Math.max(0, Math.round(durationDays / 30)),
      registrationDateMillis: now,
      subscriptionExpiryMillis: durationDays > 0 ? now + durationDays * 86400000 : 0,
      userUniqueKey: `CH-${Math.floor(100000 + Math.random() * 900000)}`,
      currentPlanName: planName.trim() || 'Free Trial',
    };
    try {
      await onCreate(uid.trim(), profile);
      onDismiss();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
      <form
        onSubmit={handleSubmit}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-x-border-strong bg-x-bg p-5 text-x-text"
      >
        <div className="flex items-center justify-between border-b border-x-border pb-3">
          <h3 className="text-base font-bold">
            {isBn ? 'নতুন ইউজার রেকর্ড যোগ করুন' : 'Add New User Record'}
          </h3>
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-lg p-1.5 text-x-muted transition hover:bg-x-hover hover:text-x-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-x-muted">UID / Document ID</label>
            <input
              value={uid}
              onChange={(e) => setUid(e.target.value)}
              required
              className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 font-mono text-xs text-x-text outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-x-muted">{isBn ? 'ড্রাইভারের নাম *' : 'Driver Name *'}</label>
            <input
              value={driverName}
              onChange={(e) => setDriverName(e.target.value)}
              required
              placeholder="e.g. Rahim Uddin"
              className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-x-muted">{isBn ? 'ইমেইল' : 'Email'}</label>
              <input
                type="email"
                value={driverEmail}
                onChange={(e) => setDriverEmail(e.target.value)}
                placeholder="driver@gmail.com"
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-x-muted">{isBn ? 'মোবাইল' : 'Phone'}</label>
              <input
                value={driverPhone}
                onChange={(e) => setDriverPhone(e.target.value)}
                placeholder="017XXXXXXXX"
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-x-muted">{isBn ? 'বিকাশ/নগদ নম্বর' : 'bKash Number'}</label>
              <input
                value={bKashNumber}
                onChange={(e) => setBKashNumber(e.target.value)}
                placeholder="017XXXXXXXX"
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-x-muted">{isBn ? 'এনআইডি নম্বর' : 'NID Number'}</label>
              <input
                value={nidNumber}
                onChange={(e) => setNidNumber(e.target.value)}
                placeholder="NID Number"
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-x-muted">{isBn ? 'ঠিকানা' : 'Address'}</label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Dhaka, Bangladesh"
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-x-muted">{isBn ? 'জরুরী যোগাযোগ' : 'Emergency Contact'}</label>
              <input
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                placeholder="Emergency Phone"
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              value={carName}
              onChange={(e) => setCarName(e.target.value)}
              placeholder={isBn ? 'গাড়ির নাম' : 'Car Name'}
              className="rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-xs text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
            />
            <input
              value={carModel}
              onChange={(e) => setCarModel(e.target.value)}
              placeholder={isBn ? 'মডেল' : 'Model'}
              className="rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-xs text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
            />
            <input
              value={carNumber}
              onChange={(e) => setCarNumber(e.target.value)}
              placeholder={isBn ? 'নম্বর প্লেট' : 'Plate'}
              className="rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-xs text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-x-muted">{isBn ? 'প্ল্যান নাম' : 'Plan Name'}</label>
              <input
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-xs text-x-text outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-x-muted">{isBn ? 'মেয়াদ (দিন)' : 'Duration (Days)'}</label>
              <input
                type="number"
                value={days}
                onChange={(e) => setDays(e.target.value)}
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-xs text-x-text tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
          </div>
        </div>

        <div className="mt-5 flex gap-2.5">
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[40px] flex-1 rounded-xl border border-x-border-strong bg-x-bg py-2.5 text-xs font-semibold text-x-text transition hover:bg-x-hover"
          >
            {isBn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-x-accent py-2.5 text-xs font-bold text-white transition hover:bg-x-accent-hover disabled:bg-x-toggle-off disabled:text-x-muted"
          >
            <Plus className="h-4 w-4" />
            <span>{saving ? (isBn ? 'সেভ হচ্ছে...' : 'Creating...') : isBn ? 'তৈরি করুন' : 'Create User'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

export function AdminTripFormModal({
  language,
  initialTrip,
  defaultUserId,
  defaultVehicleId,
  onDismiss,
  onSave,
}: {
  language: AppLanguage;
  initialTrip: TripEntity | null;
  defaultUserId: string;
  defaultVehicleId: string;
  onDismiss: () => void;
  onSave: (trip: TripEntity, isEdit: boolean) => Promise<void>;
}) {
  const isBn = language === 'BANGLA';
  const isEdit = Boolean(initialTrip);

  const [dateInput, setDateInput] = useState(
    toDateInputValue(initialTrip ? initialTrip.dateMillis : Date.now()),
  );
  const [place, setPlace] = useState(initialTrip?.place || '');
  const [rent, setRent] = useState(initialTrip ? String(initialTrip.rent) : '');
  const [commissionPct, setCommissionPct] = useState(
    initialTrip && initialTrip.driverCommissionPercent > 0
      ? String(initialTrip.driverCommissionPercent)
      : '',
  );
  const [gratuity, setGratuity] = useState(initialTrip ? String(initialTrip.gratuity) : '');
  const [maintenanceCost, setMaintenanceCost] = useState(
    initialTrip ? String(initialTrip.maintenanceCost) : '',
  );
  const [kmDriven, setKmDriven] = useState(initialTrip ? String(initialTrip.kmDriven) : '');
  const [passengerName, setPassengerName] = useState(initialTrip?.passengerName || '');
  const [passengerPhone, setPassengerPhone] = useState(initialTrip?.passengerPhone || '');
  const [description, setDescription] = useState(initialTrip?.description || '');
  const [saving, setSaving] = useState(false);

  const rentVal = Math.max(0, Number.parseFloat(rent) || 0);
  const pctVal = Number.parseFloat(commissionPct) || 0;
  const gratVal = Math.max(0, Number.parseFloat(gratuity) || 0);
  const maintVal = Math.max(0, Number.parseFloat(maintenanceCost) || 0);
  const kmVal = Math.max(0, Number.parseFloat(kmDriven) || 0);
  const financials = computeTripFinancials({
    rent: rentVal,
    commissionPercent: pctVal,
    gratuity: gratVal,
    maintenanceCost: maintVal,
  });
  const income = financials.income;
  const profit = financials.profit;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!place.trim()) return;
    setSaving(true);
    const millis = parseDateStringToMillis(dateInput);
    const entity: TripEntity = {
      id: initialTrip?.id ?? Date.now() + Math.floor(Math.random() * 1000),
      userId: initialTrip?.userId || defaultUserId,
      vehicleId: initialTrip?.vehicleId || defaultVehicleId || 'VH-DEFAULT',
      dateMillis: millis,
      dateString: formatDateDdMmmYyyy(millis),
      place: place.trim(),
      rent: financials.rent,
      driverCommissionPercent: financials.driverCommissionPercent,
      driverCommissionAmount: financials.driverCommissionAmount,
      gratuity: financials.gratuity,
      maintenanceCost: financials.maintenanceCost,
      kmDriven: kmVal,
      description: description.trim(),
      passengerName: passengerName.trim(),
      passengerPhone: passengerPhone.trim(),
      income,
      profit,
    };
    try {
      await onSave(entity, isEdit);
      onDismiss();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
      <form
        onSubmit={handleSubmit}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-x-border-strong bg-x-bg p-5 text-x-text"
      >
        <div className="flex items-center justify-between border-b border-x-border pb-3">
          <h3 className="text-base font-bold">
            {isEdit
              ? isBn
                ? 'ট্রিপ এডিট করুন (এডমিন)'
                : 'Edit User Trip (Admin)'
              : isBn
                ? 'নতুন ট্রিপ যোগ করুন (এডমিন)'
                : 'Add Trip for User (Admin)'}
          </h3>
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-lg p-1.5 text-x-muted transition hover:bg-x-hover hover:text-x-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div className="flex items-center justify-between rounded-xl border border-x-border bg-x-surface px-3.5 py-2.5 text-xs">
            <span className="font-semibold text-x-muted">
              {isBn ? 'আয়' : 'Income'}:{' '}
              <strong className="text-x-accent-fg tabular-nums">{formatTaka(income)}</strong>
            </span>
            <span className="font-semibold text-x-muted">
              {isBn ? 'লাভ' : 'Profit'}:{' '}
              <strong className={`tabular-nums ${profit >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                {formatTaka(profit)}
              </strong>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-x-muted">{isBn ? 'তারিখ' : 'Date'}</label>
              <input
                type="date"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                required
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-sm text-x-text outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-x-muted">{isBn ? 'দূরত্ব (KM)' : 'Distance (KM)'}</label>
              <input
                type="number"
                value={kmDriven}
                onChange={(e) => setKmDriven(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-sm text-x-text placeholder:text-x-muted tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-x-muted">{isBn ? 'জায়গা / রুট *' : 'Place / Route *'}</label>
            <input
              value={place}
              onChange={(e) => setPlace(e.target.value)}
              required
              placeholder="Dhaka to Sylhet"
              className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-x-muted">{isBn ? 'ভাড়া (৳)' : 'Rent (৳)'}</label>
              <input
                type="number"
                value={rent}
                onChange={(e) => setRent(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-sm text-x-text placeholder:text-x-muted tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-x-muted">
                {isBn ? 'কমিশন (%)' : 'Comm (%)'} · −{formatTaka(financials.driverCommissionAmount)}
              </label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={commissionPct}
                onChange={(e) => setCommissionPct(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-sm text-x-text placeholder:text-x-muted tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-x-muted">{isBn ? 'খরচ (৳)' : 'Expense (৳)'}</label>
              <input
                type="number"
                value={gratuity}
                onChange={(e) => setGratuity(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-sm text-x-text placeholder:text-x-muted tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-x-muted">{isBn ? 'মেইনটেনেন্স' : 'Maintenance'}</label>
              <input
                type="number"
                value={maintenanceCost}
                onChange={(e) => setMaintenanceCost(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-sm text-x-text placeholder:text-x-muted tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <input
              value={passengerName}
              onChange={(e) => setPassengerName(e.target.value)}
              placeholder={isBn ? 'যাত্রীর নাম' : 'Passenger Name'}
              className="rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-xs text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
            />
            <input
              value={passengerPhone}
              onChange={(e) => setPassengerPhone(e.target.value)}
              placeholder={isBn ? 'যাত্রীর ফোন' : 'Passenger Phone'}
              className="rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-xs text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
            />
          </div>

          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={isBn ? 'নোট / বিবরণ' : 'Notes / Description'}
            className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
          />
        </div>

        <div className="mt-5 flex gap-2.5">
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[40px] flex-1 rounded-xl border border-x-border-strong bg-x-bg py-2.5 text-xs font-semibold text-x-text transition hover:bg-x-hover"
          >
            {isBn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-x-accent py-2.5 text-xs font-bold text-white transition hover:bg-x-accent-hover disabled:bg-x-toggle-off disabled:text-x-muted"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isEdit ? (isBn ? 'আপডেট' : 'Update Trip') : (isBn ? 'সংরক্ষণ' : 'Save Trip')}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

export function AdminBookingFormModal({
  language,
  initialBooking,
  onDismiss,
  onSave,
}: {
  language: AppLanguage;
  initialBooking: BookingEntity | null;
  onDismiss: () => void;
  onSave: (booking: BookingEntity, isEdit: boolean) => Promise<void>;
}) {
  const isBn = language === 'BANGLA';
  const isEdit = Boolean(initialBooking);

  const [passengerName, setPassengerName] = useState(initialBooking?.passengerName || '');
  const [passengerPhone, setPassengerPhone] = useState(initialBooking?.passengerPhone || '');
  const [pickupLocation, setPickupLocation] = useState(initialBooking?.pickupLocation || '');
  const [dropLocation, setDropLocation] = useState(initialBooking?.dropLocation || '');
  const [dateInput, setDateInput] = useState(
    toDateInputValue(initialBooking ? initialBooking.tripDateMillis : Date.now()),
  );
  const [tripTimeString, setTripTimeString] = useState(initialBooking?.tripTimeString || '08:00 AM');
  const [totalFare, setTotalFare] = useState(initialBooking ? String(initialBooking.totalFare) : '');
  const [advancePaid, setAdvancePaid] = useState(
    initialBooking ? String(initialBooking.advancePaid) : '',
  );
  const [status, setStatus] = useState<BookingStatus>(initialBooking?.status || 'CONFIRMED');
  const [notes, setNotes] = useState(initialBooking?.notes || '');
  const [saving, setSaving] = useState(false);

  const totalVal = Math.max(0, Number.parseFloat(totalFare) || 0);
  const advVal = Math.max(0, Number.parseFloat(advancePaid) || 0);
  const dueVal = totalVal - advVal;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passengerName.trim() || !pickupLocation.trim() || !dropLocation.trim()) return;
    setSaving(true);
    const millis = parseDateStringToMillis(dateInput);
    const entity: BookingEntity = {
      id: initialBooking?.id ?? Date.now() + Math.floor(Math.random() * 1000),
      passengerName: passengerName.trim(),
      passengerPhone: passengerPhone.trim(),
      pickupLocation: pickupLocation.trim(),
      dropLocation: dropLocation.trim(),
      tripDateMillis: millis,
      tripDateString: formatDateDdMmmYyyy(millis),
      tripTimeString: tripTimeString.trim() || '08:00 AM',
      totalFare: totalVal,
      advancePaid: advVal,
      dueFare: dueVal,
      status,
      notes: notes.trim(),
      createdAtMillis: initialBooking?.createdAtMillis ?? Date.now(),
    };
    try {
      await onSave(entity, isEdit);
      onDismiss();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
      <form
        onSubmit={handleSubmit}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-x-border-strong bg-x-bg p-5 text-x-text"
      >
        <div className="flex items-center justify-between border-b border-x-border pb-3">
          <h3 className="text-base font-bold">
            {isEdit
              ? isBn
                ? 'বুকিং এডিট করুন (এডমিন)'
                : 'Edit User Booking (Admin)'
              : isBn
                ? 'নতুন বুকিং যোগ করুন (এডমিন)'
                : 'Add Booking for User (Admin)'}
          </h3>
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-lg p-1.5 text-x-muted transition hover:bg-x-hover hover:text-x-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <input
              value={passengerName}
              onChange={(e) => setPassengerName(e.target.value)}
              required
              placeholder={isBn ? 'যাত্রীর নাম *' : 'Passenger Name *'}
              className="rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
            />
            <input
              value={passengerPhone}
              onChange={(e) => setPassengerPhone(e.target.value)}
              placeholder={isBn ? 'মোবাইল' : 'Phone'}
              className="rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <input
              value={pickupLocation}
              onChange={(e) => setPickupLocation(e.target.value)}
              required
              placeholder={isBn ? 'পিকআপ *' : 'Pickup *'}
              className="rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
            />
            <input
              value={dropLocation}
              onChange={(e) => setDropLocation(e.target.value)}
              required
              placeholder={isBn ? 'গন্তব্য *' : 'Destination *'}
              className="rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <input
              type="date"
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
              required
              className="rounded-xl border border-x-border-strong bg-x-surface px-2.5 py-2 text-xs text-x-text outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
            />
            <input
              value={tripTimeString}
              onChange={(e) => setTripTimeString(e.target.value)}
              placeholder="08:00 AM"
              className="rounded-xl border border-x-border-strong bg-x-surface px-2.5 py-2 text-xs text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
            />
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as BookingStatus)}
              className="rounded-xl border border-x-border-strong bg-x-surface px-2.5 py-2 text-xs font-semibold text-x-text outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
            >
              <option value="CONFIRMED">CONFIRMED</option>
              <option value="PENDING">PENDING</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-x-muted">{isBn ? 'মোট ভাড়া' : 'Total Fare'}</label>
              <input
                type="number"
                value={totalFare}
                onChange={(e) => setTotalFare(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-sm text-x-text placeholder:text-x-muted tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-x-muted">{isBn ? 'অগ্রিম জমা' : 'Advance'}</label>
              <input
                type="number"
                value={advancePaid}
                onChange={(e) => setAdvancePaid(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-sm text-x-text placeholder:text-x-muted tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-x-muted">{isBn ? 'বাকি' : 'Due'}</label>
              <div className="rounded-xl border border-x-border bg-x-surface px-3 py-2 text-sm font-bold text-x-text tabular-nums">
                {formatTaka(dueVal)}
              </div>
            </div>
          </div>

          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={isBn ? 'নোট' : 'Notes'}
            className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
          />
        </div>

        <div className="mt-5 flex gap-2.5">
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[40px] flex-1 rounded-xl border border-x-border-strong bg-x-bg py-2.5 text-xs font-semibold text-x-text transition hover:bg-x-hover"
          >
            {isBn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-x-accent py-2.5 text-xs font-bold text-white transition hover:bg-x-accent-hover disabled:bg-x-toggle-off disabled:text-x-muted"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isEdit ? (isBn ? 'আপডেট' : 'Update Booking') : (isBn ? 'সংরক্ষণ' : 'Save Booking')}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

export function AdminPaymentReviewModal({
  language,
  payment,
  driverLabel,
  onDismiss,
  onSubmitReview,
}: {
  language: AppLanguage;
  payment: PaymentRequestEntity;
  driverLabel: string;
  onDismiss: () => void;
  onSubmitReview: (params: {
    status: PaymentRequestStatus;
    planName: string;
    durationDays: number;
    adminNote: string;
    sendAutoMessage: boolean;
  }) => Promise<void>;
}) {
  const isBn = language === 'BANGLA';
  const [status, setStatus] = useState<PaymentRequestStatus>(
    payment.status === 'PENDING' ? 'APPROVED' : payment.status,
  );
  const [planName, setPlanName] = useState(payment.planName || '১ মাসের রেগুলার প্ল্যান (৳১০০)');
  const [durationDays, setDurationDays] = useState('30');
  const [adminNote, setAdminNote] = useState(payment.adminNote || '');
  const [sendAutoMessage, setSendAutoMessage] = useState(true);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSubmitReview({
        status,
        planName: planName.trim(),
        durationDays: Math.max(0, Number.parseInt(durationDays, 10) || 0),
        adminNote: adminNote.trim(),
        sendAutoMessage,
      });
      onDismiss();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
      <form
        onSubmit={handleSubmit}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-x-border-strong bg-x-bg p-5 text-x-text"
      >
        <div className="flex items-center justify-between border-b border-x-border pb-3">
          <div>
            <h3 className="text-base font-bold">
              {isBn ? 'TrxID পেমেন্ট যাচাই ও অনুমোদন' : 'Review & Approve TrxID Payment'}
            </h3>
            <p className="text-xs text-x-muted">
              {driverLabel} · <span className="font-mono font-semibold text-x-accent-fg">{payment.trxId}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-lg p-1.5 text-x-muted transition hover:bg-x-hover hover:text-x-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {(['APPROVED', 'REJECTED', 'PENDING'] as PaymentRequestStatus[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatus(st)}
                className={`rounded-xl border py-2 text-xs font-bold transition ${
                  status === st
                    ? st === 'REJECTED'
                      ? 'border-red-600 bg-red-600 text-white'
                      : 'border-x-accent-border bg-x-accent text-white'
                    : 'border-x-border-strong bg-x-surface text-x-text hover:bg-x-hover'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {status === 'APPROVED' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-x-muted">
                  {isBn ? 'প্যাকেজ নির্বাচন / নাম' : 'Quick Plan Preset'}
                </label>
                <div className="mb-2 grid grid-cols-3 gap-1.5">
                  {[
                    ['30d · ৳100', '১ মাসের রেগুলার প্ল্যান (৳১০০)', '30'],
                    ['180d · ৳500', '৬ মাসের হাফ-ইয়ারলি প্ল্যান (৳৫০০)', '180'],
                    ['365d · ৳950', '১ বছরের মেগা সেভার প্ল্যান (৳৯৫০)', '365'],
                  ].map(([lbl, title, d]) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        setPlanName(title);
                        setDurationDays(d);
                      }}
                      className="rounded-lg border border-x-border-strong bg-x-surface px-2 py-1.5 text-[11px] font-bold text-x-text transition hover:border-x-accent-border hover:bg-x-hover"
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                <input
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                  className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-xs text-x-text outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-x-muted">
                  {isBn ? 'মেয়াদ বৃদ্ধি (দিন)' : 'Extend Subscription By (Days)'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={3650}
                  value={durationDays}
                  onChange={(e) => setDurationDays(e.target.value)}
                  className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-sm text-x-text tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                />
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-x-muted">
              {isBn ? 'এডমিন নোট (ঐচ্ছিক)' : 'Admin Note (Optional)'}
            </label>
            <textarea
              rows={2}
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              placeholder={
                status === 'REJECTED'
                  ? isBn
                    ? 'বাতিলের কারণ লিখুন...'
                    : 'Reason for rejection...'
                  : isBn
                    ? 'মন্তব্য লিখুন...'
                    : 'Verification note...'
              }
              className="w-full rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-x-text">
            <input
              type="checkbox"
              checked={sendAutoMessage}
              onChange={(e) => setSendAutoMessage(e.target.checked)}
              className="h-4 w-4 accent-x-accent"
            />
            <span>
              {isBn
                ? 'ড্রাইভারের ড্যাশবোর্ডে Admin Authority নোটিশ পাঠান'
                : 'Send Admin Authority notice to driver Dashboard'}
            </span>
          </label>
        </div>

        <div className="mt-5 flex gap-2.5">
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[40px] flex-1 rounded-xl border border-x-border-strong bg-x-bg py-2.5 text-xs font-semibold text-x-text transition hover:bg-x-hover"
          >
            {isBn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-x-accent py-2.5 text-xs font-bold text-white transition hover:bg-x-accent-hover disabled:bg-x-toggle-off disabled:text-x-muted"
          >
            <Check className="h-4 w-4" />
            <span>{saving ? (isBn ? 'প্রসেস হচ্ছে...' : 'Saving...') : isBn ? 'নিশ্চিত করুন' : 'Confirm Review'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

export function AdminConfirmModal({
  title,
  message,
  confirmLabel,
  cancelLabel,
  variant = 'danger',
  onCancel,
  onConfirm,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  variant?: 'danger' | 'primary';
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
      <div className="w-full max-w-sm rounded-2xl border border-x-border-strong bg-x-bg p-5 text-x-text">
        <h3 className="text-base font-bold">{title}</h3>
        <p className="mt-2 text-xs leading-relaxed text-x-muted">{message}</p>
        <div className="mt-5 flex gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-[40px] flex-1 rounded-xl border border-x-border-strong bg-x-bg py-2.5 text-xs font-semibold text-x-text transition hover:bg-x-hover"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
              } finally {
                setBusy(false);
              }
            }}
            className={`min-h-[40px] flex-1 rounded-xl py-2.5 text-xs font-bold text-white transition disabled:opacity-60 ${
              variant === 'primary'
                ? 'bg-x-accent hover:bg-x-accent-hover'
                : 'bg-red-600 hover:bg-red-700'
            }`}
          >
            {busy ? '...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
