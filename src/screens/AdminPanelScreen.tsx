import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Edit3,
  FileText,
  Mail,
  MessageSquare,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  Car,
} from 'lucide-react';
import type {
  AdminMessageEntity,
  AdminUserBundle,
  AdminUserRecord,
  AppLanguage,
  AppThemeMode,
  BookingEntity,
  MobilServiceInfo,
  PaymentRequestEntity,
  PaymentRequestStatus,
  TripEntity,
  UserProfile,
  VehicleDocuments,
} from '../types/carHisab';
import { formatDateTimeReadable, formatTaka } from '../i18n/appStrings';
import { ADMIN_EMAIL, adminFirestore } from '../services/adminFirestore';
import {
  AdminBookingFormModal,
  AdminConfirmModal,
  AdminCreateUserModal,
  AdminPaymentReviewModal,
  AdminTripFormModal,
} from '../components/AdminSubModals';
import { parseDateStringToMillis } from '../hooks/useCarHisabStore';

interface AdminPanelScreenProps {
  language: AppLanguage;
  adminEmail: string;
  onBack: () => void;
  onToast: (msg: string) => void;
}

type AdminSection = 'USERS' | 'PAYMENTS' | 'MESSAGES';
type UserInspectorTab = 'PROFILE' | 'TRIPS' | 'BOOKINGS' | 'DOCS_MOBIL' | 'PAYMENTS' | 'MESSAGES';

const EMPTY_DOCS: VehicleDocuments = {
  taxTokenExpiryMillis: 0,
  taxTokenNumber: '',
  fitnessExpiryMillis: 0,
  fitnessNumber: '',
  routePermitExpiryMillis: 0,
  routePermitNumber: '',
  insuranceExpiryMillis: 0,
  insuranceNumber: '',
  drivingLicenseExpiryMillis: 0,
  drivingLicenseNumber: '',
};

const EMPTY_MOBIL: MobilServiceInfo = {
  currentOdometerKm: 0,
  lastMobilChangeKm: 0,
  mobilChangeIntervalKm: 2500,
  lastMobilChangeDateMillis: 0,
  mobilBrandGrade: '',
  lastBrakeCheckKm: 0,
  lastAirFilterKm: 0,
  lastGearOilKm: 0,
  generalNotes: '',
};

