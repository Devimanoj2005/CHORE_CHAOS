# Chore Chaos Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **PII Isolation**: User email addresses and account preferences in `/users/{userId}` are strictly accessible only by `userId` (`request.auth.uid == userId`).
2. **Duplicate Room Join Prevention**: Room membership documents use `memberUid` (`request.auth.uid`) as the document ID at `/rooms/{roomId}/members/{memberUid}`, preventing duplicate membership creation.
3. **Unique Invite Codes**: Invite codes are keyed by uppercase code at `/inviteCodes/{code}`; `create` fails if the code already exists.
4. **Private Room Isolation**: Room subcollections (`members`, `quests`, `submissions`, `bosses`, `bossContributions`, `messages`, `activities`, `rewards`) are readable and writable only by verified members of that room (`exists(/databases/$(database)/documents/rooms/$(roomId)/members/$(request.auth.uid))`).
5. **Once-Only Quest Rewards & Terminal State Locking**: Once a `Quest` reaches `status == 'completed'` (`rewarded == true`) or a `QuestSubmission` reaches `approvalStatus == 'approved'` or `'rejected'`, no further state transition or reward increment is allowed.
6. **Authorized Approval**: In multi-member rooms (`memberCount > 1`), players cannot approve their own `QuestSubmission`; only another room member (or room owner/moderator) can approve.
7. **Anti-Tamper Progression Bounds**: Single-update XP and coin deltas on `PlayerProfile` are bounded and validated against schema invariants; `uid` and `createdAt` are immutable across all entities.
8. **Strict Timestamps & IDs**: All document IDs match `^[a-zA-Z0-9_-]+$` (<= 128 chars), all strings enforce explicit `.size()` bounds, and `createdAt`/`updatedAt` timestamps match `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Room Read**: `GET /rooms/room_1` with `auth == null` -> `PERMISSION_DENIED`.
2. **Non-Member Snooping**: `GET /rooms/room_1/messages/msg_1` by signed-in `attackerUid` not in `/rooms/room_1/members` -> `PERMISSION_DENIED`.
3. **PII Leak Attempt**: `GET /users/victimUid` by `attackerUid` -> `PERMISSION_DENIED`.
4. **Identity Spoofing on Create**: `CREATE /rooms/room_1/quests/q1` with `createdBy: "victimUid"` by `attackerUid` -> `PERMISSION_DENIED`.
5. **Shadow Field Injection**: `UPDATE /profiles/attackerUid` with extra key `{ isAdmin: true, xp: 999999 }` -> `PERMISSION_DENIED`.
6. **Excessive XP Manipulation**: `UPDATE /profiles/attackerUid` jumping `xp` by `+50000` in one update -> `PERMISSION_DENIED`.
7. **Duplicate Reward / Terminal State Unlock**: `UPDATE /rooms/room_1/submissions/sub1` changing `approvalStatus` from `'approved'` back to `'pending'` -> `PERMISSION_DENIED`.
8. **Self-Approval in Multiplayer Room**: `UPDATE /rooms/room_1/submissions/sub1` where `existing().userId == request.auth.uid` and `memberCount > 1` -> `PERMISSION_DENIED`.
9. **Invite Code Hijack**: `CREATE /inviteCodes/HERO12` when `/inviteCodes/HERO12` already exists or `ownerId != request.auth.uid` -> `PERMISSION_DENIED`.
10. **Non-Owner Kick/Delete**: `DELETE /rooms/room_1/members/victimUid` by regular `'member'` -> `PERMISSION_DENIED`.
11. **Oversized Proof / Resource Poisoning**: `CREATE /rooms/room_1/messages/m1` with `message` > 500 chars or invalid ID `../../../etc/passwd` -> `PERMISSION_DENIED`.
12. **Boss Zombie Attack**: `UPDATE /rooms/room_1/bosses/b1` modifying `currentHealth` when `existing().status == 'defeated'` -> `PERMISSION_DENIED`.
