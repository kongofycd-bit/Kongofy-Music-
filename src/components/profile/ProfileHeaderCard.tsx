import React, { useState } from 'react';
import {
  BadgeCheck,
  Check,
  Edit3,
  ExternalLink,
  Globe,
  Lock,
  MapPin,
  Share2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLibrary } from '../../context/LibraryContext';
import { UserProfile } from '../../types/music';
import {
  buildSocialHref,
  findCoverPreset,
  isCoverPreset,
  isValidHttpsUrl,
} from '../../utils/profileValidation';

interface ProfileHeaderCardProps {
  profile: UserProfile;
  emailVerified: boolean;
  onEditClick: () => void;
}

export const ProfileHeaderCard: React.FC<ProfileHeaderCardProps> = ({
  profile,
  emailVerified,
  onEditClick,
}) => {
  const { t } = useAuth();
  const { customPlaylists, favoriteTrackIds, savedAlbumIds, followedArtistIds } = useLibrary();
  const [shareCopied, setShareCopied] = useState(false);

  const preset = findCoverPreset(profile.coverURL);
  const hasCustomCoverImage =
    Boolean(profile.coverURL) &&
    !isCoverPreset(profile.coverURL) &&
    isValidHttpsUrl(profile.coverURL || '');

  const rawSocialItems: {
    key: 'instagram' | 'x' | 'youtube' | 'tiktok';
    label: string;
    value: string;
  }[] = [
    { key: 'instagram', label: 'Instagram', value: profile.socialInstagram || '' },
    { key: 'x', label: 'X', value: profile.socialX || '' },
    { key: 'youtube', label: 'YouTube', value: profile.socialYoutube || '' },
    { key: 'tiktok', label: 'TikTok', value: profile.socialTiktok || '' },
  ];
  const socialItems = rawSocialItems.filter((item) => Boolean(item.value.trim()));

  const handleShareProfile = async () => {
    const handlePart = profile.username ? `@${profile.username}` : profile.displayName;
    const shareUrl = window.location.origin;
    const shareText = `${profile.displayName} (${handlePart}) sur Kongofy Music — Feel the Kongo Sound`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: `${profile.displayName} · Kongofy Music`,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to clipboard if user cancels or platform blocks navigator.share
      }
    }

    try {
      await navigator.clipboard.writeText(`${shareText} · ${shareUrl}`);
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2500);
    } catch {
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2500);
    }
  };

  return (
    <section className="rounded-3xl bg-[#111111] border border-white/[0.07] overflow-hidden shadow-2xl">
      {/* Cover Banner */}
      <div className={`relative h-36 sm:h-44 md:h-52 w-full bg-gradient-to-br ${preset.gradientClass}`}>
        {hasCustomCoverImage ? (
          <img
            src={profile.coverURL}
            alt={`Couverture de ${profile.displayName}`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        ) : (
          <svg
            viewBox="0 0 800 220"
            className="w-full h-full opacity-25 pointer-events-none"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M0 140 Q 200 70, 400 135 T 800 115"
              fill="none"
              stroke={preset.accentHex}
              strokeWidth="2.5"
            />
            <path
              d="M0 175 Q 240 115, 480 170 T 800 155"
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.35"
              strokeWidth="1.5"
            />
            <circle cx="690" cy="70" r="90" fill={preset.accentHex} fillOpacity="0.18" />
          </svg>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#111111] via-[#111111]/30 to-transparent" />
      </div>

      {/* Main Profile Content */}
      <div className="px-5 sm:px-7 pb-6 -mt-12 sm:-mt-14 relative z-10 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4">
            {/* Avatar */}
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#191919] border-4 border-[#111111] ring-2 ring-[#00E640]/50 overflow-hidden flex items-center justify-center shrink-0 shadow-xl">
              {profile.photoURL && isValidHttpsUrl(profile.photoURL) ? (
                <img
                  src={profile.photoURL}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-3xl font-bold font-display text-[#00E640]">
                  {profile.displayName.slice(0, 1).toUpperCase()}
                </span>
              )}
            </div>

            {/* Name, Username, Badge, Meta */}
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-2xl sm:text-3xl font-bold font-display text-white tracking-tight truncate">
                  {profile.displayName}
                </h2>
                {emailVerified && (
                  <span
                    title={t.profile.verifiedBadge}
                    className="inline-flex items-center gap-1 text-[#00E640]"
                  >
                    <BadgeCheck className="w-5 h-5 fill-[#00E640]/20 text-[#00E640]" />
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-zinc-400">
                {profile.username && (
                  <span className="font-medium text-zinc-200">@{profile.username}</span>
                )}
                {profile.username && <span aria-hidden="true">·</span>}
                <span className="text-[#00E640] font-medium">
                  {t.auth.accountTypes[profile.accountType]}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  {profile.profileVisibility === 'private' ? (
                    <>
                      <Lock className="w-3.5 h-3.5 text-zinc-400" />
                      {t.profile.privateProfile}
                    </>
                  ) : (
                    <>
                      <Globe className="w-3.5 h-3.5 text-zinc-400" />
                      {t.profile.publicProfile}
                    </>
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onEditClick}
              className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold hover:brightness-110 transition-all cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              {t.profile.editProfile}
            </button>
            <button
              type="button"
              onClick={() => void handleShareProfile()}
              className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#191919] hover:bg-[#222222] text-xs font-semibold text-white border border-white/10 transition-colors cursor-pointer"
            >
              {shareCopied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#00E640]" />
                  <span className="text-[#00E640]">{t.profile.linkCopied}</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{t.profile.shareProfile}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Bio, Location & Links */}
        <div className="space-y-3">
          {profile.bio && (
            <p className="text-sm text-zinc-200 leading-relaxed max-w-2xl">
              {profile.bio}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-zinc-400">
            {profile.location && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#00E640]" />
                {profile.location}
              </span>
            )}

            {profile.website && isValidHttpsUrl(profile.website) && (
              <a
                href={profile.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-zinc-200 hover:text-[#00E640] transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#00E640]" />
                <span className="truncate max-w-[220px]">
                  {profile.website.replace(/^https:\/\//i, '')}
                </span>
              </a>
            )}

            {socialItems.map((item) => {
              const href = buildSocialHref(item.key, item.value);
              if (!href) return null;
              return (
                <a
                  key={item.key}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-zinc-300 hover:text-[#00E640] transition-colors"
                >
                  <span>{item.label}</span>
                  <ExternalLink className="w-3 h-3 opacity-70" />
                </a>
              );
            })}
          </div>
        </div>

        {/* Real User-Owned Activity Counters (no fabricated follower/stream counts) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-white/[0.06]">
          <div className="rounded-2xl bg-[#171717] px-4 py-3">
            <p className="text-lg font-bold font-display text-white tabular-nums">
              {customPlaylists.length}
            </p>
            <p className="text-[11px] text-zinc-400">{t.profile.activityTabs.playlists}</p>
          </div>
          <div className="rounded-2xl bg-[#171717] px-4 py-3">
            <p className="text-lg font-bold font-display text-white tabular-nums">
              {favoriteTrackIds.length}
            </p>
            <p className="text-[11px] text-zinc-400">{t.profile.statsTracks}</p>
          </div>
          <div className="rounded-2xl bg-[#171717] px-4 py-3">
            <p className="text-lg font-bold font-display text-white tabular-nums">
              {savedAlbumIds.length}
            </p>
            <p className="text-[11px] text-zinc-400">{t.library.albums}</p>
          </div>
          <div className="rounded-2xl bg-[#171717] px-4 py-3">
            <p className="text-lg font-bold font-display text-white tabular-nums">
              {followedArtistIds.length}
            </p>
            <p className="text-[11px] text-zinc-400">{t.profile.statsArtists}</p>
          </div>
        </div>
      </div>
    </section>
  );
};
