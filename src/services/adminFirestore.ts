import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import { OperationType, auth, db, handleFirestoreError } from '../firebase';
import type {
  AdminMessageEntity,
  AdminUserBackupRecord,
  AdminUserBundle,
  AdminUserRecord,
  AppLanguage,
  AppThemeMode,
  BackupRestoreMode,
  BookingEntity,
  BookingStatus,
  HydratedBackupPayload,
  MobilServiceInfo,
  PaymentRequestEntity,
  PaymentRequestStatus,
  RestoreExecutionSummary,
  TripEntity,
  UserProfile,
  VehicleDocuments,
} from '../types/carHisab';
import {
  buildBookingDocPayload,
  buildDocsPayload,
  buildMobilPayload,
  buildTripDocPayload,
  buildUserDocPayload,
  clampId,
  clampNonEmpty,
  clampStr,
} from './firestoreSync';
import {
  hydrateBookingEntity,
  hydrateMobilService,
  hydrateTripEntity,
  hydrateUserProfile,
  hydrateVehicleDocuments,
} from './backupRestore';

export const ADMIN_EMAIL = 'mdmahfuj0987@gmail.com';

const MAX_SUBJECT = 140;
const MAX_BODY = 1000;
const MAX_SENDER_NAME = 120;
const MAX_EMAIL = 160;
const MAX_ADMIN_NOTE = 300;
const MAX_PLAN_NAME = 120;
const MAX_TRX_ID = 80;

export function isVerifiedAdminUser(user: FirebaseUser | null | undefined): boolean {
  if (!user || !user.emailVerified || !user.email) return false;
  return user.email.trim().toLowerCase() === ADMIN_EMAIL;
}

function readTimestampMillis(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return fallback;
}

