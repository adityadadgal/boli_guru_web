/**
 * Payload-First Security Test Specification for Boli-Guru Firestore Rules.
 * Verifies all "Dirty Dozen" attack payloads against the ruleset invariants.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: {uid: string; emailVerified: boolean} | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Profile Read',
    operation: 'get',
    path: '/users/uid_1',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-User Profile Read',
    operation: 'get',
    path: '/users/uid_1',
    auth: {uid: 'uid_2', emailVerified: true},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified Email Create',
    operation: 'create',
    path: '/users/uid_1',
    auth: {uid: 'uid_1', emailVerified: false},
    payload: {uid: 'uid_1', childName: 'Ananya', classLevel: 3},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Identity Spoofing on Create',
    operation: 'create',
    path: '/users/uid_1',
    auth: {uid: 'uid_1', emailVerified: true},
    payload: {uid: 'uid_2', childName: 'Ananya', classLevel: 3},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow Field Injection on Create',
    operation: 'create',
    path: '/users/uid_1',
    auth: {uid: 'uid_1', emailVerified: true},
    payload: {uid: 'uid_1', childName: 'Ananya', classLevel: 3, isAdmin: true},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Client Timestamp Forgery',
    operation: 'create',
    path: '/users/uid_1',
    auth: {uid: 'uid_1', emailVerified: true},
    payload: {uid: 'uid_1', createdAt: '2020-01-01T00:00:00Z'},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Invalid Grade Boundary (classLevel = 10)',
    operation: 'create',
    path: '/users/uid_1',
    auth: {uid: 'uid_1', emailVerified: true},
    payload: {uid: 'uid_1', childName: 'Ananya', classLevel: 10},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Missing Guardian Consent',
    operation: 'create',
    path: '/users/uid_1',
    auth: {uid: 'uid_1', emailVerified: true},
    payload: {uid: 'uid_1', childName: 'Ananya', guardianConsent: false},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'ID Poisoning on Subcollection',
    operation: 'create',
    path: '/users/uid_1/lessons/bad..id!!',
    auth: {uid: 'uid_1', emailVerified: true},
    payload: {ownerId: 'uid_1', title: 'Poem', spokenText: 'Hello', languageCode: 'mr'},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Orphaned Lesson Write (Missing Parent Profile)',
    operation: 'create',
    path: '/users/uid_orphan/lessons/lesson_1',
    auth: {uid: 'uid_orphan', emailVerified: true},
    payload: {ownerId: 'uid_orphan', title: 'Poem', spokenText: 'Hello', languageCode: 'mr'},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Value Poisoning on Update (Oversized childName)',
    operation: 'update',
    path: '/users/uid_1',
    auth: {uid: 'uid_1', emailVerified: true},
    payload: {childName: 'A'.repeat(200)},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Immutable Field Tampering (createdAt)',
    operation: 'update',
    path: '/users/uid_1',
    auth: {uid: 'uid_1', emailVerified: true},
    payload: {createdAt: '2021-01-01T00:00:00Z'},
    expected: 'PERMISSION_DENIED',
  },
];
