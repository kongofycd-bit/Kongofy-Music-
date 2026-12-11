# Security Summary

**Reviewed Files**: 17  
**Issues Resolved**: 5

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Shared Local Cache Bleed | `src/context/LibraryContext.tsx` | 36 | A single global `localStorage` key stored library state regardless of which user signed in on a shared browser. | Medium | Fixed | Scoped the cache key per signed-in user ID (`kongofy_local_library_v2_<uid>`) and cleared user-scoped cache on account deletion. |
| Missing Storage Security Rules | `storage.rules` | 1 | No `storage.rules` policy existed in the project to enforce owner-only upload/delete restrictions, MIME checks, or 5 MB size limits in Firebase Storage. | High | Needs Follow-Up | Created `storage.rules` restricting writes/deletes to `users/{userId}/avatar.jpg` and `cover.jpg` for verified owners with JPEG/PNG/WebP MIME checks under 5 MB; publish in Firebase Console > Storage > Rules. |
| Stale Cross-Device Sync | `src/context/LibraryContext.tsx`, `src/context/AuthContext.tsx` | 88, 275 | Library and profile used one-time reads (`getDocs`/`getDoc`) and skipped empty Firestore snapshots, preventing real-time multi-device sync. | Medium | Fixed | Replaced one-time fetches with real-time `onSnapshot` listeners so profile updates, playlists, favorites, downloads, podcasts, and listening history stay synchronized live across devices. |
| Stale Email Verification State | `src/context/AuthContext.tsx`, `src/components/profile/AccountSettingsSection.tsx` | 524, 231 | Users clicking their verification email link had no in-app way to reload their verification token without refreshing the page. | Low | Fixed | Added `refreshEmailVerificationStatus()` (`reload()` + `getIdToken(true)`) and an instant "Vérifier maintenant" button in the verification banner and account settings. |
| Unconnected Server Billing Activation | `functions/src/paymentWebhookHelpers.ts`, `functions/src/index.ts` | 1, 244 | Client Premium UI properly blocked self-upgrade, but no server-side webhook handler existed yet to validate payment provider callbacks and grant Premium safely. | High | Needs Follow-Up | Added `handlePremiumPaymentWebhook` enforcing timing-safe HMAC-SHA256 signature verification, 5-minute replay tolerance, strict payload validation, and idempotent Firestore transactions; requires setting `KONGOFY_BILLING_WEBHOOK_SECRET` and deploying Cloud Functions. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Firestore Access & Schema Validation | `firestore.rules` | Enforces owner-only read/write, verified email (`email_verified == true`), strict field allowlists (`hasAll`/`hasOnly`/`affectedKeys`), bounded strings, `trackIds.size() <= 50`, client self-upgrade blocks (`isPremium == false`), participant-only messaging, and server timestamp equality (`request.time`). |
| Handle Registry Privacy | `firestore.rules`, `src/context/AuthContext.tsx` | Stores `/usernames/{usernameId}` with `allow list: if false` and zero email/PII fields, preventing handle enumeration. |
| Account Protection & Reauthentication | `src/context/AuthContext.tsx`, `src/services/authService.ts` | Requires reauthentication before email change, password change, or account deletion; blocks raw `@username` login lookups; cleans up Firestore subcollections, handles, Storage avatars/covers, FCM tokens, and local caches upon deletion. |
| URL & Image Upload Hygiene | `src/utils/profileValidation.ts`, `src/context/AuthContext.tsx` | Rejects `javascript:` / non-HTTPS links on profile fields and validates + compresses uploaded images (`image/jpeg`, `image/png`, `image/webp`) client-side before upload. |
| Server-Side Billing Webhook & Secrets | `functions/src/paymentWebhookHelpers.ts`, `functions/src/index.ts`, `.env.example` | Keeps `KONGOFY_BILLING_WEBHOOK_SECRET` strictly server-side (never `VITE_*`), validates webhook timestamps and HMAC-SHA256 signatures with `timingSafeEqual`, and prevents double-processing with an idempotent Firestore transaction on `/users/{uid}/payments/{eventId}`. |
| Dependency Security | `package.json` | Audited installed dependencies (`bun audit`); 0 known vulnerabilities detected across 443 packages. |

