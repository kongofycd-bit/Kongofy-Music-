import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  USERNAME_REGEX,
  PROFILE_LIMITS,
  sanitizeHttpsUrl,
  sanitizeCoverUrl,
  sanitizeSocialValue,
  buildSocialHref,
} from '../src/utils/profileValidation';
import {
  calculateKongofyStorageUsage,
  formatStorageBytes,
  clearNonEssentialKongofyCache,
} from '../src/utils/storageMetrics';
import {
  MESSAGE_LIMITS,
  TYPING_FRESHNESS_MS,
  sortParticipantPair,
  buildConversationId,
  sanitizeMessageText,
  sanitizePreviewText,
  isValidMessageKind,
  isTypingActive,
  getConversationUnreadForUser,
  isUserBlocked,
  isNotificationAllowedByPreferences,
  toMillis,
} from '../src/utils/messagingUtils';
import {
  buildFcmTokenDocId,
  detectPushPlatform,
  evaluateStaticPushSupport,
  getVapidKey,
} from '../src/utils/pushCapabilities';
import {
  KONGOFY_FIRESTORE_DB_ID,
  extractInvalidFcmTokenIds,
  isPreferenceEnabledForNotification,
  isSenderBlockedByRecipient,
  sanitizePushPayload,
} from '../functions/src/notificationHelpers';
import {
  ARTISTS,
  TRACKS,
  ALBUMS,
  PLAYLISTS,
  EXPLORE_GENRES,
  matchesExploreCategory,
} from '../src/data/kongoCatalog';
import {
  computeWebhookSignature,
  verifyHmacSha256Signature,
  isWebhookTimestampFresh,
  validatePaymentWebhookPayload,
} from '../functions/src/paymentWebhookHelpers';
import {
  TRANSLATIONS,
  LANGUAGE_LABELS,
  getLocaleForLanguage,
} from '../src/i18n/translations';
import {
  evaluateAdminAuthorization,
  canAssignAdminRole,
  hasAdminPermission,
  sanitizeAdminText,
  isValidFirestoreDocId,
} from '../functions/src/adminHelpers';
import {
  isAdminRoutePath,
  normalizeAdminPath,
} from '../src/utils/adminRoutes';
import type { LanguageCode } from '../src/types/music';

function createMockStorage(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return store.size;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
    removeItem(key: string) {
      store.delete(key);
    },
    snapshot() {
      return Object.fromEntries(store.entries());
    },
  };
}

test('Profile & URL sanitization enforces safe HTTPS links and username constraints', () => {
  assert.equal(USERNAME_REGEX.test('kongo_sound.243'), true);
  assert.equal(USERNAME_REGEX.test('a'), false);
  assert.equal(USERNAME_REGEX.test('bad handle!'), false);

  assert.equal(sanitizeHttpsUrl('https://kongofy.music/artist', PROFILE_LIMITS.websiteMax), 'https://kongofy.music/artist');
  assert.equal(sanitizeHttpsUrl('   ', PROFILE_LIMITS.websiteMax), '');
  assert.throws(() => sanitizeHttpsUrl('javascript:alert(1)', PROFILE_LIMITS.websiteMax), /INVALID_URL/);
  assert.throws(() => sanitizeHttpsUrl('http://insecure.example.com', PROFILE_LIMITS.websiteMax), /INVALID_URL/);

  assert.equal(sanitizeCoverUrl('preset:kongo-emerald'), 'preset:kongo-emerald');
  assert.equal(sanitizeCoverUrl(''), 'preset:kongo-emerald');
  assert.throws(() => sanitizeCoverUrl('data:text/html,<script>'), /INVALID_URL/);

  assert.equal(sanitizeSocialValue('@kongo.artist'), 'kongo.artist');
  assert.throws(() => sanitizeSocialValue('javascript:void(0)'), /INVALID_URL/);
  assert.equal(buildSocialHref('instagram', '@fally'), 'https://instagram.com/fally');
  assert.equal(buildSocialHref('x', 'https://x.com/kongofy'), 'https://x.com/kongofy');
});

