/**
 * Phase 0 Dirty Dozen Security Rule Verification Matrix for Car Hisab.
 * Executable against Firestore Rules Emulator when @firebase/rules-unit-testing is present.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on User Create',
    collectionPath: '/users/uidA',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'uidB', driverName: 'Spoofer' },
  },
  {
    id: 2,
    name: 'Cross-Tenant User Directory List by Non-Admin',
    collectionPath: '/users',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: { authUid: 'uidA', email: 'driver@gmail.com' },
  },
  {
    id: 3,
    name: 'Unverified Admin Email Spoofing Attempt',
    collectionPath: '/users',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: { emailVerified: false, email: 'mdmahfuj0987@gmail.com' },
  },
  {
    id: 4,
    name: 'Shadow Ghost Field Injection',
    collectionPath: '/users/uidA/trips/trip_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'uidA', place: 'Dhaka', isVerified: true },
  },
  {
    id: 5,
    name: 'Document ID Poisoning',
    collectionPath: '/users/uidA/trips/bad$id..',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'uidA', place: 'Dhaka' },
  },
  {
    id: 6,
    name: 'Orphaned Subcollection Write Before Parent Exists',
    collectionPath: '/users/uidA/trips/trip_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'uidA', parentExists: false },
  },
  {
    id: 7,
    name: 'Client Timestamp Spoofing',
    collectionPath: '/users/uidA/trips/trip_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'uidA', createdAt: '1999-01-01T00:00:00Z' },
  },
  {
    id: 8,
    name: 'Negative Rent Poisoning',
    collectionPath: '/users/uidA/trips/trip_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'uidA', rent: -500 },
  },
  {
    id: 9,
    name: 'Oversized Message / Base64 Blob Exhaustion',
    collectionPath: '/users/uidA/adminMessages/msg_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'uidA', senderRole: 'USER', body: 'A'.repeat(2048) },
  },
  {
    id: 10,
    name: 'Terminal Booking Mutation After Completed by Non-Admin',
    collectionPath: '/users/uidA/bookings/bk_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { existingStatus: 'COMPLETED', status: 'CONFIRMED' },
  },
  {
    id: 11,
    name: 'Self-Approved Payment Request by Non-Admin',
    collectionPath: '/users/uidA/paymentRequests/pay_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'uidA', trxId: 'TRX123', status: 'APPROVED' },
  },
  {
    id: 12,
    name: 'Driver Impersonating Admin Authority in Messages',
    collectionPath: '/users/uidA/adminMessages/msg_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'uidA', senderRole: 'ADMIN', body: 'Free plan granted' },
  },
  {
    id: 13,
    name: 'Oversized or Non-Image ProfileAvatar DataUrl Injection',
    collectionPath: '/users/uidA/profileAvatar/current',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'uidA', sourceMode: 'CUSTOM', dataUrl: 'data:text/html;base64,' + 'A'.repeat(70000) },
  },
  {
    id: 14,
    name: 'Out-of-Range Driver Commission Percentage Poisoning',
    collectionPath: '/users/uidA/trips/trip_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'uidA', rent: 1000, driverCommissionPercent: 150, driverCommissionAmount: -50 },
  },
  {
    id: 15,
    name: 'Non-Admin Driver Reading or Writing /adminBackups',
    collectionPath: '/adminBackups/bk_uidA_1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    payload: { authUid: 'uidA', targetUserId: 'uidA' },
  },
  {
    id: 16,
    name: 'Oversized Trips Array in /adminBackups Snapshot',
    collectionPath: '/adminBackups/bk_uidA_2',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { backupId: 'bk_uidA_2', targetUserId: 'uidA', tripsLength: 300 },
  },
  {
    id: 17,
    name: 'Shadow Field Injection in /adminBackups Snapshot',
    collectionPath: '/adminBackups/bk_uidA_3',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { backupId: 'bk_uidA_3', targetUserId: 'uidA', ghostAdminFlag: true },
  },
];
