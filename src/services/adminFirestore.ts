import {
  collection,
  collectionGroup,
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
import type { User as FirebaseUser } from 'firebase/auth';
import { OperationType, db, handleFirestoreError } from '../firebase';
import type {
  AdminMessageEntity,
  AdminUserBundle,
  AdminUserRecord,
  AppLanguage,
  AppThemeMode,
  BookingEntity,
  BookingStatus,
  MobilServiceInfo,
  PaymentRequestEntity,
  PaymentRequestStatus,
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
    currentPlanName: String(uData.currentPlanName || ''),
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

export const adminFirestore = {
  async fetchAllUsers(maxUsers = 150): Promise<AdminUserRecord[]> {
    const path = 'users';
    try {
      const snap = await getDocs(query(collection(db, path), limit(maxUsers)));
      return snap.docs
        .map((d) => mapUserDoc(d.id, d.data()))
        .sort((a, b) => b.updatedAtMillis - a.updatedAtMillis);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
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
        getDocs(query(collection(db, tripsPath), limit(200))).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, tripsPath),
        ),
        getDocs(query(collection(db, bookingsPath), limit(100))).catch((err) =>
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

      const documents: VehicleDocuments | null = docsSnap.exists()
        ? {
            taxTokenExpiryMillis: Number(docsSnap.data().taxTokenExpiryMillis) || 0,
            taxTokenNumber: String(docsSnap.data().taxTokenNumber || ''),
            fitnessExpiryMillis: Number(docsSnap.data().fitnessExpiryMillis) || 0,
            fitnessNumber: String(docsSnap.data().fitnessNumber || ''),
            routePermitExpiryMillis: Number(docsSnap.data().routePermitExpiryMillis) || 0,
            routePermitNumber: String(docsSnap.data().routePermitNumber || ''),
            insuranceExpiryMillis: Number(docsSnap.data().insuranceExpiryMillis) || 0,
            insuranceNumber: String(docsSnap.data().insuranceNumber || ''),
            drivingLicenseExpiryMillis: Number(docsSnap.data().drivingLicenseExpiryMillis) || 0,
            drivingLicenseNumber: String(docsSnap.data().drivingLicenseNumber || ''),
          }
        : null;

      const mobilService: MobilServiceInfo | null = mobilSnap.exists()
        ? {
            currentOdometerKm: Number(mobilSnap.data().currentOdometerKm) || 0,
            lastMobilChangeKm: Number(mobilSnap.data().lastMobilChangeKm) || 0,
            mobilChangeIntervalKm: Number(mobilSnap.data().mobilChangeIntervalKm) || 2500,
            lastMobilChangeDateMillis: Number(mobilSnap.data().lastMobilChangeDateMillis) || 0,
            mobilBrandGrade: String(mobilSnap.data().mobilBrandGrade || ''),
            lastBrakeCheckKm: Number(mobilSnap.data().lastBrakeCheckKm) || 0,
            lastAirFilterKm: Number(mobilSnap.data().lastAirFilterKm) || 0,
            lastGearOilKm: Number(mobilSnap.data().lastGearOilKm) || 0,
            generalNotes: String(mobilSnap.data().generalNotes || ''),
          }
        : null;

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
          fitnessExpiryMillis: payload.fitnessExpiryMillis,
          fitnessNumber: payload.fitnessNumber,
          routePermitExpiryMillis: payload.routePermitExpiryMillis,
          routePermitNumber: payload.routePermitNumber,
          insuranceExpiryMillis: payload.insuranceExpiryMillis,
          insuranceNumber: payload.insuranceNumber,
          drivingLicenseExpiryMillis: payload.drivingLicenseExpiryMillis,
          drivingLicenseNumber: payload.drivingLicenseNumber,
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
};
