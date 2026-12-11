import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  EmailAuthProvider,
  User,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  verifyBeforeUpdateEmail,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  OperationType,
  appleProvider,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isFirestoreOfflineError,
  storage,
} from '../firebase/config';
import { kongofyAudioEngine } from '../audio/kongofyAudioEngine';
import { removeFcmDeviceToken } from '../services/messagingPushService';
import { TRANSLATIONS, TranslationDictionary } from '../i18n/translations';
import {
  AccountType,
  AppearanceTheme,
  AudioQuality,
  DeviceSession,
  LanguageCode,
  PaymentMethodType,
  PremiumPlanId,
  ProfileVisibility,
  SupportReportCategory,
  UserProfile,
} from '../types/music';
import {
  PROFILE_LIMITS,
  USERNAME_REGEX,
  sanitizeCoverUrl,
  sanitizeHttpsUrl,
  sanitizeSocialValue,
} from '../utils/profileValidation';

export interface ProfileUpdatePayload {
  displayName?: string;
  username?: string;
  photoURL?: string;
  coverURL?: string;
  accountType?: AccountType;
  language?: LanguageCode;
  appearanceTheme?: AppearanceTheme;
  darkMode?: boolean;
  audioQuality?: AudioQuality;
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
  blockedUsers?: string[];
  autoplayNext?: boolean;
  dataSaverMode?: boolean;
  explicitContentAllowed?: boolean;
  notifyPush?: boolean;
  notifyNewReleases?: boolean;
  notifyArtistUpdates?: boolean;
  notifyNewAlbums?: boolean;
  notifyPlaylists?: boolean;
  notifyPodcasts?: boolean;
  notifyAnnouncements?: boolean;
  notifyPremiumUpdates?: boolean;
  twoFactorEmailGuard?: boolean;
}

export interface UsernameCheckResult {
  available: boolean;
  reason?: 'invalid' | 'taken' | 'error';
}

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserProfile | null;
  language: LanguageCode;
  appearanceTheme: AppearanceTheme;
  darkMode: boolean;
  audioQuality: AudioQuality;
  autoplayNext: boolean;
  dataSaverMode: boolean;
  explicitContentAllowed: boolean;
  t: TranslationDictionary;
  authError: string | null;
  authMessage: string | null;
  isLoadingAuth: boolean;
  profileLoading: boolean;
  profileError: string | null;
  sessions: DeviceSession[];
  currentSessionId: string;
  sessionsLoading: boolean;
  clearAuthFeedback: () => void;
  clearProfileError: () => void;
  setLanguage: (lang: LanguageCode) => Promise<void>;
  setAppearanceTheme: (theme: AppearanceTheme) => Promise<void>;
  setDarkMode: (enabled: boolean) => Promise<void>;
  setAudioQuality: (quality: AudioQuality) => Promise<void>;
  setAutoplayNext: (enabled: boolean) => Promise<void>;
  setDataSaverMode: (enabled: boolean) => Promise<void>;
  setExplicitContentAllowed: (enabled: boolean) => Promise<void>;
  signInWithGoogle: () => Promise<boolean>;
  signInWithApple: () => Promise<boolean>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  signUpWithEmail: (
    email: string,
    password: string,
    displayName: string,
    accountType: AccountType,
  ) => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<boolean>;
  resendVerification: () => Promise<void>;
  refreshEmailVerificationStatus: () => Promise<boolean>;
  checkUsernameAvailability: (username: string) => Promise<UsernameCheckResult>;
  uploadProfileImage: (file: File, kind: 'avatar' | 'cover') => Promise<string>;
  updateUserProfile: (updates: ProfileUpdatePayload) => Promise<boolean>;
  changeUserEmail: (currentPassword: string, newEmail: string) => Promise<boolean>;
  changeUserPassword: (currentPassword: string, newPassword: string) => Promise<boolean>;
  deleteUserAccount: (currentPassword?: string) => Promise<boolean>;
  selectPremiumPlan: (plan: PremiumPlanId) => Promise<boolean>;
  cancelPremiumSubscription: () => Promise<boolean>;
  revokeSession: (sessionId: string) => Promise<boolean>;
  revokeAllOtherSessions: () => Promise<number>;
  submitSupportReport: (
    category: SupportReportCategory,
    subject: string,
    message: string,
  ) => Promise<boolean>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const LANG_STORAGE_KEY = 'kongofy_language';
const PREFS_STORAGE_KEY = 'kongofy_prefs_v1';
const DEVICE_SESSION_STORAGE_KEY = 'kongofy_device_session_id';
const GUEST_PREMIUM_KEY = 'kongofy_guest_plan';
const LOCAL_LIBRARY_KEY_PREFIX = 'kongofy_local_library_v2_';
const LEGACY_LOCAL_LIBRARY_KEY = 'kongofy_local_library_v1';

interface LocalPrefs {
  appearanceTheme: AppearanceTheme;
  darkMode: boolean;
  audioQuality: AudioQuality;
  autoplayNext: boolean;
  dataSaverMode: boolean;
  explicitContentAllowed: boolean;
}

function readLocalPrefs(): LocalPrefs {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalPrefs>;
      return {
        appearanceTheme:
          parsed.appearanceTheme && ['oled', 'emerald', 'midnight'].includes(parsed.appearanceTheme)
            ? parsed.appearanceTheme
            : 'oled',
        darkMode: parsed.darkMode ?? true,
        audioQuality:
          parsed.audioQuality && ['standard', 'high', 'lossless'].includes(parsed.audioQuality)
            ? parsed.audioQuality
            : 'high',
        autoplayNext: parsed.autoplayNext ?? true,
        dataSaverMode: parsed.dataSaverMode ?? false,
        explicitContentAllowed: parsed.explicitContentAllowed ?? true,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    appearanceTheme: 'oled',
    darkMode: true,
    audioQuality: 'high',
    autoplayNext: true,
    dataSaverMode: false,
    explicitContentAllowed: true,
  };
}

function getOrCreateDeviceSessionId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_SESSION_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const created = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_SESSION_STORAGE_KEY, created);
    return created;
  } catch {
    return `dev_${Date.now().toString(36)}`;
  }
}

export function detectDeviceDescriptor(): {
  deviceLabel: string;
  deviceType: 'mobile' | 'tablet' | 'desktop';
} {
  if (typeof navigator === 'undefined') {
    return { deviceLabel: 'Navigateur Web', deviceType: 'desktop' };
  }
  const ua = navigator.userAgent || '';
  const isIPad = /iPad/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isMobile = /iPhone|Android.*Mobile|Mobile/i.test(ua);
  const isTablet = isIPad || (/Android/i.test(ua) && !/Mobile/i.test(ua));
  const deviceType: 'mobile' | 'tablet' | 'desktop' = isTablet
    ? 'tablet'
    : isMobile
      ? 'mobile'
      : 'desktop';

  let os = 'Web';
  if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (isIPad) os = 'iPad';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Mac OS X/i.test(ua)) os = 'macOS';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Navigateur';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua)) browser = 'Safari';

  return {
    deviceLabel: `${os} · ${browser}`.slice(0, 100),
    deviceType,
  };
}