test('Multilingual dictionary covers Français, English, Lingala, Kikongo, Português, Español cleanly', () => {
  const requiredLanguages: LanguageCode[] = ['fr', 'en', 'ln', 'kg', 'pt', 'es'];

  for (const lang of requiredLanguages) {
    assert.ok(LANGUAGE_LABELS[lang]?.trim().length > 0, `Missing language label for ${lang}`);
    const dict = TRANSLATIONS[lang];
    assert.ok(dict, `Missing translation dictionary for ${lang}`);

    // Core navigation & auth
    assert.ok(dict.nav.home.trim().length > 0);
    assert.ok(dict.nav.explore.trim().length > 0);
    assert.ok(dict.nav.library.trim().length > 0);
    assert.ok(dict.nav.profile.trim().length > 0);
    assert.ok(dict.auth.signIn.trim().length > 0);
    assert.ok(dict.auth.signUp.trim().length > 0);

    // Settings sections & new controls
    assert.ok(dict.settings.sections.account.trim().length > 0);
    assert.ok(dict.settings.sections.preferences.trim().length > 0);
    assert.ok(dict.settings.sections.notifications.trim().length > 0);
    assert.ok(dict.settings.sections.privacy.trim().length > 0);
    assert.ok(dict.settings.sections.security.trim().length > 0);
    assert.ok(dict.settings.sections.subscription.trim().length > 0);
    assert.ok(dict.settings.sections.support.trim().length > 0);
    assert.ok(dict.settings.sections.accountActions.trim().length > 0);

    // All 7 notification categories + push
    assert.ok(dict.settings.rows.pushNotifications.trim().length > 0);
    assert.ok(dict.settings.rows.newReleases.trim().length > 0);
    assert.ok(dict.settings.rows.artistUpdates.trim().length > 0);
    assert.ok(dict.settings.rows.newAlbums.trim().length > 0);
    assert.ok(dict.settings.rows.playlistUpdates.trim().length > 0);
    assert.ok(dict.settings.rows.podcastUpdates.trim().length > 0);
    assert.ok(dict.settings.rows.announcements.trim().length > 0);
    assert.ok(dict.settings.rows.premiumUpdates.trim().length > 0);

    // Connected devices, storage management, account recovery, honest billing copy
    assert.ok(dict.settings.rows.storageManagement.trim().length > 0);
    assert.ok(dict.settings.rows.appPreferences.trim().length > 0);
    assert.ok(dict.settings.rows.accountRecovery.trim().length > 0);
    assert.ok(dict.settings.labels.disconnectAllOthers.trim().length > 0);
    assert.ok(dict.settings.labels.sendRecoveryEmail.trim().length > 0);
    assert.ok(dict.premium.noPaymentHistory.trim().length > 0);
    assert.ok(dict.premium.checkoutNotConnected.trim().length > 0);
    assert.ok(dict.premium.cancelConfirmBody.trim().length > 0);
  }

  // Distinct key TRANSLATIONS for core Kongo languages (fr, en, ln, kg)
  assert.notEqual(TRANSLATIONS.fr.settings.title, TRANSLATIONS.en.settings.title);
  assert.notEqual(TRANSLATIONS.fr.settings.title, TRANSLATIONS.ln.settings.title);
  assert.notEqual(TRANSLATIONS.fr.settings.title, TRANSLATIONS.kg.settings.title);
});

test('Storage metrics calculate usage and clear only non-essential cache keys', () => {
  const mock = createMockStorage({
    kongofy_language: 'ln',
    kongofy_device_session_id: 'sess-abc',
    kongofy_prefs_v1: '{"autoplayNext":true}',
    kongofy_recent_searches: '["fally","ferre"]',
    kongofy_temp_cache: 'cached-payload',
    unrelated_app_key: 'leave-untouched',
  });

  const before = calculateKongofyStorageUsage(mock);
  assert.equal(before.kongofyKeysCount, 5);
  assert.ok(before.kongofyBytes > 0);
  assert.equal(formatStorageBytes(0), '0 Ko');
  assert.equal(formatStorageBytes(512), '512 o');
  assert.equal(formatStorageBytes(2048), '2.0 Ko');

  const removedCount = clearNonEssentialKongofyCache(mock);
  assert.equal(removedCount, 2);

  const remaining = mock.snapshot();
  assert.equal(remaining.kongofy_language, 'ln');
  assert.equal(remaining.kongofy_device_session_id, 'sess-abc');
  assert.equal(remaining.kongofy_prefs_v1, '{"autoplayNext":true}');
  assert.equal(remaining.unrelated_app_key, 'leave-untouched');
  assert.equal(remaining.kongofy_recent_searches, undefined);
  assert.equal(remaining.kongofy_temp_cache, undefined);
});

