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
  ACTIVE_SCOPE: 'car_hisab_active_scope',
  PROFILE: 'car_hisab_profile',
  DOCUMENTS: 'car_hisab_documents',
  MOBIL_SERVICE: 'car_hisab_mobil_service',
  TRIPS: 'car_hisab_trips',
  BOOKINGS: 'car_hisab_bookings',
  LAST_BACKUP_TIME: 'car_hisab_last_backup_time',
  LOCAL_ACCOUNTS: 'car_hisab_local_accounts',
  PENDING_AUTH_MIGRATIONS: 'car_hisab_pending_auth_migrations',
  PENDING_EMAIL_VERIFICATION: 'car_hisab_pending_email_verification',
  DRIVE_TRAFFIC_PREFS: 'car_hisab_drive_traffic_prefs',
};

const SCOPED_BASE_KEYS = [
  KEYS.PROFILE,
  KEYS.DOCUMENTS,
  KEYS.MOBIL_SERVICE,
  KEYS.TRIPS,
  KEYS.BOOKINGS,
  KEYS.LAST_BACKUP_TIME,
] as const;

function scopedKey(baseKey: string, scope: string): string {
  return `${baseKey}::${scope}`;
}

export interface LocalAccountSnapshot {
  profile: UserProfile;
  documents: VehicleDocuments;
  mobilService: MobilServiceInfo;
  trips: TripEntity[];
  bookings: BookingEntity[];
  lastBackupTime: number;
}

export interface PendingAuthMigration {
  uid: string;
  email: string;
  snapshot: LocalAccountSnapshot;
  legacyLocalAccount: boolean;
}

interface LegacyLocalAccount {
  password: string;
  phone: string;
  birthDate?: string;
}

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
    bKashNumber: '',
    nidNumber: '',
    address: '',
    emergencyContact: '',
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
    trialMonthsRemaining: 12,
    registrationDateMillis: now,
    subscriptionExpiryMillis: now + 365 * 24 * 60 * 60 * 1000,
    userUniqueKey: 'CH-84920',
    currentPlanName: 'ফ্রি — ১ বছর (Free for 1 year)',
  };
}

