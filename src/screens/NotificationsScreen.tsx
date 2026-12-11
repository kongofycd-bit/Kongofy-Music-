import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BellOff,
  CheckCheck,
  Headphones,
  Lock,
  MessageCircle,
  Music2,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationsContext';
import { getLocaleForLanguage } from '../i18n/translations';
import { DeepLinkScreen, NotificationCategory, UserNotification } from '../types/music';
import { toMillis } from '../utils/messagingUtils';

interface NotificationsScreenProps {
  onBack: () => void;
  onRequireAuth: () => void;
  onOpenPreferences: () => void;
  onDeepLink: (screen: DeepLinkScreen, targetId?: string) => void;
}

type CategoryFilter = 'all' | NotificationCategory;

function formatNotificationTime(raw: unknown, locale: string): string {
  const ms = toMillis(raw);
  if (!ms) return '';
  return new Date(ms).toLocaleString(locale, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const NotificationsScreen: React.FC<NotificationsScreenProps> = ({
  onBack,
  onRequireAuth,
  onOpenPreferences,
  onDeepLink,
}) => {
  const { firebaseUser, profile, language, t } = useAuth();
  const {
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
  } = useNotifications();

  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const locale = getLocaleForLanguage(language);
  const isVerifiedSignedIn = Boolean(firebaseUser && firebaseUser.emailVerified);

  const filtered = useMemo(() => {
    if (categoryFilter === 'all') return visibleNotifications;
    return visibleNotifications.filter((n) => n.category === categoryFilter);
  }, [visibleNotifications, categoryFilter]);

  const tabs: Array<{ id: CategoryFilter; label: string }> = [
    { id: 'all', label: t.notifications.allTab },
    { id: 'music', label: t.notifications.musicTab },
    { id: 'social', label: t.notifications.socialTab },
    { id: 'podcast', label: t.notifications.podcastTab },
    { id: 'kongofy', label: t.notifications.kongofyTab },
  ];

  const getCategoryIcon = (category: NotificationCategory) => {
    switch (category) {
      case 'music':
        return <Music2 className="w-5 h-5 text-[#00E640]" />;
      case 'social':
        return <MessageCircle className="w-5 h-5 text-[#00E640]" />;
      case 'podcast':
        return <Headphones className="w-5 h-5 text-[#00E640]" />;
      case 'kongofy':
        return <Sparkles className="w-5 h-5 text-[#00E640]" />;
    }
  };

  const handleOpenNotification = async (item: UserNotification) => {
    if (!item.read) {
      await markAsRead(item.notificationId);
    }
    onDeepLink(item.deepLinkScreen, item.deepLinkTargetId);
  };

  if (!isVerifiedSignedIn) {
    return (
      <div className="space-y-6 pb-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="w-11 h-11 rounded-2xl bg-[#151515] hover:bg-[#1E1E1E] border border-white/[0.08] flex items-center justify-center text-white cursor-pointer"
            aria-label={t.common.back}
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold font-display text-white">
              {t.notifications.title}
            </h1>
            <p className="text-xs text-zinc-400">{t.notifications.subtitle}</p>
          </div>
        </div>

        <div className="max-w-lg mx-auto bg-[#151515] rounded-3xl border border-white/[0.08] p-7 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#00E640]/15 border border-[#00E640]/30 flex items-center justify-center mx-auto text-[#00E640]">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-white">{t.notifications.authRequiredTitle}</h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            {t.notifications.authRequiredBody}
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="px-6 py-3 rounded-2xl bg-gradient-to-r from-[#00E640] to-[#00B833] text-white font-semibold text-sm hover:brightness-110 transition-all cursor-pointer"
          >
            {t.auth.signIn}
          </button>
        </div>
      </div>
    );
  }

  const pushEnabled = Boolean(
    profile?.notifyPush &&
      pushPermission === 'granted' &&
      vapidConfigured &&
      deviceSupport.browserSupported,
  );
  const hasVapidError = !vapidConfigured || lastPushOutcome?.errorCode === 'MISSING_VAPID_KEY';
  const hasTokenError =
    lastPushOutcome?.errorCode === 'TOKEN_GENERATION_FAILED' ||
    lastPushOutcome?.errorCode === 'SW_REGISTRATION_FAILED';

  return (
    <div className="space-y-6 pb-8 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="w-11 h-11 rounded-2xl bg-[#151515] hover:bg-[#1E1E1E] border border-white/[0.08] flex items-center justify-center text-white cursor-pointer shrink-0"
            aria-label={t.common.back}
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold font-display text-white truncate">
                {t.notifications.title}
              </h1>
              {unreadNotificationsCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#00E640] text-[#050505] text-[11px] font-bold tabular-nums">
                  {unreadNotificationsCount}
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-400 truncate">{t.notifications.subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {unreadNotificationsCount > 0 && (
            <button
              type="button"
              onClick={() => void markAllAsRead()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#151515] hover:bg-[#1E1E1E] border border-white/[0.08] text-xs font-semibold text-white cursor-pointer"
            >
              <CheckCheck className="w-4 h-4 text-[#00E640]" />
              {t.notifications.markAllRead}
            </button>
          )}
          {visibleNotifications.some((n) => n.read) && (
            <button
              type="button"
              onClick={() => void clearReadNotifications()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#151515] hover:bg-[#1E1E1E] border border-white/[0.08] text-xs font-semibold text-zinc-300 hover:text-white cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              {t.notifications.clearRead}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenPreferences}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#151515] hover:bg-[#1E1E1E] border border-white/[0.08] text-xs font-semibold text-white cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#00E640]" />
            {t.notifications.preferencesAction}
          </button>
        </div>
      </div>

      {/* Firebase Cloud Messaging Consent & Device Token Card */}
      <div className="bg-[#121212] rounded-3xl border border-white/[0.08] p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                pushEnabled ? 'bg-[#00E640]/15 text-[#00E640]' : 'bg-white/5 text-zinc-400'
              }`}
            >
              {pushEnabled ? <Bell className="w-5 h-5" /> : <BellOff className="w-5 h-5" />}
            </div>
            <div className="min-w-0 space-y-1">
              <h2 className="text-sm font-bold text-white">{t.notifications.pushCardTitle}</h2>
              <p className="text-xs text-zinc-400 leading-relaxed">
                {deviceSupport.iosRequiresInstall
                  ? t.notifications.iosInstallRequired
                  : !deviceSupport.browserSupported || pushPermission === 'unsupported'
                    ? t.notifications.pushUnsupportedDesc
                    : pushPermission === 'denied'
                      ? t.notifications.pushDeniedDesc
                      : pushEnabled
                        ? t.notifications.pushEnabledDesc
                        : t.notifications.pushPromptDesc}
              </p>
              {pushEnabled && lastPushOutcome?.fcmToken && (
                <p className="text-[11px] text-[#00E640]">{t.notifications.tokenActiveLabel}</p>
              )}
            </div>
          </div>

          {deviceSupport.browserSupported &&
            !hasVapidError &&
            pushPermission !== 'unsupported' &&
            pushPermission !== 'denied' && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {pushEnabled ? (
                  <>
                    <button
                      type="button"
                      disabled={pushRegistering}
                      onClick={() => void refreshPushToken(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/15 text-xs font-semibold text-zinc-200 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${pushRegistering ? 'animate-spin' : ''}`} />
                      {t.notifications.refreshTokenAction}
                    </button>
                    <button
                      type="button"
                      onClick={() => void disablePushNotifications()}
                      className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer"
                    >
                      {t.notifications.disablePushAction}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={pushRegistering}
                    onClick={() => void enablePushNotifications()}
                    className="px-4 py-2.5 rounded-xl bg-[#00E640] text-[#050505] text-xs font-bold hover:brightness-110 disabled:opacity-50 cursor-pointer"
                  >
                    {pushRegistering ? t.common.loading : t.notifications.enablePushAction}
                  </button>
                )}
              </div>
            )}
        </div>

        {hasVapidError && (
          <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-200">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{t.notifications.missingVapidError}</span>
          </div>
        )}

        {!hasVapidError && hasTokenError && (
          <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>{t.notifications.tokenFailedError}</span>
          </div>
        )}
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {tabs.map((tab) => {
          const active = categoryFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategoryFilter(tab.id)}
              className={`px-4 py-2 rounded-2xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#00E640] text-[#050505]'
                  : 'bg-[#151515] text-zinc-300 hover:bg-[#1E1E1E] hover:text-white border border-white/[0.06]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Notifications List */}
      {isLoadingNotifications ? (
        <div className="space-y-3">
          <div className="h-20 rounded-3xl bg-[#121212] animate-pulse" />
          <div className="h-20 rounded-3xl bg-[#121212] animate-pulse" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#121212] rounded-3xl border border-white/[0.06] p-10 text-center space-y-2">
          <Bell className="w-8 h-8 text-zinc-500 mx-auto" />
          <h3 className="text-base font-bold text-white">{t.notifications.emptyTitle}</h3>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">{t.notifications.emptyBody}</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => (
            <div
              key={item.notificationId}
              className={`rounded-3xl border p-4 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                item.read
                  ? 'bg-[#111111] border-white/[0.05]'
                  : 'bg-[#161E18] border-[#00E640]/30'
              }`}
            >
              <button
                type="button"
                onClick={() => void handleOpenNotification(item)}
                className="flex items-start gap-3.5 text-left flex-1 min-w-0 cursor-pointer"
              >
                <div className="w-11 h-11 rounded-2xl bg-[#1B1B1B] border border-white/[0.06] flex items-center justify-center shrink-0">
                  {getCategoryIcon(item.category)}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    {!item.read && (
                      <span className="w-2 h-2 rounded-full bg-[#00E640] shrink-0" />
                    )}
                    <h3 className="text-sm font-bold text-white truncate">{item.title}</h3>
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed">{item.body}</p>
                  <p className="text-[11px] text-zinc-500 tabular-nums">
                    {formatNotificationTime(item.createdAt, locale)}
                  </p>
                </div>
              </button>

              <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                <button
                  type="button"
                  onClick={() => void handleOpenNotification(item)}
                  className="px-3 py-2 rounded-xl bg-white/10 hover:bg-[#00E640] hover:text-[#050505] text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  {t.notifications.openLink}
                </button>
                {!item.read && (
                  <button
                    type="button"
                    onClick={() => void markAsRead(item.notificationId)}
                    title={t.notifications.markRead}
                    aria-label={t.notifications.markRead}
                    className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/15 flex items-center justify-center text-[#00E640] cursor-pointer"
                  >
                    <CheckCheck className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void deleteNotification(item.notificationId)}
                  title={t.notifications.delete}
                  aria-label={t.notifications.delete}
                  className="w-9 h-9 rounded-xl bg-white/5 hover:bg-red-500/20 flex items-center justify-center text-zinc-400 hover:text-red-300 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
