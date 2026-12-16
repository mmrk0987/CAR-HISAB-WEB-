import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import type {
  AppLanguage,
  AppThemeMode,
  AvatarSourceMode,
  BookingEntity,
  BookingStatus,
  MobilServiceInfo,
  TripEntity,
  UserProfile,
  VehicleDocuments,
} from '../types/carHisab';
import { isValidCompressedAvatarDataUrl, MAX_AVATAR_DATA_URL_LENGTH } from '../utils/avatarImage';
import { computeTripFinancials } from '../utils/tripMath';

// Blueprint-synchronized volumetric limits & regex constants
const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const MAX_CAR_NAME = 100;
const MAX_CAR_MODEL = 100;
const MAX_CAR_NUMBER = 60;
const MAX_DRIVER_NAME = 120;
const MAX_BIRTH_DATE = 30;
const MAX_PHONE = 30;
const MAX_EMAIL = 160;
const MAX_PHOTO_URL = 500;
const MAX_UNIQUE_KEY = 64;
const MAX_PLAN_NAME = 120;
const MAX_PLACE = 200;
const MAX_DATE_STR = 40;
const MAX_TIME_STR = 30;
const MAX_VEHICLE_ID = 100;
const MAX_NOTES = 500;
const MAX_DOC_NUM = 80;
const MAX_LOCATION = 160;
const MAX_MOBIL_GRADE = 100;
const MAX_TRX_ID = 80;

export function clampStr(value: string | null | undefined, maxLen: number): string {
  return (value ?? '').trim().slice(0, maxLen);
}

export function clampNonEmpty(value: string | null | undefined, maxLen: number, fallback: string): string {
  const s = clampStr(value, maxLen);
  return s.length > 0 ? s : fallback.slice(0, maxLen);
}

