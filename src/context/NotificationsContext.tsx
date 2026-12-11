import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError, isFirestoreOfflineError } from '../firebase/config';
import {
  DeepLinkScreen,
  NotificationCategory,
  NotificationSubType,
  UserNotification,
} from '../types/music';
import {
  BrowserPushPermission,
  PushDeviceSupportReport,
  PushRegistrationOutcome,
  detectPushDeviceSupport,
  detectPushPlatform,
  evaluateStaticPushSupport,
  getBrowserPushPermission,
  getVapidKey,
  isStandalonePwaContext,
  refreshFcmTokenIfGranted,
  removeFcmDeviceToken,
  requestPushConsentAndRegisterToken,
  subscribeForegroundPush,
  triggerConsentedBrowserNotification,
} from '../services/messagingPushService';
import {
  getConversationUnreadForUser,
  isNotificationAllowedByPreferences,
  toMillis,
} from '../utils/messagingUtils';
import { detectDeviceDescriptor, useAuth } from './AuthContext';
import { useMessaging } from './MessagingContext';

interface NotificationsContextValue {
  notifications: UserNotification[];
  visibleNotifications: UserNotification[];
  unreadNotificationsCount: number;
  isLoadingNotifications: boolean;
  pushPermission: BrowserPushPermission;
  pushRegistering: boolean;
  vapidConfigured: boolean;
  deviceSupport: PushDeviceSupportReport;
  lastPushOutcome: PushRegistrationOutcome | null;
  enablePushNotifications: () => Promise<PushRegistrationOutcome>;
  disablePushNotifications: () => Promise<void>;
  refreshPushToken: (forceSync?: boolean) => Promise<PushRegistrationOutcome>;
  markAsRead: (notificationId: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteNotification: (notificationId: string) => Promise<void>;
  clearReadNotifications: () => Promise<void>;
  createNotificationRecord: (input: {
    notificationId?: string;
    category: NotificationCategory;
    subType: NotificationSubType;
    title: string;
    body: string;
    deepLinkScreen: DeepLinkScreen;
    deepLinkTargetId?: string;
  }) => Promise<void>;
}

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

const INITIAL_NOTIF_SYNC_PREFIX = 'kongofy_notif_seeded_v1_';
const TOKEN_REFRESH_INTERVAL_MS = 6 * 60 * 60 * 1000;

export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const { authReady, firebaseUser, profile, currentSessionId, updateUserProfile, language } =
    useAuth();
  const { visibleConversations } = useMessaging();

  const vapidConfigured = Boolean(getVapidKey());

  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [isLoadingNotifications, setIsLoadingNotifications] = useState(false);
  const [pushPermission, setPushPermission] = useState<BrowserPushPermission>(() =>
    getBrowserPushPermission(),
  );
  const [pushRegistering, setPushRegistering] = useState(false);
  const [lastPushOutcome, setLastPushOutcome] = useState<PushRegistrationOutcome | null>(null);
  const [deviceSupport, setDeviceSupport] = useState<PushDeviceSupportReport>(() =>
    evaluateStaticPushSupport({
      platform: detectPushPlatform(),
      isStandalonePwa: isStandalonePwaContext(),
      hasNotificationApi: typeof window !== 'undefined' && 'Notification' in window,
      hasServiceWorker: typeof navigator !== 'undefined' && 'serviceWorker' in navigator,
      hasPushManager: typeof window !== 'undefined' && 'PushManager' in window,
      fcmSdkSupported: typeof window !== 'undefined' && 'PushManager' in window,
      vapidKey: getVapidKey(),
    }),
  );

  const alertedMessageKeysRef = useRef<Set<string>>(new Set());
  const lastTokenRefreshAttemptRef = useRef<number>(0);

  const uid = firebaseUser?.uid || '';
  const isVerifiedSignedIn = Boolean(authReady && firebaseUser && firebaseUser.emailVerified);

