import { initializeApp, getApps } from 'firebase/app';
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { deleteToken, getMessaging, getToken, isSupported, onMessage } from 'firebase/messaging';
import firebaseConfig from '../../firebase-applet-config.json';
import { OperationType, db, handleFirestoreError, isFirestoreOfflineError } from '../firebase/config';
import {
  BrowserPushPermission,
  PushDeviceSupportReport,
  PushErrorCode,
  PushPlatform,
  buildFcmTokenDocId,
  detectPushPlatform,
  evaluateStaticPushSupport,
  getBrowserPushPermission,
  getVapidKey,
  isStandalonePwaContext,
} from '../utils/pushCapabilities';

export type {
  BrowserPushPermission,
  PushDeviceSupportReport,
  PushErrorCode,
  PushPlatform,
};
export {
  buildFcmTokenDocId,
  detectPushPlatform,
  evaluateStaticPushSupport,
  getBrowserPushPermission,
  getVapidKey,
  isStandalonePwaContext,
};

export interface PushRegistrationOutcome {
  permission: BrowserPushPermission;
  fcmToken: string | null;
  swRegistered: boolean;
  vapidConfigured: boolean;
  refreshed?: boolean;
  errorCode?: PushErrorCode;
  errorMessage?: string;
}

const FCM_CACHE_PREFIX = 'kongofy_fcm_token_v1_';

export async function detectPushDeviceSupport(): Promise<PushDeviceSupportReport> {
  const platform = detectPushPlatform();
  const isStandalonePwa = isStandalonePwaContext();
  const hasNotificationApi = typeof window !== 'undefined' && 'Notification' in window;
  const hasServiceWorker = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  const hasPushManager = typeof window !== 'undefined' && 'PushManager' in window;
  const vapidKey = getVapidKey();

  let fcmSdkSupported = false;
  if (hasNotificationApi && hasServiceWorker && hasPushManager) {
    try {
      fcmSdkSupported = await isSupported();
    } catch {
      fcmSdkSupported = false;
    }
  }

  return evaluateStaticPushSupport({
    platform,
    isStandalonePwa,
    hasNotificationApi,
    hasServiceWorker,
    hasPushManager,
    fcmSdkSupported,
    vapidKey,
  });
}

async function getSupportedMessagingInstance() {
  if (typeof window === 'undefined') return null;
  try {
    const supported = await isSupported();
    if (!supported) return null;
    const app = getApps()[0] || initializeApp(firebaseConfig);
    return getMessaging(app);
  } catch {
    return null;
  }
}

async function registerKongofyPushServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js', {
      scope: '/',
    });
    if (navigator.serviceWorker.ready) {
      await navigator.serviceWorker.ready;
    }
    return registration;
  } catch {
    return null;
  }
}