test('Firestore & Storage security rules and blueprint enforce owner isolation and block client-side premium spoofing', () => {
  const root = process.cwd();
  const firestoreRules = fs.readFileSync(path.join(root, 'firestore.rules'), 'utf8');
  const storageRules = fs.readFileSync(path.join(root, 'storage.rules'), 'utf8');
  const blueprintRaw = fs.readFileSync(path.join(root, 'firebase-blueprint.json'), 'utf8');
  const blueprint = JSON.parse(blueprintRaw);

  // Blueprint includes the 6 new UserProfile fields
  const userProps = blueprint.entities.UserProfile.properties;
  for (const field of [
    'autoplayNext',
    'dataSaverMode',
    'explicitContentAllowed',
    'notifyNewAlbums',
    'notifyAnnouncements',
    'notifyPremiumUpdates',
  ]) {
    assert.ok(userProps[field], `Missing blueprint field ${field}`);
  }

  // Firestore rules enforce default deny, email verification, and prevent client self-upgrade to paid plan
  assert.match(firestoreRules, /allow read, write: if false;/);
  assert.match(firestoreRules, /incoming\(\)\.isPremium == false/);
  assert.match(firestoreRules, /incoming\(\)\.premiumPlan == 'free'/);
  assert.match(firestoreRules, /match \/users\/\{userId\}/);
  assert.match(firestoreRules, /match \/sessions\/\{sessionId\}/);
  assert.match(firestoreRules, /match \/libraryItems\/\{itemId\}/);
  assert.match(firestoreRules, /match \/supportReports\/\{reportId\}/);
  assert.match(firestoreRules, /match \/usernames\/\{usernameId\}/);

  // No client code simulates paid activation
  const premiumScreen = fs.readFileSync(path.join(root, 'src/screens/PremiumScreen.tsx'), 'utf8');
  assert.doesNotMatch(premiumScreen, /isPremium:\s*true/);

  // Storage rules enforce owner isolation, email verification, allowed filenames, MIME type & 5MB cap
  assert.match(storageRules, /request\.auth\.uid == userId/);
  assert.match(storageRules, /request\.auth\.token\.email_verified == true/);
  assert.match(storageRules, /fileName in \['avatar\.jpg', 'cover\.jpg'\]/);
  assert.match(storageRules, /5 \* 1024 \* 1024/);
  assert.match(storageRules, /image\/\(jpeg\|png\|webp\)/);

  // Messaging & Notifications schema + participant/owner isolation rules
  assert.ok(blueprint.entities.PublicProfile, 'Missing PublicProfile blueprint entity');
  assert.ok(blueprint.entities.Conversation, 'Missing Conversation blueprint entity');
  assert.ok(blueprint.entities.ChatMessage, 'Missing ChatMessage blueprint entity');
  assert.ok(blueprint.entities.UserNotification, 'Missing UserNotification blueprint entity');
  assert.ok(blueprint.entities.FcmDeviceToken, 'Missing FcmDeviceToken blueprint entity');
  assert.ok(
    blueprint.entities.SupportReport.properties.category.enum.includes('user_abuse'),
    'SupportReport.category missing user_abuse',
  );

  assert.match(firestoreRules, /match \/publicProfiles\/\{userId\}/);
  assert.match(firestoreRules, /match \/conversations\/\{conversationId\}/);
  assert.match(firestoreRules, /match \/messages\/\{messageId\}/);
  assert.match(firestoreRules, /match \/notifications\/\{notificationId\}/);
  assert.match(firestoreRules, /match \/fcmTokens\/\{tokenId\}/);
  assert.match(firestoreRules, /request\.auth\.uid in resource\.data\.participantIds/);
  assert.match(firestoreRules, /profileVisibility == 'public'/);
  assert.match(firestoreRules, /'user_abuse'/);
});

test('Messaging utilities enforce deterministic 1-to-1 conversation IDs, sanitization, typing freshness, and block checks', () => {
  assert.deepEqual(sortParticipantPair('userB', 'userA'), ['userA', 'userB']);
  assert.equal(buildConversationId('uid_z', 'uid_a'), buildConversationId('uid_a', 'uid_z'));
  assert.equal(buildConversationId('uid_z', 'uid_a'), 'dm_uid_a_uid_z');
  assert.throws(() => buildConversationId('sameUid', 'sameUid'), /INVALID_PARTICIPANT_PAIR/);

  assert.equal(sanitizeMessageText('  Mbote na yo!  '), 'Mbote na yo!');
  assert.equal(sanitizeMessageText('x'.repeat(MESSAGE_LIMITS.textMax + 250)).length, MESSAGE_LIMITS.textMax);
  assert.equal(sanitizePreviewText('Ligne 1\n\nLigne 2'), 'Ligne 1 Ligne 2');
  assert.equal(isValidMessageKind('track'), true);
  assert.equal(isValidMessageKind('artist'), true);
  assert.equal(isValidMessageKind('executable'), false);

  const now = 1_700_000_000_000;
  class MockFirestoreTimestamp {
    constructor(private readonly seconds: number) {}
    toMillis() {
      return this.seconds * 1000;
    }
  }
  assert.equal(toMillis(new MockFirestoreTimestamp(1_700_000_000)), 1_700_000_000_000);
  assert.equal(toMillis({ seconds: 1_700_000_000, nanoseconds: 500_000_000 }), 1_700_000_000_500);
  assert.equal(isTypingActive(true, now - 2000, now), true);
  assert.equal(isTypingActive(true, now - TYPING_FRESHNESS_MS - 1, now), false);
  assert.equal(isTypingActive(false, now - 500, now), false);

  const thread = {
    participantAId: 'alice',
    participantBId: 'bob',
    unreadCountA: 3,
    unreadCountB: 1,
    deletedForA: false,
    deletedForB: true,
  };
  assert.equal(getConversationUnreadForUser(thread, 'alice'), 3);
  assert.equal(getConversationUnreadForUser(thread, 'bob'), 0);
  assert.equal(getConversationUnreadForUser(thread, 'mallory'), 0);

  assert.equal(isUserBlocked(['@SpamUser', 'uid_999'], 'uid_999'), true);
  assert.equal(isUserBlocked(['@SpamUser'], 'uid_111', 'spamuser'), true);
  assert.equal(isUserBlocked(['@SpamUser'], 'uid_111', 'cleanuser'), false);
});

