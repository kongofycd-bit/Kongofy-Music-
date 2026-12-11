import {
  ConversationThread,
  MessageKind,
  NotificationSubType,
  UserProfile,
} from '../types/music';

export const MESSAGE_LIMITS = {
  textMax: 1000,
  previewMax: 300,
  sharedTitleMax: 140,
  sharedSubtitleMax: 180,
} as const;

export const TYPING_FRESHNESS_MS = 8000;

export function sortParticipantPair(uid1: string, uid2: string): [string, string] {
  const a = uid1.trim();
  const b = uid2.trim();
  if (!a || !b || a === b) {
    throw new Error('INVALID_PARTICIPANT_PAIR');
  }
  return a < b ? [a, b] : [b, a];
}

export function buildConversationId(uid1: string, uid2: string): string {
  const [a, b] = sortParticipantPair(uid1, uid2);
  return `dm_${a}_${b}`.slice(0, 128);
}

export function sanitizeMessageText(raw: string): string {
  return raw.trim().slice(0, MESSAGE_LIMITS.textMax);
}

export function sanitizePreviewText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MESSAGE_LIMITS.previewMax);
}

export function isValidMessageKind(kind: string): kind is MessageKind {
  return (
    kind === 'text' ||
    kind === 'track' ||
    kind === 'album' ||
    kind === 'playlist' ||
    kind === 'artist'
  );
}

export function toMillis(raw: unknown): number {
  if (!raw) return 0;
  if (typeof raw === 'number') return raw;
  if (raw instanceof Date) return raw.getTime();
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof raw === 'object' && raw !== null) {
    if ('toMillis' in raw) {
      const ts = raw as { toMillis?: () => number };
      if (typeof ts.toMillis === 'function') return ts.toMillis();
    }
    if ('seconds' in raw && typeof (raw as { seconds?: unknown }).seconds === 'number') {
      const { seconds, nanoseconds = 0 } = raw as { seconds: number; nanoseconds?: number };
      return seconds * 1000 + Math.floor(nanoseconds / 1_000_000);
    }
  }
  return 0;
}

export function isTypingActive(
  typingFlag: boolean | undefined,
  typingUpdatedAt: unknown,
  nowMs: number = Date.now(),
): boolean {
  if (!typingFlag) return false;
  const updatedMs = toMillis(typingUpdatedAt);
  if (!updatedMs) return false;
  return nowMs - updatedMs <= TYPING_FRESHNESS_MS;
}

export function getConversationUnreadForUser(
  thread: Pick<
    ConversationThread,
    'participantAId' | 'participantBId' | 'unreadCountA' | 'unreadCountB' | 'deletedForA' | 'deletedForB'
  >,
  uid: string,
): number {
  if (thread.participantAId === uid) {
    return thread.deletedForA ? 0 : Math.max(0, thread.unreadCountA || 0);
  }
  if (thread.participantBId === uid) {
    return thread.deletedForB ? 0 : Math.max(0, thread.unreadCountB || 0);
  }
  return 0;
}

export function isConversationDeletedForUser(
  thread: Pick<
    ConversationThread,
    'participantAId' | 'participantBId' | 'deletedForA' | 'deletedForB'
  >,
  uid: string,
): boolean {
  if (thread.participantAId === uid) return Boolean(thread.deletedForA);
  if (thread.participantBId === uid) return Boolean(thread.deletedForB);
  return true;
}

export function getOtherParticipantInfo(
  thread: Pick<
    ConversationThread,
    | 'participantAId'
    | 'participantBId'
    | 'participantAName'
    | 'participantBName'
    | 'participantAPhoto'
    | 'participantBPhoto'
    | 'typingA'
    | 'typingB'
    | 'typingUpdatedAtA'
    | 'typingUpdatedAtB'
  >,
  currentUid: string,
  nowMs: number = Date.now(),
) {
  const isUserA = thread.participantAId === currentUid;
  return {
    uid: isUserA ? thread.participantBId : thread.participantAId,
    displayName: isUserA ? thread.participantBName : thread.participantAName,
    photoURL: isUserA ? thread.participantBPhoto || '' : thread.participantAPhoto || '',
    isOtherTyping: isUserA
      ? isTypingActive(thread.typingB, thread.typingUpdatedAtB, nowMs)
      : isTypingActive(thread.typingA, thread.typingUpdatedAtA, nowMs),
  };
}

export function isNotificationAllowedByPreferences(
  subType: NotificationSubType,
  profile: Partial<
    Pick<
      UserProfile,
      | 'notifyNewReleases'
      | 'notifyNewAlbums'
      | 'notifyArtistUpdates'
      | 'notifyPlaylists'
      | 'notifyPodcasts'
      | 'notifyAnnouncements'
      | 'notifyPremiumUpdates'
    >
  > | null,
): boolean {
  if (!profile) return true;
  switch (subType) {
    case 'new_release':
      return profile.notifyNewReleases ?? true;
    case 'new_album':
      return profile.notifyNewAlbums ?? true;
    case 'artist_update':
      return profile.notifyArtistUpdates ?? true;
    case 'new_playlist':
      return profile.notifyPlaylists ?? true;
    case 'new_episode':
    case 'podcast_announcement':
      return profile.notifyPodcasts ?? false;
    case 'official_announcement':
    case 'platform_update':
      return profile.notifyAnnouncements ?? true;
    case 'premium_update':
      return profile.notifyPremiumUpdates ?? true;
    case 'new_message':
    case 'new_follower':
    case 'profile_interaction':
      return true;
  }
}

export function isUserBlocked(
  blockedUsers: string[] | undefined,
  otherUid: string,
  otherUsername?: string,
): boolean {
  if (!Array.isArray(blockedUsers) || blockedUsers.length === 0) return false;
  const normalizedSet = new Set(
    blockedUsers.map((entry) => entry.trim().replace(/^@+/, '').toLowerCase()).filter(Boolean),
  );
  if (normalizedSet.has(otherUid.toLowerCase())) return true;
  if (otherUsername) {
    const cleanHandle = otherUsername.trim().replace(/^@+/, '').toLowerCase();
    if (cleanHandle && normalizedSet.has(cleanHandle)) return true;
  }
  return false;
}