function toDateInput(ms: number): string {
  if (!ms || ms <= 0) return '';
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function isPlanCurrentlyActive(profile: UserProfile): boolean {
  return profile.isFreeTrialActive && profile.subscriptionExpiryMillis > Date.now();
}

export function AdminPanelScreen({
  language,
  adminEmail,
  onBack,
  onToast,
}: AdminPanelScreenProps) {
  const isBn = language === 'BANGLA';

  const [section, setSection] = useState<AdminSection>('USERS');
  const [inspectorTab, setInspectorTab] = useState<UserInspectorTab>('PROFILE');

  const [loadingGlobal, setLoadingGlobal] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [allPayments, setAllPayments] = useState<PaymentRequestEntity[]>([]);
  const [allMessages, setAllMessages] = useState<AdminMessageEntity[]>([]);

  // Users Directory Filter
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<'ALL' | 'ACTIVE' | 'EXPIRED'>('ALL');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);

  // Selected User Bundle
  const [loadingBundle, setLoadingBundle] = useState(false);
  const [bundle, setBundle] = useState<AdminUserBundle | null>(null);

  // Editable Profile & Plan state for selected user
  const [editProfile, setEditProfile] = useState<UserProfile | null>(null);
  const [editLang, setEditLang] = useState<AppLanguage>('BANGLA');
  const [editTheme, setEditTheme] = useState<AppThemeMode>('DARK');
  const [savingProfile, setSavingProfile] = useState(false);

  // Editable Docs & Mobil state for selected user
  const [editDocs, setEditDocs] = useState<VehicleDocuments>(EMPTY_DOCS);
  const [editMobil, setEditMobil] = useState<MobilServiceInfo>(EMPTY_MOBIL);
  const [savingDocsMobil, setSavingDocsMobil] = useState(false);

  // Direct Message Composer (in User Inspector)
  const [directSubject, setDirectSubject] = useState('');
  const [directBody, setDirectBody] = useState('');
  const [sendingDirect, setSendingDirect] = useState(false);
  const [editingMsg, setEditingMsg] = useState<AdminMessageEntity | null>(null);
  const [editMsgSubject, setEditMsgSubject] = useState('');
  const [editMsgBody, setEditMsgBody] = useState('');

  // Add Payment inline state for User Inspector
  const [showAddPayForm, setShowAddPayForm] = useState(false);
  const [newPayTrx, setNewPayTrx] = useState('');
  const [newPayPlan, setNewPayPlan] = useState('১ মাসের রেগুলার প্ল্যান (৳১০০)');
  const [newPayStatus, setNewPayStatus] = useState<PaymentRequestStatus>('APPROVED');
  const [newPayNote, setNewPayNote] = useState('');

  // Global Payments Filter
  const [payFilter, setPayFilter] = useState<'ALL' | PaymentRequestStatus>('ALL');
  const [paySearch, setPaySearch] = useState('');

  // Broadcast Composer (in Messages Section)
  const [broadcastTarget, setBroadcastTarget] = useState<'ALL' | 'ACTIVE' | 'EXPIRED'>('ALL');
  const [broadcastSubject, setBroadcastSubject] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);

  // Modals
  const [showCreateUserModal, setShowCreateUserModal] = useState(false);
  const [tripModalState, setTripModalState] = useState<{ open: boolean; trip: TripEntity | null }>({
    open: false,
    trip: null,
  });
  const [bookingModalState, setBookingModalState] = useState<{
    open: boolean;
    booking: BookingEntity | null;
  }>({ open: false, booking: null });
  const [reviewPayment, setReviewPayment] = useState<PaymentRequestEntity | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  const userMap = useMemo(() => {
    const map = new Map<string, AdminUserRecord>();
    for (const u of users) map.set(u.uid, u);
    return map;
  }, [users]);

  const loadGlobalData = useCallback(async () => {
    setLoadingGlobal(true);
    setLoadError(null);
    try {
      const [uList, pList, mList] = await Promise.all([
        adminFirestore.fetchAllUsers(150),
        adminFirestore.fetchAllPaymentRequests(150),
        adminFirestore.fetchAllMessages(200),
      ]);
      setUsers(uList);
      setAllPayments(pList);
      setAllMessages(mList);
      setSelectedUid((prev) => (prev && uList.some((u) => u.uid === prev) ? prev : uList[0]?.uid ?? null));
    } catch (err) {
      console.error(err);
      setLoadError(
        isBn
          ? 'ফায়ারস্টোর থেকে এডমিন তথ্য লোড করা যায়নি। mdmahfuj0987@gmail.com দিয়ে Google লগইন নিশ্চিত করুন।'
          : 'Failed to load admin data from Firestore. Ensure verified Google login as mdmahfuj0987@gmail.com.',
      );
    } finally {
      setLoadingGlobal(false);
    }
  }, [isBn]);

  useEffect(() => {
    void loadGlobalData();
  }, [loadGlobalData]);

  const loadSelectedBundle = useCallback(async (uid: string) => {
    setLoadingBundle(true);
    try {
      const loaded = await adminFirestore.loadAdminUserBundle(uid);
      setBundle(loaded);
      setEditProfile(loaded.user.profile);
      setEditLang(loaded.user.language);
      setEditTheme(loaded.user.themeMode);
      setEditDocs(loaded.documents ?? EMPTY_DOCS);
      setEditMobil(loaded.mobilService ?? EMPTY_MOBIL);
    } catch (err) {
      console.error(err);
      onToast(isBn ? 'ইউজারের তথ্য লোড হয়নি' : 'Failed to load user records');
    } finally {
      setLoadingBundle(false);
    }
  }, [isBn, onToast]);

  useEffect(() => {
    if (!selectedUid) {
      setBundle(null);
      setEditProfile(null);
      return;
    }
    void loadSelectedBundle(selectedUid);
  }, [loadSelectedBundle, selectedUid]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      const active = isPlanCurrentlyActive(u.profile);
      if (userFilter === 'ACTIVE' && !active) return false;
      if (userFilter === 'EXPIRED' && active) return false;
      if (!q) return true;
      return (
        u.profile.driverName.toLowerCase().includes(q) ||
        u.profile.driverEmail.toLowerCase().includes(q) ||
        u.profile.driverPhone.toLowerCase().includes(q) ||
        u.profile.carNumber.toLowerCase().includes(q) ||
        u.profile.carName.toLowerCase().includes(q) ||
        u.profile.userUniqueKey.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });
  }, [userFilter, userSearch, users]);

  const filteredPayments = useMemo(() => {
    const q = paySearch.trim().toLowerCase();
    return allPayments.filter((p) => {
      if (payFilter !== 'ALL' && p.status !== payFilter) return false;
      if (!q) return true;
      const owner = userMap.get(p.ownerId);
      return (
        p.trxId.toLowerCase().includes(q) ||
        p.userUniqueKey.toLowerCase().includes(q) ||
        p.planName.toLowerCase().includes(q) ||
        (owner?.profile.driverName.toLowerCase().includes(q) ?? false) ||
        (owner?.profile.driverEmail.toLowerCase().includes(q) ?? false)
      );
    });
  }, [allPayments, payFilter, paySearch, userMap]);

  const conversationThreads = useMemo(() => {
    const grouped = new Map<
      string,
      {
        uid: string;
        latest: AdminMessageEntity;
        unreadReplies: number;
        totalCount: number;
      }
    >();
    for (const msg of allMessages) {
      const cur = grouped.get(msg.ownerId);
      const isUnreadReply = msg.senderRole === 'USER' && !msg.isReadByAdmin ? 1 : 0;
      if (!cur) {
        grouped.set(msg.ownerId, {
          uid: msg.ownerId,
          latest: msg,
          unreadReplies: isUnreadReply,
          totalCount: 1,
        });
      } else {
        if (msg.createdAtMillis > cur.latest.createdAtMillis) cur.latest = msg;
        cur.unreadReplies += isUnreadReply;
        cur.totalCount += 1;
      }
    }
    return Array.from(grouped.values()).sort((a, b) => {
      if (b.unreadReplies !== a.unreadReplies) return b.unreadReplies - a.unreadReplies;
      return b.latest.createdAtMillis - a.latest.createdAtMillis;
    });
  }, [allMessages]);

  const kpis = useMemo(() => {
    const activeUsers = users.filter((u) => isPlanCurrentlyActive(u.profile)).length;
    const pendingPays = allPayments.filter((p) => p.status === 'PENDING').length;
    const unreadReplies = allMessages.filter((m) => m.senderRole === 'USER' && !m.isReadByAdmin).length;
    return {
      totalUsers: users.length,
      activeUsers,
      pendingPays,
      totalPays: allPayments.length,
      unreadReplies,
      totalMessages: allMessages.length,
    };
  }, [allMessages, allPayments, users]);

  // Action Handlers
  const handleSaveProfileAndPlan = async () => {
    if (!selectedUid || !editProfile) return;
    setSavingProfile(true);
    try {
      await adminFirestore.adminUpdateUserProfileAndPlan(selectedUid, editProfile, editLang, editTheme);
      onToast(isBn ? 'ইউজারের প্রোফাইল ও প্ল্যান আপডেট হয়েছে!' : 'User profile & plan updated!');
      await Promise.all([loadGlobalData(), loadSelectedBundle(selectedUid)]);
    } catch (err) {
      console.error(err);
      onToast(isBn ? 'আপডেট ব্যর্থ হয়েছে' : 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveDocsAndMobil = async () => {
    if (!selectedUid) return;
    setSavingDocsMobil(true);
    try {
      await Promise.all([
        adminFirestore.adminSaveVehicleDocuments(selectedUid, editDocs),
        adminFirestore.adminSaveMobilService(selectedUid, editMobil),
      ]);
      onToast(isBn ? 'গাড়ির কাগজপত্র ও মবিল তথ্য সেভ হয়েছে!' : 'Docs & Mobil service saved!');
      await loadSelectedBundle(selectedUid);
    } catch (err) {
      console.error(err);
      onToast(isBn ? 'সেভ ব্যর্থ হয়েছে' : 'Failed to save docs & service');
    } finally {
      setSavingDocsMobil(false);
    }
  };

  const handleSendDirectMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUid || !directBody.trim()) return;
    setSendingDirect(true);
    try {
      await adminFirestore.sendAdminAuthorityMessage({
        uid: selectedUid,
        subject: directSubject.trim() || (isBn ? 'Admin Authority নোটিশ' : 'Admin Authority Notice'),
        body: directBody.trim(),
        adminEmail: adminEmail || ADMIN_EMAIL,
      });
      setDirectSubject('');
      setDirectBody('');
      onToast(isBn ? 'Admin Authority বার্তা পাঠানো হয়েছে!' : 'Message sent as Admin Authority!');
      await Promise.all([loadGlobalData(), loadSelectedBundle(selectedUid)]);
    } catch (err) {
      console.error(err);
      onToast(isBn ? 'বার্তা পাঠানো যায়নি' : 'Failed to send message');
    } finally {
      setSendingDirect(false);
    }
  };

  const handleBroadcastSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastBody.trim()) return;
    const targets = users
      .filter((u) => {
        if (broadcastTarget === 'ACTIVE') return isPlanCurrentlyActive(u.profile);
        if (broadcastTarget === 'EXPIRED') return !isPlanCurrentlyActive(u.profile);
        return true;
      })
      .map((u) => u.uid);

    if (targets.length === 0) {
      onToast(isBn ? 'পাঠানোর মতো কোনো ইউজার নেই' : 'No matching users to message');
      return;
    }

    setSendingBroadcast(true);
    try {
      const count = await adminFirestore.broadcastAdminAuthorityMessage({
        uids: targets,
        subject:
          broadcastSubject.trim() || (isBn ? 'Admin Authority ঘোষণা' : 'Admin Authority Announcement'),
        body: broadcastBody.trim(),
        adminEmail: adminEmail || ADMIN_EMAIL,
      });
      setBroadcastSubject('');
      setBroadcastBody('');
      onToast(
        isBn
          ? `${count} জন ইউজারের ড্যাশবোর্ডে বার্তা পাঠানো হয়েছে!`
          : `Broadcast sent to ${count} user Dashboards!`,
      );
      await loadGlobalData();
      if (selectedUid) await loadSelectedBundle(selectedUid);
    } catch (err) {
      console.error(err);
      onToast(isBn ? 'ব্রডকাস্ট ব্যর্থ হয়েছে' : 'Broadcast failed');
    } finally {
      setSendingBroadcast(false);
    }
  };

  const statusTextClass = (st: PaymentRequestStatus) => {
    if (st === 'APPROVED') return 'text-emerald-600 dark:text-emerald-400';
    if (st === 'REJECTED') return 'text-red-600 dark:text-red-400';
    return 'text-amber-600 dark:text-amber-400';
  };

  return (
    <div className="mx-auto max-w-7xl space-y-4 px-4 pb-24 pt-4">
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4 dark:border-neutral-800">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-neutral-200 bg-white hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:bg-neutral-900"
            aria-label="Back to Dashboard"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5" />
              <h1 className="text-lg font-extrabold tracking-tight">
                {isBn ? 'এডমিন কন্ট্রোল প্যানেল' : 'Admin Control Panel'}
              </h1>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              <span>{adminEmail || ADMIN_EMAIL}</span>
              <span aria-hidden="true"> · </span>
              <span>{isBn ? 'ভেরিফায়েড এডমিন অথরিটি' : 'Verified Admin Authority'}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCreateUserModal(true)}
            className="flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-xs font-bold hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:hover:bg-neutral-900"
          >
            <UserPlus className="h-4 w-4" />
            <span>{isBn ? 'নতুন ইউজার' : 'Add User'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              void loadGlobalData();
              if (selectedUid) void loadSelectedBundle(selectedUid);
            }}
            disabled={loadingGlobal}
            className="flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-black px-3.5 py-2 text-xs font-bold text-white hover:bg-neutral-800 disabled:opacity-60 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
          >
            <RefreshCw className={`h-4 w-4 ${loadingGlobal ? 'animate-spin' : ''}`} />
            <span>{isBn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>
      </header>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setSection('USERS')}
          className="rounded-2xl border border-neutral-200 bg-white p-4 text-left transition hover:border-black dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-white/50"
        >
          <div className="flex items-center justify-between text-xs text-neutral-500">
            <span>{isBn ? 'মোট ইউজার' : 'Registered Users'}</span>
            <Users className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-extrabold tabular-nums">{kpis.totalUsers}</div>
          <div className="mt-1 text-[11px] text-neutral-500 tabular-nums">
            {kpis.activeUsers} {isBn ? 'সক্রিয় প্ল্যান' : 'active plans'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSection('PAYMENTS')}
          className="rounded-2xl border border-neutral-200 bg-white p-4 text-left transition hover:border-black dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-white/50"
        >
          <div className="flex items-center justify-between text-xs text-neutral-500">
            <span>{isBn ? 'পেন্ডিং পেমেন্ট' : 'Pending TrxID'}</span>
            <CreditCard className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-extrabold tabular-nums">{kpis.pendingPays}</div>
          <div className="mt-1 text-[11px] text-neutral-500 tabular-nums">
            {kpis.totalPays} {isBn ? 'মোট রিকোয়েস্ট' : 'total requests'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSection('MESSAGES')}
          className="rounded-2xl border border-neutral-200 bg-white p-4 text-left transition hover:border-black dark:border-neutral-800 dark:bg-neutral-950 dark:hover:border-white/50"
        >
          <div className="flex items-center justify-between text-xs text-neutral-500">
            <span>{isBn ? 'অপঠিত রিপ্লাই' : 'Unread Replies'}</span>
            <MessageSquare className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-extrabold tabular-nums">{kpis.unreadReplies}</div>
          <div className="mt-1 text-[11px] text-neutral-500 tabular-nums">
            {kpis.totalMessages} {isBn ? 'মোট মেসেজ' : 'total messages'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSection('MESSAGES')}
          className="rounded-2xl border border-black bg-neutral-50 p-4 text-left transition hover:bg-neutral-100 dark:border-white/40 dark:bg-neutral-900 dark:hover:bg-neutral-800"
        >
          <div className="flex items-center justify-between text-xs font-bold">
            <span>{isBn ? 'অথরিটি বার্তা' : 'Authority Notice'}</span>
            <Send className="h-4 w-4" />
          </div>
          <div className="mt-2 text-sm font-extrabold">
            {isBn ? 'ড্যাশবোর্ডে মেসেজ পাঠান' : 'Message User Dashboards'}
          </div>
          <div className="mt-1 text-[11px] text-neutral-500">
            {isBn ? 'সরাসরি বা সব ইউজারকে ব্রডকাস্ট' : 'Direct or broadcast with reply thread'}
          </div>
        </button>
      </div>

      {/* Segmented Navigation Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-neutral-200 bg-neutral-100 p-1 dark:border-neutral-800 dark:bg-neutral-900">
        {(
          [
            ['USERS', isBn ? 'ইউজার ও সম্পূর্ণ নিয়ন্ত্রণ' : 'Users & Full Control'],
            ['PAYMENTS', `${isBn ? 'পেমেন্ট কিউ' : 'Payments Queue'} (${kpis.pendingPays})`],
            ['MESSAGES', `${isBn ? 'অথরিটি মেসেজ ও রিপ্লাই' : 'Authority Messages'} (${kpis.unreadReplies})`],
          ] as Array<[AdminSection, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSection(key)}
            className={`min-h-[40px] flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold transition ${
              section === key
                ? 'bg-black text-white dark:bg-white dark:text-black'
                : 'text-neutral-600 hover:text-black dark:text-neutral-400 dark:hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loadError && (
        <div className="rounded-2xl border border-red-300 bg-red-50 p-4 text-xs font-semibold text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {loadError}
        </div>
      )}

      {/* SECTION 1: USERS & FULL CRUD INSPECTOR */}
      {section === 'USERS' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left Column: Users Directory */}
          <aside className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950 lg:col-span-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder={isBn ? 'নাম, ইমেইল, ফোন বা প্লেট খুঁজুন...' : 'Search name, email, phone, plate...'}
                className="w-full rounded-xl border border-neutral-300 bg-white py-2.5 pl-9 pr-3 text-xs outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
              />
            </div>

            <div className="mt-2.5 flex gap-1 rounded-lg bg-neutral-100 p-1 dark:bg-neutral-900">
              {(['ALL', 'ACTIVE', 'EXPIRED'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setUserFilter(f)}
                  className={`flex-1 whitespace-nowrap rounded-md py-1.5 text-[11px] font-bold transition ${
                    userFilter === f
                      ? 'bg-white text-black shadow-xs dark:bg-black dark:text-white'
                      : 'text-neutral-500'
                  }`}
                >
                  {f === 'ALL' ? (isBn ? 'সব' : 'All') : f === 'ACTIVE' ? (isBn ? 'সক্রিয়' : 'Active') : isBn ? 'মেয়াদোত্তীর্ণ' : 'Expired'}
                </button>
              ))}
            </div>

            <div className="mt-3 max-h-[540px] divide-y divide-neutral-200 overflow-y-auto dark:divide-neutral-800">
              {loadingGlobal ? (
                <div className="space-y-2 py-4">
                  {[1, 2, 3, 4].map((n) => (
                    <div key={n} className="h-14 animate-pulse rounded-xl bg-neutral-100 dark:bg-neutral-900" />
                  ))}
                </div>
              ) : filteredUsers.length === 0 ? (
                <div className="py-10 text-center text-xs text-neutral-500">
                  {isBn ? 'কোনো ইউজার পাওয়া যায়নি' : 'No matching users found'}
                </div>
              ) : (
                filteredUsers.map((u) => {
                  const selected = u.uid === selectedUid;
                  const active = isPlanCurrentlyActive(u.profile);
                  return (
                    <button
                      key={u.uid}
                      type="button"
                      onClick={() => setSelectedUid(u.uid)}
                      className={`flex w-full items-start justify-between gap-2 px-3 py-3 text-left transition ${
                        selected
                          ? 'bg-neutral-100 dark:bg-neutral-900'
                          : 'hover:bg-neutral-50 dark:hover:bg-neutral-900/50'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-bold">
                          {u.profile.driverName || u.profile.driverEmail || u.uid}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-neutral-500">
                          <span>{u.profile.driverEmail || u.profile.driverPhone || u.uid}</span>
                          {u.profile.carNumber && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>{u.profile.carNumber}</span>
                            </>
                          )}
                        </div>
                        <div className="mt-0.5 text-[11px] text-neutral-500">
                          <span className="font-mono">{u.profile.userUniqueKey}</span>
                          <span aria-hidden="true"> · </span>
                          <span className={active ? 'font-semibold text-emerald-600 dark:text-emerald-400' : 'font-semibold text-amber-600 dark:text-amber-400'}>
                            {active ? (isBn ? 'সক্রিয়' : 'Active') : isBn ? 'মেয়াদ শেষ' : 'Inactive'}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Right Column: Selected User Inspector */}
          <section className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950 lg:col-span-8">
            {!selectedUid || !bundle || !editProfile ? (
              <div className="flex min-h-[320px] flex-col items-center justify-center text-center text-xs text-neutral-500">
                {loadingBundle
                  ? isBn
                    ? 'ইউজারের তথ্য লোড হচ্ছে...'
                    : 'Loading user data...'
                  : isBn
                    ? 'বাম দিক থেকে একজন ইউজার নির্বাচন করুন'
                    : 'Select a user from the directory to inspect and manage'}
              </div>
            ) : (
              <div className="space-y-4">
                {/* Selected User Summary Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 pb-3 dark:border-neutral-800">
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-extrabold">
                      {bundle.user.profile.driverName || bundle.user.uid}
                    </h2>
                    <p className="truncate text-xs text-neutral-500">
                      <span>{bundle.user.profile.driverEmail || 'No email'}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{bundle.user.profile.driverPhone || 'No phone'}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono">{bundle.user.profile.userUniqueKey}</span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setConfirmState({
                        title: isBn ? 'ইউজার ও সকল তথ্য মুছবেন?' : 'Delete User & All Cloud Records?',
                        message: isBn
                          ? `${bundle.user.profile.driverName || bundle.user.uid}-এর প্রোফাইল, ট্রিপ, বুকিং, কাগজপত্র, পেমেন্ট এবং মেসেজ স্থায়ীভাবে মুছে যাবে।`
                          : `This will permanently delete ${bundle.user.profile.driverName || bundle.user.uid}'s profile, trips, bookings, documents, payments, and messages.`,
                        onConfirm: async () => {
                          await adminFirestore.adminDeleteUserAndRecords(bundle.user.uid);
                          setConfirmState(null);
                          onToast(isBn ? 'ইউজার রেকর্ড মুছে ফেলা হয়েছে' : 'User deleted');
                          setSelectedUid(null);
                          await loadGlobalData();
                        },
                      })
                    }
                    className="flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-red-300 px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{isBn ? 'ইউজার মুছুন' : 'Delete User'}</span>
                  </button>
                </div>

                {/* Inspector Sub-Tabs */}
                <div className="flex gap-1 overflow-x-auto border-b border-neutral-200 pb-2 dark:border-neutral-800">
                  {(
                    [
                      ['PROFILE', isBn ? 'প্রোফাইল ও প্ল্যান' : 'Profile & Plan'],
                      ['TRIPS', `${isBn ? 'ট্রিপ' : 'Trips'} (${bundle.trips.length})`],
                      ['BOOKINGS', `${isBn ? 'বুকিং' : 'Bookings'} (${bundle.bookings.length})`],
                      ['DOCS_MOBIL', isBn ? 'কাগজ ও মবিল' : 'Docs & Mobil'],
                      ['PAYMENTS', `${isBn ? 'পেমেন্ট' : 'Payments'} (${bundle.paymentRequests.length})`],
                      ['MESSAGES', `${isBn ? 'মেসেজ' : 'Messages'} (${bundle.messages.length})`],
                    ] as Array<[UserInspectorTab, string]>
                  ).map(([tKey, tLabel]) => (
                    <button
                      key={tKey}
                      type="button"
                      onClick={() => setInspectorTab(tKey)}
                      className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                        inspectorTab === tKey
                          ? 'bg-black text-white dark:bg-white dark:text-black'
                          : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-900'
                      }`}
                    >
                      {tLabel}
                    </button>
                  ))}
                </div>

                {loadingBundle ? (
                  <div className="py-12 text-center text-xs text-neutral-500">
                    {isBn ? 'তথ্য লোড হচ্ছে...' : 'Refreshing user bundle...'}
                  </div>
                ) : (
                  <>
                    {/* SUB-TAB 1: PROFILE & SUBSCRIPTION */}
                    {inspectorTab === 'PROFILE' && (
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-xs font-semibold">{isBn ? 'ড্রাইভারের নাম' : 'Driver Name'}</label>
                            <input
                              value={editProfile.driverName}
                              onChange={(e) => setEditProfile({ ...editProfile, driverName: e.target.value })}
                              className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-semibold">{isBn ? 'ফোন নম্বর' : 'Phone'}</label>
                            <input
                              value={editProfile.driverPhone}
                              onChange={(e) => setEditProfile({ ...editProfile, driverPhone: e.target.value })}
                              className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-semibold">{isBn ? 'ইমেইল' : 'Email'}</label>
                            <input
                              value={editProfile.driverEmail}
                              onChange={(e) => setEditProfile({ ...editProfile, driverEmail: e.target.value })}
                              className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-semibold">{isBn ? 'জন্ম তারিখ' : 'Birth Date'}</label>
                            <input
                              value={editProfile.birthDate}
                              onChange={(e) => setEditProfile({ ...editProfile, birthDate: e.target.value })}
                              placeholder="DD-MM-YYYY"
                              className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-semibold">{isBn ? 'গাড়ির নাম' : 'Car Name'}</label>
                            <input
                              value={editProfile.carName}
                              onChange={(e) => setEditProfile({ ...editProfile, carName: e.target.value })}
                              className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-semibold">{isBn ? 'মডেল ও নম্বর প্লেট' : 'Model & Plate'}</label>
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                value={editProfile.carModel}
                                onChange={(e) => setEditProfile({ ...editProfile, carModel: e.target.value })}
                                placeholder="Model"
                                className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
                              />
                              <input
                                value={editProfile.carNumber}
                                onChange={(e) => setEditProfile({ ...editProfile, carNumber: e.target.value })}
                                placeholder="Plate"
                                className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Verification Flags */}
                        <div className="flex flex-wrap gap-4 border-t border-neutral-200 pt-3 text-xs dark:border-neutral-800">
                          {(
                            [
                              ['isProfileCompleted', isBn ? 'প্রোফাইল সম্পন্ন' : 'Profile Completed'],
                              ['nidFrontAttached', isBn ? 'NID সামনের অংশ' : 'NID Front'],
                              ['nidBackAttached', isBn ? 'NID পেছনের অংশ' : 'NID Back'],
                              ['selfieAttached', isBn ? 'সেলফি' : 'Selfie'],
                            ] as const
                          ).map(([field, label]) => (
                            <label key={field} className="flex cursor-pointer items-center gap-1.5 font-medium">
                              <input
                                type="checkbox"
                                checked={Boolean(editProfile[field])}
                                onChange={(e) =>
                                  setEditProfile({ ...editProfile, [field]: e.target.checked })
                                }
                                className="h-4 w-4 accent-black dark:accent-white"
                              />
                              <span>{label}</span>
                            </label>
                          ))}
                        </div>

                        {/* Subscription & Plan Control */}
                        <div className="space-y-3 border-t border-neutral-200 pt-3 dark:border-neutral-800">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-extrabold">
                              {isBn ? 'সাবস্ক্রিপশন ও প্ল্যান নিয়ন্ত্রণ' : 'Subscription & Plan Control'}
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                ['+30d', 30, '১ মাসের রেগুলার প্ল্যান (৳১০০)'],
                                ['+180d', 180, '৬ মাসের হাফ-ইয়ারলি প্ল্যান (৳৫০০)'],
                                ['+365d', 365, '১ বছরের মেগা সেভার প্ল্যান (৳৯৫০)'],
                              ].map(([lbl, days, pTitle]) => (
                                <button
                                  key={String(lbl)}
                                  type="button"
                                  onClick={() => {
                                    const now = Date.now();
                                    const base = Math.max(editProfile.subscriptionExpiryMillis, now);
                                    const nextExp = base + Number(days) * 86400000;
                                    setEditProfile({
                                      ...editProfile,
                                      isFreeTrialActive: true,
                                      subscriptionExpiryMillis: nextExp,
                                      trialMonthsRemaining: Math.max(1, Math.round(Number(days) / 30)),
                                      currentPlanName: String(pTitle),
                                    });
                                  }}
                                  className="rounded-lg border border-neutral-300 px-2.5 py-1 text-[11px] font-bold hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
                                >
                                  {lbl}
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={() =>
                                  setEditProfile({
                                    ...editProfile,
                                    isFreeTrialActive: false,
                                    trialMonthsRemaining: 0,
                                    subscriptionExpiryMillis: Date.now() - 1000,
                                  })
                                }
                                className="rounded-lg border border-red-300 px-2.5 py-1 text-[11px] font-bold text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400"
                              >
                                {isBn ? 'বন্ধ করুন' : 'Expire'}
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <div>
                              <label className="mb-1 block text-xs font-semibold">{isBn ? 'বর্তমান প্ল্যান' : 'Plan Name'}</label>
                              <input
                                value={editProfile.currentPlanName}
                                onChange={(e) => setEditProfile({ ...editProfile, currentPlanName: e.target.value })}
                                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs dark:border-neutral-800 dark:bg-neutral-900"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-semibold">{isBn ? 'মেয়াদ উত্তীর্ণ তারিখ' : 'Expiry Date'}</label>
                              <input
                                type="date"
                                value={toDateInput(editProfile.subscriptionExpiryMillis)}
                                onChange={(e) =>
                                  setEditProfile({
                                    ...editProfile,
                                    subscriptionExpiryMillis: e.target.value
                                      ? parseDateStringToMillis(e.target.value)
                                      : 0,
                                  })
                                }
                                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs tabular-nums dark:border-neutral-800 dark:bg-neutral-900"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-semibold">{isBn ? 'অবস্থা' : 'Active Flag'}</label>
                              <select
                                value={editProfile.isFreeTrialActive ? 'ACTIVE' : 'INACTIVE'}
                                onChange={(e) =>
                                  setEditProfile({
                                    ...editProfile,
                                    isFreeTrialActive: e.target.value === 'ACTIVE',
                                  })
                                }
                                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-bold dark:border-neutral-800 dark:bg-neutral-900"
                              >
                                <option value="ACTIVE">{isBn ? 'সক্রিয় (Active)' : 'Active'}</option>
                                <option value="INACTIVE">{isBn ? 'নিষ্ক্রিয় (Inactive)' : 'Inactive'}</option>
                              </select>
                            </div>
                          </div>
                        </div>

                        <div className="flex justify-end pt-2">
                          <button
                            type="button"
                            disabled={savingProfile}
                            onClick={() => void handleSaveProfileAndPlan()}
                            className="flex min-h-[42px] items-center gap-2 rounded-xl bg-black px-5 py-2.5 text-xs font-bold text-white hover:bg-neutral-800 disabled:opacity-60 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
                          >
                            <Save className="h-4 w-4" />
                            <span>
                              {savingProfile
                                ? isBn
                                  ? 'সেভ হচ্ছে...'
                                  : 'Saving...'
                                : isBn
                                  ? 'প্রোফাইল ও প্ল্যান সেভ করুন'
                                  : 'Save Profile & Plan'}
                            </span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* SUB-TAB 2: TRIPS CRUD */}
                    {inspectorTab === 'TRIPS' && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs text-neutral-500 tabular-nums">
                            <span>{bundle.trips.length} {isBn ? 'টি ট্রিপ' : 'trips'}</span>
                            <span aria-hidden="true"> · </span>
                            <span>
                              {isBn ? 'মোট আয়' : 'Income'}:{' '}
                              {formatTaka(bundle.trips.reduce((s, t) => s + t.income, 0))}
                            </span>
                            <span aria-hidden="true"> · </span>
                            <span>
                              {isBn ? 'মোট লাভ' : 'Profit'}:{' '}
                              {formatTaka(bundle.trips.reduce((s, t) => s + t.profit, 0))}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setTripModalState({ open: true, trip: null })}
                            className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-black px-3.5 py-2 text-xs font-bold text-white dark:bg-white dark:text-black"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>{isBn ? 'ট্রিপ যোগ করুন' : 'Add Trip'}</span>
                          </button>
                        </div>

                        {bundle.trips.length === 0 ? (
                          <div className="py-10 text-center text-xs text-neutral-500">
                            {isBn ? 'এই ইউজারের কোনো ট্রিপ নেই' : 'No trips recorded for this user yet'}
                          </div>
                        ) : (
                          <div className="divide-y divide-neutral-200 border-t border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                            {bundle.trips.map((t) => (
                              <div key={t.id} className="flex items-center justify-between gap-3 py-3">
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-sm font-bold">{t.place}</div>
                                  <div className="mt-0.5 text-[11px] text-neutral-500 tabular-nums">
                                    <span>{t.dateString}</span>
                                    <span aria-hidden="true"> · </span>
                                    <span>{isBn ? 'ভাড়া' : 'Rent'} {formatTaka(t.rent)}</span>
                                    <span aria-hidden="true"> · </span>
                                    <span>{isBn ? 'লাভ' : 'Profit'} {formatTaka(t.profit)}</span>
                                    {t.kmDriven > 0 && (
                                      <>
                                        <span aria-hidden="true"> · </span>
                                        <span>{t.kmDriven} km</span>
                                      </>
                                    )}
                                  </div>
                                  {t.description && (
                                    <p className="mt-0.5 truncate text-[11px] text-neutral-500">{t.description}</p>
                                  )}
                                </div>
                                <div className="flex shrink-0 items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setTripModalState({ open: true, trip: t })}
                                    className="rounded-lg border border-neutral-300 p-2 hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
                                    aria-label="Edit Trip"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmState({
                                        title: isBn ? 'ট্রিপ মুছবেন?' : 'Delete Trip?',
                                        message: `${t.place} (${t.dateString})`,
                                        onConfirm: async () => {
                                          await adminFirestore.adminDeleteTrip(bundle.user.uid, t.id);
                                          setConfirmState(null);
                                          onToast(isBn ? 'ট্রিপ মুছে ফেলা হয়েছে' : 'Trip deleted');
                                          await loadSelectedBundle(bundle.user.uid);
                                        },
                                      })
                                    }
                                    className="rounded-lg border border-red-300 p-2 text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400"
                                    aria-label="Delete Trip"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* SUB-TAB 3: BOOKINGS CRUD */}
                    {inspectorTab === 'BOOKINGS' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-neutral-500 tabular-nums">
                            {bundle.bookings.length} {isBn ? 'টি অগ্রিম বুকিং' : 'bookings'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setBookingModalState({ open: true, booking: null })}
                            className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-black px-3.5 py-2 text-xs font-bold text-white dark:bg-white dark:text-black"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>{isBn ? 'বুকিং যোগ করুন' : 'Add Booking'}</span>
                          </button>
                        </div>

                        {bundle.bookings.length === 0 ? (
                          <div className="py-10 text-center text-xs text-neutral-500">
                            {isBn ? 'কোনো অগ্রিম বুকিং নেই' : 'No bookings recorded for this user'}
                          </div>
                        ) : (
                          <div className="divide-y divide-neutral-200 border-t border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                            {bundle.bookings.map((b) => (
                              <div key={b.id} className="flex items-center justify-between gap-3 py-3">
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-sm font-bold">
                                    {b.passengerName} — {b.pickupLocation} → {b.dropLocation}
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-neutral-500 tabular-nums">
                                    <span>{b.tripDateString} {b.tripTimeString}</span>
                                    <span aria-hidden="true"> · </span>
                                    <span>{isBn ? 'ভাড়া' : 'Fare'} {formatTaka(b.totalFare)}</span>
                                    <span aria-hidden="true"> · </span>
                                    <span>{isBn ? 'বাকি' : 'Due'} {formatTaka(b.dueFare)}</span>
                                    <span aria-hidden="true"> · </span>
                                    <span className="font-bold">{b.status}</span>
                                  </div>
                                </div>
                                <div className="flex shrink-0 items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setBookingModalState({ open: true, booking: b })}
                                    className="rounded-lg border border-neutral-300 p-2 hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
                                    aria-label="Edit Booking"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmState({
                                        title: isBn ? 'বুকিং মুছবেন?' : 'Delete Booking?',
                                        message: `${b.passengerName} (${b.pickupLocation} → ${b.dropLocation})`,
                                        onConfirm: async () => {
                                          await adminFirestore.adminDeleteBooking(bundle.user.uid, b.id);
                                          setConfirmState(null);
                                          onToast(isBn ? 'বুকিং মুছে ফেলা হয়েছে' : 'Booking deleted');
                                          await loadSelectedBundle(bundle.user.uid);
                                        },
                                      })
                                    }
                                    className="rounded-lg border border-red-300 p-2 text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400"
                                    aria-label="Delete Booking"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* SUB-TAB 4: VEHICLE DOCS & MOBIL SERVICE */}
                    {inspectorTab === 'DOCS_MOBIL' && (
                      <div className="space-y-4">
                        <div>
                          <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold">
                            <FileText className="h-4 w-4" />
                            <span>{isBn ? 'গাড়ির কাগজপত্র' : 'Vehicle Legal Documents'}</span>
                          </div>
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            {(
                              [
                                ['taxTokenNumber', 'taxTokenExpiryMillis', 'Tax Token'],
                                ['fitnessNumber', 'fitnessExpiryMillis', 'Fitness Certificate'],
                                ['routePermitNumber', 'routePermitExpiryMillis', 'Route Permit'],
                                ['insuranceNumber', 'insuranceExpiryMillis', 'Insurance'],
                                ['drivingLicenseNumber', 'drivingLicenseExpiryMillis', 'Driving License'],
                              ] as const
                            ).map(([numKey, expKey, label]) => (
                              <div key={numKey} className="space-y-1.5 rounded-xl border border-neutral-200 p-3 dark:border-neutral-800">
                                <div className="text-xs font-bold">{label}</div>
                                <input
                                  value={editDocs[numKey]}
                                  onChange={(e) => setEditDocs({ ...editDocs, [numKey]: e.target.value })}
                                  placeholder="Document Number"
                                  className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs dark:border-neutral-800 dark:bg-neutral-900"
                                />
                                <input
                                  type="date"
                                  value={toDateInput(editDocs[expKey])}
                                  onChange={(e) =>
                                    setEditDocs({
                                      ...editDocs,
                                      [expKey]: e.target.value ? parseDateStringToMillis(e.target.value) : 0,
                                    })
                                  }
                                  className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs tabular-nums dark:border-neutral-800 dark:bg-neutral-900"
                                />
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="border-t border-neutral-200 pt-3 dark:border-neutral-800">
                          <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold">
                            <Car className="h-4 w-4" />
                            <span>{isBn ? 'ওডোমিটার ও মবিল সার্ভিস' : 'Odometer & Mobil Service'}</span>
                          </div>
                          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                            <div>
                              <label className="mb-1 block text-[11px] font-semibold">Odometer (KM)</label>
                              <input
                                type="number"
                                value={editMobil.currentOdometerKm}
                                onChange={(e) =>
                                  setEditMobil({ ...editMobil, currentOdometerKm: Number(e.target.value) || 0 })
                                }
                                className="w-full rounded-xl border border-neutral-300 bg-white px-2.5 py-2 text-xs tabular-nums dark:border-neutral-800 dark:bg-neutral-900"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] font-semibold">Last Mobil KM</label>
                              <input
                                type="number"
                                value={editMobil.lastMobilChangeKm}
                                onChange={(e) =>
                                  setEditMobil({ ...editMobil, lastMobilChangeKm: Number(e.target.value) || 0 })
                                }
                                className="w-full rounded-xl border border-neutral-300 bg-white px-2.5 py-2 text-xs tabular-nums dark:border-neutral-800 dark:bg-neutral-900"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] font-semibold">Interval KM</label>
                              <input
                                type="number"
                                value={editMobil.mobilChangeIntervalKm}
                                onChange={(e) =>
                                  setEditMobil({
                                    ...editMobil,
                                    mobilChangeIntervalKm: Math.max(100, Number(e.target.value) || 2500),
                                  })
                                }
                                className="w-full rounded-xl border border-neutral-300 bg-white px-2.5 py-2 text-xs tabular-nums dark:border-neutral-800 dark:bg-neutral-900"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] font-semibold">Mobil Grade</label>
                              <input
                                value={editMobil.mobilBrandGrade}
                                onChange={(e) => setEditMobil({ ...editMobil, mobilBrandGrade: e.target.value })}
                                placeholder="e.g. 10W-30"
                                className="w-full rounded-xl border border-neutral-300 bg-white px-2.5 py-2 text-xs dark:border-neutral-800 dark:bg-neutral-900"
                              />
                            </div>
                          </div>
                          <textarea
                            rows={2}
                            value={editMobil.generalNotes}
                            onChange={(e) => setEditMobil({ ...editMobil, generalNotes: e.target.value })}
                            placeholder={isBn ? 'সার্ভিস নোট' : 'Service notes'}
                            className="mt-2.5 w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs dark:border-neutral-800 dark:bg-neutral-900"
                          />
                        </div>

                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={savingDocsMobil}
                            onClick={() => void handleSaveDocsAndMobil()}
                            className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-black px-4 py-2 text-xs font-bold text-white disabled:opacity-60 dark:bg-white dark:text-black"
                          >
                            <Save className="h-4 w-4" />
                            <span>
                              {savingDocsMobil
                                ? isBn
                                  ? 'সেভ হচ্ছে...'
                                  : 'Saving...'
                                : isBn
                                  ? 'কাগজ ও মবিল সেভ করুন'
                                  : 'Save Docs & Mobil'}
                            </span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* SUB-TAB 5: USER PAYMENTS */}
                    {inspectorTab === 'PAYMENTS' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-neutral-500 tabular-nums">
                            {bundle.paymentRequests.length} {isBn ? 'টি পেমেন্ট রেকর্ড' : 'payment records'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowAddPayForm((v) => !v)}
                            className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-black px-3.5 py-2 text-xs font-bold text-white dark:bg-white dark:text-black"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>{isBn ? 'পেমেন্ট যোগ করুন' : 'Add Payment Record'}</span>
                          </button>
                        </div>

                        {showAddPayForm && (
                          <div className="space-y-2.5 rounded-xl border border-neutral-300 bg-neutral-50 p-3.5 dark:border-neutral-700 dark:bg-neutral-900">
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                              <input
                                value={newPayTrx}
                                onChange={(e) => setNewPayTrx(e.target.value)}
                                placeholder="TrxID *"
                                className="rounded-xl border border-neutral-300 bg-white px-3 py-2 font-mono text-xs dark:border-neutral-800 dark:bg-black"
                              />
                              <input
                                value={newPayPlan}
                                onChange={(e) => setNewPayPlan(e.target.value)}
                                placeholder="Plan Name"
                                className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs dark:border-neutral-800 dark:bg-black"
                              />
                              <select
                                value={newPayStatus}
                                onChange={(e) => setNewPayStatus(e.target.value as PaymentRequestStatus)}
                                className="rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-bold dark:border-neutral-800 dark:bg-black"
                              >
                                <option value="APPROVED">APPROVED</option>
                                <option value="PENDING">PENDING</option>
                                <option value="REJECTED">REJECTED</option>
                              </select>
                            </div>
                            <div className="flex gap-2">
                              <input
                                value={newPayNote}
                                onChange={(e) => setNewPayNote(e.target.value)}
                                placeholder={isBn ? 'এডমিন নোট (ঐচ্ছিক)' : 'Admin note (optional)'}
                                className="flex-1 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs dark:border-neutral-800 dark:bg-black"
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!newPayTrx.trim()) return;
                                  await adminFirestore.adminCreatePaymentRequest(bundle.user.uid, {
                                    userUniqueKey: bundle.user.profile.userUniqueKey || 'USR-CARHISAB',
                                    trxId: newPayTrx.trim(),
                                    planName: newPayPlan.trim(),
                                    status: newPayStatus,
                                    adminNote: newPayNote.trim(),
                                    adminEmail: adminEmail || ADMIN_EMAIL,
                                  });
                                  setNewPayTrx('');
                                  setNewPayNote('');
                                  setShowAddPayForm(false);
                                  onToast(isBn ? 'পেমেন্ট রেকর্ড যোগ হয়েছে' : 'Payment record added');
                                  await Promise.all([loadGlobalData(), loadSelectedBundle(bundle.user.uid)]);
                                }}
                                className="rounded-xl bg-black px-4 py-2 text-xs font-bold text-white dark:bg-white dark:text-black"
                              >
                                {isBn ? 'যোগ করুন' : 'Save'}
                              </button>
                            </div>
                          </div>
                        )}

                        {bundle.paymentRequests.length === 0 ? (
                          <div className="py-10 text-center text-xs text-neutral-500">
                            {isBn ? 'কোনো TrxID পেমেন্ট রিকোয়েস্ট নেই' : 'No TrxID payment requests'}
                          </div>
                        ) : (
                          <div className="divide-y divide-neutral-200 border-t border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                            {bundle.paymentRequests.map((p) => (
                              <div key={p.docId} className="flex flex-wrap items-center justify-between gap-2 py-3">
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2 text-sm font-bold">
                                    <span className="font-mono">{p.trxId}</span>
                                    <span className={`text-xs font-extrabold ${statusTextClass(p.status)}`}>
                                      {p.status}
                                    </span>
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-neutral-500">
                                    <span>{p.planName || 'Subscription'}</span>
                                    <span aria-hidden="true"> · </span>
                                    <span>{formatDateTimeReadable(p.createdAtMillis)}</span>
                                    {p.adminNote && (
                                      <>
                                        <span aria-hidden="true"> · </span>
                                        <span>Note: {p.adminNote}</span>
                                      </>
                                    )}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setReviewPayment(p)}
                                    className="rounded-lg bg-black px-3 py-1.5 text-xs font-bold text-white dark:bg-white dark:text-black"
                                  >
                                    {isBn ? 'যাচাই / আপডেট' : 'Review'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmState({
                                        title: isBn ? 'পেমেন্ট রেকর্ড মুছবেন?' : 'Delete Payment Record?',
                                        message: `TrxID: ${p.trxId}`,
                                        onConfirm: async () => {
                                          await adminFirestore.adminDeletePaymentRequest(
                                            bundle.user.uid,
                                            p.docId,
                                          );
                                          setConfirmState(null);
                                          onToast(isBn ? 'পেমেন্ট রেকর্ড মুছে ফেলা হয়েছে' : 'Payment deleted');
                                          await Promise.all([
                                            loadGlobalData(),
                                            loadSelectedBundle(bundle.user.uid),
                                          ]);
                                        },
                                      })
                                    }
                                    className="rounded-lg border border-red-300 p-1.5 text-red-600 dark:border-red-900 dark:text-red-400"
                                    aria-label="Delete Payment"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* SUB-TAB 6: DIRECT ADMIN AUTHORITY MESSAGES & USER REPLIES */}
                    {inspectorTab === 'MESSAGES' && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold">
                            {isBn
                              ? 'ড্রাইভারের ড্যাশবোর্ডে Admin Authority বার্তা ও উত্তর'
                              : 'Admin Authority Thread & Driver Replies'}
                          </span>
                          {bundle.messages.some((m) => m.senderRole === 'USER' && !m.isReadByAdmin) && (
                            <button
                              type="button"
                              onClick={async () => {
                                const unread = bundle.messages
                                  .filter((m) => m.senderRole === 'USER' && !m.isReadByAdmin)
                                  .map((m) => m.docId);
                                await adminFirestore.adminMarkMessagesRead(bundle.user.uid, unread);
                                await Promise.all([loadGlobalData(), loadSelectedBundle(bundle.user.uid)]);
                              }}
                              className="rounded-lg border border-neutral-300 px-2.5 py-1 text-[11px] font-bold hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
                            >
                              {isBn ? 'সব পঠিত হিসেবে চিহ্নিত করুন' : 'Mark Replies Read'}
                            </button>
                          )}
                        </div>

                        <div className="max-h-72 space-y-2.5 overflow-y-auto rounded-xl border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-900">
                          {bundle.messages.length === 0 ? (
                            <div className="py-6 text-center text-xs text-neutral-500">
                              {isBn
                                ? 'এখনো কোনো মেসেজ নেই। নিচে থেকে Admin Authority হিসেবে মেসেজ পাঠান।'
                                : 'No messages yet. Send an Admin Authority message below.'}
                            </div>
                          ) : (
                            bundle.messages.map((m) => {
                              const isFromAdmin = m.senderRole === 'ADMIN';
                              const isEditing = editingMsg?.docId === m.docId;
                              return (
                                <div
                                  key={m.docId}
                                  className={`rounded-xl border p-3 ${
                                    isFromAdmin
                                      ? 'border-black bg-white dark:border-white/30 dark:bg-black'
                                      : 'border-neutral-300 bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950'
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="text-xs font-extrabold">
                                      {isFromAdmin ? 'Admin Authority' : m.senderName}
                                      <span className="ml-2 font-normal text-[11px] text-neutral-500 tabular-nums">
                                        {formatDateTimeReadable(m.createdAtMillis)}
                                      </span>
                                      {!isFromAdmin && !m.isReadByAdmin && (
                                        <span className="ml-2 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                                          · Unread Reply
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingMsg(m);
                                          setEditMsgSubject(m.subject);
                                          setEditMsgBody(m.body);
                                        }}
                                        className="rounded p-1 text-neutral-500 hover:bg-neutral-200 dark:hover:bg-neutral-800"
                                        aria-label="Edit Message"
                                      >
                                        <Edit3 className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setConfirmState({
                                            title: isBn ? 'মেসেজ মুছবেন?' : 'Delete Message?',
                                            message: m.subject || m.body.slice(0, 60),
                                            onConfirm: async () => {
                                              await adminFirestore.adminDeleteMessage(
                                                bundle.user.uid,
                                                m.docId,
                                              );
                                              setConfirmState(null);
                                              onToast(isBn ? 'মেসেজ মুছে ফেলা হয়েছে' : 'Message deleted');
                                              await Promise.all([
                                                loadGlobalData(),
                                                loadSelectedBundle(bundle.user.uid),
                                              ]);
                                            },
                                          })
                                        }
                                        className="rounded p-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                                        aria-label="Delete Message"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </div>

                                  {isEditing ? (
                                    <div className="mt-2 space-y-2">
                                      <input
                                        value={editMsgSubject}
                                        onChange={(e) => setEditMsgSubject(e.target.value)}
                                        className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-900"
                                      />
                                      <textarea
                                        rows={2}
                                        value={editMsgBody}
                                        onChange={(e) => setEditMsgBody(e.target.value)}
                                        className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-900"
                                      />
                                      <div className="flex gap-2">
                                        <button
                                          type="button"
                                          onClick={() => setEditingMsg(null)}
                                          className="rounded-lg border border-neutral-300 px-3 py-1 text-[11px] font-semibold dark:border-neutral-700"
                                        >
                                          Cancel
                                        </button>
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            await adminFirestore.adminEditMessage(
                                              bundle.user.uid,
                                              m.docId,
                                              editMsgSubject,
                                              editMsgBody,
                                            );
                                            setEditingMsg(null);
                                            onToast(isBn ? 'মেসেজ আপডেট হয়েছে' : 'Message updated');
                                            await Promise.all([
                                              loadGlobalData(),
                                              loadSelectedBundle(bundle.user.uid),
                                            ]);
                                          }}
                                          className="rounded-lg bg-black px-3 py-1 text-[11px] font-bold text-white dark:bg-white dark:text-black"
                                        >
                                          Save
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <>
                                      {m.subject && (
                                        <div className="mt-1 text-xs font-bold">{m.subject}</div>
                                      )}
                                      <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
                                        {m.body}
                                      </p>
                                    </>
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>

                        <form onSubmit={handleSendDirectMessage} className="space-y-2.5">
                          <input
                            value={directSubject}
                            onChange={(e) => setDirectSubject(e.target.value)}
                            placeholder={isBn ? 'বিষয় (যেমন: পেমেন্ট আপডেট / জরুরি নোটিশ)' : 'Subject (e.g. Account Notice)'}
                            className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs dark:border-neutral-800 dark:bg-neutral-900"
                          />
                          <textarea
                            rows={3}
                            required
                            value={directBody}
                            onChange={(e) => setDirectBody(e.target.value)}
                            placeholder={
                              isBn
                                ? 'Admin Authority হিসেবে ড্রাইভারের ড্যাশবোর্ডে বার্তা লিখুন...'
                                : 'Write a message as Admin Authority to this driver Dashboard...'
                            }
                            className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
                          />
                          <button
                            type="submit"
                            disabled={sendingDirect}
                            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-black py-2.5 text-xs font-bold text-white hover:bg-neutral-800 disabled:opacity-60 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
                          >
                            <Send className="h-4 w-4" />
                            <span>
                              {sendingDirect
                                ? isBn
                                  ? 'পাঠানো হচ্ছে...'
                                  : 'Sending...'
                                : isBn
                                  ? 'Admin Authority হিসেবে পাঠান'
                                  : 'Send as Admin Authority'}
                            </span>
                          </button>
                        </form>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SECTION 2: GLOBAL PAYMENTS QUEUE */}
      {section === 'PAYMENTS' && (
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 pb-3 dark:border-neutral-800">
            <div className="flex items-center gap-1 rounded-lg bg-neutral-100 p-1 dark:bg-neutral-900">
              {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setPayFilter(st)}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-bold transition ${
                    payFilter === st
                      ? 'bg-white text-black shadow-xs dark:bg-black dark:text-white'
                      : 'text-neutral-500'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                value={paySearch}
                onChange={(e) => setPaySearch(e.target.value)}
                placeholder={isBn ? 'TrxID, নাম বা কী খুঁজুন...' : 'Search TrxID, driver, key...'}
                className="w-full rounded-xl border border-neutral-300 bg-white py-2 pl-9 pr-3 text-xs outline-none focus:border-black dark:border-neutral-800 dark:bg-neutral-900 dark:focus:border-white"
              />
            </div>
          </div>

          {filteredPayments.length === 0 ? (
            <div className="py-12 text-center text-xs text-neutral-500">
              {isBn ? 'কোনো পেমেন্ট রিকোয়েস্ট পাওয়া যায়নি' : 'No matching payment requests'}
            </div>
          ) : (
            <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {filteredPayments.map((p) => {
                const owner = userMap.get(p.ownerId);
                return (
                  <div
                    key={`${p.ownerId}_${p.docId}`}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-extrabold">{p.trxId}</span>
                        <span className={`text-xs font-extrabold ${statusTextClass(p.status)}`}>
                          {p.status}
                        </span>
                        {p.screenshotAttached && (
                          <span className="text-[11px] text-neutral-500">· Screenshot attached</span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
                        <span>{owner?.profile.driverName || p.ownerId}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{owner?.profile.driverEmail || p.userUniqueKey}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{p.planName || 'Subscription'}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="tabular-nums">{formatDateTimeReadable(p.createdAtMillis)}</span>
                      </div>
                      {p.adminNote && (
                        <div className="mt-0.5 text-[11px] text-neutral-500">Note: {p.adminNote}</div>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedUid(p.ownerId);
                          setSection('USERS');
                          setInspectorTab('PAYMENTS');
                        }}
                        className="rounded-xl border border-neutral-300 px-3 py-2 text-xs font-bold hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
                      >
                        {isBn ? 'ইউজার দেখুন' : 'Inspect'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setReviewPayment(p)}
                        className="flex items-center gap-1 rounded-xl bg-black px-3.5 py-2 text-xs font-bold text-white dark:bg-white dark:text-black"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{isBn ? 'অনুমোদন / যাচাই' : 'Review'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SECTION 3: AUTHORITY MESSAGES & BROADCAST */}
      {section === 'MESSAGES' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Broadcast Composer */}
          <form
            onSubmit={handleBroadcastSubmit}
            className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950 lg:col-span-5"
          >
            <div className="flex items-center gap-2 border-b border-neutral-200 pb-3 dark:border-neutral-800">
              <Mail className="h-4 w-4" />
              <h2 className="text-sm font-extrabold">
                {isBn ? 'Admin Authority ব্রডকাস্ট' : 'Broadcast as Admin Authority'}
              </h2>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                {isBn ? 'প্রাপক নির্বাচন করুন' : 'Target Audience'}
              </label>
              <select
                value={broadcastTarget}
                onChange={(e) => setBroadcastTarget(e.target.value as 'ALL' | 'ACTIVE' | 'EXPIRED')}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-bold dark:border-neutral-800 dark:bg-neutral-900"
              >
                <option value="ALL">
                  {isBn ? `সকল ইউজার (${users.length})` : `All Registered Users (${users.length})`}
                </option>
                <option value="ACTIVE">
                  {isBn
                    ? `শুধু সক্রিয় প্ল্যান (${kpis.activeUsers})`
                    : `Active Subscribers Only (${kpis.activeUsers})`}
                </option>
                <option value="EXPIRED">
                  {isBn
                    ? `মেয়াদোত্তীর্ণ ইউজার (${users.length - kpis.activeUsers})`
                    : `Expired / Free Users (${users.length - kpis.activeUsers})`}
                </option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">{isBn ? 'বিষয়' : 'Subject'}</label>
              <input
                value={broadcastSubject}
                onChange={(e) => setBroadcastSubject(e.target.value)}
                placeholder={isBn ? 'যেমন: গুরুত্বপূর্ণ ঘোষণা' : 'e.g. Important System Notice'}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs dark:border-neutral-800 dark:bg-neutral-900"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">{isBn ? 'বার্তা *' : 'Message *'}</label>
              <textarea
                rows={4}
                required
                value={broadcastBody}
                onChange={(e) => setBroadcastBody(e.target.value)}
                placeholder={
                  isBn
                    ? 'সকল নির্বাচিত ড্রাইভারের ড্যাশবোর্ডে দেখানোর জন্য বার্তা লিখুন...'
                    : 'Write an official notice to appear on users Dashboards...'
                }
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900"
              />
            </div>

            <button
              type="submit"
              disabled={sendingBroadcast || users.length === 0}
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-black py-2.5 text-xs font-bold text-white disabled:opacity-60 dark:bg-white dark:text-black"
            >
              <Send className="h-4 w-4" />
              <span>
                {sendingBroadcast
                  ? isBn
                    ? 'পাঠানো হচ্ছে...'
                    : 'Sending...'
                  : isBn
                    ? 'ড্যাশবোর্ডে ব্রডকাস্ট পাঠান'
                    : 'Send Broadcast to Dashboards'}
              </span>
            </button>
          </form>

          {/* Driver Conversations & Replies */}
          <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3 dark:border-neutral-800">
              <h2 className="text-sm font-extrabold">
                {isBn ? 'ড্রাইভার কনভারসেশন ও রিপ্লাই' : 'Driver Conversations & Replies'}
              </h2>
              <span className="text-xs text-neutral-500 tabular-nums">
                {conversationThreads.length} {isBn ? 'টি থ্রেড' : 'threads'}
              </span>
            </div>

            {conversationThreads.length === 0 ? (
              <div className="py-12 text-center text-xs text-neutral-500">
                {isBn
                  ? 'এখনো কোনো ড্রাইভার মেসেজ বা রিপ্লাই পাওয়া যায়নি'
                  : 'No driver message threads yet'}
              </div>
            ) : (
              <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {conversationThreads.map((th) => {
                  const owner = userMap.get(th.uid);
                  return (
                    <div key={th.uid} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-sm font-bold">
                          <span className="truncate">
                            {owner?.profile.driverName || owner?.profile.driverEmail || th.uid}
                          </span>
                          {th.unreadReplies > 0 && (
                            <span className="text-xs font-extrabold text-amber-600 dark:text-amber-400">
                              · {th.unreadReplies} {isBn ? 'নতুন রিপ্লাই' : 'unread reply'}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-neutral-600 dark:text-neutral-400">
                          <strong>{th.latest.senderRole === 'ADMIN' ? 'Admin Authority' : th.latest.senderName}:</strong>{' '}
                          {th.latest.body}
                        </div>
                        <div className="mt-0.5 text-[11px] text-neutral-500 tabular-nums">
                          {formatDateTimeReadable(th.latest.createdAtMillis)} · {th.totalCount}{' '}
                          {isBn ? 'টি মেসেজ' : 'messages'}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedUid(th.uid);
                          setSection('USERS');
                          setInspectorTab('MESSAGES');
                        }}
                        className="rounded-xl bg-black px-3.5 py-2 text-xs font-bold text-white dark:bg-white dark:text-black"
                      >
                        {isBn ? 'খুলুন ও রিপ্লাই দিন' : 'Open & Reply'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODALS */}
      {showCreateUserModal && (
        <AdminCreateUserModal
          language={language}
          onDismiss={() => setShowCreateUserModal(false)}
          onCreate={async (uid, profile) => {
            const createdUid = await adminFirestore.adminCreateUserRecord(
              uid,
              profile,
              language,
              'DARK',
            );
            onToast(isBn ? 'নতুন ইউজার রেকর্ড তৈরি হয়েছে!' : 'User record created!');
            await loadGlobalData();
            setSelectedUid(createdUid);
          }}
        />
      )}

      {tripModalState.open && bundle && (
        <AdminTripFormModal
          language={language}
          initialTrip={tripModalState.trip}
          defaultUserId={bundle.user.profile.driverEmail || bundle.user.uid}
          defaultVehicleId={bundle.user.profile.carNumber || bundle.user.profile.carName || 'VH-DEFAULT'}
          onDismiss={() => setTripModalState({ open: false, trip: null })}
          onSave={async (trip, isEdit) => {
            if (isEdit) {
              await adminFirestore.adminUpdateTrip(bundle.user.uid, trip);
              onToast(isBn ? 'ট্রিপ আপডেট হয়েছে' : 'Trip updated');
            } else {
              await adminFirestore.adminCreateTrip(bundle.user.uid, trip);
              onToast(isBn ? 'নতুন ট্রিপ যোগ হয়েছে' : 'Trip added');
            }
            await loadSelectedBundle(bundle.user.uid);
          }}
        />
      )}

      {bookingModalState.open && bundle && (
        <AdminBookingFormModal
          language={language}
          initialBooking={bookingModalState.booking}
          onDismiss={() => setBookingModalState({ open: false, booking: null })}
          onSave={async (booking, isEdit) => {
            if (isEdit) {
              await adminFirestore.adminUpdateBooking(bundle.user.uid, booking);
              onToast(isBn ? 'বুকিং আপডেট হয়েছে' : 'Booking updated');
            } else {
              await adminFirestore.adminCreateBooking(bundle.user.uid, booking);
              onToast(isBn ? 'নতুন বুকিং যোগ হয়েছে' : 'Booking added');
            }
            await loadSelectedBundle(bundle.user.uid);
          }}
        />
      )}

      {reviewPayment && (
        <AdminPaymentReviewModal
          language={language}
          payment={reviewPayment}
          driverLabel={
            userMap.get(reviewPayment.ownerId)?.profile.driverName ||
            userMap.get(reviewPayment.ownerId)?.profile.driverEmail ||
            reviewPayment.ownerId
          }
          onDismiss={() => setReviewPayment(null)}
          onSubmitReview={async ({ status, planName, durationDays, adminNote, sendAutoMessage }) => {
            await adminFirestore.adminReviewPaymentRequest({
              uid: reviewPayment.ownerId,
              docId: reviewPayment.docId,
              trxId: reviewPayment.trxId,
              status: status as 'APPROVED' | 'REJECTED' | 'PENDING',
              planName,
              durationDays,
              adminNote,
              adminEmail: adminEmail || ADMIN_EMAIL,
              sendAutoMessage,
            });
            onToast(
              status === 'APPROVED'
                ? isBn
                  ? 'পেমেন্ট অনুমোদিত এবং প্ল্যান সক্রিয় হয়েছে!'
                  : 'Payment approved & plan activated!'
                : isBn
                  ? 'পেমেন্ট স্ট্যাটাস আপডেট হয়েছে'
                  : 'Payment review saved',
            );
            await loadGlobalData();
            if (selectedUid === reviewPayment.ownerId) {
              await loadSelectedBundle(reviewPayment.ownerId);
            }
          }}
        />
      )}

      {confirmState && (
        <AdminConfirmModal
          title={confirmState.title}
          message={confirmState.message}
          confirmLabel={isBn ? 'হ্যাঁ, মুছে ফেলুন' : 'Delete'}
          cancelLabel={isBn ? 'বাতিল' : 'Cancel'}
          onCancel={() => setConfirmState(null)}
          onConfirm={confirmState.onConfirm}
        />
      )}
    </div>
  );
}
