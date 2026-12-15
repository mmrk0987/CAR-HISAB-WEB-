import type {
  AppLanguage,
  AppThemeMode,
  BookingEntity,
  DriveTrafficPreferences,
  MobilServiceInfo,
  TripEntity,
  UserProfile,
  VehicleDocuments,
} from '../types/carHisab';

const KEYS = {
  LANGUAGE: 'car_hisab_language',
  THEME_MODE: 'car_hisab_theme_mode',
  PROFILE: 'car_hisab_profile',
  DOCUMENTS: 'car_hisab_documents',
  MOBIL_SERVICE: 'car_hisab_mobil_service',
  TRIPS: 'car_hisab_trips',
  BOOKINGS: 'car_hisab_bookings',
  LAST_BACKUP_TIME: 'car_hisab_last_backup_time',
  LOCAL_ACCOUNTS: 'car_hisab_local_accounts',
  DRIVE_TRAFFIC_PREFS: 'car_hisab_drive_traffic_prefs',
};

export function createDefaultDriveTrafficPrefs(): DriveTrafficPreferences {
  return {
    voiceEnabled: true,
    notificationsEnabled: true,
    avoidTolls: false,
    radiusKm: 50,
  };
}

export function createDefaultProfile(): UserProfile {
  const now = Date.now();
  return {
    carName: '',
    carModel: '',
    carNumber: '',
    driverName: 'ড্রাইভার',
    driverNameBangla: '',
    driverNameEnglish: '',
    birthDate: '',
    driverPhone: '',
    driverEmail: '',
    profileImageUri: null,
    avatarSourceMode: 'GOOGLE',
    rememberEmail: true,
    savedEmail: '',
    nidFrontAttached: false,
    nidBackAttached: false,
    selfieAttached: false,
    isProfileCompleted: false,
    isLoggedIn: false,
    isFreeTrialActive: true,
    trialMonthsRemaining: 6,
    registrationDateMillis: now,
    subscriptionExpiryMillis: now + 180 * 24 * 60 * 60 * 1000,
    userUniqueKey: 'CH-84920',
    currentPlanName: 'লাইফটাইম আনলিমিটেড',
  };
}

export function createDefaultDocuments(): VehicleDocuments {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  return {
    taxTokenExpiryMillis: now + 90 * dayMs,
    taxTokenNumber: '',
    fitnessExpiryMillis: now + 180 * dayMs,
    fitnessNumber: '',
    routePermitExpiryMillis: now + 120 * dayMs,
    routePermitNumber: '',
    insuranceExpiryMillis: now + 240 * dayMs,
    insuranceNumber: '',
    drivingLicenseExpiryMillis: now + 365 * dayMs,
    drivingLicenseNumber: '',
  };
}

