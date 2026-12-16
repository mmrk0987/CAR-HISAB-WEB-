import type {
  AdminUserBackupRecord,
  AdminUserBundle,
  AppLanguage,
  AppThemeMode,
  BackupMetaHeader,
  BookingEntity,
  BookingStatus,
  HydratedBackupPayload,
  MobilServiceInfo,
  TripEntity,
  UserProfile,
  VehicleDocuments,
} from '../types/carHisab';
import { formatDateDdMmmYyyy } from '../i18n/appStrings';
import { computeTripFinancials } from '../utils/tripMath';

export const BACKUP_SCHEMA_VERSION = 1 as const;
const VALID_LANGUAGES: AppLanguage[] = ['BANGLA', 'ENGLISH', 'HINDI', 'TAMIL', 'URDU'];
const VALID_THEMES: AppThemeMode[] = ['DARK', 'LIGHT', 'SYSTEM'];
const VALID_BOOKING_STATUSES: BookingStatus[] = ['CONFIRMED', 'PENDING', 'COMPLETED', 'CANCELLED'];

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

/**
 * Recursively omits keys whose values are null, undefined, empty string "",
 * empty array [], or empty plain object {}. Preserves 0 and false.
 */
export function stripBlankFields<T>(value: T): T {
  if (Array.isArray(value)) {
    const cleanedItems = value
      .map((item) => stripBlankFields(item))
      .filter((item) => {
        if (item === null || item === undefined || item === '') return false;
        if (Array.isArray(item) && item.length === 0) return false;
        if (isPlainObject(item) && Object.keys(item).length === 0) return false;
        return true;
      });
    return cleanedItems as unknown as T;
  }

  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, rawVal] of Object.entries(value)) {
      if (rawVal === null || rawVal === undefined || rawVal === '') continue;
      const cleaned = stripBlankFields(rawVal);
      if (cleaned === null || cleaned === undefined || cleaned === '') continue;
      if (Array.isArray(cleaned) && cleaned.length === 0) continue;
      if (isPlainObject(cleaned) && Object.keys(cleaned).length === 0) continue;
      out[key] = cleaned;
    }
    return out as T;
  }

  return value;
}

export function serializeCompactBackupFromBundle(bundle: AdminUserBundle): {
  json: string;
  meta: BackupMetaHeader;
  byteSize: number;
} {
  const meta: BackupMetaHeader = {
    app: 'CarHisab',
    version: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    targetUserId: bundle.user.uid,
    counts: {
      trips: bundle.trips.length,
      bookings: bundle.bookings.length,
      hasDocuments: Boolean(bundle.documents),
      hasMobilService: Boolean(bundle.mobilService),
    },
  };

  // Omit ephemeral client-only fields from profile export while keeping full operational record
  const rawProfile: Record<string, unknown> = {
    carName: bundle.user.profile.carName,
    carModel: bundle.user.profile.carModel,
    carNumber: bundle.user.profile.carNumber,
    driverName: bundle.user.profile.driverName,
    driverNameBangla: bundle.user.profile.driverNameBangla,
    driverNameEnglish: bundle.user.profile.driverNameEnglish,
    birthDate: bundle.user.profile.birthDate,
    driverPhone: bundle.user.profile.driverPhone,
    driverEmail: bundle.user.profile.driverEmail,
    profileImageUri:
      bundle.user.profile.profileImageUri &&
      bundle.user.profile.profileImageUri.startsWith('http')
        ? bundle.user.profile.profileImageUri
        : null,
    nidFrontAttached: bundle.user.profile.nidFrontAttached,
    nidBackAttached: bundle.user.profile.nidBackAttached,
    selfieAttached: bundle.user.profile.selfieAttached,
    isProfileCompleted: bundle.user.profile.isProfileCompleted,
    isFreeTrialActive: bundle.user.profile.isFreeTrialActive,
    trialMonthsRemaining: bundle.user.profile.trialMonthsRemaining,
    registrationDateMillis: bundle.user.profile.registrationDateMillis,
    subscriptionExpiryMillis: bundle.user.profile.subscriptionExpiryMillis,
    userUniqueKey: bundle.user.profile.userUniqueKey,
    currentPlanName: bundle.user.profile.currentPlanName,
  };

  const exportTrips = bundle.trips.map(({ gratuity, ...rest }) => ({
    ...rest,
    tripExpense: gratuity,
  }));

  const dataBlock = stripBlankFields({
    profile: rawProfile,
    language: bundle.user.language,
    themeMode: bundle.user.themeMode,
    trips: exportTrips,
    bookings: bundle.bookings,
    documents: bundle.documents ?? undefined,
    mobilService: bundle.mobilService ?? undefined,
  });

  const envelope = {
    meta,
    data: dataBlock,
  };

  const json = JSON.stringify(envelope);
  const byteSize = new TextEncoder().encode(json).length;
  return { json, meta, byteSize };
}

