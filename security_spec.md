# Car Hisab Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Owner & Verified Admin Isolation**: Every document under `/users/{userId}` and its subcollections (`trips`, `bookings`, `vehicleDocuments`, `mobilServices`, `paymentRequests`, `adminMessages`, `profileAvatar`) is accessible strictly to either the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) or the bootstrapped verified Admin (`request.auth.token.email_verified == true && request.auth.token.email == 'mdmahfuj0987@gmail.com'`).
2. **Master Gate**: No subcollection document may be read, created, updated, or deleted unless the parent `/users/{userId}` document exists and its `ownerId == userId`.
3. **Immutable Ownership & Temporal Integrity**: `ownerId` and `createdAt` are immutable after creation. `createdAt == request.time` on `create`, and `updatedAt == request.time` on both `create` and `update`.
4. **Strict Volumetric & Schema Bounds**: Every string field enforces `.size() <= maxLength` matching `firebase-blueprint.json` (including `profileAvatar/current` `dataUrl <= 65000` with image Data URL regex validation), IDs match `^[a-zA-Z0-9_\\-]+$`, `driverCommissionPercent` is bounded to `0..100`, and numeric financial/mileage counters (`rent`, `driverCommissionAmount`, `gratuity`, `maintenanceCost`, `kmDriven`, `totalFare`, `advancePaid`) are non-negative numbers.
5. **Terminal State & Role Locking**:
   - `bookings`: Once `status` becomes `'COMPLETED'` or `'CANCELLED'`, regular drivers cannot update them (`isAdmin()` override allowed for corrections).
   - `paymentRequests`: Drivers can only create with `status == 'PENDING'` without review fields; only `isAdmin()` can transition `status` to `'APPROVED'` or `'REJECTED'` or delete.
   - `adminMessages`: Drivers can only create replies with `senderRole == 'USER'` and update `isReadByUser`; only `isAdmin()` can create `'ADMIN'` authority messages, edit message content, or delete messages.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return `PERMISSION_DENIED`)
1. **Identity Spoofing on User Create**: Authenticated user `uidA` tries `create /users/uidA` with `ownerId: "uidB"`.
2. **Cross-Tenant Path Hijack**: Non-admin user `uidA` tries `get` or `list` `/users/uidB/trips` or `/users`.
3. **Admin Email Spoofing Without Verification**: User with `email: "mdmahfuj0987@gmail.com"` and `email_verified: false` tries `list /users`.
4. **Shadow / Ghost Field Injection**: `create /users/uidA/trips/t1` includes extra ghost field `{ isVerified: true }` not in `hasOnly`.
5. **ID Poisoning**: `create /users/uidA/trips/invalid$id..` or 200-char document ID fails `isValidId(tripId)`.
6. **Orphaned Subcollection Write (Master Gate Bypass)**: Authenticated `uidA` tries `create /users/uidA/trips/t1` before `/users/uidA` exists.
7. **Timestamp Spoofing**: Client sends `createdAt: new Date(0)` or fake `updatedAt` instead of `serverTimestamp()` (`request.time`).
8. **Negative Financial Poisoning**: `create /users/uidA/trips/t1` sets `rent: -500` or `maintenanceCost: -10`.
9. **Oversized String Exhaustion (Denial of Wallet)**: `place` exceeds 200 chars or `body` in `adminMessages` exceeds 1000 chars.
10. **Terminal Booking Mutation**: After booking `b1` has `status: 'COMPLETED'`, non-admin user tries to revert `status` to `'CONFIRMED'`.
11. **Self-Approved Payment Request**: Non-admin user tries `create` with `status: 'APPROVED'` or `update` their own `'PENDING'` request.
12. **Admin Authority Impersonation in Messages**: Non-admin user tries `create /users/uidA/adminMessages/m1` with `senderRole: 'ADMIN'` or edits an existing Admin message body.
13. **Non-Admin Cloud Backup Access**: Authenticated driver `uidA` tries `get`, `list`, `create`, or `delete` on `/adminBackups` even for their own `targetUserId`.
14. **Oversized Cloud Snapshot Array Poisoning**: Caller attempts `create /adminBackups/b1` with `trips` list length > 250 or `bookings` list length > 150 or non-map array items.
15. **Backup Target Rebinding**: Admin tries to mutate immutable `targetUserId` or `backupId` during an update to `/adminBackups/b1`.