  // 0. Probe exact browser & multi-device FCM support on mount
  useEffect(() => {
    let active = true;
    void detectPushDeviceSupport().then((report) => {
      if (active) {
        setDeviceSupport(report);
        setPushPermission(getBrowserPushPermission());
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // 1. Live Firestore listener for /users/{uid}/notifications
  useEffect(() => {
    if (!isVerifiedSignedIn || !uid) {
      setNotifications([]);
      setIsLoadingNotifications(false);
      return;
    }

    setIsLoadingNotifications(true);
    const path = `users/${uid}/notifications`;
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(80));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: UserNotification[] = [];
        snap.forEach((docSnap) => {
          list.push(docSnap.data() as UserNotification);
        });
        list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setNotifications(list);
        setIsLoadingNotifications(false);
      },
      (error) => {
        setIsLoadingNotifications(false);
        if (isFirestoreOfflineError(error)) {
          return;
        }
        handleFirestoreError(error, OperationType.LIST, path);
      },
    );

    return unsubscribe;
  }, [isVerifiedSignedIn, uid]);

  // 2. Sync starter personalized music, podcast & Kongofy platform notifications ONCE per UID
  useEffect(() => {
    if (!isVerifiedSignedIn || !uid || !profile) return;
    const syncFlagKey = `${INITIAL_NOTIF_SYNC_PREFIX}${uid}`;
    if (localStorage.getItem(syncFlagKey) === '1') return;
    localStorage.setItem(syncFlagKey, '1');

    const isEn = language === 'en';
    const candidates: Array<{
      notificationId: string;
      category: NotificationCategory;
      subType: NotificationSubType;
      title: string;
      body: string;
      deepLinkScreen: DeepLinkScreen;
      deepLinkTargetId?: string;
    }> = [
      {
        notificationId: 'notif_music_release_track_7',
        category: 'music',
        subType: 'new_release',
        title: isEn ? 'New Kongo Release' : 'Nouvelle sortie Kongo',
        body: isEn
          ? 'Loketo Masamba dropped "Kinshasa Sous Les Étoiles (Live)".'
          : 'Loketo Masamba vient de publier « Kinshasa Sous Les Étoiles (Live) ».',
        deepLinkScreen: 'track',
        deepLinkTargetId: 'track-7',
      },
      {
        notificationId: 'notif_music_album_fleuve',
        category: 'music',
        subType: 'new_album',
        title: isEn ? 'New Album Available' : 'Nouvel album disponible',
        body: isEn
          ? 'Stream "Fleuve Kongo" by Mamie Nsuka in Hi-Fi.'
          : 'Écoutez « Fleuve Kongo » de Mamie Nsuka en haute fidélité.',
        deepLinkScreen: 'album',
        deepLinkTargetId: 'album-fleuve-kongo',
      },
      {
        notificationId: 'notif_music_playlist_rumba',
        category: 'music',
        subType: 'new_playlist',
        title: isEn ? 'Editorial Playlist Updated' : 'Playlist recommandée mise à jour',
        body: isEn
          ? 'Rumba Éternelle now features 5 essential Kongo classics.'
          : 'Rumba Éternelle accueille de nouveaux classiques congolais.',
        deepLinkScreen: 'playlist',
        deepLinkTargetId: 'pl-rumba-eternelle',
      },
      {
        notificationId: 'notif_podcast_ep_1',
        category: 'podcast',
        subType: 'new_episode',
        title: isEn ? 'New Podcast Episode' : 'Nouvel épisode de podcast',
        body: isEn
          ? 'Studio Kinshasa: The Golden Guitars of Gombe.'
          : 'Studio Kinshasa : Les guitares d’or de la Gombe.',
        deepLinkScreen: 'podcast',
        deepLinkTargetId: 'ep-1',
      },
      {
        notificationId: 'notif_kongofy_welcome',
        category: 'kongofy',
        subType: 'official_announcement',
        title: isEn ? 'Kongofy Messaging & Alerts Live' : 'Messagerie & alertes Kongofy activées',
        body: isEn
          ? 'Share tracks, albums, and chat securely across all your devices.'
          : 'Partagez vos titres, albums et discutez en toute sécurité sur tous vos appareils.',
        deepLinkScreen: 'messages',
      },
    ];

    void (async () => {
      for (const item of candidates) {
        if (!isNotificationAllowedByPreferences(item.subType, profile)) continue;
        try {
          await setDoc(
            doc(db, 'users', uid, 'notifications', item.notificationId),
            {
              ownerId: uid,
              notificationId: item.notificationId,
              category: item.category,
              subType: item.subType,
              title: item.title.slice(0, 120),
              body: item.body.slice(0, 300),
              read: false,
              deepLinkScreen: item.deepLinkScreen,
              ...(item.deepLinkTargetId
                ? { deepLinkTargetId: item.deepLinkTargetId.slice(0, 128) }
                : {}),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          );
        } catch {
          // Non-blocking starter notification creation
        }
      }
    })();
  }, [isVerifiedSignedIn, uid, profile?.uid]);

  // 3. Real-time incoming message -> social notification + consented push alert
  useEffect(() => {
    if (!isVerifiedSignedIn || !uid || !profile) return;

    for (const conv of visibleConversations) {
      const unread = getConversationUnreadForUser(conv, uid);
      if (unread <= 0 || conv.lastMessageSenderId === uid) continue;

      const lastMsgMs = toMillis(conv.lastMessageAt) || Date.now();
      const alertKey = `msg_${conv.conversationId}_${lastMsgMs}`
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 120);
      if (alertedMessageKeysRef.current.has(alertKey)) continue;
      alertedMessageKeysRef.current.add(alertKey);

      const senderName =
        conv.participantAId === conv.lastMessageSenderId
          ? conv.participantAName
          : conv.participantBName;
      const title =
        language === 'en' ? `New message from ${senderName}` : `Nouveau message de ${senderName}`;
      const body =
        conv.lastMessageText ||
        (language === 'en' ? 'Shared a music item' : 'A partagé un contenu musical');

      void setDoc(
        doc(db, 'users', uid, 'notifications', alertKey),
        {
          ownerId: uid,
          notificationId: alertKey,
          category: 'social',
          subType: 'new_message',
          title: title.slice(0, 120),
          body: body.slice(0, 300),
          read: false,
          deepLinkScreen: 'messages',
          deepLinkTargetId: conv.conversationId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      ).catch(() => {});

      triggerConsentedBrowserNotification({
        notifyPushEnabled: Boolean(profile.notifyPush && vapidConfigured),
        title,
        body,
      });
    }
  }, [isVerifiedSignedIn, uid, visibleConversations, profile?.notifyPush, vapidConfigured, language]);

  // 4. Silent FCM Token Refresh when user already granted push & enabled notifyPush
  useEffect(() => {
    if (!isVerifiedSignedIn || !uid || !profile?.notifyPush || !vapidConfigured) return;
    if (getBrowserPushPermission() !== 'granted') return;

    const runRefresh = () => {
      const now = Date.now();
      if (now - lastTokenRefreshAttemptRef.current < TOKEN_REFRESH_INTERVAL_MS) return;
      lastTokenRefreshAttemptRef.current = now;
      const { deviceLabel, deviceType } = detectDeviceDescriptor();
      void refreshFcmTokenIfGranted({
        uid,
        emailVerified: true,
        sessionId: currentSessionId,
        deviceLabel,
        deviceType,
      }).then((outcome) => {
        setLastPushOutcome(outcome);
        setPushPermission(outcome.permission);
      });
    };

    runRefresh();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        runRefresh();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [isVerifiedSignedIn, uid, profile?.notifyPush, vapidConfigured, currentSessionId]);

  // 5. Foreground Firebase Cloud Messaging listener (respects explicit push consent + VAPID config)
  useEffect(() => {
    if (!isVerifiedSignedIn || !uid || !profile?.notifyPush || !vapidConfigured) return;
    let unsub: (() => void) | null = null;
    let active = true;

    void subscribeForegroundPush(async (payload) => {
      if (!active) return;
      const notificationId =
        payload.notificationId ||
        `fcm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      const screen = (payload.deepLinkScreen || 'explore') as DeepLinkScreen;
      const category: NotificationCategory =
        payload.category === 'music' ||
        payload.category === 'social' ||
        payload.category === 'podcast' ||
        payload.category === 'kongofy'
          ? payload.category
          : 'kongofy';
      const subType: NotificationSubType =
        category === 'social'
          ? 'new_message'
          : category === 'podcast'
            ? 'podcast_announcement'
            : category === 'music'
              ? 'new_release'
              : 'platform_update';

      await createNotificationRecord({
        notificationId,
        category,
        subType,
        title: payload.title,
        body: payload.body || 'Kongofy Music',
        deepLinkScreen: screen,
        deepLinkTargetId: payload.deepLinkTargetId,
      });
    }).then((fn) => {
      unsub = fn;
    });

    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, [isVerifiedSignedIn, uid, profile?.notifyPush, vapidConfigured]);

  const visibleNotifications = useMemo(
    () => notifications.filter((item) => isNotificationAllowedByPreferences(item.subType, profile)),
    [notifications, profile],
  );

  const unreadNotificationsCount = useMemo(
    () => visibleNotifications.filter((n) => !n.read).length,
    [visibleNotifications],
  );

  const enablePushNotifications = async (): Promise<PushRegistrationOutcome> => {
    if (!uid || !firebaseUser) {
      return {
        permission: getBrowserPushPermission(),
        fcmToken: null,
        swRegistered: false,
        vapidConfigured,
        errorCode: 'UNVERIFIED_ACCOUNT',
      };
    }
    setPushRegistering(true);
    try {
      const { deviceLabel, deviceType } = detectDeviceDescriptor();
      const outcome = await requestPushConsentAndRegisterToken({
        uid,
        emailVerified: firebaseUser.emailVerified,
        sessionId: currentSessionId,
        deviceLabel,
        deviceType,
      });
      setPushPermission(outcome.permission);
      setLastPushOutcome(outcome);
      if (outcome.permission === 'granted' && outcome.fcmToken) {
        await updateUserProfile({ notifyPush: true });
      }
      return outcome;
    } finally {
      setPushRegistering(false);
    }
  };

  const refreshPushToken = async (forceSync = true): Promise<PushRegistrationOutcome> => {
    if (!uid || !firebaseUser) {
      return {
        permission: getBrowserPushPermission(),
        fcmToken: null,
        swRegistered: false,
        vapidConfigured,
        errorCode: 'UNVERIFIED_ACCOUNT',
      };
    }
    setPushRegistering(true);
    try {
      const { deviceLabel, deviceType } = detectDeviceDescriptor();
      const outcome = await refreshFcmTokenIfGranted({
        uid,
        emailVerified: firebaseUser.emailVerified,
        sessionId: currentSessionId,
        deviceLabel,
        deviceType,
        forceSync,
      });
      setPushPermission(outcome.permission);
      setLastPushOutcome(outcome);
      return outcome;
    } finally {
      setPushRegistering(false);
    }
  };

  const disablePushNotifications = async () => {
    if (uid && firebaseUser?.emailVerified) {
      await removeFcmDeviceToken({
        uid,
        sessionId: currentSessionId,
        revokeBrowserToken: true,
      });
    }
    setLastPushOutcome(null);
    await updateUserProfile({ notifyPush: false });
  };

  const markAsRead = async (notificationId: string) => {
    if (!isVerifiedSignedIn || !uid) return;
    const path = `users/${uid}/notifications/${notificationId}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'notifications', notificationId), {
        read: true,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const markAllAsRead = async () => {
    if (!isVerifiedSignedIn || !uid) return;
    const unreadList = notifications.filter((n) => !n.read).slice(0, 100);
    if (unreadList.length === 0) return;
    const path = `users/${uid}/notifications`;
    try {
      const batch = writeBatch(db);
      for (const item of unreadList) {
        batch.update(doc(db, 'users', uid, 'notifications', item.notificationId), {
          read: true,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const deleteNotification = async (notificationId: string) => {
    if (!isVerifiedSignedIn || !uid) return;
    const path = `users/${uid}/notifications/${notificationId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'notifications', notificationId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const clearReadNotifications = async () => {
    if (!isVerifiedSignedIn || !uid) return;
    const readList = notifications.filter((n) => n.read).slice(0, 100);
    if (readList.length === 0) return;
    const path = `users/${uid}/notifications`;
    try {
      const batch = writeBatch(db);
      for (const item of readList) {
        batch.delete(doc(db, 'users', uid, 'notifications', item.notificationId));
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const createNotificationRecord = async (input: {
    notificationId?: string;
    category: NotificationCategory;
    subType: NotificationSubType;
    title: string;
    body: string;
    deepLinkScreen: DeepLinkScreen;
    deepLinkTargetId?: string;
  }) => {
    if (!isVerifiedSignedIn || !uid) return;
    if (!isNotificationAllowedByPreferences(input.subType, profile)) return;

    const notificationId =
      input.notificationId ||
      `ntf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const path = `users/${uid}/notifications/${notificationId}`;
    try {
      await setDoc(doc(db, 'users', uid, 'notifications', notificationId), {
        ownerId: uid,
        notificationId,
        category: input.category,
        subType: input.subType,
        title: input.title.trim().slice(0, 120) || 'Kongofy Music',
        body: input.body.trim().slice(0, 300) || 'Feel the Kongo Sound',
        read: false,
        deepLinkScreen: input.deepLinkScreen,
        ...(input.deepLinkTargetId
          ? { deepLinkTargetId: input.deepLinkTargetId.slice(0, 128) }
          : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  };

  return (
    <NotificationsContext.Provider
      value={{
        notifications,
        visibleNotifications,
        unreadNotificationsCount,
        isLoadingNotifications,
        pushPermission,
        pushRegistering,
        vapidConfigured,
        deviceSupport,
        lastPushOutcome,
        enablePushNotifications,
        disablePushNotifications,
        refreshPushToken,
        markAsRead,
        markAllAsRead,
        deleteNotification,
        clearReadNotifications,
        createNotificationRecord,
      }}
    >
      {children}
    </NotificationsContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationsContext);
  if (!ctx) {
    throw new Error('useNotifications must be used inside NotificationsProvider');
  }
  return ctx;
}
