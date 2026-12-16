import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Edit3,
  FileText,
  FolderOpen,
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
  X,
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
import { AdminBackupRestorePanel } from '../components/AdminBackupRestorePanel';
import { parseDateStringToMillis } from '../hooks/useCarHisabStore';

interface AdminPanelScreenProps {
  language: AppLanguage;
  adminEmail: string;
  onBack: () => void;
  onToast: (msg: string) => void;
}

type AdminSection = 'USERS' | 'PAYMENTS' | 'MESSAGES';
type UserInspectorTab = 'PROFILE' | 'TRIPS' | 'BOOKINGS' | 'DOCS_MOBIL' | 'PAYMENTS' | 'MESSAGES' | 'BACKUP';

const EMPTY_DOCS: VehicleDocuments = {
  taxTokenExpiryMillis: 0,
  taxTokenNumber: '',
  taxTokenPhotoUri: '',
  fitnessExpiryMillis: 0,
  fitnessNumber: '',
  fitnessPhotoUri: '',
  insuranceExpiryMillis: 0,
  insuranceNumber: '',
  insurancePhotoUri: '',
  drivingLicenseExpiryMillis: 0,
  drivingLicenseNumber: '',
  drivingLicensePhotoUri: '',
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

function getTripYearMonthKey(trip: TripEntity): string {
  if (Number.isFinite(trip.dateMillis) && trip.dateMillis > 0) {
    const d = new Date(trip.dateMillis);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }
  const isoMatch = /^(\d{4})-(\d{2})/.exec(trip.dateString.trim());
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}`;
  return '';
}

function formatYearMonthLabel(ym: string, isBn: boolean): string {
  if (ym === 'UNDATED') return isBn ? 'তারিখবিহীন' : 'Undated';
  const [yStr, mStr] = ym.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m || m < 1 || m > 12) return ym;
  const date = new Date(y, m - 1, 1);
  try {
    return date.toLocaleDateString(isBn ? 'bn-BD' : 'en-US', {
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return ym;
  }
}

function formatSyncTimeLabel(ms: number): string {
  if (!ms || ms <= 0) return '';
  try {
    return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch {
    return '';
  }
}

function getTripTotalExpense(trip: TripEntity): number {
  return Math.round((trip.driverCommissionAmount + trip.gratuity + trip.maintenanceCost) * 100) / 100;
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
  const [usersReady, setUsersReady] = useState(false);
  const [userListError, setUserListError] = useState<string | null>(null);
  const [allPayments, setAllPayments] = useState<PaymentRequestEntity[]>([]);
  const [allMessages, setAllMessages] = useState<AdminMessageEntity[]>([]);

  // Users Directory Filter
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<'ALL' | 'ACTIVE' | 'EXPIRED'>('ALL');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);

  // Selected User Bundle + Live Sync Telemetry
  const [loadingBundle, setLoadingBundle] = useState(false);
  const [bundle, setBundle] = useState<AdminUserBundle | null>(null);
  const [isLiveSynced, setIsLiveSynced] = useState(false);
  const [lastSyncedAtMillis, setLastSyncedAtMillis] = useState(0);

  // Profile Inline Synced Trips Filters
  const [tripSearch, setTripSearch] = useState('');
  const [tripMonthFilter, setTripMonthFilter] = useState('ALL');
  const [showAllProfileTrips, setShowAllProfileTrips] = useState(false);
  const [tripViewMode, setTripViewMode] = useState<'FOLDERS' | 'LIST'>('FOLDERS');

  // Editable Profile & Plan state for selected user
  const [editProfile, setEditProfile] = useState<UserProfile | null>(null);
  const [editLang, setEditLang] = useState<AppLanguage>('BANGLA');
  const [editTheme, setEditTheme] = useState<AppThemeMode>('DARK');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileDirty, setProfileDirty] = useState(false);
  const profileDirtyRef = useRef(false);

  // Editable Docs & Mobil state for selected user
  const [editDocs, setEditDocs] = useState<VehicleDocuments>(EMPTY_DOCS);
  const [editMobil, setEditMobil] = useState<MobilServiceInfo>(EMPTY_MOBIL);
  const [savingDocsMobil, setSavingDocsMobil] = useState(false);
  const [docsMobilDirty, setDocsMobilDirty] = useState(false);
  const docsMobilDirtyRef = useRef(false);

  const isBnRef = useRef(isBn);
  isBnRef.current = isBn;
  const onToastRef = useRef(onToast);
  onToastRef.current = onToast;

  const updateEditProfile = useCallback((next: UserProfile) => {
    profileDirtyRef.current = true;
    setProfileDirty(true);
    setEditProfile(next);
  }, []);

  const updateEditDocs = useCallback((next: VehicleDocuments) => {
    docsMobilDirtyRef.current = true;
    setDocsMobilDirty(true);
    setEditDocs(next);
  }, []);

  const updateEditMobil = useCallback((next: MobilServiceInfo) => {
    docsMobilDirtyRef.current = true;
    setDocsMobilDirty(true);
    setEditMobil(next);
  }, []);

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
    confirmLabel?: string;
    variant?: 'danger' | 'primary';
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
      const [pList, mList] = await Promise.all([
        adminFirestore.fetchAllPaymentRequests(150),
        adminFirestore.fetchAllMessages(200),
      ]);
      setAllPayments(pList);
      setAllMessages(mList);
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

  useEffect(() => {
    const unsubscribe = adminFirestore.subscribeAdminUsers(
      150,
      (userList) => {
        setUsers(userList);
        setUsersReady(true);
        setUserListError(null);
        setSelectedUid((prev) =>
          prev && userList.some((user) => user.uid === prev) ? prev : userList[0]?.uid ?? null,
        );
      },
      (error) => {
        console.error(error);
        setUsersReady(true);
        setUserListError(
          isBn
            ? 'ফায়ারস্টোর থেকে ইউজার তালিকা লোড করা যায়নি। যাচাইকৃত অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন নিশ্চিত করুন।'
            : 'Failed to load the user list from Firestore. Ensure you are signed in with the verified admin account.',
        );
      },
    );

    return unsubscribe;
  }, [isBn]);

  const loadSelectedBundle = useCallback(async (uid: string, forceResetForms = false) => {
    setLoadingBundle(true);
    try {
      const loaded = await adminFirestore.loadAdminUserBundle(uid);
      setBundle(loaded);
      setLastSyncedAtMillis(Date.now());
      if (forceResetForms || !profileDirtyRef.current) {
        profileDirtyRef.current = false;
        setProfileDirty(false);
        setEditProfile(loaded.user.profile);
        setEditLang(loaded.user.language);
        setEditTheme(loaded.user.themeMode);
      }
      if (forceResetForms || !docsMobilDirtyRef.current) {
        docsMobilDirtyRef.current = false;
        setDocsMobilDirty(false);
        setEditDocs(loaded.documents ?? EMPTY_DOCS);
        setEditMobil(loaded.mobilService ?? EMPTY_MOBIL);
      }
    } catch (err) {
      console.error(err);
      onToastRef.current(isBnRef.current ? 'ইউজারের তথ্য লোড হয়নি' : 'Failed to load user records');
    } finally {
      setLoadingBundle(false);
    }
  }, []);

  // Real-time Firestore listener for the selected user's complete bundle
  useEffect(() => {
    if (!selectedUid) {
      setBundle(null);
      setEditProfile(null);
      setLoadingBundle(false);
      setIsLiveSynced(false);
      setLastSyncedAtMillis(0);
      return;
    }

    profileDirtyRef.current = false;
    setProfileDirty(false);
    docsMobilDirtyRef.current = false;
    setDocsMobilDirty(false);
    setTripSearch('');
    setTripMonthFilter('ALL');
    setShowAllProfileTrips(false);
    setTripViewMode('FOLDERS');
    setIsLiveSynced(false);
    setLastSyncedAtMillis(0);
    setLoadingBundle(true);
    setBundle(null);
    setEditProfile(null);

    let active = true;
    const draft: {
      user: AdminUserRecord | null;
      userPhotoUrl: string | null;
      avatar: { profileImageUri: string | null; avatarSourceMode: 'GOOGLE' | 'CUSTOM' | 'REMOVED' } | null;
      trips: TripEntity[];
      bookings: BookingEntity[];
      documents: VehicleDocuments | null;
      mobilService: MobilServiceInfo | null;
      paymentRequests: PaymentRequestEntity[];
      messages: AdminMessageEntity[];
      gotUser: boolean;
      gotTrips: boolean;
    } = {
      user: null,
      userPhotoUrl: null,
      avatar: null,
      trips: [],
      bookings: [],
      documents: null,
      mobilService: null,
      paymentRequests: [],
      messages: [],
      gotUser: false,
      gotTrips: false,
    };

    const resolveUserWithAvatar = (): AdminUserRecord | null => {
      if (!draft.user) return null;
      let resolvedPhotoUri = draft.userPhotoUrl;
      let resolvedMode = draft.user.profile.avatarSourceMode;
      if (draft.avatar) {
        resolvedMode = draft.avatar.avatarSourceMode;
        if (draft.avatar.avatarSourceMode === 'REMOVED') {
          resolvedPhotoUri = null;
        } else if (draft.avatar.avatarSourceMode === 'CUSTOM') {
          resolvedPhotoUri = draft.avatar.profileImageUri;
        }
      }
      return {
        ...draft.user,
        profile: {
          ...draft.user.profile,
          profileImageUri: resolvedPhotoUri,
          avatarSourceMode: resolvedMode,
        },
      };
    };

    const commitDraft = (syncOptions?: { syncUserForm?: boolean; syncDocs?: boolean; syncMobil?: boolean }) => {
      if (!active) return;
      const resolvedUser = resolveUserWithAvatar();
      if (!resolvedUser) return;

      setBundle({
        user: resolvedUser,
        trips: draft.trips,
        bookings: draft.bookings,
        documents: draft.documents,
        mobilService: draft.mobilService,
        paymentRequests: draft.paymentRequests,
        messages: draft.messages,
      });
      setLoadingBundle(false);
      setLastSyncedAtMillis(Date.now());
      setIsLiveSynced(draft.gotUser && draft.gotTrips);

      if (syncOptions?.syncUserForm) {
        setUsers((prev) => prev.map((u) => (u.uid === resolvedUser.uid ? resolvedUser : u)));
        if (!profileDirtyRef.current) {
          setEditProfile(resolvedUser.profile);
          setEditLang(resolvedUser.language);
          setEditTheme(resolvedUser.themeMode);
        }
      }
      if (syncOptions?.syncDocs && !docsMobilDirtyRef.current) {
        setEditDocs(draft.documents ?? EMPTY_DOCS);
      }
      if (syncOptions?.syncMobil && !docsMobilDirtyRef.current) {
        setEditMobil(draft.mobilService ?? EMPTY_MOBIL);
      }
    };

    const unsubscribe = adminFirestore.subscribeAdminUserBundle(selectedUid, {
      onUserChange: (userRecord) => {
        draft.user = userRecord;
        draft.userPhotoUrl = userRecord.profile.profileImageUri;
        draft.gotUser = true;
        commitDraft({ syncUserForm: true, syncDocs: true, syncMobil: true });
      },
      onAvatarChange: (avatar) => {
        draft.avatar = avatar;
        commitDraft({ syncUserForm: true });
      },
      onTripsChange: (trips) => {
        draft.trips = trips;
        draft.gotTrips = true;
        commitDraft();
      },
      onBookingsChange: (bookings) => {
        draft.bookings = bookings;
        commitDraft();
      },
      onDocumentsChange: (documents) => {
        draft.documents = documents;
        commitDraft({ syncDocs: true });
      },
      onMobilServiceChange: (mobilService) => {
        draft.mobilService = mobilService;
        commitDraft({ syncMobil: true });
      },
      onPaymentRequestsChange: (paymentRequests) => {
        draft.paymentRequests = paymentRequests;
        commitDraft();
      },
      onMessagesChange: (messages) => {
        draft.messages = messages;
        commitDraft();
      },
      onMissingUser: () => {
        if (!active) return;
        setBundle(null);
        setEditProfile(null);
        setLoadingBundle(false);
        setIsLiveSynced(false);
      },
      onError: () => {
        if (!active) return;
        setLoadingBundle(false);
        onToastRef.current(isBnRef.current ? 'লাইভ সিঙ্কে সমস্যা হয়েছে' : 'Live sync error');
      },
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [selectedUid]);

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

  const availableTripMonths = useMemo(() => {
    const months = new Set<string>();
    for (const trip of bundle?.trips ?? []) {
      const ym = getTripYearMonthKey(trip) || 'UNDATED';
      months.add(ym);
    }
    return Array.from(months).sort((a, b) => {
      if (a === 'UNDATED') return 1;
      if (b === 'UNDATED') return -1;
      return b.localeCompare(a);
    });
  }, [bundle?.trips]);

  const filteredTrips = useMemo(() => {
    const trips = bundle?.trips ?? [];
    const q = tripSearch.trim().toLowerCase();
    return trips.filter((t) => {
      const ym = getTripYearMonthKey(t) || 'UNDATED';
      if (tripMonthFilter !== 'ALL' && ym !== tripMonthFilter) return false;
      if (!q) return true;
      return (
        t.place.toLowerCase().includes(q) ||
        t.dateString.toLowerCase().includes(q) ||
        t.passengerName.toLowerCase().includes(q) ||
        t.passengerPhone.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      );
    });
  }, [bundle?.trips, tripMonthFilter, tripSearch]);

  const monthlyTripFolders = useMemo(() => {
    const grouped = new Map<string, TripEntity[]>();
    for (const t of bundle?.trips ?? []) {
      const ym = getTripYearMonthKey(t) || 'UNDATED';
      const list = grouped.get(ym);
      if (list) list.push(t);
      else grouped.set(ym, [t]);
    }
    return Array.from(grouped.entries())
      .sort(([a], [b]) => {
        if (a === 'UNDATED') return 1;
        if (b === 'UNDATED') return -1;
        return b.localeCompare(a);
      })
      .map(([ym, trips]) => {
        let income = 0;
        let profit = 0;
        let kmDriven = 0;
        for (const t of trips) {
          income += t.income;
          profit += t.profit;
          kmDriven += t.kmDriven;
        }
        return {
          ym,
          label: formatYearMonthLabel(ym, isBn),
          trips,
          count: trips.length,
          income,
          profit,
          kmDriven,
        };
      });
  }, [bundle?.trips, isBn]);

  const selectedMonthFolder = useMemo(() => {
    if (tripMonthFilter === 'ALL') return null;
    return monthlyTripFolders.find((f) => f.ym === tripMonthFilter) ?? null;
  }, [monthlyTripFolders, tripMonthFilter]);

  const filteredTripMetrics = useMemo(() => {
    let income = 0;
    let profit = 0;
    let expense = 0;
    let kmDriven = 0;
    for (const t of filteredTrips) {
      income += t.income;
      profit += t.profit;
      expense += getTripTotalExpense(t);
      kmDriven += t.kmDriven;
    }
    return {
      count: filteredTrips.length,
      income,
      profit,
      expense,
      kmDriven,
    };
  }, [filteredTrips]);

  const requestDeleteMonthFolder = useCallback(
    (ym: string, folderLabel: string, tripsInMonth: TripEntity[]) => {
      if (!bundle || tripsInMonth.length === 0) return;
      const totalProfit = tripsInMonth.reduce((sum, t) => sum + t.profit, 0);
      const driverLabel =
        bundle.user.profile.driverName || bundle.user.profile.driverEmail || bundle.user.uid;
      setConfirmState({
        title: isBn
          ? `${folderLabel}-এর সব ট্রিপ মুছবেন?`
          : `Delete All Trips in ${folderLabel}?`,
        message: isBn
          ? `${driverLabel}-এর "${folderLabel}" ফোল্ডারের সকল ${tripsInMonth.length} টি ট্রিপ (মোট লাভ ${formatTaka(totalProfit)}) স্থায়ীভাবে মুছে যাবে।`
          : `This will permanently delete all ${tripsInMonth.length} trips in "${folderLabel}" (Net Profit ${formatTaka(totalProfit)}) for ${driverLabel}.`,
        confirmLabel: isBn
          ? `${tripsInMonth.length} টি ট্রিপ মুছুন`
          : `Delete ${tripsInMonth.length} Trips`,
        variant: 'danger',
        onConfirm: async () => {
          const deletedCount = await adminFirestore.adminDeleteTripsBatch(
            bundle.user.uid,
            tripsInMonth.map((t) => t.id),
          );
          setConfirmState(null);
          if (tripMonthFilter === ym) {
            setTripMonthFilter('ALL');
          }
          onToastRef.current(
            isBn
              ? `${folderLabel}-এর ${deletedCount} টি ট্রিপ মুছে ফেলা হয়েছে`
              : `Deleted ${deletedCount} trips from ${folderLabel}`,
          );
        },
      });
    },
    [bundle, isBn, tripMonthFilter],
  );

  // Action Handlers
  const handleSaveProfileAndPlan = async () => {
    if (!selectedUid || !editProfile) return;
    setSavingProfile(true);
    try {
      await adminFirestore.adminUpdateUserProfileAndPlan(selectedUid, editProfile, editLang, editTheme);
      profileDirtyRef.current = false;
      setProfileDirty(false);
      onToast(isBn ? 'ইউজারের প্রোফাইল ও প্ল্যান আপডেট হয়েছে!' : 'User profile & plan updated!');
      await loadGlobalData();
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
      docsMobilDirtyRef.current = false;
      setDocsMobilDirty(false);
      onToast(isBn ? 'গাড়ির কাগজপত্র ও মবিল তথ্য সেভ হয়েছে!' : 'Docs & Mobil service saved!');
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
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-x-border pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-x-border-strong bg-x-surface text-x-text transition hover:bg-x-hover"
            aria-label="Back to Dashboard"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-x-accent-fg" />
              <h1 className="text-lg font-extrabold tracking-tight text-x-text">
                {isBn ? 'এডমিন কন্ট্রোল প্যানেল' : 'Admin Control Panel'}
              </h1>
            </div>
            <p className="text-xs text-x-muted">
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
            className="flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-x-border-strong bg-x-surface px-3.5 py-2 text-xs font-bold text-x-text transition hover:bg-x-hover"
          >
            <UserPlus className="h-4 w-4 text-x-accent-fg" />
            <span>{isBn ? 'নতুন ইউজার' : 'Add User'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              void loadGlobalData();
              if (selectedUid) void loadSelectedBundle(selectedUid, true);
            }}
            disabled={loadingGlobal}
            className="flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-x-accent px-3.5 py-2 text-xs font-bold text-white transition hover:bg-x-accent-hover disabled:opacity-60"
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
          className="rounded-2xl border border-x-border bg-x-surface p-4 text-left transition hover:border-x-accent-border"
        >
          <div className="flex items-center justify-between text-xs text-x-muted">
            <span>{isBn ? 'মোট ইউজার' : 'Registered Users'}</span>
            <Users className="h-4 w-4 text-x-accent-fg" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-x-text tabular-nums">{kpis.totalUsers}</div>
          <div className="mt-1 text-[11px] text-x-muted tabular-nums">
            {kpis.activeUsers} {isBn ? 'সক্রিয় প্ল্যান' : 'active plans'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSection('PAYMENTS')}
          className="rounded-2xl border border-x-border bg-x-surface p-4 text-left transition hover:border-x-accent-border"
        >
          <div className="flex items-center justify-between text-xs text-x-muted">
            <span>{isBn ? 'পেন্ডিং পেমেন্ট' : 'Pending TrxID'}</span>
            <CreditCard className="h-4 w-4 text-x-accent-fg" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-x-text tabular-nums">{kpis.pendingPays}</div>
          <div className="mt-1 text-[11px] text-x-muted tabular-nums">
            {kpis.totalPays} {isBn ? 'মোট রিকোয়েস্ট' : 'total requests'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSection('MESSAGES')}
          className="rounded-2xl border border-x-border bg-x-surface p-4 text-left transition hover:border-x-accent-border"
        >
          <div className="flex items-center justify-between text-xs text-x-muted">
            <span>{isBn ? 'অপঠিত রিপ্লাই' : 'Unread Replies'}</span>
            <MessageSquare className="h-4 w-4 text-x-accent-fg" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-x-text tabular-nums">{kpis.unreadReplies}</div>
          <div className="mt-1 text-[11px] text-x-muted tabular-nums">
            {kpis.totalMessages} {isBn ? 'মোট মেসেজ' : 'total messages'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSection('MESSAGES')}
          className="rounded-2xl border border-x-accent-border bg-x-accent-soft p-4 text-left transition hover:bg-x-hover"
        >
          <div className="flex items-center justify-between text-xs font-bold text-x-accent-fg">
            <span>{isBn ? 'অথরিটি বার্তা' : 'Authority Notice'}</span>
            <Send className="h-4 w-4" />
          </div>
          <div className="mt-2 text-sm font-extrabold text-x-text">
            {isBn ? 'ড্যাশবোর্ডে মেসেজ পাঠান' : 'Message User Dashboards'}
          </div>
          <div className="mt-1 text-[11px] text-x-muted">
            {isBn ? 'সরাসরি বা সব ইউজারকে ব্রডকাস্ট' : 'Direct or broadcast with reply thread'}
          </div>
        </button>
      </div>

      {/* Segmented Navigation Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-x-border bg-x-surface p-1">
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
                ? 'bg-x-accent text-white'
                : 'text-x-muted hover:text-x-text'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {[loadError, userListError].filter(Boolean).map((error) => (
        <div
          key={error}
          className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-xs font-semibold text-red-500"
        >
          {error}
        </div>
      ))}

      {/* SECTION 1: USERS & FULL CRUD INSPECTOR */}
      {section === 'USERS' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left Column: Users Directory */}
          <aside className="rounded-2xl border border-x-border bg-x-surface p-4 lg:col-span-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-x-muted" />
              <input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder={isBn ? 'নাম, ইমেইল, ফোন বা প্লেট খুঁজুন...' : 'Search name, email, phone, plate...'}
                className="w-full rounded-xl border border-x-border-strong bg-x-bg py-2.5 pl-9 pr-3 text-xs text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>

            <div className="mt-2.5 flex gap-1 rounded-lg border border-x-border bg-x-bg p-1">
              {(['ALL', 'ACTIVE', 'EXPIRED'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setUserFilter(f)}
                  className={`flex-1 whitespace-nowrap rounded-md py-1.5 text-[11px] font-bold transition ${
                    userFilter === f
                      ? 'bg-x-accent text-white'
                      : 'text-x-muted hover:text-x-text'
                  }`}
                >
                  {f === 'ALL' ? (isBn ? 'সব' : 'All') : f === 'ACTIVE' ? (isBn ? 'সক্রিয়' : 'Active') : isBn ? 'মেয়াদোত্তীর্ণ' : 'Expired'}
                </button>
              ))}
            </div>

            <div className="mt-3 max-h-[540px] divide-y divide-x-border overflow-y-auto">
              {loadingGlobal || !usersReady ? (
                <div className="space-y-2 py-4">
                  {[1, 2, 3, 4].map((n) => (
                    <div key={n} className="h-14 animate-pulse rounded-xl bg-x-hover" />
                  ))}
                </div>
              ) : filteredUsers.length === 0 ? (
                <div className="py-10 text-center text-xs text-x-muted">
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
                      className={`flex w-full items-start justify-between gap-2 rounded-xl px-3 py-3 text-left transition ${
                        selected
                          ? 'bg-x-accent-soft'
                          : 'hover:bg-x-hover'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className={`truncate text-sm font-bold ${selected ? 'text-x-accent-fg' : 'text-x-text'}`}>
                          {u.profile.driverName || u.profile.driverEmail || u.uid}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-x-muted">
                          <span>{u.profile.driverEmail || u.profile.driverPhone || u.uid}</span>
                          {u.profile.carNumber && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>{u.profile.carNumber}</span>
                            </>
                          )}
                        </div>
                        <div className="mt-0.5 text-[11px] text-x-muted">
                          <span className="font-mono">{u.profile.userUniqueKey}</span>
                          <span aria-hidden="true"> · </span>
                          <span className={active ? 'font-semibold text-emerald-500' : 'font-semibold text-amber-500'}>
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
          <section className="rounded-2xl border border-x-border bg-x-surface p-4 lg:col-span-8">
            {!selectedUid || !bundle || !editProfile ? (
              <div className="flex min-h-[320px] flex-col items-center justify-center text-center text-xs text-x-muted">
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
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-x-border pb-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-base font-extrabold text-x-text">
                        {bundle.user.profile.driverName || bundle.user.uid}
                      </h2>
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-x-muted tabular-nums">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            isLiveSynced ? 'bg-emerald-500' : 'animate-pulse bg-amber-500'
                          }`}
                        />
                        <span>
                          {isLiveSynced
                            ? isBn
                              ? 'লাইভ সিঙ্ক'
                              : 'Live synced'
                            : isBn
                              ? 'সিঙ্ক হচ্ছে...'
                              : 'Syncing...'}
                        </span>
                        {lastSyncedAtMillis > 0 && (
                          <span>
                            <span aria-hidden="true"> · </span>
                            {formatSyncTimeLabel(lastSyncedAtMillis)}
                          </span>
                        )}
                      </span>
                    </div>
                    <p className="truncate text-xs text-x-muted">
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
                    className="flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-red-500/40 bg-x-bg px-3 py-1.5 text-xs font-bold text-red-500 transition hover:bg-red-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{isBn ? 'ইউজার মুছুন' : 'Delete User'}</span>
                  </button>
                </div>

                {/* Inspector Sub-Tabs */}
                <div className="flex gap-1 overflow-x-auto border-b border-x-border pb-2">
                  {(
                    [
                      ['PROFILE', isBn ? 'প্রোফাইল ও প্ল্যান' : 'Profile & Plan'],
                      ['TRIPS', `${isBn ? 'ট্রিপ' : 'Trips'} (${bundle.trips.length})`],
                      ['BOOKINGS', `${isBn ? 'বুকিং' : 'Bookings'} (${bundle.bookings.length})`],
                      ['DOCS_MOBIL', isBn ? 'কাগজ ও মবিল' : 'Docs & Mobil'],
                      ['PAYMENTS', `${isBn ? 'পেমেন্ট' : 'Payments'} (${bundle.paymentRequests.length})`],
                      ['MESSAGES', `${isBn ? 'মেসেজ' : 'Messages'} (${bundle.messages.length})`],
                      ['BACKUP', isBn ? 'ব্যাকআপ ও রিস্টোর' : 'Backup & Restore'],
                    ] as Array<[UserInspectorTab, string]>
                  ).map(([tKey, tLabel]) => (
                    <button
                      key={tKey}
                      type="button"
                      onClick={() => setInspectorTab(tKey)}
                      className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                        inspectorTab === tKey
                          ? 'bg-x-accent text-white'
                          : 'text-x-muted hover:bg-x-hover hover:text-x-text'
                      }`}
                    >
                      {tLabel}
                    </button>
                  ))}
                </div>

                {loadingBundle ? (
                  <div className="space-y-2.5 py-4">
                    {[1, 2, 3].map((n) => (
                      <div key={n} className="h-11 animate-pulse rounded-xl bg-x-hover" />
                    ))}
                  </div>
                ) : (
                  <>
                    {/* SUB-TAB 1: PROFILE, SUBSCRIPTION & DATABASE-SYNCED TRIPS */}
                    {inspectorTab === 'PROFILE' && (
                      <div className="space-y-5">
                        <div className="space-y-4">
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <label className="mb-1 block text-xs font-semibold text-x-text">{isBn ? 'ড্রাইভারের নাম' : 'Driver Name'}</label>
                              <input
                                value={editProfile.driverName}
                                onChange={(e) => updateEditProfile({ ...editProfile, driverName: e.target.value })}
                                className="w-full rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-sm text-x-text outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-semibold text-x-text">{isBn ? 'ফোন নম্বর' : 'Phone'}</label>
                              <input
                                value={editProfile.driverPhone}
                                onChange={(e) => updateEditProfile({ ...editProfile, driverPhone: e.target.value })}
                                className="w-full rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-sm text-x-text outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-semibold text-x-text">{isBn ? 'ইমেইল' : 'Email'}</label>
                              <input
                                value={editProfile.driverEmail}
                                onChange={(e) => updateEditProfile({ ...editProfile, driverEmail: e.target.value })}
                                className="w-full rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-sm text-x-text outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-semibold text-x-text">{isBn ? 'জন্ম তারিখ' : 'Birth Date'}</label>
                              <input
                                value={editProfile.birthDate}
                                onChange={(e) => updateEditProfile({ ...editProfile, birthDate: e.target.value })}
                                placeholder="DD-MM-YYYY"
                                className="w-full rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-semibold text-x-text">{isBn ? 'গাড়ির নাম' : 'Car Name'}</label>
                              <input
                                value={editProfile.carName}
                                onChange={(e) => updateEditProfile({ ...editProfile, carName: e.target.value })}
                                className="w-full rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-sm text-x-text outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-semibold text-x-text">{isBn ? 'মডেল ও নম্বর প্লেট' : 'Model & Plate'}</label>
                              <div className="grid grid-cols-2 gap-2">
                                <input
                                  value={editProfile.carModel}
                                  onChange={(e) => updateEditProfile({ ...editProfile, carModel: e.target.value })}
                                  placeholder="Model"
                                  className="rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                                />
                                <input
                                  value={editProfile.carNumber}
                                  onChange={(e) => updateEditProfile({ ...editProfile, carNumber: e.target.value })}
                                  placeholder="Plate"
                                  className="rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-semibold text-x-text">{isBn ? 'বিকাশ/নগদ নম্বর' : 'bKash Number'}</label>
                              <input
                                value={editProfile.bKashNumber}
                                onChange={(e) => updateEditProfile({ ...editProfile, bKashNumber: e.target.value })}
                                placeholder="017XXXXXXXX"
                                className="w-full rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-semibold text-x-text">{isBn ? 'এনআইডি নম্বর' : 'NID Number'}</label>
                              <input
                                value={editProfile.nidNumber}
                                onChange={(e) => updateEditProfile({ ...editProfile, nidNumber: e.target.value })}
                                placeholder="NID Number"
                                className="w-full rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-semibold text-x-text">{isBn ? 'ঠিকানা' : 'Address'}</label>
                              <input
                                value={editProfile.address}
                                onChange={(e) => updateEditProfile({ ...editProfile, address: e.target.value })}
                                placeholder="Dhaka, Bangladesh"
                                className="w-full rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-semibold text-x-text">{isBn ? 'জরুরী যোগাযোগ' : 'Emergency Contact'}</label>
                              <input
                                value={editProfile.emergencyContact}
                                onChange={(e) => updateEditProfile({ ...editProfile, emergencyContact: e.target.value })}
                                placeholder="Emergency Phone"
                                className="w-full rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                              />
                            </div>
                          </div>

                          {/* Verification Flags */}
                          <div className="flex flex-wrap gap-4 border-t border-x-border pt-3 text-xs text-x-text">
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
                                    updateEditProfile({ ...editProfile, [field]: e.target.checked })
                                  }
                                  className="h-4 w-4 accent-x-accent"
                                />
                                <span>{label}</span>
                              </label>
                            ))}
                          </div>

                          {/* Subscription & Plan Control */}
                          <div className="space-y-3 border-t border-x-border pt-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-extrabold text-x-text">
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
                                      updateEditProfile({
                                        ...editProfile,
                                        isFreeTrialActive: true,
                                        subscriptionExpiryMillis: nextExp,
                                        trialMonthsRemaining: Math.max(1, Math.round(Number(days) / 30)),
                                        currentPlanName: String(pTitle),
                                      });
                                    }}
                                    className="rounded-lg border border-x-border-strong bg-x-bg px-2.5 py-1 text-[11px] font-bold text-x-text transition hover:border-x-accent-border hover:text-x-accent-fg"
                                  >
                                    {lbl}
                                  </button>
                                ))}
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateEditProfile({
                                      ...editProfile,
                                      isFreeTrialActive: false,
                                      trialMonthsRemaining: 0,
                                      subscriptionExpiryMillis: Date.now() - 1000,
                                    })
                                  }
                                  className="rounded-lg border border-red-500/40 bg-x-bg px-2.5 py-1 text-[11px] font-bold text-red-500 transition hover:bg-red-500/10"
                                >
                                  {isBn ? 'বন্ধ করুন' : 'Expire'}
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                              <div>
                                <label className="mb-1 block text-xs font-semibold text-x-text">{isBn ? 'বর্তমান প্ল্যান' : 'Plan Name'}</label>
                                <input
                                  value={editProfile.currentPlanName}
                                  onChange={(e) => updateEditProfile({ ...editProfile, currentPlanName: e.target.value })}
                                  className="w-full rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-xs text-x-text outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-xs font-semibold text-x-text">{isBn ? 'মেয়াদ উত্তীর্ণ তারিখ' : 'Expiry Date'}</label>
                                <input
                                  type="date"
                                  value={toDateInput(editProfile.subscriptionExpiryMillis)}
                                  onChange={(e) =>
                                    updateEditProfile({
                                      ...editProfile,
                                      subscriptionExpiryMillis: e.target.value
                                        ? parseDateStringToMillis(e.target.value)
                                        : 0,
                                    })
                                  }
                                  className="w-full rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-xs text-x-text tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                                />
                              </div>
                              <div>
                                <label className="mb-1 block text-xs font-semibold text-x-text">{isBn ? 'অবস্থা' : 'Active Flag'}</label>
                                <select
                                  value={editProfile.isFreeTrialActive ? 'ACTIVE' : 'INACTIVE'}
                                  onChange={(e) =>
                                    updateEditProfile({
                                      ...editProfile,
                                      isFreeTrialActive: e.target.value === 'ACTIVE',
                                    })
                                  }
                                  className="w-full rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-xs font-bold text-x-text outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                                >
                                  <option value="ACTIVE">{isBn ? 'সক্রিয় (Active)' : 'Active'}</option>
                                  <option value="INACTIVE">{isBn ? 'নিষ্ক্রিয় (Inactive)' : 'Inactive'}</option>
                                </select>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            {profileDirty ? (
                              <div className="flex items-center gap-2 text-xs text-amber-500">
                                <span>{isBn ? 'প্রোফাইলে অসংরক্ষিত পরিবর্তন রয়েছে' : 'Unsaved profile edits'}</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    profileDirtyRef.current = false;
                                    setProfileDirty(false);
                                    setEditProfile(bundle.user.profile);
                                    setEditLang(bundle.user.language);
                                    setEditTheme(bundle.user.themeMode);
                                  }}
                                  className="text-x-accent-fg underline hover:opacity-80"
                                >
                                  {isBn ? 'বাতিল করুন' : 'Reset'}
                                </button>
                              </div>
                            ) : (
                              <span />
                            )}

                            <button
                              type="button"
                              disabled={savingProfile}
                              onClick={() => void handleSaveProfileAndPlan()}
                              className="flex min-h-[42px] items-center gap-2 rounded-xl bg-x-accent px-5 py-2.5 text-xs font-bold text-white transition hover:bg-x-accent-hover disabled:opacity-60"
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

                        {/* DATABASE-SYNCED TRIPS OVERVIEW (INLINE INSIDE PROFILE VIEW) */}
                        <div className="space-y-3 border-t border-x-border pt-5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-sm font-extrabold text-x-text">
                                  {isBn ? 'ডাটাবেস সিঙ্কড ট্রিপসমূহ' : 'Database-Synced Trips'}
                                </h3>
                                <span className="text-xs text-x-muted tabular-nums">
                                  <span>{bundle.trips.length} {isBn ? 'টি মোট' : 'total'}</span>
                                  {bundle.bookings.length > 0 && (
                                    <>
                                      <span aria-hidden="true"> · </span>
                                      <span>{bundle.bookings.length} {isBn ? 'বুকিং' : 'bookings'}</span>
                                    </>
                                  )}
                                </span>
                              </div>
                              <p className="mt-0.5 text-[11px] text-x-muted">
                                {isBn
                                  ? 'ফায়ারস্টোর থেকে রিয়েল-টাইমে সিঙ্ক হচ্ছে'
                                  : 'Live synchronized from Firestore in real time'}
                              </p>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setTripModalState({ open: true, trip: null })}
                                className="flex min-h-[38px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-x-accent px-3.5 py-2 text-xs font-bold text-white transition hover:bg-x-accent-hover"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                <span>{isBn ? 'ট্রিপ যোগ করুন' : 'Add Trip'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setInspectorTab('TRIPS')}
                                className="flex min-h-[38px] items-center gap-1 whitespace-nowrap shrink-0 rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-xs font-bold text-x-text transition hover:bg-x-hover"
                              >
                                <span>{isBn ? 'সব ট্রিপ ট্যাব' : 'Trips Tab'}</span>
                                <ChevronRight className="h-3.5 w-3.5 text-x-accent-fg" />
                              </button>
                            </div>
                          </div>

                          {/* Search & Month Filter */}
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <div className="relative flex-1">
                              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-x-muted" />
                              <input
                                value={tripSearch}
                                onChange={(e) => setTripSearch(e.target.value)}
                                placeholder={
                                  isBn
                                    ? 'রুট, তারিখ, যাত্রী বা নোট খুঁজুন...'
                                    : 'Search route, date, passenger, notes...'
                                }
                                className="min-h-[40px] w-full rounded-xl border border-x-border-strong bg-x-bg py-2 pl-9 pr-8 text-xs text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                              />
                              {tripSearch && (
                                <button
                                  type="button"
                                  onClick={() => setTripSearch('')}
                                  aria-label="Clear search"
                                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-x-muted hover:text-x-text"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>

                            <div className="relative sm:w-52">
                              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-x-muted" />
                              <select
                                value={tripMonthFilter}
                                onChange={(e) => setTripMonthFilter(e.target.value)}
                                aria-label={isBn ? 'মাস ফিল্টার' : 'Filter by month'}
                                className="min-h-[40px] w-full rounded-xl border border-x-border-strong bg-x-bg py-2 pl-9 pr-3 text-xs font-bold text-x-text outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                              >
                                <option value="ALL">
                                  {isBn ? 'সব মাস' : 'All Months'} ({bundle.trips.length})
                                </option>
                                {availableTripMonths.map((ym) => (
                                  <option key={ym} value={ym}>
                                    {formatYearMonthLabel(ym, isBn)}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          {/* Filtered Summary Metrics Strip (Single-Elevation Grid) */}
                          <div className="grid grid-cols-2 divide-y divide-x-border overflow-hidden rounded-xl border border-x-border bg-x-bg sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                            <div className="p-3">
                              <div className="text-[11px] font-medium text-x-muted">
                                {isBn ? 'ফিল্টারকৃত ট্রিপ' : 'Matching Trips'}
                              </div>
                              <div className="mt-1 text-base font-extrabold text-x-text tabular-nums">
                                {filteredTripMetrics.count}
                              </div>
                              <div className="mt-0.5 text-[11px] text-x-muted tabular-nums">
                                {filteredTripMetrics.kmDriven.toLocaleString()} km
                              </div>
                            </div>
                            <div className="p-3">
                              <div className="text-[11px] font-medium text-x-muted">
                                {isBn ? 'মোট আয়' : 'Income'}
                              </div>
                              <div className="mt-1 text-base font-extrabold text-x-text tabular-nums">
                                {formatTaka(filteredTripMetrics.income)}
                              </div>
                              <div className="mt-0.5 text-[11px] text-x-muted">
                                {tripMonthFilter === 'ALL'
                                  ? isBn
                                    ? 'সব সময়'
                                    : 'All time'
                                  : formatYearMonthLabel(tripMonthFilter, isBn)}
                              </div>
                            </div>
                            <div className="p-3">
                              <div className="text-[11px] font-medium text-x-muted">
                                {isBn ? 'খরচ ও কমিশন' : 'Expense & Comm.'}
                              </div>
                              <div className="mt-1 text-base font-extrabold text-x-text tabular-nums">
                                {formatTaka(filteredTripMetrics.expense)}
                              </div>
                              <div className="mt-0.5 text-[11px] text-x-muted">
                                {isBn ? 'ট্রিপ ব্যয় + মেরামত' : 'Trip exp. + maint.'}
                              </div>
                            </div>
                            <div className="p-3">
                              <div className="text-[11px] font-medium text-x-muted">
                                {isBn ? 'নিট লাভ' : 'Net Profit'}
                              </div>
                              <div
                                className={`mt-1 text-base font-extrabold tabular-nums ${
                                  filteredTripMetrics.profit >= 0
                                    ? 'text-emerald-500'
                                    : 'text-red-500'
                                }`}
                              >
                                {formatTaka(filteredTripMetrics.profit)}
                              </div>
                              <div className="mt-0.5 text-[11px] text-x-muted">
                                {isBn ? 'সর্বশেষ ডাটা' : 'Live total'}
                              </div>
                            </div>
                          </div>

                          {/* Recent / Matching Trips List */}
                          {bundle.trips.length === 0 ? (
                            <div className="flex flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-x-border-strong py-8 text-center">
                              <p className="text-xs text-x-muted">
                                {isBn
                                  ? 'এই ইউজারের ফায়ারস্টোর ডাটাবেসে এখনো কোনো ট্রিপ নেই।'
                                  : 'No trips are synced in Firestore for this user yet.'}
                              </p>
                              <button
                                type="button"
                                onClick={() => setTripModalState({ open: true, trip: null })}
                                className="flex min-h-[36px] items-center gap-1.5 rounded-xl bg-x-accent px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-x-accent-hover"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                <span>{isBn ? 'প্রথম ট্রিপ যোগ করুন' : 'Log First Trip'}</span>
                              </button>
                            </div>
                          ) : filteredTrips.length === 0 ? (
                            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-x-border-strong py-8 text-center">
                              <p className="text-xs text-x-muted">
                                {isBn
                                  ? 'সার্চ বা মাস ফিল্টারের সাথে কোনো ট্রিপ মেলেনি।'
                                  : 'No synced trips match your current search or month filter.'}
                              </p>
                              <button
                                type="button"
                                onClick={() => {
                                  setTripSearch('');
                                  setTripMonthFilter('ALL');
                                }}
                                className="rounded-lg border border-x-border-strong bg-x-bg px-3 py-1.5 text-xs font-bold text-x-text transition hover:bg-x-hover"
                              >
                                {isBn ? 'ফিল্টার রিসেট করুন' : 'Reset Filters'}
                              </button>
                            </div>
                          ) : (
                            <div>
                              <div className="divide-y divide-x-border border-t border-x-border">
                                {(showAllProfileTrips ? filteredTrips : filteredTrips.slice(0, 12)).map((t) => {
                                  const totalExpense = getTripTotalExpense(t);
                                  return (
                                    <div
                                      key={t.id}
                                      className="flex items-center justify-between gap-3 py-2.5 transition hover:bg-x-hover/60"
                                    >
                                      <div className="min-w-0 flex-1">
                                        <div className="truncate text-sm font-bold text-x-text">{t.place}</div>
                                        <div className="mt-0.5 text-[11px] text-x-muted tabular-nums">
                                          <span>{t.dateString}</span>
                                          {t.passengerName && (
                                            <>
                                              <span aria-hidden="true"> · </span>
                                              <span>{t.passengerName}</span>
                                            </>
                                          )}
                                          {t.kmDriven > 0 && (
                                            <>
                                              <span aria-hidden="true"> · </span>
                                              <span>{t.kmDriven} km</span>
                                            </>
                                          )}
                                          {totalExpense > 0 && (
                                            <>
                                              <span aria-hidden="true"> · </span>
                                              <span>{isBn ? 'ব্যয়' : 'Exp'} {formatTaka(totalExpense)}</span>
                                            </>
                                          )}
                                        </div>
                                        {t.description && (
                                          <p className="mt-0.5 truncate text-[11px] text-x-muted">
                                            {t.description}
                                          </p>
                                        )}
                                      </div>

                                      <div className="flex shrink-0 items-center gap-3">
                                        <div className="text-right tabular-nums">
                                          <div className="text-xs font-bold text-x-text">{formatTaka(t.rent)}</div>
                                          <div
                                            className={`text-[11px] font-semibold ${
                                              t.profit >= 0
                                                ? 'text-emerald-500'
                                                : 'text-red-500'
                                            }`}
                                          >
                                            {isBn ? 'লাভ' : 'Profit'} {formatTaka(t.profit)}
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-1">
                                          <button
                                            type="button"
                                            onClick={() => setTripModalState({ open: true, trip: t })}
                                            className="rounded-lg border border-x-border-strong bg-x-bg p-1.5 text-x-text transition hover:border-x-accent-border hover:text-x-accent-fg"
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
                                                },
                                              })
                                            }
                                            className="rounded-lg border border-red-500/40 bg-x-bg p-1.5 text-red-500 transition hover:bg-red-500/10"
                                            aria-label="Delete Trip"
                                          >
                                            <Trash2 className="h-3.5 w-3.5" />
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>

                              {filteredTrips.length > 12 && (
                                <div className="flex items-center justify-between border-t border-x-border pt-2.5 text-xs">
                                  <span className="text-x-muted tabular-nums">
                                    {showAllProfileTrips
                                      ? isBn
                                        ? `সব ${filteredTrips.length} টি ট্রিপ দেখানো হচ্ছে`
                                        : `Showing all ${filteredTrips.length} matching trips`
                                      : isBn
                                        ? `${filteredTrips.length} টির মধ্যে সাম্প্রতিক ১২টি`
                                        : `Showing latest 12 of ${filteredTrips.length} matching trips`}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setShowAllProfileTrips((v) => !v)}
                                    className="font-bold text-x-accent-fg hover:underline"
                                  >
                                    {showAllProfileTrips
                                      ? isBn
                                        ? 'কম দেখান'
                                        : 'Show Less'
                                      : isBn
                                        ? `সব ${filteredTrips.length} টি দেখুন`
                                        : `Show All (${filteredTrips.length})`}
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* SUB-TAB 2: TRIPS CRUD & MONTHLY FOLDERS */}
                    {inspectorTab === 'TRIPS' && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs text-x-muted tabular-nums">
                            <span>{filteredTrips.length} / {bundle.trips.length} {isBn ? 'টি ট্রিপ' : 'trips'}</span>
                            <span aria-hidden="true"> · </span>
                            <span>
                              {isBn ? 'মোট আয়' : 'Income'}:{' '}
                              {formatTaka(filteredTripMetrics.income)}
                            </span>
                            <span aria-hidden="true"> · </span>
                            <span>
                              {isBn ? 'মোট লাভ' : 'Profit'}:{' '}
                              {formatTaka(filteredTripMetrics.profit)}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="flex items-center gap-1 rounded-lg border border-x-border bg-x-bg p-1">
                              <button
                                type="button"
                                onClick={() => setTripViewMode('FOLDERS')}
                                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                                  tripViewMode === 'FOLDERS'
                                    ? 'bg-x-accent text-white'
                                    : 'text-x-muted hover:text-x-text'
                                }`}
                              >
                                {isBn ? 'মাসিক ফোল্ডার' : 'Monthly Folders'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setTripViewMode('LIST')}
                                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                                  tripViewMode === 'LIST'
                                    ? 'bg-x-accent text-white'
                                    : 'text-x-muted hover:text-x-text'
                                }`}
                              >
                                {isBn ? 'সব তালিকা' : 'All Trips'}
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => setTripModalState({ open: true, trip: null })}
                              className="flex min-h-[38px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-x-accent px-3.5 py-2 text-xs font-bold text-white transition hover:bg-x-accent-hover"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>{isBn ? 'ট্রিপ যোগ করুন' : 'Add Trip'}</span>
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-col gap-2 sm:flex-row">
                          <div className="relative flex-1">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-x-muted" />
                            <input
                              value={tripSearch}
                              onChange={(e) => setTripSearch(e.target.value)}
                              placeholder={
                                isBn
                                  ? 'রুট, তারিখ, যাত্রী বা নোট খুঁজুন...'
                                  : 'Search route, date, passenger, notes...'
                              }
                              className="min-h-[38px] w-full rounded-xl border border-x-border-strong bg-x-bg py-1.5 pl-9 pr-8 text-xs text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                            />
                            {tripSearch && (
                              <button
                                type="button"
                                onClick={() => setTripSearch('')}
                                aria-label="Clear search"
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-x-muted hover:text-x-text"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>

                          <div className="relative sm:w-48">
                            <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-x-muted" />
                            <select
                              value={tripMonthFilter}
                              onChange={(e) => setTripMonthFilter(e.target.value)}
                              aria-label={isBn ? 'মাস ফিল্টার' : 'Filter by month'}
                              className="min-h-[38px] w-full rounded-xl border border-x-border-strong bg-x-bg py-1.5 pl-9 pr-3 text-xs font-bold text-x-text outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                            >
                              <option value="ALL">
                                {isBn ? 'সব মাস' : 'All Months'} ({bundle.trips.length})
                              </option>
                              {availableTripMonths.map((ym) => (
                                <option key={ym} value={ym}>
                                  {formatYearMonthLabel(ym, isBn)}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {selectedMonthFolder && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-x-border bg-x-bg px-3.5 py-2.5">
                            <div className="flex items-center gap-2 min-w-0">
                              {tripViewMode === 'FOLDERS' && (
                                <button
                                  type="button"
                                  onClick={() => setTripMonthFilter('ALL')}
                                  className="flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-lg border border-x-border-strong bg-x-surface px-2.5 py-1 text-xs font-bold text-x-text transition hover:bg-x-hover"
                                >
                                  <ArrowLeft className="h-3.5 w-3.5" />
                                  <span>{isBn ? 'সব ফোল্ডার' : 'Folders'}</span>
                                </button>
                              )}
                              <div className="min-w-0">
                                <div className="truncate text-xs font-extrabold text-x-text">
                                  {selectedMonthFolder.label}
                                </div>
                                <div className="text-[11px] text-x-muted tabular-nums">
                                  {selectedMonthFolder.count} {isBn ? 'টি ট্রিপ' : 'trips'}
                                  <span aria-hidden="true"> · </span>
                                  <span>
                                    {isBn ? 'লাভ' : 'Profit'} {formatTaka(selectedMonthFolder.profit)}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                requestDeleteMonthFolder(
                                  selectedMonthFolder.ym,
                                  selectedMonthFolder.label,
                                  selectedMonthFolder.trips,
                                )
                              }
                              className="flex min-h-[36px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs font-bold text-red-500 transition hover:bg-red-500/20"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>
                                {isBn
                                  ? `মাসের সব মুছুন (${selectedMonthFolder.count})`
                                  : `Delete Month (${selectedMonthFolder.count})`}
                              </span>
                            </button>
                          </div>
                        )}

                        {bundle.trips.length === 0 ? (
                          <div className="py-10 text-center text-xs text-x-muted">
                            {isBn ? 'এই ইউজারের কোনো ট্রিপ নেই' : 'No trips recorded for this user yet'}
                          </div>
                        ) : tripViewMode === 'FOLDERS' && tripMonthFilter === 'ALL' && !tripSearch.trim() ? (
                          <div className="divide-y divide-x-border border-t border-x-border">
                            {monthlyTripFolders.map((folder) => (
                              <div
                                key={folder.ym}
                                className="flex flex-wrap items-center justify-between gap-3 py-3"
                              >
                                <button
                                  type="button"
                                  onClick={() => setTripMonthFilter(folder.ym)}
                                  className="flex min-w-0 flex-1 items-center gap-3 text-left transition hover:opacity-85"
                                >
                                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-x-border bg-x-bg text-x-accent-fg">
                                    <FolderOpen className="h-4 w-4" />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="truncate text-sm font-extrabold text-x-text">
                                      {folder.label}
                                    </div>
                                    <div className="mt-0.5 text-[11px] text-x-muted tabular-nums">
                                      <span>
                                        {folder.count} {isBn ? 'টি ট্রিপ' : 'trips'}
                                      </span>
                                      <span aria-hidden="true"> · </span>
                                      <span>
                                        {isBn ? 'আয়' : 'Income'} {formatTaka(folder.income)}
                                      </span>
                                      <span aria-hidden="true"> · </span>
                                      <span
                                        className={
                                          folder.profit >= 0 ? 'text-emerald-500' : 'text-red-500'
                                        }
                                      >
                                        {isBn ? 'লাভ' : 'Profit'} {formatTaka(folder.profit)}
                                      </span>
                                      {folder.kmDriven > 0 && (
                                        <>
                                          <span aria-hidden="true"> · </span>
                                          <span>{Math.round(folder.kmDriven)} km</span>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                </button>

                                <div className="flex shrink-0 items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setTripMonthFilter(folder.ym)}
                                    className="flex min-h-[36px] items-center gap-1 whitespace-nowrap rounded-xl border border-x-border-strong bg-x-bg px-3 py-1.5 text-xs font-bold text-x-text transition hover:bg-x-hover"
                                  >
                                    <span>{isBn ? 'দেখুন' : 'Open'}</span>
                                    <ChevronRight className="h-3.5 w-3.5 text-x-muted" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      requestDeleteMonthFolder(folder.ym, folder.label, folder.trips)
                                    }
                                    className="flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-red-500/40 bg-x-bg px-3 py-1.5 text-xs font-bold text-red-500 transition hover:bg-red-500/10"
                                    aria-label={`Delete all trips in ${folder.label}`}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    <span>{isBn ? 'সব মুছুন' : 'Delete Month'}</span>
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : filteredTrips.length === 0 ? (
                          <div className="py-10 text-center text-xs text-x-muted">
                            <p>{isBn ? 'ফিল্টারের সাথে কোনো ট্রিপ মেলেনি' : 'No matching trips for this filter'}</p>
                            <button
                              type="button"
                              onClick={() => {
                                setTripSearch('');
                                setTripMonthFilter('ALL');
                              }}
                              className="mt-2 rounded-lg border border-x-border-strong bg-x-bg px-3 py-1 text-xs font-bold text-x-text hover:bg-x-hover"
                            >
                              {isBn ? 'রিসেট করুন' : 'Reset Filters'}
                            </button>
                          </div>
                        ) : (
                          <div className="divide-y divide-x-border border-t border-x-border">
                            {filteredTrips.map((t) => (
                              <div key={t.id} className="flex items-center justify-between gap-3 py-3">
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-sm font-bold text-x-text">{t.place}</div>
                                  <div className="mt-0.5 text-[11px] text-x-muted tabular-nums">
                                    <span>{t.dateString}</span>
                                    <span aria-hidden="true"> · </span>
                                    <span>{isBn ? 'ভাড়া' : 'Rent'} {formatTaka(t.rent)}</span>
                                    <span aria-hidden="true"> · </span>
                                    <span className={t.profit >= 0 ? 'text-emerald-500' : 'text-red-500'}>
                                      {isBn ? 'লাভ' : 'Profit'} {formatTaka(t.profit)}
                                    </span>
                                    {t.kmDriven > 0 && (
                                      <>
                                        <span aria-hidden="true"> · </span>
                                        <span>{t.kmDriven} km</span>
                                      </>
                                    )}
                                  </div>
                                  {t.description && (
                                    <p className="mt-0.5 truncate text-[11px] text-x-muted">{t.description}</p>
                                  )}
                                </div>
                                <div className="flex shrink-0 items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setTripModalState({ open: true, trip: t })}
                                    className="rounded-lg border border-x-border-strong bg-x-bg p-2 text-x-text transition hover:border-x-accent-border hover:text-x-accent-fg"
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
                                        },
                                      })
                                    }
                                    className="rounded-lg border border-red-500/40 bg-x-bg p-2 text-red-500 transition hover:bg-red-500/10"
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
                          <span className="text-xs text-x-muted tabular-nums">
                            {bundle.bookings.length} {isBn ? 'টি অগ্রিম বুকিং' : 'bookings'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setBookingModalState({ open: true, booking: null })}
                            className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-x-accent px-3.5 py-2 text-xs font-bold text-white transition hover:bg-x-accent-hover"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>{isBn ? 'বুকিং যোগ করুন' : 'Add Booking'}</span>
                          </button>
                        </div>

                        {bundle.bookings.length === 0 ? (
                          <div className="py-10 text-center text-xs text-x-muted">
                            {isBn ? 'কোনো অগ্রিম বুকিং নেই' : 'No bookings recorded for this user'}
                          </div>
                        ) : (
                          <div className="divide-y divide-x-border border-t border-x-border">
                            {bundle.bookings.map((b) => (
                              <div key={b.id} className="flex items-center justify-between gap-3 py-3">
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-sm font-bold text-x-text">
                                    {b.passengerName} — {b.pickupLocation} → {b.dropLocation}
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-x-muted tabular-nums">
                                    <span>{b.tripDateString} {b.tripTimeString}</span>
                                    <span aria-hidden="true"> · </span>
                                    <span>{isBn ? 'ভাড়া' : 'Fare'} {formatTaka(b.totalFare)}</span>
                                    <span aria-hidden="true"> · </span>
                                    <span>{isBn ? 'বাকি' : 'Due'} {formatTaka(b.dueFare)}</span>
                                    <span aria-hidden="true"> · </span>
                                    <span className="font-bold text-x-accent-fg">{b.status}</span>
                                  </div>
                                </div>
                                <div className="flex shrink-0 items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setBookingModalState({ open: true, booking: b })}
                                    className="rounded-lg border border-x-border-strong bg-x-bg p-2 text-x-text transition hover:border-x-accent-border hover:text-x-accent-fg"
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
                                    className="rounded-lg border border-red-500/40 bg-x-bg p-2 text-red-500 transition hover:bg-red-500/10"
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
                          <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-x-text">
                            <FileText className="h-4 w-4 text-x-accent-fg" />
                            <span>{isBn ? 'গাড়ির কাগজপত্র' : 'Vehicle Legal Documents'}</span>
                          </div>
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            {(
                              [
                                ['taxTokenNumber', 'taxTokenExpiryMillis', 'Tax Token'],
                                ['fitnessNumber', 'fitnessExpiryMillis', 'Fitness Certificate'],
                                ['insuranceNumber', 'insuranceExpiryMillis', 'Insurance'],
                                ['drivingLicenseNumber', 'drivingLicenseExpiryMillis', 'Driving License'],
                              ] as const
                            ).map(([numKey, expKey, label]) => (
                              <div key={numKey} className="space-y-1.5 rounded-xl border border-x-border bg-x-bg p-3">
                                <div className="text-xs font-bold text-x-text">{label}</div>
                                <input
                                  value={editDocs[numKey]}
                                  onChange={(e) => updateEditDocs({ ...editDocs, [numKey]: e.target.value })}
                                  placeholder="Document Number"
                                  className="w-full rounded-lg border border-x-border-strong bg-x-surface px-2.5 py-1.5 text-xs text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                                />
                                <input
                                  type="date"
                                  value={toDateInput(editDocs[expKey])}
                                  onChange={(e) =>
                                    updateEditDocs({
                                      ...editDocs,
                                      [expKey]: e.target.value ? parseDateStringToMillis(e.target.value) : 0,
                                    })
                                  }
                                  className="w-full rounded-lg border border-x-border-strong bg-x-surface px-2.5 py-1.5 text-xs text-x-text tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                                />
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="border-t border-x-border pt-3">
                          <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-x-text">
                            <Car className="h-4 w-4 text-x-accent-fg" />
                            <span>{isBn ? 'ওডোমিটার ও মবিল সার্ভিস' : 'Odometer & Mobil Service'}</span>
                          </div>
                          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                            <div>
                              <label className="mb-1 block text-[11px] font-semibold text-x-text">Odometer (KM)</label>
                              <input
                                type="number"
                                value={editMobil.currentOdometerKm}
                                onChange={(e) =>
                                  updateEditMobil({ ...editMobil, currentOdometerKm: Number(e.target.value) || 0 })
                                }
                                className="w-full rounded-xl border border-x-border-strong bg-x-bg px-2.5 py-2 text-xs text-x-text tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] font-semibold text-x-text">Last Mobil KM</label>
                              <input
                                type="number"
                                value={editMobil.lastMobilChangeKm}
                                onChange={(e) =>
                                  updateEditMobil({ ...editMobil, lastMobilChangeKm: Number(e.target.value) || 0 })
                                }
                                className="w-full rounded-xl border border-x-border-strong bg-x-bg px-2.5 py-2 text-xs text-x-text tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] font-semibold text-x-text">Interval KM</label>
                              <input
                                type="number"
                                value={editMobil.mobilChangeIntervalKm}
                                onChange={(e) =>
                                  updateEditMobil({
                                    ...editMobil,
                                    mobilChangeIntervalKm: Math.max(100, Number(e.target.value) || 2500),
                                  })
                                }
                                className="w-full rounded-xl border border-x-border-strong bg-x-bg px-2.5 py-2 text-xs text-x-text tabular-nums outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] font-semibold text-x-text">Mobil Grade</label>
                              <input
                                value={editMobil.mobilBrandGrade}
                                onChange={(e) => updateEditMobil({ ...editMobil, mobilBrandGrade: e.target.value })}
                                placeholder="e.g. 10W-30"
                                className="w-full rounded-xl border border-x-border-strong bg-x-bg px-2.5 py-2 text-xs text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                              />
                            </div>
                          </div>
                          <textarea
                            rows={2}
                            value={editMobil.generalNotes}
                            onChange={(e) => updateEditMobil({ ...editMobil, generalNotes: e.target.value })}
                            placeholder={isBn ? 'সার্ভিস নোট' : 'Service notes'}
                            className="mt-2.5 w-full rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-xs text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          {docsMobilDirty ? (
                            <div className="flex items-center gap-2 text-xs text-amber-500">
                              <span>{isBn ? 'কাগজ বা মবিল তথ্যে অসংরক্ষিত পরিবর্তন রয়েছে' : 'Unsaved docs/service edits'}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  docsMobilDirtyRef.current = false;
                                  setDocsMobilDirty(false);
                                  setEditDocs(bundle.documents ?? EMPTY_DOCS);
                                  setEditMobil(bundle.mobilService ?? EMPTY_MOBIL);
                                }}
                                className="text-x-accent-fg underline hover:opacity-80"
                              >
                                {isBn ? 'বাতিল করুন' : 'Reset'}
                              </button>
                            </div>
                          ) : (
                            <span />
                          )}
                          <button
                            type="button"
                            disabled={savingDocsMobil}
                            onClick={() => void handleSaveDocsAndMobil()}
                            className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-x-accent px-4 py-2 text-xs font-bold text-white transition hover:bg-x-accent-hover disabled:opacity-60"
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
                          <span className="text-xs text-x-muted tabular-nums">
                            {bundle.paymentRequests.length} {isBn ? 'টি পেমেন্ট রেকর্ড' : 'payment records'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowAddPayForm((v) => !v)}
                            className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-x-accent px-3.5 py-2 text-xs font-bold text-white transition hover:bg-x-accent-hover"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>{isBn ? 'পেমেন্ট যোগ করুন' : 'Add Payment Record'}</span>
                          </button>
                        </div>

                        {showAddPayForm && (
                          <div className="space-y-2.5 rounded-xl border border-x-border-strong bg-x-bg p-3.5">
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                              <input
                                value={newPayTrx}
                                onChange={(e) => setNewPayTrx(e.target.value)}
                                placeholder="TrxID *"
                                className="rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 font-mono text-xs text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                              />
                              <input
                                value={newPayPlan}
                                onChange={(e) => setNewPayPlan(e.target.value)}
                                placeholder="Plan Name"
                                className="rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-xs text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                              />
                              <select
                                value={newPayStatus}
                                onChange={(e) => setNewPayStatus(e.target.value as PaymentRequestStatus)}
                                className="rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-xs font-bold text-x-text outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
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
                                className="flex-1 rounded-xl border border-x-border-strong bg-x-surface px-3 py-2 text-xs text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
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
                                className="rounded-xl bg-x-accent px-4 py-2 text-xs font-bold text-white transition hover:bg-x-accent-hover"
                              >
                                {isBn ? 'যোগ করুন' : 'Save'}
                              </button>
                            </div>
                          </div>
                        )}

                        {bundle.paymentRequests.length === 0 ? (
                          <div className="py-10 text-center text-xs text-x-muted">
                            {isBn ? 'কোনো TrxID পেমেন্ট রিকোয়েস্ট নেই' : 'No TrxID payment requests'}
                          </div>
                        ) : (
                          <div className="divide-y divide-x-border border-t border-x-border">
                            {bundle.paymentRequests.map((p) => (
                              <div key={p.docId} className="flex flex-wrap items-center justify-between gap-2 py-3">
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2 text-sm font-bold text-x-text">
                                    <span className="font-mono">{p.trxId}</span>
                                    <span className={`text-xs font-extrabold ${statusTextClass(p.status)}`}>
                                      {p.status}
                                    </span>
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-x-muted">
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
                                    className="rounded-lg bg-x-accent px-3 py-1.5 text-xs font-bold text-white transition hover:bg-x-accent-hover"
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
                                    className="rounded-lg border border-red-500/40 bg-x-bg p-1.5 text-red-500 transition hover:bg-red-500/10"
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
                          <span className="text-xs font-bold text-x-text">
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
                              className="rounded-lg border border-x-border-strong bg-x-bg px-2.5 py-1 text-[11px] font-bold text-x-accent-fg transition hover:bg-x-hover"
                            >
                              {isBn ? 'সব পঠিত হিসেবে চিহ্নিত করুন' : 'Mark Replies Read'}
                            </button>
                          )}
                        </div>

                        <div className="max-h-72 space-y-2.5 overflow-y-auto rounded-xl border border-x-border bg-x-bg p-3">
                          {bundle.messages.length === 0 ? (
                            <div className="py-6 text-center text-xs text-x-muted">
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
                                      ? 'border-x-accent-border bg-x-accent-soft'
                                      : 'border-x-border bg-x-surface'
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className={`text-xs font-extrabold ${isFromAdmin ? 'text-x-accent-fg' : 'text-x-text'}`}>
                                      {isFromAdmin ? 'Admin Authority' : m.senderName}
                                      <span className="ml-2 font-normal text-[11px] text-x-muted tabular-nums">
                                        {formatDateTimeReadable(m.createdAtMillis)}
                                      </span>
                                      {!isFromAdmin && !m.isReadByAdmin && (
                                        <span className="ml-2 text-[11px] font-bold text-amber-500">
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
                                        className="rounded p-1 text-x-muted transition hover:bg-x-hover hover:text-x-text"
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
                                        className="rounded p-1 text-red-500 transition hover:bg-red-500/10"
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
                                        className="w-full rounded-lg border border-x-border-strong bg-x-surface px-2.5 py-1.5 text-xs text-x-text outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                                      />
                                      <textarea
                                        rows={2}
                                        value={editMsgBody}
                                        onChange={(e) => setEditMsgBody(e.target.value)}
                                        className="w-full rounded-lg border border-x-border-strong bg-x-surface px-2.5 py-1.5 text-xs text-x-text outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                                      />
                                      <div className="flex gap-2">
                                        <button
                                          type="button"
                                          onClick={() => setEditingMsg(null)}
                                          className="rounded-lg border border-x-border-strong bg-x-bg px-3 py-1 text-[11px] font-semibold text-x-text hover:bg-x-hover"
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
                                          className="rounded-lg bg-x-accent px-3 py-1 text-[11px] font-bold text-white hover:bg-x-accent-hover"
                                        >
                                          Save
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <>
                                      {m.subject && (
                                        <div className="mt-1 text-xs font-bold text-x-text">{m.subject}</div>
                                      )}
                                      <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-x-text">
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
                            className="w-full rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-xs text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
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
                            className="w-full rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
                          />
                          <button
                            type="submit"
                            disabled={sendingDirect}
                            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-x-accent py-2.5 text-xs font-bold text-white transition hover:bg-x-accent-hover disabled:opacity-60"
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

                    {/* SUB-TAB 7: HYBRID BACKUP & RESTORE */}
                    {inspectorTab === 'BACKUP' && (
                      <AdminBackupRestorePanel
                        language={language}
                        adminEmail={adminEmail || ADMIN_EMAIL}
                        bundle={bundle}
                        onToast={onToast}
                        onRequestConfirm={(opts) =>
                          setConfirmState({
                            title: opts.title,
                            message: opts.message,
                            confirmLabel: opts.confirmLabel,
                            variant: opts.variant,
                            onConfirm: async () => {
                              await opts.onConfirm();
                              setConfirmState(null);
                            },
                          })
                        }
                        onAfterRestore={async () => {
                          await Promise.all([loadGlobalData(), loadSelectedBundle(bundle.user.uid)]);
                        }}
                      />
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
        <div className="rounded-2xl border border-x-border bg-x-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-x-border pb-3">
            <div className="flex items-center gap-1 rounded-lg border border-x-border bg-x-bg p-1">
              {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setPayFilter(st)}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-bold transition ${
                    payFilter === st
                      ? 'bg-x-accent text-white'
                      : 'text-x-muted hover:text-x-text'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-x-muted" />
              <input
                value={paySearch}
                onChange={(e) => setPaySearch(e.target.value)}
                placeholder={isBn ? 'TrxID, নাম বা কী খুঁজুন...' : 'Search TrxID, driver, key...'}
                className="w-full rounded-xl border border-x-border-strong bg-x-bg py-2 pl-9 pr-3 text-xs text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>
          </div>

          {filteredPayments.length === 0 ? (
            <div className="py-12 text-center text-xs text-x-muted">
              {isBn ? 'কোনো পেমেন্ট রিকোয়েস্ট পাওয়া যায়নি' : 'No matching payment requests'}
            </div>
          ) : (
            <div className="divide-y divide-x-border">
              {filteredPayments.map((p) => {
                const owner = userMap.get(p.ownerId);
                return (
                  <div
                    key={`${p.ownerId}_${p.docId}`}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-extrabold text-x-text">{p.trxId}</span>
                        <span className={`text-xs font-extrabold ${statusTextClass(p.status)}`}>
                          {p.status}
                        </span>
                        {p.screenshotAttached && (
                          <span className="text-[11px] text-x-muted">· Screenshot attached</span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-x-muted">
                        <span>{owner?.profile.driverName || p.ownerId}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{owner?.profile.driverEmail || p.userUniqueKey}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{p.planName || 'Subscription'}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="tabular-nums">{formatDateTimeReadable(p.createdAtMillis)}</span>
                      </div>
                      {p.adminNote && (
                        <div className="mt-0.5 text-[11px] text-x-muted">Note: {p.adminNote}</div>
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
                        className="rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-xs font-bold text-x-text transition hover:bg-x-hover"
                      >
                        {isBn ? 'ইউজার দেখুন' : 'Inspect'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setReviewPayment(p)}
                        className="flex items-center gap-1 rounded-xl bg-x-accent px-3.5 py-2 text-xs font-bold text-white transition hover:bg-x-accent-hover"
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
            className="space-y-3 rounded-2xl border border-x-border bg-x-surface p-4 lg:col-span-5"
          >
            <div className="flex items-center gap-2 border-b border-x-border pb-3">
              <Mail className="h-4 w-4 text-x-accent-fg" />
              <h2 className="text-sm font-extrabold text-x-text">
                {isBn ? 'Admin Authority ব্রডকাস্ট' : 'Broadcast as Admin Authority'}
              </h2>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-x-text">
                {isBn ? 'প্রাপক নির্বাচন করুন' : 'Target Audience'}
              </label>
              <select
                value={broadcastTarget}
                onChange={(e) => setBroadcastTarget(e.target.value as 'ALL' | 'ACTIVE' | 'EXPIRED')}
                className="w-full rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-xs font-bold text-x-text outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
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
              <label className="mb-1 block text-xs font-semibold text-x-text">{isBn ? 'বিষয়' : 'Subject'}</label>
              <input
                value={broadcastSubject}
                onChange={(e) => setBroadcastSubject(e.target.value)}
                placeholder={isBn ? 'যেমন: গুরুত্বপূর্ণ ঘোষণা' : 'e.g. Important System Notice'}
                className="w-full rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-xs text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-x-text">{isBn ? 'বার্তা *' : 'Message *'}</label>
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
                className="w-full rounded-xl border border-x-border-strong bg-x-bg px-3 py-2 text-sm text-x-text placeholder:text-x-muted outline-none focus:border-x-accent-border focus:ring-1 focus:ring-x-accent-border"
              />
            </div>

            <button
              type="submit"
              disabled={sendingBroadcast || users.length === 0}
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-x-accent py-2.5 text-xs font-bold text-white transition hover:bg-x-accent-hover disabled:opacity-60"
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
          <div className="rounded-2xl border border-x-border bg-x-surface p-4 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-x-border pb-3">
              <h2 className="text-sm font-extrabold text-x-text">
                {isBn ? 'ড্রাইভার কনভারসেশন ও রিপ্লাই' : 'Driver Conversations & Replies'}
              </h2>
              <span className="text-xs text-x-muted tabular-nums">
                {conversationThreads.length} {isBn ? 'টি থ্রেড' : 'threads'}
              </span>
            </div>

            {conversationThreads.length === 0 ? (
              <div className="py-12 text-center text-xs text-x-muted">
                {isBn
                  ? 'এখনো কোনো ড্রাইভার মেসেজ বা রিপ্লাই পাওয়া যায়নি'
                  : 'No driver message threads yet'}
              </div>
            ) : (
              <div className="divide-y divide-x-border">
                {conversationThreads.map((th) => {
                  const owner = userMap.get(th.uid);
                  return (
                    <div key={th.uid} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-sm font-bold text-x-text">
                          <span className="truncate">
                            {owner?.profile.driverName || owner?.profile.driverEmail || th.uid}
                          </span>
                          {th.unreadReplies > 0 && (
                            <span className="text-xs font-extrabold text-amber-500">
                              · {th.unreadReplies} {isBn ? 'নতুন রিপ্লাই' : 'unread reply'}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-x-muted">
                          <strong className="text-x-text">{th.latest.senderRole === 'ADMIN' ? 'Admin Authority' : th.latest.senderName}:</strong>{' '}
                          {th.latest.body}
                        </div>
                        <div className="mt-0.5 text-[11px] text-x-muted tabular-nums">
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
                        className="rounded-xl bg-x-accent px-3.5 py-2 text-xs font-bold text-white transition hover:bg-x-accent-hover"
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
          confirmLabel={confirmState.confirmLabel ?? (isBn ? 'হ্যাঁ, মুছে ফেলুন' : 'Delete')}
          cancelLabel={isBn ? 'বাতিল' : 'Cancel'}
          variant={confirmState.variant ?? 'danger'}
          onCancel={() => setConfirmState(null)}
          onConfirm={confirmState.onConfirm}
        />
      )}
    </div>
  );
}
