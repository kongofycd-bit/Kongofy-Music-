export type LanguageCode = 'fr' | 'en' | 'ln' | 'kg' | 'pt' | 'es';

export type AccountType = 'listener' | 'artist' | 'creator' | 'business';

export type PremiumPlanId = 'free' | 'solo' | 'duo' | 'family' | 'studio';

export type TabRoute = 'home' | 'explore' | 'search' | 'library' | 'profile';

export type RepeatMode = 'off' | 'all' | 'one';

export type GrooveStyle =
  | 'rumba'
  | 'sebene'
  | 'afropop'
  | 'acoustic'
  | 'ndombolo'
  | 'gospel'
  | 'podcast';

export interface ArtworkTheme {
  imageUrl?: string;
  gradientFrom: string;
  gradientTo: string;
  accentColor: string;
  pattern: 'waves' | 'vinyl' | 'geometric' | 'horizon' | 'kongo' | 'pulse';
  monogram: string;
}

export interface LyricLine {
  time: number;
  text: string;
  translation?: string;
}

export interface AudioProfile {
  bpm: number;
  rootMidi: number;
  scale: 'major' | 'minor' | 'pentatonic' | 'dorian';
  groove: GrooveStyle;
}

export interface Track {
  id: string;
  title: string;
  artistId: string;
  artistName: string;
  albumId: string;
  albumTitle: string;
  duration: number; // seconds
  genre: string;
  releaseYear: number;
  isNew?: boolean;
  isPopular?: boolean;
  isExplicit?: boolean;
  playsLabel: string;
  artwork: ArtworkTheme;
  audioProfile: AudioProfile;
  lyrics: LyricLine[];
}

export interface Album {
  id: string;
  title: string;
  artistId: string;
  artistName: string;
  releaseYear: number;
  genre: string;
  type: 'album' | 'single' | 'ep';
  trackIds: string[];
  artwork: ArtworkTheme;
  description: string;
}

export interface Artist {
  id: string;
  name: string;
  verified: boolean;
  isEmerging?: boolean;
  location: string;
  genre: string;
  followers: number;
  monthlyListeners: number;
  bio: string;
  artwork: ArtworkTheme;
  popularTrackIds: string[];
  albumIds: string[];
  playlistIds: string[];
}

export interface Playlist {
  id: string;
  title: string;
  subtitle: string;
  curator: string;
  trackIds: string[];
  artwork: ArtworkTheme;
  isCustom?: boolean;
}

export interface PodcastEpisode {
  id: string;
  podcastId: string;
  podcastTitle: string;
  title: string;
  host: string;
  category: string;
  description: string;
  duration: number;
  publishedDate: string;
  artwork: ArtworkTheme;
  audioProfile: AudioProfile;
}

export interface PodcastShow {
  id: string;
  title: string;
  host: string;
  category: string;
  description: string;
  artwork: ArtworkTheme;
  episodeIds: string[];
}

export interface NewsArticle {
  id: string;
  title: string;
  category: string;
  publishedAt: string;
  readTime: string;
  summary: string;
  body: string[];
  artwork: ArtworkTheme;
}

export type ProfileVisibility = 'public' | 'private';

export type AppearanceTheme = 'oled' | 'emerald' | 'midnight';

export type AudioQuality = 'standard' | 'high' | 'lossless';

export type PaymentMethodType =
  | 'none'
  | 'mobile_money_mpesa'
  | 'mobile_money_orange'
  | 'mobile_money_airtel'
  | 'card';

export type SupportReportCategory =
  | 'playback'
  | 'account'
  | 'billing'
  | 'content'
  | 'user_abuse'
  | 'other';

