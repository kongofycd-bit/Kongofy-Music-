import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AtSign,
  BadgeCheck,
  Bell,
  Check,
  Copy,
  CreditCard,
  Database,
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
  Laptop,
  LifeBuoy,
  Loader2,
  Lock,
  Mail,
  MessageSquarePlus,
  Moon,
  Palette,
  Phone,
  Shield,
  ShieldCheck,
  Sliders,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  User as UserIcon,
  UserX,
} from 'lucide-react';
import { multiFactor } from 'firebase/auth';
import { useAuth } from '../../context/AuthContext';
import { useLibrary } from '../../context/LibraryContext';
import { useNotifications } from '../../context/NotificationsContext';
import { OFFICIAL_LOGO_URL } from '../../data/kongoCatalog';
import { LANGUAGE_LABELS, getLocaleForLanguage } from '../../i18n/translations';
import {
  AppearanceTheme,
  AudioQuality,
  LanguageCode,
  PaymentMethodType,
  SupportReportCategory,
} from '../../types/music';
import { PROFILE_LIMITS, USERNAME_REGEX, isValidHttpsUrl } from '../../utils/profileValidation';
import {
  calculateKongofyStorageUsage,
  clearNonEssentialKongofyCache,
  formatStorageBytes,
} from '../../utils/storageMetrics';
import { IosSwitchRow, SettingsPageId } from './SettingsPrimitives';

interface SettingsDetailPanelsProps {
  activePage: SettingsPageId;
  onOpenEditProfileModal: () => void;
  onOpenPremium: () => void;
  onRequireAuth: () => void;
  onNotifySaved: (msg: string) => void;
}

function formatDateLabel(raw: unknown, lang: LanguageCode = 'fr'): string {
  if (!raw) return '—';
  const locale = getLocaleForLanguage(lang);
  if (typeof raw === 'string') {
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime())
      ? raw
      : parsed.toLocaleString(locale, {
          dateStyle: 'medium',
          timeStyle: 'short',
        });
  }
  if (
    typeof raw === 'object' &&
    raw !== null &&
    'toDate' in raw &&
    typeof (raw as { toDate?: () => Date }).toDate === 'function'
  ) {
    return (raw as { toDate: () => Date }).toDate().toLocaleString(locale, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }
  return '—';
}

