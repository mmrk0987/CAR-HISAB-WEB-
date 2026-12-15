import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Calculator,
  Car,
  CloudUpload,
  Delete,
  Edit3,
  FileText,
  FolderOpen,
  Navigation,
  Plus,
  RotateCcw,
  Settings,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  User,
  Wrench,
  X,
} from 'lucide-react';
import type { AdminMessageEntity, AppLanguage, TripEntity, UserProfile } from '../types/carHisab';
import { BENGALI_MONTHS, ENGLISH_MONTHS, formatTaka } from '../i18n/appStrings';
import { EditTripDialog } from '../components/EditTripDialog';
import { MonthlySummaryView } from '../components/MonthlySummaryView';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { AdminAuthorityInboxCard } from '../components/AdminAuthorityInboxCard';
import type { MonthlySummaryData } from '../types/carHisab';

interface DashboardScreenProps {
  language: AppLanguage;
  userProfile: UserProfile;
  allTrips: TripEntity[];
  selectedMonthOffset: number;
  monthlySummary: MonthlySummaryData;
  driveModeActive: boolean;
  onChangeMonthOffset: (delta: number) => void;
  onSelectMonthYear: (year: number, month: number) => void;
  onResetToCurrentMonth: () => void;
  onAddTripClick: () => void;
  onOpenLiveTraffic: () => void;
  onOpenSettings: () => void;
  onOpenBookings: () => void;
  onOpenVehicleDocs: () => void;
  onOpenMonthTrips: (year: number, month: number) => void;
  onUpdateTrip: (trip: TripEntity) => void;
  onSaveQuickProfile: (driverName: string, carNumber: string, carModel: string) => void;
  isAdminUser?: boolean;
  isCloudSynced?: boolean;
  adminMessages?: AdminMessageEntity[];
  unreadAdminMessagesCount?: number;
  onMarkAdminMessagesRead?: () => void;
  onReplyToAdmin?: (subject: string, body: string) => Promise<boolean>;
  onOpenAdminPanel?: () => void;
}

function evaluateCalcExpression(expr: string): number | null {
  try {
    const clean = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
    if (!clean.trim()) return null;
    const tokens: string[] = [];
    let current = '';
    for (const ch of clean) {
      if ((ch >= '0' && ch <= '9') || ch === '.') {
        current += ch;
      } else if (['+', '-', '*', '/', '%'].includes(ch)) {
        if (current) {
          tokens.push(current);
          current = '';
        }
        tokens.push(ch);
      }
    }
    if (current) tokens.push(current);
    if (tokens.length === 0) return null;

    const pass1: string[] = [];
    let i = 0;
    while (i < tokens.length) {
      const tok = tokens[i];
      if ((tok === '*' || tok === '/' || tok === '%') && pass1.length > 0 && i + 1 < tokens.length) {
        const left = Number(pass1.pop());
        const right = Number(tokens[i + 1]);
        if (!Number.isFinite(left) || !Number.isFinite(right)) return null;
        if (tok === '/' && right === 0) return null;
        const res = tok === '*' ? left * right : tok === '/' ? left / right : left * (right / 100);
        pass1.push(String(res));
        i += 2;
      } else {
        pass1.push(tok);
        i += 1;
      }
    }

    let total = Number(pass1[0]);
    if (!Number.isFinite(total)) return null;
    for (let j = 1; j + 1 < pass1.length; j += 2) {
      const op = pass1[j];
      const right = Number(pass1[j + 1]);
      if (!Number.isFinite(right)) return null;
      if (op === '+') total += right;
      else if (op === '-') total -= right;
    }
    return total;
  } catch {
    return null;
  }
}