export interface DeviceSession {
  sessionId: string;
  deviceLabel: string;
  deviceType: 'mobile' | 'tablet' | 'desktop';
  providerId: string;
  lastActiveAt?: unknown;
  createdAt?: unknown;
  isCurrent?: boolean;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  username?: string;
  email: string;
  photoURL?: string;
  coverURL?: string;
  accountType: AccountType;
  language: LanguageCode;
  appearanceTheme?: AppearanceTheme;
  darkMode?: boolean;
  audioQuality?: AudioQuality;
  isPremium: boolean;
  premiumPlan: PremiumPlanId;
  paymentMethod?: PaymentMethodType;
  bio?: string;
  location?: string;
  website?: string;
  socialInstagram?: string;
  socialX?: string;
  socialYoutube?: string;
  socialTiktok?: string;
  profileVisibility?: ProfileVisibility;
  playlistsPublic?: boolean;
  showListeningActivity?: boolean;
  autoplayNext?: boolean;
  dataSaverMode?: boolean;
  explicitContentAllowed?: boolean;
  blockedUsers?: string[];
  notifyPush?: boolean;
  notifyNewReleases?: boolean;
  notifyArtistUpdates?: boolean;
  notifyNewAlbums?: boolean;
  notifyPlaylists?: boolean;
  notifyPodcasts?: boolean;
  notifyAnnouncements?: boolean;
  notifyPremiumUpdates?: boolean;
  twoFactorEmailGuard?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LibraryState {
  favoriteTrackIds: string[];
  savedAlbumIds: string[];
  savedPlaylistIds: string[];
  downloadedTrackIds: string[];
  followedArtistIds: string[];
  recentTrackIds: string[];
  savedPodcastIds: string[];
  customPlaylists: Playlist[];
}

export interface PublicProfile {
  uid: string;
  displayName: string;
  displayNameLower: string;
  username?: string;
  usernameLower?: string;
  photoURL?: string;
  accountType: AccountType;
  profileVisibility: ProfileVisibility;
  isOnline: boolean;
  lastSeenAt?: unknown;
  updatedAt?: unknown;
}

export type MessageKind = 'text' | 'track' | 'album' | 'playlist' | 'artist';

export interface ConversationThread {
  conversationId: string;
  participantIds: string[];
  participantAId: string;
  participantBId: string;
  participantAName: string;
  participantBName: string;
  participantAPhoto?: string;
  participantBPhoto?: string;
  unreadCountA: number;
  unreadCountB: number;
  typingA: boolean;
  typingB: boolean;
  typingUpdatedAtA?: unknown;
  typingUpdatedAtB?: unknown;
  lastReadAtA?: unknown;
  lastReadAtB?: unknown;
  deletedForA: boolean;
  deletedForB: boolean;
  clearedAtA?: unknown;
  clearedAtB?: unknown;
  lastMessageText: string;
  lastMessageType: MessageKind;
  lastMessageSenderId: string;
  lastMessageAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatMessage {
  messageId: string;
  conversationId: string;
  senderId: string;
  recipientId: string;
  kind: MessageKind;
  text: string;
  sharedItemId?: string;
  sharedTitle?: string;
  sharedSubtitle?: string;
  readByRecipient: boolean;
  readAt?: unknown;
  createdAt?: unknown;
}

export type NotificationCategory = 'music' | 'social' | 'podcast' | 'kongofy';

export type NotificationSubType =
  | 'new_release'
  | 'new_album'
  | 'artist_update'
  | 'new_playlist'
  | 'new_message'
  | 'new_follower'
  | 'profile_interaction'
  | 'new_episode'
  | 'podcast_announcement'
  | 'official_announcement'
  | 'platform_update'
  | 'premium_update';

export type DeepLinkScreen =
  | 'home'
  | 'explore'
  | 'library'
  | 'profile'
  | 'artist'
  | 'album'
  | 'playlist'
  | 'track'
  | 'podcast'
  | 'messages'
  | 'premium'
  | 'settings';

export interface UserNotification {
  ownerId: string;
  notificationId: string;
  category: NotificationCategory;
  subType: NotificationSubType;
  title: string;
  body: string;
  read: boolean;
  deepLinkScreen: DeepLinkScreen;
  deepLinkTargetId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FcmDeviceToken {
  ownerId: string;
  tokenId: string;
  token: string;
  deviceLabel: string;
  deviceType: 'mobile' | 'tablet' | 'desktop';
  permission: 'granted' | 'default' | 'denied';
  enabled: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}