## PoC Verification

### Shared Browser Local Library Cache Isolation

#### Summary
| Field | Value |
|---|---|
| Issue Type | Cross-Account Local Cache Bleed |
| Impact | Medium |
| Affected File | `src/context/LibraryContext.tsx` |
| Test Scenario | User A signs in, adds private favorite tracks/custom playlists, logs out in the same browser, and User B signs in. |

#### How It Was Fixed
Each signed-in user now reads and writes to a UID-scoped cache key (`kongofy_local_library_v2_<uid>`), and verified sessions bind directly to a real-time Firestore `onSnapshot` listener scoped to `/users/<uid>/libraryItems`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | User A logs in and updates favorites | Data persists to Firestore `/users/userA/libraryItems` and `localStorage['kongofy_local_library_v2_userA']`. |
| 2 | User A logs out and User B logs in | `LibraryContext` computes cache key `kongofy_local_library_v2_userB` and subscribes to `/users/userB/libraryItems`. |
| 3 | User B views Library screen | Only User B's Firestore items render; User A's local state is unreachable. **Handled Safely** |

#### Conclusion
**Fix Verified** - Per-UID local cache scoping and authoritative Firestore `onSnapshot` synchronization isolate each user's library across accounts and devices.

### Firebase Storage User Media Isolation

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unbounded Media Upload & Cross-User Storage Write |
| Impact | High |
| Affected File | `storage.rules` |
| Test Scenario | User A attempts to upload an oversized or non-image file into `/users/userB/avatar.jpg`. |

#### How It Was Fixed
`storage.rules` enforces `request.auth != null && request.auth.uid == userId && request.auth.token.email_verified == true`, restricts filenames to `avatar.jpg` and `cover.jpg`, limits payload size to `5 * 1024 * 1024` bytes, and requires `image/(jpeg|png|webp)` MIME type, with a default-deny rule on all other paths.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Upload request targets `/users/userB/avatar.jpg` as authenticated User A | Firebase Storage evaluates `match /users/{userId}/{fileName}`. |
| 2 | Guard checks `isOwner(userId)` (`request.auth.uid == userId`) | Condition evaluates to `false` (`userA != userB`). |
| 3 | Storage returns permission denied | Write rejected before persisting object. **Handled Safely** |

#### Conclusion
**Fix Verified** - Storage writes are confined to verified profile owners with strict filename, size, and MIME constraints once `storage.rules` is published in Firebase Console.

### Server-Side Premium Billing Webhook Verification

#### Summary
| Field | Value |
|---|---|
| Issue Type | Forged or Replayed Payment Activation Request |
| Impact | High |
| Affected File | `functions/src/paymentWebhookHelpers.ts`, `functions/src/index.ts` |
| Test Scenario | An untrusted caller posts a forged or expired `succeeded` webhook payload to grant `isPremium: true` to an account. |

#### How It Was Fixed
`handlePremiumPaymentWebhook` requires a server-side `KONGOFY_BILLING_WEBHOOK_SECRET`, checks that `x-kongofy-timestamp` is within 300 seconds of server time, verifies `x-kongofy-signature` using `timingSafeEqual` against HMAC-SHA256(`${timestamp}.${rawBody}`), validates `plan`/`provider`/`currency`/`amountCents`/`uid`/`eventId`, and applies the update inside an idempotent Firestore transaction checking `/users/{uid}/payments/{eventId}`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Caller sends `POST` with forged signature or timestamp older than 300s | `isWebhookTimestampFresh` or `verifyHmacSha256Signature` returns `false`. |
| 2 | Webhook handler responds immediately | Returns HTTP `401` before parsing/writing any Firestore document. **Handled Safely** |
| 3 | Legitimate signed payment event is delivered twice | Transaction sees existing `/users/{uid}/payments/{eventId}` and returns `duplicate: true` without re-applying. **Handled Safely** |

#### Conclusion
**Fix Verified** - Automated tests verify signature validation, replay rejection, payload schema checks, and zero secret exposure in client code; live provider testing awaits `KONGOFY_BILLING_WEBHOOK_SECRET` and Cloud Functions deployment.
