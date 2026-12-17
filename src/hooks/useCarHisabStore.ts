import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  getRedirectResult,
  linkWithCredential,
  onAuthStateChanged,
  reauthenticateWithPopup,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import type {
  AdminMessageEntity,
  AppLanguage,
  AppScreen,
  AppThemeMode,
  AvatarSourceMode,
  BookingEntity,
  BookingStatus,
  DashboardStats,
  DriveTrafficPreferences,
  ExportFormat,
  GoogleAuthErrorState,
  HydratedBackupPayload,
  MobilServiceInfo,
  MonthlySummaryData,
  TripEntity,
  TripFilter,
  UserProfile,
  VehicleDocuments,
} from '../types/carHisab';
import { ENGLISH_MONTHS, formatDateDdMmmYyyy } from '../i18n/appStrings';
import {
  createDefaultDocuments,
  createDefaultMobilService,
  createDefaultProfile,
  localStorageRepo,
  type LocalAccountSnapshot,
} from '../services/storage';
import { exportTripsToCsv, exportTripsToPdfPrint } from '../services/exportManager';
import { auth, authPersistenceReady, googleProvider, isQuotaExceededMessage } from '../firebase';
import { firestoreSync, type CloudAvatarState } from '../services/firestoreSync';
import { adminFirestore, isVerifiedAdminUser } from '../services/adminFirestore';
import { isValidCompressedAvatarDataUrl } from '../utils/avatarImage';
import { computeTripFinancials } from '../utils/tripMath';
import {
  extractFirebaseErrorCode,
  formatGoogleAuthError,
  formatEmailAuthError,
  isBenignGoogleAuthCancellation,
  isEmbeddedIframe,
} from '../utils/googleAuthError';

function buildLocalMigrationPayload(
  uid: string,
  snapshot: LocalAccountSnapshot,
  language: AppLanguage,
  themeMode: AppThemeMode,
): HydratedBackupPayload {
  return {
    meta: {
      app: 'CarHisab',
      version: 1,
      exportedAt: new Date().toISOString(),
      targetUserId: uid,
      counts: {
        trips: snapshot.trips.length,
        bookings: snapshot.bookings.length,
        hasDocuments: true,
        hasMobilService: true,
      },
    },
    sourceKind: 'CLOUD_SNAPSHOT',
    profile: snapshot.profile,
    language,
    themeMode,
    trips: snapshot.trips,
    bookings: snapshot.bookings,
    documents: snapshot.documents,
    mobilService: snapshot.mobilService,
  };
}

export function parseDateStringToMillis(dateStr: string): number {
  const trimmed = dateStr.trim();
  if (!trimmed) return Date.now();
  // Try YYYY-MM-DD directly as local date
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const d = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]), 12, 0, 0);
    if (!Number.isNaN(d.getTime())) return d.getTime();
  }
  const ddmmyyyy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(trimmed);
  if (ddmmyyyy) {
    const d = new Date(Number(ddmmyyyy[3]), Number(ddmmyyyy[2]) - 1, Number(ddmmyyyy[1]), 12, 0, 0);
    if (!Number.isNaN(d.getTime())) return d.getTime();
  }
  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? Date.now() : parsed;
}

const BANGLA_DIGIT_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

const BANGLA_MONTHS_SEARCH = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

export function matchesTripSearch(trip: TripEntity, rawQuery: string): boolean {
  const q = rawQuery.trim();
  if (!q) return true;
  const qLower = q.toLowerCase();

  if (
    trip.place.toLowerCase().includes(qLower) ||
    trip.description.toLowerCase().includes(qLower) ||
    trip.dateString.toLowerCase().includes(qLower)
  ) {
    return true;
  }

  const normalizedQuery = q
    .split('')
    .map((ch) => BANGLA_DIGIT_MAP[ch] ?? ch)
    .join('');

  if (normalizedQuery !== q) {
    const normLower = normalizedQuery.toLowerCase();
    if (
      trip.place.toLowerCase().includes(normLower) ||
      trip.description.toLowerCase().includes(normLower) ||
      trip.dateString.toLowerCase().includes(normLower)
    ) {
      return true;
    }
  }

  const d = new Date(trip.dateMillis > 0 ? trip.dateMillis : Date.now());
  const day = d.getDate();
  const month = d.getMonth() + 1;
  const year = d.getFullYear();

  const bMonth = BANGLA_MONTHS_SEARCH[month - 1] || '';
  const eMonth = ENGLISH_MONTHS[month - 1] || '';

  if (bMonth.toLowerCase().includes(qLower) || eMonth.toLowerCase().includes(qLower)) {
    return true;
  }

  const pad2 = (n: number) => String(n).padStart(2, '0');
  const candidates = [
    `${pad2(day)}/${pad2(month)}/${year}`,
    `${pad2(day)}-${pad2(month)}-${year}`,
    `${day}/${month}`,
    `${pad2(day)}/${pad2(month)}`,
    `${day} ${eMonth}`.toLowerCase(),
    `${day} ${bMonth}`.toLowerCase(),
    String(year),
  ];

  const normLower = normalizedQuery.toLowerCase();
  return candidates.some((c) => c.includes(normLower) || c.includes(qLower));
}

export function validateTrip(trip: TripEntity): string | null {
  if (!trip.dateString.trim() || trip.dateMillis <= 0) {
    return 'সঠিক তারিখ নির্বাচন করুন (Invalid trip date).';
  }
  if (!trip.place.trim()) {
    return 'গন্তব্য বা জায়গার নাম দিন (Place name required).';
  }
  if (!trip.userId.trim()) {
    return 'ইউজার তথ্য পাওয়া যায়নি (User ID missing).';
  }
  if (!trip.vehicleId.trim()) {
    return 'গাড়ির তথ্য পাওয়া যায়নি (Vehicle ID missing).';
  }
  if (!Number.isFinite(trip.rent) || trip.rent < 0) {
    return 'সঠিক ভাড়ার পরিমাণ দিন (Rent cannot be negative).';
  }
  if (
    !Number.isFinite(trip.driverCommissionPercent) ||
    trip.driverCommissionPercent < 0 ||
    trip.driverCommissionPercent > 100
  ) {
    return 'কমিশন ০% থেকে ১০০% এর মধ্যে হতে হবে (Commission must be between 0% and 100%).';
  }
  if (!Number.isFinite(trip.driverCommissionAmount) || trip.driverCommissionAmount < 0) {
    return 'কমিশনের পরিমাণ ঋণাত্মক হতে পারবে না (Commission amount cannot be negative).';
  }
  if (!Number.isFinite(trip.gratuity) || trip.gratuity < 0) {
    return 'ট্রিপ খরচ ঋণাত্মক হতে পারবে না (Trip expense cannot be negative).';
  }
  if (!Number.isFinite(trip.maintenanceCost) || trip.maintenanceCost < 0) {
    return 'মেইনটেনেন্স খরচ ঋণাত্মক হতে পারবে না (Maintenance cost cannot be negative).';
  }
  if (!Number.isFinite(trip.kmDriven) || trip.kmDriven < 0) {
    return 'দূরত্ব (KM) ঋণাত্মক হতে পারবে না (Distance cannot be negative).';
  }
  return null;
}