export function DashboardScreen({
  language,
  userProfile,
  allTrips,
  selectedMonthOffset,
  monthlySummary,
  driveModeActive,
  onChangeMonthOffset,
  onSelectMonthYear,
  onResetToCurrentMonth,
  onAddTripClick,
  onOpenLiveTraffic,
  onOpenSettings,
  onOpenBookings,
  onOpenVehicleDocs,
  onOpenMonthTrips,
  onUpdateTrip,
  onSaveQuickProfile,
  isAdminUser = false,
  isCloudSynced = false,
  adminMessages = [],
  unreadAdminMessagesCount = 0,
  onMarkAdminMessagesRead,
  onReplyToAdmin,
  onOpenAdminPanel,
}: DashboardScreenProps) {
  const isBn = language === 'BANGLA';

  const [showServiceModal, setShowServiceModal] = useState(false);
  const [tripToEdit, setTripToEdit] = useState<TripEntity | null>(null);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [showCalculatorModal, setShowCalculatorModal] = useState(false);
  const [showQuickEditProfile, setShowQuickEditProfile] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);

  useEffect(() => {
    setAvatarLoadFailed(false);
  }, [userProfile.profileImageUri]);

  const [editDriver, setEditDriver] = useState(userProfile.driverName);
  const [editCarNum, setEditCarNum] = useState(userProfile.carNumber);
  const [editCarModel, setEditCarModel] = useState(userProfile.carModel);

  // Calculator state
  const [calcExpr, setCalcExpr] = useState('');
  const [calcResult, setCalcResult] = useState('0');
  const [calcDone, setCalcDone] = useState(false);

  const activeCal = useMemo(() => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() + selectedMonthOffset);
    return { year: d.getFullYear(), month: d.getMonth() };
  }, [selectedMonthOffset]);

  const activeMonthDisplayName = isBn
    ? `${BENGALI_MONTHS[activeCal.month]} ${activeCal.year}`
    : `${ENGLISH_MONTHS[activeCal.month]} ${activeCal.year}`;

  const activeMonthTrips = useMemo(() => {
    return allTrips.filter((t) => {
      const d = new Date(t.dateMillis);
      return d.getFullYear() === activeCal.year && d.getMonth() === activeCal.month;
    });
  }, [activeCal.month, activeCal.year, allTrips]);

  const totalRent = activeMonthTrips.reduce((s, t) => s + t.rent, 0);
  const totalTripExpense = activeMonthTrips.reduce((s, t) => s + t.gratuity, 0);
  const totalIncome = totalRent - totalTripExpense;
  const totalMaintenance = activeMonthTrips.reduce((s, t) => s + t.maintenanceCost, 0);
  const netProfit = totalIncome - totalMaintenance;
  const maintenanceTrips = activeMonthTrips.filter((t) => t.maintenanceCost > 0);
  const isProfitable = netProfit >= 0;

  // Calendar modal state
  const [pickerYear, setPickerYear] = useState(activeCal.year);
  const [pickerMonth, setPickerMonth] = useState(activeCal.month);

  const pickerTrips = useMemo(() => {
    return allTrips.filter((t) => {
      const d = new Date(t.dateMillis);
      return d.getFullYear() === pickerYear && d.getMonth() === pickerMonth;
    });
  }, [allTrips, pickerMonth, pickerYear]);

  const handleCalcInput = (key: string) => {
    const ops = ['+', '−', '×', '÷', '%'];
    if (key === 'C') {
      setCalcExpr('');
      setCalcResult('0');
      setCalcDone(false);
      return;
    }
    if (key === '⌫') {
      const next = calcExpr.slice(0, -1);
      setCalcExpr(next);
      const preview = evaluateCalcExpression(next);
      setCalcResult(preview !== null ? String(Math.round(preview * 100) / 100) : next || '0');
      setCalcDone(false);
      return;
    }
    if (key === '=') {
      const res = evaluateCalcExpression(calcExpr);
      if (res !== null) {
        const formatted = String(Math.round(res * 100) / 100);
        setCalcResult(formatted);
        setCalcExpr(formatted);
        setCalcDone(true);
      }
      return;
    }

    let nextExpr = calcExpr;
    if (calcDone && !ops.includes(key)) {
      nextExpr = key;
      setCalcDone(false);
    } else {
      setCalcDone(false);
      if (ops.includes(key) && nextExpr.length > 0 && ops.includes(nextExpr.slice(-1))) {
        nextExpr = nextExpr.slice(0, -1) + key;
      } else {
        nextExpr += key;
      }
    }
    setCalcExpr(nextExpr);
    const preview = evaluateCalcExpression(nextExpr);
    if (preview !== null) {
      setCalcResult(String(Math.round(preview * 100) / 100));
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 pb-24 pt-4">
      {/* Header Profile Card */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs dark:border-neutral-800 dark:bg-neutral-950">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-black bg-neutral-100 dark:border-white dark:bg-neutral-900">
              {userProfile.profileImageUri && !avatarLoadFailed ? (
                <img
                  src={userProfile.profileImageUri}
                  alt={userProfile.driverName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarLoadFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <User className="h-6 w-6" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="truncate text-base font-extrabold">
                  {userProfile.driverName || (isBn ? 'ড্রাইভার' : 'Driver')}
                </h1>
                <button
                  type="button"
                  onClick={() => {
                    setEditDriver(userProfile.driverName);
                    setEditCarNum(userProfile.carNumber);
                    setEditCarModel(userProfile.carModel);
                    setShowQuickEditProfile(true);
                  }}
                  title={isBn ? 'প্রোফাইল এডিট' : 'Edit Profile'}
                  className="rounded-md p-1 text-neutral-500 hover:bg-neutral-100 hover:text-black dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-white"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-400">
                <Car className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {userProfile.carNumber || userProfile.carName || (isBn ? 'গাড়ির নম্বর দিন' : 'Set Vehicle Plate')}
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {isAdminUser && onOpenAdminPanel && (
              <button
                type="button"
                onClick={onOpenAdminPanel}
                className="flex h-10 items-center gap-1.5 rounded-xl bg-black px-3 text-xs font-extrabold text-white transition hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>{isBn ? 'এডমিন' : 'Admin'}</span>
              </button>
            )}
            <PWAInstallButton language={language} variant="compact" />
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Settings"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50 hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:bg-neutral-800"
            >
              <Settings className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Month Navigator */}
        <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-1.5 dark:border-neutral-800 dark:bg-neutral-900">
          <button
            type="button"
            onClick={() => onChangeMonthOffset(-1)}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 dark:border-neutral-700 dark:bg-black dark:hover:bg-neutral-800"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setPickerYear(activeCal.year);
              setPickerMonth(activeCal.month);
              setShowCalendarModal(true);
            }}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg py-1.5 text-sm font-extrabold hover:bg-neutral-200/60 dark:hover:bg-neutral-800"
          >
            <Calendar className="h-4 w-4" />
            <span>{activeMonthDisplayName}</span>
          </button>

          <div className="flex items-center gap-1">
            {selectedMonthOffset !== 0 && (
              <button
                type="button"
                onClick={onResetToCurrentMonth}
                title={isBn ? 'চলতি মাসে ফিরুন' : 'Current Month'}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 dark:border-neutral-700 dark:bg-black dark:hover:bg-neutral-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onChangeMonthOffset(1)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 dark:border-neutral-700 dark:bg-black dark:hover:bg-neutral-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Admin Authority Messages Inbox & Reply Card */}
      <AdminAuthorityInboxCard
        language={language}
        isCloudSynced={isCloudSynced}
        messages={adminMessages}
        unreadCount={unreadAdminMessagesCount}
        onMarkRead={() => {
          onMarkAdminMessagesRead?.();
        }}
        onReply={async (subject, body) => {
          if (!onReplyToAdmin) return false;
          return onReplyToAdmin(subject, body);
        }}
        onOpenSettings={onOpenSettings}
      />

      {/* Backup Reminder Banner */}
      <button
        type="button"
        onClick={onOpenSettings}
        className="flex w-full items-center justify-between gap-3 rounded-2xl border border-neutral-300 bg-neutral-100 px-4 py-3 text-left transition hover:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:hover:border-white/50"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-black text-white dark:bg-white dark:text-black">
            <CloudUpload className="h-4 w-4" />
          </div>
          <div>
            <div className="text-xs font-extrabold">
              {isBn ? 'হিসাব সুরক্ষিত রাখুন (ব্যাকআপ)' : 'Keep your data backed up'}
            </div>
            <div className="text-[11px] text-neutral-600 dark:text-neutral-400">
              {isBn
                ? 'ডাটা ব্যাকআপ নিতে বা রিস্টোর করতে সেটিংস-এ যান'
                : 'Open Settings to export or restore backups anytime'}
            </div>
          </div>
        </div>
        <ArrowUpRight className="h-4 w-4 shrink-0" />
      </button>

      {/* 4 Core KPI Metric Cards */}
      <div className="grid grid-cols-2 gap-3">
        {/* Card 1: Monthly Income */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
          <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
            <span>{isBn ? 'চলতি মাসের ইনকাম' : 'Monthly Income'}</span>
            <TrendingUp className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-extrabold tracking-tight tabular-nums">
            {formatTaka(totalIncome)}
          </div>
          <div className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
            {isBn
              ? `ভাড়া ${formatTaka(totalRent)} − খরচ ${formatTaka(totalTripExpense)}`
              : `Rent ${formatTaka(totalRent)} − Exp ${formatTaka(totalTripExpense)}`}
          </div>
        </div>

        {/* Card 2: Maintenance Cost (Clickable -> Service History Modal) */}
        <button
          type="button"
          onClick={() => setShowServiceModal(true)}
          className="rounded-2xl border border-neutral-200 bg-white p-4 text-left transition hover:border-black dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-white/60"
        >
          <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
            <span>{isBn ? 'মেইনটেনেন্স খরচ' : 'Maintenance'}</span>
            <Wrench className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-extrabold tracking-tight tabular-nums">
            {formatTaka(totalMaintenance)}
          </div>
          <div className="mt-1 flex items-center gap-1 text-[11px] font-semibold underline underline-offset-2">
            <span>
              {isBn
                ? `${maintenanceTrips.length}টি সার্ভিস (তালিকা দেখুন)`
                : `${maintenanceTrips.length} services (View)`}
            </span>
          </div>
        </button>

        {/* Card 3: Net Profit */}
        <div className="rounded-2xl border-2 border-black bg-neutral-50 p-4 dark:border-white dark:bg-neutral-900">
          <div className="flex items-center justify-between text-xs font-bold">
            <span>{isBn ? 'চলতি মাসের প্রফিট' : 'Month Profit'}</span>
            {isProfitable ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
          </div>
          <div className="mt-2 text-2xl font-black tracking-tight tabular-nums">
            {isProfitable ? `+${formatTaka(netProfit)}` : formatTaka(netProfit)}
          </div>
          <div className="mt-1 text-[11px] text-neutral-600 dark:text-neutral-400">
            {isProfitable
              ? isBn
                ? 'লাভজনক মাস'
                : 'Profitable month'
              : isBn
                ? 'খরচ বেশি হয়েছে'
                : 'Net deficit'}
          </div>
        </div>

        {/* Card 4: Month Trips (Clickable -> All Trips Month Folder) */}
        <button
          type="button"
          onClick={() => onOpenMonthTrips(activeCal.year, activeCal.month)}
          className="rounded-2xl border border-neutral-200 bg-white p-4 text-left transition hover:border-black dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-white/60"
        >
          <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
            <span>{isBn ? 'চলতি মাসের ট্রিপ' : 'Month Trips'}</span>
            <FolderOpen className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-extrabold tracking-tight tabular-nums">
            {activeMonthTrips.length} {isBn ? 'টি' : ''}
          </div>
          <div className="mt-1 text-[11px] font-semibold underline underline-offset-2">
            {isBn ? 'ফোল্ডারে দেখুন →' : 'Open folder →'}
          </div>
        </button>
      </div>

      {/* 50 km Live Traffic & Drive Mode Quick Launch */}
      <button
        type="button"
        onClick={onOpenLiveTraffic}
        className={`flex min-h-[56px] w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition ${
          driveModeActive
            ? 'border-emerald-500 bg-emerald-50/70 hover:bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-950/30 dark:hover:bg-emerald-950/50'
            : 'border-neutral-200 bg-white hover:border-black dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-white/60'
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
              driveModeActive
                ? 'bg-emerald-600 text-white'
                : 'bg-black text-white dark:bg-white dark:text-black'
            }`}
          >
            <Navigation className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-extrabold">
                {isBn ? 'লাইভ ট্রাফিক ও ড্রাইভ মোড' : 'Live Traffic & Drive Mode'}
              </span>
            </div>
            <p className="truncate text-xs text-neutral-600 dark:text-neutral-400">
              {driveModeActive
                ? isBn
                  ? 'ড্রাইভ মোড চালু — ভয়েস পরামর্শ ও অ্যালার্ট সক্রিয়'
                  : 'Drive Mode ON — voice escape advice & alerts active'
                : isBn
                  ? 'কোন লেনে জ্যাম কম/বেশি, ম্যাপ ও ভয়েস পরামর্শ দেখুন'
                  : 'Check low vs heavy traffic lanes, map & voice escape advice'}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 text-xs font-extrabold">
          <span
            className={
              driveModeActive ? 'text-emerald-700 dark:text-emerald-400' : 'text-black dark:text-white'
            }
          >
            {driveModeActive ? (isBn ? 'চালু' : 'LIVE') : isBn ? 'খুলুন' : 'Open'}
          </span>
          <ArrowUpRight className="h-4 w-4" />
        </div>
      </button>

      {/* Quick Tools Row: Calculator, Bookings, Vehicle Docs */}
      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => setShowCalculatorModal(true)}
          className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-neutral-200 bg-white p-3.5 text-center transition hover:border-black dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-white/60"
        >
          <Calculator className="h-5 w-5" />
          <span className="text-xs font-bold">{isBn ? 'ক্যালকুলেটর' : 'Calculator'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenBookings}
          className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-neutral-200 bg-white p-3.5 text-center transition hover:border-black dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-white/60"
        >
          <CalendarDays className="h-5 w-5" />
          <span className="text-xs font-bold">{isBn ? 'অগ্রিম বুকিং' : 'Bookings'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenVehicleDocs}
          className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-neutral-200 bg-white p-3.5 text-center transition hover:border-black dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-white/60"
        >
          <FileText className="h-5 w-5" />
          <span className="text-xs font-bold">{isBn ? 'কাগজ ও মবিল' : 'Docs & Mobil'}</span>
        </button>
      </div>

      {/* Expandable Monthly Analytics */}
      <div>
        <button
          type="button"
          onClick={() => setShowAnalytics((v) => !v)}
          className="flex w-full items-center justify-between rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-xs font-bold dark:border-neutral-800 dark:bg-neutral-950"
        >
          <span>
            {isBn ? 'মাসিক চার্ট ও বিশ্লেষণ দেখুন' : 'View Monthly Visual Analytics & Charts'}
          </span>
          <span>{showAnalytics ? '▲' : '▼'}</span>
        </button>
        {showAnalytics && (
          <div className="mt-3">
            <MonthlySummaryView summary={monthlySummary} language={language} />
          </div>
        )}
      </div>

      {/* Prominent Add New Trip CTA */}
      <button
        type="button"
        onClick={onAddTripClick}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-black py-4 text-sm font-extrabold text-white shadow-sm transition hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
      >
        <Plus className="h-5 w-5" />
        <span>{isBn ? '+ নতুন ট্রিপ যোগ করুন' : 'Add New Trip'}</span>
      </button>

      {/* Service History Modal */}
      {showServiceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl border border-neutral-300 bg-white p-5 text-black dark:border-neutral-800 dark:bg-neutral-950 dark:text-white">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3 dark:border-neutral-800">
              <div className="flex items-center gap-2">
                <Wrench className="h-5 w-5" />
                <h2 className="text-base font-bold">
                  {isBn ? 'সার্ভিসিং ও মেইনটেনেন্স তালিকা' : 'Maintenance History'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowServiceModal(false)}
                className="rounded-lg p-1 hover:bg-neutral-100 dark:hover:bg-neutral-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              {maintenanceTrips.length === 0 ? (
                <p className="py-8 text-center text-xs text-neutral-500">
                  {isBn ? 'এই মাসে কোনো সার্ভিসিং খরচ নেই' : 'No maintenance records this month'}
                </p>
              ) : (
                maintenanceTrips.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between rounded-xl border border-neutral-200 p-3 dark:border-neutral-800"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold">{t.place}</div>
                      <div className="text-[11px] text-neutral-500">
                        {t.dateString} {t.description ? `• ${t.description}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold tabular-nums">
                        {formatTaka(t.maintenanceCost)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setTripToEdit(t)}
                        className="rounded-lg border border-neutral-300 p-1.5 hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Calendar / Month Selector Modal */}
      {showCalendarModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-neutral-300 bg-white p-5 text-black dark:border-neutral-800 dark:bg-neutral-950 dark:text-white">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3 dark:border-neutral-800">
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                <h2 className="text-base font-bold">
                  {isBn ? 'মাস ও বছর নির্বাচন করুন' : 'Select Month & Year'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowCalendarModal(false)}
                className="rounded-lg p-1 hover:bg-neutral-100 dark:hover:bg-neutral-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setPickerYear((y) => y - 1)}
                className="rounded-lg border border-neutral-300 p-2 dark:border-neutral-700"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-base font-extrabold tabular-nums">{pickerYear}</span>
              <button
                type="button"
                onClick={() => setPickerYear((y) => y + 1)}
                className="rounded-lg border border-neutral-300 p-2 dark:border-neutral-700"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              {ENGLISH_MONTHS.map((mName, idx) => {
                const label = isBn ? BENGALI_MONTHS[idx] : mName.slice(0, 3);
                const selected = pickerMonth === idx;
                return (
                  <button
                    key={mName}
                    type="button"
                    onClick={() => setPickerMonth(idx)}
                    className={`rounded-xl border py-2 text-xs font-bold transition ${
                      selected
                        ? 'border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                        : 'border-neutral-200 hover:border-neutral-400 dark:border-neutral-800'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-center dark:border-neutral-800 dark:bg-neutral-900">
              <div>
                <div className="text-[10px] text-neutral-500">{isBn ? 'ট্রিপ' : 'Trips'}</div>
                <div className="text-sm font-extrabold tabular-nums">{pickerTrips.length}</div>
              </div>
              <div>
                <div className="text-[10px] text-neutral-500">{isBn ? 'আয়' : 'Income'}</div>
                <div className="text-sm font-extrabold tabular-nums">
                  {formatTaka(pickerTrips.reduce((s, t) => s + t.income, 0))}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-neutral-500">{isBn ? 'প্রফিট' : 'Profit'}</div>
                <div className="text-sm font-extrabold tabular-nums">
                  {formatTaka(pickerTrips.reduce((s, t) => s + t.profit, 0))}
                </div>
              </div>
            </div>

            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowCalendarModal(false);
                  onOpenMonthTrips(pickerYear, pickerMonth);
                }}
                className="flex-1 rounded-xl border border-neutral-300 py-2.5 text-xs font-bold dark:border-neutral-700"
              >
                {isBn ? 'ট্রিপ ফোল্ডার' : 'Trip Folder'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectMonthYear(pickerYear, pickerMonth);
                  setShowCalendarModal(false);
                }}
                className="flex-1 rounded-xl bg-black py-2.5 text-xs font-bold text-white dark:bg-white dark:text-black"
              >
                {isBn ? 'ড্যাশবোর্ডে দেখুন' : 'Set Dashboard'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Calculator Modal */}
      {showCalculatorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xs rounded-2xl border border-neutral-300 bg-white p-4 text-black shadow-2xl dark:border-neutral-800 dark:bg-neutral-950 dark:text-white">
            <div className="flex items-center justify-between pb-3">
              <div className="flex items-center gap-2">
                <Calculator className="h-4 w-4" />
                <h2 className="text-sm font-extrabold">{isBn ? 'ক্যালকুলেটর' : 'Calculator'}</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowCalculatorModal(false)}
                className="rounded-lg p-1 hover:bg-neutral-100 dark:hover:bg-neutral-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-3 rounded-xl border border-neutral-300 bg-neutral-100 px-3 py-2.5 text-right dark:border-neutral-800 dark:bg-black">
              <div className="truncate text-xs text-neutral-500 tabular-nums">{calcExpr || '0'}</div>
              <div className="mt-1 truncate text-2xl font-black tabular-nums">৳ {calcResult}</div>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {[
                ['C', '%', '÷', '⌫'],
                ['7', '8', '9', '×'],
                ['4', '5', '6', '−'],
                ['1', '2', '3', '+'],
                ['00', '0', '.', '='],
              ]
                .flat()
                .map((key) => {
                  const isEq = key === '=';
                  const isOp = ['÷', '×', '−', '+', '%', 'C', '⌫'].includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleCalcInput(key)}
                      className={`flex h-11 items-center justify-center rounded-xl text-sm font-bold transition ${
                        isEq
                          ? 'bg-black text-white dark:bg-white dark:text-black'
                          : isOp
                            ? 'border border-neutral-300 bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900'
                            : 'border border-neutral-200 bg-white hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:bg-neutral-900'
                      }`}
                    >
                      {key === '⌫' ? <Delete className="h-4 w-4" /> : key}
                    </button>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* Quick Edit Profile Modal */}
      {showQuickEditProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-neutral-300 bg-white p-5 text-black dark:border-neutral-800 dark:bg-neutral-950 dark:text-white">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3 dark:border-neutral-800">
              <h2 className="text-sm font-bold">
                {isBn ? 'দ্রুত প্রোফাইল আপডেট' : 'Quick Profile Update'}
              </h2>
              <button
                type="button"
                onClick={() => setShowQuickEditProfile(false)}
                className="rounded-lg p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  {isBn ? 'ড্রাইভারের নাম' : 'Driver Name'}
                </label>
                <input
                  type="text"
                  value={editDriver}
                  onChange={(e) => setEditDriver(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  {isBn ? 'গাড়ির নম্বর প্লেট' : 'License Plate'}
                </label>
                <input
                  type="text"
                  value={editCarNum}
                  onChange={(e) => setEditCarNum(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  {isBn ? 'গাড়ির মডেল' : 'Car Model'}
                </label>
                <input
                  type="text"
                  value={editCarModel}
                  onChange={(e) => setEditCarModel(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  onSaveQuickProfile(editDriver.trim(), editCarNum.trim(), editCarModel.trim());
                  setShowQuickEditProfile(false);
                }}
                className="w-full rounded-xl bg-black py-2.5 text-sm font-bold text-white dark:bg-white dark:text-black"
              >
                {isBn ? 'সংরক্ষণ করুন' : 'Save'}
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
    </div>
  );
}