function mapUserDoc(uid: string, uData: DocumentData): AdminUserRecord {
  const language = (['BANGLA', 'ENGLISH', 'HINDI', 'TAMIL', 'URDU'].includes(String(uData.language))
    ? uData.language
    : 'BANGLA') as AppLanguage;
  const themeMode = (['DARK', 'LIGHT', 'SYSTEM'].includes(String(uData.themeMode))
    ? uData.themeMode
    : 'DARK') as AppThemeMode;

  const regMillis = Number(uData.registrationDateMillis) || readTimestampMillis(uData.createdAt, Date.now());
  const createdAtMillis = readTimestampMillis(uData.createdAt, regMillis);
  const updatedAtMillis = readTimestampMillis(uData.updatedAt, createdAtMillis);

  const profile: UserProfile = {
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
    profileImageUri: uData.photoUrl ? String(uData.photoUrl) : null,
    rememberEmail: true,
    savedEmail: String(uData.driverEmail || ''),
    nidFrontAttached: Boolean(uData.nidFrontAttached),
    nidBackAttached: Boolean(uData.nidBackAttached),
    selfieAttached: Boolean(uData.selfieAttached),
    isProfileCompleted: Boolean(uData.isProfileCompleted),
    isLoggedIn: false,
    isFreeTrialActive: Boolean(uData.isFreeTrialActive),
    trialMonthsRemaining: Number(uData.trialMonthsRemaining) || 0,
    registrationDateMillis: regMillis,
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

  return {
    uid,
    profile,
    language,
    themeMode,
    createdAtMillis,
    updatedAtMillis,
  };
}

function mapTripDoc(uid: string, data: DocumentData): TripEntity {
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

function mapBookingDoc(data: DocumentData): BookingEntity {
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

function mapPaymentDoc(docId: string, ownerId: string, data: DocumentData): PaymentRequestEntity {
  const status = (['PENDING', 'APPROVED', 'REJECTED'].includes(String(data.status))
    ? data.status
    : 'PENDING') as PaymentRequestStatus;
  return {
    docId,
    ownerId: String(data.ownerId || ownerId),
    userUniqueKey: String(data.userUniqueKey || ''),
    trxId: String(data.trxId || ''),
    screenshotAttached: Boolean(data.screenshotAttached),
    planName: String(data.planName || ''),
    status,
    adminNote: String(data.adminNote || ''),
    reviewedByEmail: String(data.reviewedByEmail || ''),
    reviewedAtMillis: Number(data.reviewedAtMillis) || 0,
    createdAtMillis: readTimestampMillis(data.createdAt, Number(data.reviewedAtMillis) || Date.now()),
  };
}

function mapMessageDoc(docId: string, ownerId: string, data: DocumentData): AdminMessageEntity {
  const senderRole = data.senderRole === 'USER' ? 'USER' : 'ADMIN';
  return {
    docId,
    ownerId: String(data.ownerId || ownerId),
    senderRole,
    senderName: String(data.senderName || (senderRole === 'ADMIN' ? 'Admin Authority' : 'Driver')),
    senderEmail: String(data.senderEmail || ''),
    subject: String(data.subject || ''),
    body: String(data.body || ''),
    isReadByUser: Boolean(data.isReadByUser),
    isReadByAdmin: Boolean(data.isReadByAdmin),
    createdAtMillis: Number(data.createdAtMillis) || readTimestampMillis(data.createdAt, Date.now()),
  };
}

function mapDocsDoc(data: DocumentData): VehicleDocuments {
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

function mapMobilDoc(data: DocumentData): MobilServiceInfo {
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

export interface AdminUserBundleLiveCallbacks {
  onUserChange: (user: AdminUserRecord) => void;
  onAvatarChange: (
    avatar: { profileImageUri: string | null; avatarSourceMode: 'GOOGLE' | 'CUSTOM' | 'REMOVED' } | null,
  ) => void;
  onTripsChange: (trips: TripEntity[]) => void;
  onBookingsChange: (bookings: BookingEntity[]) => void;
  onDocumentsChange: (documents: VehicleDocuments | null) => void;
  onMobilServiceChange: (mobilService: MobilServiceInfo | null) => void;
  onPaymentRequestsChange: (paymentRequests: PaymentRequestEntity[]) => void;
  onMessagesChange: (messages: AdminMessageEntity[]) => void;
  onMissingUser?: () => void;
  onError?: (error: unknown, path: string) => void;
}

export const adminFirestore = {
  subscribeAdminUsers(
    maxUsers: number,
    onUsersChange: (users: AdminUserRecord[]) => void,
    onError: (error: unknown, path: string) => void,
  ): () => void {
    const path = 'users';
    return onSnapshot(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxUsers)),
      (snap) => {
        onUsersChange(snap.docs.map((d) => mapUserDoc(d.id, d.data())));
      },
      (error) => {
        onError(error, path);
        handleFirestoreError(error, OperationType.LIST, path);
      },
    );
  },

  async fetchAllPaymentRequests(maxItems = 150): Promise<PaymentRequestEntity[]> {
    const path = 'paymentRequests';
    try {
      const snap = await getDocs(query(collectionGroup(db, 'paymentRequests'), limit(maxItems)));
      return snap.docs
        .map((d) => {
          const parentUid = d.ref.parent.parent?.id || '';
          return mapPaymentDoc(d.id, parentUid, d.data());
        })
        .sort((a, b) => b.createdAtMillis - a.createdAtMillis);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async fetchAllMessages(maxItems = 200): Promise<AdminMessageEntity[]> {
    const path = 'adminMessages';
    try {
      const snap = await getDocs(query(collectionGroup(db, 'adminMessages'), limit(maxItems)));
      return snap.docs
        .map((d) => {
          const parentUid = d.ref.parent.parent?.id || '';
          return mapMessageDoc(d.id, parentUid, d.data());
        })
        .sort((a, b) => b.createdAtMillis - a.createdAtMillis);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async loadAdminUserBundle(uid: string): Promise<AdminUserBundle> {
    const userPath = `users/${uid}`;
    try {
      const userSnap = await getDoc(doc(db, 'users', uid));
      if (!userSnap.exists()) {
        throw new Error('User record not found in Firestore.');
      }
      const user = mapUserDoc(uid, userSnap.data());

      const tripsPath = `users/${uid}/trips`;
      const bookingsPath = `users/${uid}/bookings`;
      const docsPath = `users/${uid}/vehicleDocuments/current`;
      const mobilPath = `users/${uid}/mobilServices/current`;
      const payPath = `users/${uid}/paymentRequests`;
      const msgPath = `users/${uid}/adminMessages`;
      const avatarPath = `users/${uid}/profileAvatar/current`;

      const [tripsSnap, bookingsSnap, docsSnap, mobilSnap, paySnap, msgSnap, avatarSnap] = await Promise.all([
        getDocs(query(collection(db, tripsPath), limit(400))).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, tripsPath),
        ),
        getDocs(query(collection(db, bookingsPath), limit(200))).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, bookingsPath),
        ),
        getDoc(doc(db, docsPath)).catch((err) => handleFirestoreError(err, OperationType.GET, docsPath)),
        getDoc(doc(db, mobilPath)).catch((err) => handleFirestoreError(err, OperationType.GET, mobilPath)),
        getDocs(query(collection(db, payPath), limit(50))).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, payPath),
        ),
        getDocs(query(collection(db, msgPath), limit(100))).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, msgPath),
        ),
        getDoc(doc(db, avatarPath)).catch((err) => handleFirestoreError(err, OperationType.GET, avatarPath)),
      ]);

      if (avatarSnap.exists()) {
        const aData = avatarSnap.data();
        if (aData.sourceMode === 'REMOVED') {
          user.profile.profileImageUri = null;
          user.profile.avatarSourceMode = 'REMOVED';
        } else if (aData.sourceMode === 'CUSTOM' && aData.dataUrl) {
          user.profile.profileImageUri = String(aData.dataUrl);
          user.profile.avatarSourceMode = 'CUSTOM';
        }
      }

      const trips = tripsSnap.docs
        .map((d) => mapTripDoc(uid, d.data()))
        .sort((a, b) => b.dateMillis - a.dateMillis);

      const bookings = bookingsSnap.docs
        .map((d) => mapBookingDoc(d.data()))
        .sort((a, b) => b.tripDateMillis - a.tripDateMillis);

      const documents: VehicleDocuments | null = docsSnap.exists() ? mapDocsDoc(docsSnap.data()) : null;
      const mobilService: MobilServiceInfo | null = mobilSnap.exists() ? mapMobilDoc(mobilSnap.data()) : null;

      const paymentRequests = paySnap.docs
        .map((d) => mapPaymentDoc(d.id, uid, d.data()))
        .sort((a, b) => b.createdAtMillis - a.createdAtMillis);

      const messages = msgSnap.docs
        .map((d) => mapMessageDoc(d.id, uid, d.data()))
        .sort((a, b) => a.createdAtMillis - b.createdAtMillis);

      return {
        user,
        trips,
        bookings,
        documents,
        mobilService,
        paymentRequests,
        messages,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, userPath);
    }
  },

  subscribeAdminUserBundle(uid: string, handlers: AdminUserBundleLiveCallbacks): () => void {
    const userPath = `users/${uid}`;
    const avatarPath = `users/${uid}/profileAvatar/current`;
    const tripsPath = `users/${uid}/trips`;
    const bookingsPath = `users/${uid}/bookings`;
    const docsPath = `users/${uid}/vehicleDocuments/current`;
    const mobilPath = `users/${uid}/mobilServices/current`;
    const payPath = `users/${uid}/paymentRequests`;
    const msgPath = `users/${uid}/adminMessages`;

    const unsubUser = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (!snap.exists()) {
          handlers.onMissingUser?.();
          return;
        }
        handlers.onUserChange(mapUserDoc(uid, snap.data()));
      },
      (err) => {
        handlers.onError?.(err, userPath);
        handleFirestoreError(err, OperationType.GET, userPath);
      },
    );

    const unsubAvatar = onSnapshot(
      doc(db, 'users', uid, 'profileAvatar', 'current'),
      (snap) => {
        if (!snap.exists()) {
          handlers.onAvatarChange(null);
          return;
        }
        const aData = snap.data();
        if (aData.sourceMode === 'REMOVED') {
          handlers.onAvatarChange({ profileImageUri: null, avatarSourceMode: 'REMOVED' });
        } else if (aData.sourceMode === 'CUSTOM' && aData.dataUrl) {
          handlers.onAvatarChange({ profileImageUri: String(aData.dataUrl), avatarSourceMode: 'CUSTOM' });
        } else {
          handlers.onAvatarChange({ profileImageUri: null, avatarSourceMode: 'GOOGLE' });
        }
      },
      (err) => {
        handlers.onError?.(err, avatarPath);
        handleFirestoreError(err, OperationType.GET, avatarPath);
      },
    );

    const unsubTrips = onSnapshot(
      query(collection(db, tripsPath), limit(400)),
      (snap) => {
        const trips = snap.docs
          .map((d) => mapTripDoc(uid, d.data()))
          .sort((a, b) => b.dateMillis - a.dateMillis);
        handlers.onTripsChange(trips);
      },
      (err) => {
        handlers.onError?.(err, tripsPath);
        handleFirestoreError(err, OperationType.LIST, tripsPath);
      },
    );

    const unsubBookings = onSnapshot(
      query(collection(db, bookingsPath), limit(200)),
      (snap) => {
        const bookings = snap.docs
          .map((d) => mapBookingDoc(d.data()))
          .sort((a, b) => b.tripDateMillis - a.tripDateMillis);
        handlers.onBookingsChange(bookings);
      },
      (err) => {
        handlers.onError?.(err, bookingsPath);
        handleFirestoreError(err, OperationType.LIST, bookingsPath);
      },
    );

    const unsubDocs = onSnapshot(
      doc(db, 'users', uid, 'vehicleDocuments', 'current'),
      (snap) => {
        handlers.onDocumentsChange(snap.exists() ? mapDocsDoc(snap.data()) : null);
      },
      (err) => {
        handlers.onError?.(err, docsPath);
        handleFirestoreError(err, OperationType.GET, docsPath);
      },
    );

    const unsubMobil = onSnapshot(
      doc(db, 'users', uid, 'mobilServices', 'current'),
      (snap) => {
        handlers.onMobilServiceChange(snap.exists() ? mapMobilDoc(snap.data()) : null);
      },
      (err) => {
        handlers.onError?.(err, mobilPath);
        handleFirestoreError(err, OperationType.GET, mobilPath);
      },
    );

    const unsubPayments = onSnapshot(
      query(collection(db, payPath), limit(50)),
      (snap) => {
        const paymentRequests = snap.docs
          .map((d) => mapPaymentDoc(d.id, uid, d.data()))
          .sort((a, b) => b.createdAtMillis - a.createdAtMillis);
        handlers.onPaymentRequestsChange(paymentRequests);
      },
      (err) => {
        handlers.onError?.(err, payPath);
        handleFirestoreError(err, OperationType.LIST, payPath);
      },
    );

    const unsubMessages = onSnapshot(
      query(collection(db, msgPath), limit(100)),
      (snap) => {
        const messages = snap.docs
          .map((d) => mapMessageDoc(d.id, uid, d.data()))
          .sort((a, b) => a.createdAtMillis - b.createdAtMillis);
        handlers.onMessagesChange(messages);
      },
      (err) => {
        handlers.onError?.(err, msgPath);
        handleFirestoreError(err, OperationType.LIST, msgPath);
      },
    );

    return () => {
      unsubUser();
      unsubAvatar();
      unsubTrips();
      unsubBookings();
      unsubDocs();
      unsubMobil();
      unsubPayments();
      unsubMessages();
    };
  },

  async adminCreateUserRecord(
    rawUid: string,
    profile: UserProfile,
    language: AppLanguage,
    themeMode: AppThemeMode,
  ): Promise<string> {
    const uid = clampId(rawUid, `user_${Date.now()}`, 120);
    const path = `users/${uid}`;
    try {
      const ref = doc(db, 'users', uid);
      await setDoc(ref, {
        ...buildUserDocPayload(uid, profile, language, themeMode),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return uid;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async adminUpdateUserProfileAndPlan(
    uid: string,
    profile: UserProfile,
    language: AppLanguage,
    themeMode: AppThemeMode,
  ): Promise<void> {
    const path = `users/${uid}`;
    const payload = buildUserDocPayload(uid, profile, language, themeMode);
    try {
      await updateDoc(doc(db, 'users', uid), {
        carName: payload.carName,
        carModel: payload.carModel,
        carNumber: payload.carNumber,
        driverName: payload.driverName,
        driverNameBangla: payload.driverNameBangla,
        driverNameEnglish: payload.driverNameEnglish,
        birthDate: payload.birthDate,
        driverPhone: payload.driverPhone,
        driverEmail: payload.driverEmail,
        bKashNumber: payload.bKashNumber,
        nidNumber: payload.nidNumber,
        address: payload.address,
        emergencyContact: payload.emergencyContact,
        photoUrl: payload.photoUrl,
        nidFrontAttached: payload.nidFrontAttached,
        nidBackAttached: payload.nidBackAttached,
        selfieAttached: payload.selfieAttached,
        isProfileCompleted: payload.isProfileCompleted,
        isFreeTrialActive: payload.isFreeTrialActive,
        trialMonthsRemaining: payload.trialMonthsRemaining,
        registrationDateMillis: payload.registrationDateMillis,
        subscriptionExpiryMillis: payload.subscriptionExpiryMillis,
        userUniqueKey: payload.userUniqueKey,
        currentPlanName: payload.currentPlanName,
        language: payload.language,
        themeMode: payload.themeMode,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async adminDeleteUserAndRecords(uid: string): Promise<void> {
    const userPath = `users/${uid}`;
    try {
      const [tripsSnap, bookingsSnap, paySnap, msgSnap, docsSnap, mobilSnap, avatarSnap] = await Promise.all([
        getDocs(query(collection(db, `users/${uid}/trips`), limit(400))),
        getDocs(query(collection(db, `users/${uid}/bookings`), limit(400))),
        getDocs(query(collection(db, `users/${uid}/paymentRequests`), limit(200))),
        getDocs(query(collection(db, `users/${uid}/adminMessages`), limit(200))),
        getDoc(doc(db, `users/${uid}/vehicleDocuments/current`)),
        getDoc(doc(db, `users/${uid}/mobilServices/current`)),
        getDoc(doc(db, `users/${uid}/profileAvatar/current`)),
      ]);

      const refsToDelete = [
        ...tripsSnap.docs.map((d) => d.ref),
        ...bookingsSnap.docs.map((d) => d.ref),
        ...paySnap.docs.map((d) => d.ref),
        ...msgSnap.docs.map((d) => d.ref),
        ...(docsSnap.exists() ? [docsSnap.ref] : []),
        ...(mobilSnap.exists() ? [mobilSnap.ref] : []),
        ...(avatarSnap.exists() ? [avatarSnap.ref] : []),
      ];

      // Delete subcollections first in chunks <= 400 so parentUserExists(uid) remains true
      for (let i = 0; i < refsToDelete.length; i += 400) {
        const batch = writeBatch(db);
        for (const r of refsToDelete.slice(i, i + 400)) {
          batch.delete(r);
        }
        await batch.commit();
      }

      await deleteDoc(doc(db, 'users', uid));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, userPath);
    }
  },

  async adminCreateTrip(uid: string, trip: TripEntity): Promise<void> {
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

  async adminUpdateTrip(uid: string, trip: TripEntity): Promise<void> {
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

  async adminDeleteTrip(uid: string, tripId: number): Promise<void> {
    const docId = `trip_${tripId}`;
    const path = `users/${uid}/trips/${docId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'trips', docId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async adminDeleteTripsBatch(uid: string, tripIds: number[]): Promise<number> {
    const uniqueIds = Array.from(new Set(tripIds.filter((id) => Number.isFinite(id) && id > 0)));
    if (uniqueIds.length === 0) return 0;
    const path = `users/${uid}/trips`;
    try {
      for (let i = 0; i < uniqueIds.length; i += 350) {
        const batch = writeBatch(db);
        for (const tripId of uniqueIds.slice(i, i + 350)) {
          batch.delete(doc(db, 'users', uid, 'trips', `trip_${tripId}`));
        }
        await batch.commit();
      }
      return uniqueIds.length;
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async adminCreateBooking(uid: string, booking: BookingEntity): Promise<void> {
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

  async adminUpdateBooking(uid: string, booking: BookingEntity): Promise<void> {
    const docId = `booking_${booking.id}`;
    const path = `users/${uid}/bookings/${docId}`;
    const payload = buildBookingDocPayload(uid, booking);
    try {
      const ref = doc(db, 'users', uid, 'bookings', docId);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          passengerName: payload.passengerName,
          passengerPhone: payload.passengerPhone,
          pickupLocation: payload.pickupLocation,
          dropLocation: payload.dropLocation,
          tripDateMillis: payload.tripDateMillis,
          tripDateString: payload.tripDateString,
          tripTimeString: payload.tripTimeString,
          totalFare: payload.totalFare,
          advancePaid: payload.advancePaid,
          dueFare: payload.dueFare,
          status: payload.status,
          notes: payload.notes,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async adminDeleteBooking(uid: string, bookingId: number): Promise<void> {
    const docId = `booking_${bookingId}`;
    const path = `users/${uid}/bookings/${docId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'bookings', docId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async adminSaveVehicleDocuments(uid: string, docs: VehicleDocuments): Promise<void> {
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

  async adminSaveMobilService(uid: string, service: MobilServiceInfo): Promise<void> {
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

  async adminCreatePaymentRequest(
    uid: string,
    input: {
      userUniqueKey: string;
      trxId: string;
      planName: string;
      status: PaymentRequestStatus;
      adminNote: string;
      adminEmail: string;
    },
  ): Promise<void> {
    const reqId = `pay_${Date.now()}`;
    const path = `users/${uid}/paymentRequests/${reqId}`;
    try {
      await setDoc(doc(db, 'users', uid, 'paymentRequests', reqId), {
        ownerId: uid,
        userUniqueKey: clampId(input.userUniqueKey, 'USR-CARHISAB'),
        trxId: clampNonEmpty(input.trxId, MAX_TRX_ID, 'TRX-ADMIN'),
        screenshotAttached: false,
        planName: clampStr(input.planName, MAX_PLAN_NAME),
        status: input.status,
        adminNote: clampStr(input.adminNote, MAX_ADMIN_NOTE),
        reviewedByEmail: clampStr(input.adminEmail, MAX_EMAIL),
        reviewedAtMillis: Date.now(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async adminReviewPaymentRequest(input: {
    uid: string;
    docId: string;
    trxId: string;
    status: 'APPROVED' | 'REJECTED' | 'PENDING';
    planName: string;
    durationDays: number;
    adminNote: string;
    adminEmail: string;
    sendAutoMessage?: boolean;
  }): Promise<void> {
    const payPath = `users/${input.uid}/paymentRequests/${input.docId}`;
    try {
      const now = Date.now();
      const batch = writeBatch(db);
      const payRef = doc(db, 'users', input.uid, 'paymentRequests', input.docId);

      batch.update(payRef, {
        status: input.status,
        planName: clampStr(input.planName, MAX_PLAN_NAME),
        trxId: clampNonEmpty(input.trxId, MAX_TRX_ID, 'TRX-ADMIN'),
        adminNote: clampStr(input.adminNote, MAX_ADMIN_NOTE),
        reviewedByEmail: clampStr(input.adminEmail, MAX_EMAIL),
        reviewedAtMillis: now,
        updatedAt: serverTimestamp(),
      });

      if (input.status === 'APPROVED' && input.durationDays > 0) {
        const userSnap = await getDoc(doc(db, 'users', input.uid));
        if (userSnap.exists()) {
          const existingExpiry = Number(userSnap.data().subscriptionExpiryMillis) || 0;
          const nextExpiry = Math.max(existingExpiry, now) + input.durationDays * 24 * 60 * 60 * 1000;
          const months = Math.max(1, Math.min(120, Math.round(input.durationDays / 30)));
          batch.update(doc(db, 'users', input.uid), {
            isFreeTrialActive: true,
            trialMonthsRemaining: months,
            subscriptionExpiryMillis: nextExpiry,
            currentPlanName: clampStr(input.planName, MAX_PLAN_NAME),
            updatedAt: serverTimestamp(),
          });
        }
      }

      if (input.sendAutoMessage && (input.status === 'APPROVED' || input.status === 'REJECTED')) {
        const msgId = `msg_${now}_${Math.floor(Math.random() * 1000)}`;
        const msgRef = doc(db, 'users', input.uid, 'adminMessages', msgId);
        const subject =
          input.status === 'APPROVED'
            ? `Payment Approved · TrxID ${input.trxId}`
            : `Payment Review Update · TrxID ${input.trxId}`;
        const body =
          input.status === 'APPROVED'
            ? `Your payment (TrxID: ${input.trxId}) has been approved by Admin Authority. Plan "${input.planName}" is now active for ${input.durationDays} days.${input.adminNote ? ` Note: ${input.adminNote}` : ''}`
            : `Your payment submission (TrxID: ${input.trxId}) could not be approved.${input.adminNote ? ` Reason: ${input.adminNote}` : ' Please verify your TrxID or reply to this message.'}`;

        batch.set(msgRef, {
          ownerId: input.uid,
          senderRole: 'ADMIN',
          senderName: 'Admin Authority',
          senderEmail: clampStr(input.adminEmail, MAX_EMAIL),
          subject: clampStr(subject, MAX_SUBJECT),
          body: clampNonEmpty(body, MAX_BODY, 'Payment reviewed by Admin Authority.'),
          isReadByUser: false,
          isReadByAdmin: true,
          createdAtMillis: now,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, payPath);
    }
  },

  async adminDeletePaymentRequest(uid: string, docId: string): Promise<void> {
    const path = `users/${uid}/paymentRequests/${docId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'paymentRequests', docId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async sendAdminAuthorityMessage(input: {
    uid: string;
    subject: string;
    body: string;
    adminEmail: string;
  }): Promise<void> {
    const now = Date.now();
    const msgId = `msg_${now}_${Math.floor(Math.random() * 1000)}`;
    const path = `users/${input.uid}/adminMessages/${msgId}`;
    try {
      await setDoc(doc(db, 'users', input.uid, 'adminMessages', msgId), {
        ownerId: input.uid,
        senderRole: 'ADMIN',
        senderName: 'Admin Authority',
        senderEmail: clampStr(input.adminEmail, MAX_EMAIL),
        subject: clampStr(input.subject, MAX_SUBJECT) || 'Admin Authority Notice',
        body: clampNonEmpty(input.body, MAX_BODY, 'Notice from Admin Authority.'),
        isReadByUser: false,
        isReadByAdmin: true,
        createdAtMillis: now,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async broadcastAdminAuthorityMessage(input: {
    uids: string[];
    subject: string;
    body: string;
    adminEmail: string;
  }): Promise<number> {
    const path = 'adminMessages/broadcast';
    try {
      const now = Date.now();
      let sent = 0;
      for (let i = 0; i < input.uids.length; i += 400) {
        const batch = writeBatch(db);
        const chunk = input.uids.slice(i, i + 400);
        for (let idx = 0; idx < chunk.length; idx++) {
          const uid = chunk[idx];
          const msgId = `msg_${now}_${i + idx}_${Math.floor(Math.random() * 1000)}`;
          const ref = doc(db, 'users', uid, 'adminMessages', msgId);
          batch.set(ref, {
            ownerId: uid,
            senderRole: 'ADMIN',
            senderName: 'Admin Authority',
            senderEmail: clampStr(input.adminEmail, MAX_EMAIL),
            subject: clampStr(input.subject, MAX_SUBJECT) || 'Admin Authority Announcement',
            body: clampNonEmpty(input.body, MAX_BODY, 'Announcement from Admin Authority.'),
            isReadByUser: false,
            isReadByAdmin: true,
            createdAtMillis: now + idx,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          sent += 1;
        }
        await batch.commit();
      }
      return sent;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async adminEditMessage(uid: string, docId: string, subject: string, body: string): Promise<void> {
    const path = `users/${uid}/adminMessages/${docId}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'adminMessages', docId), {
        subject: clampStr(subject, MAX_SUBJECT),
        body: clampNonEmpty(body, MAX_BODY, 'Message'),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async adminDeleteMessage(uid: string, docId: string): Promise<void> {
    const path = `users/${uid}/adminMessages/${docId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'adminMessages', docId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async adminMarkMessagesRead(uid: string, docIds: string[]): Promise<void> {
    if (docIds.length === 0) return;
    const path = `users/${uid}/adminMessages`;
    try {
      const batch = writeBatch(db);
      for (const docId of docIds.slice(0, 100)) {
        batch.update(doc(db, 'users', uid, 'adminMessages', docId), {
          isReadByAdmin: true,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  // Driver-side live subscription and reply methods
  subscribeUserAdminMessages(
    uid: string,
    onData: (messages: AdminMessageEntity[]) => void,
    onError: (error: unknown) => void,
  ): () => void {
    const msgPath = `users/${uid}/adminMessages`;
    const q = query(collection(db, msgPath), where('ownerId', '==', uid), limit(60));
    return onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => mapMessageDoc(d.id, uid, d.data()))
          .sort((a, b) => a.createdAtMillis - b.createdAtMillis);
        onData(list);
      },
      (err) => {
        onError(err);
        handleFirestoreError(err, OperationType.LIST, msgPath);
      },
    );
  },

  async sendUserReplyMessage(input: {
    uid: string;
    driverName: string;
    driverEmail: string;
    subject: string;
    body: string;
  }): Promise<void> {
    const now = Date.now();
    const msgId = `reply_${now}_${Math.floor(Math.random() * 1000)}`;
    const path = `users/${input.uid}/adminMessages/${msgId}`;
    try {
      await setDoc(doc(db, 'users', input.uid, 'adminMessages', msgId), {
        ownerId: input.uid,
        senderRole: 'USER',
        senderName: clampNonEmpty(input.driverName, MAX_SENDER_NAME, 'Driver'),
        senderEmail: clampStr(input.driverEmail, MAX_EMAIL),
        subject: clampStr(input.subject, MAX_SUBJECT) || 'Driver Reply',
        body: clampNonEmpty(input.body, MAX_BODY, 'Reply'),
        isReadByUser: true,
        isReadByAdmin: false,
        createdAtMillis: now,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async markAdminMessagesReadByUser(uid: string, docIds: string[]): Promise<void> {
    if (docIds.length === 0) return;
    const path = `users/${uid}/adminMessages`;
    try {
      const batch = writeBatch(db);
      for (const docId of docIds.slice(0, 60)) {
        batch.update(doc(db, 'users', uid, 'adminMessages', docId), {
          isReadByUser: true,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async fetchUserBackups(targetUserId: string, maxItems = 25): Promise<AdminUserBackupRecord[]> {
    const path = 'adminBackups';
    try {
      const q = query(
        collection(db, path),
        where('targetUserId', '==', targetUserId),
        limit(maxItems),
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => {
          const data = d.data();
          const uid = String(data.targetUserId || targetUserId);
          const createdAtMillis = readTimestampMillis(data.createdAt, Date.now());
          const updatedAtMillis = readTimestampMillis(data.updatedAt, createdAtMillis);
          const trips = Array.isArray(data.trips)
            ? data.trips.map((t, i) => hydrateTripEntity(t, uid, i))
            : [];
          const bookings = Array.isArray(data.bookings)
            ? data.bookings.map((b, i) => hydrateBookingEntity(b, i))
            : [];
          const documents = data.documents ? hydrateVehicleDocuments(data.documents) : null;
          const mobilService = data.mobilService ? hydrateMobilService(data.mobilService) : null;
          const profile = hydrateUserProfile(data.profile);
          const language = (['BANGLA', 'ENGLISH', 'HINDI', 'TAMIL', 'URDU'].includes(String(data.language))
            ? data.language
            : 'BANGLA') as AppLanguage;
          const themeMode = (['DARK', 'LIGHT', 'SYSTEM'].includes(String(data.themeMode))
            ? data.themeMode
            : 'DARK') as AppThemeMode;

          return {
            backupId: String(data.backupId || d.id),
            ownerId: String(data.ownerId || ''),
            targetUserId: uid,
            targetUserName: String(data.targetUserName || profile.driverName || uid),
            targetUserUniqueKey: String(data.targetUserUniqueKey || profile.userUniqueKey || ''),
            label: String(data.label || 'Cloud Snapshot'),
            version: 1 as const,
            createdByEmail: String(data.createdByEmail || ''),
            counts: {
              trips: Number(data.counts?.trips ?? trips.length),
              bookings: Number(data.counts?.bookings ?? bookings.length),
              hasDocuments: Boolean(data.counts?.hasDocuments ?? documents),
              hasMobilService: Boolean(data.counts?.hasMobilService ?? mobilService),
            },
            profile,
            language,
            themeMode,
            trips,
            bookings,
            documents,
            mobilService,
            createdAtMillis,
            updatedAtMillis,
          };
        })
        .sort((a, b) => b.createdAtMillis - a.createdAtMillis);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async createUserCloudSnapshot(
    bundle: AdminUserBundle,
    label: string,
    adminEmail: string,
  ): Promise<AdminUserBackupRecord> {
    const adminUid = auth.currentUser?.uid;
    if (!adminUid) {
      throw new Error('Verified Admin Google sign-in is required to save a cloud snapshot.');
    }

    const uid = bundle.user.uid;
    const backupId = clampId(`bk_${uid.slice(0, 24)}_${Date.now()}`, `bk_${Date.now()}`, 120);
    const path = `adminBackups/${backupId}`;

    const boundedTrips = bundle.trips.slice(0, 250).map((t) => buildTripDocPayload(uid, t));
    const boundedBookings = bundle.bookings.slice(0, 150).map((b) => buildBookingDocPayload(uid, b));
    const profilePayload = buildUserDocPayload(
      uid,
      bundle.user.profile,
      bundle.user.language,
      bundle.user.themeMode,
    );
    const docsPayload = bundle.documents ? buildDocsPayload(uid, bundle.documents) : null;
    const mobilPayload = bundle.mobilService ? buildMobilPayload(uid, bundle.mobilService) : null;

    const cleanLabel = clampStr(label, 120) || 'Manual Cloud Snapshot';
    const targetUserName = clampStr(bundle.user.profile.driverName || uid, 120);
    const targetUserUniqueKey = clampStr(bundle.user.profile.userUniqueKey || '', 64);
    const createdByEmail = clampStr(adminEmail || ADMIN_EMAIL, MAX_EMAIL);
    const counts = {
      trips: boundedTrips.length,
      bookings: boundedBookings.length,
      hasDocuments: Boolean(docsPayload),
      hasMobilService: Boolean(mobilPayload),
    };

    const firestoreDoc: Record<string, unknown> = {
      backupId,
      ownerId: adminUid,
      targetUserId: uid,
      targetUserName,
      targetUserUniqueKey,
      label: cleanLabel,
      version: 1,
      createdByEmail,
      counts,
      profile: profilePayload,
      language: bundle.user.language,
      themeMode: bundle.user.themeMode,
      trips: boundedTrips,
      bookings: boundedBookings,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (docsPayload) firestoreDoc.documents = docsPayload;
    if (mobilPayload) firestoreDoc.mobilService = mobilPayload;

    try {
      await setDoc(doc(db, 'adminBackups', backupId), firestoreDoc);
      const now = Date.now();
      return {
        backupId,
        ownerId: adminUid,
        targetUserId: uid,
        targetUserName,
        targetUserUniqueKey,
        label: cleanLabel,
        version: 1,
        createdByEmail,
        counts,
        profile: bundle.user.profile,
        language: bundle.user.language,
        themeMode: bundle.user.themeMode,
        trips: bundle.trips.slice(0, 250),
        bookings: bundle.bookings.slice(0, 150),
        documents: bundle.documents,
        mobilService: bundle.mobilService,
        createdAtMillis: now,
        updatedAtMillis: now,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async deleteUserCloudSnapshot(backupId: string): Promise<void> {
    const path = `adminBackups/${backupId}`;
    try {
      await deleteDoc(doc(db, 'adminBackups', backupId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async restoreUserFromBackup(input: {
    targetUid: string;
    payload: HydratedBackupPayload;
    mode: BackupRestoreMode;
  }): Promise<RestoreExecutionSummary> {
    const { targetUid, payload, mode } = input;
    const userPath = `users/${targetUid}`;

    try {
      const [userSnap, docsSnap, mobilSnap, tripsSnap, bookingsSnap] = await Promise.all([
        getDoc(doc(db, 'users', targetUid)),
        getDoc(doc(db, 'users', targetUid, 'vehicleDocuments', 'current')),
        getDoc(doc(db, 'users', targetUid, 'mobilServices', 'current')),
        getDocs(
          query(
            collection(db, `users/${targetUid}/trips`),
            where('ownerId', '==', targetUid),
            limit(400),
          ),
        ),
        getDocs(
          query(
            collection(db, `users/${targetUid}/bookings`),
            where('ownerId', '==', targetUid),
            limit(400),
          ),
        ),
      ]);

      const summary: RestoreExecutionSummary = {
        mode,
        profileUpdated: false,
        tripsWritten: 0,
        tripsSkipped: 0,
        tripsDeleted: 0,
        bookingsWritten: 0,
        bookingsSkipped: 0,
        bookingsDeleted: 0,
        documentsWritten: false,
        mobilServiceWritten: false,
      };

      // 1. Ensure parent user doc exists & apply profile update according to mode
      const fallbackProfile = userSnap.exists()
        ? mapUserDoc(targetUid, userSnap.data()).profile
        : undefined;
      const resolvedProfile = payload.profile ?? fallbackProfile ?? hydrateUserProfile({});
      const userPayload = buildUserDocPayload(
        targetUid,
        resolvedProfile,
        payload.language,
        payload.themeMode,
      );

      if (!userSnap.exists()) {
        await setDoc(doc(db, 'users', targetUid), {
          ...userPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        summary.profileUpdated = true;
      } else if (payload.profile && (mode === 'REPLACE' || mode === 'MERGE_UPDATE')) {
        await updateDoc(doc(db, 'users', targetUid), {
          carName: userPayload.carName,
          carModel: userPayload.carModel,
          carNumber: userPayload.carNumber,
          driverName: userPayload.driverName,
          driverNameBangla: userPayload.driverNameBangla,
          driverNameEnglish: userPayload.driverNameEnglish,
          birthDate: userPayload.birthDate,
          driverPhone: userPayload.driverPhone,
          driverEmail: userPayload.driverEmail,
          photoUrl: userPayload.photoUrl,
          nidFrontAttached: userPayload.nidFrontAttached,
          nidBackAttached: userPayload.nidBackAttached,
          selfieAttached: userPayload.selfieAttached,
          isProfileCompleted: userPayload.isProfileCompleted,
          isFreeTrialActive: userPayload.isFreeTrialActive,
          trialMonthsRemaining: userPayload.trialMonthsRemaining,
          registrationDateMillis: userPayload.registrationDateMillis,
          subscriptionExpiryMillis: userPayload.subscriptionExpiryMillis,
          userUniqueKey: userPayload.userUniqueKey,
          currentPlanName: userPayload.currentPlanName,
          language: userPayload.language,
          themeMode: userPayload.themeMode,
          updatedAt: serverTimestamp(),
        });
        summary.profileUpdated = true;
      }

      // Queue subcollection mutations in chunked batches (<= 350 ops per batch)
      type QueuedOp = (batch: ReturnType<typeof writeBatch>) => void;
      const ops: QueuedOp[] = [];

      // 2. Vehicle Documents
      const docsRef = doc(db, 'users', targetUid, 'vehicleDocuments', 'current');
      if (payload.documents) {
        const docsPayload = buildDocsPayload(targetUid, payload.documents);
        if (!docsSnap.exists()) {
          ops.push((b) =>
            b.set(docsRef, {
              ...docsPayload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            }),
          );
          summary.documentsWritten = true;
        } else if (mode !== 'MERGE_SKIP') {
          ops.push((b) =>
            b.update(docsRef, {
              taxTokenExpiryMillis: docsPayload.taxTokenExpiryMillis,
              taxTokenNumber: docsPayload.taxTokenNumber,
              taxTokenPhotoUri: docsPayload.taxTokenPhotoUri,
              fitnessExpiryMillis: docsPayload.fitnessExpiryMillis,
              fitnessNumber: docsPayload.fitnessNumber,
              fitnessPhotoUri: docsPayload.fitnessPhotoUri,
              insuranceExpiryMillis: docsPayload.insuranceExpiryMillis,
              insuranceNumber: docsPayload.insuranceNumber,
              insurancePhotoUri: docsPayload.insurancePhotoUri,
              drivingLicenseExpiryMillis: docsPayload.drivingLicenseExpiryMillis,
              drivingLicenseNumber: docsPayload.drivingLicenseNumber,
              drivingLicensePhotoUri: docsPayload.drivingLicensePhotoUri,
              updatedAt: serverTimestamp(),
            }),
          );
          summary.documentsWritten = true;
        }
      } else if (mode === 'REPLACE' && docsSnap.exists()) {
        ops.push((b) => b.delete(docsRef));
      }

      // 3. Mobil Service Info
      const mobilRef = doc(db, 'users', targetUid, 'mobilServices', 'current');
      if (payload.mobilService) {
        const mobilPayload = buildMobilPayload(targetUid, payload.mobilService);
        if (!mobilSnap.exists()) {
          ops.push((b) =>
            b.set(mobilRef, {
              ...mobilPayload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            }),
          );
          summary.mobilServiceWritten = true;
        } else if (mode !== 'MERGE_SKIP') {
          ops.push((b) =>
            b.update(mobilRef, {
              currentOdometerKm: mobilPayload.currentOdometerKm,
              lastMobilChangeKm: mobilPayload.lastMobilChangeKm,
              mobilChangeIntervalKm: mobilPayload.mobilChangeIntervalKm,
              lastMobilChangeDateMillis: mobilPayload.lastMobilChangeDateMillis,
              mobilBrandGrade: mobilPayload.mobilBrandGrade,
              lastBrakeCheckKm: mobilPayload.lastBrakeCheckKm,
              lastAirFilterKm: mobilPayload.lastAirFilterKm,
              lastGearOilKm: mobilPayload.lastGearOilKm,
              generalNotes: mobilPayload.generalNotes,
              updatedAt: serverTimestamp(),
            }),
          );
          summary.mobilServiceWritten = true;
        }
      } else if (mode === 'REPLACE' && mobilSnap.exists()) {
        ops.push((b) => b.delete(mobilRef));
      }

      // 4. Trips (keyed by trip_${trip.id})
      const existingTripDocIds = new Set(tripsSnap.docs.map((d) => d.id));
      const incomingTripDocIds = new Set<string>();

      for (const trip of payload.trips) {
        const tripDocId = `trip_${trip.id}`;
        incomingTripDocIds.add(tripDocId);
        const tripRef = doc(db, 'users', targetUid, 'trips', tripDocId);
        const tripPayload = buildTripDocPayload(targetUid, trip);

        if (existingTripDocIds.has(tripDocId)) {
          if (mode === 'MERGE_SKIP') {
            summary.tripsSkipped += 1;
          } else {
            ops.push((b) =>
              b.update(tripRef, {
                userId: tripPayload.userId,
                vehicleId: tripPayload.vehicleId,
                dateMillis: tripPayload.dateMillis,
                dateString: tripPayload.dateString,
                place: tripPayload.place,
                rent: tripPayload.rent,
                driverCommissionPercent: tripPayload.driverCommissionPercent,
                driverCommissionAmount: tripPayload.driverCommissionAmount,
                gratuity: tripPayload.gratuity,
                maintenanceCost: tripPayload.maintenanceCost,
                kmDriven: tripPayload.kmDriven,
                description: tripPayload.description,
                passengerName: tripPayload.passengerName,
                passengerPhone: tripPayload.passengerPhone,
                income: tripPayload.income,
                profit: tripPayload.profit,
                updatedAt: serverTimestamp(),
              }),
            );
            summary.tripsWritten += 1;
          }
        } else {
          ops.push((b) =>
            b.set(tripRef, {
              ...tripPayload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            }),
          );
          summary.tripsWritten += 1;
        }
      }

      if (mode === 'REPLACE') {
        for (const existingDoc of tripsSnap.docs) {
          if (!incomingTripDocIds.has(existingDoc.id)) {
            ops.push((b) => b.delete(existingDoc.ref));
            summary.tripsDeleted += 1;
          }
        }
      }

      // 5. Bookings (keyed by booking_${booking.id})
      const existingBookingDocIds = new Set(bookingsSnap.docs.map((d) => d.id));
      const incomingBookingDocIds = new Set<string>();

      for (const booking of payload.bookings) {
        const bookingDocId = `booking_${booking.id}`;
        incomingBookingDocIds.add(bookingDocId);
        const bookingRef = doc(db, 'users', targetUid, 'bookings', bookingDocId);
        const bookingPayload = buildBookingDocPayload(targetUid, booking);

        if (existingBookingDocIds.has(bookingDocId)) {
          if (mode === 'MERGE_SKIP') {
            summary.bookingsSkipped += 1;
          } else {
            ops.push((b) =>
              b.update(bookingRef, {
                passengerName: bookingPayload.passengerName,
                passengerPhone: bookingPayload.passengerPhone,
                pickupLocation: bookingPayload.pickupLocation,
                dropLocation: bookingPayload.dropLocation,
                tripDateMillis: bookingPayload.tripDateMillis,
                tripDateString: bookingPayload.tripDateString,
                tripTimeString: bookingPayload.tripTimeString,
                totalFare: bookingPayload.totalFare,
                advancePaid: bookingPayload.advancePaid,
                dueFare: bookingPayload.dueFare,
                status: bookingPayload.status,
                notes: bookingPayload.notes,
                updatedAt: serverTimestamp(),
              }),
            );
            summary.bookingsWritten += 1;
          }
        } else {
          ops.push((b) =>
            b.set(bookingRef, {
              ...bookingPayload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            }),
          );
          summary.bookingsWritten += 1;
        }
      }

      if (mode === 'REPLACE') {
        for (const existingDoc of bookingsSnap.docs) {
          if (!incomingBookingDocIds.has(existingDoc.id)) {
            ops.push((b) => b.delete(existingDoc.ref));
            summary.bookingsDeleted += 1;
          }
        }
      }

      // Commit queued batch operations in chunks of 350
      for (let i = 0; i < ops.length; i += 350) {
        const batch = writeBatch(db);
        for (const applyOp of ops.slice(i, i + 350)) {
          applyOp(batch);
        }
        await batch.commit();
      }

      return summary;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }
  },
};