export function useCarHisabStore() {
  const [currentScreen, setCurrentScreen] = useState<AppScreen>('SPLASH');
  const [allTripsTargetFolder, setAllTripsTargetFolder] = useState<{ year: number; month: number } | null>(null);

  const [language, setLanguageState] = useState<AppLanguage>(() => localStorageRepo.getLanguage());
  const [themeMode, setThemeModeState] = useState<AppThemeMode>(() => localStorageRepo.getThemeMode());
  const [userProfile, setUserProfileState] = useState<UserProfile>(() => localStorageRepo.getProfile());
  const [vehicleDocuments, setVehicleDocumentsState] = useState<VehicleDocuments>(() =>
    localStorageRepo.getDocuments(),
  );
  const [mobilServiceInfo, setMobilServiceInfoState] = useState<MobilServiceInfo>(() =>
    localStorageRepo.getMobilService(),
  );
  const [allTrips, setAllTripsState] = useState<TripEntity[]>(() => localStorageRepo.getTrips());
  const [allBookings, setAllBookingsState] = useState<BookingEntity[]>(() => localStorageRepo.getBookings());
  const [lastBackupTime, setLastBackupTimeState] = useState<number>(() => localStorageRepo.getLastBackupTime());
  const [driveModeActive, setDriveModeActive] = useState(false);
  const [driveTrafficPrefs, setDriveTrafficPrefsState] = useState<DriveTrafficPreferences>(() =>
    localStorageRepo.getDriveTrafficPrefs(),
  );

  const updateDriveTrafficPrefs = useCallback((next: DriveTrafficPreferences) => {
    setDriveTrafficPrefsState(next);
    localStorageRepo.setDriveTrafficPrefs(next);
  }, []);

  const [selectedMonthOffset, setSelectedMonthOffset] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<TripFilter>('ALL');

  // Add Trip Form state
  const [tripDate, setTripDate] = useState(() => formatDateDdMmmYyyy(Date.now()));
  const [tripPlace, setTripPlace] = useState('');
  const [rentInput, setRentInput] = useState('');
  const [commissionPercentInput, setCommissionPercentInput] = useState('');
  const [gratuityInput, setGratuityInput] = useState('');
  const [maintenanceInput, setMaintenanceInput] = useState('');
  const [kmInput, setKmInput] = useState('');
  const [descInput, setDescInput] = useState('');
  const [passengerNameInput, setPassengerNameInput] = useState('');
  const [passengerPhoneInput, setPassengerPhoneInput] = useState('');

  // Subscription state
  const [trxId, setTrxId] = useState('');
  const [screenshotAttached, setScreenshotAttached] = useState(false);

  // Firebase Auth Readiness Gate & Cloud Sync state
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [isCloudSyncing, setIsCloudSyncing] = useState(false);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState(false);
  const [isEmailAuthBusy, setIsEmailAuthBusy] = useState(false);
  const [pendingEmailVerification, setPendingEmailVerification] = useState<string | null>(() =>
    localStorageRepo.getPendingEmailVerification(),
  );
  const [isLinkingPassword, setIsLinkingPassword] = useState(false);
  const [googleAuthError, setGoogleAuthError] = useState<GoogleAuthErrorState | null>(null);
  const [cloudSyncWarning, setCloudSyncWarning] = useState<string | null>(null);
  const [adminMessages, setAdminMessages] = useState<AdminMessageEntity[]>([]);
  const [liveCloudUid, setLiveCloudUid] = useState<string | null>(null);
  const hydratedUidRef = useRef<string | null>(null);
  const hydrationLockRef = useRef<{ uid: string; promise: Promise<boolean> } | null>(null);
  const googleSignInLockRef = useRef(false);
  const emailAuthLockRef = useRef(false);
  const cloudAvatarRef = useRef<CloudAvatarState | null>(null);
  const cloudPhotoUrlRef = useRef<string | null>(null);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const clearGoogleAuthError = useCallback(() => {
    setGoogleAuthError(null);
  }, []);

  const handleCloudAsyncError = useCallback(
    (err: unknown) => {
      if (isQuotaExceededMessage(err)) {
        showToast(
          language === 'BANGLA'
            ? 'ফায়ারবেস ফ্রি কোটা শেষ হয়েছে। আগামীকাল (Pacific মধ্যরাত) রিসেট হবে।'
            : 'Firestore daily free quota exceeded. Resets tomorrow at midnight Pacific.',
        );
      }
      console.error(err);
    },
    [language, showToast],
  );

  const buildGoogleMergedLocalProfile = useCallback(
    (user: FirebaseUser, baseProfile: UserProfile): UserProfile => {
      const cleanEmail = (user.email || '').trim().toLowerCase();
      const hasCustomLocal =
        baseProfile.avatarSourceMode === 'CUSTOM' &&
        isValidCompressedAvatarDataUrl(baseProfile.profileImageUri);
      const nextMode: AvatarSourceMode =
        baseProfile.avatarSourceMode === 'REMOVED'
          ? 'REMOVED'
          : hasCustomLocal
            ? 'CUSTOM'
            : 'GOOGLE';
      const nextPhotoUri =
        nextMode === 'REMOVED'
          ? null
          : nextMode === 'CUSTOM'
            ? baseProfile.profileImageUri
            : user.photoURL || baseProfile.profileImageUri || null;

      return {
        ...baseProfile,
        driverName: baseProfile.driverName || user.displayName || '',
        driverEmail: cleanEmail || baseProfile.driverEmail,
        savedEmail: cleanEmail || baseProfile.savedEmail,
        rememberEmail: true,
        profileImageUri: nextPhotoUri,
        avatarSourceMode: nextMode,
        isLoggedIn: true,
      };
    },
    [],
  );

  const resetSessionState = useCallback(
    (options?: { clearGuestStorage?: boolean; nextScope?: string }) => {
      const nextScope = options?.nextScope ?? 'guest';
      if (options?.clearGuestStorage) {
        localStorageRepo.clearScopeData('guest');
      }
      localStorageRepo.clearLegacyUnscopedData();
      localStorageRepo.setActiveScope(nextScope);

      hydratedUidRef.current = null;
      hydrationLockRef.current = null;
      cloudAvatarRef.current = null;
      cloudPhotoUrlRef.current = null;
      setLiveCloudUid(null);
      setAdminMessages([]);
      setGoogleAuthError(null);
      setCloudSyncWarning(null);
      setAllTripsTargetFolder(null);
      setSearchQuery('');
      setActiveFilter('ALL');
      setSelectedMonthOffset(0);

      setUserProfileState(createDefaultProfile());
      setVehicleDocumentsState(createDefaultDocuments());
      setMobilServiceInfoState(createDefaultMobilService());
      setAllTripsState([]);
      setAllBookingsState([]);
      setLastBackupTimeState(0);
    },
    [],
  );

  const hydrateOrSeedCloudUser = useCallback(
    async (user: FirebaseUser): Promise<boolean> => {
      const targetScope = localStorageRepo.scopeForUid(user.uid);
      const prevScope = localStorageRepo.getActiveScope();
      const isAccountSwitch = prevScope !== targetScope;

      if (isAccountSwitch) {
        localStorageRepo.clearLegacyUnscopedData();
        localStorageRepo.setActiveScope(targetScope);
        cloudAvatarRef.current = null;
        cloudPhotoUrlRef.current = null;
        setLiveCloudUid(null);
        setAdminMessages([]);
        setUserProfileState(localStorageRepo.getProfile(targetScope));
        setVehicleDocumentsState(localStorageRepo.getDocuments(targetScope));
        setMobilServiceInfoState(localStorageRepo.getMobilService(targetScope));
        setAllTripsState(localStorageRepo.getTrips(targetScope));
        setAllBookingsState(localStorageRepo.getBookings(targetScope));
        setLastBackupTimeState(localStorageRepo.getLastBackupTime(targetScope));
      }

      const fallbackCompleted = Boolean(localStorageRepo.getProfile(targetScope).isProfileCompleted);
      if (!user.emailVerified) {
        const verificationEmail = user.email || '';
        if (verificationEmail) {
          localStorageRepo.setPendingEmailVerification(verificationEmail);
          setPendingEmailVerification(verificationEmail);
        }
        setCloudSyncWarning(
          language === 'BANGLA'
            ? 'ক্লাউডে সেভ করতে ইমেইল যাচাই করুন।'
            : 'Verify your email before saving to Firestore.',
        );
        return fallbackCompleted;
      }

      if (hydrationLockRef.current?.uid === user.uid) {
        return hydrationLockRef.current.promise;
      }

      const promise = (async (): Promise<boolean> => {
        setIsCloudSyncing(true);
        try {
          // Firestore rules check the ID token's email_verified claim. After an email/password
          // user verifies, reload() updates user.emailVerified but the cached token keeps the
          // stale claim until it is force-refreshed, which makes every Firestore call fail.
          const tokenResult = await user.getIdTokenResult();
          if (tokenResult.claims.email_verified !== true) {
            await user.getIdToken(true);
          }
          let bundle = await firestoreSync.loadUserCloudBundle(user.uid);
          const pendingMigration = localStorageRepo.getPendingAuthMigration(user.uid);
          if (pendingMigration && pendingMigration.email === (user.email || '').trim().toLowerCase()) {
            await firestoreSync.ensureUserDocument(
              user.uid,
              pendingMigration.snapshot.profile,
              localStorageRepo.getLanguage(),
              localStorageRepo.getThemeMode(),
            );
            await adminFirestore.restoreUserFromBackup({
              targetUid: user.uid,
              payload: buildLocalMigrationPayload(
                user.uid,
                pendingMigration.snapshot,
                localStorageRepo.getLanguage(),
                localStorageRepo.getThemeMode(),
              ),
              mode: 'MERGE_SKIP',
            });

            if (bundle.existsInCloud && bundle.profile) {
              const localProfile = pendingMigration.snapshot.profile;
              const cloudProfile = bundle.profile;
              const profileForBackfill: UserProfile = {
                ...localProfile,
                ...cloudProfile,
                carName: cloudProfile.carName?.trim() || localProfile.carName,
                carModel: cloudProfile.carModel?.trim() || localProfile.carModel,
                carNumber: cloudProfile.carNumber?.trim() || localProfile.carNumber,
                driverName: cloudProfile.driverName?.trim() || localProfile.driverName,
                driverNameBangla:
                  cloudProfile.driverNameBangla?.trim() || localProfile.driverNameBangla,
                driverNameEnglish:
                  cloudProfile.driverNameEnglish?.trim() || localProfile.driverNameEnglish,
                birthDate: cloudProfile.birthDate?.trim() || localProfile.birthDate,
                driverPhone: cloudProfile.driverPhone?.trim() || localProfile.driverPhone,
                driverEmail: cloudProfile.driverEmail?.trim() || localProfile.driverEmail,
              };
              await firestoreSync.syncProfileDetails(user.uid, profileForBackfill);
            }

            bundle = await firestoreSync.loadUserCloudBundle(user.uid);
            localStorageRepo.completePendingAuthMigration(user.uid);
          }

          if (!bundle.existsInCloud) {
            // Always start a brand-new Gmail account completely empty; never copy trips/profile from other accounts
            const freshBase: UserProfile = {
              ...createDefaultProfile(),
              driverName: '',
              userUniqueKey: `CH-${user.uid.slice(0, 6).toUpperCase()}`,
            };
            const cleanSeededProfile: UserProfile = {
              ...buildGoogleMergedLocalProfile(user, freshBase),
              isProfileCompleted: false,
              isLoggedIn: true,
            };
            const currentLang = localStorageRepo.getLanguage();
            const currentTheme = localStorageRepo.getThemeMode();
            const cleanDocs = createDefaultDocuments();
            const cleanMobil = createDefaultMobilService();

            await firestoreSync.ensureUserDocument(
              user.uid,
              cleanSeededProfile,
              currentLang,
              currentTheme,
            );

            cloudAvatarRef.current = null;
            cloudPhotoUrlRef.current = user.photoURL || null;
            setUserProfileState(cleanSeededProfile);
            localStorageRepo.setProfile(cleanSeededProfile, targetScope);
            setVehicleDocumentsState(cleanDocs);
            localStorageRepo.setDocuments(cleanDocs, targetScope);
            setMobilServiceInfoState(cleanMobil);
            localStorageRepo.setMobilService(cleanMobil, targetScope);
            setAllTripsState([]);
            localStorageRepo.setTrips([], targetScope);
            setAllBookingsState([]);
            localStorageRepo.setBookings([], targetScope);
            setLastBackupTimeState(0);
            localStorageRepo.setLastBackupTime(0, targetScope);
            setCloudSyncWarning(null);
            if (
              localStorageRepo.getPendingEmailVerification() ===
              (user.email || '').trim().toLowerCase()
            ) {
              localStorageRepo.clearPendingEmailVerification();
              setPendingEmailVerification(null);
            }
            hydratedUidRef.current = user.uid;
            setLiveCloudUid(user.uid);
            return false;
          }

          let resolvedCompleted = fallbackCompleted;
          if (bundle.profile) {
            const scopedProf = localStorageRepo.getProfile(targetScope);
            let nextUri: string | null = null;
            let nextMode: AvatarSourceMode = 'GOOGLE';
            let shouldBackfillAvatar = false;

            if (bundle.avatar) {
              nextMode = bundle.avatar.sourceMode;
              if (bundle.avatar.sourceMode === 'REMOVED') {
                nextUri = null;
              } else if (bundle.avatar.sourceMode === 'CUSTOM' && bundle.avatar.dataUrl) {
                nextUri = bundle.avatar.dataUrl;
              } else {
                nextUri = user.photoURL || bundle.profile.profileImageUri || null;
              }
            } else if (scopedProf.avatarSourceMode === 'REMOVED') {
              nextMode = 'REMOVED';
              nextUri = null;
              shouldBackfillAvatar = true;
            } else if (
              scopedProf.avatarSourceMode === 'CUSTOM' &&
              isValidCompressedAvatarDataUrl(scopedProf.profileImageUri)
            ) {
              nextMode = 'CUSTOM';
              nextUri = scopedProf.profileImageUri;
              shouldBackfillAvatar = true;
            } else {
              nextMode = 'GOOGLE';
              nextUri = user.photoURL || bundle.profile.profileImageUri || null;
            }

            if (shouldBackfillAvatar) {
              void firestoreSync
                .saveProfileAvatar(user.uid, {
                  dataUrl: nextMode === 'CUSTOM' ? (nextUri ?? '') : '',
                  sourceMode: nextMode,
                })
                .catch(handleCloudAsyncError);
            }

            resolvedCompleted = Boolean(bundle.profile.isProfileCompleted ?? false);
            const defaults = createDefaultProfile();
            const googleDisplayName = user.displayName?.trim() || '';
            const googleEmail = user.email?.trim().toLowerCase() || '';
            const needsIdentityBackfill =
              (!bundle.profile.driverName?.trim() && googleDisplayName) ||
              (!bundle.profile.driverEmail?.trim() && googleEmail);
            const merged: UserProfile = {
              ...defaults,
              ...bundle.profile,
              driverName: bundle.profile.driverName?.trim() || googleDisplayName || defaults.driverName,
              driverEmail: googleEmail || bundle.profile?.driverEmail || defaults.driverEmail,
              savedEmail: googleEmail || bundle.profile?.driverEmail || defaults.savedEmail,
              rememberEmail: true,
              profileImageUri: nextUri,
              avatarSourceMode: nextMode,
              isLoggedIn: true,
            };
            setUserProfileState(merged);
            localStorageRepo.setProfile(merged, targetScope);
            if (needsIdentityBackfill) {
              void firestoreSync.syncProfileDetails(user.uid, merged).catch(handleCloudAsyncError);
            }
          }

          cloudAvatarRef.current = bundle.avatar;
          cloudPhotoUrlRef.current =
            bundle.profile?.profileImageUri &&
            bundle.profile.profileImageUri.startsWith('http')
              ? bundle.profile.profileImageUri
              : null;

          if (bundle.language) {
            setLanguageState(bundle.language);
            localStorageRepo.setLanguage(bundle.language);
          }
          if (bundle.themeMode) {
            setThemeModeState(bundle.themeMode);
            localStorageRepo.setThemeMode(bundle.themeMode);
          }

          const resolvedDocs = bundle.documents ?? createDefaultDocuments();
          setVehicleDocumentsState(resolvedDocs);
          localStorageRepo.setDocuments(resolvedDocs, targetScope);

          const resolvedMobil = bundle.mobilService ?? createDefaultMobilService();
          setMobilServiceInfoState(resolvedMobil);
          localStorageRepo.setMobilService(resolvedMobil, targetScope);

          setAllTripsState(bundle.trips);
          localStorageRepo.setTrips(bundle.trips, targetScope);
          setAllBookingsState(bundle.bookings);
          localStorageRepo.setBookings(bundle.bookings, targetScope);

          setCloudSyncWarning(null);
          if (
            localStorageRepo.getPendingEmailVerification() ===
            (user.email || '').trim().toLowerCase()
          ) {
            localStorageRepo.clearPendingEmailVerification();
            setPendingEmailVerification(null);
          }
          hydratedUidRef.current = user.uid;
          setLiveCloudUid(user.uid);
          return resolvedCompleted;
        } catch (err) {
          handleCloudAsyncError(err);
          const isGoogleUser = user.providerData.some((p) => p.providerId === 'google.com');
          const methodBn = isGoogleUser ? 'Google' : 'ইমেইল';
          const methodEn = isGoogleUser ? 'Google' : 'email';
          setCloudSyncWarning(
            isQuotaExceededMessage(err)
              ? language === 'BANGLA'
                ? `${methodBn} লগইন সম্পন্ন হয়েছে, কিন্তু ফায়ারবেস ফ্রি কোটা শেষ থাকায় ক্লাউড সিঙ্ক অপেক্ষমাণ।`
                : `Signed in with ${methodEn}, but cloud sync is paused because the daily Firestore quota is reached.`
              : language === 'BANGLA'
                ? `${methodBn} লগইন সম্পন্ন হয়েছে, তবে ক্লাউড সিঙ্ক করা যায়নি। সেটিংস থেকে আবার চেষ্টা করুন।`
                : `Signed in with ${methodEn}, but cloud sync encountered an error. You can retry from Settings.`,
          );
          return fallbackCompleted;
        } finally {
          setIsCloudSyncing(false);
          if (hydratedUidRef.current !== user.uid && hydrationLockRef.current?.uid === user.uid) {
            hydrationLockRef.current = null;
          }
        }
      })();

      hydrationLockRef.current = { uid: user.uid, promise };
      return promise;
    },
    [buildGoogleMergedLocalProfile, handleCloudAsyncError, language],
  );

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        const activeScope = localStorageRepo.getActiveScope();
        if (activeScope.startsWith('uid:')) {
          resetSessionState({ clearGuestStorage: true, nextScope: 'guest' });
        } else {
          hydratedUidRef.current = null;
          hydrationLockRef.current = null;
          cloudAvatarRef.current = null;
          cloudPhotoUrlRef.current = null;
          setLiveCloudUid(null);
          setAdminMessages([]);
        }
      }
    });
    return unsubscribe;
  }, [resetSessionState]);

  const redirectCheckedRef = useRef(false);
  useEffect(() => {
    if (redirectCheckedRef.current) return;
    redirectCheckedRef.current = true;
    let cancelled = false;
    void getRedirectResult(auth)
      .then(async (cred) => {
        if (cancelled || !cred?.user) return;
        setGoogleAuthError(null);
        const completed = await hydrateOrSeedCloudUser(cred.user);
        if (cancelled) return;
        const cloudReady = hydratedUidRef.current === cred.user.uid;
        const currentLang = localStorageRepo.getLanguage();
        showToast(
          cloudReady
            ? currentLang === 'BANGLA'
              ? 'Google একাউন্ট ও ফায়ারবেস ক্লাউড সিঙ্ক যুক্ত হয়েছে!'
              : 'Signed in with Google & Firebase Cloud Sync active!'
            : currentLang === 'BANGLA'
              ? 'Google লগইন সম্পন্ন হয়েছে, তবে ক্লাউড সিঙ্ক করা যায়নি। সেটিংস থেকে আবার চেষ্টা করুন।'
              : 'Signed in with Google, but cloud sync failed. Retry from Settings.',
        );
        setCurrentScreen(completed ? 'DASHBOARD' : 'PROFILE_SETUP');
      })
      .catch((err) => {
        if (cancelled) return;
        const formatted = formatGoogleAuthError(err, localStorageRepo.getLanguage());
        setGoogleAuthError(formatted);
        showToast(formatted.title);
        if (!isBenignGoogleAuthCancellation(err)) {
          console.error('Google Redirect Sign-In error:', err);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [hydrateOrSeedCloudUser, showToast]);

  // Hydrate user data from Firestore once when verified Google user is authenticated
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) {
      return;
    }
    if (hydratedUidRef.current === firebaseUser.uid) return;
    void hydrateOrSeedCloudUser(firebaseUser);
  }, [authReady, firebaseUser, hydrateOrSeedCloudUser]);

  // Apply Dark / Light monochrome class on <html>
  const [systemPrefersDark, setSystemPrefersDark] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, []);

  const isDark = themeMode === 'DARK' || (themeMode === 'SYSTEM' && systemPrefersDark);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  const verifiedCloudUid =
    authReady && firebaseUser && firebaseUser.emailVerified ? firebaseUser.uid : null;

  const isAdminUser = useMemo(
    () => authReady && isVerifiedAdminUser(firebaseUser),
    [authReady, firebaseUser],
  );

  // Live Admin Authority messages subscription for authenticated verified user
  useEffect(() => {
    if (!verifiedCloudUid) {
      setAdminMessages([]);
      return;
    }
    const unsubscribe = adminFirestore.subscribeUserAdminMessages(
      verifiedCloudUid,
      (msgs) => setAdminMessages(msgs),
      (err) => {
        console.error('Admin messages listener error:', err);
      },
    );
    return unsubscribe;
  }, [verifiedCloudUid]);

  const firebaseUserRef = useRef<FirebaseUser | null>(firebaseUser);
  firebaseUserRef.current = firebaseUser;
  const languageRef = useRef<AppLanguage>(language);
  languageRef.current = language;
  const handleCloudAsyncErrorRef = useRef(handleCloudAsyncError);
  handleCloudAsyncErrorRef.current = handleCloudAsyncError;

  // Real-time Firestore live sync for user profile, trips, bookings, vehicle docs & mobil service
  useEffect(() => {
    if (!authReady || !verifiedCloudUid || liveCloudUid !== verifiedCloudUid) {
      return;
    }
    const unsubscribe = firestoreSync.subscribeUserCloudData(verifiedCloudUid, {
      onUserDoc: ({ profile, photoUrl, language: nextLang, themeMode: nextTheme }) => {
        const currentUser = firebaseUserRef.current;
        cloudPhotoUrlRef.current = photoUrl;
        setUserProfileState((prev) => {
          const av = cloudAvatarRef.current;
          let resolvedUri = prev.profileImageUri;
          let resolvedMode: AvatarSourceMode = prev.avatarSourceMode ?? 'GOOGLE';
          if (av) {
            resolvedMode = av.sourceMode;
            if (av.sourceMode === 'REMOVED') {
              resolvedUri = null;
            } else if (av.sourceMode === 'CUSTOM' && av.dataUrl) {
              resolvedUri = av.dataUrl;
            } else {
              resolvedUri = currentUser?.photoURL || photoUrl || null;
            }
          } else {
            resolvedMode = 'GOOGLE';
            resolvedUri = currentUser?.photoURL || photoUrl || prev.profileImageUri || null;
          }
          const merged: UserProfile = {
            ...prev,
            ...profile,
            driverEmail: currentUser?.email || profile.driverEmail || prev.driverEmail,
            savedEmail: currentUser?.email || prev.savedEmail,
            rememberEmail: true,
            profileImageUri: resolvedUri,
            avatarSourceMode: resolvedMode,
            isLoggedIn: true,
          };
          localStorageRepo.setProfile(merged);
          return merged;
        });
        if (nextLang) {
          setLanguageState(nextLang);
          localStorageRepo.setLanguage(nextLang);
        }
        if (nextTheme) {
          setThemeModeState(nextTheme);
          localStorageRepo.setThemeMode(nextTheme);
        }
        setCloudSyncWarning(null);
      },
      onAvatar: (av) => {
        const currentUser = firebaseUserRef.current;
        cloudAvatarRef.current = av;
        setUserProfileState((prev) => {
          let resolvedUri: string | null = prev.profileImageUri;
          let resolvedMode: AvatarSourceMode = prev.avatarSourceMode ?? 'GOOGLE';
          if (av) {
            resolvedMode = av.sourceMode;
            if (av.sourceMode === 'REMOVED') {
              resolvedUri = null;
            } else if (av.sourceMode === 'CUSTOM' && av.dataUrl) {
              resolvedUri = av.dataUrl;
            } else {
              resolvedUri = currentUser?.photoURL || cloudPhotoUrlRef.current || null;
            }
          }
          const merged: UserProfile = {
            ...prev,
            profileImageUri: resolvedUri,
            avatarSourceMode: resolvedMode,
          };
          localStorageRepo.setProfile(merged);
          return merged;
        });
      },
      onTrips: (trips) => {
        setAllTripsState(trips);
        localStorageRepo.setTrips(trips);
      },
      onBookings: (bookings) => {
        setAllBookingsState(bookings);
        localStorageRepo.setBookings(bookings);
      },
      onDocuments: (docs) => {
        setVehicleDocumentsState(docs);
        localStorageRepo.setDocuments(docs);
      },
      onMobilService: (mobil) => {
        setMobilServiceInfoState(mobil);
        localStorageRepo.setMobilService(mobil);
      },
      onError: (err) => {
        handleCloudAsyncErrorRef.current(err);
        if (isQuotaExceededMessage(err)) {
          setCloudSyncWarning(
            languageRef.current === 'BANGLA'
              ? 'ফায়ারবেস ফ্রি কোটা শেষ থাকায় লাইভ সিঙ্ক সাময়িক বন্ধ আছে।'
              : 'Live sync paused because the daily Firestore quota is reached.',
          );
        }
      },
    });
    return unsubscribe;
  }, [authReady, liveCloudUid, verifiedCloudUid]);

  const navigateTo = useCallback(
    (screen: AppScreen) => {
      if (screen === 'ADMIN_PANEL' && !isAdminUser) {
        return;
      }
      if (screen !== 'ALL_TRIPS') {
        setAllTripsTargetFolder(null);
      }
      setCurrentScreen(screen);
    },
    [isAdminUser],
  );

  const navigateToAllTripsMonth = useCallback((year: number, month: number) => {
    setAllTripsTargetFolder({ year, month });
    setCurrentScreen('ALL_TRIPS');
  }, []);

  const clearAllTripsTargetFolder = useCallback(() => {
    setAllTripsTargetFolder(null);
  }, []);

  const setLanguage = useCallback(
    (lang: AppLanguage) => {
      setLanguageState(lang);
      localStorageRepo.setLanguage(lang);
      if (verifiedCloudUid) {
        void firestoreSync
          .syncPreferences(verifiedCloudUid, lang, themeMode)
          .catch(handleCloudAsyncError);
      }
    },
    [handleCloudAsyncError, themeMode, verifiedCloudUid],
  );

  const setThemeMode = useCallback(
    (mode: AppThemeMode) => {
      setThemeModeState(mode);
      localStorageRepo.setThemeMode(mode);
      if (verifiedCloudUid) {
        void firestoreSync
          .syncPreferences(verifiedCloudUid, language, mode)
          .catch(handleCloudAsyncError);
      }
    },
    [handleCloudAsyncError, language, verifiedCloudUid],
  );

  const updateProfileState = useCallback((updater: (prev: UserProfile) => UserProfile) => {
    let computed!: UserProfile;
    setUserProfileState((prev) => {
      computed = updater(prev);
      localStorageRepo.setProfile(computed);
      return computed;
    });
    return computed;
  }, []);

  const currentUserId = useCallback(() => {
    return (
      userProfile.savedEmail.trim() ||
      userProfile.driverEmail.trim() ||
      userProfile.userUniqueKey.trim() ||
      'USR-84920'
    );
  }, [userProfile]);

  const currentVehicleId = useCallback(() => {
    return userProfile.carNumber.trim() || userProfile.carName.trim() || 'VH-DEFAULT';
  }, [userProfile]);

  const updateProfile = useCallback(
    (
      carName: string,
      carModel: string,
      carNumber: string,
      driverName: string,
      phone: string,
      email: string,
      profilePhotoUri?: string | null,
    ): Promise<boolean> => {
      const next = {
        ...userProfile,
        carName,
        carModel,
        carNumber,
        driverName,
        driverNameBangla: driverName,
        driverPhone: phone,
        driverEmail: email,
        profileImageUri:
          profilePhotoUri !== undefined ? profilePhotoUri : userProfile.profileImageUri,
        isProfileCompleted: true,
      };
      setUserProfileState(next);
      localStorageRepo.setProfile(next);
      if (verifiedCloudUid) {
        return (async () => {
          try {
            const alreadyExists = await firestoreSync.ensureUserDocument(
              verifiedCloudUid,
              next,
              language,
              themeMode,
            );
            if (alreadyExists) {
              await firestoreSync.syncProfileDetails(verifiedCloudUid, next);
            }
            setCloudSyncWarning(null);
            return true;
          } catch (error) {
            handleCloudAsyncError(error);
            setCloudSyncWarning(
              language === 'BANGLA'
                ? 'প্রোফাইলটি এই ডিভাইসে সংরক্ষিত, কিন্তু ক্লাউডে সেভ হয়নি। সেটিংস থেকে আবার সিঙ্ক করুন।'
                : 'Profile saved on this device, but not to the cloud. Retry cloud sync from Settings.',
            );
            return false;
          }
        })();
      }
      return Promise.resolve(true);
    },
    [handleCloudAsyncError, language, themeMode, userProfile, verifiedCloudUid],
  );

  const updateProfilePhoto = useCallback(
    async (photoUri: string | null, explicitMode?: AvatarSourceMode): Promise<boolean> => {
      const nextMode: AvatarSourceMode =
        photoUri === null
          ? 'REMOVED'
          : explicitMode ??
            (photoUri.startsWith('http://') || photoUri.startsWith('https://')
              ? 'GOOGLE'
              : 'CUSTOM');
      const next: UserProfile = {
        ...userProfile,
        profileImageUri: photoUri,
        avatarSourceMode: nextMode,
      };
      setUserProfileState(next);
      localStorageRepo.setProfile(next);

      if (verifiedCloudUid) {
        try {
          await firestoreSync.ensureUserDocument(verifiedCloudUid, next, language, themeMode);
          await firestoreSync.saveProfileAvatar(verifiedCloudUid, {
            dataUrl: nextMode === 'CUSTOM' ? (photoUri ?? '') : '',
            sourceMode: nextMode,
          });
          if (nextMode === 'REMOVED' || nextMode === 'GOOGLE') {
            await firestoreSync.syncProfileDetails(verifiedCloudUid, next);
          }
        } catch (err) {
          handleCloudAsyncError(err);
          return false;
        }
      }
      return true;
    },
    [handleCloudAsyncError, language, themeMode, userProfile, verifiedCloudUid],
  );

  const updateFullProfile = useCallback(
    (
      nameBangla: string,
      nameEnglish: string,
      birthdate: string,
      phone: string,
      email: string,
      carName?: string,
      carModel?: string,
      carNumber?: string,
    ) => {
      const next: UserProfile = {
        ...userProfile,
        driverName: nameBangla.trim() || nameEnglish.trim() || userProfile.driverName,
        driverNameBangla: nameBangla,
        driverNameEnglish: nameEnglish,
        birthDate: birthdate,
        driverPhone: phone,
        driverEmail: email,
        carName: carName ?? userProfile.carName,
        carModel: carModel ?? userProfile.carModel,
        carNumber: carNumber ?? userProfile.carNumber,
        isProfileCompleted: true,
        isLoggedIn: true,
      };
      setUserProfileState(next);
      localStorageRepo.setProfile(next);
      if (verifiedCloudUid) {
        void firestoreSync.syncProfileDetails(verifiedCloudUid, next).catch(handleCloudAsyncError);
      }
    },
    [handleCloudAsyncError, userProfile, verifiedCloudUid],
  );

  const updateRememberEmail = useCallback(
    (email: string, remember: boolean) => {
      updateProfileState((prev) => ({
        ...prev,
        rememberEmail: remember,
        savedEmail: remember ? email : '',
      }));
    },
    [updateProfileState],
  );

  const updateNidStatus = useCallback(
    (front: boolean, back: boolean, selfie: boolean) => {
      const next = {
        ...userProfile,
        nidFrontAttached: front,
        nidBackAttached: back,
        selfieAttached: selfie,
      };
      setUserProfileState(next);
      localStorageRepo.setProfile(next);
      if (verifiedCloudUid) {
        void firestoreSync.syncProfileDetails(verifiedCloudUid, next).catch(handleCloudAsyncError);
      }
    },
    [handleCloudAsyncError, userProfile, verifiedCloudUid],
  );

  const loginSuccess = useCallback(
    async (
      email: string,
      password: string,
    ): Promise<string | null> => {
      if (emailAuthLockRef.current) {
        return language === 'BANGLA' ? 'অনুরোধটি চলছে, অপেক্ষা করুন।' : 'Please wait for the current request.';
      }
      emailAuthLockRef.current = true;
      setIsEmailAuthBusy(true);
      setCloudSyncWarning(null);

      const cleanEmail = email.trim().toLowerCase();
      let user: FirebaseUser;
      try {
        await authPersistenceReady;
        try {
          user = (await signInWithEmailAndPassword(auth, cleanEmail, password)).user;
        } catch (signInError) {
          const legacyAccount = localStorageRepo.getLocalAccount(cleanEmail);
          const code = extractFirebaseErrorCode(signInError);
          if (
            !legacyAccount ||
            legacyAccount.password !== password ||
            (code !== 'auth/user-not-found' && code !== 'auth/invalid-credential')
          ) {
            return formatEmailAuthError(signInError, language);
          }

          const snapshot = localStorageRepo.snapshotLegacyAccount(
            cleanEmail,
            legacyAccount.phone,
            legacyAccount.birthDate || '',
          );
          try {
            user = (
              await createUserWithEmailAndPassword(auth, cleanEmail, password)
            ).user;
          } catch (createError) {
            return formatEmailAuthError(createError, language);
          }
          localStorageRepo.savePendingAuthMigration({
            uid: user.uid,
            email: cleanEmail,
            snapshot,
            legacyLocalAccount: true,
          });
        }

        setFirebaseUser(user);
        const legacyAccount = localStorageRepo.getLocalAccount(cleanEmail);
        if (
          legacyAccount?.password === password &&
          !localStorageRepo.getPendingAuthMigration(user.uid)
        ) {
          localStorageRepo.savePendingAuthMigration({
            uid: user.uid,
            email: cleanEmail,
            snapshot: localStorageRepo.snapshotLegacyAccount(
              cleanEmail,
              legacyAccount.phone,
              legacyAccount.birthDate || '',
            ),
            legacyLocalAccount: true,
          });
        }

        if (!user.emailVerified) {
          localStorageRepo.setPendingEmailVerification(cleanEmail);
          setPendingEmailVerification(cleanEmail);
          try {
            await sendEmailVerification(user);
          } catch (error) {
            return language === 'BANGLA'
              ? `যাচাইকরণ ইমেইল পাঠানো যায়নি: ${formatEmailAuthError(error, language)}`
              : `Could not send verification email: ${formatEmailAuthError(error, language)}`;
          }
          return null;
        }

        const completed = await hydrateOrSeedCloudUser(user);
        localStorageRepo.clearPendingEmailVerification();
        setPendingEmailVerification(null);
        navigateTo(completed ? 'DASHBOARD' : 'PROFILE_SETUP');
        return null;
      } catch (error) {
        return formatEmailAuthError(error, language);
      } finally {
        emailAuthLockRef.current = false;
        setIsEmailAuthBusy(false);
      }
    },
    [hydrateOrSeedCloudUser, language, navigateTo],
  );

  const signUpWithEmail = useCallback(
    async (
      email: string,
      password: string,
      phone: string,
      birthDate: string,
    ): Promise<string | null> => {
      if (emailAuthLockRef.current) {
        return language === 'BANGLA' ? 'অনুরোধটি চলছে, অপেক্ষা করুন।' : 'Please wait for the current request.';
      }
      emailAuthLockRef.current = true;
      setIsEmailAuthBusy(true);
      setCloudSyncWarning(null);

      const cleanEmail = email.trim().toLowerCase();
      try {
        if (localStorageRepo.getLocalAccount(cleanEmail)) {
          return language === 'BANGLA'
            ? 'এই ইমেইলের পুরোনো অ্যাকাউন্ট আছে। ডেটা মাইগ্রেট করতে Sign In থেকে আগের পাসওয়ার্ড ব্যবহার করুন।'
            : 'A legacy account already exists for this email. Use Sign In with its existing password to migrate it.';
        }

        await authPersistenceReady;
        const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        const user = credential.user;
        const scope = localStorageRepo.scopeForUid(user.uid);
        const profile: UserProfile = {
          ...createDefaultProfile(),
          driverName: '',
          driverEmail: cleanEmail,
          savedEmail: cleanEmail,
          driverPhone: phone.trim(),
          birthDate: birthDate.trim(),
          userUniqueKey: `CH-${user.uid.slice(0, 6).toUpperCase()}`,
          isLoggedIn: true,
          isProfileCompleted: false,
        };
        const snapshot: LocalAccountSnapshot = {
          profile,
          documents: localStorageRepo.getDocuments(scope),
          mobilService: localStorageRepo.getMobilService(scope),
          trips: localStorageRepo.getTrips(scope),
          bookings: localStorageRepo.getBookings(scope),
          lastBackupTime: localStorageRepo.getLastBackupTime(scope),
        };
        setFirebaseUser(user);
        localStorageRepo.savePendingAuthMigration({
          uid: user.uid,
          email: cleanEmail,
          snapshot,
          legacyLocalAccount: false,
        });
        localStorageRepo.setActiveScope(scope);
        setUserProfileState(profile);
        setVehicleDocumentsState(snapshot.documents);
        setMobilServiceInfoState(snapshot.mobilService);
        setAllTripsState(snapshot.trips);
        setAllBookingsState(snapshot.bookings);
        setLastBackupTimeState(snapshot.lastBackupTime);
        localStorageRepo.setPendingEmailVerification(cleanEmail);
        setPendingEmailVerification(cleanEmail);
        try {
          await sendEmailVerification(user);
        } catch (error) {
          return language === 'BANGLA'
            ? `অ্যাকাউন্ট তৈরি হয়েছে, কিন্তু যাচাইকরণ ইমেইল পাঠানো যায়নি: ${formatEmailAuthError(error, language)}`
            : `Account created, but the verification email could not be sent: ${formatEmailAuthError(error, language)}`;
        }
        return null;
      } catch (error) {
        return formatEmailAuthError(error, language);
      } finally {
        emailAuthLockRef.current = false;
        setIsEmailAuthBusy(false);
      }
    },
    [language],
  );

  const resendEmailVerification = useCallback(async (): Promise<string | null> => {
    const user = auth.currentUser;
    if (!user || user.emailVerified) {
      return language === 'BANGLA'
        ? 'যাচাই করার মতো কোনো অপেক্ষমাণ ইমেইল নেই।'
        : 'There is no pending email verification.';
    }
    try {
      await sendEmailVerification(user);
      return null;
    } catch (error) {
      return formatEmailAuthError(error, language);
    }
  }, [language]);

  const refreshEmailVerification = useCallback(async (): Promise<boolean> => {
    const user = auth.currentUser;
    if (!user) return false;
    try {
      await reload(user);
      const refreshedUser = auth.currentUser ?? user;
      if (refreshedUser.emailVerified) {
        await refreshedUser.getIdToken(true);
      }
      setFirebaseUser(refreshedUser);
      if (!refreshedUser.emailVerified) return false;
      const completed = await hydrateOrSeedCloudUser(refreshedUser);
      localStorageRepo.clearPendingEmailVerification();
      setPendingEmailVerification(null);
      navigateTo(completed ? 'DASHBOARD' : 'PROFILE_SETUP');
      return true;
    } catch (error) {
      handleCloudAsyncError(error);
      return false;
    }
  }, [handleCloudAsyncError, hydrateOrSeedCloudUser, navigateTo]);

  const sendPasswordReset = useCallback(
    async (email: string): Promise<string | null> => {
      try {
        await sendPasswordResetEmail(auth, email.trim().toLowerCase());
        return null;
      } catch (error) {
        return formatEmailAuthError(error, language);
      }
    },
    [language],
  );

  const linkPasswordToGoogleAccount = useCallback(
    async (password: string): Promise<string | null> => {
      const currentUser = auth.currentUser;
      if (
        !currentUser?.email ||
        !currentUser.emailVerified ||
        !currentUser.providerData.some((provider) => provider.providerId === 'google.com')
      ) {
        return language === 'BANGLA'
          ? 'পাসওয়ার্ড যুক্ত করতে আগে Google দিয়ে যাচাইকৃত লগইন করুন।'
          : 'Sign in with a verified Google account before adding a password.';
      }
      if (currentUser.providerData.some((provider) => provider.providerId === 'password')) {
        return language === 'BANGLA'
          ? 'এই অ্যাকাউন্টে পাসওয়ার্ড আগে থেকেই যুক্ত আছে।'
          : 'This account already has a password.';
      }

      setIsLinkingPassword(true);
      try {
        const reauthenticated = await reauthenticateWithPopup(currentUser, googleProvider);
        if (reauthenticated.user.uid !== currentUser.uid) {
          return language === 'BANGLA'
            ? 'অন্য Google অ্যাকাউন্ট নির্বাচন করা হয়েছে।'
            : 'A different Google account was selected.';
        }
        const credential = EmailAuthProvider.credential(currentUser.email, password);
        const linked = await linkWithCredential(reauthenticated.user, credential);
        setFirebaseUser(linked.user);
        showToast(
          language === 'BANGLA'
            ? 'একই Google অ্যাকাউন্টে পাসওয়ার্ড যুক্ত হয়েছে।'
            : 'Password linked to the existing Google account.',
        );
        return null;
      } catch (error) {
        return formatEmailAuthError(error, language);
      } finally {
        setIsLinkingPassword(false);
      }
    },
    [language, showToast],
  );

  const signInWithGoogle = useCallback(
    async (options?: { useRedirect?: boolean }): Promise<boolean> => {
      if (googleSignInLockRef.current) return false;
      googleSignInLockRef.current = true;
      setGoogleAuthError(null);
      setCloudSyncWarning(null);
      setIsGoogleSigningIn(true);
      try {
        await authPersistenceReady;
        if (options?.useRedirect) {
          if (isEmbeddedIframe()) {
            const iframeErr = formatGoogleAuthError({ code: 'auth/popup-blocked' }, language);
            setGoogleAuthError(iframeErr);
            showToast(iframeErr.title);
            return false;
          }
          await signInWithRedirect(auth, googleProvider);
          return true;
        }

        const cred = await signInWithPopup(auth, googleProvider);
        const user = cred.user;
        setGoogleAuthError(null);

        const resolvedCompleted = await hydrateOrSeedCloudUser(user);

        const cloudReady = hydratedUidRef.current === user.uid;
        showToast(
          cloudReady
            ? language === 'BANGLA'
              ? 'Google একাউন্ট ও ফায়ারবেস ক্লাউড সিঙ্ক যুক্ত হয়েছে!'
              : 'Signed in with Google & Firebase Cloud Sync active!'
            : language === 'BANGLA'
              ? 'Google একাউন্টে লগইন হয়েছে।'
              : 'Signed in with Google!',
        );
        if (
          currentScreen === 'LOGIN' ||
          currentScreen === 'SPLASH' ||
          currentScreen === 'LANGUAGE_SELECT'
        ) {
          navigateTo(resolvedCompleted ? 'DASHBOARD' : 'PROFILE_SETUP');
        }
        return true;
      } catch (err) {
        const formatted = formatGoogleAuthError(err, language);
        setGoogleAuthError(formatted);
        showToast(formatted.title);
        if (!isBenignGoogleAuthCancellation(err)) {
          console.error('Google Sign-In error:', err);
        }
        return false;
      } finally {
        googleSignInLockRef.current = false;
        setIsGoogleSigningIn(false);
      }
    },
    [
      currentScreen,
      hydrateOrSeedCloudUser,
      language,
      navigateTo,
      showToast,
    ],
  );

  const disconnectGoogleAccount = useCallback(async () => {
    try {
      await signOut(auth);
      resetSessionState({ clearGuestStorage: true, nextScope: 'guest' });
      showToast(
        language === 'BANGLA'
          ? 'Google ক্লাউড সিঙ্ক বিচ্ছিন্ন ও সেশন রিসেট করা হয়েছে'
          : 'Google Cloud Sync disconnected and session cleared',
      );
    } catch (err) {
      console.error('Google disconnect error:', err);
    }
  }, [language, resetSessionState, showToast]);

  const syncNowToCloud = useCallback(async () => {
    if (!verifiedCloudUid) {
      await signInWithGoogle();
      return;
    }
    setIsCloudSyncing(true);
    try {
      await firestoreSync.pushAllLocalToCloud(verifiedCloudUid, {
        profile: userProfile,
        language,
        themeMode,
        documents: vehicleDocuments,
        mobilService: mobilServiceInfo,
        trips: allTrips,
        bookings: allBookings,
      });
      const now = Date.now();
      localStorageRepo.setLastBackupTime(now);
      setLastBackupTimeState(now);
      setCloudSyncWarning(null);
      showToast(
        language === 'BANGLA'
          ? 'সকল তথ্য ফায়ারবেস ফায়ারস্টোরে সিঙ্ক হয়েছে!'
          : 'All records synced to Firebase Firestore!',
      );
    } catch (err) {
      handleCloudAsyncError(err);
    } finally {
      setIsCloudSyncing(false);
    }
  }, [
    allBookings,
    allTrips,
    handleCloudAsyncError,
    language,
    mobilServiceInfo,
    showToast,
    signInWithGoogle,
    themeMode,
    userProfile,
    vehicleDocuments,
    verifiedCloudUid,
  ]);

  const logout = useCallback(() => {
    resetSessionState({ clearGuestStorage: true, nextScope: 'guest' });
    void signOut(auth).catch(() => {});
    setCurrentScreen('LOGIN');
  }, [resetSessionState]);

  const toggleSubscriptionDemo = useCallback(() => {
    const now = Date.now();
    const newActive = !userProfile.isFreeTrialActive;
    const next: UserProfile = {
      ...userProfile,
      isFreeTrialActive: newActive,
      subscriptionExpiryMillis: newActive ? now + 365 * 24 * 60 * 60 * 1000 : now - 1000,
      trialMonthsRemaining: newActive ? 12 : 0,
    };
    setUserProfileState(next);
    localStorageRepo.setProfile(next);
    if (verifiedCloudUid) {
      void firestoreSync.syncSubscription(verifiedCloudUid, next).catch(handleCloudAsyncError);
    }
  }, [handleCloudAsyncError, userProfile, verifiedCloudUid]);

  const activateWithAdminKey = useCallback(
    (keyInput: string): { success: boolean; message: string } => {
      const cleanKey = keyInput.trim().toUpperCase();
      if (!cleanKey) {
        return { success: false, message: 'দয়া করে অ্যাক্টিভেশন কোডটি লিখুন।' };
      }

      let durationDays = 0;
      let planTitle = '';

      if (['CH-30-M100', 'MMRK-MONTH-100', 'PROMO-30', 'MONTH100'].includes(cleanKey)) {
        durationDays = 30;
        planTitle = '১ মাসের রেগুলার প্ল্যান (৳১০০)';
      } else if (['CH-180-H500', 'MMRK-HALF-500', 'PROMO-180', 'HALF500'].includes(cleanKey)) {
        durationDays = 180;
        planTitle = '৬ মাসের হাফ-ইয়ারলি প্ল্যান (৳৫০০)';
      } else if (
        ['CH-365-Y950', 'MMRK-YEAR-950', 'MMRK-ADMIN-VIP', 'PROMO-365', 'YEAR950'].includes(cleanKey)
      ) {
        durationDays = 365;
        planTitle = '১ বছরের মেগা সেভার প্ল্যান (৳৯৫০)';
      } else if (cleanKey.startsWith('CH-') && cleanKey.includes('-VIP')) {
        const parsedDays = Number.parseInt(cleanKey.split('-')[1] || '30', 10);
        durationDays = Number.isFinite(parsedDays) && parsedDays > 0 ? parsedDays : 30;
        planTitle = `${durationDays} দিনের প্রিমিয়াম প্ল্যান`;
      }

      if (durationDays > 0) {
        const now = Date.now();
        const durationMillis = durationDays * 24 * 60 * 60 * 1000;
        const newExpiry = Math.max(userProfile.subscriptionExpiryMillis, now) + durationMillis;
        const monthsRemaining = Math.max(1, Math.floor(durationDays / 30));

        const next: UserProfile = {
          ...userProfile,
          isFreeTrialActive: true,
          subscriptionExpiryMillis: newExpiry,
          trialMonthsRemaining: monthsRemaining,
          currentPlanName: planTitle,
        };
        setUserProfileState(next);
        localStorageRepo.setProfile(next);
        if (verifiedCloudUid) {
          void firestoreSync.syncSubscription(verifiedCloudUid, next).catch(handleCloudAsyncError);
        }
        return {
          success: true,
          message: `অভিনন্দন! আপনার ${planTitle} সফলভাবে সক্রিয় হয়েছে।`,
        };
      }

      return {
        success: false,
        message: 'অবৈধ অ্যাক্টিভেশন কোড! এডমিনের থেকে সঠিক কোড সংগ্রহ করুন।',
      };
    },
    [handleCloudAsyncError, userProfile, verifiedCloudUid],
  );

  // Trips CRUD
  const addTripFinancials = useMemo(() => {
    return computeTripFinancials({
      rent: Number.parseFloat(rentInput) || 0,
      commissionPercent: Number.parseFloat(commissionPercentInput) || 0,
      gratuity: Number.parseFloat(gratuityInput) || 0,
      maintenanceCost: Number.parseFloat(maintenanceInput) || 0,
    });
  }, [rentInput, commissionPercentInput, gratuityInput, maintenanceInput]);

  const calculatedCommissionAmount = addTripFinancials.driverCommissionAmount;
  const calculatedIncome = addTripFinancials.income;
  const calculatedProfit = addTripFinancials.profit;

  const saveTrip = useCallback((): { ok: boolean; error?: string } => {
    const place = tripPlace.trim() || 'Trip / ট্রিপ';
    const rawCommissionPct = Number.parseFloat(commissionPercentInput) || 0;
    if (rawCommissionPct < 0 || rawCommissionPct > 100) {
      return {
        ok: false,
        error: 'কমিশন ০% থেকে ১০০% এর মধ্যে হতে হবে (Commission must be between 0% and 100%).',
      };
    }
    const financials = computeTripFinancials({
      rent: Number.parseFloat(rentInput) || 0,
      commissionPercent: rawCommissionPct,
      gratuity: Number.parseFloat(gratuityInput) || 0,
      maintenanceCost: Number.parseFloat(maintenanceInput) || 0,
    });
    const km = Number.parseFloat(kmInput) || 0;
    const desc = descInput.trim();
    const tripDateMillis = parseDateStringToMillis(tripDate);

    const newTrip: TripEntity = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      userId: currentUserId(),
      vehicleId: currentVehicleId(),
      dateMillis: tripDateMillis,
      dateString: tripDate,
      place,
      rent: financials.rent,
      driverCommissionPercent: financials.driverCommissionPercent,
      driverCommissionAmount: financials.driverCommissionAmount,
      gratuity: financials.gratuity,
      maintenanceCost: financials.maintenanceCost,
      kmDriven: km,
      description: desc,
      passengerName: passengerNameInput.trim(),
      passengerPhone: passengerPhoneInput.trim(),
      income: financials.income,
      profit: financials.profit,
    };

    const err = validateTrip(newTrip);
    if (err) return { ok: false, error: err };

    setAllTripsState((prev) => {
      const next = [newTrip, ...prev].sort((a, b) => b.dateMillis - a.dateMillis);
      localStorageRepo.setTrips(next);
      return next;
    });
    if (verifiedCloudUid) {
      void firestoreSync.createTrip(verifiedCloudUid, newTrip).catch(handleCloudAsyncError);
    }

    if (km > 0) {
      const nextMobil = { ...mobilServiceInfo, currentOdometerKm: mobilServiceInfo.currentOdometerKm + km };
      setMobilServiceInfoState(nextMobil);
      localStorageRepo.setMobilService(nextMobil);
      if (verifiedCloudUid) {
        void firestoreSync.saveMobilService(verifiedCloudUid, nextMobil).catch(handleCloudAsyncError);
      }
    }

    setTripPlace('');
    setRentInput('');
    setCommissionPercentInput('');
    setGratuityInput('');
    setMaintenanceInput('');
    setKmInput('');
    setDescInput('');
    setPassengerNameInput('');
    setPassengerPhoneInput('');
    setTripDate(formatDateDdMmmYyyy(Date.now()));
    return { ok: true };
  }, [
    commissionPercentInput,
    currentUserId,
    currentVehicleId,
    descInput,
    gratuityInput,
    handleCloudAsyncError,
    kmInput,
    maintenanceInput,
    mobilServiceInfo,
    passengerNameInput,
    passengerPhoneInput,
    rentInput,
    tripDate,
    tripPlace,
    verifiedCloudUid,
  ]);

  const updateTrip = useCallback(
    (trip: TripEntity): { ok: boolean; error?: string } => {
      if (
        !Number.isFinite(trip.driverCommissionPercent) ||
        trip.driverCommissionPercent < 0 ||
        trip.driverCommissionPercent > 100
      ) {
        return {
          ok: false,
          error: 'কমিশন ০% থেকে ১০০% এর মধ্যে হতে হবে (Commission must be between 0% and 100%).',
        };
      }
      const financials = computeTripFinancials({
        rent: trip.rent,
        commissionPercent: trip.driverCommissionPercent,
        gratuity: trip.gratuity,
        maintenanceCost: trip.maintenanceCost,
      });
      const updated: TripEntity = {
        ...trip,
        userId: trip.userId.trim() || currentUserId(),
        vehicleId: trip.vehicleId.trim() || currentVehicleId(),
        rent: financials.rent,
        driverCommissionPercent: financials.driverCommissionPercent,
        driverCommissionAmount: financials.driverCommissionAmount,
        gratuity: financials.gratuity,
        maintenanceCost: financials.maintenanceCost,
        income: financials.income,
        profit: financials.profit,
      };
      const err = validateTrip(updated);
      if (err) return { ok: false, error: err };

      setAllTripsState((prev) => {
        const next = prev
          .map((t) => (t.id === updated.id ? updated : t))
          .sort((a, b) => b.dateMillis - a.dateMillis);
        localStorageRepo.setTrips(next);
        return next;
      });
      if (verifiedCloudUid) {
        void firestoreSync.updateTrip(verifiedCloudUid, updated).catch(handleCloudAsyncError);
      }
      return { ok: true };
    },
    [currentUserId, currentVehicleId, handleCloudAsyncError, verifiedCloudUid],
  );

  const deleteTrip = useCallback(
    (trip: TripEntity) => {
      setAllTripsState((prev) => {
        const next = prev.filter((t) => t.id !== trip.id);
        localStorageRepo.setTrips(next);
        return next;
      });
      if (verifiedCloudUid) {
        void firestoreSync.deleteTrip(verifiedCloudUid, trip.id).catch(handleCloudAsyncError);
      }
    },
    [handleCloudAsyncError, verifiedCloudUid],
  );

  // Bookings CRUD
  const addBooking = useCallback(
    (input: {
      passengerName: string;
      passengerPhone: string;
      pickupLocation: string;
      dropLocation: string;
      tripDateMillis: number;
      tripTimeString: string;
      totalFare: number;
      advancePaid: number;
      notes: string;
    }) => {
      const newBooking: BookingEntity = {
        id: Date.now() + Math.floor(Math.random() * 1000),
        passengerName: input.passengerName.trim(),
        passengerPhone: input.passengerPhone.trim(),
        pickupLocation: input.pickupLocation.trim(),
        dropLocation: input.dropLocation.trim(),
        tripDateMillis: input.tripDateMillis,
        tripDateString: formatDateDdMmmYyyy(input.tripDateMillis),
        tripTimeString: input.tripTimeString.trim() || '08:00 AM',
        totalFare: input.totalFare,
        advancePaid: input.advancePaid,
        dueFare: input.totalFare - input.advancePaid,
        status: 'CONFIRMED',
        notes: input.notes.trim(),
        createdAtMillis: Date.now(),
      };
      setAllBookingsState((prev) => {
        const next = [newBooking, ...prev].sort((a, b) => a.tripDateMillis - b.tripDateMillis);
        localStorageRepo.setBookings(next);
        return next;
      });
      if (verifiedCloudUid) {
        void firestoreSync.createBooking(verifiedCloudUid, newBooking).catch(handleCloudAsyncError);
      }
    },
    [handleCloudAsyncError, verifiedCloudUid],
  );

  const updateBookingStatus = useCallback(
    (bookingId: number, newStatus: BookingStatus) => {
      setAllBookingsState((prev) => {
        const next = prev.map((b) => (b.id === bookingId ? { ...b, status: newStatus } : b));
        localStorageRepo.setBookings(next);
        return next;
      });
      if (verifiedCloudUid) {
        void firestoreSync
          .updateBookingStatus(verifiedCloudUid, bookingId, newStatus)
          .catch(handleCloudAsyncError);
      }
    },
    [handleCloudAsyncError, verifiedCloudUid],
  );

  const deleteBooking = useCallback(
    (bookingId: number) => {
      setAllBookingsState((prev) => {
        const next = prev.filter((b) => b.id !== bookingId);
        localStorageRepo.setBookings(next);
        return next;
      });
      if (verifiedCloudUid) {
        void firestoreSync.deleteBooking(verifiedCloudUid, bookingId).catch(handleCloudAsyncError);
      }
    },
    [handleCloudAsyncError, verifiedCloudUid],
  );

  const convertBookingToTrip = useCallback(
    (
      booking: BookingEntity,
      gratuity = 0,
      maintenanceCost = 0,
      kmDriven = 0,
      commissionPercent = 0,
    ): { ok: boolean; error?: string } => {
      const financials = computeTripFinancials({
        rent: booking.totalFare,
        commissionPercent,
        gratuity,
        maintenanceCost,
      });
      const now = Date.now();
      const trip: TripEntity = {
        id: now + Math.floor(Math.random() * 1000),
        userId: currentUserId(),
        vehicleId: currentVehicleId(),
        dateMillis: now,
        dateString: formatDateDdMmmYyyy(now),
        place: `${booking.pickupLocation} টু ${booking.dropLocation}`.trim() || 'Booking Trip',
        rent: financials.rent,
        driverCommissionPercent: financials.driverCommissionPercent,
        driverCommissionAmount: financials.driverCommissionAmount,
        gratuity: financials.gratuity,
        maintenanceCost: financials.maintenanceCost,
        kmDriven,
        description: booking.notes.trim()
          ? `বুকিং আইডি #${booking.id} - ${booking.notes}`
          : `বুকিং আইডি #${booking.id}`,
        passengerName: booking.passengerName,
        passengerPhone: booking.passengerPhone,
        income: financials.income,
        profit: financials.profit,
      };
      const err = validateTrip(trip);
      if (err) return { ok: false, error: err };

      setAllBookingsState((prev) => {
        const next = prev.map((b) => (b.id === booking.id ? { ...b, status: 'COMPLETED' as const } : b));
        localStorageRepo.setBookings(next);
        return next;
      });
      setAllTripsState((prev) => {
        const next = [trip, ...prev].sort((a, b) => b.dateMillis - a.dateMillis);
        localStorageRepo.setTrips(next);
        return next;
      });
      if (verifiedCloudUid) {
        void firestoreSync
          .updateBookingStatus(verifiedCloudUid, booking.id, 'COMPLETED')
          .catch(handleCloudAsyncError);
        void firestoreSync.createTrip(verifiedCloudUid, trip).catch(handleCloudAsyncError);
      }
      if (kmDriven > 0) {
        const nextMobil = { ...mobilServiceInfo, currentOdometerKm: mobilServiceInfo.currentOdometerKm + kmDriven };
        setMobilServiceInfoState(nextMobil);
        localStorageRepo.setMobilService(nextMobil);
        if (verifiedCloudUid) {
          void firestoreSync.saveMobilService(verifiedCloudUid, nextMobil).catch(handleCloudAsyncError);
        }
      }
      return { ok: true };
    },
    [currentUserId, currentVehicleId, handleCloudAsyncError, mobilServiceInfo, verifiedCloudUid],
  );

  // Documents & Mobil
  const updateVehicleDocuments = useCallback(
    (docs: VehicleDocuments) => {
      setVehicleDocumentsState(docs);
      localStorageRepo.setDocuments(docs);
      if (verifiedCloudUid) {
        void firestoreSync.saveVehicleDocuments(verifiedCloudUid, docs).catch(handleCloudAsyncError);
      }
    },
    [handleCloudAsyncError, verifiedCloudUid],
  );

  const updateMobilService = useCallback(
    (service: MobilServiceInfo) => {
      setMobilServiceInfoState(service);
      localStorageRepo.setMobilService(service);
      if (verifiedCloudUid) {
        void firestoreSync.saveMobilService(verifiedCloudUid, service).catch(handleCloudAsyncError);
      }
    },
    [handleCloudAsyncError, verifiedCloudUid],
  );

  const logMobilChanged = useCallback(
    (newKm: number, brand: string, cost = 0) => {
      const nextMobil: MobilServiceInfo = {
        ...mobilServiceInfo,
        currentOdometerKm: Math.max(mobilServiceInfo.currentOdometerKm, newKm),
        lastMobilChangeKm: newKm,
        lastMobilChangeDateMillis: Date.now(),
        mobilBrandGrade: brand.trim() || mobilServiceInfo.mobilBrandGrade,
      };
      setMobilServiceInfoState(nextMobil);
      localStorageRepo.setMobilService(nextMobil);
      if (verifiedCloudUid) {
        void firestoreSync.saveMobilService(verifiedCloudUid, nextMobil).catch(handleCloudAsyncError);
      }

      if (cost > 0) {
        const now = Date.now();
        const trip: TripEntity = {
          id: now + Math.floor(Math.random() * 1000),
          userId: currentUserId(),
          vehicleId: currentVehicleId(),
          dateMillis: now,
          dateString: formatDateDdMmmYyyy(now),
          place: 'গাড়ির ইঞ্জিন অয়েল (মবিল) পরিবর্তন',
          rent: 0,
          driverCommissionPercent: 0,
          driverCommissionAmount: 0,
          gratuity: 0,
          maintenanceCost: cost,
          kmDriven: 0,
          description: `মবিল ব্র্যান্ড: ${brand} (${Math.round(newKm)} কিমি)`,
          passengerName: '',
          passengerPhone: '',
          income: 0,
          profit: -cost,
        };
        setAllTripsState((prev) => {
          const next = [trip, ...prev].sort((a, b) => b.dateMillis - a.dateMillis);
          localStorageRepo.setTrips(next);
          return next;
        });
        if (verifiedCloudUid) {
          void firestoreSync.createTrip(verifiedCloudUid, trip).catch(handleCloudAsyncError);
        }
      }
    },
    [currentUserId, currentVehicleId, handleCloudAsyncError, mobilServiceInfo, verifiedCloudUid],
  );

  const updateOdometer = useCallback(
    (newKm: number) => {
      const nextMobil = { ...mobilServiceInfo, currentOdometerKm: newKm };
      setMobilServiceInfoState(nextMobil);
      localStorageRepo.setMobilService(nextMobil);
      if (verifiedCloudUid) {
        void firestoreSync.saveMobilService(verifiedCloudUid, nextMobil).catch(handleCloudAsyncError);
      }
    },
    [handleCloudAsyncError, mobilServiceInfo, verifiedCloudUid],
  );

  // Dashboard Stats
  const dashboardStats: DashboardStats = useMemo(() => {
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();
    const curDay = now.getDate();

    let todayInc = 0;
    let monthInc = 0;
    let monthProf = 0;
    let totalKmDriven = 0;

    for (const trip of allTrips) {
      const d = new Date(trip.dateMillis);
      const sameYear = d.getFullYear() === curYear;
      const sameMonth = sameYear && d.getMonth() === curMonth;
      const sameDay = sameMonth && d.getDate() === curDay;
      if (sameDay) todayInc += trip.income;
      if (sameMonth) {
        monthInc += trip.income;
        monthProf += trip.profit;
      }
      totalKmDriven += trip.kmDriven;
    }

    return {
      todayIncome: todayInc,
      monthIncome: monthInc,
      monthProfit: monthProf,
      totalTrips: allTrips.length,
      totalKm: totalKmDriven,
    };
  }, [allTrips]);

  // Month Navigation
  const changeMonthOffset = useCallback((delta: number) => {
    setSelectedMonthOffset((prev) => prev + delta);
  }, []);

  const selectMonthYear = useCallback((year: number, month: number) => {
    const now = new Date();
    setSelectedMonthOffset((year - now.getFullYear()) * 12 + (month - now.getMonth()));
  }, []);

  const resetToCurrentMonth = useCallback(() => {
    setSelectedMonthOffset(0);
  }, []);

  // Monthly Summary Aggregations
  const monthlySummary: MonthlySummaryData = useMemo(() => {
    const targetDate = new Date();
    targetDate.setDate(1);
    targetDate.setMonth(targetDate.getMonth() + selectedMonthOffset);
    const targetYear = targetDate.getFullYear();
    const targetMonth = targetDate.getMonth();
    const monthName = `${ENGLISH_MONTHS[targetMonth]} ${targetYear}`;

    const monthTrips = allTrips.filter((t) => {
      const d = new Date(t.dateMillis);
      return d.getFullYear() === targetYear && d.getMonth() === targetMonth;
    });

    const totalGrossRent = monthTrips.reduce((s, t) => s + t.rent, 0);
    const totalDriverCommission = monthTrips.reduce((s, t) => s + (t.driverCommissionAmount || 0), 0);
    const totalIncome = monthTrips.reduce((s, t) => s + t.income, 0);
    const totalMaintenance = monthTrips.reduce((s, t) => s + t.maintenanceCost, 0);
    const totalGratuity = monthTrips.reduce((s, t) => s + t.gratuity, 0);
    const totalExpense = totalDriverCommission + totalMaintenance + totalGratuity;
    const totalProfit = totalIncome - totalMaintenance;
    const profitMargin = totalGrossRent > 0 ? (totalProfit / totalGrossRent) * 100 : 0;
    const totalKm = monthTrips.reduce((s, t) => s + t.kmDriven, 0);
    const totalTripsCount = monthTrips.length;
    const avgProfitPerTrip = totalTripsCount > 0 ? totalProfit / totalTripsCount : 0;

    const dayMap = new Map<number, TripEntity[]>();
    for (const t of monthTrips) {
      const day = new Date(t.dateMillis).getDate();
      const arr = dayMap.get(day) || [];
      arr.push(t);
      dayMap.set(day, arr);
    }

    const dailyTrends = Array.from(dayMap.entries())
      .map(([day, dTrips]) => {
        const dIncome = dTrips.reduce((s, t) => s + t.income, 0);
        const dExpense = dTrips.reduce(
          (s, t) => s + (t.driverCommissionAmount || 0) + t.maintenanceCost + t.gratuity,
          0,
        );
        const dProfit = dTrips.reduce((s, t) => s + t.profit, 0);
        const firstDate = new Date(dTrips[0].dateMillis);
        const dateLabel = `${String(firstDate.getDate()).padStart(2, '0')} ${ENGLISH_MONTHS[firstDate.getMonth()]}`;
        return {
          dayOfMonth: day,
          dateLabel,
          income: dIncome,
          expense: dExpense,
          profit: dProfit,
          tripsCount: dTrips.length,
        };
      })
      .sort((a, b) => a.dayOfMonth - b.dayOfMonth);

    const daysInMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
    const weeklyTrends = [1, 2, 3, 4, 5].map((weekNum) => {
      const startDay = (weekNum - 1) * 7 + 1;
      const endDay = Math.min(weekNum * 7, daysInMonth);
      const wTrips = monthTrips.filter((t) => {
        const day = new Date(t.dateMillis).getDate();
        return day >= startDay && day <= endDay;
      });
      return {
        weekNumber: weekNum,
        weekLabel: `W${weekNum}`,
        dateRangeLabel: `${startDay}-${endDay}`,
        income: wTrips.reduce((s, t) => s + t.income, 0),
        expense: wTrips.reduce(
          (s, t) => s + (t.driverCommissionAmount || 0) + t.maintenanceCost + t.gratuity,
          0,
        ),
        profit: wTrips.reduce((s, t) => s + t.profit, 0),
        tripsCount: wTrips.length,
      };
    });

    let runningCum = 0;
    const cumulativeProfits = dailyTrends.map((d) => {
      runningCum += d.profit;
      return { label: d.dateLabel, value: runningCum };
    });

    const peakDay =
      dailyTrends.length > 0
        ? dailyTrends.reduce((best, cur) => (cur.income > best.income ? cur : best), dailyTrends[0])
        : null;

    return {
      year: targetYear,
      month: targetMonth,
      monthName,
      totalGrossRent,
      totalDriverCommission,
      totalIncome,
      totalMaintenance,
      totalGratuity,
      totalExpense,
      totalProfit,
      profitMargin,
      totalTrips: totalTripsCount,
      totalKm,
      avgProfitPerTrip,
      peakEarningDate: peakDay?.dateLabel || '',
      peakEarningAmount: peakDay?.income || 0,
      dailyTrends,
      weeklyTrends,
      cumulativeProfits,
      hasTrips: monthTrips.length > 0,
    };
  }, [allTrips, selectedMonthOffset]);

  // Filtered trips
  const filteredTrips = useMemo(() => {
    const now = new Date();
    const todayY = now.getFullYear();
    const todayM = now.getMonth();
    const todayD = now.getDate();

    return allTrips.filter((trip) => {
      const d = new Date(trip.dateMillis);
      const isToday = d.getFullYear() === todayY && d.getMonth() === todayM && d.getDate() === todayD;
      const isThisMonth = d.getFullYear() === todayY && d.getMonth() === todayM;
      const matchesFilter =
        activeFilter === 'ALL' ||
        (activeFilter === 'TODAY' && isToday) ||
        (activeFilter === 'THIS_MONTH' && isThisMonth) ||
        (activeFilter === 'PROFIT' && trip.profit >= 0) ||
        (activeFilter === 'LOSS' && trip.profit < 0);

      return matchesFilter && matchesTripSearch(trip, searchQuery);
    });
  }, [activeFilter, allTrips, searchQuery]);

  // Export
  const performExport = useCallback(
    (format: ExportFormat, tripsToExport: TripEntity[]) => {
      if (tripsToExport.length === 0) {
        showToast(
          language === 'BANGLA'
            ? 'এক্সপোর্ট করার মতো কোনো ট্রিপ নেই!'
            : 'There are no trips to export!',
        );
        return;
      }
      if (format === 'CSV') {
        const filename = exportTripsToCsv(tripsToExport, userProfile);
        showToast(
          language === 'BANGLA'
            ? `CSV ডাউনলোড হয়েছে: ${filename}`
            : `CSV downloaded: ${filename}`,
        );
      } else {
        exportTripsToPdfPrint(tripsToExport, userProfile);
        showToast(
          language === 'BANGLA'
            ? 'PDF প্রিন্ট / সেভ ডায়ালগ খোলা হয়েছে'
            : 'Print / Save as PDF dialog opened',
        );
      }
    },
    [language, showToast, userProfile],
  );

  // Local JSON Backup Export / Import (works completely offline alongside future cloud sync)
  const exportLocalBackupJson = useCallback(() => {
    const payload = {
      version: 1,
      exportedAtMillis: Date.now(),
      profile: userProfile,
      documents: vehicleDocuments,
      mobil_service: mobilServiceInfo,
      trips: allTrips,
      bookings: allBookings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CarHisab_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    const now = Date.now();
    localStorageRepo.setLastBackupTime(now);
    setLastBackupTimeState(now);
    showToast(
      language === 'BANGLA'
        ? 'ব্যাকআপ ফাইল ডাউনলোড সম্পন্ন হয়েছে!'
        : 'Backup JSON file downloaded!',
    );
  }, [allBookings, allTrips, language, mobilServiceInfo, showToast, userProfile, vehicleDocuments]);

  const restoreLocalBackupJson = useCallback(
    (rawJson: string) => {
      try {
        const parsed = JSON.parse(rawJson);
        if (parsed.profile) {
          const mergedProfile = { ...userProfile, ...parsed.profile, isLoggedIn: true };
          setUserProfileState(mergedProfile);
          localStorageRepo.setProfile(mergedProfile);
        }
        if (parsed.documents) {
          const mergedDocs = { ...vehicleDocuments, ...parsed.documents };
          setVehicleDocumentsState(mergedDocs);
          localStorageRepo.setDocuments(mergedDocs);
        }
        if (parsed.mobil_service) {
          const mergedMobil = { ...mobilServiceInfo, ...parsed.mobil_service };
          setMobilServiceInfoState(mergedMobil);
          localStorageRepo.setMobilService(mergedMobil);
        }
        if (Array.isArray(parsed.trips)) {
          const normalizedTrips = parsed.trips.map((t: TripEntity) => ({
            ...t,
            driverCommissionPercent: Number(t.driverCommissionPercent) || 0,
            driverCommissionAmount: Number(t.driverCommissionAmount) || 0,
          }));
          setAllTripsState(normalizedTrips);
          localStorageRepo.setTrips(normalizedTrips);
        }
        if (Array.isArray(parsed.bookings)) {
          setAllBookingsState(parsed.bookings);
          localStorageRepo.setBookings(parsed.bookings);
        }
        const now = Date.now();
        localStorageRepo.setLastBackupTime(now);
        setLastBackupTimeState(now);
        showToast(
          language === 'BANGLA'
            ? 'ব্যাকআপ থেকে সকল তথ্য সফলভাবে রিস্টোর হয়েছে!'
            : 'All data restored from backup successfully!',
        );
      } catch {
        showToast(
          language === 'BANGLA'
            ? 'ব্যাকআপ ফাইলটি সঠিক নয়!'
            : 'Invalid backup JSON file!',
        );
      }
    },
    [language, mobilServiceInfo, showToast, userProfile, vehicleDocuments],
  );

  const submitPaymentVerification = useCallback(() => {
    const id = trxId.trim() || 'TRX-DEMO';
    if (verifiedCloudUid) {
      void firestoreSync
        .submitPaymentRequest(verifiedCloudUid, {
          userUniqueKey: userProfile.userUniqueKey,
          trxId: id,
          screenshotAttached,
          planName: userProfile.currentPlanName,
        })
        .catch(handleCloudAsyncError);
    }
    showToast(
      language === 'BANGLA'
        ? `TrxID: ${id} যাচাইয়ের জন্য জমা হয়েছে।`
        : `TrxID: ${id} submitted for verification.`,
    );
  }, [
    handleCloudAsyncError,
    language,
    screenshotAttached,
    showToast,
    trxId,
    userProfile.currentPlanName,
    userProfile.userUniqueKey,
    verifiedCloudUid,
  ]);

  const unreadAdminMessagesCount = useMemo(
    () => adminMessages.filter((m) => m.senderRole === 'ADMIN' && !m.isReadByUser).length,
    [adminMessages],
  );

  const markAdminMessagesRead = useCallback(async () => {
    if (!verifiedCloudUid) return;
    const unreadIds = adminMessages
      .filter((m) => m.senderRole === 'ADMIN' && !m.isReadByUser)
      .map((m) => m.docId);
    if (unreadIds.length === 0) return;
    try {
      await adminFirestore.markAdminMessagesReadByUser(verifiedCloudUid, unreadIds);
    } catch (err) {
      handleCloudAsyncError(err);
    }
  }, [adminMessages, handleCloudAsyncError, verifiedCloudUid]);

  const replyToAdminMessage = useCallback(
    async (subject: string, body: string): Promise<boolean> => {
      if (!verifiedCloudUid || !firebaseUser) {
        showToast(
          language === 'BANGLA'
            ? 'রিপ্লাই পাঠাতে Google দিয়ে লগইন করুন।'
            : 'Please sign in with Google to send a reply.',
        );
        return false;
      }
      const trimmedBody = body.trim();
      if (!trimmedBody) {
        showToast(language === 'BANGLA' ? 'বার্তা লিখুন।' : 'Please enter a message.');
        return false;
      }
      try {
        await firestoreSync.ensureUserDocument(
          verifiedCloudUid,
          userProfile,
          language,
          themeMode,
        );
        await adminFirestore.sendUserReplyMessage({
          uid: verifiedCloudUid,
          driverName: userProfile.driverName || firebaseUser.displayName || 'Driver',
          driverEmail: firebaseUser.email || userProfile.driverEmail || '',
          subject: subject.trim() || 'Reply to Admin Authority',
          body: trimmedBody,
        });
        showToast(
          language === 'BANGLA'
            ? 'আপনার উত্তর Admin Authority-তে পাঠানো হয়েছে!'
            : 'Reply sent to Admin Authority!',
        );
        return true;
      } catch (err) {
        handleCloudAsyncError(err);
        showToast(
          language === 'BANGLA'
            ? 'বার্তা পাঠানো যায়নি। আবার চেষ্টা করুন।'
            : 'Failed to send reply. Please try again.',
        );
        return false;
      }
    },
    [firebaseUser, handleCloudAsyncError, language, showToast, themeMode, userProfile, verifiedCloudUid],
  );

  return {
    currentScreen,
    navigateTo,
    navigateToAllTripsMonth,
    allTripsTargetFolder,
    clearAllTripsTargetFolder,

    language,
    setLanguage,
    themeMode,
    setThemeMode,
    isDark,

    userProfile,
    updateProfile,
    updateProfilePhoto,
    updateFullProfile,
    updateRememberEmail,
    updateNidStatus,
    loginSuccess,
    signUpWithEmail,
    resendEmailVerification,
    refreshEmailVerification,
    sendPasswordReset,
    pendingEmailVerification,
    isEmailAuthBusy,
    linkPasswordToGoogleAccount,
    isLinkingPassword,
    logout,
    toggleSubscriptionDemo,
    activateWithAdminKey,

    vehicleDocuments,
    updateVehicleDocuments,
    mobilServiceInfo,
    updateMobilService,
    logMobilChanged,
    updateOdometer,

    allTrips,
    filteredTrips,
    searchQuery,
    setSearchQuery,
    activeFilter,
    setActiveFilter,
    saveTrip,
    updateTrip,
    deleteTrip,

    tripDate,
    setTripDate,
    tripPlace,
    setTripPlace,
    rentInput,
    setRentInput,
    commissionPercentInput,
    setCommissionPercentInput,
    gratuityInput,
    setGratuityInput,
    maintenanceInput,
    setMaintenanceInput,
    kmInput,
    setKmInput,
    descInput,
    setDescInput,
    passengerNameInput,
    setPassengerNameInput,
    passengerPhoneInput,
    setPassengerPhoneInput,
    calculatedCommissionAmount,
    calculatedIncome,
    calculatedProfit,

    allBookings,
    addBooking,
    updateBookingStatus,
    deleteBooking,
    convertBookingToTrip,

    dashboardStats,
    selectedMonthOffset,
    changeMonthOffset,
    selectMonthYear,
    resetToCurrentMonth,
    monthlySummary,

    trxId,
    setTrxId,
    screenshotAttached,
    setScreenshotAttached,
    submitPaymentVerification,

    performExport,
    lastBackupTime,
    exportLocalBackupJson,
    restoreLocalBackupJson,

    toastMessage,
    showToast,

    authReady,
    firebaseUser,
    googlePhotoUrl: firebaseUser?.photoURL ?? null,
    isAdminUser,
    isCloudSyncing,
    isGoogleSigningIn,
    googleAuthError,
    cloudSyncWarning,
    clearGoogleAuthError,
    signInWithGoogle,
    disconnectGoogleAccount,
    syncNowToCloud,

    adminMessages,
    unreadAdminMessagesCount,
    markAdminMessagesRead,
    replyToAdminMessage,

    driveModeActive,
    setDriveModeActive,
    driveTrafficPrefs,
    updateDriveTrafficPrefs,
  };
}
