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
    name: 'Cross-Tenant Subcollection Read',
    collectionPath: '/users/uidB/trips',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: { authUid: 'uidA' },
  },
  {
    id: 3,
    name: 'Unverified Email Write',
    collectionPath: '/users/uidA',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { emailVerified: false, ownerId: 'uidA' },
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
    name: 'Base64 Blob / Oversized String Exhaustion',
    collectionPath: '/users/uidA',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { photoUrl: 'data:image/png;base64,' + 'A'.repeat(1024) },
  },
  {
    id: 10,
    name: 'Terminal Booking Mutation After Completed',
    collectionPath: '/users/uidA/bookings/bk_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { existingStatus: 'COMPLETED', status: 'CONFIRMED' },
  },
  {
    id: 11,
    name: 'Self-Approved Payment Request',
    collectionPath: '/users/uidA/paymentRequests/pay_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'uidA', trxId: 'TRX123', status: 'APPROVED' },
  },
  {
    id: 12,
    name: 'Blanket Query Without Owner Boundary',
    collectionPath: '/users/uidB/bookings',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: { authUid: 'uidA' },
  },
];