test('Notifications honor user preference flags and all 6 languages include Messaging & Notifications copy', () => {
  const prefs = {
    notifyNewReleases: false,
    notifyNewAlbums: true,
    notifyArtistUpdates: false,
    notifyPlaylists: true,
    notifyPodcasts: false,
    notifyAnnouncements: true,
    notifyPremiumUpdates: false,
  };
  assert.equal(isNotificationAllowedByPreferences('new_release', prefs), false);
  assert.equal(isNotificationAllowedByPreferences('new_album', prefs), true);
  assert.equal(isNotificationAllowedByPreferences('artist_update', prefs), false);
  assert.equal(isNotificationAllowedByPreferences('new_playlist', prefs), true);
  assert.equal(isNotificationAllowedByPreferences('new_episode', prefs), false);
  assert.equal(isNotificationAllowedByPreferences('official_announcement', prefs), true);
  assert.equal(isNotificationAllowedByPreferences('premium_update', prefs), false);
  assert.equal(isNotificationAllowedByPreferences('new_message', prefs), true);

  const requiredLanguages: LanguageCode[] = ['fr', 'en', 'ln', 'kg', 'pt', 'es'];
  for (const lang of requiredLanguages) {
    const dict = TRANSLATIONS[lang];
    assert.ok(dict.messages.title.trim().length > 0);
    assert.ok(dict.messages.searchUsersPlaceholder.trim().length > 0);
    assert.ok(dict.messages.typingIndicator.trim().length > 0);
    assert.ok(dict.messages.deleteConversation.trim().length > 0);
    assert.ok(dict.messages.blockUser.trim().length > 0);
    assert.ok(dict.messages.reportUser.trim().length > 0);

    assert.ok(dict.notifications.title.trim().length > 0);
    assert.ok(dict.notifications.musicTab.trim().length > 0);
    assert.ok(dict.notifications.socialTab.trim().length > 0);
    assert.ok(dict.notifications.podcastTab.trim().length > 0);
    assert.ok(dict.notifications.kongofyTab.trim().length > 0);
    assert.ok(dict.notifications.markAllRead.trim().length > 0);
    assert.ok(dict.notifications.enablePushAction.trim().length > 0);
    assert.ok(dict.notifications.missingVapidError.includes('VITE_FIREBASE_VAPID_KEY'));
    assert.ok(dict.notifications.iosInstallRequired.trim().length > 0);
    assert.ok(dict.notifications.tokenActiveLabel.trim().length > 0);
    assert.ok(dict.notifications.refreshTokenAction.trim().length > 0);
    assert.ok(dict.notifications.tokenFailedError.trim().length > 0);
  }
});

test('FCM push configuration, multi-device capability detection, and no-fake-token safeguards', () => {
  const root = process.cwd();
  const pushServiceSource = fs.readFileSync(
    path.join(root, 'src/services/messagingPushService.ts'),
    'utf8',
  );
  const pushCapabilitiesSource = fs.readFileSync(
    path.join(root, 'src/utils/pushCapabilities.ts'),
    'utf8',
  );
  const authContextSource = fs.readFileSync(path.join(root, 'src/context/AuthContext.tsx'), 'utf8');

  // Strict environment variable usage, zero hardcoded or synthetic tokens, logout cleanup present
  assert.match(pushCapabilitiesSource, /VITE_FIREBASE_VAPID_KEY/);
  assert.doesNotMatch(pushServiceSource, /web_consent_/);
  assert.doesNotMatch(pushServiceSource, /firebase-admin/);
  assert.match(authContextSource, /removeFcmDeviceToken/);

  assert.equal(getVapidKey(''), '');
  assert.equal(getVapidKey('  BTestPublicVapidKey123  '), 'BTestPublicVapidKey123');
  assert.equal(buildFcmTokenDocId('dev/abc:123'), 'dev_abc_123');

  assert.equal(
    detectPushPlatform(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15',
      5,
      'iPhone',
    ),
    'ios',
  );
  assert.equal(
    detectPushPlatform(
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36',
      5,
      'Linux aarch64',
    ),
    'android',
  );
  assert.equal(
    detectPushPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0, 'MacIntel'),
    'desktop',
  );

  // iPhone Safari tab (non-standalone) must not falsely promise push support
  const iosSafariTab = evaluateStaticPushSupport({
    platform: 'ios',
    isStandalonePwa: false,
    hasNotificationApi: false,
    hasServiceWorker: true,
    hasPushManager: false,
    fcmSdkSupported: false,
    vapidKey: 'BValidVapidKey',
  });
  assert.equal(iosSafariTab.iosRequiresInstall, true);
  assert.equal(iosSafariTab.browserSupported, false);
  assert.equal(iosSafariTab.readyForPush, false);

  // Installed iPhone PWA (iOS 16.4+) with VAPID configured is ready
  const iosStandalonePwa = evaluateStaticPushSupport({
    platform: 'ios',
    isStandalonePwa: true,
    hasNotificationApi: true,
    hasServiceWorker: true,
    hasPushManager: true,
    fcmSdkSupported: true,
    vapidKey: 'BValidVapidKey',
  });
  assert.equal(iosStandalonePwa.iosRequiresInstall, false);
  assert.equal(iosStandalonePwa.browserSupported, true);
  assert.equal(iosStandalonePwa.readyForPush, true);

  // Missing VAPID key disables push readiness even on desktop Chrome
  const missingVapidDesktop = evaluateStaticPushSupport({
    platform: 'desktop',
    isStandalonePwa: false,
    hasNotificationApi: true,
    hasServiceWorker: true,
    hasPushManager: true,
    fcmSdkSupported: true,
    vapidKey: '',
  });
  assert.equal(missingVapidDesktop.browserSupported, true);
  assert.equal(missingVapidDesktop.vapidConfigured, false);
  assert.equal(missingVapidDesktop.readyForPush, false);
});

