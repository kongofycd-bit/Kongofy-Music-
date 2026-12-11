import React, { useState } from 'react';
import {
  Clock,
  Disc3,
  EyeOff,
  Heart,
  History,
  ListMusic,
  Play,
  Plus,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLibrary } from '../../context/LibraryContext';
import { usePlayer } from '../../context/PlayerContext';
import { ALBUMS, ARTISTS, PLAYLISTS, TRACKS } from '../../data/kongoCatalog';
import { Album, Playlist, UserProfile } from '../../types/music';
import { CoverArt } from '../CoverArt';
import { TrackRow } from '../TrackRow';

type ActivityTab = 'playlists' | 'favorites' | 'albums' | 'artists' | 'recent' | 'history';

interface ProfileActivitySectionProps {
  profile: UserProfile;
  onOpenArtist: (artistId: string) => void;
  onOpenAlbum: (album: Album) => void;
  onOpenPlaylist: (playlist: Playlist) => void;
}

export const ProfileActivitySection: React.FC<ProfileActivitySectionProps> = ({
  profile,
  onOpenArtist,
  onOpenAlbum,
  onOpenPlaylist,
}) => {
  const { t, updateUserProfile } = useAuth();
  const {
    customPlaylists,
    savedPlaylistIds,
    favoriteTrackIds,
    savedAlbumIds,
    followedArtistIds,
    recentTrackIds,
    createCustomPlaylist,
  } = useLibrary();

  const [activeTab, setActiveTab] = useState<ActivityTab>('playlists');
  const [newPlaylistTitle, setNewPlaylistTitle] = useState('');
  const [creatingPlaylist, setCreatingPlaylist] = useState(false);

  const favoriteTracks = favoriteTrackIds
    .map((id) => TRACKS.find((tr) => tr.id === id))
    .filter((tr): tr is NonNullable<typeof tr> => Boolean(tr));

  const savedAlbums = savedAlbumIds
    .map((id) => ALBUMS.find((al) => al.id === id))
    .filter((al): al is NonNullable<typeof al> => Boolean(al));

  const followedArtists = followedArtistIds
    .map((id) => ARTISTS.find((ar) => ar.id === id))
    .filter((ar): ar is NonNullable<typeof ar> => Boolean(ar));

  const savedPlaylists = savedPlaylistIds
    .map((id) => PLAYLISTS.find((pl) => pl.id === id))
    .filter((pl): pl is NonNullable<typeof pl> => Boolean(pl));

  const allUserPlaylists = [...customPlaylists, ...savedPlaylists];

  const recentTracks = recentTrackIds
    .map((id) => TRACKS.find((tr) => tr.id === id))
    .filter((tr): tr is NonNullable<typeof tr> => Boolean(tr));

  const tabs: { id: ActivityTab; label: string; count: number; icon: React.ReactNode }[] = [
    {
      id: 'playlists',
      label: t.profile.activityTabs.playlists,
      count: allUserPlaylists.length,
      icon: <ListMusic className="w-3.5 h-3.5" />,
    },
    {
      id: 'favorites',
      label: t.profile.activityTabs.favorites,
      count: favoriteTracks.length,
      icon: <Heart className="w-3.5 h-3.5" />,
    },
    {
      id: 'albums',
      label: t.profile.activityTabs.albums,
      count: savedAlbums.length,
      icon: <Disc3 className="w-3.5 h-3.5" />,
    },
    {
      id: 'artists',
      label: t.profile.activityTabs.artists,
      count: followedArtists.length,
      icon: <Users className="w-3.5 h-3.5" />,
    },
    {
      id: 'recent',
      label: t.profile.activityTabs.recent,
      count: Math.min(recentTracks.length, 5),
      icon: <Clock className="w-3.5 h-3.5" />,
    },
    {
      id: 'history',
      label: t.profile.activityTabs.history,
      count: recentTracks.length,
      icon: <History className="w-3.5 h-3.5" />,
    },
  ];

  const handleCreatePlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlaylistTitle.trim()) return;
    setCreatingPlaylist(true);
    await createCustomPlaylist(newPlaylistTitle);
    setNewPlaylistTitle('');
    setCreatingPlaylist(false);
  };

  return (
    <section className="rounded-3xl bg-[#111111] border border-white/[0.06] p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h3 className="text-lg font-bold font-display text-white">
          {t.profile.activityTitle}
        </h3>
        <span className="text-xs text-zinc-400">
          {profile.playlistsPublic === false ? 'Playlists privées' : t.profile.publicPlaylists}
          {' · '}
          {profile.showListeningActivity === false
            ? 'Historique masqué aux autres'
            : t.profile.listeningActivity}
        </span>
      </div>

      {/* Horizontal Scrollable Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                active
                  ? 'bg-[#00E640] text-[#050505]'
                  : 'bg-[#191919] text-zinc-300 hover:bg-[#222222] hover:text-white'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              <span
                className={`text-[11px] font-mono tabular-nums ${
                  active ? 'text-[#050505]/75' : 'text-zinc-500'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'playlists' && (
        <div className="space-y-4">
          <form onSubmit={handleCreatePlaylist} className="flex gap-2">
            <input
              type="text"
              value={newPlaylistTitle}
              onChange={(e) => setNewPlaylistTitle(e.target.value)}
              placeholder={t.library.playlistNamePlaceholder}
              maxLength={120}
              className="flex-1 h-10 px-3.5 rounded-xl bg-[#191919] border border-white/10 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#00E640]"
            />
            <button
              type="submit"
              disabled={creatingPlaylist || !newPlaylistTitle.trim()}
              className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold disabled:opacity-45 cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{t.library.createAction}</span>
            </button>
          </form>

          {allUserPlaylists.length === 0 ? (
            <p className="text-xs text-zinc-400 py-4">{t.library.emptyBody}</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
              {allUserPlaylists.map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => onOpenPlaylist(pl)}
                  className="group flex items-center gap-3 p-3 rounded-2xl bg-[#171717] hover:bg-[#1F1F1F] border border-white/[0.05] text-left transition-colors cursor-pointer"
                >
                  <CoverArt
                    artwork={pl.artwork}
                    alt={pl.title}
                    className="w-14 h-14"
                    roundedClass="rounded-xl"
                    sizeHint="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white group-hover:text-[#00E640] truncate transition-colors">
                      {pl.title}
                    </p>
                    <p className="text-xs text-zinc-400 truncate mt-0.5">
                      {pl.trackIds.length} {t.common.tracks}
                      {pl.isCustom ? ' · Créée par vous' : ''}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'favorites' && (
        <div className="space-y-1">
          {favoriteTracks.length === 0 ? (
            <p className="text-xs text-zinc-400 py-4">{t.library.emptyBody}</p>
          ) : (
            favoriteTracks.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                queueContext={favoriteTracks}
                onOpenArtist={onOpenArtist}
              />
            ))
          )}
        </div>
      )}

      {activeTab === 'albums' && (
        <div>
          {savedAlbums.length === 0 ? (
            <p className="text-xs text-zinc-400 py-4">{t.library.emptyBody}</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {savedAlbums.map((album) => (
                <button
                  key={album.id}
                  type="button"
                  onClick={() => onOpenAlbum(album)}
                  className="group text-left space-y-2.5 cursor-pointer"
                >
                  <CoverArt
                    artwork={album.artwork}
                    alt={album.title}
                    className="w-full aspect-square group-hover:scale-[1.02] transition-transform"
                    roundedClass="rounded-2xl"
                    sizeHint="md"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white group-hover:text-[#00E640] truncate">
                      {album.title}
                    </p>
                    <p className="text-xs text-zinc-400 truncate">
                      {album.artistName} · {album.releaseYear}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'artists' && (
        <div>
          {followedArtists.length === 0 ? (
            <p className="text-xs text-zinc-400 py-4">{t.library.emptyBody}</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {followedArtists.map((artist) => (
                <button
                  key={artist.id}
                  type="button"
                  onClick={() => onOpenArtist(artist.id)}
                  className="group p-3 rounded-2xl bg-[#171717] hover:bg-[#1F1F1F] text-center space-y-2.5 transition-colors cursor-pointer"
                >
                  <CoverArt
                    artwork={artist.artwork}
                    alt={artist.name}
                    className="w-20 h-20 mx-auto"
                    roundedClass="rounded-full"
                    sizeHint="md"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white group-hover:text-[#00E640] truncate">
                      {artist.name}
                    </p>
                    <p className="text-xs text-zinc-400 truncate">{artist.genre}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'recent' && (
        <div className="space-y-1">
          {recentTracks.length === 0 ? (
            <p className="text-xs text-zinc-400 py-4">{t.library.emptyBody}</p>
          ) : (
            recentTracks.slice(0, 5).map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                queueContext={recentTracks}
                onOpenArtist={onOpenArtist}
              />
            ))
          )}
        </div>
      )}

      {activeTab === 'history' && (
        <div className="space-y-3">
          {profile.showListeningActivity === false && (
            <div className="p-3.5 rounded-2xl bg-[#181818] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-zinc-300">
                <EyeOff className="w-4 h-4 text-zinc-400 shrink-0" />
                <span>
                  Votre activité d’écoute est actuellement privée (visible uniquement par vous).
                </span>
              </div>
              <button
                type="button"
                onClick={() => void updateUserProfile({ showListeningActivity: true })}
                className="px-3 py-1.5 rounded-xl bg-[#00E640]/15 text-[#00E640] text-xs font-semibold cursor-pointer shrink-0"
              >
                Rendre visible
              </button>
            </div>
          )}

          {recentTracks.length === 0 ? (
            <p className="text-xs text-zinc-400 py-4">{t.library.emptyBody}</p>
          ) : (
            <div className="space-y-1">
              {recentTracks.map((track, idx) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={idx}
                  queueContext={recentTracks}
                  onOpenArtist={onOpenArtist}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};

interface DesktopProfileActivityPanelProps {
  profile: UserProfile;
  onOpenArtist: (artistId: string) => void;
  onOpenPlaylist: (playlist: Playlist) => void;
}

export const DesktopProfileActivityPanel: React.FC<DesktopProfileActivityPanelProps> = ({
  profile,
  onOpenArtist,
  onOpenPlaylist,
}) => {
  const { t } = useAuth();
  const { recentTrackIds, customPlaylists, followedArtistIds } = useLibrary();
  const { playTrack, currentItem } = usePlayer();

  const recentTracks = recentTrackIds
    .map((id) => TRACKS.find((tr) => tr.id === id))
    .filter((tr): tr is NonNullable<typeof tr> => Boolean(tr))
    .slice(0, 5);

  const followedArtists = followedArtistIds
    .map((id) => ARTISTS.find((ar) => ar.id === id))
    .filter((ar): ar is NonNullable<typeof ar> => Boolean(ar))
    .slice(0, 4);

  return (
    <aside
      aria-label="Activité récente"
      className="hidden desktop:flex desktop:flex-col gap-5 sticky top-6"
    >
      {/* Recent Listening Panel */}
      <div className="rounded-3xl bg-[#111111] border border-white/[0.06] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold font-display text-white">
            {t.profile.activityTabs.recent}
          </h3>
          <span className="text-[11px] text-zinc-500">
            {profile.showListeningActivity === false ? 'Privé' : 'Public'}
          </span>
        </div>

        {recentTracks.length === 0 ? (
          <p className="text-xs text-zinc-500">{t.library.emptyTitle}</p>
        ) : (
          <div className="space-y-2">
            {recentTracks.map((track) => {
              const active = currentItem.id === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => playTrack(track, recentTracks)}
                  className={`w-full flex items-center gap-3 p-2 rounded-2xl text-left transition-colors cursor-pointer ${
                    active ? 'bg-[#1B1B1B]' : 'hover:bg-[#181818]'
                  }`}
                >
                  <div className="relative w-11 h-11 shrink-0 rounded-xl overflow-hidden">
                    <CoverArt
                      artwork={track.artwork}
                      alt={track.title}
                      className="w-11 h-11"
                      roundedClass="rounded-xl"
                      sizeHint="sm"
                    />
                    <span className="absolute inset-0 bg-black/40 opacity-0 hover:opacity-100 flex items-center justify-center transition-opacity">
                      <Play className="w-3.5 h-3.5 text-white fill-current" />
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs font-semibold truncate ${
                        active ? 'text-[#00E640]' : 'text-white'
                      }`}
                    >
                      {track.title}
                    </p>
                    <p className="text-[11px] text-zinc-400 truncate">{track.artistName}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Followed Artists */}
      <div className="rounded-3xl bg-[#111111] border border-white/[0.06] p-5 space-y-3.5">
        <h3 className="text-sm font-bold font-display text-white">
          {t.profile.activityTabs.artists}
        </h3>
        {followedArtists.length === 0 ? (
          <p className="text-xs text-zinc-500">{t.library.emptyTitle}</p>
        ) : (
          <div className="space-y-2">
            {followedArtists.map((artist) => (
              <button
                key={artist.id}
                type="button"
                onClick={() => onOpenArtist(artist.id)}
                className="w-full flex items-center gap-3 p-2 rounded-2xl hover:bg-[#181818] text-left transition-colors cursor-pointer"
              >
                <CoverArt
                  artwork={artist.artwork}
                  alt={artist.name}
                  className="w-10 h-10"
                  roundedClass="rounded-full"
                  sizeHint="sm"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-white truncate">{artist.name}</p>
                  <p className="text-[11px] text-zinc-400 truncate">{artist.genre}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Created Playlists Quick Access */}
      {customPlaylists.length > 0 && (
        <div className="rounded-3xl bg-[#111111] border border-white/[0.06] p-5 space-y-3">
          <h3 className="text-sm font-bold font-display text-white">
            {t.profile.activityTabs.playlists}
          </h3>
          <div className="space-y-2">
            {customPlaylists.slice(0, 4).map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => onOpenPlaylist(pl)}
                className="w-full flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#171717] hover:bg-[#1F1F1F] text-left cursor-pointer"
              >
                <span className="text-xs font-medium text-white truncate">{pl.title}</span>
                <span className="text-[11px] text-zinc-400 shrink-0 tabular-nums">
                  {pl.trackIds.length}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
};
