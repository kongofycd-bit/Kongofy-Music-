# Kongofy Music — Firebase Console & Production Deployment Checklist (V1.0)

This checklist separates what is **verified automatically in code and rules** from what **requires manual Firebase Console configuration, backend secret setup, and live verification** before launching Kongofy Music V1.0 to production.

**Target Firebase Project**: `root-autumn-bc62s`  
**Firestore Database ID**: `ai-studio-8605d1ba-3bd8-4b61-b503-29ef0cda1559`  
**Firebase Storage Bucket**: `root-autumn-bc62s.firebasestorage.app`  
**Web Applet ID**: `8605d1ba-3bd8-4b61-b503-29ef0cda1559`

---

## 1. The 12 Production Readiness & Firebase Deployment Items

### 1. Authentication Providers (`Authentication -> Sign-in method`)
1. **Email/Password**: Enable **Email/Password** for account registration, sign-in, password reset, email change (with reauthentication), and account recovery.
2. **Google**: Enable **Google**, confirm the support email is set, and check OAuth client credentials.
3. **Apple**: Enable **Apple** under Sign-in providers and supply Apple Services ID, Team ID, Key ID, and Private Key so the Apple sign-in button works on iOS/Web.
4. **Email Templates (`Authentication -> Templates`)**: Customize **Email address verification** and **Password reset** sender name to **Kongofy Music** and verify action link URLs match production domains.

### 2. Authorized Domains (`Authentication -> Settings -> Authorized domains`)
- Add every production origin (e.g., `kongofy.music`, `www.kongofy.music`, Firebase Hosting default domains `root-autumn-bc62s.web.app` / `root-autumn-bc62s.firebaseapp.com`, and any active AI Studio preview host) so Google/Apple OAuth popups and email verification redirects succeed.

### 3. Firestore Security Rules (`Firestore Database -> Rules`)
- Confirm active rules on database `ai-studio-8605d1ba-3bd8-4b61-b503-29ef0cda1559` match `/firestore.rules` (not auto-deployed during final audit; publish only when ready).
- Verified collections and access guarantees:
  - Default deny fallback (`allow read, write: if false;`) on unmatched paths.
  - `/users/{userId}`: owner-only read/write, verified email (`email_verified == true`) required for writes, client blocked from self-setting `isPremium: true` or paid `premiumPlan`.
  - `/publicProfiles/{userId}`: non-PII discovery directory (`allow list` restricted to `profileVisibility == 'public'`).
  - `/usernames/{usernameId}`: non-PII uniqueness registry (`allow list: if false`).
  - `/conversations/{conversationId}` & `/conversations/{conversationId}/messages/{messageId}`: strictly participant-only (`request.auth.uid in resource.data.participantIds`).
  - `/users/{userId}/libraryItems/{itemId}`, `/sessions/{sessionId}`, `/notifications/{notificationId}`, `/fcmTokens/{tokenId}`, `/supportReports/{reportId}`: owner-only isolation.
  - `/users/{userId}/payments/{eventId}` (written exclusively by the server-side `handlePremiumPaymentWebhook` Admin SDK transaction): keep client read/write denied unless a read-only billing history rule is intentionally added and deployed later.

### 4. Firebase Storage Rules (`Storage -> Rules`)
- Storage rules are **not** deployed by Firestore rules tools; publish `/storage.rules` manually in **Firebase Console -> Storage -> Rules** for bucket `root-autumn-bc62s.firebasestorage.app`:
  - Owner-only writes/deletes (`request.auth.uid == userId`) with verified email (`email_verified == true`).
  - Only `avatar.jpg` and `cover.jpg` allowed, `image/(jpeg|png|webp)` MIME type only, `5 MB` size cap, and default-deny on all other paths.

### 5. Cloud Functions (`functions/`)
- Upgrade the project to the **Firebase Blaze** plan (required for Cloud Functions v2 and Cloud Scheduler).
- Install dependencies, build TypeScript, configure secrets, and deploy from a workstation with Firebase CLI:
  ```bash
  cd functions && npm install && npm run build
  firebase functions:secrets:set KONGOFY_BILLING_WEBHOOK_SECRET
  firebase deploy --only functions
  ```
- Exported functions in `/functions/src/index.ts` (all targeting `ai-studio-8605d1ba-3bd8-4b61-b503-29ef0cda1559`):
  - `deliverUserNotificationPush`: Sends multicast FCM push notifications when `/users/{uid}/notifications/{id}` is created, checks user preferences, and removes invalid/expired tokens.
  - `createMessageNotificationOnSend`: Creates an isolated recipient notification when a direct chat message arrives (respecting `blockedUsers`).
  - `dispatchKongofyUserNotification`: Admin-only callable (`request.auth.token.kongofyAdmin === true`) for official Music, Podcast, and Kongofy platform notifications.
  - `cleanupStaleFcmTokens`: Daily scheduled job purging disabled or unrefreshed (>60-day) FCM device tokens.
  - `handlePremiumPaymentWebhook`: HTTPS `POST` endpoint verifying HMAC-SHA256 signatures, 5-minute replay windows, and idempotency before granting/revoking Premium status.

