import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Bookmark,
  CheckCircle2,
  Cloud,
  CloudOff,
  Disc3,
  Download,
  Edit3,
  Headphones,
  Heart,
  History,
  ListMusic,
  Pause,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { CoverArt } from '../components/CoverArt';
import { TrackRow } from '../components/TrackRow';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import {
  ALBUMS,
  ARTISTS,
  PLAYLISTS,
  PODCAST_EPISODES,
  TRACKS,
  formatDuration,
} from '../data/kongoCatalog';
import { Album, Playlist } from '../types/music';

interface LibraryScreenProps {
  onOpenArtist: (artistId: string) => void;
  onOpenAlbum: (album: Album) => void;
  onOpenPlaylist: (playlist: Playlist) => void;
}

type LibraryTab =
  | 'playlists'
  | 'favorites'
  | 'albums'
  | 'artists'
  | 'downloads'
  | 'recent'
  | 'podcasts';

export const LibraryScreen: React.FC<LibraryScreenProps> = ({
  onOpenArtist,
  onOpenAlbum,
  onOpenPlaylist,
}) => {
  const { t, refreshEmailVerificationStatus } = useAuth();
  const {
    favoriteTrackIds,
    savedAlbumIds,
    savedPlaylistIds,
    downloadedTrackIds,
    followedArtistIds,
    recentTrackIds,
    savedPodcastIds,
    customPlaylists,
    syncStatus,
    isLoadingLibrary,
    toggleSaveAlbum,
    toggleSavePlaylist,
    toggleFollowArtist,
    toggleSavePodcast,
    clearListeningHistory,
    createCustomPlaylist,
    renameCustomPlaylist,
    deleteCustomPlaylist,
    seedStarterLibrary,
  } = useLibrary();
  const { currentItem, isPlaying, playTrack, playEpisode, togglePlayPause } = usePlayer();

  const [activeTab, setActiveTab] = useState<LibraryTab>('playlists');
  const [filterQuery, setFilterQuery] = useState('');
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Inline rename / delete / clear confirmations (zero window.confirm)
  const [renamingPlaylistId, setRenamingPlaylistId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  const [checkingVerify, setCheckingVerify] = useState(false);

  const q = filterQuery.trim().toLowerCase();

  const favoriteTracks = useMemo(
    () =>
      TRACKS.filter(
        (tr) =>
          favoriteTrackIds.includes(tr.id) &&
          (!q ||
            tr.title.toLowerCase().includes(q) ||
            tr.artistName.toLowerCase().includes(q) ||
            tr.albumTitle.toLowerCase().includes(q)),
      ),
    [favoriteTrackIds, q],
  );

  const savedAlbums = useMemo(
    () =>
      ALBUMS.filter(
        (al) =>
          savedAlbumIds.includes(al.id) &&
          (!q || al.title.toLowerCase().includes(q) || al.artistName.toLowerCase().includes(q)),
      ),
    [savedAlbumIds, q],
  );

  const savedPlaylists = useMemo(
    () =>
      [...customPlaylists, ...PLAYLISTS.filter((pl) => savedPlaylistIds.includes(pl.id))].filter(
        (pl) =>
          !q ||
          pl.title.toLowerCase().includes(q) ||
          pl.curator.toLowerCase().includes(q) ||
          pl.subtitle.toLowerCase().includes(q),
      ),
    [customPlaylists, savedPlaylistIds, q],
  );

  const downloadedTracks = useMemo(
    () =>
      TRACKS.filter(
        (tr) =>
          downloadedTrackIds.includes(tr.id) &&
          (!q || tr.title.toLowerCase().includes(q) || tr.artistName.toLowerCase().includes(q)),
      ),
    [downloadedTrackIds, q],
  );

  const recentTracks = useMemo(
    () =>
      recentTrackIds
        .map((id) => TRACKS.find((tr) => tr.id === id))
        .filter(
          (tr): tr is (typeof TRACKS)[number] =>
            Boolean(tr) &&
            (!q ||
              tr!.title.toLowerCase().includes(q) ||
              tr!.artistName.toLowerCase().includes(q)),
        ),
    [recentTrackIds, q],
  );

  const followedArtists = useMemo(
    () =>
      ARTISTS.filter(
        (ar) =>
          followedArtistIds.includes(ar.id) &&
          (!q || ar.name.toLowerCase().includes(q) || ar.genre.toLowerCase().includes(q)),
      ),
    [followedArtistIds, q],
  );

  const savedPodcasts = useMemo(
    () =>
      PODCAST_EPISODES.filter(
        (ep) =>
          savedPodcastIds.includes(ep.id) &&
          (!q ||
            ep.title.toLowerCase().includes(q) ||
            ep.podcastTitle.toLowerCase().includes(q) ||
            ep.host.toLowerCase().includes(q)),
      ),
    [savedPodcastIds, q],
  );

  const totalLibraryCount =
    customPlaylists.length +
    savedPlaylistIds.length +
    favoriteTrackIds.length +
    savedAlbumIds.length +
    followedArtistIds.length +
    downloadedTrackIds.length +
    recentTrackIds.length +
    savedPodcastIds.length;

  const tabs: { id: LibraryTab; label: string; count: number; icon: React.ReactNode }[] = [
    {
      id: 'playlists',
      label: t.library.playlists,
      count: customPlaylists.length + savedPlaylistIds.length,
      icon: <ListMusic className="w-3.5 h-3.5" />,
    },
    {
      id: 'favorites',
      label: t.library.favorites,
      count: favoriteTrackIds.length,
      icon: <Heart className="w-3.5 h-3.5" />,
    },
    {
      id: 'albums',
      label: t.library.albums,
      count: savedAlbumIds.length,
      icon: <Disc3 className="w-3.5 h-3.5" />,
    },
    {
      id: 'artists',
      label: t.library.artists,
      count: followedArtistIds.length,
      icon: <Users className="w-3.5 h-3.5" />,
    },
    {
      id: 'downloads',
      label: t.library.downloads,
      count: downloadedTrackIds.length,
      icon: <Download className="w-3.5 h-3.5" />,
    },
    {
      id: 'recent',
      label: t.library.recent,
      count: recentTrackIds.length,
      icon: <History className="w-3.5 h-3.5" />,
    },
    {
      id: 'podcasts',
      label: t.library.podcasts,
      count: savedPodcastIds.length,
      icon: <Headphones className="w-3.5 h-3.5" />,
    },
  ];

  const handleCreatePlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlaylistName.trim()) return;
    await createCustomPlaylist(newPlaylistName);
    setNewPlaylistName('');
    setShowCreateForm(false);
    setActiveTab('playlists');
  };

  const handleRenameSubmit = async (e: React.FormEvent, playlistId: string) => {
    e.preventDefault();
    if (!renameDraft.trim()) return;
    await renameCustomPlaylist(playlistId, renameDraft);
    setRenamingPlaylistId(null);
    setRenameDraft('');
  };

  const handlePlayAll = (tracks: typeof TRACKS) => {
    if (tracks.length > 0) {
      playTrack(tracks[0], tracks);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header + Create Playlist */}
      <div className="rounded-3xl bg-gradient-to-br from-[#003B20]/40 via-[#0E1812] to-[#050505] border border-white/[0.08] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold font-display text-white">
              {t.library.title}
            </h1>
            <p className="text-sm text-zinc-400">{t.library.subtitle}</p>
          </div>

          <button
            type="button"
            onClick={() => setShowCreateForm((prev) => !prev)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00E640] text-[#050505] font-semibold text-xs hover:brightness-110 transition-all cursor-pointer self-start sm:self-auto shrink-0"
          >
            <Plus className="w-4 h-4" />
            {t.library.newPlaylist}
          </button>
        </div>

        {/* Filter Input + Sync Summary */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder={t.library.searchPlaceholder}
              aria-label={t.library.searchPlaceholder}
              className="w-full h-11 pl-10 pr-10 rounded-2xl bg-[#141414]/90 border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00E640]"
            />
            {filterQuery && (
              <button
                type="button"
                onClick={() => setFilterQuery('')}
                aria-label={t.common.close}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-xl flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {syncStatus === 'live' ? (
              <span className="inline-flex items-center gap-1.5 text-[#00E640] font-medium">
                <Cloud className="w-4 h-4 shrink-0" />
                <span>{t.library.syncLive}</span>
              </span>
            ) : syncStatus === 'unverified' ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-amber-300 font-medium">
                  <CloudOff className="w-4 h-4 shrink-0" />
                  <span>{t.library.syncUnverified}</span>
                </span>
                <button
                  type="button"
                  disabled={checkingVerify}
                  onClick={async () => {
                    setCheckingVerify(true);
                    await refreshEmailVerificationStatus();
                    setCheckingVerify(false);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-amber-400 text-[#050505] text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {t.auth.checkVerification}
                </button>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-zinc-400">
                <CloudOff className="w-4 h-4 shrink-0" />
                <span>{t.library.syncGuest}</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Create Playlist Form */}
      {showCreateForm && (
        <form
          onSubmit={handleCreatePlaylist}
          className="flex flex-col sm:flex-row gap-2.5 p-4 rounded-2xl bg-[#151515] border border-white/10 max-w-lg"
        >
          <input
            type="text"
            value={newPlaylistName}
            onChange={(e) => setNewPlaylistName(e.target.value)}
            placeholder={t.library.playlistNamePlaceholder}
            maxLength={120}
            autoFocus
            className="flex-1 h-11 px-3.5 rounded-xl bg-[#080808] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00E640]"
          />
          <button
            type="submit"
            className="px-5 h-11 rounded-xl bg-[#00E640] text-[#050505] font-semibold text-sm hover:brightness-110 cursor-pointer"
          >
            {t.library.createAction}
          </button>
        </form>
      )}

      {/* 7 Section Filter Tabs */}
      <div
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
        role="tablist"
        aria-label={t.library.title}
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#00E640] text-[#050505]'
                  : 'bg-[#151515] text-zinc-300 hover:bg-[#1F1F1F] hover:text-white border border-white/[0.06]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              <span
                className={`font-mono tabular-nums text-[11px] ${
                  active ? 'text-[#050505]/75' : 'text-zinc-500'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Loading skeleton when initial verified cloud read is running */}
      {isLoadingLibrary && totalLibraryCount === 0 && (
        <div className="space-y-3 animate-pulse">
          <div className="h-24 rounded-3xl bg-[#151515] border border-white/[0.06]" />
          <div className="h-24 rounded-3xl bg-[#151515] border border-white/[0.06]" />
        </div>
      )}

      {/* 1. Mes playlists */}
      {activeTab === 'playlists' &&
        (savedPlaylists.length === 0 ? (
          <EmptyState
            title={t.library.emptyTitle}
            body={t.library.emptyBody}
            onSeedStarter={totalLibraryCount === 0 ? () => void seedStarterLibrary() : undefined}
            seedLabel={t.library.seedStarter}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 desktop:grid-cols-3 gap-4">
            {savedPlaylists.map((pl) => {
              const firstTrack = TRACKS.find((tr) => tr.id === pl.trackIds[0]);
              const isRenaming = renamingPlaylistId === pl.id;
              const isConfirmDelete = confirmDeleteId === pl.id;
              return (
                <div
                  key={pl.id}
                  onClick={() => {
                    if (!isRenaming) onOpenPlaylist(pl);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (!isRenaming && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      onOpenPlaylist(pl);
                    }
                  }}
                  className="group text-left bg-[#121212] hover:bg-[#191919] p-4 rounded-3xl border border-white/[0.06] flex items-center gap-4 cursor-pointer transition-colors"
                >
                  <div className="relative shrink-0">
                    <CoverArt
                      artwork={pl.artwork}
                      alt={pl.title}
                      className="w-20 h-20 md:w-24 md:h-24"
                      roundedClass="rounded-2xl"
                    />
                    {firstTrack && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          playTrack(
                            firstTrack,
                            TRACKS.filter((tr) => pl.trackIds.includes(tr.id)),
                          );
                        }}
                        aria-label={`${t.common.play} ${pl.title}`}
                        className="absolute bottom-1.5 right-1.5 w-9 h-9 rounded-full bg-[#00E640] text-[#050505] flex items-center justify-center shadow-lg opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      </button>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    {isRenaming ? (
                      <form
                        onSubmit={(e) => void handleRenameSubmit(e, pl.id)}
                        onClick={(e) => e.stopPropagation()}
                        className="flex items-center gap-1.5"
                      >
                        <input
                          type="text"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          maxLength={120}
                          autoFocus
                          className="flex-1 min-w-0 h-9 px-2.5 rounded-xl bg-[#080808] border border-[#00E640] text-xs text-white focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="px-2.5 h-9 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold cursor-pointer"
                        >
                          OK
                        </button>
                      </form>
                    ) : (
                      <p className="text-base font-bold text-white truncate group-hover:text-[#00E640] transition-colors">
                        {pl.title}
                      </p>
                    )}

                    <p className="text-xs text-zinc-400 truncate">
                      {pl.curator} · {pl.trackIds.length} {t.common.tracks}
                    </p>

                    <div
                      className="flex items-center gap-2 pt-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {pl.isCustom ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingPlaylistId(isRenaming ? null : pl.id);
                              setRenameDraft(pl.title);
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400 hover:text-white cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>{t.library.renamePlaylist}</span>
                          </button>
                          {!isConfirmDelete ? (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(pl.id)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400 hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>{t.library.deletePlaylist}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteId(null);
                                void deleteCustomPlaylist(pl.id);
                              }}
                              className="text-[11px] font-semibold text-red-400 hover:text-red-300 cursor-pointer"
                            >
                              {t.library.confirmDeletePlaylist}
                            </button>
                          )}
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void toggleSavePlaylist(pl.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#00E640] hover:text-white cursor-pointer"
                        >
                          <Bookmark className="w-3 h-3 fill-current" />
                          <span>{t.library.savedPodcast}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ))}

      {/* 2. Mes titres favoris */}
      {activeTab === 'favorites' && (
        <div className="space-y-3">
          {favoriteTracks.length > 0 && (
            <div className="flex items-center justify-between">
              <p className="text-xs text-zinc-400 tabular-nums">
                {favoriteTracks.length} {t.common.tracks}
              </p>
              <button
                type="button"
                onClick={() => handlePlayAll(favoriteTracks)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold hover:brightness-110 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {t.home.playAll}
              </button>
            </div>
          )}
          <TrackCollectionList
            tracks={favoriteTracks}
            emptyTitle={t.library.emptyTitle}
            emptyBody={t.library.emptyBody}
            onOpenArtist={onOpenArtist}
            onSeedStarter={totalLibraryCount === 0 ? () => void seedStarterLibrary() : undefined}
            seedLabel={t.library.seedStarter}
          />
        </div>
      )}

      {/* 3. Mes albums */}
      {activeTab === 'albums' &&
        (savedAlbums.length === 0 ? (
          <EmptyState
            title={t.library.emptyTitle}
            body={t.library.emptyBody}
            onSeedStarter={totalLibraryCount === 0 ? () => void seedStarterLibrary() : undefined}
            seedLabel={t.library.seedStarter}
          />
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 desktop:grid-cols-4 gap-4">
            {savedAlbums.map((album) => {
              const firstTrack = TRACKS.find((tr) => tr.id === album.trackIds[0]);
              return (
                <div
                  key={album.id}
                  onClick={() => onOpenAlbum(album)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenAlbum(album);
                    }
                  }}
                  className="group text-left bg-[#121212] hover:bg-[#191919] p-3.5 rounded-3xl border border-white/[0.06] space-y-2.5 cursor-pointer transition-colors"
                >
                  <div className="relative">
                    <CoverArt
                      artwork={album.artwork}
                      alt={album.title}
                      className="w-full aspect-square"
                      roundedClass="rounded-2xl"
                    />
                    {firstTrack && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          playTrack(
                            firstTrack,
                            TRACKS.filter((tr) => album.trackIds.includes(tr.id)),
                          );
                        }}
                        aria-label={`${t.common.play} ${album.title}`}
                        className="absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-[#00E640] text-[#050505] flex items-center justify-center shadow-lg opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      </button>
                    )}
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate group-hover:text-[#00E640]">
                        {album.title}
                      </p>
                      <p className="text-xs text-zinc-400 truncate">
                        {album.artistName} · {album.releaseYear}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void toggleSaveAlbum(album.id);
                      }}
                      aria-label={t.library.albums}
                      className="w-8 h-8 rounded-xl text-[#00E640] hover:bg-white/10 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Bookmark className="w-4 h-4 fill-current" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ))}

      {/* 4. Mes artistes suivis */}
      {activeTab === 'artists' &&
        (followedArtists.length === 0 ? (
          <EmptyState
            title={t.library.emptyTitle}
            body={t.library.emptyBody}
            onSeedStarter={totalLibraryCount === 0 ? () => void seedStarterLibrary() : undefined}
            seedLabel={t.library.seedStarter}
          />
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 desktop:grid-cols-4 gap-4">
            {followedArtists.map((artist) => (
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
                className="group text-center bg-[#121212] hover:bg-[#191919] p-5 rounded-3xl border border-white/[0.06] space-y-3 cursor-pointer transition-colors"
              >
                <div className="w-24 h-24 mx-auto rounded-full overflow-hidden border border-white/10 group-hover:border-[#00E640]">
                  <CoverArt
                    artwork={artist.artwork}
                    alt={artist.name}
                    className="w-full h-full"
                    roundedClass="rounded-full"
                  />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-bold text-white truncate group-hover:text-[#00E640] inline-flex items-center justify-center gap-1 max-w-full">
                    <span className="truncate">{artist.name}</span>
                    {artist.verified && <BadgeCheck className="w-3.5 h-3.5 text-[#00E640] shrink-0" />}
                  </p>
                  <p className="text-xs text-zinc-400 truncate">{artist.genre}</p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void toggleFollowArtist(artist.id);
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-zinc-200 cursor-pointer"
                >
                  {t.artist.following}
                </button>
              </div>
            ))}
          </div>
        ))}

      {/* 5. Mes téléchargements */}
      {activeTab === 'downloads' && (
        <div className="space-y-3">
          {downloadedTracks.length > 0 && (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-[#00E640] font-medium">
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {downloadedTracks.length} {t.common.tracks} · {t.library.offlineReady}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handlePlayAll(downloadedTracks)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold hover:brightness-110 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {t.home.playAll}
              </button>
            </div>
          )}
          <TrackCollectionList
            tracks={downloadedTracks}
            emptyTitle={t.library.emptyTitle}
            emptyBody={t.library.emptyBody}
            onOpenArtist={onOpenArtist}
            onSeedStarter={totalLibraryCount === 0 ? () => void seedStarterLibrary() : undefined}
            seedLabel={t.library.seedStarter}
          />
        </div>
      )}

      {/* 6. Mon historique d'écoute */}
      {activeTab === 'recent' && (
        <div className="space-y-3">
          {recentTracks.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-zinc-400 tabular-nums">
                {recentTracks.length} {t.common.tracks}
              </p>
              <div className="flex items-center gap-2">
                {!confirmClearHistory ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClearHistory(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#151515] hover:bg-[#1F1F1F] border border-white/10 text-xs font-semibold text-zinc-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t.library.clearHistory}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmClearHistory(false);
                      void clearListeningHistory();
                    }}
                    className="px-3.5 py-2 rounded-xl bg-red-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    {t.library.confirmClearHistory}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handlePlayAll(recentTracks)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold hover:brightness-110 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  {t.home.playAll}
                </button>
              </div>
            </div>
          )}
          <TrackCollectionList
            tracks={recentTracks}
            emptyTitle={t.library.emptyTitle}
            emptyBody={t.library.emptyBody}
            onOpenArtist={onOpenArtist}
            onSeedStarter={totalLibraryCount === 0 ? () => void seedStarterLibrary() : undefined}
            seedLabel={t.library.seedStarter}
          />
        </div>
      )}

      {/* 7. Mes podcasts enregistrés */}
      {activeTab === 'podcasts' && (
        <div className="space-y-6">
          {savedPodcasts.length === 0 ? (
            <EmptyState
              title={t.library.emptyTitle}
              body={t.library.emptyBody}
              onSeedStarter={totalLibraryCount === 0 ? () => void seedStarterLibrary() : undefined}
              seedLabel={t.library.seedStarter}
            />
          ) : (
            <div className="space-y-2.5">
              {savedPodcasts.map((ep) => {
                const active = currentItem.id === ep.id;
                return (
                  <div
                    key={ep.id}
                    className={`flex items-start sm:items-center gap-4 p-4 rounded-2xl border transition-colors ${
                      active
                        ? 'bg-[#191919] border-[#00E640]/40'
                        : 'bg-[#121212] border-white/[0.06] hover:bg-[#191919]'
                    }`}
                  >
                    <CoverArt
                      artwork={ep.artwork}
                      alt={ep.title}
                      className="w-16 h-16 shrink-0"
                      roundedClass="rounded-xl"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-xs text-[#00E640] font-medium">
                        {ep.podcastTitle} · {ep.host}
                      </p>
                      <h3
                        className={`text-sm font-bold leading-snug ${
                          active ? 'text-[#00E640]' : 'text-white'
                        }`}
                      >
                        {ep.title}
                      </h3>
                      <p className="text-xs text-zinc-400 line-clamp-2">{ep.description}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void toggleSavePodcast(ep.id)}
                        className="w-10 h-10 rounded-xl bg-[#00E640]/15 border border-[#00E640] text-[#00E640] flex items-center justify-center cursor-pointer"
                        aria-label={t.library.savedPodcast}
                      >
                        <Bookmark className="w-4 h-4 fill-current" />
                      </button>
                      <div className="flex flex-col items-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (active) togglePlayPause();
                            else playEpisode(ep, savedPodcasts);
                          }}
                          className="w-11 h-11 rounded-full bg-[#00E640] text-[#050505] flex items-center justify-center hover:brightness-110 transition-all cursor-pointer"
                          aria-label={`${t.common.play} ${ep.title}`}
                        >
                          {active && isPlaying ? (
                            <Pause className="w-4 h-4 fill-current" />
                          ) : (
                            <Play className="w-4 h-4 fill-current ml-0.5" />
                          )}
                        </button>
                        <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                          {formatDuration(ep.duration)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Suggested podcasts to save when few episodes are saved */}
          {PODCAST_EPISODES.some((ep) => !savedPodcastIds.includes(ep.id)) && (
            <div className="space-y-3 pt-2">
              <h3 className="text-sm font-bold text-zinc-300">{t.explore.popularPodcasts}</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 desktop:grid-cols-3 gap-3">
                {PODCAST_EPISODES.filter((ep) => !savedPodcastIds.includes(ep.id)).map((ep) => (
                  <div
                    key={ep.id}
                    className="bg-[#121212] border border-white/[0.06] rounded-2xl p-3.5 flex items-center gap-3"
                  >
                    <CoverArt
                      artwork={ep.artwork}
                      alt={ep.title}
                      className="w-12 h-12 shrink-0"
                      roundedClass="rounded-xl"
                      sizeHint="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-white truncate">{ep.title}</p>
                      <p className="text-[11px] text-zinc-400 truncate">
                        {ep.podcastTitle} · {formatDuration(ep.duration)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void toggleSavePodcast(ep.id)}
                      className="px-3 py-1.5 rounded-xl bg-[#191919] hover:bg-[#00E640] hover:text-[#050505] text-xs font-semibold text-zinc-200 transition-colors shrink-0 cursor-pointer"
                    >
                      {t.library.savePodcast}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

function TrackCollectionList({
  tracks,
  emptyTitle,
  emptyBody,
  onOpenArtist,
  onSeedStarter,
  seedLabel,
}: {
  tracks: typeof TRACKS;
  emptyTitle: string;
  emptyBody: string;
  onOpenArtist: (artistId: string) => void;
  onSeedStarter?: () => void;
  seedLabel?: string;
}) {
  if (tracks.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        body={emptyBody}
        onSeedStarter={onSeedStarter}
        seedLabel={seedLabel}
      />
    );
  }
  return (
    <div className="bg-[#121212] rounded-3xl p-2 sm:p-3 border border-white/[0.06] space-y-1">
      {tracks.map((track, idx) => (
        <TrackRow
          key={track.id}
          track={track}
          index={idx}
          queueContext={tracks}
          onOpenArtist={onOpenArtist}
        />
      ))}
    </div>
  );
}

function EmptyState({
  title,
  body,
  onSeedStarter,
  seedLabel,
}: {
  title: string;
  body: string;
  onSeedStarter?: () => void;
  seedLabel?: string;
}) {
  return (
    <div className="py-14 px-6 text-center bg-[#121212] rounded-3xl border border-white/[0.06] space-y-3">
      <h3 className="text-base font-bold text-white">{title}</h3>
      <p className="text-xs text-zinc-400 max-w-md mx-auto">{body}</p>
      {onSeedStarter && seedLabel && (
        <button
          type="button"
          onClick={onSeedStarter}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold hover:brightness-110 transition-all cursor-pointer mt-2"
        >
          <Sparkles className="w-3.5 h-3.5" />
          {seedLabel}
        </button>
      )}
    </div>
  );
}