test('Cloud Functions backend helpers enforce DB targeting, user preferences, blocklist, and invalid token cleanup', () => {
  const root = process.cwd();
  const appletConfig = JSON.parse(
    fs.readFileSync(path.join(root, 'firebase-applet-config.json'), 'utf8'),
  );
  assert.equal(KONGOFY_FIRESTORE_DB_ID, appletConfig.firestoreDatabaseId);

  const functionsIndex = fs.readFileSync(path.join(root, 'functions/src/index.ts'), 'utf8');
  assert.match(functionsIndex, /sendEachForMulticast/);
  assert.match(functionsIndex, /kongofyAdmin !== true/);
  assert.match(functionsIndex, /cleanupStaleFcmTokens/);

  assert.equal(isPreferenceEnabledForNotification('new_release', { notifyPush: false }), false);
  assert.equal(
    isPreferenceEnabledForNotification('new_release', { notifyPush: true, notifyNewReleases: true }),
    true,
  );
  assert.equal(
    isPreferenceEnabledForNotification('new_episode', { notifyPush: true, notifyPodcasts: false }),
    false,
  );

  assert.equal(isSenderBlockedByRecipient(['@BadActor', 'uid_bad'], 'uid_bad'), true);
  assert.equal(isSenderBlockedByRecipient(['uid_other'], 'uid_good'), false);

  const invalidIds = extractInvalidFcmTokenIds(
    [
      { docId: 'dev_valid', token: 'tok1' },
      { docId: 'dev_expired', token: 'tok2' },
      { docId: 'dev_malformed', token: 'tok3' },
      { docId: 'dev_transient', token: 'tok4' },
    ],
    [
      { success: true },
      { success: false, error: { code: 'messaging/registration-token-not-registered' } },
      { success: false, error: { code: 'messaging/invalid-registration-token' } },
      { success: false, error: { code: 'messaging/internal-error' } },
    ],
  );
  assert.deepEqual(invalidIds, ['dev_expired', 'dev_malformed']);

  const sanitized = sanitizePushPayload({
    title: '  Nouvelle sortie  ',
    body: '  Écoutez le titre  ',
    deepLinkScreen: 'javascript:alert(1)',
    deepLinkTargetId: 'track-7',
  });
  assert.equal(sanitized.title, 'Nouvelle sortie');
  assert.equal(sanitized.deepLinkScreen, 'home');
  assert.equal(sanitized.deepLinkTargetId, 'track-7');
});

test('Catalog integrity: all artist, album, playlist track references resolve and Explore genres match tracks', () => {
  const trackIds = new Set(TRACKS.map((t) => t.id));
  const artistIds = new Set(ARTISTS.map((a) => a.id));
  const albumIds = new Set(ALBUMS.map((a) => a.id));
  const playlistIds = new Set(PLAYLISTS.map((p) => p.id));

  for (let i = 1; i <= 20; i++) {
    assert.ok(trackIds.has(`track-${i}`), `Missing expected catalog track-${i}`);
  }

  for (const artist of ARTISTS) {
    for (const tId of artist.popularTrackIds) {
      assert.ok(trackIds.has(tId), `Artist ${artist.id} references missing track ${tId}`);
    }
    for (const alId of artist.albumIds) {
      assert.ok(albumIds.has(alId), `Artist ${artist.id} references missing album ${alId}`);
    }
    for (const plId of artist.playlistIds) {
      assert.ok(playlistIds.has(plId), `Artist ${artist.id} references missing playlist ${plId}`);
    }
  }

  for (const album of ALBUMS) {
    assert.ok(artistIds.has(album.artistId), `Album ${album.id} references missing artist ${album.artistId}`);
    for (const tId of album.trackIds) {
      assert.ok(trackIds.has(tId), `Album ${album.id} references missing track ${tId}`);
    }
  }

  for (const playlist of PLAYLISTS) {
    for (const tId of playlist.trackIds) {
      assert.ok(trackIds.has(tId), `Playlist ${playlist.id} references missing track ${tId}`);
    }
  }

  for (const category of EXPLORE_GENRES) {
    const matchedTracks = TRACKS.filter((t) => matchesExploreCategory(t.genre, category));
    assert.ok(matchedTracks.length >= 1, `Explore category "${category}" matched zero tracks`);
  }
});