export function downloadCompactBackupJson(bundle: AdminUserBundle): {
  filename: string;
  byteSize: number;
} {
  const { json, byteSize } = serializeCompactBackupFromBundle(bundle);
  const now = new Date();
  const stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
    '_',
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
    String(now.getSeconds()).padStart(2, '0'),
  ].join('');
  const keyPart = (bundle.user.profile.userUniqueKey || bundle.user.uid)
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 32);
  const filename = `CarHisab_Backup_${keyPart}_${stamp}.json`;

  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return { filename, byteSize };
}

function readNum(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function readStr(val: unknown, fallback = ''): string {
  if (typeof val === 'string') return val;
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  return fallback;
}

function readBool(val: unknown, fallback = false): boolean {
  if (typeof val === 'boolean') return val;
  return fallback;
}

export function hydrateUserProfile(
  raw: unknown,
  fallback?: UserProfile | null,
): UserProfile {
  const src = isPlainObject(raw) ? raw : {};
  const driverEmail = readStr(src.driverEmail, fallback?.driverEmail ?? '');
  const rawUri =
    src.profileImageUri === null || src.profileImageUri === undefined
      ? (fallback?.profileImageUri ?? null)
      : readStr(src.profileImageUri, '');

  return {
    carName: readStr(src.carName, ''),
    carModel: readStr(src.carModel, ''),
    carNumber: readStr(src.carNumber, ''),
    driverName: readStr(src.driverName, ''),
    driverNameBangla: readStr(src.driverNameBangla, ''),
    driverNameEnglish: readStr(src.driverNameEnglish, ''),
    birthDate: readStr(src.birthDate, ''),
    driverPhone: readStr(src.driverPhone, ''),
    driverEmail,
    bKashNumber: readStr(src.bKashNumber, ''),
    nidNumber: readStr(src.nidNumber, ''),
    address: readStr(src.address, ''),
    emergencyContact: readStr(src.emergencyContact, ''),
    profileImageUri: rawUri && rawUri.length > 0 ? rawUri : null,
    avatarSourceMode: fallback?.avatarSourceMode,
    rememberEmail: readBool(src.rememberEmail, true),
    savedEmail: readStr(src.savedEmail, driverEmail),
    nidFrontAttached: readBool(src.nidFrontAttached, false),
    nidBackAttached: readBool(src.nidBackAttached, false),
    selfieAttached: readBool(src.selfieAttached, false),
    isProfileCompleted: readBool(src.isProfileCompleted, false),
    isLoggedIn: false,
    isFreeTrialActive: readBool(src.isFreeTrialActive, false),
    trialMonthsRemaining: Math.max(0, Math.floor(readNum(src.trialMonthsRemaining, 0))),
    registrationDateMillis: Math.max(
      0,
      readNum(src.registrationDateMillis, fallback?.registrationDateMillis ?? Date.now()),
    ),
    subscriptionExpiryMillis: Math.max(0, readNum(src.subscriptionExpiryMillis, 0)),
    userUniqueKey: readStr(src.userUniqueKey, fallback?.userUniqueKey ?? 'USR-CARHISAB'),
    currentPlanName: readStr(src.currentPlanName, ''),
  };
}

export function hydrateTripEntity(raw: unknown, targetUid: string, indexOffset = 0): TripEntity {
  const src = isPlainObject(raw) ? raw : {};
  const id = Math.max(1, Math.floor(readNum(src.id, Date.now() + indexOffset)));
  const dateMillis = Math.max(1, readNum(src.dateMillis, Date.now()));
  const rent = Math.max(0, readNum(src.rent, 0));
  const commPct = Math.max(0, Math.min(100, readNum(src.driverCommissionPercent, 0)));
  const rawTripExpense =
    src.tripExpense !== undefined && src.tripExpense !== null && src.tripExpense !== ''
      ? src.tripExpense
      : src.gratuity;
  const gratuity = Math.max(0, readNum(rawTripExpense, 0));
  const maintenanceCost = Math.max(0, readNum(src.maintenanceCost, 0));
  const financials = computeTripFinancials({
    rent,
    commissionPercent: commPct,
    gratuity,
    maintenanceCost,
  });

  return {
    id,
    userId: readStr(src.userId, targetUid) || targetUid,
    vehicleId: readStr(src.vehicleId, 'VH-DEFAULT') || 'VH-DEFAULT',
    dateMillis,
    dateString: readStr(src.dateString, '') || formatDateDdMmmYyyy(dateMillis),
    place: readStr(src.place, '') || 'Trip',
    rent: financials.rent,
    driverCommissionPercent: financials.driverCommissionPercent,
    driverCommissionAmount:
      src.driverCommissionAmount !== undefined
        ? Math.max(0, readNum(src.driverCommissionAmount, financials.driverCommissionAmount))
        : financials.driverCommissionAmount,
    gratuity: financials.gratuity,
    maintenanceCost: financials.maintenanceCost,
    kmDriven: Math.max(0, readNum(src.kmDriven, 0)),
    description: readStr(src.description, ''),
    passengerName: readStr(src.passengerName, ''),
    passengerPhone: readStr(src.passengerPhone, ''),
    income: src.income !== undefined ? readNum(src.income, financials.income) : financials.income,
    profit: src.profit !== undefined ? readNum(src.profit, financials.profit) : financials.profit,
  };
}

export function hydrateBookingEntity(raw: unknown, indexOffset = 0): BookingEntity {
  const src = isPlainObject(raw) ? raw : {};
  const id = Math.max(1, Math.floor(readNum(src.id, Date.now() + indexOffset)));
  const tripDateMillis = Math.max(1, readNum(src.tripDateMillis, Date.now()));
  const totalFare = Math.max(0, readNum(src.totalFare, 0));
  const advancePaid = Math.max(0, readNum(src.advancePaid, 0));
  const rawStatus = readStr(src.status, 'CONFIRMED');
  const status: BookingStatus = VALID_BOOKING_STATUSES.includes(rawStatus as BookingStatus)
    ? (rawStatus as BookingStatus)
    : 'CONFIRMED';

  return {
    id,
    passengerName: readStr(src.passengerName, '') || 'Passenger',
    passengerPhone: readStr(src.passengerPhone, ''),
    pickupLocation: readStr(src.pickupLocation, '') || 'Pickup',
    dropLocation: readStr(src.dropLocation, '') || 'Destination',
    tripDateMillis,
    tripDateString: readStr(src.tripDateString, '') || formatDateDdMmmYyyy(tripDateMillis),
    tripTimeString: readStr(src.tripTimeString, '') || '08:00 AM',
    totalFare,
    advancePaid,
    dueFare: src.dueFare !== undefined ? readNum(src.dueFare, totalFare - advancePaid) : totalFare - advancePaid,
    status,
    notes: readStr(src.notes, ''),
    createdAtMillis: Math.max(1, readNum(src.createdAtMillis, Date.now())),
  };
}

export function hydrateVehicleDocuments(raw: unknown): VehicleDocuments {
  const src = isPlainObject(raw) ? raw : {};
  return {
    taxTokenExpiryMillis: Math.max(0, readNum(src.taxTokenExpiryMillis, 0)),
    taxTokenNumber: readStr(src.taxTokenNumber, ''),
    taxTokenPhotoUri: readStr(src.taxTokenPhotoUri, ''),
    fitnessExpiryMillis: Math.max(0, readNum(src.fitnessExpiryMillis, 0)),
    fitnessNumber: readStr(src.fitnessNumber, ''),
    fitnessPhotoUri: readStr(src.fitnessPhotoUri, ''),
    insuranceExpiryMillis: Math.max(0, readNum(src.insuranceExpiryMillis, 0)),
    insuranceNumber: readStr(src.insuranceNumber, ''),
    insurancePhotoUri: readStr(src.insurancePhotoUri, ''),
    drivingLicenseExpiryMillis: Math.max(0, readNum(src.drivingLicenseExpiryMillis, 0)),
    drivingLicenseNumber: readStr(src.drivingLicenseNumber, ''),
    drivingLicensePhotoUri: readStr(src.drivingLicensePhotoUri, ''),
  };
}

export function hydrateMobilService(raw: unknown): MobilServiceInfo {
  const src = isPlainObject(raw) ? raw : {};
  return {
    currentOdometerKm: Math.max(0, readNum(src.currentOdometerKm, 0)),
    lastMobilChangeKm: Math.max(0, readNum(src.lastMobilChangeKm, 0)),
    mobilChangeIntervalKm: Math.max(100, readNum(src.mobilChangeIntervalKm, 2500)),
    lastMobilChangeDateMillis: Math.max(0, readNum(src.lastMobilChangeDateMillis, 0)),
    mobilBrandGrade: readStr(src.mobilBrandGrade, ''),
    lastBrakeCheckKm: Math.max(0, readNum(src.lastBrakeCheckKm, 0)),
    lastAirFilterKm: Math.max(0, readNum(src.lastAirFilterKm, 0)),
    lastGearOilKm: Math.max(0, readNum(src.lastGearOilKm, 0)),
    generalNotes: readStr(src.generalNotes, ''),
  };
}

export type ParseBackupResult =
  | { ok: true; payload: HydratedBackupPayload }
  | { ok: false; error: string };

export function parseAndHydrateBackupJson(
  rawText: string,
  targetUid: string,
  fallbackProfile?: UserProfile | null,
): ParseBackupResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { ok: false, error: 'Backup JSON is empty. Upload a .json file or paste JSON text.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Syntax error';
    return { ok: false, error: `Invalid JSON format: ${msg}` };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'Invalid backup structure: root value must be a JSON object.' };
  }

  if (!isPlainObject(parsed.meta)) {
    return { ok: false, error: 'Missing required top-level "meta" header in backup JSON.' };
  }

  if (parsed.meta.app && parsed.meta.app !== 'CarHisab') {
    return {
      ok: false,
      error: `Unsupported backup source "${String(parsed.meta.app)}". Expected "CarHisab".`,
    };
  }

  if (parsed.meta.version !== BACKUP_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Schema version mismatch (found "${String(parsed.meta.version)}", expected v${BACKUP_SCHEMA_VERSION}).`,
    };
  }

  if (!isPlainObject(parsed.data)) {
    return { ok: false, error: 'Missing required "data" object in backup JSON.' };
  }

  const data = parsed.data;

  if (data.trips !== undefined && !Array.isArray(data.trips)) {
    return { ok: false, error: 'Invalid "data.trips" field: expected an array of trips.' };
  }

  if (data.bookings !== undefined && !Array.isArray(data.bookings)) {
    return { ok: false, error: 'Invalid "data.bookings" field: expected an array of bookings.' };
  }

  if (data.profile !== undefined && !isPlainObject(data.profile)) {
    return { ok: false, error: 'Invalid "data.profile" field: expected an object.' };
  }

  if (data.documents !== undefined && !isPlainObject(data.documents)) {
    return { ok: false, error: 'Invalid "data.documents" field: expected an object.' };
  }

  if (data.mobilService !== undefined && !isPlainObject(data.mobilService)) {
    return { ok: false, error: 'Invalid "data.mobilService" field: expected an object.' };
  }

  // Validate trip & booking IDs and deduplicate by numeric id (last entry wins)
  const tripMap = new Map<number, TripEntity>();
  if (Array.isArray(data.trips)) {
    for (let i = 0; i < data.trips.length; i++) {
      const item = data.trips[i];
      if (!isPlainObject(item)) {
        return { ok: false, error: `Invalid trip entry at index ${i}: expected object.` };
      }
      const rawId = readNum(item.id, -1);
      if (!Number.isFinite(rawId) || rawId <= 0) {
        return {
          ok: false,
          error: `Trip entry at index ${i} is missing a valid positive numeric "id".`,
        };
      }
      const hydrated = hydrateTripEntity(item, targetUid, i);
      tripMap.set(hydrated.id, hydrated);
    }
  }

  const bookingMap = new Map<number, BookingEntity>();
  if (Array.isArray(data.bookings)) {
    for (let i = 0; i < data.bookings.length; i++) {
      const item = data.bookings[i];
      if (!isPlainObject(item)) {
        return { ok: false, error: `Invalid booking entry at index ${i}: expected object.` };
      }
      const rawId = readNum(item.id, -1);
      if (!Number.isFinite(rawId) || rawId <= 0) {
        return {
          ok: false,
          error: `Booking entry at index ${i} is missing a valid positive numeric "id".`,
        };
      }
      const hydrated = hydrateBookingEntity(item, i);
      bookingMap.set(hydrated.id, hydrated);
    }
  }

  const trips = Array.from(tripMap.values()).sort((a, b) => b.dateMillis - a.dateMillis);
  const bookings = Array.from(bookingMap.values()).sort(
    (a, b) => b.tripDateMillis - a.tripDateMillis,
  );

  const rawLang = readStr(data.language, 'BANGLA');
  const language: AppLanguage = VALID_LANGUAGES.includes(rawLang as AppLanguage)
    ? (rawLang as AppLanguage)
    : 'BANGLA';

  const rawTheme = readStr(data.themeMode, 'DARK');
  const themeMode: AppThemeMode = VALID_THEMES.includes(rawTheme as AppThemeMode)
    ? (rawTheme as AppThemeMode)
    : 'DARK';

  const profile = data.profile ? hydrateUserProfile(data.profile, fallbackProfile) : null;
  const documents = data.documents ? hydrateVehicleDocuments(data.documents) : null;
  const mobilService = data.mobilService ? hydrateMobilService(data.mobilService) : null;

  const exportedAt = readStr(parsed.meta.exportedAt, new Date().toISOString());
  const sourceTargetId = readStr(parsed.meta.targetUserId, '');

  return {
    ok: true,
    payload: {
      meta: {
        app: 'CarHisab',
        version: BACKUP_SCHEMA_VERSION,
        exportedAt,
        targetUserId: sourceTargetId,
        counts: {
          trips: trips.length,
          bookings: bookings.length,
          hasDocuments: Boolean(documents),
          hasMobilService: Boolean(mobilService),
        },
      },
      sourceKind: 'JSON',
      profile,
      language,
      themeMode,
      trips,
      bookings,
      documents,
      mobilService,
    },
  };
}

export function hydratePayloadFromSnapshot(
  snapshot: AdminUserBackupRecord,
  targetUid: string,
  fallbackProfile?: UserProfile | null,
): HydratedBackupPayload {
  const trips = snapshot.trips.map((t, i) => hydrateTripEntity(t, targetUid, i));
  const bookings = snapshot.bookings.map((b, i) => hydrateBookingEntity(b, i));

  return {
    meta: {
      app: 'CarHisab',
      version: BACKUP_SCHEMA_VERSION,
      exportedAt: new Date(snapshot.createdAtMillis || Date.now()).toISOString(),
      targetUserId: snapshot.targetUserId,
      counts: {
        trips: trips.length,
        bookings: bookings.length,
        hasDocuments: Boolean(snapshot.documents),
        hasMobilService: Boolean(snapshot.mobilService),
      },
    },
    sourceLabel: snapshot.label || snapshot.backupId,
    sourceKind: 'CLOUD_SNAPSHOT',
    profile: hydrateUserProfile(snapshot.profile, fallbackProfile),
    language: VALID_LANGUAGES.includes(snapshot.language) ? snapshot.language : 'BANGLA',
    themeMode: VALID_THEMES.includes(snapshot.themeMode) ? snapshot.themeMode : 'DARK',
    trips,
    bookings,
    documents: snapshot.documents ? hydrateVehicleDocuments(snapshot.documents) : null,
    mobilService: snapshot.mobilService ? hydrateMobilService(snapshot.mobilService) : null,
  };
}
