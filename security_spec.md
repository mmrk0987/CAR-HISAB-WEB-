# Car Hisab Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Owner Isolation & PII Protection**: Every document under `/users/{userId}` and its subcollections (`trips`, `bookings`, `vehicleDocuments`, `mobilServices`, `paymentRequests`) belongs exclusively to `request.auth.uid == userId` with `request.auth.token.email_verified == true` and `data.ownerId == request.auth.uid`.
2. **Master Gate**: No subcollection document (`trips`, `bookings`, `vehicleDocuments`, `mobilServices`, `paymentRequests`) may be read, created, updated, or deleted unless the parent `/users/{userId}` document exists and its `ownerId == request.auth.uid`.
3. **Immutable Ownership & Temporal Integrity**: `ownerId` and `createdAt` are immutable after creation. `createdAt == request.time` on `create`, and `updatedAt == request.time` on both `create` and `update`.
4. **Strict Volumetric & Schema Bounds**: Every string field enforces `.size() <= maxLength` matching `firebase-blueprint.json`, IDs match `^[a-zA-Z0-9_\\-]+$`, and numeric financial/mileage counters (`rent`, `gratuity`, `maintenanceCost`, `kmDriven`, `totalFare`, `advancePaid`) are non-negative numbers.
5. **Terminal State Locking**:
   - `bookings`: Once `status` becomes `'COMPLETED'` or `'CANCELLED'`, no further updates are permitted.
   - `paymentRequests`: Can only be created with `status == 'PENDING'`, and cannot be updated once created.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return `PERMISSION_DENIED`)
1. **Identity Spoofing on User Create**: Authenticated user `uidA` tries `create /users/uidA` with `ownerId: "uidB"`.
2. **Cross-Tenant Path Hijack**: Authenticated user `uidA` tries `get` or `list` `/users/uidB/trips`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts `create /users/uidA`.
4. **Shadow / Ghost Field Injection**: `create /users/uidA/trips/t1` includes extra ghost field `{ isVerified: true }` not in `hasOnly`.
5. **ID Poisoning**: `create /users/uidA/trips/invalid$id..` or 200-char document ID fails `isValidId(tripId)`.
6. **Orphaned Subcollection Write (Master Gate Bypass)**: Authenticated `uidA` tries `create /users/uidA/trips/t1` before `/users/uidA` exists.
7. **Timestamp Spoofing**: Client sends `createdAt: new Date(0)` or fake `updatedAt` instead of `serverTimestamp()` (`request.time`).
8. **Negative Financial Poisoning**: `create /users/uidA/trips/t1` sets `rent: -500` or `maintenanceCost: -10`.
9. **Oversized String Exhaustion (Denial of Wallet)**: `place` exceeds 200 chars or `photoUrl` embeds a 10KB base64 image string (`> 500` chars).
10. **Terminal Booking Mutation**: After booking `b1` has `status: 'COMPLETED'`, user tries to update `totalFare` or revert `status` to `'CONFIRMED'`.
11. **Self-Approved Payment Request**: User tries `create /users/uidA/paymentRequests/p1` with `status: 'APPROVED'` or updates a `'PENDING'` request.
12. **Blanket Collection Query Without Owner Scope**: Querying `/users/uidA/trips` without matching `request.auth.uid == userId` and `resource.data.ownerId == request.auth.uid`.