async function persistFcmTokenRecord(params: {
  uid: string;
  tokenDocId: string;
  fcmToken: string;
  deviceLabel: string;
  deviceType: 'mobile' | 'tablet' | 'desktop';
}): Promise<void> {
  const { uid, tokenDocId, fcmToken, deviceLabel, deviceType } = params;
  const tokenRef = doc(db, 'users', uid, 'fcmTokens', tokenDocId);
  const tokenPath = `users/${uid}/fcmTokens/${tokenDocId}`;
  const cleanLabel = deviceLabel.trim().slice(0, 100) || 'Kongofy Web Device';
  const cleanToken = fcmToken.trim().slice(0, 500);

  try {
    const existingSnap = await getDoc(tokenRef);
    if (existingSnap.exists()) {
      await updateDoc(tokenRef, {
        token: cleanToken,
        deviceLabel: cleanLabel,
        deviceType,
        permission: 'granted',
        enabled: true,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(tokenRef, {
        ownerId: uid,
        tokenId: tokenDocId,
        token: cleanToken,
        deviceLabel: cleanLabel,
        deviceType,
        permission: 'granted',
        enabled: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      localStorage.setItem(`${FCM_CACHE_PREFIX}${uid}_${tokenDocId}`, cleanToken);
    } catch {
      // ignore storage errors
    }
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      return;
    }
    handleFirestoreError(error, OperationType.WRITE, tokenPath);
  }
}

export async function requestPushConsentAndRegisterToken(params: {
  uid: string;
  emailVerified: boolean;
  sessionId: string;
  deviceLabel: string;
  deviceType: 'mobile' | 'tablet' | 'desktop';
}): Promise<PushRegistrationOutcome> {
  const { uid, emailVerified, sessionId, deviceLabel, deviceType } = params;

  if (!uid || !emailVerified) {
    return {
      permission: getBrowserPushPermission(),
      fcmToken: null,
      swRegistered: false,
      vapidConfigured: Boolean(getVapidKey()),
      errorCode: 'UNVERIFIED_ACCOUNT',
    };
  }

  const support = await detectPushDeviceSupport();
  if (support.iosRequiresInstall) {
    return {
      permission: 'unsupported',
      fcmToken: null,
      swRegistered: false,
      vapidConfigured: support.vapidConfigured,
      errorCode: 'IOS_INSTALL_REQUIRED',
    };
  }

  if (!support.browserSupported) {
    return {
      permission: 'unsupported',
      fcmToken: null,
      swRegistered: false,
      vapidConfigured: support.vapidConfigured,
      errorCode: 'BROWSER_UNSUPPORTED',
    };
  }

  const vapidKey = getVapidKey();
  if (!vapidKey) {
    return {
      permission: getBrowserPushPermission(),
      fcmToken: null,
      swRegistered: false,
      vapidConfigured: false,
      errorCode: 'MISSING_VAPID_KEY',
      errorMessage: 'VITE_FIREBASE_VAPID_KEY is missing.',
    };
  }

  let permission: NotificationPermission = window.Notification.permission;
  if (permission === 'default') {
    permission = await window.Notification.requestPermission();
  }

  if (permission !== 'granted') {
    return {
      permission,
      fcmToken: null,
      swRegistered: false,
      vapidConfigured: true,
      errorCode: 'PERMISSION_DENIED',
    };
  }

  const swRegistration = await registerKongofyPushServiceWorker();
  if (!swRegistration) {
    return {
      permission: 'granted',
      fcmToken: null,
      swRegistered: false,
      vapidConfigured: true,
      errorCode: 'SW_REGISTRATION_FAILED',
    };
  }

  const messaging = await getSupportedMessagingInstance();
  if (!messaging) {
    return {
      permission: 'granted',
      fcmToken: null,
      swRegistered: true,
      vapidConfigured: true,
      errorCode: 'BROWSER_UNSUPPORTED',
    };
  }

  let fcmToken: string | null = null;
  try {
    const generated = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: swRegistration,
    });
    fcmToken = generated && generated.trim().length >= 10 ? generated.trim() : null;
  } catch (err) {
    return {
      permission: 'granted',
      fcmToken: null,
      swRegistered: true,
      vapidConfigured: true,
      errorCode: 'TOKEN_GENERATION_FAILED',
      errorMessage: err instanceof Error ? err.message : undefined,
    };
  }

  if (!fcmToken) {
    return {
      permission: 'granted',
      fcmToken: null,
      swRegistered: true,
      vapidConfigured: true,
      errorCode: 'TOKEN_GENERATION_FAILED',
    };
  }

  const tokenDocId = buildFcmTokenDocId(sessionId);
  await persistFcmTokenRecord({
    uid,
    tokenDocId,
    fcmToken,
    deviceLabel,
    deviceType,
  });

  return {
    permission: 'granted',
    fcmToken,
    swRegistered: true,
    vapidConfigured: true,
    refreshed: true,
  };
}

export async function refreshFcmTokenIfGranted(params: {
  uid: string;
  emailVerified: boolean;
  sessionId: string;
  deviceLabel: string;
  deviceType: 'mobile' | 'tablet' | 'desktop';
  forceSync?: boolean;
}): Promise<PushRegistrationOutcome> {
  const { uid, emailVerified, sessionId, deviceLabel, deviceType, forceSync = false } = params;
  const vapidKey = getVapidKey();
  const permission = getBrowserPushPermission();

  if (!uid || !emailVerified) {
    return {
      permission,
      fcmToken: null,
      swRegistered: false,
      vapidConfigured: Boolean(vapidKey),
      errorCode: 'UNVERIFIED_ACCOUNT',
    };
  }
  if (!vapidKey) {
    return {
      permission,
      fcmToken: null,
      swRegistered: false,
      vapidConfigured: false,
      errorCode: 'MISSING_VAPID_KEY',
    };
  }
  if (permission !== 'granted') {
    return {
      permission,
      fcmToken: null,
      swRegistered: false,
      vapidConfigured: true,
      errorCode: permission === 'denied' ? 'PERMISSION_DENIED' : undefined,
    };
  }

  const swRegistration = await registerKongofyPushServiceWorker();
  if (!swRegistration) {
    return {
      permission: 'granted',
      fcmToken: null,
      swRegistered: false,
      vapidConfigured: true,
      errorCode: 'SW_REGISTRATION_FAILED',
    };
  }

  const messaging = await getSupportedMessagingInstance();
  if (!messaging) {
    return {
      permission: 'granted',
      fcmToken: null,
      swRegistered: true,
      vapidConfigured: true,
      errorCode: 'BROWSER_UNSUPPORTED',
    };
  }

  let fcmToken: string | null = null;
  try {
    const token = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: swRegistration,
    });
    fcmToken = token && token.trim().length >= 10 ? token.trim() : null;
  } catch (err) {
    return {
      permission: 'granted',
      fcmToken: null,
      swRegistered: true,
      vapidConfigured: true,
      errorCode: 'TOKEN_GENERATION_FAILED',
      errorMessage: err instanceof Error ? err.message : undefined,
    };
  }

  if (!fcmToken) {
    return {
      permission: 'granted',
      fcmToken: null,
      swRegistered: true,
      vapidConfigured: true,
      errorCode: 'TOKEN_GENERATION_FAILED',
    };
  }

  const tokenDocId = buildFcmTokenDocId(sessionId);
  let previousToken: string | null = null;
  try {
    previousToken = localStorage.getItem(`${FCM_CACHE_PREFIX}${uid}_${tokenDocId}`);
  } catch {
    previousToken = null;
  }

  const tokenChanged = previousToken !== fcmToken;
  if (tokenChanged || forceSync) {
    await persistFcmTokenRecord({
      uid,
      tokenDocId,
      fcmToken,
      deviceLabel,
      deviceType,
    });
  }

  return {
    permission: 'granted',
    fcmToken,
    swRegistered: true,
    vapidConfigured: true,
    refreshed: tokenChanged,
  };
}