### 6. FCM Configuration (`Project Settings -> Cloud Messaging`)
- Enable **Cloud Messaging API (V1)** in Google Cloud / Firebase Console.
- Confirm `/public/firebase-messaging-sw.js` is served cleanly at `/firebase-messaging-sw.js` over HTTPS with `Content-Type: application/javascript`.
- Confirm Firebase web config inside `firebase-messaging-sw.js` matches `firebase-applet-config.json`.

### 7. VAPID Public Key
- Open **Firebase Console -> Project Settings -> Cloud Messaging -> Web configuration -> Web Push certificates** and generate a key pair.
- Set the public key as `VITE_FIREBASE_VAPID_KEY` in the production build environment (never hardcode it in source files).

### 8. Environment Variables (`.env.example`)
Verify every deployment secret/variable is configured in its proper tier:
- **Client-visible (`VITE_*`)**:
  - `VITE_FIREBASE_VAPID_KEY` (Web Push public VAPID key)
- **Server-only (never prefixed with `VITE_`)**:
  - `KONGOFY_BILLING_WEBHOOK_SECRET` (HMAC-SHA256 secret for `handlePremiumPaymentWebhook`, stored in Firebase Secret Manager / server environment)
  - `APP_URL` (server deployment origin)
  - `GEMINI_API_KEY` (reserved server-side if AI features are ever enabled)

### 9. Payment Webhooks (Stripe / Mobile Money Aggregator)
- Client checkout stays intentionally gated (`checkoutNotConnected`) until a live provider is wired; clients can **never** grant themselves `isPremium: true`.
- Point your payment provider or Mobile Money billing bridge (Stripe, M-Pesa, Orange Money, Airtel Money) at the deployed `handlePremiumPaymentWebhook` HTTPS URL.
- Configure webhook requests to send `POST` JSON (`eventId`, `uid`, `plan`, `provider`, `amountCents`, `currency`, `status`) signed with:
  - `x-kongofy-timestamp`: Unix epoch seconds
  - `x-kongofy-signature`: `sha256=<HMAC_SHA256_HEX("${timestamp}.${rawBody}", KONGOFY_BILLING_WEBHOOK_SECRET)>`

### 10. Production Hosting
- Deploy the production bundle (`npm run build` -> `dist/`) over HTTPS (Firebase Hosting or your production reverse proxy).
- Set cache headers so `/firebase-messaging-sw.js` and `/index.html` revalidate promptly (`Cache-Control: no-cache`), while hashed `/assets/*` bundles cache immutably.

### 11. Backup & Recovery
- Enable **Firestore Point-in-Time Recovery (PITR)** on database `ai-studio-8605d1ba-3bd8-4b61-b503-29ef0cda1559`.
- Schedule automated daily Firestore exports (`gcloud firestore exports`) to a versioned Cloud Storage bucket with restricted IAM access.
- Configure Storage bucket object versioning for user media protection.

### 12. Monitoring & Error Logging
- Configure Cloud Logging & Error Reporting alerts for:
  - Cloud Functions `5xx` errors or spikes in `401`/`403` responses on `handlePremiumPaymentWebhook`.
  - Firestore security rule permission-denied anomalies and quota/billing budget alerts.
  - Client JavaScript runtime telemetry/error reporting if connected to an analytics/monitoring provider.

---

## 2. Live Multi-Device & Security Verification Checklist (Manual Tests)

Run these checks against the live Firebase project after completing Section 1:

1. **Email Registration & Verification**: Register with Email/Password, confirm unverified banner blocks profile/library writes until inbox verification completes, and verify "Vérifier mon statut" unlocks sync.
2. **Reauthentication & Account Security**: Test password change (wrong vs valid current password), password reset recovery email, email change, and full account deletion (`DELETE` + current password).
3. **Storage Media Upload**: Upload avatar/cover images (<5 MB JPEG/PNG/WebP) and verify >5 MB or non-image uploads are rejected by `/storage.rules`.
4. **Cross-Device Sync & Connected Devices**: Sign in on Desktop + Mobile, verify both sessions appear under Settings -> Connected Devices, test **Disconnect all other sessions**, and verify remote session + `/fcmTokens/{sessionId}` removal.
5. **Responsive Layout Audit**: Verify zero horizontal overflow across Mobile (`320–767px`), Tablet (`768–1199px`), and Desktop (`1200px+`) in Portrait and Landscape.
6. **Real-Time Messaging & Privacy Isolation**: Verify 1-to-1 text + shared track/album/playlist/artist cards between Account A and Account B, typing/read receipts, user block & abuse reporting, and confirm Account C cannot read/list A–B conversations.
7. **Firebase Cloud Messaging (FCM) Push End-to-End**: Verify missing `VITE_FIREBASE_VAPID_KEY` warning vs active token registration, denied-permission handling, foreground + background notification deep-linking, iOS 16.4+ Add to Home Screen PWA flow, and logout token cleanup.
8. **Live Billing Webhook & Premium Sync**: Execute a sandbox checkout with Stripe/Mobile Money, verify `handlePremiumPaymentWebhook` records `/users/{uid}/payments/{eventId}` once (idempotent on retry), flips `/users/{uid}.isPremium` to `true`, and creates a `premium_update` notification.
