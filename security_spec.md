# Kongofy Music — Security Specification

## 1. Data Invariants
1. **Owner-Only Profile & PII Isolation**: A `UserProfile` document at `/users/{userId}` contains PII (`email`) and may only be read (`get`), created, updated, or deleted by the verified user whose `request.auth.uid == userId`. Blanket `list` on `/users` is strictly forbidden.
2. **PII-Free Handle Registry (`/usernames/{usernameId}`)**: Username uniqueness checks query `/usernames/{usernameId}` via `get` only (`allow list: if false`) storing only `ownerId`, `username`, `createdAt`, and `updatedAt` — zero email or private profile fields are exposed.
3. **Immutable Identity & Timestamps**: `uid` and `createdAt` on `/users/{userId}`, `ownerId` and `createdAt` on `/users/{userId}/libraryItems/{itemId}`, and `/usernames/{usernameId}` ownership cannot be mutated after creation. Timestamps must equal `request.time`.
4. **Subcollection Master Gate**: Every document in `/users/{userId}/libraryItems/{itemId}`, `/users/{userId}/sessions/{sessionId}`, and `/users/{userId}/supportReports/{reportId}` requires the parent `/users/{userId}` document to exist (`exists(...)`), `request.auth.uid == userId`, and `incoming().ownerId == request.auth.uid`. Support reports are immutable (`allow update: if false`).
5. **Strict Payload Schemas & Bounded Lists**: All writes enforce `hasAll(...)` and `hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on action-based updates (including verified Auth-token email sync only, and client subscription writes restricted strictly to cancellation `isPremium == false && premiumPlan == 'free'`), explicit string `.size()` bounds, enum checks (`accountType`, `language`, `appearanceTheme`, `audioQuality`, `paymentMethod`, `premiumPlan`, `profileVisibility`, `kind` including `'saved_podcast'`, `deviceType`, `category`), `trackIds.size() <= 50`, and `blockedUsers.size() <= 50`.
6. **Verified Email Mandate**: Standard client writes and account deletions require `request.auth != null && request.auth.token.email_verified == true`. Client Auth state supports live `reload()` + token refresh (`getIdToken(true)`) so verified status propagates immediately.
7. **Verification Badge & URL Integrity**: User verification status in UI is derived strictly from Firebase Auth `emailVerified` (never a client-writable Firestore boolean); profile/cover/website/social links permit `https:` URLs or built-in cultural presets only.
8. **Firebase Storage Isolation (`storage.rules`)**: Only `users/{userId}/{fileName}` (`avatar.jpg`, `cover.jpg`) may be written or deleted by the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`), constrained to `image/(jpeg|png|webp)` and `<= 5 MB`, with default deny elsewhere. Account deletion cleans up uploaded avatar/cover objects alongside Firestore docs.
9. **Per-UID Local Cache Isolation**: Browser `localStorage` library caching is scoped per signed-in UID (`kongofy_local_library_v2_<uid>`), while Firestore real-time `onSnapshot` remains authoritative for verified users so cross-device updates never suffer cross-account bleed or stale seed overrides.
10. **PII-Free User Discovery (`/publicProfiles/{userId}`)**: Member search and live online presence (`isOnline`, `lastSeenAt`) use `/publicProfiles/{userId}`, keeping emails and private settings isolated inside `/users/{userId}`. Private accounts (`profileVisibility == 'private'`) are excluded from `list` queries by rule enforcement.
11. **Strict Participant Isolation (`/conversations/{conversationId}` & `messages`)**: Deterministic 1-to-1 conversation IDs (`dm_<uidA>_<uidB>`) allow read, list, create, and update ONLY when `request.auth.uid in participantIds`. Every message read/list/create enforces the parent conversation Master Gate (`get()`), verifying `request.auth.uid in parent.participantIds`, immutable `senderId == request.auth.uid`, and recipient-only read receipt updates.
12. **Owner-Isolated Notifications & Consented FCM Tokens**: `/users/{userId}/notifications/{notificationId}` and `/users/{userId}/fcmTokens/{tokenId}` are strictly restricted to `isOwner(userId)` with parent existence gates. Push notifications never auto-prompt without explicit user consent.

## 2. Dirty Dozen Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. Unauthenticated `get` on `/users/user_a` or `/conversations/dm_user_a_user_b`.
2. Authenticated `list` on `/users` or `/usernames` collection to scrape user emails or handles, or `list` on `/publicProfiles` returning private accounts.
3. Authenticated User C attempting `get` or `list` on `/conversations/dm_user_a_user_b` or its `messages` subcollection (non-participant eavesdropping).
4. User A creating `/users/user_a` with `uid: "user_b"` or a message with `senderId: "user_b"` (identity spoofing).
5. User A creating `/users/user_a` or sending a message with an unverified email token (`email_verified: false`).
6. User A creating `/users/user_a` with `isPremium: true` or ghost field `isAdmin: true` (shadow field / privilege spoofing).
7. User A updating `/users/user_a` to mutate `createdAt`, `uid`, or spoof `email` different from `request.auth.token.email`.
8. User A updating `/conversations/dm_user_a_user_b` to reset User B's `unreadCountB` or mutate `participantIds`.
9. User A claiming `/usernames/kongo` with `ownerId: "user_b"` or deleting User B's `/usernames/other` document.
10. User A writing to `/users/user_b/notifications/{id}` or `/users/user_b/fcmTokens/{id}` (cross-user injection).
11. User A creating a message with `text` > 1000 chars or an unknown `kind` or `readByRecipient: true` on creation.
12. User A writing `/users/user_b/avatar.jpg` or an executable payload to Firebase Storage.