export const SettingsDetailPanels: React.FC<SettingsDetailPanelsProps> = ({
  activePage,
  onOpenEditProfileModal,
  onOpenPremium,
  onRequireAuth,
  onNotifySaved,
}) => {
  const {
    firebaseUser,
    profile,
    language,
    setLanguage,
    appearanceTheme,
    setAppearanceTheme,
    darkMode,
    setDarkMode,
    audioQuality,
    setAudioQuality,
    autoplayNext,
    setAutoplayNext,
    dataSaverMode,
    setDataSaverMode,
    explicitContentAllowed,
    setExplicitContentAllowed,
    t,
    sessions,
    sessionsLoading,
    revokeSession,
    revokeAllOtherSessions,
    checkUsernameAvailability,
    updateUserProfile,
    changeUserEmail,
    changeUserPassword,
    sendPasswordReset,
    resendVerification,
    refreshEmailVerificationStatus,
    cancelPremiumSubscription,
    submitSupportReport,
    profileError,
    clearProfileError,
  } = useAuth();

  const {
    downloadedTrackIds,
    recentTrackIds,
    clearDownloadedTracks,
    clearListeningHistory,
  } = useLibrary();

  const {
    pushPermission,
    vapidConfigured,
    deviceSupport,
    enablePushNotifications,
    disablePushNotifications,
  } = useNotifications();

  // Email change form
  const [newEmail, setNewEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);

  // Password change form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Username form
  const [usernameInput, setUsernameInput] = useState(profile?.username || '');
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'invalid' | 'taken'>('idle');
  const [savingUsername, setSavingUsername] = useState(false);

  // Blocked users form
  const [blockInput, setBlockInput] = useState('');
  const [savingBlock, setSavingBlock] = useState(false);

  // Push notification browser permission feedback
  const [pushStatusMsg, setPushStatusMsg] = useState<string | null>(null);

  // Security / Revoke sessions & recovery
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [revokingAllOthers, setRevokingAllOthers] = useState(false);
  const [sendingRecovery, setSendingRecovery] = useState(false);
  const [recoverySent, setRecoverySent] = useState(false);

  // Storage management
  const [storageTick, setStorageTick] = useState(0);
  const [clearingStorage, setClearingStorage] = useState(false);
  const [cancelingSub, setCancelingSub] = useState(false);

  // Support report form
  const [reportCategory, setReportCategory] = useState<SupportReportCategory>('playback');
  const [reportSubject, setReportSubject] = useState('');
  const [reportMessage, setReportMessage] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);
  const [reportSent, setReportSent] = useState(false);
  const [copiedSupportEmail, setCopiedSupportEmail] = useState(false);

  // Local validation / inline error
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setLocalError(null);
    setRecoverySent(false);
    clearProfileError();
  }, [activePage]);

  useEffect(() => {
    setUsernameInput(profile?.username || '');
    setUsernameStatus('idle');
  }, [profile?.username]);

  const storageMetrics = calculateKongofyStorageUsage();
  void storageTick;

  const hasPasswordProvider =
    firebaseUser?.providerData.some((p) => p.providerId === 'password') ?? false;
  const enrolledMfaFactors = firebaseUser ? multiFactor(firebaseUser).enrolledFactors : [];

  const handleUsernameCheck = async (val: string) => {
    setUsernameInput(val);
    const cleaned = val.trim().replace(/^@+/, '');
    if (!cleaned || cleaned.toLowerCase() === (profile?.username || '').toLowerCase()) {
      setUsernameStatus('idle');
      return;
    }
    if (!USERNAME_REGEX.test(cleaned)) {
      setUsernameStatus('invalid');
      return;
    }
    setUsernameStatus('checking');
    const res = await checkUsernameAvailability(cleaned);
    setUsernameStatus(res.available ? 'available' : res.reason === 'invalid' ? 'invalid' : 'taken');
  };

  const handleSaveUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      onRequireAuth();
      return;
    }
    const cleaned = usernameInput.trim().replace(/^@+/, '');
    if (!USERNAME_REGEX.test(cleaned)) {
      setLocalError('Utilisez 2 à 40 caractères (lettres, chiffres, _ ou .).');
      return;
    }
    setSavingUsername(true);
    const ok = await updateUserProfile({ username: cleaned });
    setSavingUsername(false);
    if (ok) {
      onNotifySaved(`Nom d'utilisateur @${cleaned} enregistré.`);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      onRequireAuth();
      return;
    }
    setSavingEmail(true);
    const ok = await changeUserEmail(emailPassword, newEmail);
    setSavingEmail(false);
    if (ok) {
      setNewEmail('');
      setEmailPassword('');
      onNotifySaved('Lien de vérification envoyé à votre nouvelle adresse e-mail.');
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      onRequireAuth();
      return;
    }
    if (newPassword !== confirmPassword) {
      setLocalError('Les deux nouveaux mots de passe ne correspondent pas.');
      return;
    }
    setSavingPassword(true);
    const ok = await changeUserPassword(currentPassword, newPassword);
    setSavingPassword(false);
    if (ok) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onNotifySaved('Mot de passe mis à jour avec succès.');
    }
  };

  const handleTogglePush = async () => {
    if (!profile) {
      onRequireAuth();
      return;
    }
    setLocalError(null);
    const isPushEffectivelyActive = Boolean(
      profile.notifyPush &&
        pushPermission === 'granted' &&
        vapidConfigured &&
        deviceSupport.browserSupported,
    );
    const nextValue = !isPushEffectivelyActive;
    if (!nextValue) {
      await disablePushNotifications();
      setPushStatusMsg(t.notifications.disablePushAction);
      onNotifySaved(t.settings.saved);
      return;
    }

    const outcome = await enablePushNotifications();
    if (outcome.errorCode === 'MISSING_VAPID_KEY') {
      setLocalError(t.notifications.missingVapidError);
      return;
    }
    if (outcome.errorCode === 'IOS_INSTALL_REQUIRED') {
      setLocalError(t.notifications.iosInstallRequired);
      return;
    }
    if (outcome.errorCode === 'BROWSER_UNSUPPORTED') {
      setLocalError(t.notifications.pushUnsupportedDesc);
      return;
    }
    if (outcome.permission === 'denied' || outcome.errorCode === 'PERMISSION_DENIED') {
      setLocalError(t.notifications.pushDeniedDesc);
      return;
    }
    if (!outcome.fcmToken) {
      setLocalError(t.notifications.tokenFailedError);
      return;
    }
    setPushStatusMsg(t.notifications.tokenActiveLabel);
    onNotifySaved(t.settings.saved);
  };

  const handleAddBlockedUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      onRequireAuth();
      return;
    }
    const cleaned = blockInput.trim().replace(/^@+/, '').slice(0, 80);
    if (!cleaned) return;
    const current = profile.blockedUsers || [];
    if (current.some((u) => u.toLowerCase() === cleaned.toLowerCase())) {
      setBlockInput('');
      return;
    }
    if (current.length >= 50) {
      setLocalError('Limite de 50 comptes bloqués atteinte.');
      return;
    }
    setSavingBlock(true);
    const ok = await updateUserProfile({ blockedUsers: [...current, cleaned] });
    setSavingBlock(false);
    if (ok) {
      setBlockInput('');
      onNotifySaved(`@${cleaned} ajouté à la liste bloquée.`);
    }
  };

  const handleRemoveBlockedUser = async (handle: string) => {
    if (!profile) return;
    setSavingBlock(true);
    const ok = await updateUserProfile({
      blockedUsers: (profile.blockedUsers || []).filter((u) => u !== handle),
    });
    setSavingBlock(false);
    if (ok) {
      onNotifySaved(`@${handle} retiré de la liste bloquée.`);
    }
  };

  const handleSendReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSubmittingReport(true);
    const ok = await submitSupportReport(reportCategory, reportSubject, reportMessage);
    setSubmittingReport(false);
    if (ok) {
      setReportSent(true);
      setReportSubject('');
      setReportMessage('');
      onNotifySaved('Signalement transmis à l’équipe Kongofy.');
    }
  };

  const renderAuthGateCard = (description: string) => (
    <div className="rounded-2xl bg-[#161616] border border-white/[0.08] p-5 space-y-4">
      <p className="text-sm text-zinc-300 leading-relaxed">{description}</p>
      <button
        type="button"
        onClick={onRequireAuth}
        className="px-4 py-2.5 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold hover:brightness-110 transition-all cursor-pointer"
      >
        {t.settings.signInAction}
      </button>
    </div>
  );

  const renderErrorBanner = () =>
    (localError || profileError) && (
      <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center gap-2.5 text-xs text-red-200">
        <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
        <span>{localError || profileError}</span>
      </div>
    );

  // 1. MON COMPTE
  if (activePage === 'personal-info') {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
            <UserIcon className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-white">
              {t.settings.rows.personalInfo}
            </h3>
            <p className="text-xs text-zinc-400">{t.profile.accountTypeFeaturesTitle}</p>
          </div>
        </div>

        {!firebaseUser || !profile ? (
          renderAuthGateCard(t.settings.guestNotice)
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#141414] border border-white/[0.06] divide-y divide-white/[0.06]">
              <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                <span className="text-xs text-zinc-400">{t.auth.nameLabel}</span>
                <span className="text-sm font-medium text-white truncate">{profile.displayName}</span>
              </div>
              <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                <span className="text-xs text-zinc-400">{t.settings.rows.username}</span>
                <span className="text-sm font-medium text-white">
                  {profile.username ? `@${profile.username}` : t.settings.labels.undefinedLabel}
                </span>
              </div>
              <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                <span className="text-xs text-zinc-400">{t.settings.rows.emailAddress}</span>
                <span className="text-sm font-medium text-white truncate">{profile.email}</span>
              </div>
              <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                <span className="text-xs text-zinc-400">{t.auth.accountTypeLabel}</span>
                <span className="text-sm font-semibold text-[#00E640]">
                  {t.auth.accountTypes[profile.accountType]}
                </span>
              </div>
              <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                <span className="text-xs text-zinc-400">{t.profile.locationLabel}</span>
                <span className="text-sm text-zinc-200">
                  {profile.location || t.settings.labels.undefinedLabel}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenEditProfileModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold hover:brightness-110 transition-all cursor-pointer"
            >
              <Edit3 className="w-4 h-4" />
              {t.profile.editProfile}
            </button>
          </div>
        )}
      </div>
    );
  }

  if (activePage === 'edit-profile') {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
            <Edit3 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-white">
              {t.settings.rows.editProfile}
            </h3>
            <p className="text-xs text-zinc-400">{t.profile.bioLabel}</p>
          </div>
        </div>

        {!firebaseUser || !profile ? (
          renderAuthGateCard(t.settings.guestNotice)
        ) : (
          <div className="rounded-2xl bg-[#141414] border border-white/[0.06] p-5 space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-[#1F1F1F] border border-[#00E640]/40 overflow-hidden flex items-center justify-center shrink-0">
                {profile.photoURL && isValidHttpsUrl(profile.photoURL) ? (
                  <img
                    src={profile.photoURL}
                    alt={profile.displayName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-xl font-bold text-[#00E640]">
                    {profile.displayName.slice(0, 1).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-base font-bold text-white truncate">{profile.displayName}</p>
                <p className="text-xs text-zinc-400 truncate">
                  {profile.bio || t.profile.bioLabel}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenEditProfileModal}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold hover:brightness-110 transition-all cursor-pointer"
            >
              <Edit3 className="w-4 h-4" />
              {t.settings.labels.openFullProfileEditor}
            </button>
          </div>
        )}
      </div>
    );
  }

  if (activePage === 'email') {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-white">
              {t.settings.rows.emailAddress}
            </h3>
            <p className="text-xs text-zinc-400">{t.settings.labels.reauthRequiredNote}</p>
          </div>
        </div>
        {renderErrorBanner()}

        {!firebaseUser || !profile ? (
          renderAuthGateCard(t.settings.guestNotice)
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#141414] border border-white/[0.06] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs text-zinc-400">{t.auth.emailLabel}</p>
                <p className="text-sm font-semibold text-white mt-0.5">{profile.email}</p>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold self-start sm:self-auto ${
                  firebaseUser.emailVerified
                    ? 'bg-[#00E640]/15 text-[#00E640]'
                    : 'bg-amber-400/15 text-amber-300'
                }`}
              >
                <BadgeCheck className="w-3.5 h-3.5" />
                {firebaseUser.emailVerified
                  ? t.settings.labels.verified
                  : t.settings.labels.pendingVerification}
              </span>
            </div>

            {!firebaseUser.emailVerified && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const verified = await refreshEmailVerificationStatus();
                    onNotifySaved(
                      verified
                        ? 'Adresse e-mail vérifiée !'
                        : 'Cliquez d’abord sur le lien reçu par e-mail.',
                    );
                  }}
                  className="px-4 py-2 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold cursor-pointer"
                >
                  {t.auth.checkVerification}
                </button>
                <button
                  type="button"
                  onClick={() => void resendVerification()}
                  className="px-4 py-2 rounded-xl bg-[#191919] border border-white/10 text-zinc-200 text-xs font-semibold cursor-pointer"
                >
                  {t.auth.resendVerification}
                </button>
              </div>
            )}

            <form
              onSubmit={handleEmailSubmit}
              className="rounded-2xl bg-[#141414] border border-white/[0.06] p-5 space-y-4"
            >
              <p className="text-xs font-semibold text-white">Modifier votre adresse e-mail</p>
              <div className="space-y-3">
                <input
                  type="email"
                  required
                  value={newEmail}
                  maxLength={PROFILE_LIMITS.emailMax}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="nouvelle.adresse@exemple.com"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#1B1B1B] border border-white/10 text-sm text-white focus:outline-none focus:border-[#00E640]"
                />
                {hasPasswordProvider && (
                  <input
                    type="password"
                    required
                    value={emailPassword}
                    onChange={(e) => setEmailPassword(e.target.value)}
                    placeholder="Mot de passe actuel pour confirmer"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#1B1B1B] border border-white/10 text-sm text-white focus:outline-none focus:border-[#00E640]"
                  />
                )}
              </div>
              <button
                type="submit"
                disabled={savingEmail}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {savingEmail && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Envoyer le lien de confirmation
              </button>
            </form>
          </div>
        )}
      </div>
    );
  }

  if (activePage === 'password') {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-white">
              {t.settings.rows.changePassword}
            </h3>
            <p className="text-xs text-zinc-400">{t.settings.labels.reauthRequiredNote}</p>
          </div>
        </div>
        {renderErrorBanner()}

        {!firebaseUser ? (
          renderAuthGateCard(t.settings.guestNotice)
        ) : hasPasswordProvider ? (
          <form
            onSubmit={handlePasswordSubmit}
            className="rounded-2xl bg-[#141414] border border-white/[0.06] p-5 space-y-3.5"
          >
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Mot de passe actuel"
              className="w-full h-11 px-3.5 rounded-xl bg-[#1B1B1B] border border-white/10 text-sm text-white focus:outline-none focus:border-[#00E640]"
            />
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Nouveau mot de passe (min. 6 caractères)"
              className="w-full h-11 px-3.5 rounded-xl bg-[#1B1B1B] border border-white/10 text-sm text-white focus:outline-none focus:border-[#00E640]"
            />
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirmer le nouveau mot de passe"
              className="w-full h-11 px-3.5 rounded-xl bg-[#1B1B1B] border border-white/10 text-sm text-white focus:outline-none focus:border-[#00E640]"
            />
            <button
              type="submit"
              disabled={savingPassword}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {savingPassword && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Mettre à jour le mot de passe
            </button>
          </form>
        ) : (
          <div className="rounded-2xl bg-[#141414] border border-white/[0.06] p-5 text-sm text-zinc-300 leading-relaxed">
            Votre compte utilise l’authentification fédérée (Google ou Apple). Gérez votre mot de passe directement auprès de votre fournisseur de connexion.
          </div>
        )}
      </div>
    );
  }

  if (activePage === 'username') {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
            <AtSign className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-white">
              {t.settings.rows.username} (@username)
            </h3>
            <p className="text-xs text-zinc-400">{t.library.syncLive}</p>
          </div>
        </div>
        {renderErrorBanner()}

        {!firebaseUser || !profile ? (
          renderAuthGateCard(t.settings.guestNotice)
        ) : (
          <form
            onSubmit={handleSaveUsername}
            className="rounded-2xl bg-[#141414] border border-white/[0.06] p-5 space-y-4"
          >
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 text-sm">@</span>
              <input
                type="text"
                value={usernameInput}
                maxLength={PROFILE_LIMITS.usernameMax}
                onChange={(e) => void handleUsernameCheck(e.target.value)}
                placeholder="kongo.listener"
                className="w-full h-11 pl-8 pr-4 rounded-xl bg-[#1B1B1B] border border-white/10 text-sm text-white focus:outline-none focus:border-[#00E640]"
              />
            </div>

            {usernameStatus !== 'idle' && (
              <p
                className={`text-xs ${
                  usernameStatus === 'available'
                    ? 'text-[#00E640]'
                    : usernameStatus === 'checking'
                      ? 'text-zinc-400'
                      : 'text-red-400'
                }`}
              >
                {usernameStatus === 'checking'
                  ? 'Vérification de disponibilité…'
                  : usernameStatus === 'available'
                    ? 'Ce nom d’utilisateur est disponible !'
                    : usernameStatus === 'invalid'
                      ? 'Format invalide : 2 à 40 caractères (a-z, 0-9, _, .).'
                      : 'Ce nom d’utilisateur est déjà utilisé.'}
              </p>
            )}

            <button
              type="submit"
              disabled={savingUsername || usernameStatus === 'taken' || usernameStatus === 'invalid'}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold cursor-pointer disabled:opacity-45"
            >
              {savingUsername && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Enregistrer le @username
            </button>
          </form>
        )}
      </div>
    );
  }

  // 2. PRÉFÉRENCES
  if (activePage === 'language' || activePage === 'app-language') {
    const orderedLanguages: LanguageCode[] = ['fr', 'en', 'ln', 'kg', 'pt', 'es'];
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-white">
              {activePage === 'app-language'
                ? t.settings.rows.appLanguage
                : t.settings.rows.language}
            </h3>
            <p className="text-xs text-zinc-400">{t.profile.languageLabel}</p>
          </div>
        </div>

        <div className="rounded-2xl bg-[#141414] border border-white/[0.06] divide-y divide-white/[0.06] overflow-hidden">
          {orderedLanguages.map((code) => {
            const active = language === code;
            return (
              <button
                key={code}
                type="button"
                onClick={async () => {
                  await setLanguage(code);
                  onNotifySaved(`${LANGUAGE_LABELS[code]} · ${t.settings.saved}`);
                }}
                className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#1A1A1A] transition-colors cursor-pointer text-left"
              >
                <div>
                  <p className="text-sm font-medium text-white">{LANGUAGE_LABELS[code]}</p>
                  <p className="text-[11px] uppercase tracking-wider text-zinc-500">{code}</p>
                </div>
                {active && <Check className="w-4 h-4 text-[#00E640]" />}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (activePage === 'appearance') {
    const themes: { id: AppearanceTheme; title: string; subtitle: string; swatch: string }[] = [
      {
        id: 'oled',
        title: 'Noir OLED Kongo (#050505)',
        subtitle: 'Contraste profond Apple iOS par défaut avec vert Kongofy',
        swatch: '#050505',
      },
      {
        id: 'emerald',
        title: 'Émeraude Forêt Kongo',
        subtitle: 'Teinte vert forêt sombre inspirée du bassin du Congo',
        swatch: '#04120B',
      },
      {
        id: 'midnight',
        title: 'Studio Minuit',
        subtitle: 'Bleu nuit profond adapté aux sessions d’écoute tardives',
        swatch: '#090C12',
      },
    ];
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
            <Palette className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-white">
              {t.settings.rows.appearance}
            </h3>
            <p className="text-xs text-zinc-400">{t.brandName}</p>
          </div>
        </div>

        <div className="space-y-3">
          {themes.map((item) => {
            const active = appearanceTheme === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={async () => {
                  await setAppearanceTheme(item.id);
                  onNotifySaved(`${item.title} · ${t.settings.saved}`);
                }}
                className={`w-full p-4 rounded-2xl border flex items-center justify-between gap-4 text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#00E640]/12 border-[#00E640]'
                    : 'bg-[#141414] border-white/[0.07] hover:bg-[#191919]'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <span
                    className="w-9 h-9 rounded-xl border border-white/20 shrink-0"
                    style={{ backgroundColor: item.swatch }}
                  />
                  <div>
                    <p className="text-sm font-semibold text-white">{item.title}</p>
                    <p className="text-xs text-zinc-400 mt-0.5">{item.subtitle}</p>
                  </div>
                </div>
                {active && <Check className="w-4 h-4 text-[#00E640] shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (activePage === 'dark-mode') {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
            <Moon className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-white">
              {t.settings.rows.darkMode}
            </h3>
            <p className="text-xs text-zinc-400">#050505 OLED</p>
          </div>
        </div>

        <div className="rounded-2xl bg-[#141414] border border-white/[0.06] px-4">
          <IosSwitchRow
            checked={darkMode}
            label={t.settings.rows.darkMode}
            description={
              darkMode
                ? 'Fond noir profond #050505 optimisé pour iOS et écrans OLED.'
                : 'Contraste studio atténué avec haute lisibilité.'
            }
            onToggle={async () => {
              await setDarkMode(!darkMode);
              onNotifySaved(t.settings.saved);
            }}
          />
        </div>
      </div>
    );
  }

  if (activePage === 'audio-quality') {
    const qualities: { id: AudioQuality; label: string; detail: string }[] = [
      {
        id: 'standard',
        label: 'Standard (128 kbps)',
        detail: 'Idéal pour économiser les données mobiles sur la route.',
      },
      {
        id: 'high',
        label: 'Haute Qualité (320 kbps)',
        detail: 'Équilibre optimal entre clarté acoustique et fluidité.',
      },
      {
        id: 'lossless',
        label: 'Studio 24-bit Lossless',
        detail: 'Restitution harmonique complète des guitares sebene, cuivres et voix.',
      },
    ];
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
            <Headphones className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-white">
              {t.settings.rows.audioQuality}
            </h3>
            <p className="text-xs text-zinc-400">
              {dataSaverMode ? t.settings.labels.dataSaverDesc : t.player.losslessBadge}
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {qualities.map((q) => {
            const active = audioQuality === q.id;
            return (
              <button
                key={q.id}
                type="button"
                onClick={async () => {
                  await setAudioQuality(q.id);
                  onNotifySaved(`${t.settings.rows.audioQuality}: ${q.label}`);
                }}
                className={`w-full p-4 rounded-2xl border flex items-center justify-between gap-4 text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#00E640]/12 border-[#00E640]'
                    : 'bg-[#141414] border-white/[0.07] hover:bg-[#191919]'
                }`}
              >
                <div>
                  <p className="text-sm font-semibold text-white">{q.label}</p>
                  <p className="text-xs text-zinc-400 mt-0.5">{q.detail}</p>
                </div>
                {active && <Check className="w-4 h-4 text-[#00E640] shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (activePage === 'storage-management') {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
            <HardDrive className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-white">
              {t.settings.rows.storageManagement}
            </h3>
            <p className="text-xs text-zinc-400">{t.library.offlineReady}</p>
          </div>
        </div>

        <div className="rounded-2xl bg-[#141414] border border-white/[0.06] divide-y divide-white/[0.06]">
          <div className="px-4 py-3.5 flex items-center justify-between gap-4">
            <span className="text-xs text-zinc-400">{t.settings.labels.storageUsed}</span>
            <span className="text-sm font-semibold text-white tabular-nums">
              {formatStorageBytes(storageMetrics.kongofyBytes)}
            </span>
          </div>
          <div className="px-4 py-3.5 flex items-center justify-between gap-4">
            <span className="text-xs text-zinc-400">{t.settings.labels.offlineTracksCount}</span>
            <span className="text-sm font-semibold text-[#00E640] tabular-nums">
              {downloadedTrackIds.length}
            </span>
          </div>
          <div className="px-4 py-3.5 flex items-center justify-between gap-4">
            <span className="text-xs text-zinc-400">{t.settings.labels.historyItemsCount}</span>
            <span className="text-sm font-semibold text-white tabular-nums">
              {recentTrackIds.length}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={clearingStorage || downloadedTrackIds.length === 0}
            onClick={async () => {
              setClearingStorage(true);
              await clearDownloadedTracks();
              setStorageTick((n) => n + 1);
              setClearingStorage(false);
              onNotifySaved(t.settings.labels.storageCleared);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#191919] hover:bg-[#222222] border border-white/10 text-xs font-semibold text-white cursor-pointer disabled:opacity-45"
          >
            <Database className="w-3.5 h-3.5 text-[#00E640]" />
            {t.settings.labels.clearDownloads}
          </button>

          <button
            type="button"
            disabled={clearingStorage || recentTrackIds.length === 0}
            onClick={async () => {
              setClearingStorage(true);
              await clearListeningHistory();
              setStorageTick((n) => n + 1);
              setClearingStorage(false);
              onNotifySaved(t.settings.labels.storageCleared);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#191919] hover:bg-[#222222] border border-white/10 text-xs font-semibold text-white cursor-pointer disabled:opacity-45"
          >
            <History className="w-3.5 h-3.5 text-[#00E640]" />
            {t.settings.labels.clearHistory}
          </button>

          <button
            type="button"
            disabled={clearingStorage}
            onClick={() => {
              clearNonEssentialKongofyCache();
              setStorageTick((n) => n + 1);
              onNotifySaved(t.settings.labels.storageCleared);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/25 text-xs font-semibold text-red-300 cursor-pointer disabled:opacity-45"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {t.settings.labels.clearLocalCache}
          </button>
        </div>
      </div>
    );
  }

  if (activePage === 'app-preferences') {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-white">
              {t.settings.rows.appPreferences}
            </h3>
            <p className="text-xs text-zinc-400">{t.library.syncLive}</p>
          </div>
        </div>
        {renderErrorBanner()}

        <div className="rounded-2xl bg-[#141414] border border-white/[0.06] px-4 divide-y divide-white/[0.05]">
          <IosSwitchRow
            checked={autoplayNext}
            label={t.settings.labels.autoplayNext}
            description={t.settings.labels.autoplayNextDesc}
            onToggle={async () => {
              await setAutoplayNext(!autoplayNext);
              onNotifySaved(t.settings.saved);
            }}
          />
          <IosSwitchRow
            checked={dataSaverMode}
            label={t.settings.labels.dataSaver}
            description={t.settings.labels.dataSaverDesc}
            onToggle={async () => {
              await setDataSaverMode(!dataSaverMode);
              onNotifySaved(t.settings.saved);
            }}
          />
          <IosSwitchRow
            checked={explicitContentAllowed}
            label={t.settings.labels.explicitContent}
            description={t.settings.labels.explicitContentDesc}
            onToggle={async () => {
              await setExplicitContentAllowed(!explicitContentAllowed);
              onNotifySaved(t.settings.saved);
            }}
          />
        </div>
      </div>
    );
  }

  // 3. NOTIFICATIONS
  if (activePage.startsWith('notifications-')) {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-white">
              {t.settings.sections.notifications}
            </h3>
            <p className="text-xs text-zinc-400">{t.library.syncLive}</p>
          </div>
        </div>
        {renderErrorBanner()}
        {!vapidConfigured && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-200">
            {t.notifications.missingVapidError}
          </div>
        )}
        {deviceSupport.iosRequiresInstall && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
            {t.notifications.iosInstallRequired}
          </div>
        )}
        {!deviceSupport.iosRequiresInstall && !deviceSupport.browserSupported && (
          <div className="p-3 rounded-xl bg-zinc-800/80 border border-white/10 text-xs text-zinc-300">
            {t.notifications.pushUnsupportedDesc}
          </div>
        )}
        {pushStatusMsg && (
          <div className="p-3 rounded-xl bg-[#00E640]/10 border border-[#00E640]/25 text-xs text-[#00E640]">
            {pushStatusMsg}
          </div>
        )}

        {!firebaseUser || !profile ? (
          renderAuthGateCard(t.settings.guestNotice)
        ) : (
          <div className="rounded-2xl bg-[#141414] border border-white/[0.06] px-4 divide-y divide-white/[0.05]">
            <IosSwitchRow
              checked={Boolean(
                profile.notifyPush &&
                  pushPermission === 'granted' &&
                  vapidConfigured &&
                  deviceSupport.browserSupported,
              )}
              label={t.settings.rows.pushNotifications}
              description={
                pushPermission === 'denied'
                  ? t.notifications.pushDeniedDesc
                  : deviceSupport.iosRequiresInstall
                    ? t.notifications.iosInstallRequired
                    : undefined
              }
              onToggle={() => void handleTogglePush()}
            />
            <IosSwitchRow
              checked={profile.notifyNewReleases ?? true}
              label={t.settings.rows.newReleases}
              onToggle={async () => {
                const next = !(profile.notifyNewReleases ?? true);
                if (await updateUserProfile({ notifyNewReleases: next })) {
                  onNotifySaved(t.settings.saved);
                }
              }}
            />
            <IosSwitchRow
              checked={profile.notifyArtistUpdates ?? true}
              label={t.settings.rows.artistUpdates}
              onToggle={async () => {
                const next = !(profile.notifyArtistUpdates ?? true);
                if (await updateUserProfile({ notifyArtistUpdates: next })) {
                  onNotifySaved(t.settings.saved);
                }
              }}
            />
            <IosSwitchRow
              checked={profile.notifyNewAlbums ?? true}
              label={t.settings.rows.newAlbums}
              onToggle={async () => {
                const next = !(profile.notifyNewAlbums ?? true);
                if (await updateUserProfile({ notifyNewAlbums: next })) {
                  onNotifySaved(t.settings.saved);
                }
              }}
            />
            <IosSwitchRow
              checked={profile.notifyPlaylists ?? true}
              label={t.settings.rows.playlistUpdates}
              onToggle={async () => {
                const next = !(profile.notifyPlaylists ?? true);
                if (await updateUserProfile({ notifyPlaylists: next })) {
                  onNotifySaved(t.settings.saved);
                }
              }}
            />
            <IosSwitchRow
              checked={profile.notifyPodcasts ?? false}
              label={t.settings.rows.podcastUpdates}
              onToggle={async () => {
                const next = !(profile.notifyPodcasts ?? false);
                if (await updateUserProfile({ notifyPodcasts: next })) {
                  onNotifySaved(t.settings.saved);
                }
              }}
            />
            <IosSwitchRow
              checked={profile.notifyAnnouncements ?? true}
              label={t.settings.rows.announcements}
              onToggle={async () => {
                const next = !(profile.notifyAnnouncements ?? true);
                if (await updateUserProfile({ notifyAnnouncements: next })) {
                  onNotifySaved(t.settings.saved);
                }
              }}
            />
            <IosSwitchRow
              checked={profile.notifyPremiumUpdates ?? true}
              label={t.settings.rows.premiumUpdates}
              onToggle={async () => {
                const next = !(profile.notifyPremiumUpdates ?? true);
                if (await updateUserProfile({ notifyPremiumUpdates: next })) {
                  onNotifySaved(t.settings.saved);
                }
              }}
            />
          </div>
        )}
      </div>
    );
  }

  // 4. CONFIDENTIALITÉ
  if (
    activePage === 'privacy-account' ||
    activePage === 'privacy-activity' ||
    activePage === 'privacy-visibility'
  ) {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
            <Eye className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-white">
              {t.settings.sections.privacy}
            </h3>
            <p className="text-xs text-zinc-400">{t.profile.privacyTitle}</p>
          </div>
        </div>
        {renderErrorBanner()}

        {!firebaseUser || !profile ? (
          renderAuthGateCard(t.settings.guestNotice)
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#141414] border border-white/[0.06] px-4 divide-y divide-white/[0.05]">
              <IosSwitchRow
                checked={profile.profileVisibility === 'private'}
                label={t.settings.rows.privateAccount}
                description="Limiter la découverte de votre profil aux personnes autorisées."
                onToggle={async () => {
                  const next = profile.profileVisibility === 'private' ? 'public' : 'private';
                  if (await updateUserProfile({ profileVisibility: next })) {
                    onNotifySaved(next === 'private' ? 'Compte passé en mode privé.' : 'Compte passé en mode public.');
                  }
                }}
              />
              <IosSwitchRow
                checked={profile.showListeningActivity ?? true}
                label="Activité d’écoute"
                description="Partager vos titres récents sur votre page de profil."
                onToggle={async () => {
                  const next = !(profile.showListeningActivity ?? true);
                  if (await updateUserProfile({ showListeningActivity: next })) {
                    onNotifySaved('Activité d’écoute mise à jour.');
                  }
                }}
              />
              <IosSwitchRow
                checked={profile.playlistsPublic ?? true}
                label="Playlists publiques"
                description="Rendre vos playlists personnalisées visibles sur votre profil."
                onToggle={async () => {
                  const next = !(profile.playlistsPublic ?? true);
                  if (await updateUserProfile({ playlistsPublic: next })) {
                    onNotifySaved('Visibilité des playlists mise à jour.');
                  }
                }}
              />
            </div>

            <div className="rounded-2xl bg-[#141414] border border-white/[0.06] p-4 space-y-2.5">
              <p className="text-xs font-semibold text-white">Visibilité du profil</p>
              <div className="grid grid-cols-2 gap-2.5">
                {(['public', 'private'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={async () => {
                      if (await updateUserProfile({ profileVisibility: mode })) {
                        onNotifySaved(
                          mode === 'public' ? 'Profil public activé.' : 'Profil privé activé.',
                        );
                      }
                    }}
                    className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      (profile.profileVisibility || 'public') === mode
                        ? 'bg-[#00E640]/15 border-[#00E640] text-white'
                        : 'bg-[#191919] border-white/10 text-zinc-400'
                    }`}
                  >
                    {mode === 'public' ? t.profile.publicProfile : t.profile.privateProfile}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activePage === 'privacy-blocked') {
    const blocked = profile?.blockedUsers || [];
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
            <UserX className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-white">
              {t.settings.rows.blockedUsers}
            </h3>
            <p className="text-xs text-zinc-400">({blocked.length}/50)</p>
          </div>
        </div>
        {renderErrorBanner()}

        {!firebaseUser || !profile ? (
          renderAuthGateCard(t.settings.guestNotice)
        ) : (
          <div className="space-y-4">
            <form onSubmit={handleAddBlockedUser} className="flex gap-2">
              <input
                type="text"
                value={blockInput}
                maxLength={80}
                onChange={(e) => setBlockInput(e.target.value)}
                placeholder="@nom_utilisateur à bloquer…"
                className="flex-1 h-11 px-3.5 rounded-xl bg-[#191919] border border-white/10 text-sm text-white focus:outline-none focus:border-[#00E640]"
              />
              <button
                type="submit"
                disabled={savingBlock || !blockInput.trim()}
                className="px-4 h-11 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold cursor-pointer disabled:opacity-45"
              >
                Bloquer
              </button>
            </form>

            {blocked.length === 0 ? (
              <div className="rounded-2xl bg-[#141414] border border-white/[0.06] p-6 text-center text-xs text-zinc-400">
                Aucun utilisateur bloqué pour le moment.
              </div>
            ) : (
              <div className="rounded-2xl bg-[#141414] border border-white/[0.06] divide-y divide-white/[0.06]">
                {blocked.map((handle) => (
                  <div key={handle} className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-white">@{handle}</span>
                    <button
                      type="button"
                      disabled={savingBlock}
                      onClick={() => void handleRemoveBlockedUser(handle)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1F1F1F] hover:bg-red-500/15 text-xs text-zinc-300 hover:text-red-300 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Débloquer
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // 5. SÉCURITÉ
  if (activePage === 'security-2fa') {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-white">
              {t.settings.rows.twoFactorAuth}
            </h3>
            <p className="text-xs text-zinc-400">{t.settings.labels.reauthRequiredNote}</p>
          </div>
        </div>
        {renderErrorBanner()}

        {!firebaseUser || !profile ? (
          renderAuthGateCard(t.settings.guestNotice)
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#141414] border border-white/[0.06] p-4 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold text-white">Facteurs MFA Firebase inscrits</span>
                <span className="text-xs font-semibold text-[#00E640]">
                  {enrolledMfaFactors.length > 0
                    ? `${enrolledMfaFactors.length} actif(s)`
                    : 'Non configuré'}
                </span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                {enrolledMfaFactors.length > 0
                  ? 'Votre compte dispose d’une vérification multi-facteurs active sur Firebase Authentication.'
                  : 'L’inscription SMS/TOTP MFA nécessite l’activation Identity Platform. Utilisez la protection par e-mail vérifié ci-dessous pour sécuriser toute modification sensible.'}
              </p>
            </div>

            <div className="rounded-2xl bg-[#141414] border border-white/[0.06] px-4">
              <IosSwitchRow
                checked={profile.twoFactorEmailGuard ?? false}
                label="Vérification de sécurité par e-mail"
                description="Exige la confirmation d’identité et un e-mail vérifié pour modifier vos données critiques."
                onToggle={async () => {
                  const next = !(profile.twoFactorEmailGuard ?? false);
                  if (await updateUserProfile({ twoFactorEmailGuard: next })) {
                    onNotifySaved(
                      next
                        ? 'Protection de sécurité renforcée activée.'
                        : 'Protection renforcée désactivée.',
                    );
                  }
                }}
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activePage === 'security-devices' || activePage === 'security-sessions') {
    const otherSessionsCount = sessions.filter((s) => !s.isCurrent).length;
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold font-display text-white">
                {activePage === 'security-devices'
                  ? t.settings.rows.connectedDevices
                  : t.settings.rows.activeSessions}
              </h3>
              <p className="text-xs text-zinc-400">{t.library.syncLive}</p>
            </div>
          </div>

          {firebaseUser && firebaseUser.emailVerified && otherSessionsCount > 0 && (
            <button
              type="button"
              disabled={revokingAllOthers}
              onClick={async () => {
                setRevokingAllOthers(true);
                const count = await revokeAllOtherSessions();
                setRevokingAllOthers(false);
                onNotifySaved(
                  count > 0
                    ? t.settings.labels.disconnectedAllOthers
                    : t.settings.labels.noOtherSessions,
                );
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-xs font-semibold text-red-300 cursor-pointer disabled:opacity-50"
            >
              {revokingAllOthers && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {t.settings.labels.disconnectAllOthers}
            </button>
          )}
        </div>

        {!firebaseUser ? (
          renderAuthGateCard(t.settings.guestNotice)
        ) : sessionsLoading && sessions.length === 0 ? (
          <div className="rounded-2xl bg-[#141414] border border-white/[0.06] p-6 flex items-center gap-3 text-xs text-zinc-400">
            <Loader2 className="w-4 h-4 animate-spin text-[#00E640]" />
            {t.common.loading}
          </div>
        ) : (
          <div className="rounded-2xl bg-[#141414] border border-white/[0.06] divide-y divide-white/[0.06]">
            {sessions.map((session) => {
              const IconComp =
                session.deviceType === 'mobile'
                  ? Smartphone
                  : session.deviceType === 'tablet'
                    ? Tablet
                    : Laptop;
              return (
                <div
                  key={session.sessionId}
                  className="px-4 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#1C1C1C] text-[#00E640] flex items-center justify-center shrink-0">
                      <IconComp className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-white truncate">
                          {session.deviceLabel}
                        </p>
                        {session.isCurrent && (
                          <span className="px-2 py-0.5 rounded-md bg-[#00E640]/15 text-[10px] font-semibold text-[#00E640] shrink-0">
                            {t.settings.labels.currentDeviceBadge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-400 truncate mt-0.5">
                        {session.deviceType.toUpperCase()} · {t.settings.labels.lastActive}:{' '}
                        {formatDateLabel(session.lastActiveAt, language)}
                      </p>
                    </div>
                  </div>

                  {firebaseUser.emailVerified && (
                    <button
                      type="button"
                      disabled={revokingId === session.sessionId}
                      onClick={async () => {
                        setRevokingId(session.sessionId);
                        const ok = await revokeSession(session.sessionId);
                        setRevokingId(null);
                        if (ok && !session.isCurrent) {
                          onNotifySaved(t.settings.saved);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#1F1F1F] hover:bg-red-500/15 text-xs font-medium text-zinc-200 hover:text-red-300 transition-colors cursor-pointer shrink-0"
                    >
                      {revokingId === session.sessionId
                        ? '…'
                        : session.isCurrent
                          ? t.settings.labels.disconnect
                          : t.settings.labels.revoke}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  if (activePage === 'security-history') {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
            <History className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-white">
              {t.settings.rows.loginHistory}
            </h3>
            <p className="text-xs text-zinc-400">Firebase Authentication</p>
          </div>
        </div>

        {!firebaseUser ? (
          renderAuthGateCard(t.settings.guestNotice)
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#141414] border border-white/[0.06] divide-y divide-white/[0.06]">
              <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                <span className="text-xs text-zinc-400">{t.settings.labels.lastActive}</span>
                <span className="text-xs font-medium text-white">
                  {formatDateLabel(firebaseUser.metadata.lastSignInTime, language)}
                </span>
              </div>
              <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                <span className="text-xs text-zinc-400">{t.profile.accountStatus}</span>
                <span className="text-xs font-medium text-white">
                  {formatDateLabel(firebaseUser.metadata.creationTime, language)}
                </span>
              </div>
              <div className="px-4 py-3.5 flex items-center justify-between gap-4">
                <span className="text-xs text-zinc-400">{t.settings.sections.security}</span>
                <span className="text-xs font-medium text-[#00E640]">
                  {firebaseUser.providerData.map((p) => p.providerId).join(', ') || 'password'}
                </span>
              </div>
            </div>

            {sessions.length > 0 && (
              <div className="rounded-2xl bg-[#141414] border border-white/[0.06] divide-y divide-white/[0.06]">
                {sessions.map((s) => (
                  <div key={s.sessionId} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-white">{s.deviceLabel}</p>
                      <p className="text-[11px] text-zinc-400">
                        {formatDateLabel(s.createdAt, language)}
                      </p>
                    </div>
                    <span className="text-[11px] text-zinc-400">
                      {formatDateLabel(s.lastActiveAt, language)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  if (activePage === 'security-recovery') {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
            <LifeBuoy className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-white">
              {t.settings.labels.accountRecoveryTitle}
            </h3>
            <p className="text-xs text-zinc-400">{t.settings.labels.reauthRequiredNote}</p>
          </div>
        </div>
        {renderErrorBanner()}

        {!firebaseUser ? (
          renderAuthGateCard(t.settings.guestNotice)
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#141414] border border-white/[0.06] p-5 space-y-3">
              <p className="text-xs text-zinc-300 leading-relaxed">
                {t.settings.labels.accountRecoveryDesc}
              </p>
              <div className="rounded-xl bg-[#1A1A1A] p-3.5 flex items-center justify-between gap-3">
                <span className="text-xs text-zinc-400 truncate">
                  {firebaseUser.email || t.settings.labels.undefinedLabel}
                </span>
                <span
                  className={`text-xs font-semibold shrink-0 ${
                    firebaseUser.emailVerified ? 'text-[#00E640]' : 'text-amber-300'
                  }`}
                >
                  {firebaseUser.emailVerified
                    ? t.settings.labels.verified
                    : t.settings.labels.pendingVerification}
                </span>
              </div>

              {recoverySent && (
                <div className="p-3 rounded-xl bg-[#00E640]/10 border border-[#00E640]/30 text-xs text-[#00E640] flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0" />
                  {t.settings.labels.recoveryEmailSent}
                </div>
              )}

              <div className="flex flex-wrap gap-2.5 pt-1">
                {firebaseUser.email && (
                  <button
                    type="button"
                    disabled={sendingRecovery}
                    onClick={async () => {
                      setSendingRecovery(true);
                      const ok = await sendPasswordReset(firebaseUser.email!);
                      setSendingRecovery(false);
                      if (ok) {
                        setRecoverySent(true);
                        onNotifySaved(t.settings.labels.recoveryEmailSent);
                      }
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {sendingRecovery && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {t.settings.labels.sendRecoveryEmail}
                  </button>
                )}

                {!firebaseUser.emailVerified && (
                  <button
                    type="button"
                    onClick={() => void resendVerification()}
                    className="px-4 py-2.5 rounded-xl bg-[#1D1D1D] border border-white/10 text-xs font-semibold text-white cursor-pointer"
                  >
                    {t.auth.resendVerification}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // 6. ABONNEMENT
  if (activePage === 'sub-premium' || activePage === 'sub-details') {
    const planName = profile?.premiumPlan || 'free';
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-white">
              {activePage === 'sub-premium'
                ? t.settings.rows.kongofyPremium
                : t.settings.rows.subscriptionDetails}
            </h3>
            <p className="text-xs text-zinc-400">{t.premium.expirationTitle}</p>
          </div>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-[#003B20]/60 to-[#111111] border border-[#00E640]/30 p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wider text-[#00E640] font-semibold">
                {t.premium.currentSubscriptionTitle}
              </p>
              <p className="text-xl font-bold font-display text-white capitalize mt-0.5">
                {profile?.isPremium
                  ? `Kongofy Premium · ${planName}`
                  : t.premium.freePlanName}
              </p>
            </div>
            <Sparkles className="w-6 h-6 text-[#00E640]" />
          </div>

          <p className="text-xs text-zinc-300 leading-relaxed">{t.premium.noPaidExpiration}</p>

          <div className="grid sm:grid-cols-2 gap-2.5 text-xs text-zinc-300">
            <div className="rounded-xl bg-black/30 p-3">
              {t.settings.rows.audioQuality}:{' '}
              <span className="text-white font-semibold uppercase">{audioQuality}</span>
            </div>
            <div className="rounded-xl bg-black/30 p-3">
              {t.premium.paymentHistoryTitle}:{' '}
              <span className="text-white font-semibold">{t.premium.noPaymentHistory}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={onOpenPremium}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold hover:brightness-110 transition-all cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {t.profile.managePremium}
            </button>

            {profile?.isPremium && (
              <button
                type="button"
                disabled={cancelingSub}
                onClick={async () => {
                  setCancelingSub(true);
                  const ok = await cancelPremiumSubscription();
                  setCancelingSub(false);
                  if (ok) {
                    onNotifySaved(t.premium.cancelSuccess);
                  }
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1A1A1A] border border-white/15 text-xs font-semibold text-zinc-200 hover:bg-red-500/15 hover:text-red-300 transition-all cursor-pointer"
              >
                {t.premium.cancelOption}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (activePage === 'sub-payment') {
    const methods: { id: PaymentMethodType; label: string; detail: string }[] = [
      { id: 'mobile_money_mpesa', label: 'M-Pesa', detail: 'Paiement mobile rapide (RDC & diaspora)' },
      { id: 'mobile_money_orange', label: 'Orange Money', detail: 'Prélèvement mobile sécurisé' },
      { id: 'mobile_money_airtel', label: 'Airtel Money', detail: 'Portefeuille mobile Airtel' },
      { id: 'card', label: 'Carte bancaire (Visa / Mastercard)', detail: 'Facturation internationale chiffrée' },
      { id: 'none', label: 'Aucun moyen enregistré', detail: 'Utiliser Kongofy Gratuit sans mode de paiement' },
    ];
    const currentMethod = profile?.paymentMethod || 'none';

    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-white">
              {t.settings.rows.paymentMethods}
            </h3>
            <p className="text-xs text-zinc-400">{t.premium.paymentHistoryNote}</p>
          </div>
        </div>

        {!firebaseUser || !profile ? (
          renderAuthGateCard(t.settings.guestNotice)
        ) : (
          <div className="space-y-2.5">
            {methods.map((m) => {
              const active = currentMethod === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={async () => {
                    if (await updateUserProfile({ paymentMethod: m.id })) {
                      onNotifySaved(`Moyen préféré : ${m.label}`);
                    }
                  }}
                  className={`w-full p-4 rounded-2xl border flex items-center justify-between gap-4 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#00E640]/12 border-[#00E640]'
                      : 'bg-[#141414] border-white/[0.07] hover:bg-[#191919]'
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold text-white">{m.label}</p>
                    <p className="text-xs text-zinc-400 mt-0.5">{m.detail}</p>
                  </div>
                  {active && <Check className="w-4 h-4 text-[#00E640] shrink-0" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // 7. SUPPORT
  if (activePage === 'support-help') {
    const faqs = [
      {
        q: 'Comment synchroniser mes playlists sur téléphone, tablette et ordinateur ?',
        a: 'Connectez-vous avec votre compte Kongofy vérifié. Vos playlists, favoris, podcasts enregistrés et réglages sont synchronisés automatiquement via Firestore.',
      },
      {
        q: 'Quels sont les raccourcis clavier sur ordinateur ?',
        a: 'Espace (Lecture/Pause), N / P (Suivant / Précédent), / (Recherche), Q (File d’attente), F (Lecteur plein écran), L (Paroles), 1 à 4 (Navigation).',
      },
      {
        q: 'Comment ajuster la qualité audio ?',
        a: 'Rendez-vous dans Réglages > Préférences > Qualité audio pour basculer entre Standard, Haute Qualité et Studio 24-bit Lossless.',
      },
    ];
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
            <HelpCircle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-white">
              {t.settings.rows.helpCenter}
            </h3>
            <p className="text-xs text-zinc-400">{t.brandName}</p>
          </div>
        </div>
        <div className="space-y-3">
          {faqs.map((item) => (
            <div
              key={item.q}
              className="rounded-2xl bg-[#141414] border border-white/[0.06] p-4 space-y-1.5"
            >
              <p className="text-sm font-semibold text-white">{item.q}</p>
              <p className="text-xs text-zinc-400 leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activePage === 'support-contact') {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
            <Phone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-white">
              {t.settings.rows.contactKongofy}
            </h3>
            <p className="text-xs text-zinc-400">{t.brandName}</p>
          </div>
        </div>

        <div className="rounded-2xl bg-[#141414] border border-white/[0.06] p-5 space-y-4">
          <div>
            <p className="text-xs text-zinc-400">Adresse e-mail officielle</p>
            <p className="text-base font-semibold text-white mt-0.5">support@kongofy.music</p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <a
              href="mailto:support@kongofy.music?subject=Assistance%20Kongofy%20Music"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold hover:brightness-110 transition-all"
            >
              <Mail className="w-4 h-4" />
              Envoyer un e-mail
            </a>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText('support@kongofy.music');
                  setCopiedSupportEmail(true);
                  window.setTimeout(() => setCopiedSupportEmail(false), 2500);
                } catch {
                  setCopiedSupportEmail(true);
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1C1C1C] border border-white/10 text-xs font-semibold text-white cursor-pointer"
            >
              {copiedSupportEmail ? (
                <>
                  <Check className="w-4 h-4 text-[#00E640]" />
                  Copié !
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Copier l’adresse
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (activePage === 'support-report') {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
            <MessageSquarePlus className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-white">Signaler un problème</h3>
            <p className="text-xs text-zinc-400">
              Transmettez un bug audio, compte ou contenu à notre équipe technique
            </p>
          </div>
        </div>
        {renderErrorBanner()}

        {reportSent && (
          <div className="p-3.5 rounded-2xl bg-[#00E640]/10 border border-[#00E640]/30 text-xs text-[#00E640] flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            Signalement enregistré. Merci de contribuer à l’amélioration de Kongofy Music.
          </div>
        )}

        <form
          onSubmit={handleSendReport}
          className="rounded-2xl bg-[#141414] border border-white/[0.06] p-5 space-y-4"
        >
          <div className="space-y-1.5">
            <label className="text-xs text-zinc-400">Catégorie</label>
            <select
              value={reportCategory}
              onChange={(e) => setReportCategory(e.target.value as SupportReportCategory)}
              className="w-full h-11 px-3.5 rounded-xl bg-[#1B1B1B] border border-white/10 text-sm text-white focus:outline-none focus:border-[#00E640]"
            >
              <option value="playback">Lecture & Audio</option>
              <option value="account">Compte & Connexion</option>
              <option value="billing">Abonnement Premium</option>
              <option value="content">Contenu & Catalogue</option>
              <option value="other">Autre</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-zinc-400">Objet</label>
            <input
              type="text"
              required
              maxLength={120}
              value={reportSubject}
              onChange={(e) => setReportSubject(e.target.value)}
              placeholder="Ex. Coupure audio sur mobile"
              className="w-full h-11 px-3.5 rounded-xl bg-[#1B1B1B] border border-white/10 text-sm text-white focus:outline-none focus:border-[#00E640]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-zinc-400">Description détaillée</label>
            <textarea
              required
              rows={4}
              maxLength={1000}
              value={reportMessage}
              onChange={(e) => setReportMessage(e.target.value)}
              placeholder="Décrivez ce qui s’est passé et votre appareil…"
              className="w-full p-3.5 rounded-xl bg-[#1B1B1B] border border-white/10 text-sm text-white focus:outline-none focus:border-[#00E640] resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={submittingReport}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {submittingReport && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Envoyer le signalement
          </button>
        </form>
      </div>
    );
  }

  if (activePage === 'support-terms') {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-white">Conditions d’utilisation</h3>
            <p className="text-xs text-zinc-400">Kongofy Music — Règles de service et droits d’écoute</p>
          </div>
        </div>
        <div className="rounded-2xl bg-[#141414] border border-white/[0.06] p-5 space-y-3 text-xs text-zinc-300 leading-relaxed">
          <p>
            1. <strong className="text-white">Accès au service :</strong> Kongofy Music propose une plateforme d’écoute musicale, de découverte culturelle congolaise et de gestion de bibliothèque synchronisée.
          </p>
          <p>
            2. <strong className="text-white">Compte utilisateur :</strong> Vous êtes responsable de la confidentialité de vos identifiants et de l’exactitude des informations de votre profil.
          </p>
          <p>
            3. <strong className="text-white">Propriété artistique :</strong> Les œuvres, podcasts et créations visuelles diffusés sur Kongofy Music restent destinés à une écoute personnelle non commerciale.
          </p>
        </div>
      </div>
    );
  }

  if (activePage === 'support-privacy') {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-white">Politique de confidentialité</h3>
            <p className="text-xs text-zinc-400">Protection des données personnelles et contrôle total du compte</p>
          </div>
        </div>
        <div className="rounded-2xl bg-[#141414] border border-white/[0.06] p-5 space-y-3 text-xs text-zinc-300 leading-relaxed">
          <p>
            • <strong className="text-white">Isolation stricte :</strong> Votre adresse e-mail, vos sessions d’appareils et votre bibliothèque personnelle dans Firestore sont accessibles uniquement par votre identifiant authentifié et vérifié.
          </p>
          <p>
            • <strong className="text-white">Contrôle de visibilité :</strong> Vous pouvez basculer votre compte en mode privé ou masquer votre activité d’écoute à tout moment dans Confidentialité.
          </p>
          <p>
            • <strong className="text-white">Droit à l’effacement :</strong> La suppression de votre compte efface votre profil, vos sessions actives, vos playlists et vos médias téléversés.
          </p>
        </div>
      </div>
    );
  }

  // support-about
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
          <Info className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-lg font-bold font-display text-white">À propos de Kongofy Music</h3>
          <p className="text-xs text-zinc-400">Identité musicale congolaise & expérience studio</p>
        </div>
      </div>

      <div className="rounded-2xl bg-gradient-to-br from-[#003B20]/45 to-[#121212] border border-[#00E640]/25 p-6 flex flex-col items-center text-center space-y-3">
        <img
          src={OFFICIAL_LOGO_URL}
          alt="Kongofy Music"
          className="w-16 h-16 object-contain"
        />
        <div>
          <h4 className="text-xl font-bold font-display text-white">Kongofy Music</h4>
          <p className="text-xs font-semibold tracking-wide text-[#00E640]">Feel the Kongo Sound</p>
        </div>
        <p className="text-xs text-zinc-300 max-w-md leading-relaxed">
          La plateforme musicale dédiée à la rumba congolaise, au sebene, au gospel, à l’afrobeat et aux créateurs du bassin du Congo sur mobile, tablette et ordinateur.
        </p>
        <div className="pt-2 text-[11px] font-mono text-zinc-400">
          Version 1.0.0 · Moteur Audio Studio 24-bit · Cloud Sync
        </div>
      </div>
    </div>
  );
};
