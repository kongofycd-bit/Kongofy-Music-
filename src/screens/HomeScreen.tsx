import React, { useState } from 'react';
import {
  BadgeCheck,
  Bell,
  Bookmark,
  ChevronRight,
  Globe,
  Headphones,
  MessageCircle,
  Newspaper,
  Pause,
  Play,
  Search,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { CoverArt } from '../components/CoverArt';
import { TrackRow } from '../components/TrackRow';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { useMessaging } from '../context/MessagingContext';
import { useNotifications } from '../context/NotificationsContext';
import { usePlayer } from '../context/PlayerContext';
import {
  ALBUMS,
  ARTISTS,
  HERO_BANNER_IMAGE,
  NEWS_ARTICLES,
  PLAYLISTS,
  PODCAST_EPISODES,
  PODCAST_SHOWS,
  TRACKS,
  formatDuration,
} from '../data/kongoCatalog';
import { LANGUAGE_LABELS } from '../i18n/translations';
import { KONGOFY_ASSETS } from '../theme/colors';
import { Album, LanguageCode, NewsArticle, Playlist } from '../types/music';

interface HomeScreenProps {
  onNavigateSearch: (initialQuery?: string) => void;
  onNavigateExplorePodcasts: () => void;
  onNavigateProfile: () => void;
  onOpenMessages: () => void;
  onOpenNotifications: () => void;
  onOpenArtist: (artistId: string) => void;
  onOpenAlbum: (album: Album) => void;
  onOpenPlaylist: (playlist: Playlist) => void;
  onOpenPremium: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onNavigateSearch,
  onNavigateExplorePodcasts,
  onNavigateProfile,
  onOpenMessages,
  onOpenNotifications,
  onOpenArtist,
  onOpenAlbum,
  onOpenPlaylist,
  onOpenPremium,
}) => {
  const { profile, firebaseUser, language, setLanguage, t } = useAuth();
  const { isSavedPodcast, toggleSavePodcast } = useLibrary();
  const { unreadMessagesCount } = useMessaging();
  const { unreadNotificationsCount } = useNotifications();
  const { currentItem, isPlaying, playTrack, playEpisode, togglePlayPause } = usePlayer();
  const [searchDraft, setSearchDraft] = useState('');
  const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(null);

  const username =
    profile?.displayName ||
    firebaseUser?.displayName ||
    t.greetings.guestName;

  const newReleases = TRACKS.filter((tr) => tr.isNew);
  const popularTracks = TRACKS.filter((tr) => tr.isPopular).slice(0, 5);
  const featuredTrack = TRACKS.find((tr) => tr.id === 'track-7') || TRACKS[0];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onNavigateSearch(searchDraft);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-9 pb-8"
    >
      {/* 1 & 2. Logo Kongofy Music + Bonjour + Photo de profil */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <img
            src={KONGOFY_ASSETS.officialLogo}
            alt="Kongofy Music"
            className="w-11 h-11 sm:w-12 sm:h-12 object-contain shrink-0 drop-shadow-[0_6px_16px_rgba(0,230,64,0.22)]"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold text-[#00E640]">
              <span>Kongofy Music</span>
              <span aria-hidden="true">·</span>
              <span className="text-zinc-400 font-normal">Feel the Kongo Sound</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-white truncate">
              {t.greetings.hello}, {username}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#151515]/90 backdrop-blur-md border border-white/10 text-xs text-zinc-200 cursor-pointer hover:border-white/20 transition-colors">
            <Globe className="w-4 h-4 text-[#00E640]" />
            <select
              value={language}
              onChange={(e) => void setLanguage(e.target.value as LanguageCode)}
              aria-label={t.profile.languageLabel}
              className="bg-transparent text-xs font-medium text-white focus:outline-none cursor-pointer"
            >
              {(Object.keys(LANGUAGE_LABELS) as LanguageCode[]).map((code) => (
                <option key={code} value={code} className="bg-[#151515] text-white">
                  {LANGUAGE_LABELS[code]}
                </option>
              ))}
            </select>
          </label>

          {!profile?.isPremium && (
            <button
              type="button"
              onClick={onOpenPremium}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#00E640]/15 text-[#00E640] text-xs font-semibold hover:bg-[#00E640]/25 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Premium
            </button>
          )}

          <button
            type="button"
            onClick={onOpenMessages}
            aria-label={t.messages.title}
            title={t.messages.title}
            className="relative w-11 h-11 rounded-2xl bg-[#151515]/90 hover:bg-[#1E1E1E] border border-white/10 hover:border-[#00E640]/50 flex items-center justify-center text-white hover:text-[#00E640] transition-colors cursor-pointer shrink-0"
          >
            <MessageCircle className="w-5 h-5" />
            {unreadMessagesCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[#00E640] text-[#050505] text-[10px] font-bold flex items-center justify-center tabular-nums shadow-md shadow-[#00E640]/30">
                {unreadMessagesCount > 99 ? '99+' : unreadMessagesCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={t.notifications.title}
            title={t.notifications.title}
            className="relative w-11 h-11 rounded-2xl bg-[#151515]/90 hover:bg-[#1E1E1E] border border-white/10 hover:border-[#00E640]/50 flex items-center justify-center text-white hover:text-[#00E640] transition-colors cursor-pointer shrink-0"
          >
            <Bell className="w-5 h-5" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[#00E640] text-[#050505] text-[10px] font-bold flex items-center justify-center tabular-nums shadow-md shadow-[#00E640]/30">
                {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onNavigateProfile}
            className="w-11 h-11 rounded-full bg-[#151515] border-2 border-[#00E640]/45 overflow-hidden flex items-center justify-center hover:border-[#00E640] transition-colors cursor-pointer shrink-0 shadow-md shadow-black/40"
            aria-label={t.nav.profile}
          >
            {profile?.photoURL || firebaseUser?.photoURL ? (
              <img
                src={profile?.photoURL || firebaseUser?.photoURL || ''}
                alt={username}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-sm font-bold text-[#00E640]">
                {username.slice(0, 1).toUpperCase()}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* 3. Barre de recherche iOS glassmorphic (full-width on Desktop) */}
      <form onSubmit={handleSearchSubmit} className="relative w-full desktop:max-w-none md:max-w-3xl">
        <Search className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={searchDraft}
          onChange={(e) => setSearchDraft(e.target.value)}
          placeholder={t.home.searchPlaceholder}
          className="w-full h-12 pl-11 pr-24 rounded-2xl bg-[#151515]/90 backdrop-blur-xl border border-white/[0.08] text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00E640] transition-colors"
        />
        <button
          type="submit"
          className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-[#00E640] hover:text-[#050505] text-xs font-semibold text-white transition-colors cursor-pointer"
        >
          {t.nav.explore}
        </button>
      </form>

      {/* 4. Bannière musicale Kongo */}
      <section className="relative overflow-hidden rounded-3xl bg-[#151515] border border-white/[0.08] shadow-2xl shadow-black/50">
        {/* Subtle Kongo cultural pattern layer */}
        <img
          src={KONGOFY_ASSETS.culturalBackground}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none"
        />

        <div className="relative grid md:grid-cols-12 items-stretch">
          <div className="md:col-span-7 relative min-h-[210px] sm:min-h-[260px] desktop:min-h-[310px]">
            <img
              src={HERO_BANNER_IMAGE}
              alt="Kongofy Kinshasa Live Session"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t md:bg-gradient-to-r from-[#050505] via-[#003B20]/40 to-transparent" />
          </div>

          <div className="md:col-span-5 p-5 sm:p-7 desktop:p-8 flex flex-col justify-between gap-5 bg-gradient-to-br from-[#003B20]/65 via-[#151515]/90 to-[#050505]/95 backdrop-blur-md">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs text-[#00E640] font-semibold">
                <img
                  src={KONGOFY_ASSETS.officialLogo}
                  alt="Kongofy"
                  className="w-5 h-5 object-contain"
                />
                <span>{t.home.featuredTag}</span>
                <span aria-hidden="true">·</span>
                <span className="text-zinc-300 font-normal">Kinshasa Studio</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold font-display text-white leading-tight">
                {featuredTrack.title}
              </h2>
              <p className="text-sm text-zinc-300 leading-relaxed">
                Loketo Masamba &amp; Ensemble — Session acoustique en direct des studios de la Gombe en haute fidélité.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => playTrack(featuredTrack, TRACKS)}
                className="inline-flex items-center gap-2.5 px-5 py-3 rounded-2xl bg-gradient-to-r from-[#00E640] to-[#00B833] text-white font-semibold text-sm shadow-lg shadow-[#00E640]/25 hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                {t.home.featuredListenNow}
              </button>
              <button
                type="button"
                onClick={() => onOpenArtist(featuredTrack.artistId)}
                className="inline-flex items-center gap-1.5 px-4 py-3 rounded-2xl bg-white/10 text-white text-sm font-medium hover:bg-white/15 transition-colors cursor-pointer"
              >
                {featuredTrack.artistName}
                <ChevronRight className="w-4 h-4 text-zinc-300" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Nouveautés musicales */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold font-display text-white">
            {t.home.newReleases}
          </h2>
          <button
            type="button"
            onClick={() => playTrack(newReleases[0], newReleases)}
            className="text-xs font-semibold text-[#00E640] hover:underline cursor-pointer"
          >
            {t.home.playAll}
          </button>
        </div>

        <div className="flex gap-4 overflow-x-auto no-scrollbar pb-1">
          {newReleases.map((track) => {
            const active = currentItem.id === track.id;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => {
                  if (active) togglePlayPause();
                  else playTrack(track, newReleases);
                }}
                className="group w-36 sm:w-44 md:w-48 desktop:w-52 shrink-0 text-left space-y-2.5 cursor-pointer"
              >
                <div className="relative w-36 h-36 sm:w-44 sm:h-44 md:w-48 md:h-48 desktop:w-52 desktop:h-52 rounded-2xl overflow-hidden bg-[#151515] border border-white/[0.06]">
                  <CoverArt
                    artwork={track.artwork}
                    alt={track.title}
                    className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                    roundedClass="rounded-2xl"
                  />
                  <span
                    className={`absolute right-2.5 bottom-2.5 w-10 h-10 rounded-full bg-[#00E640] text-[#050505] flex items-center justify-center transition-all shadow-lg ${
                      active
                        ? 'opacity-100 translate-y-0'
                        : 'opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0'
                    }`}
                  >
                    {active && isPlaying ? (
                      <Pause className="w-4 h-4 fill-current" />
                    ) : (
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    )}
                  </span>
                </div>
                <div className="min-w-0">
                  <p
                    className={`text-sm font-semibold truncate transition-colors ${
                      active ? 'text-[#00E640]' : 'text-white group-hover:text-[#00E640]'
                    }`}
                  >
                    {track.title}
                  </p>
                  <p className="text-xs text-[#A0A0A0] truncate mt-0.5">
                    {track.artistName} · {track.releaseYear}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 6. Artistes populaires */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold font-display text-white">
          {t.home.recommendedArtists}
        </h2>
        <div className="flex gap-5 overflow-x-auto no-scrollbar pb-1">
          {ARTISTS.map((artist) => (
            <button
              key={artist.id}
              type="button"
              onClick={() => onOpenArtist(artist.id)}
              className="group w-28 sm:w-36 md:w-40 shrink-0 text-center space-y-2.5 cursor-pointer"
            >
              <div className="w-28 h-28 sm:w-36 sm:h-36 md:w-40 md:h-40 rounded-full overflow-hidden border border-white/10 group-hover:border-[#00E640] transition-colors shadow-lg shadow-black/40">
                <CoverArt
                  artwork={artist.artwork}
                  alt={artist.name}
                  className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                  roundedClass="rounded-full"
                />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate group-hover:text-[#00E640] transition-colors inline-flex items-center justify-center gap-1 max-w-full">
                  <span className="truncate">{artist.name}</span>
                  {artist.verified && (
                    <BadgeCheck className="w-3.5 h-3.5 text-[#00E640] shrink-0" />
                  )}
                </p>
                <p className="text-xs text-[#A0A0A0] truncate">{artist.genre}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 7. Titres populaires + Albums et singles */}
      <div className="grid desktop:grid-cols-12 gap-8">
        <section className="desktop:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold font-display text-white">
              {t.home.popularTracks}
            </h2>
            <button
              type="button"
              onClick={() => playTrack(popularTracks[0], popularTracks)}
              className="text-xs font-semibold text-[#00E640] hover:underline cursor-pointer"
            >
              {t.home.playAll}
            </button>
          </div>
          <div className="bg-[#151515]/85 rounded-3xl p-2 sm:p-3 border border-white/[0.06] space-y-1">
            {popularTracks.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                queueContext={popularTracks}
                onOpenArtist={onOpenArtist}
              />
            ))}
          </div>
        </section>

        <section className="desktop:col-span-6 space-y-4">
          <h2 className="text-xl font-bold font-display text-white">
            {t.artist.albumsAndSingles}
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 desktop:grid-cols-2 gap-3.5 md:gap-4">
            {ALBUMS.slice(0, 4).map((album) => (
              <button
                key={album.id}
                type="button"
                onClick={() => onOpenAlbum(album)}
                className="group text-left bg-[#151515]/85 hover:bg-[#1E1E1E] p-3 md:p-3.5 rounded-2xl border border-white/[0.06] transition-colors cursor-pointer space-y-2.5"
              >
                <CoverArt
                  artwork={album.artwork}
                  alt={album.title}
                  className="w-full aspect-square"
                  roundedClass="rounded-xl"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate group-hover:text-[#00E640] transition-colors">
                    {album.title}
                  </p>
                  <p className="text-xs text-[#A0A0A0] truncate mt-0.5 capitalize">
                    {album.type} · {album.artistName}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* 8. Playlists populaires */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold font-display text-white">
          {t.home.popularPlaylists}
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-3 desktop:grid-cols-4 gap-3.5 md:gap-4">
          {PLAYLISTS.map((pl) => {
            const firstTrack = TRACKS.find((tr) => tr.id === pl.trackIds[0]);
            return (
              <div
                key={pl.id}
                className="group bg-[#151515]/85 hover:bg-[#1E1E1E] p-4 rounded-3xl border border-white/[0.06] transition-colors space-y-3"
              >
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => onOpenPlaylist(pl)}
                    className="w-full block cursor-pointer"
                  >
                    <CoverArt
                      artwork={pl.artwork}
                      alt={pl.title}
                      className="w-full aspect-square"
                      roundedClass="rounded-2xl"
                    />
                  </button>
                  {firstTrack && (
                    <button
                      type="button"
                      onClick={() =>
                        playTrack(
                          firstTrack,
                          TRACKS.filter((tr) => pl.trackIds.includes(tr.id)),
                        )
                      }
                      aria-label={`${t.common.play} ${pl.title}`}
                      className="absolute right-2.5 bottom-2.5 w-10 h-10 rounded-full bg-[#00E640] text-[#050505] flex items-center justify-center opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all shadow-lg cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onOpenPlaylist(pl)}
                  className="text-left w-full cursor-pointer"
                >
                  <p className="text-base font-semibold text-white truncate group-hover:text-[#00E640] transition-colors">
                    {pl.title}
                  </p>
                  <p className="text-xs text-[#A0A0A0] line-clamp-2 mt-1">{pl.subtitle}</p>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 9. Kongofy Podcasts */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Headphones className="w-5 h-5 text-[#00E640]" />
            <h2 className="text-xl font-bold font-display text-white">
              {t.home.podcasts}
            </h2>
          </div>
          <button
            type="button"
            onClick={onNavigateExplorePodcasts}
            className="text-xs font-semibold text-[#00E640] hover:underline cursor-pointer"
          >
            {t.home.seeAll}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 desktop:grid-cols-3 gap-4">
          {PODCAST_SHOWS.map((show) => {
            const firstEp = PODCAST_EPISODES.find((ep) => ep.podcastId === show.id);
            const activeEp = firstEp && currentItem.id === firstEp.id;
            return (
              <div
                key={show.id}
                className="bg-[#151515]/85 rounded-3xl p-4 border border-white/[0.06] flex items-center gap-4"
              >
                <CoverArt
                  artwork={show.artwork}
                  alt={show.title}
                  className="w-20 h-20"
                  roundedClass="rounded-2xl"
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="text-xs text-[#00E640] font-medium">{show.category}</p>
                  <h3 className="text-sm font-bold text-white truncate">{show.title}</h3>
                  <p className="text-xs text-[#A0A0A0] truncate">
                    {show.host} · {show.episodeIds.length} {t.common.episodes}
                  </p>
                  {firstEp && (
                    <div className="flex items-center gap-3 pt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (activeEp) togglePlayPause();
                          else playEpisode(firstEp, PODCAST_EPISODES);
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-white hover:text-[#00E640] transition-colors cursor-pointer"
                      >
                        {activeEp && isPlaying ? (
                          <Pause className="w-3.5 h-3.5 fill-current text-[#00E640]" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current" />
                        )}
                        <span className="font-mono tabular-nums">
                          {formatDuration(firstEp.duration)}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void toggleSavePodcast(firstEp.id)}
                        className={`inline-flex items-center gap-1 text-xs font-semibold transition-colors cursor-pointer ${
                          isSavedPodcast(firstEp.id)
                            ? 'text-[#00E640]'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                        aria-label={isSavedPodcast(firstEp.id) ? t.library.savedPodcast : t.library.savePodcast}
                      >
                        <Bookmark
                          className={`w-3.5 h-3.5 ${
                            isSavedPodcast(firstEp.id) ? 'fill-current' : ''
                          }`}
                        />
                        <span>
                          {isSavedPodcast(firstEp.id) ? t.library.savedPodcast : t.library.savePodcast}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Actualités musicales */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Newspaper className="w-5 h-5 text-[#00E640]" />
          <h2 className="text-xl font-bold font-display text-white">
            {t.home.musicNews}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 desktop:grid-cols-3 gap-4">
          {NEWS_ARTICLES.map((article) => (
            <button
              key={article.id}
              type="button"
              onClick={() => setSelectedArticle(article)}
              className="group text-left bg-[#151515]/85 hover:bg-[#1E1E1E] rounded-3xl overflow-hidden border border-white/[0.06] transition-colors cursor-pointer flex flex-col"
            >
              <div className="h-40 w-full overflow-hidden">
                <CoverArt
                  artwork={article.artwork}
                  alt={article.title}
                  className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                  roundedClass="rounded-none"
                />
              </div>
              <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <p className="text-xs text-[#A0A0A0]">
                    {article.category} · {article.publishedAt}
                  </p>
                  <h3 className="text-sm font-bold text-white leading-snug group-hover:text-[#00E640] transition-colors">
                    {article.title}
                  </h3>
                  <p className="text-xs text-[#A0A0A0] line-clamp-2">{article.summary}</p>
                </div>
                <span className="text-xs font-semibold text-[#00E640] pt-2 inline-block">
                  {t.common.readArticle}
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Article Reader Modal */}
      {selectedArticle && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedArticle(null)}
        >
          <div
            className="max-w-xl w-full bg-[#151515] rounded-3xl overflow-hidden border border-white/10 shadow-2xl max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-48 w-full shrink-0">
              <CoverArt
                artwork={selectedArticle.artwork}
                alt={selectedArticle.title}
                className="w-full h-full"
                roundedClass="rounded-none"
              />
            </div>
            <div className="p-6 overflow-y-auto space-y-4">
              <p className="text-xs text-[#A0A0A0]">
                {selectedArticle.category} · {selectedArticle.publishedAt} ·{' '}
                {selectedArticle.readTime}
              </p>
              <h2 className="text-xl font-bold font-display text-white">
                {selectedArticle.title}
              </h2>
              <div className="space-y-3 text-sm text-zinc-300 leading-relaxed">
                {selectedArticle.body.map((paragraph, i) => (
                  <p key={i}>{paragraph}</p>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setSelectedArticle(null)}
                className="mt-2 px-5 py-2.5 rounded-xl bg-white text-[#050505] font-semibold text-sm hover:bg-[#00E640] transition-colors cursor-pointer"
              >
                {t.common.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
};
