import React from 'react';
import { ArrowLeft, BadgeCheck, MapPin, Play, Share2, UserCheck, UserPlus } from 'lucide-react';
import { CoverArt } from '../components/CoverArt';
import { TrackRow } from '../components/TrackRow';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { useMessaging } from '../context/MessagingContext';
import { usePlayer } from '../context/PlayerContext';
import {
  ALBUMS,
  ARTISTS,
  PLAYLISTS,
  TRACKS,
  formatCompactNumber,
} from '../data/kongoCatalog';
import { Album, Playlist } from '../types/music';

interface ArtistProfileScreenProps {
  artistId: string;
  onBack: () => void;
  onOpenAlbum: (album: Album) => void;
  onOpenPlaylist: (playlist: Playlist) => void;
}

export const ArtistProfileScreen: React.FC<ArtistProfileScreenProps> = ({
  artistId,
  onBack,
  onOpenAlbum,
  onOpenPlaylist,
}) => {
  const { t } = useAuth();
  const { isFollowedArtist, toggleFollowArtist } = useLibrary();
  const { requestShareInMessages } = useMessaging();
  const { playTrack } = usePlayer();

  const artist = ARTISTS.find((a) => a.id === artistId) || ARTISTS[0];
  const isFollowing = isFollowedArtist(artist.id);

  const popularTracks = TRACKS.filter((tr) => tr.artistId === artist.id);
  const artistAlbums = ALBUMS.filter((al) => al.artistId === artist.id);
  const artistPlaylists = PLAYLISTS.filter((pl) => artist.playlistIds.includes(pl.id));

  const displayFollowers = artist.followers + (isFollowing ? 1 : 0);

  return (
    <div className="space-y-8 pb-8">
      {/* Top Back Bar */}
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#191919] hover:bg-[#222222] text-xs font-semibold text-white transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        {t.common.back}
      </button>

      {/* Artist Hero Header */}
      <section className="bg-[#121212] rounded-3xl p-5 sm:p-7 desktop:p-8 border border-white/[0.06] flex flex-col md:flex-row items-center md:items-end gap-6 sm:gap-8">
        <div className="w-32 h-32 sm:w-40 sm:h-40 md:w-44 md:h-44 desktop:w-52 desktop:h-52 rounded-full overflow-hidden border-2 border-white/10 shrink-0 shadow-2xl">
          <CoverArt
            artwork={artist.artwork}
            alt={artist.name}
            className="w-full h-full"
            roundedClass="rounded-full"
            sizeHint="lg"
          />
        </div>

        <div className="flex-1 text-center md:text-left space-y-3 min-w-0">
          <div className="flex items-center justify-center md:justify-start gap-2 text-xs text-zinc-400">
            {artist.verified && <BadgeCheck className="w-4 h-4 text-[#00E640]" />}
            <span>{t.artist.verifiedProfile}</span>
            <span aria-hidden="true">·</span>
            <span>{artist.genre}</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-bold font-display text-white">
            {artist.name}
          </h1>

          <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-4 gap-y-1 text-xs text-zinc-300">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#00E640]" />
              {artist.location}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              <strong className="text-white">{formatCompactNumber(artist.monthlyListeners)}</strong>{' '}
              {t.artist.monthlyListeners}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              <strong className="text-white">{formatCompactNumber(displayFollowers)}</strong>{' '}
              {t.artist.followers}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 pt-2">
            {popularTracks.length > 0 && (
              <button
                type="button"
                onClick={() => playTrack(popularTracks[0], popularTracks)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#00E640] text-[#080808] font-semibold text-sm hover:brightness-110 transition-all cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                {t.common.play}
              </button>
            )}

            <button
              type="button"
              onClick={() => void toggleFollowArtist(artist.id)}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl font-semibold text-sm transition-colors cursor-pointer ${
                isFollowing
                  ? 'bg-white text-[#080808]'
                  : 'bg-[#191919] text-white border border-white/15 hover:border-[#00E640]'
              }`}
            >
              {isFollowing ? (
                <>
                  <UserCheck className="w-4 h-4" />
                  {t.artist.following}
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  {t.artist.follow}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                requestShareInMessages({
                  kind: 'artist',
                  itemId: artist.id,
                  title: artist.name,
                  subtitle: `${artist.genre} · ${artist.location}`,
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#191919] text-zinc-200 hover:text-white border border-white/15 hover:border-[#00E640] font-semibold text-sm transition-colors cursor-pointer"
            >
              <Share2 className="w-4 h-4 text-[#00E640]" />
              {t.messages.shareArtist}
            </button>
          </div>
        </div>
      </section>

      {/* Popular Tracks */}
      {popularTracks.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold font-display text-white">
            {t.artist.popularTracks}
          </h2>
          <div className="bg-[#121212] rounded-3xl p-2 sm:p-3 border border-white/[0.06] space-y-1">
            {popularTracks.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                queueContext={popularTracks}
              />
            ))}
          </div>
        </section>
      )}

      {/* Albums & Singles */}
      {artistAlbums.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold font-display text-white">
            {t.artist.albumsAndSingles}
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 desktop:grid-cols-4 gap-4">
            {artistAlbums.map((album) => (
              <button
                key={album.id}
                type="button"
                onClick={() => onOpenAlbum(album)}
                className="group text-left bg-[#121212] hover:bg-[#191919] p-3.5 rounded-3xl border border-white/[0.06] space-y-2.5 cursor-pointer"
              >
                <CoverArt
                  artwork={album.artwork}
                  alt={album.title}
                  className="w-full aspect-square"
                  roundedClass="rounded-2xl"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate group-hover:text-[#00E640]">
                    {album.title}
                  </p>
                  <p className="text-xs text-zinc-400 capitalize">
                    {album.type} · {album.releaseYear}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Playlists & Biography */}
      <div className="grid md:grid-cols-12 gap-6">
        {artistPlaylists.length > 0 && (
          <section className="md:col-span-6 space-y-4">
            <h2 className="text-xl font-bold font-display text-white">
              {t.artist.featuredPlaylists}
            </h2>
            <div className="space-y-3">
              {artistPlaylists.map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => onOpenPlaylist(pl)}
                  className="w-full text-left bg-[#121212] hover:bg-[#191919] p-3.5 rounded-2xl border border-white/[0.06] flex items-center gap-4 cursor-pointer"
                >
                  <CoverArt
                    artwork={pl.artwork}
                    alt={pl.title}
                    className="w-16 h-16"
                    roundedClass="rounded-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-white truncate">{pl.title}</p>
                    <p className="text-xs text-zinc-400 truncate mt-0.5">{pl.subtitle}</p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="md:col-span-6 space-y-4">
          <h2 className="text-xl font-bold font-display text-white">
            {t.artist.biography}
          </h2>
          <div className="bg-[#121212] rounded-3xl p-5 border border-white/[0.06] space-y-3">
            <p className="text-sm text-zinc-300 leading-relaxed">{artist.bio}</p>
            <p className="text-xs text-zinc-500 pt-2 border-t border-white/[0.06]">
              {t.artist.demoNote}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};