test('6-language V1.0 localization covers auth/player keys, locale tags, and consistent v1.0 version strings', () => {
  const root = process.cwd();
  const requiredLanguages: LanguageCode[] = ['fr', 'en', 'ln', 'kg', 'pt', 'es'];

  assert.equal(getLocaleForLanguage('fr'), 'fr-FR');
  assert.equal(getLocaleForLanguage('en'), 'en-US');
  assert.equal(getLocaleForLanguage('ln'), 'ln-CD');
  assert.equal(getLocaleForLanguage('kg'), 'kg-CD');
  assert.equal(getLocaleForLanguage('pt'), 'pt-PT');
  assert.equal(getLocaleForLanguage('es'), 'es-ES');

  for (const lang of requiredLanguages) {
    const dict = TRANSLATIONS[lang];
    assert.ok(dict.auth.loginTab.trim().length > 0, `Missing auth.loginTab for ${lang}`);
    assert.ok(dict.auth.registerTab.trim().length > 0, `Missing auth.registerTab for ${lang}`);
    assert.ok(dict.auth.rememberMe.trim().length > 0, `Missing auth.rememberMe for ${lang}`);
    assert.ok(dict.auth.confirmPasswordLabel.trim().length > 0, `Missing auth.confirmPasswordLabel for ${lang}`);
    assert.ok(dict.auth.termsAcceptLabel.trim().length > 0, `Missing auth.termsAcceptLabel for ${lang}`);
    assert.ok(dict.auth.launchReadyTitle.trim().length > 0, `Missing auth.launchReadyTitle for ${lang}`);
    assert.ok(dict.auth.launchReadySubtitle.trim().length > 0, `Missing auth.launchReadySubtitle for ${lang}`);

    assert.ok(dict.player.audioInterrupted.trim().length > 0, `Missing player.audioInterrupted for ${lang}`);
    assert.ok(dict.player.audioError.trim().length > 0, `Missing player.audioError for ${lang}`);
    assert.ok(dict.player.audioRetry.trim().length > 0, `Missing player.audioRetry for ${lang}`);
  }

  const settingsScreen = fs.readFileSync(path.join(root, 'src/screens/SettingsScreen.tsx'), 'utf8');
  const settingsPanels = fs.readFileSync(
    path.join(root, 'src/components/settings/SettingsDetailPanels.tsx'),
    'utf8',
  );
  assert.match(settingsScreen, /\bv1\.0\b/);
  assert.doesNotMatch(settingsScreen, /\bv2\.4\b/);
  assert.match(settingsPanels, /Version 1\.0\.0/);
  assert.doesNotMatch(settingsPanels, /Version 2\.4\.0/);
});

