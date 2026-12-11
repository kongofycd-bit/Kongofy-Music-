import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Camera,
  Check,
  Headphones,
  Image as ImageIcon,
  Loader2,
  Mic2,
  Music2,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AccountType, UserProfile } from '../../types/music';
import {
  COVER_PRESETS,
  PROFILE_LIMITS,
  USERNAME_REGEX,
  isValidHttpsUrl,
} from '../../utils/profileValidation';

interface ProfileEditModalProps {
  open: boolean;
  profile: UserProfile;
  onClose: () => void;
  onSaved: () => void;
}

export const ProfileEditModal: React.FC<ProfileEditModalProps> = ({
  open,
  profile,
  onClose,
  onSaved,
}) => {
  const {
    t,
    checkUsernameAvailability,
    uploadProfileImage,
    updateUserProfile,
    profileError,
    clearProfileError,
  } = useAuth();

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [username, setUsername] = useState(profile.username || '');
  const [photoURL, setPhotoURL] = useState(profile.photoURL || '');
  const [coverURL, setCoverURL] = useState(profile.coverURL || COVER_PRESETS[0].id);
  const [accountType, setAccountType] = useState<AccountType>(profile.accountType);
  const [bio, setBio] = useState(profile.bio || '');
  const [location, setLocation] = useState(profile.location || '');
  const [website, setWebsite] = useState(profile.website || '');
  const [socialInstagram, setSocialInstagram] = useState(profile.socialInstagram || '');
  const [socialX, setSocialX] = useState(profile.socialX || '');
  const [socialYoutube, setSocialYoutube] = useState(profile.socialYoutube || '');
  const [socialTiktok, setSocialTiktok] = useState(profile.socialTiktok || '');

  const [usernameStatus, setUsernameStatus] = useState<
    'idle' | 'checking' | 'available' | 'taken' | 'invalid'
  >('idle');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDisplayName(profile.displayName);
    setUsername(profile.username || '');
    setPhotoURL(profile.photoURL || '');
    setCoverURL(profile.coverURL || COVER_PRESETS[0].id);
    setAccountType(profile.accountType);
    setBio(profile.bio || '');
    setLocation(profile.location || '');
    setWebsite(profile.website || '');
    setSocialInstagram(profile.socialInstagram || '');
    setSocialX(profile.socialX || '');
    setSocialYoutube(profile.socialYoutube || '');
    setSocialTiktok(profile.socialTiktok || '');
    setLocalError(null);
    setUsernameStatus('idle');
    clearProfileError();
  }, [open, profile]);

  // Debounced live username uniqueness check
  useEffect(() => {
    if (!open) return;
    const cleaned = username.trim().replace(/^@+/, '');
    if (!cleaned) {
      setUsernameStatus('idle');
      return;
    }
    if (!USERNAME_REGEX.test(cleaned)) {
      setUsernameStatus('invalid');
      return;
    }
    if (cleaned.toLowerCase() === (profile.username || '').toLowerCase()) {
      setUsernameStatus('available');
      return;
    }

    setUsernameStatus('checking');
    const timer = window.setTimeout(async () => {
      const res = await checkUsernameAvailability(cleaned);
      if (res.available) {
        setUsernameStatus('available');
      } else if (res.reason === 'taken') {
        setUsernameStatus('taken');
      } else if (res.reason === 'invalid') {
        setUsernameStatus('invalid');
      } else {
        setUsernameStatus('idle');
      }
    }, 400);

    return () => window.clearTimeout(timer);
  }, [username, open, profile.username]);

  if (!open) return null;

  const accountTypes: { id: AccountType; label: string; icon: React.ReactNode }[] = [
    { id: 'listener', label: t.auth.accountTypes.listener, icon: <Headphones className="w-4 h-4" /> },
    { id: 'artist', label: t.auth.accountTypes.artist, icon: <Music2 className="w-4 h-4" /> },
    { id: 'creator', label: t.auth.accountTypes.creator, icon: <Mic2 className="w-4 h-4" /> },
    { id: 'business', label: t.auth.accountTypes.business, icon: <Building2 className="w-4 h-4" /> },
  ];

  const handleFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'avatar' | 'cover',
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLocalError(null);
    if (kind === 'avatar') setUploadingAvatar(true);
    else setUploadingCover(true);

    try {
      const url = await uploadProfileImage(file, kind);
      if (kind === 'avatar') setPhotoURL(url);
      else setCoverURL(url);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Erreur lors du téléversement.');
    } finally {
      if (kind === 'avatar') setUploadingAvatar(false);
      else setUploadingCover(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (!displayName.trim()) {
      setLocalError('Le nom complet est requis.');
      return;
    }
    if (usernameStatus === 'invalid') {
      setLocalError('Nom d’utilisateur invalide (2–40 caractères, lettres, chiffres, _ ou .).');
      return;
    }
    if (usernameStatus === 'taken') {
      setLocalError('Ce nom d’utilisateur est déjà pris.');
      return;
    }
    if (photoURL.trim() && !isValidHttpsUrl(photoURL)) {
      setLocalError('L’URL de photo de profil doit commencer par https://.');
      return;
    }
    if (website.trim() && !isValidHttpsUrl(website)) {
      setLocalError('Le site web doit commencer par https://.');
      return;
    }

    setSaving(true);
    const ok = await updateUserProfile({
      displayName,
      username,
      photoURL,
      coverURL,
      accountType,
      bio,
      location,
      website,
      socialInstagram,
      socialX,
      socialYoutube,
      socialTiktok,
    });
    setSaving(false);

    if (ok) {
      onSaved();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.profile.editProfile}
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] bg-[#101010] border border-white/10 rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-white/[0.08]">
          <h3 className="text-lg font-bold font-display text-white">
            {t.profile.editProfile}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] rounded-xl bg-[#191919] text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer"
            aria-label={t.common.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 sm:p-6 space-y-5">
          {(localError || profileError) && (
            <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center gap-2.5 text-xs text-red-200">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{localError || profileError}</span>
            </div>
          )}

          {/* Avatar & Cover Editors */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-[#161616] border border-white/[0.06] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">Photo de profil</span>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#00E640]/15 text-[#00E640] text-[11px] font-semibold cursor-pointer hover:bg-[#00E640]/25 transition-colors">
                  {uploadingAvatar ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Camera className="w-3.5 h-3.5" />
                  )}
                  <span>Importer</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => void handleFileChange(e, 'avatar')}
                  />
                </label>
              </div>
              <input
                type="url"
                value={photoURL}
                onChange={(e) => setPhotoURL(e.target.value)}
                placeholder="https://… (URL photo sécurisée)"
                maxLength={PROFILE_LIMITS.photoURLMax}
                className="w-full h-10 px-3 rounded-xl bg-[#101010] border border-white/10 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#00E640]"
              />
            </div>

            <div className="p-4 rounded-2xl bg-[#161616] border border-white/[0.06] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">Photo de couverture</span>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#00E640]/15 text-[#00E640] text-[11px] font-semibold cursor-pointer hover:bg-[#00E640]/25 transition-colors">
                  {uploadingCover ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ImageIcon className="w-3.5 h-3.5" />
                  )}
                  <span>Importer</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => void handleFileChange(e, 'cover')}
                  />
                </label>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {COVER_PRESETS.map((p) => {
                  const selected = coverURL === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setCoverURL(p.id)}
                      title={p.label}
                      className={`h-8 rounded-lg bg-gradient-to-br ${p.gradientClass} border transition-all cursor-pointer ${
                        selected ? 'border-[#00E640] ring-2 ring-[#00E640]/40' : 'border-white/15'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {/* Name & Username */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-400">
                {t.auth.nameLabel}
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={PROFILE_LIMITS.displayNameMax}
                required
                className="w-full h-11 px-3.5 rounded-xl bg-[#191919] border border-white/10 text-sm text-white focus:outline-none focus:border-[#00E640]"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-zinc-400">
                  Nom d’utilisateur (@)
                </label>
                {usernameStatus === 'checking' && (
                  <span className="text-[11px] text-zinc-400">Vérification…</span>
                )}
                {usernameStatus === 'available' && (
                  <span className="text-[11px] text-[#00E640] inline-flex items-center gap-1">
                    <Check className="w-3 h-3" /> Disponible
                  </span>
                )}
                {usernameStatus === 'taken' && (
                  <span className="text-[11px] text-red-400">Déjà utilisé</span>
                )}
                {usernameStatus === 'invalid' && (
                  <span className="text-[11px] text-amber-400">2–40 car. (a-z, 0-9, _, .)</span>
                )}
              </div>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-zinc-500">
                  @
                </span>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.replace(/^@+/, ''))}
                  maxLength={PROFILE_LIMITS.usernameMax}
                  placeholder="nom_kongo"
                  className="w-full h-11 pl-8 pr-3.5 rounded-xl bg-[#191919] border border-white/10 text-sm text-white focus:outline-none focus:border-[#00E640]"
                />
              </div>
            </div>
          </div>

          {/* Account Type */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-zinc-400">
              {t.auth.accountTypeLabel}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {accountTypes.map((type) => {
                const active = accountType === type.id;
                return (
                  <button
                    key={type.id}
                    type="button"
                    onClick={() => setAccountType(type.id)}
                    className={`p-3 rounded-2xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#00E640]/15 border-[#00E640] text-white'
                        : 'bg-[#191919] border-white/10 text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      {type.icon}
                      <span>{type.label}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bio */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-zinc-400">
                {t.profile.bioLabel}
              </label>
              <span className="text-[11px] text-zinc-500 tabular-nums">
                {bio.length}/{PROFILE_LIMITS.bioMax}
              </span>
            </div>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={PROFILE_LIMITS.bioMax}
              placeholder="Partagez votre univers musical, vos racines ou vos projets…"
              className="w-full p-3.5 rounded-xl bg-[#191919] border border-white/10 text-sm text-white focus:outline-none focus:border-[#00E640]"
            />
          </div>

          {/* Location & Website */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-400">
                {t.profile.locationLabel}
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                maxLength={PROFILE_LIMITS.locationMax}
                placeholder="Kinshasa, RD Congo"
                className="w-full h-11 px-3.5 rounded-xl bg-[#191919] border border-white/10 text-sm text-white focus:outline-none focus:border-[#00E640]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-400">
                Site web
              </label>
              <input
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                maxLength={PROFILE_LIMITS.websiteMax}
                placeholder="https://kongofy.music"
                className="w-full h-11 px-3.5 rounded-xl bg-[#191919] border border-white/10 text-sm text-white focus:outline-none focus:border-[#00E640]"
              />
            </div>
          </div>

          {/* Social Links */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-zinc-400">
              Réseaux sociaux (pseudo ou lien https://)
            </label>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={socialInstagram}
                onChange={(e) => setSocialInstagram(e.target.value)}
                maxLength={PROFILE_LIMITS.socialMax}
                placeholder="Instagram (@pseudo)"
                className="w-full h-10 px-3.5 rounded-xl bg-[#191919] border border-white/10 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#00E640]"
              />
              <input
                type="text"
                value={socialX}
                onChange={(e) => setSocialX(e.target.value)}
                maxLength={PROFILE_LIMITS.socialMax}
                placeholder="X / Twitter (@pseudo)"
                className="w-full h-10 px-3.5 rounded-xl bg-[#191919] border border-white/10 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#00E640]"
              />
              <input
                type="text"
                value={socialYoutube}
                onChange={(e) => setSocialYoutube(e.target.value)}
                maxLength={PROFILE_LIMITS.socialMax}
                placeholder="YouTube (@chaîne)"
                className="w-full h-10 px-3.5 rounded-xl bg-[#191919] border border-white/10 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#00E640]"
              />
              <input
                type="text"
                value={socialTiktok}
                onChange={(e) => setSocialTiktok(e.target.value)}
                maxLength={PROFILE_LIMITS.socialMax}
                placeholder="TikTok (@pseudo)"
                className="w-full h-10 px-3.5 rounded-xl bg-[#191919] border border-white/10 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#00E640]"
              />
            </div>
          </div>

          {/* Submit Footer */}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/[0.06]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-[#191919] text-xs font-semibold text-zinc-300 hover:text-white cursor-pointer"
            >
              {t.common.close}
            </button>
            <button
              type="submit"
              disabled={saving || uploadingAvatar || uploadingCover}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold hover:brightness-110 disabled:opacity-50 transition-all cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{t.profile.saveChanges}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
