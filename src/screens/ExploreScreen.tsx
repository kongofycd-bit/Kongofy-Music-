import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  Bookmark,
  Disc3,
  Headphones,
  ListMusic,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { CoverArt } from '../components/CoverArt';
import { TrackRow } from '../components/TrackRow';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import {
  ALBUMS,
  ARTISTS,
  EXPLORE_GENRES,
  PLAYLISTS,
  PODCAST_EPISODES,
  PODCAST_SHOWS,
  TRACKS,
  formatDuration,
  matchesExploreCategory,
} from '../data/kongoCatalog';
import { Album, Playlist } from '../types/music';

interface ExploreScreenProps {
  initialQuery?: string;
  onOpenArtist: (artistId: string) => void;
  onOpenAlbum: (album: Album) => void;
  onOpenPlaylist: (playlist: Playlist) => void;
  focusPodcasts?: boolean;
}

export const ExploreScreen: React.FC<ExploreScreenProps> = ({
  initialQuery = '',
  onOpenArtist,
  onOpenAlbum,
  onOpenPlaylist,
  focusPodcasts = false,
}) => {
  const { t } = useAuth();
  const { currentItem, isPlaying, playTrack, playEpisode, togglePlayPause } = usePlayer();
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [activeGenre, setActiveGenre] = useState<string>('Tous');
  const [podcastCategory, setPodcastCategory] = useState<string>('All');
  const [isFiltering, setIsFiltering] = useState(false);
  const [filterError, setFilterError] = useState<string | null>(null);
  const [retrySeed, setRetrySeed] = useState(0);

  const podcastsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSearchQuery(initialQuery || '');
  }, [initialQuery]);

  useEffect(() => {
    if (focusPodcasts && podcastsRef.current) {
      podcastsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [focusPodcasts]);

  const handleSelectGenre = (genre: string) => {
    if (genre === activeGenre) return;
    setFilterError(null);
    setIsFiltering(true);
    setActiveGenre(genre);
  };

  useEffect(() => {
    if (!isFiltering) return;
    const timer = window.setTimeout(() => {
      setIsFiltering(false);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [isFiltering]);

  const q = searchQuery.trim().toLowerCase();

  const discoveryData = useMemo(() => {
    try {
      const playlistGenres = (playlist: Playlist) =>
        playlist.trackIds
          .map((id) => TRACKS.find((tr) => tr.id === id)?.genre || '')
          .filter(Boolean);

      if (q) {
        const tracks = TRACKS.filter(
          (tr) =>
            tr.title.toLowerCase().includes(q) ||
            tr.artistName.toLowerCase().includes(q) ||
            tr.genre.toLowerCase().includes(q) ||
            tr.albumTitle.toLowerCase().includes(q),
        );

        const artists = ARTISTS.filter(
          (ar) =>
            ar.name.toLowerCase().includes(q) ||
            ar.genre.toLowerCase().includes(q) ||
            ar.location.toLowerCase().includes(q),
        );

        const albums = ALBUMS.filter(
          (al) =>
            al.title.toLowerCase().includes(q) ||
            al.artistName.toLowerCase().includes(q) ||
            al.genre.toLowerCase().includes(q),
        );

        const playlists = PLAYLISTS.filter(
          (pl) =>
            pl.title.toLowerCase().includes(q) ||
            pl.subtitle.toLowerCase().includes(q) ||
            pl.curator.toLowerCase().includes(q),
        );

        const shows = PODCAST_SHOWS.filter(
          (sh) =>
            sh.title.toLowerCase().includes(q) ||
            sh.host.toLowerCase().includes(q) ||
            sh.category.toLowerCase().includes(q),
        );

        const episodes = PODCAST_EPISODES.filter(
          (ep) =>
            ep.title.toLowerCase().includes(q) ||
            ep.podcastTitle.toLowerCase().includes(q) ||
            ep.host.toLowerCase().includes(q) ||
            ep.category.toLowerCase().includes(q),
        );

        return {
          mode: 'search' as const,
          tracks,
          artists,
          albums,
          singles: [] as Album[],
          playlists,
          emergingArtists: [] as typeof ARTISTS,
          shows,
          episodes,
          hasError: false,
        };
      }

      const tracks = TRACKS.filter((tr) => matchesExploreCategory(tr.genre, activeGenre));
      const trendingTracks =
        activeGenre === 'Tous'
          ? [...tracks].sort((a, b) => Number(Boolean(b.isPopular)) - Number(Boolean(a.isPopular))).slice(0, 6)
          : tracks;

      const popularArtists = ARTISTS.filter(
        (ar) => !ar.isEmerging && matchesExploreCategory(ar.genre, activeGenre),
      );
      const emergingArtists = ARTISTS.filter(
        (ar) => ar.isEmerging && matchesExploreCategory(ar.genre, activeGenre),
      );

      const newAlbums = ALBUMS.filter(
        (al) => al.type !== 'single' && matchesExploreCategory(al.genre, activeGenre),
      );
      const recentSingles = ALBUMS.filter(
        (al) => al.type === 'single' && matchesExploreCategory(al.genre, activeGenre),
      );

      const playlists = PLAYLISTS.filter(
        (pl) =>
          activeGenre === 'Tous' ||
          playlistGenres(pl).some((genre) => matchesExploreCategory(genre, activeGenre)),
      );

      const episodes =
        podcastCategory === 'All'
          ? PODCAST_EPISODES
          : PODCAST_EPISODES.filter((ep) => ep.category === podcastCategory);

      return {
        mode: 'browse' as const,
        tracks: trendingTracks,
        artists: popularArtists,
        albums: newAlbums,
        singles: recentSingles,
        playlists,
        emergingArtists,
        shows: PODCAST_SHOWS,
        episodes,
        hasError: false,
      };
    } catch {
      return {
        mode: 'browse' as const,
        tracks: [],
        artists: [],
        albums: [],
        singles: [],
        playlists: [],
        emergingArtists: [],
        shows: [],
        episodes: [],
        hasError: true,
      };
    }
  }, [q, activeGenre, podcastCategory, retrySeed]);

  const podcastCategories = useMemo(
    () => ['All', ...Array.from(new Set(PODCAST_SHOWS.map((s) => s.category)))],
    [],
  );

  const isEmptySearch =
    discoveryData.mode === 'search' &&
    discoveryData.tracks.length === 0 &&
    discoveryData.artists.length === 0 &&
    discoveryData.albums.length === 0 &&
    discoveryData.playlists.length === 0 &&
    discoveryData.shows.length === 0 &&
    discoveryData.episodes.length === 0;

  const isEmptyCategory =
    discoveryData.mode === 'browse' &&
    activeGenre !== 'Tous' &&
    discoveryData.tracks.length === 0 &&
    discoveryData.artists.length === 0 &&
    discoveryData.albums.length === 0 &&
    discoveryData.singles.length === 0 &&
    discoveryData.playlists.length === 0 &&
    discoveryData.emergingArtists.length === 0;

  const handleResetFilters = () => {
    setSearchQuery('');
    setActiveGenre('Tous');
    setPodcastCategory('All');
    setFilterError(null);
  };

  const handlePlayAlbumLead = (album: Album, e: React.MouseEvent) => {
    e.stopPropagation();
    const albumTracks = album.trackIds
      .map((id) => TRACKS.find((tr) => tr.id === id))
      .filter((tr): tr is NonNullable<typeof tr> => Boolean(tr));
    if (albumTracks.length > 0) {
      playTrack(albumTracks[0], albumTracks);
    }
  };

  const handlePlayPlaylistLead = (playlist: Playlist, e: React.MouseEvent) => {
    e.stopPropagation();
    const plTracks = playlist.trackIds
      .map((id) => TRACKS.find((tr) => tr.id === id))
      .filter((tr): tr is NonNullable<typeof tr> => Boolean(tr));
    if (plTracks.length > 0) {
      playTrack(plTracks[0], plTracks);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-8 pb-8"
    >
      {/* Header: Explorer + Subtitle + Search Bar */}
      <header className="space-y-4">
        <div className="rounded-3xl bg-gradient-to-br from-[#003B20]/45 via-[#0E1A13] to-[#050505] border border-white/[0.08] p-5 sm:p-6 space-y-4">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-white">
              {t.explore.title}
            </h1>
            <p className="text-sm text-[#A0A0A0]">{t.explore.subtitle}</p>
          </div>

          <div className="relative w-full desktop:max-w-none md:max-w-3xl">
            <Search className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.explore.searchPlaceholder}
              aria-label={t.explore.title}
              className="w-full h-12 pl-11 pr-11 rounded-2xl bg-[#151515]/90 backdrop-blur-xl border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00E640] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-xl text-zinc-400 hover:text-white cursor-pointer"
                aria-label={t.common.close}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* 9 Music Categories + Tous */}
        {!q && (
          <div
            className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
            role="tablist"
            aria-label={t.explore.title}
          >
            {EXPLORE_GENRES.map((genre) => {
              const active = activeGenre === genre;
              const label = genre === 'Tous' ? t.explore.allGenres : genre;
              return (
                <button
                  key={genre}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectGenre(genre)}
                  className={`px-4 py-2.5 rounded-2xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer border ${
                    active
                      ? 'bg-[#00E640] text-[#050505] border-[#00E640] shadow-[0_6px_18px_rgba(0,230,64,0.22)]'
                      : 'bg-gradient-to-br from-[#003B20]/40 to-[#151515] text-zinc-200 border-white/[0.08] hover:border-[#00E640]/40 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}
      </header>

      {/* Error State */}
      {(filterError || discoveryData.hasError) && (
        <div className="rounded-3xl bg-[#151515] border border-red-500/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
            <p className="text-sm text-zinc-200">{filterError || t.explore.errorLoading}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setFilterError(null);
              setRetrySeed((n) => n + 1);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold cursor-pointer self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t.explore.retryAction}
          </button>
        </div>
      )}

      {/* Loading Skeleton State */}
      {isFiltering && (
        <div className="space-y-6 animate-pulse" aria-busy="true" aria-label={t.common.loading}>
          <div className="h-36 rounded-3xl bg-[#151515] border border-white/[0.06]" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-48 rounded-3xl bg-[#151515] border border-white/[0.06]"
              />
            ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {!isFiltering && (isEmptySearch || isEmptyCategory) && (
        <div className="py-14 px-6 text-center bg-[#151515]/90 rounded-3xl border border-white/[0.06] space-y-4">
          <p className="text-sm text-[#A0A0A0]">{t.search.noResults}</p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#00E640] text-[#050505] text-xs font-semibold hover:brightness-110 transition-all cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t.explore.resetFilters}
          </button>
        </div>
      )}

      {/* Dynamic Search Results Mode */}
      {!isFiltering && discoveryData.mode === 'search' && !isEmptySearch && (
        <div className="space-y-8">
          {discoveryData.artists.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold font-display text-white">
                {t.search.artistsResult}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 desktop:grid-cols-3 gap-3.5">
                {discoveryData.artists.map((artist) => (
                  <button
                    key={artist.id}
                    type="button"
                    onClick={() => onOpenArtist(artist.id)}
                    className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#151515] hover:bg-[#1E1E1E] border border-white/[0.06] text-left cursor-pointer transition-colors"
                  >
                    <CoverArt
                      artwork={artist.artwork}
                      alt={artist.name}
                      className="w-12 h-12 shrink-0"
                      roundedClass="rounded-full"
                      sizeHint="sm"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-semibold text-white truncate">{artist.name}</p>
                        {artist.verified && (
                          <BadgeCheck className="w-3.5 h-3.5 text-[#00E640] shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-[#A0A0A0] truncate">
                        {artist.genre} · {artist.location}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {discoveryData.tracks.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold font-display text-white">
                {t.search.tracksResult}
              </h2>
              <div className="bg-[#151515]/85 rounded-3xl p-2 sm:p-3 border border-white/[0.06] space-y-1">
                {discoveryData.tracks.map((track, idx) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    index={idx}
                    queueContext={discoveryData.tracks}
                    onOpenArtist={onOpenArtist}
                  />
                ))}
              </div>
            </section>
          )}

          {discoveryData.albums.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold font-display text-white">
                {t.search.albumsResult}
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-3 desktop:grid-cols-4 gap-4">
                {discoveryData.albums.map((album) => (
                  <AlbumCard
                    key={album.id}
                    album={album}
                    onOpenAlbum={onOpenAlbum}
                    onQuickPlay={(e) => handlePlayAlbumLead(album, e)}
                    playLabel={t.common.play}
                  />
                ))}
              </div>
            </section>
          )}

          {discoveryData.playlists.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold font-display text-white">
                {t.explore.playlistsResult}
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-3 desktop:grid-cols-4 gap-4">
                {discoveryData.playlists.map((playlist) => (
                  <PlaylistCard
                    key={playlist.id}
                    playlist={playlist}
                    tracksLabel={t.common.tracks}
                    onOpenPlaylist={onOpenPlaylist}
                    onQuickPlay={(e) => handlePlayPlaylistLead(playlist, e)}
                    playLabel={t.common.play}
                  />
                ))}
              </div>
            </section>
          )}

          {(discoveryData.shows.length > 0 || discoveryData.episodes.length > 0) && (
            <PodcastsSection
              podcastCategories={podcastCategories}
              podcastCategory={podcastCategory}
              setPodcastCategory={setPodcastCategory}
              shows={discoveryData.shows.length > 0 ? discoveryData.shows : PODCAST_SHOWS}
              visibleEpisodes={discoveryData.episodes}
              currentId={currentItem.id}
              isPlaying={isPlaying}
              sectionTitle={t.explore.popularPodcasts}
              hideCategoryFilter
              onPlayEpisode={(ep) => {
                if (currentItem.id === ep.id) togglePlayPause();
                else playEpisode(ep, discoveryData.episodes);
              }}
            />
          )}
        </div>
      )}

      {/* Browse Mode: All 7 Discovery Sections */}
      {!isFiltering && discoveryData.mode === 'browse' && !isEmptyCategory && (
        <div className="space-y-10">
          {/* 1. Tendances musicales */}
          {discoveryData.tracks.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center gap-2.5">
                <TrendingUp className="w-5 h-5 text-[#00E640]" />
                <h2 className="text-xl font-bold font-display text-white">
                  {t.explore.trendingMusic}
                </h2>
              </div>
              <div className="bg-[#151515]/85 rounded-3xl p-2 sm:p-3 border border-white/[0.06] space-y-1">
                {discoveryData.tracks.map((track, idx) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    index={idx}
                    queueContext={discoveryData.tracks}
                    onOpenArtist={onOpenArtist}
                  />
                ))}
              </div>
            </section>
          )}

          {/* 2. Artistes populaires */}
          {discoveryData.artists.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-xl font-bold font-display text-white">
                {t.explore.popularArtists}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 desktop:grid-cols-6 gap-4">
                {discoveryData.artists.map((artist) => (
                  <button
                    key={artist.id}
                    type="button"
                    onClick={() => onOpenArtist(artist.id)}
                    className="group flex flex-col items-center text-center bg-[#151515]/85 hover:bg-[#1E1E1E] p-4 rounded-3xl border border-white/[0.06] transition-colors cursor-pointer space-y-3"
                  >
                    <CoverArt
                      artwork={artist.artwork}
                      alt={artist.name}
                      className="w-24 h-24 md:w-28 md:h-28 group-hover:scale-[1.03] transition-transform"
                      roundedClass="rounded-full"
                    />
                    <div className="min-w-0 w-full space-y-0.5">
                      <div className="flex items-center justify-center gap-1">
                        <p className="text-sm font-semibold text-white truncate group-hover:text-[#00E640] transition-colors">
                          {artist.name}
                        </p>
                        {artist.verified && (
                          <BadgeCheck className="w-3.5 h-3.5 text-[#00E640] shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-[#A0A0A0] truncate">{artist.genre}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* 3. Nouveaux albums */}
          {discoveryData.albums.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center gap-2.5">
                <Disc3 className="w-5 h-5 text-[#00E640]" />
                <h2 className="text-xl font-bold font-display text-white">
                  {t.explore.newAlbums}
                </h2>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 desktop:grid-cols-4 gap-4">
                {discoveryData.albums.map((album) => (
                  <AlbumCard
                    key={album.id}
                    album={album}
                    onOpenAlbum={onOpenAlbum}
                    onQuickPlay={(e) => handlePlayAlbumLead(album, e)}
                    playLabel={t.common.play}
                  />
                ))}
              </div>
            </section>
          )}

          {/* 4. Singles récents */}
          {discoveryData.singles.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-xl font-bold font-display text-white">
                {t.explore.recentSingles}
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-3 desktop:grid-cols-4 gap-4">
                {discoveryData.singles.map((single) => (
                  <AlbumCard
                    key={single.id}
                    album={single}
                    onOpenAlbum={onOpenAlbum}
                    onQuickPlay={(e) => handlePlayAlbumLead(single, e)}
                    playLabel={t.common.play}
                  />
                ))}
              </div>
            </section>
          )}

          {/* 5. Playlists recommandées */}
          {discoveryData.playlists.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center gap-2.5">
                <ListMusic className="w-5 h-5 text-[#00E640]" />
                <h2 className="text-xl font-bold font-display text-white">
                  {t.explore.recommendedPlaylists}
                </h2>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 desktop:grid-cols-5 gap-4">
                {discoveryData.playlists.map((playlist) => (
                  <PlaylistCard
                    key={playlist.id}
                    playlist={playlist}
                    tracksLabel={t.common.tracks}
                    onOpenPlaylist={onOpenPlaylist}
                    onQuickPlay={(e) => handlePlayPlaylistLead(playlist, e)}
                    playLabel={t.common.play}
                  />
                ))}
              </div>
            </section>
          )}

          {/* 6. Podcasts populaires */}
          <div ref={podcastsRef}>
            <PodcastsSection
              podcastCategories={podcastCategories}
              podcastCategory={podcastCategory}
              setPodcastCategory={setPodcastCategory}
              shows={discoveryData.shows}
              visibleEpisodes={discoveryData.episodes}
              currentId={currentItem.id}
              isPlaying={isPlaying}
              sectionTitle={t.explore.popularPodcasts}
              onPlayEpisode={(ep) => {
                if (currentItem.id === ep.id) togglePlayPause();
                else playEpisode(ep, discoveryData.episodes);
              }}
            />
          </div>

          {/* 7. Nouveaux talents du Kongo */}
          {discoveryData.emergingArtists.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-5 h-5 text-[#00E640]" />
                <h2 className="text-xl font-bold font-display text-white">
                  {t.explore.emergingTalents}
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 desktop:grid-cols-3 gap-4">
                {discoveryData.emergingArtists.map((artist) => {
                  const debutTrack = TRACKS.find((tr) => tr.artistId === artist.id);
                  const isActiveTrack = debutTrack && currentItem.id === debutTrack.id;
                  return (
                    <div
                      key={artist.id}
                      onClick={() => onOpenArtist(artist.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onOpenArtist(artist.id);
                        }
                      }}
                      className="group bg-gradient-to-br from-[#003B20]/35 via-[#151515] to-[#111111] hover:border-[#00E640]/40 p-4 rounded-3xl border border-white/[0.07] transition-all cursor-pointer flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-center gap-3.5">
                        <CoverArt
                          artwork={artist.artwork}
                          alt={artist.name}
                          className="w-16 h-16 shrink-0"
                          roundedClass="rounded-2xl"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-[#00E640] truncate">
                            {artist.genre}
                          </p>
                          <h3 className="text-base font-bold text-white truncate group-hover:text-[#00E640] transition-colors">
                            {artist.name}
                          </h3>
                          <p className="text-xs text-[#A0A0A0] truncate">{artist.location}</p>
                        </div>
                      </div>

                      <p className="text-xs text-zinc-300 line-clamp-2 leading-relaxed">
                        {artist.bio}
                      </p>

                      {debutTrack && (
                        <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                          <span className="text-xs text-[#A0A0A0] truncate pr-2">
                            {debutTrack.title}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (isActiveTrack) togglePlayPause();
                              else playTrack(debutTrack, TRACKS.filter((tr) => tr.artistId === artist.id));
                            }}
                            aria-label={`${t.common.play} ${debutTrack.title}`}
                            className="w-9 h-9 rounded-full bg-[#00E640] text-[#050505] flex items-center justify-center shrink-0 hover:brightness-110 transition-all cursor-pointer"
                          >
                            {isActiveTrack && isPlaying ? (
                              <Pause className="w-4 h-4 fill-current" />
                            ) : (
                              <Play className="w-4 h-4 fill-current ml-0.5" />
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </motion.div>
  );
};

function AlbumCard({
  album,
  onOpenAlbum,
  onQuickPlay,
  playLabel,
}: {
  album: Album;
  onOpenAlbum: (album: Album) => void;
  onQuickPlay: (e: React.MouseEvent) => void;
  playLabel: string;
}) {
  return (
    <div
      onClick={() => onOpenAlbum(album)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenAlbum(album);
        }
      }}
      className="group text-left bg-[#151515]/85 hover:bg-[#1E1E1E] p-3.5 rounded-3xl border border-white/[0.06] transition-colors cursor-pointer space-y-3"
    >
      <div className="relative">
        <CoverArt
          artwork={album.artwork}
          alt={album.title}
          className="w-full aspect-square"
          roundedClass="rounded-2xl"
        />
        <button
          type="button"
          onClick={onQuickPlay}
          aria-label={`${playLabel} ${album.title}`}
          className="absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-[#00E640] text-[#050505] flex items-center justify-center shadow-lg opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current ml-0.5" />
        </button>
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-white truncate group-hover:text-[#00E640] transition-colors">
          {album.title}
        </p>
        <p className="text-xs text-[#A0A0A0] truncate mt-0.5 capitalize">
          {album.type} · {album.artistName}
        </p>
      </div>
    </div>
  );
}

function PlaylistCard({
  playlist,
  tracksLabel,
  onOpenPlaylist,
  onQuickPlay,
  playLabel,
}: {
  playlist: Playlist;
  tracksLabel: string;
  onOpenPlaylist: (playlist: Playlist) => void;
  onQuickPlay: (e: React.MouseEvent) => void;
  playLabel: string;
}) {
  return (
    <div
      onClick={() => onOpenPlaylist(playlist)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenPlaylist(playlist);
        }
      }}
      className="group text-left bg-gradient-to-b from-[#003B20]/25 to-[#151515] hover:bg-[#1E1E1E] p-3.5 rounded-3xl border border-white/[0.06] transition-colors cursor-pointer space-y-3"
    >
      <div className="relative">
        <CoverArt
          artwork={playlist.artwork}
          alt={playlist.title}
          className="w-full aspect-square"
          roundedClass="rounded-2xl"
        />
        <button
          type="button"
          onClick={onQuickPlay}
          aria-label={`${playLabel} ${playlist.title}`}
          className="absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-[#00E640] text-[#050505] flex items-center justify-center shadow-lg opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current ml-0.5" />
        </button>
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-white truncate group-hover:text-[#00E640] transition-colors">
          {playlist.title}
        </p>
        <p className="text-xs text-[#A0A0A0] truncate mt-0.5">
          {playlist.trackIds.length} {tracksLabel} · {playlist.curator}
        </p>
      </div>
    </div>
  );
}

function PodcastsSection({
  podcastCategories,
  podcastCategory,
  setPodcastCategory,
  shows,
  visibleEpisodes,
  currentId,
  isPlaying,
  sectionTitle,
  hideCategoryFilter = false,
  onPlayEpisode,
}: {
  podcastCategories: string[];
  podcastCategory: string;
  setPodcastCategory: (c: string) => void;
  shows: typeof PODCAST_SHOWS;
  visibleEpisodes: typeof PODCAST_EPISODES;
  currentId: string;
  isPlaying: boolean;
  sectionTitle: string;
  hideCategoryFilter?: boolean;
  onPlayEpisode: (ep: (typeof PODCAST_EPISODES)[number]) => void;
}) {
  const { t } = useAuth();
  const { isSavedPodcast, toggleSavePodcast } = useLibrary();

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Headphones className="w-5 h-5 text-[#00E640]" />
          <h2 className="text-xl font-bold font-display text-white">{sectionTitle}</h2>
        </div>

        {!hideCategoryFilter && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {podcastCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setPodcastCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  podcastCategory === cat
                    ? 'bg-white text-[#050505]'
                    : 'bg-[#151515] text-zinc-300 hover:text-white'
                }`}
              >
                {cat === 'All' ? t.explore.allGenres : cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {shows.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 desktop:grid-cols-3 gap-4">
          {shows.map((show) => (
            <div
              key={show.id}
              className="bg-[#151515]/85 rounded-3xl p-5 border border-white/[0.06] space-y-3"
            >
              <div className="flex items-center gap-4">
                <CoverArt
                  artwork={show.artwork}
                  alt={show.title}
                  className="w-20 h-20 shrink-0"
                  roundedClass="rounded-2xl"
                />
                <div className="min-w-0">
                  <p className="text-xs text-[#00E640] font-medium">{show.category}</p>
                  <h3 className="text-base font-bold text-white leading-snug">{show.title}</h3>
                  <p className="text-xs text-[#A0A0A0] mt-0.5 flex items-center gap-1">
                    <Mic className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {t.explore.hostsLabel} {show.host}
                    </span>
                  </p>
                </div>
              </div>
              <p className="text-xs text-[#A0A0A0] leading-relaxed">{show.description}</p>
            </div>
          ))}
        </div>
      )}

      {visibleEpisodes.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-base font-semibold text-zinc-200">
            {t.explore.podcastEpisodes}
          </h3>
          <div className="space-y-2">
            {visibleEpisodes.map((ep) => {
              const active = currentId === ep.id;
              return (
                <div
                  key={ep.id}
                  className={`flex items-start sm:items-center gap-4 p-4 rounded-2xl border transition-colors ${
                    active
                      ? 'bg-[#191919] border-[#00E640]/40'
                      : 'bg-[#151515]/85 border-white/[0.06] hover:bg-[#1E1E1E]'
                  }`}
                >
                  <CoverArt
                    artwork={ep.artwork}
                    alt={ep.title}
                    className="w-16 h-16 shrink-0"
                    roundedClass="rounded-xl"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-xs text-[#A0A0A0]">
                      {ep.podcastTitle} · {ep.host} · {ep.publishedDate}
                    </p>
                    <h4
                      className={`text-sm font-bold leading-snug ${
                        active ? 'text-[#00E640]' : 'text-white'
                      }`}
                    >
                      {ep.title}
                    </h4>
                    <p className="text-xs text-[#A0A0A0] line-clamp-2">{ep.description}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void toggleSavePodcast(ep.id)}
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                        isSavedPodcast(ep.id)
                          ? 'bg-[#00E640]/15 border-[#00E640] text-[#00E640]'
                          : 'bg-[#191919] border-white/10 text-zinc-400 hover:text-white'
                      }`}
                      aria-label={isSavedPodcast(ep.id) ? t.library.savedPodcast : t.library.savePodcast}
                    >
                      <Bookmark
                        className={`w-4 h-4 ${isSavedPodcast(ep.id) ? 'fill-current' : ''}`}
                      />
                    </button>
                    <div className="flex flex-col items-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onPlayEpisode(ep)}
                        className="w-11 h-11 rounded-full bg-[#00E640] text-[#050505] flex items-center justify-center hover:brightness-110 transition-all cursor-pointer"
                        aria-label={`${t.common.play} ${ep.title}`}
                      >
                        {active && isPlaying ? (
                          <Pause className="w-4 h-4 fill-current" />
                        ) : (
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        )}
                      </button>
                      <span className="text-[11px] font-mono tabular-nums text-[#A0A0A0]">
                        {formatDuration(ep.duration)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