function mapFirebaseAuthError(err: unknown, lang: LanguageCode): string {
  const code = (err as { code?: string })?.code || '';
  const msg = err instanceof Error ? err.message : String(err);

  if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
    return lang === 'fr'
      ? 'Ce fournisseur de connexion n’est pas encore activé dans Firebase Console (Authentication > Sign-in method).'
      : 'This sign-in provider is not enabled yet in Firebase Console (Authentication > Sign-in method).';
  }
  if (code === 'auth/popup-closed-by-user') {
    return lang === 'fr'
      ? 'Fenêtre de connexion fermée avant la fin.'
      : 'Sign-in window closed before completion.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return lang === 'fr'
      ? 'Identifiants ou mot de passe incorrects.'
      : 'Invalid credentials or password.';
  }
  if (code === 'auth/email-already-in-use') {
    return lang === 'fr'
      ? 'Un compte existe déjà avec cette adresse e-mail.'
      : 'An account already exists with this email address.';
  }
  if (code === 'auth/weak-password') {
    return lang === 'fr'
      ? 'Le mot de passe doit contenir au moins 6 caractères.'
      : 'Password must be at least 6 characters.';
  }
  if (code === 'auth/requires-recent-login') {
    return lang === 'fr'
      ? 'Par sécurité, veuillez confirmer votre mot de passe actuel ou vous reconnecter.'
      : 'For your security, please re-enter your current password or sign in again.';
  }
  if (code === 'auth/invalid-email') {
    return lang === 'fr' ? 'Adresse e-mail invalide.' : 'Invalid email address.';
  }
  return msg;
}