export function createDefaultDocuments(): VehicleDocuments {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  return {
    taxTokenExpiryMillis: now + 90 * dayMs,
    taxTokenNumber: '',
    taxTokenPhotoUri: '',
    fitnessExpiryMillis: now + 180 * dayMs,
    fitnessNumber: '',
    fitnessPhotoUri: '',
    insuranceExpiryMillis: now + 240 * dayMs,
    insuranceNumber: '',
    insurancePhotoUri: '',
    drivingLicenseExpiryMillis: now + 365 * dayMs,
    drivingLicenseNumber: '',
    drivingLicensePhotoUri: '',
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
  scopeForUid(uid: string | null | undefined): string {
    const clean = (uid ?? '').trim();
    return clean ? `uid:${clean}` : 'guest';
  },

  getActiveScope(): string {
    const raw = localStorage.getItem(KEYS.ACTIVE_SCOPE);
    if (!raw || (!raw.startsWith('uid:') && raw !== 'guest')) {
      return 'guest';
    }
    return raw;
  },

  setActiveScope(scope: string) {
    const clean = scope.startsWith('uid:') && scope.length > 4 ? scope : 'guest';
    localStorage.setItem(KEYS.ACTIVE_SCOPE, clean);
  },

  clearLegacyUnscopedData() {
    for (const baseKey of SCOPED_BASE_KEYS) {
      localStorage.removeItem(baseKey);
    }
  },

  clearScopeData(scope?: string) {
    const target = scope || this.getActiveScope();
    for (const baseKey of SCOPED_BASE_KEYS) {
      localStorage.removeItem(scopedKey(baseKey, target));
    }
    this.clearLegacyUnscopedData();
  },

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

  getProfile(scope?: string): UserProfile {
    const target = scope || this.getActiveScope();
    const p = {
      ...createDefaultProfile(),
      ...safeParse(localStorage.getItem(scopedKey(KEYS.PROFILE, target)), {}),
    };
    p.isFreeTrialActive = true;
    if (!p.currentPlanName || p.currentPlanName.toLowerCase().includes('life') || p.currentPlanName.toLowerCase().includes('lifetime') || p.currentPlanName.includes('আজীবন')) {
      p.currentPlanName = 'ফ্রি — ১ বছর (Free for 1 year)';
    }
    if (!p.subscriptionExpiryMillis || p.subscriptionExpiryMillis < Date.now()) {
      p.subscriptionExpiryMillis = Date.now() + 365 * 24 * 60 * 60 * 1000;
    }
    return p;
  },
  setProfile(profile: UserProfile, scope?: string) {
    const target = scope || this.getActiveScope();
    localStorage.setItem(scopedKey(KEYS.PROFILE, target), JSON.stringify(profile));
  },

  getDocuments(scope?: string): VehicleDocuments {
    const target = scope || this.getActiveScope();
    return {
      ...createDefaultDocuments(),
      ...safeParse(localStorage.getItem(scopedKey(KEYS.DOCUMENTS, target)), {}),
    };
  },
  setDocuments(docs: VehicleDocuments, scope?: string) {
    const target = scope || this.getActiveScope();
    localStorage.setItem(scopedKey(KEYS.DOCUMENTS, target), JSON.stringify(docs));
  },

  getMobilService(scope?: string): MobilServiceInfo {
    const target = scope || this.getActiveScope();
    return {
      ...createDefaultMobilService(),
      ...safeParse(localStorage.getItem(scopedKey(KEYS.MOBIL_SERVICE, target)), {}),
    };
  },
  setMobilService(service: MobilServiceInfo, scope?: string) {
    const target = scope || this.getActiveScope();
    localStorage.setItem(scopedKey(KEYS.MOBIL_SERVICE, target), JSON.stringify(service));
  },

  getTrips(scope?: string): TripEntity[] {
    const target = scope || this.getActiveScope();
    const list = safeParse<TripEntity[]>(localStorage.getItem(scopedKey(KEYS.TRIPS, target)), []);
    if (!Array.isArray(list)) return [];
    return list.map((t) => ({
      ...t,
      driverCommissionPercent: Number(t.driverCommissionPercent) || 0,
      driverCommissionAmount: Number(t.driverCommissionAmount) || 0,
    }));
  },
  setTrips(trips: TripEntity[], scope?: string) {
    const target = scope || this.getActiveScope();
    localStorage.setItem(scopedKey(KEYS.TRIPS, target), JSON.stringify(trips));
  },

  getBookings(scope?: string): BookingEntity[] {
    const target = scope || this.getActiveScope();
    const list = safeParse<BookingEntity[]>(localStorage.getItem(scopedKey(KEYS.BOOKINGS, target)), []);
    return Array.isArray(list) ? list : [];
  },
  setBookings(bookings: BookingEntity[], scope?: string) {
    const target = scope || this.getActiveScope();
    localStorage.setItem(scopedKey(KEYS.BOOKINGS, target), JSON.stringify(bookings));
  },

  getLastBackupTime(scope?: string): number {
    const target = scope || this.getActiveScope();
    const raw = localStorage.getItem(scopedKey(KEYS.LAST_BACKUP_TIME, target));
    const num = raw ? Number(raw) : 0;
    return Number.isFinite(num) ? num : 0;
  },
  setLastBackupTime(ms: number, scope?: string) {
    const target = scope || this.getActiveScope();
    localStorage.setItem(scopedKey(KEYS.LAST_BACKUP_TIME, target), String(ms));
  },

  // Read only to migrate accounts created before Firebase Authentication was used.
  getLocalAccount(email: string): LegacyLocalAccount | null {
    const accounts = safeParse<Record<string, LegacyLocalAccount>>(
      localStorage.getItem(KEYS.LOCAL_ACCOUNTS),
      {},
    );
    return accounts[email.trim().toLowerCase()] || null;
  },

  removeLocalAccount(email: string) {
    const clean = email.trim().toLowerCase();
    const accounts = safeParse<Record<string, LegacyLocalAccount>>(
      localStorage.getItem(KEYS.LOCAL_ACCOUNTS),
      {},
    );
    delete accounts[clean];
    localStorage.setItem(KEYS.LOCAL_ACCOUNTS, JSON.stringify(accounts));
  },

  snapshotLegacyAccount(
    email: string,
    fallbackPhone = '',
    fallbackBirthDate = '',
  ): LocalAccountSnapshot {
    const cleanEmail = email.trim().toLowerCase();
    const sourceScope = this.getActiveScope();
    const existingProfile = this.getProfile(sourceScope);
    const profileMatchesAccount =
      existingProfile.driverEmail.trim().toLowerCase() === cleanEmail ||
      existingProfile.savedEmail.trim().toLowerCase() === cleanEmail;

    if (profileMatchesAccount) {
      return {
        profile: existingProfile,
        documents: this.getDocuments(sourceScope),
        mobilService: this.getMobilService(sourceScope),
        trips: this.getTrips(sourceScope),
        bookings: this.getBookings(sourceScope),
        lastBackupTime: this.getLastBackupTime(sourceScope),
      };
    }

    return {
      profile: {
        ...createDefaultProfile(),
        driverEmail: cleanEmail,
        savedEmail: cleanEmail,
        driverPhone: fallbackPhone,
        birthDate: fallbackBirthDate,
      },
      documents: createDefaultDocuments(),
      mobilService: createDefaultMobilService(),
      trips: [],
      bookings: [],
      lastBackupTime: 0,
    };
  },

  setScopeSnapshot(snapshot: LocalAccountSnapshot, scope: string) {
    this.setProfile(snapshot.profile, scope);
    this.setDocuments(snapshot.documents, scope);
    this.setMobilService(snapshot.mobilService, scope);
    this.setTrips(snapshot.trips, scope);
    this.setBookings(snapshot.bookings, scope);
    this.setLastBackupTime(snapshot.lastBackupTime, scope);
  },

  getPendingAuthMigration(uid: string): PendingAuthMigration | null {
    const migrations = safeParse<Record<string, PendingAuthMigration>>(
      localStorage.getItem(KEYS.PENDING_AUTH_MIGRATIONS),
      {},
    );
    return migrations[uid] || null;
  },

  savePendingAuthMigration(migration: PendingAuthMigration) {
    const migrations = safeParse<Record<string, PendingAuthMigration>>(
      localStorage.getItem(KEYS.PENDING_AUTH_MIGRATIONS),
      {},
    );
    migrations[migration.uid] = migration;
    localStorage.setItem(KEYS.PENDING_AUTH_MIGRATIONS, JSON.stringify(migrations));
    this.setScopeSnapshot(migration.snapshot, this.scopeForUid(migration.uid));
  },

  completePendingAuthMigration(uid: string) {
    const migrations = safeParse<Record<string, PendingAuthMigration>>(
      localStorage.getItem(KEYS.PENDING_AUTH_MIGRATIONS),
      {},
    );
    const migration = migrations[uid];
    if (!migration) return;
    delete migrations[uid];
    localStorage.setItem(KEYS.PENDING_AUTH_MIGRATIONS, JSON.stringify(migrations));
    if (migration.legacyLocalAccount) this.removeLocalAccount(migration.email);
  },

  getPendingEmailVerification(): string | null {
    return localStorage.getItem(KEYS.PENDING_EMAIL_VERIFICATION);
  },
  setPendingEmailVerification(email: string) {
    localStorage.setItem(KEYS.PENDING_EMAIL_VERIFICATION, email.trim().toLowerCase());
  },
  clearPendingEmailVerification() {
    localStorage.removeItem(KEYS.PENDING_EMAIL_VERIFICATION);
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
