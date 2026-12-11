import React, { useState } from 'react';
import { AlertCircle, Check, Settings } from 'lucide-react';
import { AccountTypeFeaturesCard } from '../components/profile/AccountTypeFeaturesCard';
import {
  DesktopProfileActivityPanel,
  ProfileActivitySection,
} from '../components/profile/ProfileActivitySection';
import { ProfileEditModal } from '../components/profile/ProfileEditModal';
import { ProfileHeaderCard } from '../components/profile/ProfileHeaderCard';
import { useAuth } from '../context/AuthContext';
import { AuthNavigator } from '../navigation/AuthNavigator';
import { Album, Playlist } from '../types/music';

interface ProfileAuthScreenProps {
  onOpenPremium: () => void;
  onOpenSettings: () => void;
  onExploreAsGuest: () => void;
  onOpenArtist?: (artistId: string) => void;
  onOpenAlbum?: (album: Album) => void;
  onOpenPlaylist?: (playlist: Playlist) => void;
}

export const ProfileAuthScreen: React.FC<ProfileAuthScreenProps> = ({
  onOpenPremium,
  onOpenSettings,
  onExploreAsGuest,
  onOpenArtist = () => {},
  onOpenAlbum = () => {},
  onOpenPlaylist = () => {},
}) => {
  const {
    firebaseUser,
    profile,
    profileLoading,
    profileError,
    authMessage,
    clearProfileError,
    t,
    resendVerification,
    refreshEmailVerificationStatus,
  } = useAuth();

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [checkingVerification, setCheckingVerification] = useState(false);

  if (firebaseUser && profileLoading && !profile) {
    return (
      <div className="space-y-6 pb-8 animate-pulse">
        <div className="h-64 rounded-3xl bg-[#121212] border border-white/[0.06]" />
        <div className="h-36 rounded-3xl bg-[#121212] border border-white/[0.06]" />
        <div className="h-72 rounded-3xl bg-[#121212] border border-white/[0.06]" />
      </div>
    );
  }

  if (firebaseUser && profile) {
    return (
      <div className="pb-10 space-y-6">
        {/* Top Title Bar with Top-Right Settings Gear */}
        <div className="flex items-start sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold font-display text-white">
              {t.profile.title}
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 truncate">
              {profile.email} · {t.auth.accountTypes[profile.accountType]}
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            {savedNotice && (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#00E640]/15 border border-[#00E640]/30 text-xs font-semibold text-[#00E640]">
                <Check className="w-3.5 h-3.5" />
                {t.profile.savedConfirmation}
              </span>
            )}
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label={t.settings.title}
              title={t.settings.title}
              className="w-11 h-11 rounded-2xl bg-[#151515] hover:bg-[#1E1E1E] border border-white/[0.08] hover:border-[#00E640]/40 flex items-center justify-center text-white hover:text-[#00E640] transition-colors cursor-pointer shadow-lg shadow-black/30"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>
        {savedNotice && (
          <div className="sm:hidden">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#00E640]/15 border border-[#00E640]/30 text-xs font-semibold text-[#00E640]">
              <Check className="w-3.5 h-3.5" />
              {t.profile.savedConfirmation}
            </span>
          </div>
        )}

        {/* Cloud Error Banner */}
        {profileError && (
          <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-red-200">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{profileError}</span>
            </div>
            <button
              type="button"
              onClick={clearProfileError}
              className="text-xs font-semibold text-red-300 hover:text-white cursor-pointer shrink-0"
            >
              {t.common.close}
            </button>
          </div>
        )}

        {/* Unverified Email Reminder */}
        {!firebaseUser.emailVerified && (
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs text-amber-200">{t.auth.verifyEmailBanner}</p>
              {authMessage && <p className="text-xs text-[#00E640]">{authMessage}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={checkingVerification}
                onClick={async () => {
                  setCheckingVerification(true);
                  await refreshEmailVerificationStatus();
                  setCheckingVerification(false);
                }}
                className="px-3.5 py-2 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {t.auth.checkVerification}
              </button>
              <button
                type="button"
                onClick={() => void resendVerification()}
                className="px-3.5 py-2 rounded-xl bg-amber-400/20 border border-amber-400/40 text-amber-200 text-xs font-semibold cursor-pointer"
              >
                {t.auth.resendVerification}
              </button>
            </div>
          </div>
        )}

        {/* Responsive 1-col (Mobile/Tablet) -> 2-col Main + Right Activity Panel (Desktop 1200px+) */}
        <div className="grid grid-cols-1 desktop:grid-cols-12 gap-6 desktop:gap-7 items-start">
          <div className="desktop:col-span-8 space-y-6 min-w-0">
            <ProfileHeaderCard
              profile={profile}
              emailVerified={firebaseUser.emailVerified}
              onEditClick={() => setEditModalOpen(true)}
            />

            <AccountTypeFeaturesCard
              profile={profile}
              onEditRole={() => setEditModalOpen(true)}
              onOpenPremium={onOpenPremium}
            />

            <ProfileActivitySection
              profile={profile}
              onOpenArtist={onOpenArtist}
              onOpenAlbum={onOpenAlbum}
              onOpenPlaylist={onOpenPlaylist}
            />
          </div>

          {/* Desktop Right-Side Activity Panel */}
          <div className="desktop:col-span-4">
            <DesktopProfileActivityPanel
              profile={profile}
              onOpenArtist={onOpenArtist}
              onOpenPlaylist={onOpenPlaylist}
            />
          </div>
        </div>

        {/* Full Profile Editing Modal */}
        <ProfileEditModal
          open={editModalOpen}
          profile={profile}
          onClose={() => setEditModalOpen(false)}
          onSaved={() => {
            setSavedNotice(true);
            window.setTimeout(() => setSavedNotice(false), 3000);
          }}
        />
      </div>
    );
  }

  // Signed-out: Render AuthNavigator with top-right Settings gear button
  return (
    <div className="relative -mx-4 -mt-4 sm:-mx-6 sm:-mt-6 md:-mx-8 md:-mt-8 desktop:-mx-10">
      <button
        type="button"
        onClick={onOpenSettings}
        aria-label={t.settings.title}
        title={t.settings.title}
        className="absolute top-4 right-4 sm:top-6 sm:right-6 z-30 w-11 h-11 rounded-2xl bg-[#141414]/90 backdrop-blur-md hover:bg-[#1E1E1E] border border-white/10 hover:border-[#00E640]/40 flex items-center justify-center text-white hover:text-[#00E640] transition-colors cursor-pointer shadow-xl"
      >
        <Settings className="w-5 h-5" />
      </button>
      <AuthNavigator
        initialRoute="auth"
        initialAuthTab="login"
        onAuthenticated={onExploreAsGuest}
        onExploreGuest={onExploreAsGuest}
      />
    </div>
  );
};