async function compressImageToJpegBlob(
  file: File,
  maxWidth: number,
  maxHeight: number,
): Promise<Blob> {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Format non supporté (JPG, PNG ou WebP uniquement).');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('Fichier trop volumineux (8 Mo maximum).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Impossible de charger l’image sélectionnée.'));
      image.src = objectUrl;
    });

    const ratio = Math.min(maxWidth / img.width, maxHeight / img.height, 1);
    const width = Math.max(1, Math.round(img.width * ratio));
    const height = Math.max(1, Math.round(img.height * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Traitement d’image indisponible.');
    }
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.86),
    );
    if (!blob) {
      throw new Error('Échec de la compression de l’image.');
    }
    return blob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function hydrateProfileDefaults(
  raw: Partial<UserProfile>,
  user: User,
  fallbackLang: LanguageCode,
  fallbackPrefs: LocalPrefs,
): UserProfile {
  return {
    uid: raw.uid || user.uid,
    displayName: raw.displayName || user.displayName || user.email?.split('@')[0] || 'Mélomane',
    username: raw.username || '',
    email: user.email || raw.email || '',
    photoURL: raw.photoURL ?? user.photoURL ?? '',
    coverURL: raw.coverURL || 'preset:kongo-emerald',
    accountType: raw.accountType || 'listener',
    language: raw.language || fallbackLang,
    appearanceTheme: raw.appearanceTheme || fallbackPrefs.appearanceTheme,
    darkMode: raw.darkMode ?? fallbackPrefs.darkMode,
    audioQuality: raw.audioQuality || fallbackPrefs.audioQuality,
    isPremium: Boolean(raw.isPremium),
    premiumPlan: raw.premiumPlan || 'free',
    paymentMethod: raw.paymentMethod || 'none',
    bio: raw.bio || '',
    location: raw.location || 'Kinshasa, RD Congo',
    website: raw.website || '',
    socialInstagram: raw.socialInstagram || '',
    socialX: raw.socialX || '',
    socialYoutube: raw.socialYoutube || '',
    socialTiktok: raw.socialTiktok || '',
    profileVisibility: raw.profileVisibility || 'public',
    playlistsPublic: raw.playlistsPublic ?? true,
    showListeningActivity: raw.showListeningActivity ?? true,
    blockedUsers: Array.isArray(raw.blockedUsers) ? raw.blockedUsers : [],
    autoplayNext: raw.autoplayNext ?? fallbackPrefs.autoplayNext,
    dataSaverMode: raw.dataSaverMode ?? fallbackPrefs.dataSaverMode,
    explicitContentAllowed: raw.explicitContentAllowed ?? fallbackPrefs.explicitContentAllowed,
    notifyPush: raw.notifyPush ?? false,
    notifyNewReleases: raw.notifyNewReleases ?? true,
    notifyArtistUpdates: raw.notifyArtistUpdates ?? true,
    notifyNewAlbums: raw.notifyNewAlbums ?? true,
    notifyPlaylists: raw.notifyPlaylists ?? true,
    notifyPodcasts: raw.notifyPodcasts ?? false,
    notifyAnnouncements: raw.notifyAnnouncements ?? true,
    notifyPremiumUpdates: raw.notifyPremiumUpdates ?? true,
    twoFactorEmailGuard: raw.twoFactorEmailGuard ?? false,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const initialPrefs = readLocalPrefs();
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem(LANG_STORAGE_KEY) as LanguageCode | null;
    return saved && saved in TRANSLATIONS ? saved : 'fr';
  });
  const [appearanceTheme, setAppearanceThemeState] = useState<AppearanceTheme>(
    initialPrefs.appearanceTheme,
  );
  const [darkMode, setDarkModeState] = useState<boolean>(initialPrefs.darkMode);
  const [audioQuality, setAudioQualityState] = useState<AudioQuality>(initialPrefs.audioQuality);
  const [autoplayNext, setAutoplayNextState] = useState<boolean>(initialPrefs.autoplayNext);
  const [dataSaverMode, setDataSaverModeState] = useState<boolean>(initialPrefs.dataSaverMode);
  const [explicitContentAllowed, setExplicitContentAllowedState] = useState<boolean>(
    initialPrefs.explicitContentAllowed,
  );
  const [authError, setAuthError] = useState<string | null>(null);
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [sessions, setSessions] = useState<DeviceSession[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [currentSessionId] = useState<string>(() => getOrCreateDeviceSessionId());

  const [verificationNonce, setVerificationNonce] = useState(0);

  // Apply root appearance theme, dark mode class, and audio engine quality (honoring data saver mode)
  useEffect(() => {
    document.documentElement.dataset.appearance = appearanceTheme;
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    kongofyAudioEngine.setAudioQuality(dataSaverMode ? 'standard' : audioQuality);
    try {
      localStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({
          appearanceTheme,
          darkMode,
          audioQuality,
          autoplayNext,
          dataSaverMode,
          explicitContentAllowed,
        }),
      );
    } catch {
      // ignore storage errors
    }
  }, [
    appearanceTheme,
    darkMode,
    audioQuality,
    autoplayNext,
    dataSaverMode,
    explicitContentAllowed,
  ]);

  const ensureVerifiedProfileDocument = async (
    user: User,
    fallbackLang: LanguageCode,
  ): Promise<'synced' | 'offline'> => {
    const userRef = doc(db, 'users', user.uid);
    let snap;
    try {
      snap = await getDoc(userRef);
    } catch (error) {
      if (isFirestoreOfflineError(error)) {
        return 'offline';
      }
      throw error;
    }

    if (snap.exists()) {
      const raw = snap.data() as Partial<UserProfile>;
      if (user.emailVerified && user.email && raw.email && raw.email !== user.email) {
        try {
          await updateDoc(userRef, {
            email: user.email.slice(0, PROFILE_LIMITS.emailMax),
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Non-blocking sync
        }
      }
      if (user.emailVerified && raw.username && USERNAME_REGEX.test(raw.username)) {
        const lower = raw.username.toLowerCase();
        try {
          const handleRef = doc(db, 'usernames', lower);
          const handleSnap = await getDoc(handleRef);
          if (!handleSnap.exists()) {
            await setDoc(handleRef, {
              ownerId: user.uid,
              username: raw.username,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch {
          // Ignore if already claimed
        }
      }
      return 'synced';
    }

    const pendingUsername = localStorage.getItem(`kongofy_pending_username_${user.uid}`) || '';
    const validUsername = USERNAME_REGEX.test(pendingUsername) ? pendingUsername : undefined;

    const initialProfile = hydrateProfileDefaults(
      {
        uid: user.uid,
        displayName: (user.displayName || user.email?.split('@')[0] || 'Mélomane').slice(
          0,
          PROFILE_LIMITS.displayNameMax,
        ),
        ...(validUsername ? { username: validUsername } : {}),
        email: (user.email || 'membre@kongofy.music').slice(0, PROFILE_LIMITS.emailMax),
        photoURL: user.photoURL ? user.photoURL.slice(0, PROFILE_LIMITS.photoURLMax) : '',
        accountType: 'listener',
        language: fallbackLang,
        appearanceTheme,
        darkMode,
        audioQuality,
        autoplayNext,
        dataSaverMode,
        explicitContentAllowed,
        isPremium: false,
        premiumPlan: 'free',
      },
      user,
      fallbackLang,
      {
        appearanceTheme,
        darkMode,
        audioQuality,
        autoplayNext,
        dataSaverMode,
        explicitContentAllowed,
      },
    );

    if (!user.emailVerified) {
      setProfile(initialProfile);
      return 'synced';
    }

    const firestoreDocPayload: Record<string, unknown> = {
      uid: initialProfile.uid,
      displayName: initialProfile.displayName,
      email: initialProfile.email,
      photoURL: initialProfile.photoURL || '',
      coverURL: initialProfile.coverURL || 'preset:kongo-emerald',
      accountType: initialProfile.accountType,
      language: initialProfile.language,
      appearanceTheme: initialProfile.appearanceTheme || 'oled',
      darkMode: initialProfile.darkMode ?? true,
      audioQuality: initialProfile.audioQuality || 'high',
      isPremium: false,
      premiumPlan: 'free',
      paymentMethod: 'none',
      bio: initialProfile.bio || '',
      location: initialProfile.location || '',
      profileVisibility: initialProfile.profileVisibility || 'public',
      playlistsPublic: initialProfile.playlistsPublic ?? true,
      showListeningActivity: initialProfile.showListeningActivity ?? true,
      autoplayNext: initialProfile.autoplayNext ?? true,
      dataSaverMode: initialProfile.dataSaverMode ?? false,
      explicitContentAllowed: initialProfile.explicitContentAllowed ?? true,
      blockedUsers: [],
      notifyPush: false,
      notifyNewReleases: initialProfile.notifyNewReleases ?? true,
      notifyArtistUpdates: initialProfile.notifyArtistUpdates ?? true,
      notifyNewAlbums: initialProfile.notifyNewAlbums ?? true,
      notifyPlaylists: initialProfile.notifyPlaylists ?? true,
      notifyPodcasts: initialProfile.notifyPodcasts ?? false,
      notifyAnnouncements: initialProfile.notifyAnnouncements ?? true,
      notifyPremiumUpdates: initialProfile.notifyPremiumUpdates ?? true,
      twoFactorEmailGuard: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (validUsername) {
      firestoreDocPayload.username = validUsername;
    }

    try {
      await setDoc(userRef, firestoreDocPayload);

      if (validUsername) {
        const lower = validUsername.toLowerCase();
        const handleRef = doc(db, 'usernames', lower);
        const handleSnap = await getDoc(handleRef);
        if (!handleSnap.exists()) {
          await setDoc(handleRef, {
            ownerId: user.uid,
            username: validUsername,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      localStorage.removeItem(`kongofy_pending_username_${user.uid}`);
      return 'synced';
    } catch (error) {
      if (isFirestoreOfflineError(error)) {
        return 'offline';
      }
      throw error;
    }
  };

  const syncPublicProfileDocument = async (
    user: User,
    profileData: Pick<
      UserProfile,
      'displayName' | 'username' | 'photoURL' | 'accountType' | 'profileVisibility'
    >,
    isOnline: boolean,
  ) => {
    if (!user.emailVerified) return;
    const cleanName = (profileData.displayName || 'Mélomane').trim().slice(0, 80) || 'Mélomane';
    const cleanHandle = (profileData.username || '').trim().replace(/^@+/, '').slice(0, 40);
    const payload: Record<string, unknown> = {
      uid: user.uid,
      displayName: cleanName,
      displayNameLower: cleanName.toLowerCase(),
      username: cleanHandle,
      usernameLower: cleanHandle.toLowerCase(),
      photoURL: (profileData.photoURL || '').slice(0, PROFILE_LIMITS.photoURLMax),
      accountType: profileData.accountType || 'listener',
      profileVisibility: profileData.profileVisibility || 'public',
      isOnline,
      lastSeenAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'publicProfiles', user.uid), payload, { merge: true });
    } catch {
      // Non-blocking public directory sync
    }
  };

  const registerCurrentDeviceSession = async (user: User) => {
    if (!user.emailVerified) return;
    const { deviceLabel, deviceType } = detectDeviceDescriptor();
    const providerId = user.providerData[0]?.providerId || 'password';
    const sessionRef = doc(db, 'users', user.uid, 'sessions', currentSessionId);
    try {
      const existingSnap = await getDoc(sessionRef);
      if (existingSnap.exists()) {
        await updateDoc(sessionRef, {
          deviceLabel,
          deviceType,
          providerId: providerId.slice(0, 60),
          lastActiveAt: serverTimestamp(),
        });
      } else {
        await setDoc(sessionRef, {
          ownerId: user.uid,
          sessionId: currentSessionId,
          deviceLabel,
          deviceType,
          providerId: providerId.slice(0, 60),
          lastActiveAt: serverTimestamp(),
          createdAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-blocking session registration
    }
  };

  useEffect(() => {
    let profileUnsubscribe: (() => void) | null = null;
    let sessionsUnsubscribe: (() => void) | null = null;
    let active = true;

    const authUnsubscribe = onAuthStateChanged(auth, async (user) => {
      if (profileUnsubscribe) {
        profileUnsubscribe();
        profileUnsubscribe = null;
      }
      if (sessionsUnsubscribe) {
        sessionsUnsubscribe();
        sessionsUnsubscribe = null;
      }

      setFirebaseUser(user);
      setProfileError(null);
      if (!user) {
        setProfile(null);
        setSessions([]);
        setProfileLoading(false);
        setAuthReady(true);
        return;
      }

      setProfileLoading(true);
      const path = `users/${user.uid}`;

      let retriedProfileEnsure = false;
      try {
        const ensureStatus = await ensureVerifiedProfileDocument(user, language);
        if (!active) return;

        if (ensureStatus === 'offline') {
          setProfile(
            (prev) =>
              prev ||
              hydrateProfileDefaults({}, user, language, {
                appearanceTheme,
                darkMode,
                audioQuality,
                autoplayNext,
                dataSaverMode,
                explicitContentAllowed,
              }),
          );
        }

        if (user.emailVerified) {
          await registerCurrentDeviceSession(user);
          if (!active) return;

          setSessionsLoading(true);
          const sessionsQuery = query(
            collection(db, 'users', user.uid, 'sessions'),
            where('ownerId', '==', user.uid),
            limit(30),
          );
          sessionsUnsubscribe = onSnapshot(
            sessionsQuery,
            (snap) => {
              if (!active) return;
              const list: DeviceSession[] = [];
              snap.forEach((docSnap) => {
                const d = docSnap.data();
                list.push({
                  sessionId: d.sessionId,
                  deviceLabel: d.deviceLabel,
                  deviceType: d.deviceType,
                  providerId: d.providerId,
                  lastActiveAt: d.lastActiveAt,
                  createdAt: d.createdAt,
                  isCurrent: d.sessionId === currentSessionId,
                });
              });
              list.sort((a, b) => (a.isCurrent ? -1 : b.isCurrent ? 1 : 0));
              setSessions(list);
              setSessionsLoading(false);
            },
            () => {
              if (!active) return;
              setSessionsLoading(false);
            },
          );
        } else {
          const { deviceLabel, deviceType } = detectDeviceDescriptor();
          setSessions([
            {
              sessionId: currentSessionId,
              deviceLabel,
              deviceType,
              providerId: user.providerData[0]?.providerId || 'password',
              isCurrent: true,
            },
          ]);
        }

        // Read-only real-time listener for cross-device profile synchronization
        profileUnsubscribe = onSnapshot(
          doc(db, 'users', user.uid),
          (snap) => {
            if (!active) return;
            if (snap.exists()) {
              setProfileError(null);
              const raw = snap.data() as Partial<UserProfile>;
              const hydrated = hydrateProfileDefaults(raw, user, language, {
                appearanceTheme,
                darkMode,
                audioQuality,
                autoplayNext,
                dataSaverMode,
                explicitContentAllowed,
              });
              setProfile(hydrated);
              if (user.emailVerified) {
                void syncPublicProfileDocument(user, hydrated, true);
              }
              if (hydrated.language && hydrated.language in TRANSLATIONS) {
                setLanguageState(hydrated.language);
                localStorage.setItem(LANG_STORAGE_KEY, hydrated.language);
              }
              if (hydrated.appearanceTheme) {
                setAppearanceThemeState(hydrated.appearanceTheme);
              }
              if (typeof hydrated.darkMode === 'boolean') {
                setDarkModeState(hydrated.darkMode);
              }
              if (hydrated.audioQuality) {
                setAudioQualityState(hydrated.audioQuality);
              }
              if (typeof hydrated.autoplayNext === 'boolean') {
                setAutoplayNextState(hydrated.autoplayNext);
              }
              if (typeof hydrated.dataSaverMode === 'boolean') {
                setDataSaverModeState(hydrated.dataSaverMode);
              }
              if (typeof hydrated.explicitContentAllowed === 'boolean') {
                setExplicitContentAllowedState(hydrated.explicitContentAllowed);
              }
            } else if (!snap.metadata.fromCache && user.emailVerified && !retriedProfileEnsure) {
              retriedProfileEnsure = true;
              void ensureVerifiedProfileDocument(user, language).catch((err) => {
                if (!isFirestoreOfflineError(err)) {
                  try {
                    handleFirestoreError(err, OperationType.WRITE, path);
                  } catch {
                    // keep hydrated fallback
                  }
                }
              });
            } else {
              setProfile(
                (prev) =>
                  prev ||
                  hydrateProfileDefaults({}, user, language, {
                    appearanceTheme,
                    darkMode,
                    audioQuality,
                    autoplayNext,
                    dataSaverMode,
                    explicitContentAllowed,
                  }),
              );
            }
            setProfileLoading(false);
            setAuthReady(true);
          },
          (error) => {
            if (!active) return;
            setProfile(
              (prev) =>
                prev ||
                hydrateProfileDefaults({}, user, language, {
                  appearanceTheme,
                  darkMode,
                  audioQuality,
                  autoplayNext,
                  dataSaverMode,
                  explicitContentAllowed,
                }),
            );
            if (!isFirestoreOfflineError(error)) {
              setProfileError(
                language === 'fr'
                  ? 'Impossible de synchroniser le profil cloud pour le moment.'
                  : 'Unable to sync cloud profile right now.',
              );
              try {
                handleFirestoreError(error, OperationType.GET, path);
              } catch {
                // fallback already set
              }
            }
            setProfileLoading(false);
            setAuthReady(true);
          },
        );
      } catch (error) {
        if (!active) return;
        setProfile(
          hydrateProfileDefaults({}, user, language, {
            appearanceTheme,
            darkMode,
            audioQuality,
            autoplayNext,
            dataSaverMode,
            explicitContentAllowed,
          }),
        );
        if (!isFirestoreOfflineError(error)) {
          setProfileError(
            language === 'fr'
              ? 'Impossible de synchroniser le profil cloud pour le moment.'
              : 'Unable to sync cloud profile right now.',
          );
          try {
            handleFirestoreError(error, OperationType.GET, path);
          } catch {
            // fallback already set
          }
        }
        setProfileLoading(false);
        setAuthReady(true);
      }
    });

    return () => {
      active = false;
      authUnsubscribe();
      if (profileUnsubscribe) profileUnsubscribe();
      if (sessionsUnsubscribe) sessionsUnsubscribe();
    };
  }, [verificationNonce]);

  // Live online/offline presence sync in /publicProfiles/{uid}
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified || !profile) return;

    const handleVisibilityOrUnload = () => {
      const online = document.visibilityState === 'visible';
      void syncPublicProfileDocument(firebaseUser, profile, online);
    };

    const handlePageHide = () => {
      void syncPublicProfileDocument(firebaseUser, profile, false);
    };

    document.addEventListener('visibilitychange', handleVisibilityOrUnload);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityOrUnload);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [firebaseUser?.uid, firebaseUser?.emailVerified, profile?.displayName, profile?.username, profile?.photoURL, profile?.profileVisibility]);

  const clearAuthFeedback = () => {
    setAuthError(null);
    setAuthMessage(null);
  };

  const clearProfileError = () => {
    setProfileError(null);
  };

  const setLanguage = async (lang: LanguageCode) => {
    setLanguageState(lang);
    localStorage.setItem(LANG_STORAGE_KEY, lang);
    if (firebaseUser && firebaseUser.emailVerified && profile) {
      setProfile({ ...profile, language: lang });
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          language: lang,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    } else if (profile) {
      setProfile({ ...profile, language: lang });
    }
  };

  const setAppearanceTheme = async (theme: AppearanceTheme) => {
    setAppearanceThemeState(theme);
    if (firebaseUser && firebaseUser.emailVerified && profile) {
      setProfile({ ...profile, appearanceTheme: theme });
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          appearanceTheme: theme,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    } else if (profile) {
      setProfile({ ...profile, appearanceTheme: theme });
    }
  };

  const setDarkMode = async (enabled: boolean) => {
    setDarkModeState(enabled);
    if (firebaseUser && firebaseUser.emailVerified && profile) {
      setProfile({ ...profile, darkMode: enabled });
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          darkMode: enabled,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    } else if (profile) {
      setProfile({ ...profile, darkMode: enabled });
    }
  };

  const setAudioQuality = async (quality: AudioQuality) => {
    setAudioQualityState(quality);
    if (firebaseUser && firebaseUser.emailVerified && profile) {
      setProfile({ ...profile, audioQuality: quality });
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          audioQuality: quality,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    } else if (profile) {
      setProfile({ ...profile, audioQuality: quality });
    }
  };

  const setAutoplayNext = async (enabled: boolean) => {
    setAutoplayNextState(enabled);
    if (firebaseUser && firebaseUser.emailVerified && profile) {
      setProfile({ ...profile, autoplayNext: enabled });
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          autoplayNext: enabled,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    } else if (profile) {
      setProfile({ ...profile, autoplayNext: enabled });
    }
  };

  const setDataSaverMode = async (enabled: boolean) => {
    setDataSaverModeState(enabled);
    if (firebaseUser && firebaseUser.emailVerified && profile) {
      setProfile({ ...profile, dataSaverMode: enabled });
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          dataSaverMode: enabled,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    } else if (profile) {
      setProfile({ ...profile, dataSaverMode: enabled });
    }
  };

  const setExplicitContentAllowed = async (enabled: boolean) => {
    setExplicitContentAllowedState(enabled);
    if (firebaseUser && firebaseUser.emailVerified && profile) {
      setProfile({ ...profile, explicitContentAllowed: enabled });
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          explicitContentAllowed: enabled,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    } else if (profile) {
      setProfile({ ...profile, explicitContentAllowed: enabled });
    }
  };

  const signInWithGoogle = async (): Promise<boolean> => {
    clearAuthFeedback();
    setIsLoadingAuth(true);
    try {
      await signInWithPopup(auth, googleProvider);
      return true;
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error, language));
      return false;
    } finally {
      setIsLoadingAuth(false);
    }
  };

  const signInWithApple = async (): Promise<boolean> => {
    clearAuthFeedback();
    setIsLoadingAuth(true);
    try {
      await signInWithPopup(auth, appleProvider);
      return true;
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error, language));
      return false;
    } finally {
      setIsLoadingAuth(false);
    }
  };

  const signInWithEmail = async (email: string, password: string): Promise<boolean> => {
    clearAuthFeedback();
    setIsLoadingAuth(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      return true;
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error, language));
      return false;
    } finally {
      setIsLoadingAuth(false);
    }
  };

  const signUpWithEmail = async (
    email: string,
    password: string,
    displayName: string,
    accountType: AccountType,
  ): Promise<boolean> => {
    clearAuthFeedback();
    setIsLoadingAuth(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const cleanName = displayName.trim().slice(0, PROFILE_LIMITS.displayNameMax) || 'Mélomane';
      await updateProfile(cred.user, { displayName: cleanName });
      await sendEmailVerification(cred.user);
      setProfile(
        hydrateProfileDefaults(
          {
            uid: cred.user.uid,
            displayName: cleanName,
            email: cred.user.email || email.trim(),
            accountType,
            language,
          },
          cred.user,
          language,
          {
            appearanceTheme,
            darkMode,
            audioQuality,
            autoplayNext,
            dataSaverMode,
            explicitContentAllowed,
          },
        ),
      );
      setAuthMessage(TRANSLATIONS[language].auth.verifyEmailBanner);
      return true;
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error, language));
      return false;
    } finally {
      setIsLoadingAuth(false);
    }
  };

  const sendPasswordReset = async (email: string): Promise<boolean> => {
    clearAuthFeedback();
    setIsLoadingAuth(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setAuthMessage(TRANSLATIONS[language].auth.resetSent);
      return true;
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error, language));
      return false;
    } finally {
      setIsLoadingAuth(false);
    }
  };

  const resendVerification = async () => {
    if (!firebaseUser) return;
    clearAuthFeedback();
    try {
      await sendEmailVerification(firebaseUser);
      setAuthMessage(TRANSLATIONS[language].auth.resetSent);
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error, language));
    }
  };

  const refreshEmailVerificationStatus = async (): Promise<boolean> => {
    if (!firebaseUser) return false;
    clearAuthFeedback();
    setProfileError(null);
    try {
      await firebaseUser.reload();
      await firebaseUser.getIdToken(true);
      const current = auth.currentUser;
      if (current) {
        setFirebaseUser(current);
        if (current.emailVerified) {
          await ensureVerifiedProfileDocument(current, language);
          setVerificationNonce((n) => n + 1);
          setAuthMessage(
            language === 'fr'
              ? 'Adresse e-mail vérifiée ! Votre bibliothèque cloud est désormais synchronisée.'
              : 'Email verified! Your cloud library is now synced.',
          );
          return true;
        }
      }
      setAuthMessage(
        language === 'fr'
          ? 'E-mail pas encore confirmé. Ouvrez le lien reçu puis réessayez.'
          : 'Email not confirmed yet. Open the link in your inbox and try again.',
      );
      return false;
    } catch (error) {
      setProfileError(mapFirebaseAuthError(error, language));
      return false;
    }
  };

  const checkUsernameAvailability = async (username: string): Promise<UsernameCheckResult> => {
    const cleaned = username.trim().replace(/^@+/, '');
    if (!USERNAME_REGEX.test(cleaned)) {
      return { available: false, reason: 'invalid' };
    }
    if (!firebaseUser) {
      return { available: false, reason: 'error' };
    }
    const lower = cleaned.toLowerCase();
    try {
      const snap = await getDoc(doc(db, 'usernames', lower));
      if (!snap.exists()) {
        return { available: true };
      }
      const data = snap.data() as { ownerId?: string };
      if (data.ownerId === firebaseUser.uid) {
        return { available: true };
      }
      return { available: false, reason: 'taken' };
    } catch {
      return { available: false, reason: 'error' };
    }
  };

  const uploadProfileImage = async (file: File, kind: 'avatar' | 'cover'): Promise<string> => {
    if (!firebaseUser) {
      throw new Error('Authentification requise.');
    }
    const blob = await compressImageToJpegBlob(
      file,
      kind === 'avatar' ? 320 : 1200,
      kind === 'avatar' ? 320 : 420,
    );
    const storagePath = `users/${firebaseUser.uid}/${kind}.jpg`;
    const fileRef = ref(storage, storagePath);
    try {
      await uploadBytes(fileRef, blob, {
        contentType: 'image/jpeg',
        cacheControl: 'public,max-age=3600',
      });
      const downloadUrl = await getDownloadURL(fileRef);
      return downloadUrl.slice(0, PROFILE_LIMITS.photoURLMax);
    } catch {
      throw new Error(
        language === 'fr'
          ? 'Impossible de téléverser l’image vers Firebase Storage. Vous pouvez aussi saisir une URL HTTPS ou choisir une couverture culturelle.'
          : 'Unable to upload image to Firebase Storage. You can also enter an HTTPS URL or choose a cultural cover preset.',
      );
    }
  };

  const updateUserProfile = async (updates: ProfileUpdatePayload): Promise<boolean> => {
    if (!firebaseUser || !profile) return false;
    setProfileError(null);

    try {
      const nextDisplayName =
        (updates.displayName ?? profile.displayName).trim().slice(0, PROFILE_LIMITS.displayNameMax) ||
        profile.displayName;

      let nextUsername = profile.username || '';
      if (updates.username !== undefined) {
        const cleanedHandle = updates.username.trim().replace(/^@+/, '');
        if (cleanedHandle) {
          if (!USERNAME_REGEX.test(cleanedHandle)) {
            throw new Error(
              language === 'fr'
                ? 'Le nom d’utilisateur doit contenir 2 à 40 caractères (lettres, chiffres, _ ou .).'
                : 'Username must be 2–40 characters (letters, numbers, _ or .).',
            );
          }
          if (cleanedHandle.toLowerCase() !== (profile.username || '').toLowerCase()) {
            const availability = await checkUsernameAvailability(cleanedHandle);
            if (!availability.available) {
              throw new Error(
                language === 'fr'
                  ? 'Ce nom d’utilisateur est déjà utilisé.'
                  : 'This username is already taken.',
              );
            }
          }
          nextUsername = cleanedHandle;
        } else {
          nextUsername = '';
        }
      }

      const nextPhotoURL =
        updates.photoURL !== undefined
          ? sanitizeHttpsUrl(updates.photoURL, PROFILE_LIMITS.photoURLMax)
          : profile.photoURL || '';
      const nextCoverURL =
        updates.coverURL !== undefined
          ? sanitizeCoverUrl(updates.coverURL)
          : profile.coverURL || 'preset:kongo-emerald';
      const nextWebsite =
        updates.website !== undefined
          ? sanitizeHttpsUrl(updates.website, PROFILE_LIMITS.websiteMax)
          : profile.website || '';
      const nextInstagram =
        updates.socialInstagram !== undefined
          ? sanitizeSocialValue(updates.socialInstagram)
          : profile.socialInstagram || '';
      const nextX =
        updates.socialX !== undefined
          ? sanitizeSocialValue(updates.socialX)
          : profile.socialX || '';
      const nextYoutube =
        updates.socialYoutube !== undefined
          ? sanitizeSocialValue(updates.socialYoutube)
          : profile.socialYoutube || '';
      const nextTiktok =
        updates.socialTiktok !== undefined
          ? sanitizeSocialValue(updates.socialTiktok)
          : profile.socialTiktok || '';

      const nextBlockedUsers =
        updates.blockedUsers !== undefined
          ? Array.from(
              new Set(
                updates.blockedUsers
                  .map((item) => item.trim().replace(/^@+/, '').slice(0, 80))
                  .filter(Boolean),
              ),
            ).slice(0, 50)
          : profile.blockedUsers || [];

      const nextAppearanceTheme = updates.appearanceTheme ?? profile.appearanceTheme ?? appearanceTheme;
      const nextDarkMode = updates.darkMode ?? profile.darkMode ?? darkMode;
      const nextAudioQuality = updates.audioQuality ?? profile.audioQuality ?? audioQuality;
      const nextPaymentMethod = updates.paymentMethod ?? profile.paymentMethod ?? 'none';
      const nextNotifyPush = updates.notifyPush ?? profile.notifyPush ?? false;
      const nextNotifyNewAlbums = updates.notifyNewAlbums ?? profile.notifyNewAlbums ?? true;
      const nextNotifyPlaylists = updates.notifyPlaylists ?? profile.notifyPlaylists ?? true;
      const nextNotifyAnnouncements =
        updates.notifyAnnouncements ?? profile.notifyAnnouncements ?? true;
      const nextNotifyPremiumUpdates =
        updates.notifyPremiumUpdates ?? profile.notifyPremiumUpdates ?? true;
      const nextAutoplayNext = updates.autoplayNext ?? profile.autoplayNext ?? autoplayNext;
      const nextDataSaverMode = updates.dataSaverMode ?? profile.dataSaverMode ?? dataSaverMode;
      const nextExplicitContentAllowed =
        updates.explicitContentAllowed ??
        profile.explicitContentAllowed ??
        explicitContentAllowed;
      const nextTwoFactorEmailGuard =
        updates.twoFactorEmailGuard ?? profile.twoFactorEmailGuard ?? false;

      const nextProfile: UserProfile = {
        ...profile,
        displayName: nextDisplayName,
        username: nextUsername || undefined,
        photoURL: nextPhotoURL,
        coverURL: nextCoverURL,
        accountType: updates.accountType ?? profile.accountType,
        language: updates.language ?? profile.language,
        appearanceTheme: nextAppearanceTheme,
        darkMode: nextDarkMode,
        audioQuality: nextAudioQuality,
        paymentMethod: nextPaymentMethod,
        bio: (updates.bio ?? profile.bio ?? '').slice(0, PROFILE_LIMITS.bioMax),
        location: (updates.location ?? profile.location ?? '').slice(0, PROFILE_LIMITS.locationMax),
        website: nextWebsite,
        socialInstagram: nextInstagram,
        socialX: nextX,
        socialYoutube: nextYoutube,
        socialTiktok: nextTiktok,
        profileVisibility: updates.profileVisibility ?? profile.profileVisibility ?? 'public',
        playlistsPublic: updates.playlistsPublic ?? profile.playlistsPublic ?? true,
        showListeningActivity:
          updates.showListeningActivity ?? profile.showListeningActivity ?? true,
        autoplayNext: nextAutoplayNext,
        dataSaverMode: nextDataSaverMode,
        explicitContentAllowed: nextExplicitContentAllowed,
        blockedUsers: nextBlockedUsers,
        notifyPush: nextNotifyPush,
        notifyNewReleases: updates.notifyNewReleases ?? profile.notifyNewReleases ?? true,
        notifyArtistUpdates: updates.notifyArtistUpdates ?? profile.notifyArtistUpdates ?? true,
        notifyNewAlbums: nextNotifyNewAlbums,
        notifyPlaylists: nextNotifyPlaylists,
        notifyPodcasts: updates.notifyPodcasts ?? profile.notifyPodcasts ?? false,
        notifyAnnouncements: nextNotifyAnnouncements,
        notifyPremiumUpdates: nextNotifyPremiumUpdates,
        twoFactorEmailGuard: nextTwoFactorEmailGuard,
      };

      if (firebaseUser.emailVerified) {
        const prevHandleLower = (profile.username || '').toLowerCase();
        const nextHandleLower = nextUsername.toLowerCase();

        if (nextHandleLower && nextHandleLower !== prevHandleLower) {
          await setDoc(doc(db, 'usernames', nextHandleLower), {
            ownerId: firebaseUser.uid,
            username: nextUsername,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          if (prevHandleLower) {
            try {
              await deleteDoc(doc(db, 'usernames', prevHandleLower));
            } catch {
              // Ignore cleanup failure for previous handle
            }
          }
        } else if (!nextHandleLower && prevHandleLower) {
          try {
            await deleteDoc(doc(db, 'usernames', prevHandleLower));
          } catch {
            // Ignore cleanup failure
          }
        }

        const firestorePatch: Record<string, unknown> = {
          displayName: nextProfile.displayName,
          photoURL: nextProfile.photoURL || '',
          coverURL: nextProfile.coverURL || 'preset:kongo-emerald',
          accountType: nextProfile.accountType,
          language: nextProfile.language,
          appearanceTheme: nextProfile.appearanceTheme || 'oled',
          darkMode: nextProfile.darkMode ?? true,
          audioQuality: nextProfile.audioQuality || 'high',
          paymentMethod: nextProfile.paymentMethod || 'none',
          bio: nextProfile.bio || '',
          location: nextProfile.location || '',
          website: nextProfile.website || '',
          socialInstagram: nextProfile.socialInstagram || '',
          socialX: nextProfile.socialX || '',
          socialYoutube: nextProfile.socialYoutube || '',
          socialTiktok: nextProfile.socialTiktok || '',
          profileVisibility: nextProfile.profileVisibility || 'public',
          playlistsPublic: nextProfile.playlistsPublic ?? true,
          showListeningActivity: nextProfile.showListeningActivity ?? true,
          autoplayNext: nextProfile.autoplayNext ?? true,
          dataSaverMode: nextProfile.dataSaverMode ?? false,
          explicitContentAllowed: nextProfile.explicitContentAllowed ?? true,
          blockedUsers: nextProfile.blockedUsers || [],
          notifyPush: nextProfile.notifyPush ?? false,
          notifyNewReleases: nextProfile.notifyNewReleases ?? true,
          notifyArtistUpdates: nextProfile.notifyArtistUpdates ?? true,
          notifyNewAlbums: nextProfile.notifyNewAlbums ?? true,
          notifyPlaylists: nextProfile.notifyPlaylists ?? true,
          notifyPodcasts: nextProfile.notifyPodcasts ?? false,
          notifyAnnouncements: nextProfile.notifyAnnouncements ?? true,
          notifyPremiumUpdates: nextProfile.notifyPremiumUpdates ?? true,
          twoFactorEmailGuard: nextProfile.twoFactorEmailGuard ?? false,
          updatedAt: serverTimestamp(),
        };
        if (nextUsername) {
          firestorePatch.username = nextUsername;
        }

        const path = `users/${firebaseUser.uid}`;
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid), firestorePatch);
          await syncPublicProfileDocument(firebaseUser, nextProfile, true);
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      }

      if (updates.displayName !== undefined || updates.photoURL !== undefined) {
        try {
          await updateProfile(firebaseUser, {
            displayName: nextProfile.displayName,
            ...(nextProfile.photoURL ? { photoURL: nextProfile.photoURL } : {}),
          });
        } catch {
          // Non-blocking Firebase Auth profile mirror
        }
      }

      if (updates.language && updates.language in TRANSLATIONS) {
        setLanguageState(updates.language);
        localStorage.setItem(LANG_STORAGE_KEY, updates.language);
      }
      if (updates.appearanceTheme !== undefined) {
        setAppearanceThemeState(nextAppearanceTheme);
      }
      if (updates.darkMode !== undefined) {
        setDarkModeState(nextDarkMode);
      }
      if (updates.audioQuality !== undefined) {
        setAudioQualityState(nextAudioQuality);
      }
      if (updates.autoplayNext !== undefined) {
        setAutoplayNextState(nextAutoplayNext);
      }
      if (updates.dataSaverMode !== undefined) {
        setDataSaverModeState(nextDataSaverMode);
      }
      if (updates.explicitContentAllowed !== undefined) {
        setExplicitContentAllowedState(nextExplicitContentAllowed);
      }

      setProfile(nextProfile);
      return true;
    } catch (error) {
      const msg =
        error instanceof Error && error.message === 'INVALID_URL'
          ? language === 'fr'
            ? 'Veuillez saisir une URL valide commençant par https://.'
            : 'Please enter a valid URL starting with https://.'
          : error instanceof Error
            ? error.message
            : 'Erreur lors de la mise à jour du profil.';
      setProfileError(msg);
      return false;
    }
  };

  const reauthenticateUser = async (currentPassword?: string) => {
    if (!firebaseUser) return;
    const hasPasswordProvider = firebaseUser.providerData.some(
      (p) => p.providerId === 'password',
    );
    if (hasPasswordProvider) {
      if (!firebaseUser.email || !currentPassword) {
        throw new Error(
          language === 'fr'
            ? 'Veuillez saisir votre mot de passe actuel pour confirmer.'
            : 'Please enter your current password to confirm.',
        );
      }
      const cred = EmailAuthProvider.credential(firebaseUser.email, currentPassword);
      await reauthenticateWithCredential(firebaseUser, cred);
      return;
    }
    const usesGoogle = firebaseUser.providerData.some((p) => p.providerId === 'google.com');
    if (usesGoogle) {
      await reauthenticateWithPopup(firebaseUser, googleProvider);
      return;
    }
    const usesApple = firebaseUser.providerData.some((p) => p.providerId === 'apple.com');
    if (usesApple) {
      await reauthenticateWithPopup(firebaseUser, appleProvider);
    }
  };

  const changeUserEmail = async (currentPassword: string, newEmail: string): Promise<boolean> => {
    if (!firebaseUser) return false;
    setProfileError(null);
    const cleaned = newEmail.trim();
    if (!cleaned || !cleaned.includes('@') || cleaned.length > PROFILE_LIMITS.emailMax) {
      setProfileError(
        language === 'fr' ? 'Adresse e-mail invalide.' : 'Invalid email address.',
      );
      return false;
    }
    try {
      await reauthenticateUser(currentPassword);
      await verifyBeforeUpdateEmail(firebaseUser, cleaned);
      return true;
    } catch (error) {
      setProfileError(mapFirebaseAuthError(error, language));
      return false;
    }
  };

  const changeUserPassword = async (
    currentPassword: string,
    newPassword: string,
  ): Promise<boolean> => {
    if (!firebaseUser) return false;
    setProfileError(null);
    if (newPassword.length < 6) {
      setProfileError(
        language === 'fr'
          ? 'Le nouveau mot de passe doit contenir au moins 6 caractères.'
          : 'New password must be at least 6 characters.',
      );
      return false;
    }
    try {
      await reauthenticateUser(currentPassword);
      await updatePassword(firebaseUser, newPassword);
      return true;
    } catch (error) {
      setProfileError(mapFirebaseAuthError(error, language));
      return false;
    }
  };

  const deleteUserAccount = async (currentPassword?: string): Promise<boolean> => {
    if (!firebaseUser) return false;
    setProfileError(null);
    const uid = firebaseUser.uid;
    try {
      await reauthenticateUser(currentPassword);

      if (firebaseUser.emailVerified) {
        // 1. Delete all user's subcollections cleanly while parent /users/{uid} still exists
        for (const sub of [
          'libraryItems',
          'sessions',
          'supportReports',
          'notifications',
          'fcmTokens',
        ] as const) {
          while (true) {
            const subQuery = query(
              collection(db, 'users', uid, sub),
              where('ownerId', '==', uid),
              limit(200),
            );
            const subSnap = await getDocs(subQuery);
            if (subSnap.empty) break;
            for (const subDoc of subSnap.docs) {
              await deleteDoc(subDoc.ref);
            }
            if (subSnap.size < 200) break;
          }
        }

        // 2. Release username handle & public directory entry if claimed
        if (profile?.username) {
          try {
            await deleteDoc(doc(db, 'usernames', profile.username.toLowerCase()));
          } catch {
            // Non-blocking if already absent
          }
        }
        try {
          await deleteDoc(doc(db, 'publicProfiles', uid));
        } catch {
          // Non-blocking if absent
        }

        // 3. Delete uploaded Storage profile media (avatar & cover) if present
        for (const filename of ['avatar.jpg', 'cover.jpg']) {
          try {
            await deleteObject(ref(storage, `users/${uid}/${filename}`));
          } catch {
            // Ignore when file does not exist or Storage is not provisioned
          }
        }

        // 4. Delete root user profile document
        await deleteDoc(doc(db, 'users', uid));
      }

      // 5. Delete Auth account & clear UID-scoped and legacy local storage
      await deleteUser(firebaseUser);
      localStorage.removeItem(`${LOCAL_LIBRARY_KEY_PREFIX}${uid}`);
      localStorage.removeItem(LEGACY_LOCAL_LIBRARY_KEY);
      localStorage.removeItem(GUEST_PREMIUM_KEY);
      localStorage.removeItem(`kongofy_pending_username_${uid}`);
      setProfile(null);
      return true;
    } catch (error) {
      setProfileError(mapFirebaseAuthError(error, language));
      return false;
    }
  };

  // Client code NEVER simulates paid checkouts; only free cancellation is allowed client-side.
  const selectPremiumPlan = async (plan: PremiumPlanId): Promise<boolean> => {
    if (plan === 'free') {
      return cancelPremiumSubscription();
    }
    return false;
  };

  const cancelPremiumSubscription = async (): Promise<boolean> => {
    setProfileError(null);
    localStorage.setItem(GUEST_PREMIUM_KEY, 'free');
    if (firebaseUser && profile) {
      setProfile({ ...profile, isPremium: false, premiumPlan: 'free' });
      if (firebaseUser.emailVerified) {
        const path = `users/${firebaseUser.uid}`;
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid), {
            isPremium: false,
            premiumPlan: 'free',
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, path);
          return false;
        }
      }
    }
    return true;
  };

  const revokeSession = async (sessionId: string): Promise<boolean> => {
    if (!firebaseUser || !firebaseUser.emailVerified) return false;
    setProfileError(null);
    const path = `users/${firebaseUser.uid}/sessions/${sessionId}`;
    try {
      await deleteDoc(doc(db, 'users', firebaseUser.uid, 'sessions', sessionId));
      await removeFcmDeviceToken({
        uid: firebaseUser.uid,
        sessionId,
        revokeBrowserToken: sessionId === currentSessionId,
      });
      if (sessionId === currentSessionId) {
        await logout();
      }
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
      return false;
    }
  };

  const revokeAllOtherSessions = async (): Promise<number> => {
    if (!firebaseUser || !firebaseUser.emailVerified) return 0;
    setProfileError(null);
    const path = `users/${firebaseUser.uid}/sessions`;
    try {
      const sessionsQuery = query(
        collection(db, 'users', firebaseUser.uid, 'sessions'),
        where('ownerId', '==', firebaseUser.uid),
        limit(100),
      );
      const snap = await getDocs(sessionsQuery);
      let revokedCount = 0;
      for (const docSnap of snap.docs) {
        const d = docSnap.data() as { sessionId?: string };
        if (d.sessionId && d.sessionId !== currentSessionId) {
          await deleteDoc(docSnap.ref);
          await removeFcmDeviceToken({
            uid: firebaseUser.uid,
            sessionId: d.sessionId,
            revokeBrowserToken: false,
          });
          revokedCount += 1;
        }
      }
      return revokedCount;
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
      return 0;
    }
  };

  const submitSupportReport = async (
    category: SupportReportCategory,
    subject: string,
    message: string,
  ): Promise<boolean> => {
    setProfileError(null);
    const cleanSubject = subject.trim().slice(0, 120);
    const cleanMessage = message.trim().slice(0, 1000);
    if (!cleanSubject || !cleanMessage) {
      setProfileError(
        language === 'fr'
          ? 'Veuillez saisir un objet et une description détaillée.'
          : 'Please enter a subject and detailed description.',
      );
      return false;
    }
    if (!firebaseUser || !firebaseUser.emailVerified) {
      // Guest or unverified fallback: compose mailto link cleanly without window.open
      return true;
    }
    const reportId = `rep_${Date.now().toString(36)}`;
    const path = `users/${firebaseUser.uid}/supportReports/${reportId}`;
    try {
      await setDoc(doc(db, 'users', firebaseUser.uid, 'supportReports', reportId), {
        ownerId: firebaseUser.uid,
        category,
        subject: cleanSubject,
        message: cleanMessage,
        createdAt: serverTimestamp(),
      });
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
      return false;
    }
  };

  const logout = async () => {
    clearAuthFeedback();
    clearProfileError();
    if (firebaseUser && firebaseUser.emailVerified) {
      if (profile) {
        await syncPublicProfileDocument(firebaseUser, profile, false);
      }
      await removeFcmDeviceToken({
        uid: firebaseUser.uid,
        sessionId: currentSessionId,
        revokeBrowserToken: true,
      });
      try {
        await deleteDoc(doc(db, 'users', firebaseUser.uid, 'sessions', currentSessionId));
      } catch {
        // Non-blocking session cleanup on logout
      }
    }
    await signOut(auth);
    setProfile(null);
    setSessions([]);
  };

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        profile,
        language,
        appearanceTheme,
        darkMode,
        audioQuality,
        autoplayNext,
        dataSaverMode,
        explicitContentAllowed,
        t: TRANSLATIONS[language],
        authError,
        authMessage,
        isLoadingAuth,
        profileLoading,
        profileError,
        sessions,
        currentSessionId,
        sessionsLoading,
        clearAuthFeedback,
        clearProfileError,
        setLanguage,
        setAppearanceTheme,
        setDarkMode,
        setAudioQuality,
        setAutoplayNext,
        setDataSaverMode,
        setExplicitContentAllowed,
        signInWithGoogle,
        signInWithApple,
        signInWithEmail,
        signUpWithEmail,
        sendPasswordReset,
        resendVerification,
        refreshEmailVerificationStatus,
        checkUsernameAvailability,
        uploadProfileImage,
        updateUserProfile,
        changeUserEmail,
        changeUserPassword,
        deleteUserAccount,
        selectPremiumPlan,
        cancelPremiumSubscription,
        revokeSession,
        revokeAllOtherSessions,
        submitSupportReport,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