export function createDefaultMobilService(): MobilServiceInfo {
  return {
    currentOdometerKm: 0,
    lastMobilChangeKm: 0,
    mobilChangeIntervalKm: 3000,
    lastMobilChangeDateMillis: 0,
    mobilBrandGrade: '10W-40 Synthetic',
    lastBrakeCheckKm: 0,
    lastAirFilterKm: 0,
    lastGearOilKm: 0,
    generalNotes: '',
  };
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const localStorageRepo = {
  getLanguage(): AppLanguage {
    const val = localStorage.getItem(KEYS.LANGUAGE);
    if (val === 'BANGLA' || val === 'ENGLISH' || val === 'HINDI' || val === 'TAMIL' || val === 'URDU') {
      return val;
    }
    return 'BANGLA';
  },
  setLanguage(lang: AppLanguage) {
    localStorage.setItem(KEYS.LANGUAGE, lang);
  },

  getThemeMode(): AppThemeMode {
    const val = localStorage.getItem(KEYS.THEME_MODE);
    if (val === 'DARK' || val === 'LIGHT' || val === 'SYSTEM') {
      return val;
    }
    return 'DARK';
  },
  setThemeMode(mode: AppThemeMode) {
    localStorage.setItem(KEYS.THEME_MODE, mode);
  },

  getProfile(): UserProfile {
    const p = { ...createDefaultProfile(), ...safeParse(localStorage.getItem(KEYS.PROFILE), {}) };
    p.isFreeTrialActive = true;
    p.currentPlanName = 'লাইফটাইম ফ্রি (Lifetime Free)';
    if (!p.subscriptionExpiryMillis || p.subscriptionExpiryMillis < Date.now()) {
      p.subscriptionExpiryMillis = Date.now() + 3650 * 24 * 60 * 60 * 1000;
    }
    return p;
  },
  setProfile(profile: UserProfile) {
    localStorage.setItem(KEYS.PROFILE, JSON.stringify(profile));
  },

  getDocuments(): VehicleDocuments {
    return { ...createDefaultDocuments(), ...safeParse(localStorage.getItem(KEYS.DOCUMENTS), {}) };
  },
  setDocuments(docs: VehicleDocuments) {
    localStorage.setItem(KEYS.DOCUMENTS, JSON.stringify(docs));
  },

  getMobilService(): MobilServiceInfo {
    return { ...createDefaultMobilService(), ...safeParse(localStorage.getItem(KEYS.MOBIL_SERVICE), {}) };
  },
  setMobilService(service: MobilServiceInfo) {
    localStorage.setItem(KEYS.MOBIL_SERVICE, JSON.stringify(service));
  },

  getTrips(): TripEntity[] {
    const list = safeParse<TripEntity[]>(localStorage.getItem(KEYS.TRIPS), []);
    return Array.isArray(list) ? list : [];
  },
  setTrips(trips: TripEntity[]) {
    localStorage.setItem(KEYS.TRIPS, JSON.stringify(trips));
  },

  getBookings(): BookingEntity[] {
    const list = safeParse<BookingEntity[]>(localStorage.getItem(KEYS.BOOKINGS), []);
    return Array.isArray(list) ? list : [];
  },
  setBookings(bookings: BookingEntity[]) {
    localStorage.setItem(KEYS.BOOKINGS, JSON.stringify(bookings));
  },

  getLastBackupTime(): number {
    const raw = localStorage.getItem(KEYS.LAST_BACKUP_TIME);
    const num = raw ? Number(raw) : 0;
    return Number.isFinite(num) ? num : 0;
  },
  setLastBackupTime(ms: number) {
    localStorage.setItem(KEYS.LAST_BACKUP_TIME, String(ms));
  },

  // Local account store (email -> { password, phone, birthDate }) for immediate web offline auth
  getLocalAccount(email: string): { password: string; phone: string; birthDate?: string } | null {
    const accounts = safeParse<Record<string, { password: string; phone: string; birthDate?: string }>>(
      localStorage.getItem(KEYS.LOCAL_ACCOUNTS),
      {},
    );
    return accounts[email.trim().toLowerCase()] || null;
  },
  saveLocalAccount(email: string, password: string, phone: string, birthDate?: string) {
    const clean = email.trim().toLowerCase();
    const accounts = safeParse<Record<string, { password: string; phone: string; birthDate?: string }>>(
      localStorage.getItem(KEYS.LOCAL_ACCOUNTS),
      {},
    );
    accounts[clean] = {
      password,
      phone,
      birthDate: birthDate ?? accounts[clean]?.birthDate ?? '',
    };
    localStorage.setItem(KEYS.LOCAL_ACCOUNTS, JSON.stringify(accounts));
  },

  getDriveTrafficPrefs(): DriveTrafficPreferences {
    return {
      ...createDefaultDriveTrafficPrefs(),
      ...safeParse(localStorage.getItem(KEYS.DRIVE_TRAFFIC_PREFS), {}),
    };
  },
  setDriveTrafficPrefs(prefs: DriveTrafficPreferences) {
    localStorage.setItem(KEYS.DRIVE_TRAFFIC_PREFS, JSON.stringify(prefs));
  },
};
