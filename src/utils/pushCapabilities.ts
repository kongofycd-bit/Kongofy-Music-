export type BrowserPushPermission = 'granted' | 'denied' | 'default' | 'unsupported';

export type PushPlatform = 'ios' | 'android' | 'desktop';

export type PushErrorCode =
  | 'MISSING_VAPID_KEY'
  | 'IOS_INSTALL_REQUIRED'
  | 'BROWSER_UNSUPPORTED'
  | 'PERMISSION_DENIED'
  | 'SW_REGISTRATION_FAILED'
  | 'TOKEN_GENERATION_FAILED'
  | 'UNVERIFIED_ACCOUNT';

export interface PushDeviceSupportReport {
  platform: PushPlatform;
  isStandalonePwa: boolean;
  iosRequiresInstall: boolean;
  browserSupported: boolean;
  vapidConfigured: boolean;
  readyForPush: boolean;
}

export function buildFcmTokenDocId(sessionId: string): string {
  const cleaned = sessionId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || 'default_device';
}

export function getVapidKey(override?: string): string {
  if (typeof override === 'string') {
    return override.trim();
  }
  const raw = import.meta.env ? import.meta.env.VITE_FIREBASE_VAPID_KEY : undefined;
  return typeof raw === 'string' ? raw.trim() : '';
}

export function getBrowserPushPermission(): BrowserPushPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return window.Notification.permission;
}

export function detectPushPlatform(
  userAgent: string = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '',
  maxTouchPoints: number = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0,
  platformHint: string = typeof navigator !== 'undefined' ? navigator.platform || '' : '',
): PushPlatform {
  const isIPhoneOrIPod = /iPhone|iPod/i.test(userAgent);
  const isIPad = /iPad/i.test(userAgent) || (platformHint === 'MacIntel' && maxTouchPoints > 1);
  if (isIPhoneOrIPod || isIPad) {
    return 'ios';
  }
  if (/Android/i.test(userAgent)) {
    return 'android';
  }
  return 'desktop';
}

export function isStandalonePwaContext(): boolean {
  if (typeof window === 'undefined') return false;
  const navStandalone = Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
  const mediaStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  return navStandalone || mediaStandalone;
}

export function evaluateStaticPushSupport(params: {
  platform: PushPlatform;
  isStandalonePwa: boolean;
  hasNotificationApi: boolean;
  hasServiceWorker: boolean;
  hasPushManager: boolean;
  fcmSdkSupported: boolean;
  vapidKey: string;
}): PushDeviceSupportReport {
  const {
    platform,
    isStandalonePwa,
    hasNotificationApi,
    hasServiceWorker,
    hasPushManager,
    fcmSdkSupported,
    vapidKey,
  } = params;

  const hasWebApis = hasNotificationApi && hasServiceWorker && hasPushManager;
  const iosRequiresInstall = platform === 'ios' && (!isStandalonePwa || !hasWebApis);
  const browserSupported = !iosRequiresInstall && hasWebApis && fcmSdkSupported;
  const vapidConfigured = vapidKey.trim().length > 0;

  return {
    platform,
    isStandalonePwa,
    iosRequiresInstall,
    browserSupported,
    vapidConfigured,
    readyForPush: browserSupported && vapidConfigured,
  };
}
