import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  AtSign,
  Bell,
  BellRing,
  Check,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Crown,
  Disc3,
  Edit3,
  Eye,
  FileText,
  Globe,
  HardDrive,
  Headphones,
  HelpCircle,
  History,
  Info,
  KeyRound,
  Languages,
  LifeBuoy,
  ListMusic,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Megaphone,
  MessageSquarePlus,
  Mic2,
  Moon,
  Palette,
  Phone,
  Shield,
  ShieldCheck,
  Sliders,
  Smartphone,
  Sparkles,
  Trash2,
  User as UserIcon,
  UserCheck,
  UserX,
} from 'lucide-react';
import { motion } from 'motion/react';
import { ProfileEditModal } from '../components/profile/ProfileEditModal';
import { SettingsDetailPanels } from '../components/settings/SettingsDetailPanels';
import {
  IosInlineToggleRow,
  IosRowButton,
  IosSectionGroup,
  SettingsPageId,
} from '../components/settings/SettingsPrimitives';
import { useAuth } from '../context/AuthContext';
import { LANGUAGE_LABELS } from '../i18n/translations';
import { isValidHttpsUrl } from '../utils/profileValidation';
import { calculateKongofyStorageUsage, formatStorageBytes } from '../utils/storageMetrics';

interface SettingsScreenProps {
  initialPage?: SettingsPageId;
  onBack: () => void;
  onOpenPremium: () => void;
  onRequireAuth: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  initialPage,
  onBack,
  onOpenPremium,
  onRequireAuth,
}) => {
  const {
    firebaseUser,
    profile,
    language,
    appearanceTheme,
    darkMode,
    setDarkMode,
    audioQuality,
    t,
    sessions,
    deleteUserAccount,
    logout,
    profileError,
    clearProfileError,
  } = useAuth();

  // Desktop/Tablet split selection defaults to 'personal-info'; Mobile starts on root menu unless initialPage is provided
  const [activePage, setActivePage] = useState<SettingsPageId>(initialPage || 'personal-info');
  const [mobileDetailOpen, setMobileDetailOpen] = useState(Boolean(initialPage));

  useEffect(() => {
    if (initialPage) {
      setActivePage(initialPage);
      setMobileDetailOpen(true);
    }
  }, [initialPage]);

  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);

  // Confirmation modals (no window.confirm)
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  const hasPasswordProvider =
    firebaseUser?.providerData.some((p) => p.providerId === 'password') ?? false;

  const storageSizeLabel = formatStorageBytes(calculateKongofyStorageUsage().kongofyBytes);

  const notifySaved = (msg: string) => {
    setSavedNotice(msg);
    window.setTimeout(() => setSavedNotice(null), 3200);
  };

  const openPage = (pageId: SettingsPageId) => {
    setActivePage(pageId);
    setMobileDetailOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    await logout();
    setLoggingOut(false);
    setLogoutModalOpen(false);
    onBack();
  };

  const handleConfirmDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deleteConfirmText.trim().toUpperCase() !== t.settings.labels.deleteKeyword) return;
    setDeletingAccount(true);
    const ok = await deleteUserAccount(deletePassword || undefined);
    setDeletingAccount(false);
    if (ok) {
      setDeleteModalOpen(false);
      onBack();
    }
  };

  const appearanceLabel =
    appearanceTheme === 'emerald'
      ? 'Émeraude'
      : appearanceTheme === 'midnight'
        ? 'Studio Minuit'
        : 'OLED #050505';

  const qualityLabel =
    audioQuality === 'lossless'
      ? '24-bit Lossless'
      : audioQuality === 'standard'
        ? t.settings.labels.standardLabel
        : '320 kbps';

  const settingsMenuContent = (
    <div className="space-y-6">
      {/* Apple iOS-style Top Profile Card */}
      {firebaseUser && profile ? (
        <button
          type="button"
          onClick={() => openPage('personal-info')}
          className="w-full p-4 rounded-2xl bg-[#111111] hover:bg-[#171717] border border-white/[0.07] flex items-center justify-between gap-3.5 text-left transition-colors cursor-pointer shadow-lg shadow-black/30"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-full bg-[#1C1C1C] border border-[#00E640]/40 overflow-hidden flex items-center justify-center shrink-0">
              {profile.photoURL && isValidHttpsUrl(profile.photoURL) ? (
                <img
                  src={profile.photoURL}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-xl font-bold font-display text-[#00E640]">
                  {profile.displayName.slice(0, 1).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-base font-bold font-display text-white truncate">
                {profile.displayName}
              </p>
              <p className="text-xs text-zinc-400 truncate">
                {profile.username ? `@${profile.username} · ` : ''}
                {profile.email}
              </p>
              <p className="text-[11px] font-medium text-[#00E640] mt-0.5">
                {profile.isPremium
                  ? `Kongofy Premium (${profile.premiumPlan})`
                  : t.auth.accountTypes[profile.accountType]}
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
        </button>
      ) : (
        <div className="p-4 rounded-2xl bg-[#111111] border border-white/[0.07] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white">{t.settings.guestModeTitle}</p>
            <p className="text-xs text-zinc-400 mt-0.5">{t.settings.guestModeSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onRequireAuth}
            className="px-3.5 py-2 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold shrink-0 cursor-pointer"
          >
            {t.settings.signInAction}
          </button>
        </div>
      )}

      {/* 1. MON COMPTE */}
      <IosSectionGroup title={t.settings.sections.account}>
        <IosRowButton
          icon={<UserIcon className="w-4 h-4" />}
          label={t.settings.rows.personalInfo}
          value={profile?.displayName}
          active={activePage === 'personal-info'}
          onClick={() => openPage('personal-info')}
        />
        <IosRowButton
          icon={<Edit3 className="w-4 h-4" />}
          label={t.settings.rows.editProfile}
          active={activePage === 'edit-profile'}
          onClick={() => openPage('edit-profile')}
        />
        <IosRowButton
          icon={<Mail className="w-4 h-4" />}
          label={t.settings.rows.emailAddress}
          value={profile?.email}
          active={activePage === 'email'}
          onClick={() => openPage('email')}
        />
        <IosRowButton
          icon={<KeyRound className="w-4 h-4" />}
          label={t.settings.rows.changePassword}
          active={activePage === 'password'}
          onClick={() => openPage('password')}
        />
        <IosRowButton
          icon={<AtSign className="w-4 h-4" />}
          label={t.settings.rows.username}
          value={profile?.username ? `@${profile.username}` : t.settings.labels.undefinedLabel}
          active={activePage === 'username'}
          onClick={() => openPage('username')}
        />
      </IosSectionGroup>

      {/* 2. PRÉFÉRENCES */}
      <IosSectionGroup title={t.settings.sections.preferences}>
        <IosRowButton
          icon={<Globe className="w-4 h-4" />}
          label={t.settings.rows.language}
          value={LANGUAGE_LABELS[language]}
          active={activePage === 'language'}
          onClick={() => openPage('language')}
        />
        <IosRowButton
          icon={<Palette className="w-4 h-4" />}
          label={t.settings.rows.appearance}
          value={appearanceLabel}
          active={activePage === 'appearance'}
          onClick={() => openPage('appearance')}
        />
        <IosInlineToggleRow
          icon={<Moon className="w-4 h-4" />}
          label={t.settings.rows.darkMode}
          subtitle={darkMode ? '#050505 OLED' : t.settings.labels.disabled}
          checked={darkMode}
          onToggle={async () => {
            await setDarkMode(!darkMode);
            setActivePage('dark-mode');
            notifySaved(t.settings.saved);
          }}
        />
        <IosRowButton
          icon={<Languages className="w-4 h-4" />}
          label={t.settings.rows.appLanguage}
          value={LANGUAGE_LABELS[language]}
          active={activePage === 'app-language'}
          onClick={() => openPage('app-language')}
        />
        <IosRowButton
          icon={<Headphones className="w-4 h-4" />}
          label={t.settings.rows.audioQuality}
          value={qualityLabel}
          active={activePage === 'audio-quality'}
          onClick={() => openPage('audio-quality')}
        />
        <IosRowButton
          icon={<HardDrive className="w-4 h-4" />}
          label={t.settings.rows.storageManagement}
          value={storageSizeLabel}
          active={activePage === 'storage-management'}
          onClick={() => openPage('storage-management')}
        />
        <IosRowButton
          icon={<Sliders className="w-4 h-4" />}
          label={t.settings.rows.appPreferences}
          active={activePage === 'app-preferences'}
          onClick={() => openPage('app-preferences')}
        />
      </IosSectionGroup>

      {/* 3. NOTIFICATIONS (All 7 categories + Push) */}
      <IosSectionGroup title={t.settings.sections.notifications}>
        <IosRowButton
          icon={<BellRing className="w-4 h-4" />}
          label={t.settings.rows.pushNotifications}
          value={profile?.notifyPush ? t.settings.labels.enabled : t.settings.labels.disabled}
          active={activePage === 'notifications-push'}
          onClick={() => openPage('notifications-push')}
        />
        <IosRowButton
          icon={<Sparkles className="w-4 h-4" />}
          label={t.settings.rows.newReleases}
          value={
            (profile?.notifyNewReleases ?? true)
              ? t.settings.labels.enabled
              : t.settings.labels.disabled
          }
          active={activePage === 'notifications-music'}
          onClick={() => openPage('notifications-music')}
        />
        <IosRowButton
          icon={<UserCheck className="w-4 h-4" />}
          label={t.settings.rows.artistUpdates}
          value={
            (profile?.notifyArtistUpdates ?? true)
              ? t.settings.labels.enabled
              : t.settings.labels.disabled
          }
          active={activePage === 'notifications-artists'}
          onClick={() => openPage('notifications-artists')}
        />
        <IosRowButton
          icon={<Disc3 className="w-4 h-4" />}
          label={t.settings.rows.newAlbums}
          value={
            (profile?.notifyNewAlbums ?? true)
              ? t.settings.labels.enabled
              : t.settings.labels.disabled
          }
          active={activePage === 'notifications-albums'}
          onClick={() => openPage('notifications-albums')}
        />
        <IosRowButton
          icon={<ListMusic className="w-4 h-4" />}
          label={t.settings.rows.playlistUpdates}
          value={
            (profile?.notifyPlaylists ?? true)
              ? t.settings.labels.enabled
              : t.settings.labels.disabled
          }
          active={activePage === 'notifications-playlists'}
          onClick={() => openPage('notifications-playlists')}
        />
        <IosRowButton
          icon={<Mic2 className="w-4 h-4" />}
          label={t.settings.rows.podcastUpdates}
          value={
            profile?.notifyPodcasts ? t.settings.labels.enabled : t.settings.labels.disabled
          }
          active={activePage === 'notifications-podcasts'}
          onClick={() => openPage('notifications-podcasts')}
        />
        <IosRowButton
          icon={<Megaphone className="w-4 h-4" />}
          label={t.settings.rows.announcements}
          value={
            (profile?.notifyAnnouncements ?? true)
              ? t.settings.labels.enabled
              : t.settings.labels.disabled
          }
          active={activePage === 'notifications-announcements'}
          onClick={() => openPage('notifications-announcements')}
        />
        <IosRowButton
          icon={<Crown className="w-4 h-4" />}
          label={t.settings.rows.premiumUpdates}
          value={
            (profile?.notifyPremiumUpdates ?? true)
              ? t.settings.labels.enabled
              : t.settings.labels.disabled
          }
          active={activePage === 'notifications-premium'}
          onClick={() => openPage('notifications-premium')}
        />
      </IosSectionGroup>

      {/* 4. CONFIDENTIALITÉ */}
      <IosSectionGroup title={t.settings.sections.privacy}>
        <IosRowButton
          icon={<Lock className="w-4 h-4" />}
          label={t.settings.rows.privateAccount}
          value={
            profile?.profileVisibility === 'private'
              ? t.settings.labels.private
              : t.settings.labels.public
          }
          active={activePage === 'privacy-account'}
          onClick={() => openPage('privacy-account')}
        />
        <IosRowButton
          icon={<Activity className="w-4 h-4" />}
          label={t.settings.rows.listeningActivity}
          value={
            (profile?.showListeningActivity ?? true)
              ? t.settings.labels.visible
              : t.settings.labels.hidden
          }
          active={activePage === 'privacy-activity'}
          onClick={() => openPage('privacy-activity')}
        />
        <IosRowButton
          icon={<Eye className="w-4 h-4" />}
          label={t.settings.rows.profileVisibility}
          value={
            profile?.profileVisibility === 'private'
              ? t.settings.labels.private
              : t.settings.labels.public
          }
          active={activePage === 'privacy-visibility'}
          onClick={() => openPage('privacy-visibility')}
        />
        <IosRowButton
          icon={<UserX className="w-4 h-4" />}
          label={t.settings.rows.blockedUsers}
          value={`${profile?.blockedUsers?.length || 0}`}
          active={activePage === 'privacy-blocked'}
          onClick={() => openPage('privacy-blocked')}
        />
      </IosSectionGroup>

      {/* 5. SÉCURITÉ */}
      <IosSectionGroup title={t.settings.sections.security}>
        <IosRowButton
          icon={<ShieldCheck className="w-4 h-4" />}
          label={t.settings.rows.twoFactorAuth}
          value={
            profile?.twoFactorEmailGuard
              ? t.settings.labels.reinforcedLabel
              : t.settings.labels.standardLabel
          }
          active={activePage === 'security-2fa'}
          onClick={() => openPage('security-2fa')}
        />
        <IosRowButton
          icon={<Smartphone className="w-4 h-4" />}
          label={t.settings.rows.connectedDevices}
          value={firebaseUser ? `${sessions.length}` : '0'}
          active={activePage === 'security-devices'}
          onClick={() => openPage('security-devices')}
        />
        <IosRowButton
          icon={<Shield className="w-4 h-4" />}
          label={t.settings.rows.activeSessions}
          value={firebaseUser ? `${sessions.length}` : '0'}
          active={activePage === 'security-sessions'}
          onClick={() => openPage('security-sessions')}
        />
        <IosRowButton
          icon={<History className="w-4 h-4" />}
          label={t.settings.rows.loginHistory}
          active={activePage === 'security-history'}
          onClick={() => openPage('security-history')}
        />
        <IosRowButton
          icon={<LifeBuoy className="w-4 h-4" />}
          label={t.settings.rows.accountRecovery}
          active={activePage === 'security-recovery'}
          onClick={() => openPage('security-recovery')}
        />
      </IosSectionGroup>

      {/* 6. ABONNEMENT */}
      <IosSectionGroup title={t.settings.sections.subscription}>
        <IosRowButton
          icon={<Sparkles className="w-4 h-4" />}
          label={t.settings.rows.kongofyPremium}
          badge={profile?.isPremium ? t.settings.labels.active : undefined}
          value={profile?.isPremium ? profile.premiumPlan : t.settings.labels.freeLabel}
          active={activePage === 'sub-premium'}
          onClick={() => openPage('sub-premium')}
        />
        <IosRowButton
          icon={<Bell className="w-4 h-4" />}
          label={t.settings.rows.subscriptionDetails}
          active={activePage === 'sub-details'}
          onClick={() => openPage('sub-details')}
        />
        <IosRowButton
          icon={<CreditCard className="w-4 h-4" />}
          label={t.settings.rows.paymentMethods}
          active={activePage === 'sub-payment'}
          onClick={() => openPage('sub-payment')}
        />
      </IosSectionGroup>

      {/* 7. SUPPORT */}
      <IosSectionGroup title={t.settings.sections.support}>
        <IosRowButton
          icon={<HelpCircle className="w-4 h-4" />}
          label={t.settings.rows.helpCenter}
          active={activePage === 'support-help'}
          onClick={() => openPage('support-help')}
        />
        <IosRowButton
          icon={<Phone className="w-4 h-4" />}
          label={t.settings.rows.contactKongofy}
          active={activePage === 'support-contact'}
          onClick={() => openPage('support-contact')}
        />
        <IosRowButton
          icon={<MessageSquarePlus className="w-4 h-4" />}
          label={t.settings.rows.reportProblem}
          active={activePage === 'support-report'}
          onClick={() => openPage('support-report')}
        />
        <IosRowButton
          icon={<FileText className="w-4 h-4" />}
          label={t.settings.rows.termsOfService}
          active={activePage === 'support-terms'}
          onClick={() => openPage('support-terms')}
        />
        <IosRowButton
          icon={<Shield className="w-4 h-4" />}
          label={t.settings.rows.privacyPolicy}
          active={activePage === 'support-privacy'}
          onClick={() => openPage('support-privacy')}
        />
        <IosRowButton
          icon={<Info className="w-4 h-4" />}
          label={t.settings.rows.aboutKongofy}
          value="v1.0"
          active={activePage === 'support-about'}
          onClick={() => openPage('support-about')}
        />
      </IosSectionGroup>

      {/* 8. ACCOUNT ACTIONS */}
      {firebaseUser && (
        <IosSectionGroup title={t.settings.sections.accountActions}>
          <IosRowButton
            icon={<LogOut className="w-4 h-4" />}
            label={t.auth.signOut}
            subtitle={t.settings.rows.logoutSubtitle}
            onClick={() => setLogoutModalOpen(true)}
          />
          <IosRowButton
            icon={<Trash2 className="w-4 h-4" />}
            label={t.settings.rows.deleteAccount}
            subtitle={t.settings.rows.deleteAccountSubtitle}
            danger
            onClick={() => {
              clearProfileError();
              setDeleteConfirmText('');
              setDeletePassword('');
              setDeleteModalOpen(true);
            }}
          />
        </IosSectionGroup>
      )}
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="pb-12 space-y-6"
    >
      {/* iOS Top Navigation Header */}
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (mobileDetailOpen) {
                setMobileDetailOpen(false);
              } else {
                onBack();
              }
            }}
            className="min-h-[42px] inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#151515] hover:bg-[#1E1E1E] border border-white/[0.08] text-xs font-semibold text-[#00E640] transition-colors cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="md:hidden">
              {mobileDetailOpen ? t.settings.backToSettings : t.settings.backToProfile}
            </span>
            <span className="hidden md:inline">{t.settings.backToProfile}</span>
          </button>

          <div className="min-w-0 pl-1">
            <h1 className="text-2xl sm:text-3xl font-bold font-display text-white truncate">
              {t.settings.title}
            </h1>
            <p className="hidden sm:block text-xs text-zinc-400 truncate">
              {t.settings.subtitle}
            </p>
          </div>
        </div>

        {savedNotice && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#00E640]/15 border border-[#00E640]/30 text-xs font-semibold text-[#00E640] shrink-0">
            <Check className="w-3.5 h-3.5" />
            <span className="truncate max-w-[180px] sm:max-w-xs">{savedNotice}</span>
          </span>
        )}
      </header>

      {/* Mobile (<768px): Single-column iOS menu OR subpage drilldown */}
      <div className="md:hidden">
        {!mobileDetailOpen ? (
          settingsMenuContent
        ) : (
          <motion.div
            key={activePage}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.18 }}
            className="rounded-3xl bg-[#111111] border border-white/[0.07] p-5"
          >
            <SettingsDetailPanels
              activePage={activePage}
              onOpenEditProfileModal={() => setEditModalOpen(true)}
              onOpenPremium={onOpenPremium}
              onRequireAuth={onRequireAuth}
              onNotifySaved={notifySaved}
            />
          </motion.div>
        )}
      </div>

      {/* Tablet (768px–1199px) & Desktop (1200px+): iOS / iPadOS Split Master-Detail */}
      <div className="hidden md:grid md:grid-cols-12 gap-6 items-start">
        <div className="md:col-span-5 desktop:col-span-5 space-y-6">
          {settingsMenuContent}
        </div>
        <div className="md:col-span-7 desktop:col-span-7 sticky top-6">
          <div className="rounded-3xl bg-[#111111] border border-white/[0.07] p-6 shadow-2xl">
            <SettingsDetailPanels
              activePage={activePage}
              onOpenEditProfileModal={() => setEditModalOpen(true)}
              onOpenPremium={onOpenPremium}
              onRequireAuth={onRequireAuth}
              onNotifySaved={notifySaved}
            />
          </div>
        </div>
      </div>

      {/* Edit Profile Modal */}
      {profile && (
        <ProfileEditModal
          open={editModalOpen}
          profile={profile}
          onClose={() => setEditModalOpen(false)}
          onSaved={() => notifySaved(t.profile.savedConfirmation)}
        />
      )}

      {/* Log Out Confirmation Modal */}
      {logoutModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.auth.signOut}
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#121212] border border-white/10 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center shrink-0">
                <LogOut className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold font-display text-white">
                  {t.settings.labels.confirmLogoutTitle}
                </h3>
                <p className="text-xs text-zinc-400">
                  {t.settings.labels.confirmLogoutBody}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setLogoutModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#191919] text-xs font-semibold text-zinc-300 cursor-pointer"
              >
                {t.settings.labels.cancel}
              </button>
              <button
                type="button"
                disabled={loggingOut}
                onClick={() => void handleConfirmLogout()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {loggingOut && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {t.auth.signOut}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Account Confirmation Modal */}
      {deleteModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.settings.rows.deleteAccount}
        >
          <form
            onSubmit={handleConfirmDeleteAccount}
            className="w-full max-w-md rounded-3xl bg-[#121212] border border-red-500/30 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center gap-3 text-red-400">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h4 className="text-lg font-bold font-display text-white">
                {t.settings.labels.confirmDeleteTitle}
              </h4>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              {t.settings.labels.confirmDeleteBody}
            </p>

            {hasPasswordProvider && (
              <div className="space-y-1.5">
                <label className="text-xs text-zinc-400">
                  {t.settings.labels.currentPasswordLabel}
                </label>
                <input
                  type="password"
                  required
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-10 px-3.5 rounded-xl bg-[#191919] border border-white/10 text-xs text-white focus:outline-none focus:border-red-400"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs text-zinc-400">
                {t.settings.labels.typeDeleteWord}
              </label>
              <input
                type="text"
                required
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder={t.settings.labels.deleteKeyword}
                className="w-full h-10 px-3.5 rounded-xl bg-[#191919] border border-white/10 text-xs text-white focus:outline-none focus:border-red-400"
              />
            </div>

            {profileError && <p className="text-xs text-red-300">{profileError}</p>}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#191919] text-xs font-semibold text-zinc-300 cursor-pointer"
              >
                {t.settings.labels.cancel}
              </button>
              <button
                type="submit"
                disabled={
                  deletingAccount ||
                  deleteConfirmText.trim().toUpperCase() !== t.settings.labels.deleteKeyword
                }
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500 text-white text-xs font-semibold disabled:opacity-45 cursor-pointer"
              >
                {deletingAccount && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {t.settings.labels.confirmDeleteBtn}
              </button>
            </div>
          </form>
        </div>
      )}
    </motion.div>
  );
};
