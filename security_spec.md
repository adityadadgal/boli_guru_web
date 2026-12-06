# Boli-Guru Firestore Security Specification

## 1. Data Invariants
1. **Strict Ownership & Email Verification**: Every profile (`/users/{userId}`) and its subcollections (`/users/{userId}/lessons/{lessonId}`, `/users/{userId}/quizAttempts/{attemptId}`) are strictly private and accessible ONLY by the authenticated user whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. **Master Gate Relational Integrity**: No lesson or quiz attempt may be created unless the parent `/users/{userId}` document already exists.
3. **Zero Shadow Fields & Strict Types**: Every document create enforces `keys().hasAll(...)` and `keys().hasOnly(...)`; every profile update is split into explicit action branches with `diff().affectedKeys().hasOnly(...)` and runs `isValidStudentProfile(incoming())`.
4. **Immutability & Server Timestamps**: `uid`, `ownerId`, and `createdAt` are immutable once written; `createdAt` (on create) and `updatedAt` (on create/update) must strictly equal `request.time`.
5. **PIN Privacy & Guardian Consent**: Only a 64-char SHA-256 hex `parentPinHash` is stored, and `guardianConsent` must be `true`.

## 2. The "Dirty Dozen" Payloads (All Must Return `PERMISSION_DENIED`)
1. **Unauthenticated Profile Read**: `GET /users/uid_1` with `auth = null`.
2. **Cross-User Profile Read (PII/Privacy Leak)**: `GET /users/uid_1` authenticated as `uid_2`.
3. **Unverified Email Create**: `CREATE /users/uid_1` with `email_verified = false`.
4. **Identity Spoofing on Create**: `CREATE /users/uid_1` as `uid_1` with payload `uid: "uid_2"`.
5. **Shadow Field Injection on Create**: `CREATE /users/uid_1` with extra ghost field `isAdmin: true`.
6. **Client Timestamp Forgery**: `CREATE /users/uid_1` with client-supplied `createdAt` instead of `request.time`.
7. **Invalid Grade Boundary**: `CREATE /users/uid_1` with `classLevel: 10` (must be `1..5`).
8. **Missing Guardian Consent**: `CREATE /users/uid_1` with `guardianConsent: false`.
9. **ID Poisoning on Subcollection**: `CREATE /users/uid_1/lessons/../../../evil!!` with invalid characters/length > 128.
10. **Orphaned Lesson Write (Master Gate Bypass)**: `CREATE /users/uid_1/lessons/lesson_1` when `/users/uid_1` does not exist.
11. **Value Poisoning on Update**: `UPDATE /users/uid_1` modifying allowed key `childName` to a 500-char string or boolean.
12. **Immutable Field Tampering**: `UPDATE /users/uid_1` attempting to alter `createdAt` or `uid`.
