export const KONGOFY_FIRESTORE_DB_ID = 'ai-studio-8605d1ba-3bd8-4b61-b503-29ef0cda1559';

export const INVALID_FCM_ERROR_CODES = new Set<string>([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
  'messaging/mismatched-credential',
]);

export interface UserNotificationPrefsSnapshot {
  notifyPush?: boolean;
  notifyNewReleases?: boolean;
  notifyNewAlbums?: boolean;
  notifyArtistUpdates?: boolean;
  notifyPlaylists?: boolean;
  notifyPodcasts?: boolean;
  notifyAnnouncements?: boolean;
  notifyPremiumUpdates?: boolean;
  blockedUsers?: string[];
}

export interface StoredFcmTokenRecord {
  docId: string;
  token: string;
  enabled?: boolean;
}

export interface FcmSendResponseItem {
  success: boolean;
  error?: { code?: string };
}

export function isPreferenceEnabledForNotification(
  subType: string,
  prefs: UserNotificationPrefsSnapshot | null | undefined,
): boolean {
  if (!prefs) return false;
  if (prefs.notifyPush !== true) return false;

  switch (subType) {
    case 'new_release':
      return prefs.notifyNewReleases ?? true;
    case 'new_album':
      return prefs.notifyNewAlbums ?? true;
    case 'artist_update':
      return prefs.notifyArtistUpdates ?? true;
    case 'new_playlist':
      return prefs.notifyPlaylists ?? true;
    case 'new_episode':
    case 'podcast_announcement':
      return prefs.notifyPodcasts ?? false;
    case 'official_announcement':
    case 'platform_update':
      return prefs.notifyAnnouncements ?? true;
    case 'premium_update':
      return prefs.notifyPremiumUpdates ?? true;
    case 'new_message':
    case 'new_follower':
    case 'profile_interaction':
      return true;
    default:
      return false;
  }
}

export function isSenderBlockedByRecipient(
  blockedUsers: string[] | undefined,
  senderUid: string,
): boolean {
  if (!Array.isArray(blockedUsers) || !senderUid) return false;
  const target = senderUid.trim().toLowerCase();
  return blockedUsers.some((entry) => entry.trim().replace(/^@+/, '').toLowerCase() === target);
}

export function extractInvalidFcmTokenIds(
  records: StoredFcmTokenRecord[],
  responses: FcmSendResponseItem[],
): string[] {
  const invalidDocIds: string[] = [];
  for (let i = 0; i < records.length; i += 1) {
    const resp = responses[i];
    const code = resp?.error?.code;
    if (resp && !resp.success && code && INVALID_FCM_ERROR_CODES.has(code)) {
      invalidDocIds.push(records[i].docId);
    }
  }
  return invalidDocIds;
}

export function sanitizePushPayload(input: {
  title?: unknown;
  body?: unknown;
  deepLinkScreen?: unknown;
  deepLinkTargetId?: unknown;
}): {
  title: string;
  body: string;
  deepLinkScreen: string;
  deepLinkTargetId: string;
} {
  const title =
    typeof input.title === 'string' && input.title.trim()
      ? input.title.trim().slice(0, 120)
      : 'Kongofy Music';
  const body =
    typeof input.body === 'string' && input.body.trim()
      ? input.body.trim().slice(0, 300)
      : 'Feel the Kongo Sound';
  const allowedScreens = new Set([
    'home',
    'explore',
    'library',
    'profile',
    'artist',
    'album',
    'playlist',
    'track',
    'podcast',
    'messages',
    'premium',
    'settings',
  ]);
  const rawScreen =
    typeof input.deepLinkScreen === 'string' ? input.deepLinkScreen.trim() : 'home';
  const deepLinkScreen = allowedScreens.has(rawScreen) ? rawScreen : 'home';
  const deepLinkTargetId =
    typeof input.deepLinkTargetId === 'string'
      ? input.deepLinkTargetId.trim().slice(0, 128)
      : '';

  return { title, body, deepLinkScreen, deepLinkTargetId };
}