export async function removeFcmDeviceToken(params: {
  uid: string;
  sessionId: string;
  revokeBrowserToken?: boolean;
}): Promise<void> {
  const { uid, sessionId, revokeBrowserToken = false } = params;
  if (!uid || !sessionId) return;

  const tokenDocId = buildFcmTokenDocId(sessionId);
  try {
    localStorage.removeItem(`${FCM_CACHE_PREFIX}${uid}_${tokenDocId}`);
  } catch {
    // ignore storage errors
  }

  try {
    await deleteDoc(doc(db, 'users', uid, 'fcmTokens', tokenDocId));
  } catch {
    // Non-blocking cleanup when token document doesn't exist
  }

  if (revokeBrowserToken) {
    const messaging = await getSupportedMessagingInstance();
    if (messaging) {
      try {
        await deleteToken(messaging);
      } catch {
        // Non-blocking when browser already revoked or unsupported
      }
    }
  }
}

export async function subscribeForegroundPush(
  onPayload: (payload: {
    title: string;
    body: string;
    category?: string;
    notificationId?: string;
    deepLinkScreen?: string;
    deepLinkTargetId?: string;
  }) => void,
): Promise<() => void> {
  const messaging = await getSupportedMessagingInstance();
  if (!messaging) {
    return () => {};
  }

  try {
    return onMessage(messaging, (payload) => {
      const title = payload.notification?.title || payload.data?.title || 'Kongofy Music';
      const body = payload.notification?.body || payload.data?.body || '';
      onPayload({
        title,
        body,
        category: payload.data?.category,
        notificationId: payload.data?.notificationId,
        deepLinkScreen: payload.data?.deepLinkScreen,
        deepLinkTargetId: payload.data?.deepLinkTargetId,
      });
    });
  } catch {
    return () => {};
  }
}

export function triggerConsentedBrowserNotification(params: {
  notifyPushEnabled: boolean;
  title: string;
  body: string;
  onClick?: () => void;
}) {
  const { notifyPushEnabled, title, body, onClick } = params;
  if (!notifyPushEnabled) return;
  if (getBrowserPushPermission() !== 'granted') return;
  if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
    return;
  }
  try {
    const n = new window.Notification(title, {
      body,
      icon: '/assets/aistudio/logoremove_afde3e39.png',
    });
    if (onClick) {
      n.onclick = () => {
        window.focus();
        onClick();
        n.close();
      };
    }
  } catch {
    // Ignore blocked notification environments
  }
}