export function clampNonNeg(value: number): number {
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

export function clampId(value: string | null | undefined, fallback: string, maxLen = MAX_UNIQUE_KEY): string {
  const cleaned = (value ?? '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, maxLen);
  return cleaned.length > 0 && SAFE_ID_REGEX.test(cleaned) ? cleaned : fallback;
}

function sanitizeRemotePhotoUrl(uri: string | null | undefined): string {
  if (!uri) return '';
  if (uri.startsWith('https://') || uri.startsWith('http://')) {
    return uri.slice(0, MAX_PHOTO_URL);
  }
  return '';
}

export function buildUserDocPayload(
  uid: string,
  profile: UserProfile,
  language: AppLanguage,
  themeMode: AppThemeMode,
) {
  return {
    ownerId: uid,
    carName: clampStr(profile.carName, MAX_CAR_NAME),
    carModel: clampStr(profile.carModel, MAX_CAR_MODEL),
    carNumber: clampStr(profile.carNumber, MAX_CAR_NUMBER),
    driverName: clampStr(profile.driverName, MAX_DRIVER_NAME),
    driverNameBangla: clampStr(profile.driverNameBangla, MAX_DRIVER_NAME),
    driverNameEnglish: clampStr(profile.driverNameEnglish, MAX_DRIVER_NAME),
    birthDate: clampStr(profile.birthDate, MAX_BIRTH_DATE),
    driverPhone: clampStr(profile.driverPhone, MAX_PHONE),
    driverEmail: clampStr(profile.driverEmail, MAX_EMAIL),
    bKashNumber: clampStr(profile.bKashNumber, MAX_PHONE),
    nidNumber: clampStr(profile.nidNumber, MAX_DOC_NUM),
    address: clampStr(profile.address, MAX_LOCATION),
    emergencyContact: clampStr(profile.emergencyContact, MAX_PHONE),
    photoUrl: sanitizeRemotePhotoUrl(profile.profileImageUri),
    nidFrontAttached: Boolean(profile.nidFrontAttached),
    nidBackAttached: Boolean(profile.nidBackAttached),
    selfieAttached: Boolean(profile.selfieAttached),
    isProfileCompleted: Boolean(profile.isProfileCompleted),
    isFreeTrialActive: Boolean(profile.isFreeTrialActive),
    trialMonthsRemaining: Math.max(0, Math.min(120, Math.floor(profile.trialMonthsRemaining || 0))),
    registrationDateMillis: clampNonNeg(profile.registrationDateMillis || Date.now()),
    subscriptionExpiryMillis: clampNonNeg(profile.subscriptionExpiryMillis || 0),
    userUniqueKey: clampId(profile.userUniqueKey, 'USR-CARHISAB'),
    currentPlanName: clampStr(profile.currentPlanName, MAX_PLAN_NAME),
    language,
    themeMode,
  };
}

export function buildTripDocPayload(uid: string, trip: TripEntity) {
  const financials = computeTripFinancials({
    rent: trip.rent,
    commissionPercent: trip.driverCommissionPercent ?? 0,
    gratuity: trip.gratuity,
    maintenanceCost: trip.maintenanceCost,
  });
  const kmDriven = clampNonNeg(trip.kmDriven);
  return {
    id: Math.max(1, Math.floor(trip.id || Date.now())),
    ownerId: uid,
    userId: clampNonEmpty(trip.userId, MAX_EMAIL, uid),
    vehicleId: clampNonEmpty(trip.vehicleId, MAX_VEHICLE_ID, 'VH-DEFAULT'),
    dateMillis: trip.dateMillis > 0 ? trip.dateMillis : Date.now(),
    dateString: clampNonEmpty(trip.dateString, MAX_DATE_STR, '01 Jan 2026'),
    place: clampNonEmpty(trip.place, MAX_PLACE, 'Trip'),
    rent: financials.rent,
    driverCommissionPercent: financials.driverCommissionPercent,
    driverCommissionAmount: financials.driverCommissionAmount,
    gratuity: financials.gratuity,
    maintenanceCost: financials.maintenanceCost,
    kmDriven,
    description: clampStr(trip.description, MAX_NOTES),
    passengerName: clampStr(trip.passengerName, MAX_DRIVER_NAME),
    passengerPhone: clampStr(trip.passengerPhone, MAX_PHONE),
    income: financials.income,
    profit: financials.profit,
  };
}

export function buildBookingDocPayload(uid: string, booking: BookingEntity) {
  const totalFare = clampNonNeg(booking.totalFare);
  const advancePaid = clampNonNeg(booking.advancePaid);
  return {
    id: Math.max(1, Math.floor(booking.id || Date.now())),
    ownerId: uid,
    passengerName: clampNonEmpty(booking.passengerName, MAX_DRIVER_NAME, 'Passenger'),
    passengerPhone: clampStr(booking.passengerPhone, MAX_PHONE),
    pickupLocation: clampNonEmpty(booking.pickupLocation, MAX_LOCATION, 'Pickup'),
    dropLocation: clampNonEmpty(booking.dropLocation, MAX_LOCATION, 'Destination'),
    tripDateMillis: booking.tripDateMillis > 0 ? booking.tripDateMillis : Date.now(),
    tripDateString: clampNonEmpty(booking.tripDateString, MAX_DATE_STR, '01 Jan 2026'),
    tripTimeString: clampNonEmpty(booking.tripTimeString, MAX_TIME_STR, '08:00 AM'),
    totalFare,
    advancePaid,
    dueFare: totalFare - advancePaid,
    status: booking.status,
    notes: clampStr(booking.notes, MAX_NOTES),
    createdAtMillis: booking.createdAtMillis > 0 ? booking.createdAtMillis : Date.now(),
  };
}

export function buildDocsPayload(uid: string, docs: VehicleDocuments) {
  return {
    ownerId: uid,
    taxTokenExpiryMillis: clampNonNeg(docs.taxTokenExpiryMillis),
    taxTokenNumber: clampStr(docs.taxTokenNumber, MAX_DOC_NUM),
    taxTokenPhotoUri: clampStr(docs.taxTokenPhotoUri || '', 750000),
    fitnessExpiryMillis: clampNonNeg(docs.fitnessExpiryMillis),
    fitnessNumber: clampStr(docs.fitnessNumber, MAX_DOC_NUM),
    fitnessPhotoUri: clampStr(docs.fitnessPhotoUri || '', 750000),
    insuranceExpiryMillis: clampNonNeg(docs.insuranceExpiryMillis),
    insuranceNumber: clampStr(docs.insuranceNumber, MAX_DOC_NUM),
    insurancePhotoUri: clampStr(docs.insurancePhotoUri || '', 750000),
    drivingLicenseExpiryMillis: clampNonNeg(docs.drivingLicenseExpiryMillis),
    drivingLicenseNumber: clampStr(docs.drivingLicenseNumber, MAX_DOC_NUM),
    drivingLicensePhotoUri: clampStr(docs.drivingLicensePhotoUri || '', 750000),
  };
}

export function buildMobilPayload(uid: string, service: MobilServiceInfo) {
  return {
    ownerId: uid,
    currentOdometerKm: clampNonNeg(service.currentOdometerKm),
    lastMobilChangeKm: clampNonNeg(service.lastMobilChangeKm),
    mobilChangeIntervalKm: Math.max(100, clampNonNeg(service.mobilChangeIntervalKm || 2500)),
    lastMobilChangeDateMillis: clampNonNeg(service.lastMobilChangeDateMillis),
    mobilBrandGrade: clampStr(service.mobilBrandGrade, MAX_MOBIL_GRADE),
    lastBrakeCheckKm: clampNonNeg(service.lastBrakeCheckKm),
    lastAirFilterKm: clampNonNeg(service.lastAirFilterKm),
    lastGearOilKm: clampNonNeg(service.lastGearOilKm),
    generalNotes: clampStr(service.generalNotes, MAX_NOTES),
  };
}

export interface CloudAvatarState {
  dataUrl: string;
  sourceMode: AvatarSourceMode;
}

export interface CloudUserBundle {
  existsInCloud: boolean;
  profile: Partial<UserProfile> | null;
  avatar: CloudAvatarState | null;
  language?: AppLanguage;
  themeMode?: AppThemeMode;
  trips: TripEntity[];
  bookings: BookingEntity[];
  documents: VehicleDocuments | null;
  mobilService: MobilServiceInfo | null;
}

function mapTripData(uid: string, data: DocumentData): TripEntity {
  return {
    id: Number(data.id) || Date.now(),
    userId: String(data.userId || uid),
    vehicleId: String(data.vehicleId || 'VH-DEFAULT'),
    dateMillis: Number(data.dateMillis) || Date.now(),
    dateString: String(data.dateString || ''),
    place: String(data.place || ''),
    rent: Number(data.rent) || 0,
    driverCommissionPercent: Number(data.driverCommissionPercent) || 0,
    driverCommissionAmount: Number(data.driverCommissionAmount) || 0,
    gratuity: Number(data.gratuity) || 0,
    maintenanceCost: Number(data.maintenanceCost) || 0,
    kmDriven: Number(data.kmDriven) || 0,
    description: String(data.description || ''),
    passengerName: String(data.passengerName || ''),
    passengerPhone: String(data.passengerPhone || ''),
    income: Number(data.income) || 0,
    profit: Number(data.profit) || 0,
  };
}

function mapBookingData(data: DocumentData): BookingEntity {
  return {
    id: Number(data.id) || Date.now(),
    passengerName: String(data.passengerName || ''),
    passengerPhone: String(data.passengerPhone || ''),
    pickupLocation: String(data.pickupLocation || ''),
    dropLocation: String(data.dropLocation || ''),
    tripDateMillis: Number(data.tripDateMillis) || Date.now(),
    tripDateString: String(data.tripDateString || ''),
    tripTimeString: String(data.tripTimeString || '08:00 AM'),
    totalFare: Number(data.totalFare) || 0,
    advancePaid: Number(data.advancePaid) || 0,
    dueFare: Number(data.dueFare) || 0,
    status: (data.status as BookingStatus) || 'CONFIRMED',
    notes: String(data.notes || ''),
    createdAtMillis: Number(data.createdAtMillis) || Date.now(),
  };
}

function mapDocsData(data: DocumentData): VehicleDocuments {
  return {
    taxTokenExpiryMillis: Number(data.taxTokenExpiryMillis) || 0,
    taxTokenNumber: String(data.taxTokenNumber || ''),
    taxTokenPhotoUri: String(data.taxTokenPhotoUri || ''),
    fitnessExpiryMillis: Number(data.fitnessExpiryMillis) || 0,
    fitnessNumber: String(data.fitnessNumber || ''),
    fitnessPhotoUri: String(data.fitnessPhotoUri || ''),
    insuranceExpiryMillis: Number(data.insuranceExpiryMillis) || 0,
    insuranceNumber: String(data.insuranceNumber || ''),
    insurancePhotoUri: String(data.insurancePhotoUri || ''),
    drivingLicenseExpiryMillis: Number(data.drivingLicenseExpiryMillis) || 0,
    drivingLicenseNumber: String(data.drivingLicenseNumber || ''),
    drivingLicensePhotoUri: String(data.drivingLicensePhotoUri || ''),
  };
}

function mapMobilData(data: DocumentData): MobilServiceInfo {
  return {
    currentOdometerKm: Number(data.currentOdometerKm) || 0,
    lastMobilChangeKm: Number(data.lastMobilChangeKm) || 0,
    mobilChangeIntervalKm: Number(data.mobilChangeIntervalKm) || 2500,
    lastMobilChangeDateMillis: Number(data.lastMobilChangeDateMillis) || 0,
    mobilBrandGrade: String(data.mobilBrandGrade || ''),
    lastBrakeCheckKm: Number(data.lastBrakeCheckKm) || 0,
    lastAirFilterKm: Number(data.lastAirFilterKm) || 0,
    lastGearOilKm: Number(data.lastGearOilKm) || 0,
    generalNotes: String(data.generalNotes || ''),
  };
}

function mapProfileFields(uData: DocumentData): Partial<UserProfile> {
  return {
    carName: String(uData.carName || ''),
    carModel: String(uData.carModel || ''),
    carNumber: String(uData.carNumber || ''),
    driverName: String(uData.driverName || ''),
    driverNameBangla: String(uData.driverNameBangla || ''),
    driverNameEnglish: String(uData.driverNameEnglish || ''),
    birthDate: String(uData.birthDate || ''),
    driverPhone: String(uData.driverPhone || ''),
    driverEmail: String(uData.driverEmail || ''),
    bKashNumber: String(uData.bKashNumber || ''),
    nidNumber: String(uData.nidNumber || ''),
    address: String(uData.address || ''),
    emergencyContact: String(uData.emergencyContact || ''),
    nidFrontAttached: Boolean(uData.nidFrontAttached),
    nidBackAttached: Boolean(uData.nidBackAttached),
    selfieAttached: Boolean(uData.selfieAttached),
    isProfileCompleted: Boolean(uData.isProfileCompleted),
    isFreeTrialActive: Boolean(uData.isFreeTrialActive),
    trialMonthsRemaining: Number(uData.trialMonthsRemaining) || 0,
    registrationDateMillis: Number(uData.registrationDateMillis) || Date.now(),
    subscriptionExpiryMillis: Number(uData.subscriptionExpiryMillis) || 0,
    userUniqueKey: String(uData.userUniqueKey || ''),
    currentPlanName: (() => {
      const pn = String(uData.currentPlanName || '');
      if (!pn || pn.toLowerCase().includes('life') || pn.toLowerCase().includes('lifetime') || pn.includes('আজীবন')) {
        return 'ফ্রি — ১ বছর (Free for 1 year)';
      }
      return pn;
    })(),
  };
}

export const firestoreSync = {
  async ensureUserDocument(
    uid: string,
    profile: UserProfile,
    language: AppLanguage,
    themeMode: AppThemeMode,
  ): Promise<boolean> {
    const path = `users/${uid}`;
    const ref = doc(db, 'users', uid);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          ...buildUserDocPayload(uid, profile, language, themeMode),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return false;
      }
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async loadUserCloudBundle(uid: string): Promise<CloudUserBundle> {
    const userPath = `users/${uid}`;
    try {
      const userSnap = await getDoc(doc(db, 'users', uid));
      if (!userSnap.exists()) {
        return {
          existsInCloud: false,
          profile: null,
          avatar: null,
          trips: [],
          bookings: [],
          documents: null,
          mobilService: null,
        };
      }

      const uData = userSnap.data();
      const tripsPath = `users/${uid}/trips`;
      const bookingsPath = `users/${uid}/bookings`;
      const docsPath = `users/${uid}/vehicleDocuments/current`;
      const mobilPath = `users/${uid}/mobilServices/current`;
      const avatarPath = `users/${uid}/profileAvatar/current`;

      const [tripsSnap, bookingsSnap, docsSnap, mobilSnap, avatarSnap] = await Promise.all([
        getDocs(query(collection(db, tripsPath), where('ownerId', '==', uid), limit(400))).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, tripsPath),
        ),
        getDocs(query(collection(db, bookingsPath), where('ownerId', '==', uid), limit(200))).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, bookingsPath),
        ),
        getDoc(doc(db, docsPath)).catch((err) => handleFirestoreError(err, OperationType.GET, docsPath)),
        getDoc(doc(db, mobilPath)).catch((err) => handleFirestoreError(err, OperationType.GET, mobilPath)),
        getDoc(doc(db, avatarPath)).catch((err) => handleFirestoreError(err, OperationType.GET, avatarPath)),
      ]);

      const trips: TripEntity[] = tripsSnap.docs
        .map((d) => mapTripData(uid, d.data()))
        .sort((a, b) => b.dateMillis - a.dateMillis);

      const bookings: BookingEntity[] = bookingsSnap.docs
        .map((d) => mapBookingData(d.data()))
        .sort((a, b) => a.tripDateMillis - b.tripDateMillis);

      const documents: VehicleDocuments | null = docsSnap.exists()
        ? mapDocsData(docsSnap.data())
        : null;

      const mobilService: MobilServiceInfo | null = mobilSnap.exists()
        ? mapMobilData(mobilSnap.data())
        : null;

      const avatar: CloudAvatarState | null = avatarSnap.exists()
        ? {
            dataUrl: String(avatarSnap.data().dataUrl || ''),
            sourceMode: (['GOOGLE', 'CUSTOM', 'REMOVED'].includes(String(avatarSnap.data().sourceMode))
              ? avatarSnap.data().sourceMode
              : 'GOOGLE') as AvatarSourceMode,
          }
        : null;

      const remoteGooglePhoto = uData.photoUrl ? String(uData.photoUrl) : null;
      let resolvedPhotoUri: string | null = remoteGooglePhoto;
      let resolvedSourceMode: AvatarSourceMode = 'GOOGLE';

      if (avatar) {
        resolvedSourceMode = avatar.sourceMode;
        if (avatar.sourceMode === 'REMOVED') {
          resolvedPhotoUri = null;
        } else if (avatar.sourceMode === 'CUSTOM' && avatar.dataUrl) {
          resolvedPhotoUri = avatar.dataUrl;
        } else {
          resolvedPhotoUri = remoteGooglePhoto;
        }
      }

      return {
        existsInCloud: true,
        profile: {
          ...mapProfileFields(uData),
          profileImageUri: resolvedPhotoUri,
          avatarSourceMode: resolvedSourceMode,
        },
        avatar,
        language: uData.language as AppLanguage | undefined,
        themeMode: uData.themeMode as AppThemeMode | undefined,
        trips,
        bookings,
        documents,
        mobilService,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, userPath);
    }
  },

  subscribeUserCloudData(
    uid: string,
    handlers: {
      onUserDoc: (data: {
        profile: Partial<UserProfile>;
        photoUrl: string | null;
        language?: AppLanguage;
        themeMode?: AppThemeMode;
      }) => void;
      onAvatar: (avatar: CloudAvatarState | null) => void;
      onTrips: (trips: TripEntity[]) => void;
      onBookings: (bookings: BookingEntity[]) => void;
      onDocuments: (docs: VehicleDocuments) => void;
      onMobilService: (mobil: MobilServiceInfo) => void;
      onError?: (err: unknown) => void;
    },
  ): () => void {
    const userPath = `users/${uid}`;
    const avatarPath = `users/${uid}/profileAvatar/current`;
    const tripsPath = `users/${uid}/trips`;
    const bookingsPath = `users/${uid}/bookings`;
    const docsPath = `users/${uid}/vehicleDocuments/current`;
    const mobilPath = `users/${uid}/mobilServices/current`;

    const unsubUser = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (!snap.exists()) return;
        const uData = snap.data();
        handlers.onUserDoc({
          profile: mapProfileFields(uData),
          photoUrl: uData.photoUrl ? String(uData.photoUrl) : null,
          language: uData.language as AppLanguage | undefined,
          themeMode: uData.themeMode as AppThemeMode | undefined,
        });
      },
      (err) => {
        handlers.onError?.(err);
        handleFirestoreError(err, OperationType.GET, userPath);
      },
    );

    const unsubAvatar = onSnapshot(
      doc(db, 'users', uid, 'profileAvatar', 'current'),
      (snap) => {
        if (!snap.exists()) {
          handlers.onAvatar(null);
          return;
        }
        const aData = snap.data();
        handlers.onAvatar({
          dataUrl: String(aData.dataUrl || ''),
          sourceMode: (['GOOGLE', 'CUSTOM', 'REMOVED'].includes(String(aData.sourceMode))
            ? aData.sourceMode
            : 'GOOGLE') as AvatarSourceMode,
        });
      },
      (err) => {
        handlers.onError?.(err);
        handleFirestoreError(err, OperationType.GET, avatarPath);
      },
    );

    const unsubTrips = onSnapshot(
      query(collection(db, tripsPath), where('ownerId', '==', uid), limit(400)),
      (snap) => {
        const list = snap.docs
          .map((d) => mapTripData(uid, d.data()))
          .sort((a, b) => b.dateMillis - a.dateMillis);
        handlers.onTrips(list);
      },
      (err) => {
        handlers.onError?.(err);
        handleFirestoreError(err, OperationType.LIST, tripsPath);
      },
    );

    const unsubBookings = onSnapshot(
      query(collection(db, bookingsPath), where('ownerId', '==', uid), limit(200)),
      (snap) => {
        const list = snap.docs
          .map((d) => mapBookingData(d.data()))
          .sort((a, b) => a.tripDateMillis - b.tripDateMillis);
        handlers.onBookings(list);
      },
      (err) => {
        handlers.onError?.(err);
        handleFirestoreError(err, OperationType.LIST, bookingsPath);
      },
    );

    const unsubDocs = onSnapshot(
      doc(db, 'users', uid, 'vehicleDocuments', 'current'),
      (snap) => {
        if (!snap.exists()) return;
        handlers.onDocuments(mapDocsData(snap.data()));
      },
      (err) => {
        handlers.onError?.(err);
        handleFirestoreError(err, OperationType.GET, docsPath);
      },
    );

    const unsubMobil = onSnapshot(
      doc(db, 'users', uid, 'mobilServices', 'current'),
      (snap) => {
        if (!snap.exists()) return;
        handlers.onMobilService(mapMobilData(snap.data()));
      },
      (err) => {
        handlers.onError?.(err);
        handleFirestoreError(err, OperationType.GET, mobilPath);
      },
    );

    return () => {
      unsubUser();
      unsubAvatar();
      unsubTrips();
      unsubBookings();
      unsubDocs();
      unsubMobil();
    };
  },

  async saveProfileAvatar(uid: string, input: CloudAvatarState): Promise<void> {
    const path = `users/${uid}/profileAvatar/current`;
    const ref = doc(db, 'users', uid, 'profileAvatar', 'current');
    const cleanDataUrl =
      input.sourceMode === 'CUSTOM' && isValidCompressedAvatarDataUrl(input.dataUrl)
        ? input.dataUrl.slice(0, MAX_AVATAR_DATA_URL_LENGTH)
        : '';
    const finalMode: AvatarSourceMode =
      input.sourceMode === 'CUSTOM' && !cleanDataUrl ? 'GOOGLE' : input.sourceMode;

    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          ownerId: uid,
          dataUrl: cleanDataUrl,
          sourceMode: finalMode,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          dataUrl: cleanDataUrl,
          sourceMode: finalMode,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async syncProfileDetails(uid: string, profile: UserProfile): Promise<void> {
    const path = `users/${uid}`;
    const updatePayload: Record<string, unknown> = {
      carName: clampStr(profile.carName, MAX_CAR_NAME),
      carModel: clampStr(profile.carModel, MAX_CAR_MODEL),
      carNumber: clampStr(profile.carNumber, MAX_CAR_NUMBER),
      driverName: clampStr(profile.driverName, MAX_DRIVER_NAME),
      driverNameBangla: clampStr(profile.driverNameBangla, MAX_DRIVER_NAME),
      driverNameEnglish: clampStr(profile.driverNameEnglish, MAX_DRIVER_NAME),
      birthDate: clampStr(profile.birthDate, MAX_BIRTH_DATE),
      driverPhone: clampStr(profile.driverPhone, MAX_PHONE),
      driverEmail: clampStr(profile.driverEmail, MAX_EMAIL),
      bKashNumber: clampStr(profile.bKashNumber, MAX_PHONE),
      nidNumber: clampStr(profile.nidNumber, MAX_DOC_NUM),
      address: clampStr(profile.address, MAX_LOCATION),
      emergencyContact: clampStr(profile.emergencyContact, MAX_PHONE),
      nidFrontAttached: Boolean(profile.nidFrontAttached),
      nidBackAttached: Boolean(profile.nidBackAttached),
      selfieAttached: Boolean(profile.selfieAttached),
      isProfileCompleted: Boolean(profile.isProfileCompleted),
      updatedAt: serverTimestamp(),
    };

    if (profile.avatarSourceMode === 'REMOVED') {
      updatePayload.photoUrl = '';
    } else if (profile.profileImageUri && profile.profileImageUri.startsWith('http')) {
      updatePayload.photoUrl = sanitizeRemotePhotoUrl(profile.profileImageUri);
    }

    try {
      await updateDoc(doc(db, 'users', uid), updatePayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async syncPreferences(uid: string, language: AppLanguage, themeMode: AppThemeMode): Promise<void> {
    const path = `users/${uid}`;
    try {
      await updateDoc(doc(db, 'users', uid), {
        language,
        themeMode,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async syncSubscription(uid: string, profile: UserProfile): Promise<void> {
    const path = `users/${uid}`;
    try {
      await updateDoc(doc(db, 'users', uid), {
        isFreeTrialActive: Boolean(profile.isFreeTrialActive),
        trialMonthsRemaining: Math.max(0, Math.min(120, Math.floor(profile.trialMonthsRemaining || 0))),
        subscriptionExpiryMillis: clampNonNeg(profile.subscriptionExpiryMillis),
        currentPlanName: clampStr(profile.currentPlanName, MAX_PLAN_NAME),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async createTrip(uid: string, trip: TripEntity): Promise<void> {
    const docId = `trip_${trip.id}`;
    const path = `users/${uid}/trips/${docId}`;
    try {
      await setDoc(doc(db, 'users', uid, 'trips', docId), {
        ...buildTripDocPayload(uid, trip),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async updateTrip(uid: string, trip: TripEntity): Promise<void> {
    const docId = `trip_${trip.id}`;
    const path = `users/${uid}/trips/${docId}`;
    const payload = buildTripDocPayload(uid, trip);
    try {
      const ref = doc(db, 'users', uid, 'trips', docId);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          userId: payload.userId,
          vehicleId: payload.vehicleId,
          dateMillis: payload.dateMillis,
          dateString: payload.dateString,
          place: payload.place,
          rent: payload.rent,
          driverCommissionPercent: payload.driverCommissionPercent,
          driverCommissionAmount: payload.driverCommissionAmount,
          gratuity: payload.gratuity,
          maintenanceCost: payload.maintenanceCost,
          kmDriven: payload.kmDriven,
          description: payload.description,
          passengerName: payload.passengerName,
          passengerPhone: payload.passengerPhone,
          income: payload.income,
          profit: payload.profit,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteTrip(uid: string, tripId: number): Promise<void> {
    const docId = `trip_${tripId}`;
    const path = `users/${uid}/trips/${docId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'trips', docId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async createBooking(uid: string, booking: BookingEntity): Promise<void> {
    const docId = `booking_${booking.id}`;
    const path = `users/${uid}/bookings/${docId}`;
    try {
      await setDoc(doc(db, 'users', uid, 'bookings', docId), {
        ...buildBookingDocPayload(uid, booking),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async updateBookingStatus(uid: string, bookingId: number, status: BookingStatus): Promise<void> {
    const docId = `booking_${bookingId}`;
    const path = `users/${uid}/bookings/${docId}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'bookings', docId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteBooking(uid: string, bookingId: number): Promise<void> {
    const docId = `booking_${bookingId}`;
    const path = `users/${uid}/bookings/${docId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'bookings', docId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async saveVehicleDocuments(uid: string, docs: VehicleDocuments): Promise<void> {
    const path = `users/${uid}/vehicleDocuments/current`;
    const ref = doc(db, 'users', uid, 'vehicleDocuments', 'current');
    const payload = buildDocsPayload(uid, docs);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          taxTokenExpiryMillis: payload.taxTokenExpiryMillis,
          taxTokenNumber: payload.taxTokenNumber,
          taxTokenPhotoUri: payload.taxTokenPhotoUri,
          fitnessExpiryMillis: payload.fitnessExpiryMillis,
          fitnessNumber: payload.fitnessNumber,
          fitnessPhotoUri: payload.fitnessPhotoUri,
          insuranceExpiryMillis: payload.insuranceExpiryMillis,
          insuranceNumber: payload.insuranceNumber,
          insurancePhotoUri: payload.insurancePhotoUri,
          drivingLicenseExpiryMillis: payload.drivingLicenseExpiryMillis,
          drivingLicenseNumber: payload.drivingLicenseNumber,
          drivingLicensePhotoUri: payload.drivingLicensePhotoUri,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async saveMobilService(uid: string, service: MobilServiceInfo): Promise<void> {
    const path = `users/${uid}/mobilServices/current`;
    const ref = doc(db, 'users', uid, 'mobilServices', 'current');
    const payload = buildMobilPayload(uid, service);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          currentOdometerKm: payload.currentOdometerKm,
          lastMobilChangeKm: payload.lastMobilChangeKm,
          mobilChangeIntervalKm: payload.mobilChangeIntervalKm,
          lastMobilChangeDateMillis: payload.lastMobilChangeDateMillis,
          mobilBrandGrade: payload.mobilBrandGrade,
          lastBrakeCheckKm: payload.lastBrakeCheckKm,
          lastAirFilterKm: payload.lastAirFilterKm,
          lastGearOilKm: payload.lastGearOilKm,
          generalNotes: payload.generalNotes,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async submitPaymentRequest(
    uid: string,
    input: { userUniqueKey: string; trxId: string; screenshotAttached: boolean; planName: string },
  ): Promise<void> {
    const reqId = `pay_${Date.now()}`;
    const path = `users/${uid}/paymentRequests/${reqId}`;
    try {
      await setDoc(doc(db, 'users', uid, 'paymentRequests', reqId), {
        ownerId: uid,
        userUniqueKey: clampId(input.userUniqueKey, 'USR-CARHISAB'),
        trxId: clampNonEmpty(input.trxId, MAX_TRX_ID, 'TRX-DEMO'),
        screenshotAttached: Boolean(input.screenshotAttached),
        planName: clampStr(input.planName, MAX_PLAN_NAME),
        status: 'PENDING',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async pushAllLocalToCloud(
    uid: string,
    state: {
      profile: UserProfile;
      language: AppLanguage;
      themeMode: AppThemeMode;
      documents: VehicleDocuments;
      mobilService: MobilServiceInfo;
      trips: TripEntity[];
      bookings: BookingEntity[];
    },
  ): Promise<void> {
    const existed = await firestoreSync.ensureUserDocument(
      uid,
      state.profile,
      state.language,
      state.themeMode,
    );
    if (existed) {
      await firestoreSync.syncProfileDetails(uid, state.profile);
      await firestoreSync.syncPreferences(uid, state.language, state.themeMode);
      await firestoreSync.syncSubscription(uid, state.profile);
    }
    if (
      state.profile.avatarSourceMode === 'REMOVED' ||
      (state.profile.avatarSourceMode === 'CUSTOM' &&
        isValidCompressedAvatarDataUrl(state.profile.profileImageUri))
    ) {
      await firestoreSync.saveProfileAvatar(uid, {
        dataUrl: state.profile.avatarSourceMode === 'CUSTOM' ? (state.profile.profileImageUri ?? '') : '',
        sourceMode: state.profile.avatarSourceMode,
      });
    }
    await firestoreSync.saveVehicleDocuments(uid, state.documents);
    await firestoreSync.saveMobilService(uid, state.mobilService);

    // Bounded batches (<= 200 trips & <= 100 bookings to respect Spark free-tier quotas)
    const tripsSubset = state.trips.slice(0, 200);
    const bookingsSubset = state.bookings.slice(0, 100);
    const path = `users/${uid}/trips`;
    try {
      const batch = writeBatch(db);
      for (const trip of tripsSubset) {
        const ref = doc(db, 'users', uid, 'trips', `trip_${trip.id}`);
        batch.set(ref, {
          ...buildTripDocPayload(uid, trip),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const booking of bookingsSubset) {
        const ref = doc(db, 'users', uid, 'bookings', `booking_${booking.id}`);
        batch.set(ref, {
          ...buildBookingDocPayload(uid, booking),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },
};