test('Audio engine interruption resilience and OS Media Session bindings are wired cleanly', () => {
  const root = process.cwd();
  const audioEngine = fs.readFileSync(path.join(root, 'src/audio/kongofyAudioEngine.ts'), 'utf8');
  const playerContext = fs.readFileSync(path.join(root, 'src/context/PlayerContext.tsx'), 'utf8');
  const miniPlayer = fs.readFileSync(path.join(root, 'src/components/MiniPlayer.tsx'), 'utf8');
  const fullPlayer = fs.readFileSync(path.join(root, 'src/components/FullScreenPlayer.tsx'), 'utf8');

  assert.match(audioEngine, /onstatechange/);
  assert.match(audioEngine, /visibilitychange/);
  assert.match(audioEngine, /async retry\(/);
  assert.match(playerContext, /mediaSession/);
  assert.match(playerContext, /new MediaMetadata/);
  assert.match(playerContext, /setActionHandler/);
  assert.match(playerContext, /setPositionState/);
  assert.match(miniPlayer, /retryAudio/);
  assert.match(fullPlayer, /retryAudio/);
});

test('Server-side payment webhook enforces HMAC-SHA256 verification, replay window, and payload constraints', () => {
  const root = process.cwd();
  const functionsIndex = fs.readFileSync(path.join(root, 'functions/src/index.ts'), 'utf8');
  assert.match(functionsIndex, /export const handlePremiumPaymentWebhook/);
  assert.match(functionsIndex, /KONGOFY_BILLING_WEBHOOK_SECRET/);
  assert.match(functionsIndex, /verifyHmacSha256Signature/);

  const envExample = fs.readFileSync(path.join(root, '.env.example'), 'utf8');
  assert.match(envExample, /KONGOFY_BILLING_WEBHOOK_SECRET/);
  assert.doesNotMatch(envExample, /VITE_KONGOFY_BILLING_WEBHOOK_SECRET/);

  const secret = 'kongo_test_billing_secret_2026_secure';
  const nowMs = 1_765_000_000_000;
  const freshTs = Math.floor(nowMs / 1000) - 30;
  const expiredTs = Math.floor(nowMs / 1000) - 600;
  const payloadObj = {
    eventId: 'evt_stripe_123456',
    uid: 'user_abc123',
    plan: 'solo',
    provider: 'stripe',
    amountCents: 499,
    currency: 'USD',
    status: 'succeeded',
  };
  const rawBody = JSON.stringify(payloadObj);
  const validSig = computeWebhookSignature(rawBody, freshTs, secret);

  assert.equal(isWebhookTimestampFresh(String(freshTs), nowMs), true);
  assert.equal(isWebhookTimestampFresh(String(expiredTs), nowMs), false);
  assert.equal(isWebhookTimestampFresh('not-a-number', nowMs), false);

  assert.equal(verifyHmacSha256Signature(rawBody, String(freshTs), validSig, secret), true);
  assert.equal(verifyHmacSha256Signature(rawBody, String(freshTs), 'sha256=deadbeef', secret), false);
  assert.equal(verifyHmacSha256Signature(`${rawBody} `, String(freshTs), validSig, secret), false);
  assert.equal(verifyHmacSha256Signature(rawBody, String(freshTs), validSig, 'short'), false);
  assert.equal(verifyHmacSha256Signature(rawBody, String(freshTs), validSig, undefined), false);

  const validParsed = validatePaymentWebhookPayload(payloadObj);
  assert.equal(validParsed.ok, true);
  assert.equal(validatePaymentWebhookPayload({ ...payloadObj, plan: 'enterprise' }).ok, false);
  assert.equal(validatePaymentWebhookPayload({ ...payloadObj, provider: 'fake_pay' }).ok, false);
  assert.equal(validatePaymentWebhookPayload({ ...payloadObj, uid: 'x' }).ok, false);
  assert.equal(validatePaymentWebhookPayload({ ...payloadObj, amountCents: 0 }).ok, false);
  assert.equal(validatePaymentWebhookPayload({ ...payloadObj, currency: 'BTC' }).ok, false);
});

test('Kongofy Admin RBAC enforces server claims, email verification, token revocation, and prevents self-demotion', () => {
  const validInput = {
    uid: 'admin_uid_001',
    emailVerified: true,
    disabled: false,
    tokenClaims: { kongofyAdmin: true, adminRole: 'super_admin' },
    userRecordClaims: { kongofyAdmin: true, adminRole: 'super_admin' },
    adminDocActive: true,
    adminDocRole: 'super_admin',
    tokenAuthTimeSeconds: 1_765_000_000,
    tokensValidAfterTimeMs: 1_764_999_000_000,
  };

  const validRes = evaluateAdminAuthorization(validInput);
  assert.equal(validRes.ok, true);
  if (validRes.ok) {
    assert.equal(validRes.role, 'super_admin');
    assert.equal(validRes.uid, 'admin_uid_001');
  }

  // Plain Google sign-in without server custom claim must be rejected
  assert.deepEqual(
    evaluateAdminAuthorization({ ...validInput, tokenClaims: {} }),
    { ok: false, reason: 'MISSING_TOKEN_ADMIN_CLAIM' },
  );
  assert.deepEqual(
    evaluateAdminAuthorization({ ...validInput, userRecordClaims: { kongofyAdmin: false } }),
    { ok: false, reason: 'REVOKED_OR_MISSING_SERVER_CLAIM' },
  );
  assert.deepEqual(
    evaluateAdminAuthorization({ ...validInput, emailVerified: false }),
    { ok: false, reason: 'EMAIL_NOT_VERIFIED' },
  );
  assert.deepEqual(
    evaluateAdminAuthorization({ ...validInput, disabled: true }),
    { ok: false, reason: 'ACCOUNT_DISABLED' },
  );
  assert.deepEqual(
    evaluateAdminAuthorization({ ...validInput, adminDocActive: false }),
    { ok: false, reason: 'ADMIN_RECORD_INACTIVE_OR_MISSING' },
  );
  assert.deepEqual(
    evaluateAdminAuthorization({
      ...validInput,
      tokenAuthTimeSeconds: 1_764_000_000,
      tokensValidAfterTimeMs: 1_765_000_000_000,
    }),
    { ok: false, reason: 'TOKEN_REVOKED' },
  );
  assert.deepEqual(
    evaluateAdminAuthorization({
      ...validInput,
      userRecordClaims: { kongofyAdmin: true, adminRole: 'hacker_role' },
      adminDocRole: 'hacker_role',
    }),
    { ok: false, reason: 'INVALID_ADMIN_ROLE' },
  );

  // Role permissions & role assignment guardrails
  assert.equal(hasAdminPermission('super_admin', 'manage_admins'), true);
  assert.equal(hasAdminPermission('admin', 'manage_admins'), false);
  assert.equal(hasAdminPermission('finance', 'payouts'), true);
  assert.equal(hasAdminPermission('finance', 'reports'), false);
  assert.equal(hasAdminPermission('moderator', 'reports'), true);
  assert.equal(hasAdminPermission('content', 'releases'), true);

  assert.equal(
    canAssignAdminRole({
      actorUid: 'super_1',
      actorRole: 'super_admin',
      targetUid: 'mod_1',
      nextActive: true,
      nextRole: 'moderator',
    }).ok,
    true,
  );
  assert.deepEqual(
    canAssignAdminRole({
      actorUid: 'admin_1',
      actorRole: 'admin',
      targetUid: 'mod_1',
      nextActive: true,
      nextRole: 'moderator',
    }),
    { ok: false, reason: 'ONLY_SUPER_ADMIN_MAY_MANAGE_ROLES' },
  );
  assert.deepEqual(
    canAssignAdminRole({
      actorUid: 'super_1',
      actorRole: 'super_admin',
      targetUid: 'super_1',
      nextActive: false,
      nextRole: 'super_admin',
    }),
    { ok: false, reason: 'CANNOT_SELF_DEMOTE_OR_REVOKE' },
  );

  assert.equal(sanitizeAdminText('  Note\x00avec\ncontrôle  ', 12), 'Note avec co');
  assert.equal(isValidFirestoreDocId('valid_doc-123'), true);
  assert.equal(isValidFirestoreDocId('../escape'), false);
});

test('Kongofy Admin routes, security rules, audit logging, and iKeePay preservation hold end-to-end', () => {
  const root = process.cwd();

  assert.equal(isAdminRoutePath('/admin'), true);
  assert.equal(isAdminRoutePath('/admin/auth'), true);
  assert.equal(isAdminRoutePath('/admin/users'), true);
  assert.equal(isAdminRoutePath('/explore'), false);
  assert.equal(normalizeAdminPath('/admin/'), '/admin');
  assert.equal(normalizeAdminPath('/admin/auth'), '/admin/auth');
  assert.equal(normalizeAdminPath('/admin/users'), '/admin/users');
  assert.equal(normalizeAdminPath('/admin/artists'), '/admin/artists');
  assert.equal(normalizeAdminPath('/admin/payments'), '/admin/payments');
  assert.equal(normalizeAdminPath('/admin/settings'), '/admin/settings');
  assert.equal(normalizeAdminPath('/admin/unknown-subroute'), '/admin');

  const firestoreRules = fs.readFileSync(path.join(root, 'firestore.rules'), 'utf8');
  assert.match(firestoreRules, /function isKongofyAdmin\(\)/);
  assert.match(firestoreRules, /match \/adminAccounts\/\{adminId\}/);
  assert.match(firestoreRules, /match \/adminAuditLogs\/\{logId\}/);
  assert.match(firestoreRules, /match \/payoutRequests\/\{requestId\}/);
  assert.match(firestoreRules, /match \/badgeVerifications\/\{requestId\}/);
  assert.match(firestoreRules, /match \/adminReportReviews\/\{reportId\}/);
  assert.match(firestoreRules, /match \/adminSettings\/\{settingId\}/);

  const functionsIndex = fs.readFileSync(path.join(root, 'functions/src/index.ts'), 'utf8');
  assert.match(functionsIndex, /export const verifyAdminSession/);
  assert.match(functionsIndex, /export const getAdminDashboardOverview/);
  assert.match(functionsIndex, /export const adminManageUser/);
  assert.match(functionsIndex, /export const adminManageAdminAccount/);
  assert.match(functionsIndex, /writeAdminAuditLog/);
  // Confirm iKeePay webhook stays intact
  assert.match(functionsIndex, /export const handlePremiumPaymentWebhook/);

  const adminPortalSrc = fs.readFileSync(path.join(root, 'src/screens/admin/AdminPortal.tsx'), 'utf8');
  const adminServiceSrc = fs.readFileSync(path.join(root, 'src/services/adminService.ts'), 'utf8');
  const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');

  assert.match(appSrc, /isAdminRoutePath/);
  assert.match(appSrc, /<AdminPortal/);
  assert.match(adminServiceSrc, /getIdTokenResult\(true\)/);
  assert.match(adminServiceSrc, /verifyAdminSession/);
  assert.doesNotMatch(adminPortalSrc, /isAdmin\s*=\s*true/);
  assert.doesNotMatch(adminServiceSrc, /isAdmin\s*=\s*true/);
});


