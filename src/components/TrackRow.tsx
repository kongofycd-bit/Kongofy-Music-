import React, { useState } from 'react';
import { Download, Heart, ListPlus, MoreHorizontal, Pause, Play, Plus, Share2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { useMessaging } from '../context/MessagingContext';
import { trackToPlayable, usePlayer } from '../context/PlayerContext';
import { formatDuration } from '../data/kongoCatalog';
import { Track } from '../types/music';
import { CoverArt } from './CoverArt';

interface TrackRowProps {
  track: Track;
  index?: number;
  queueContext?: Track[];
  onOpenArtist?: (artistId: string) => void;
}

export const TrackRow: React.FC<TrackRowProps> = ({
  track,
  index,
  queueContext,
  onOpenArtist,
}) => {
  const { t } = useAuth();
  const {
    isFavoriteTrack,
    toggleFavoriteTrack,
    isDownloadedTrack,
    toggleDownloadTrack,
    customPlaylists,
    addTrackToCustomPlaylist,
  } = useLibrary();
  const { requestShareInMessages } = useMessaging();
  const { currentItem, isPlaying, playTrack, togglePlayPause, addToQueue } = usePlayer();
  const [menuOpen, setMenuOpen] = useState(false);

  const isCurrent = currentItem.id === track.id;
  const isFav = isFavoriteTrack(track.id);
  const isDownloaded = isDownloadedTrack(track.id);

  const handlePlayClick = () => {
    if (isCurrent) {
      togglePlayPause();
    } else {
      playTrack(track, queueContext);
    }
  };

  return (
    <div
      className={`group relative flex items-center gap-3 p-2.5 rounded-2xl transition-colors ${
        isCurrent ? 'bg-[#191919]' : 'hover:bg-[#191919]/75'
      }`}
    >
      {typeof index === 'number' && (
        <span
          className={`w-6 text-center text-xs font-mono tabular-nums hidden sm:block ${
            isCurrent ? 'text-[#00E640] font-semibold' : 'text-zinc-500'
          }`}
        >
          {index + 1}
        </span>
      )}

      {/* Artwork + Play Trigger */}
      <button
        type="button"
        onClick={handlePlayClick}
        className="relative w-12 h-12 shrink-0 rounded-xl overflow-hidden cursor-pointer"
        aria-label={`${t.common.play} ${track.title}`}
      >
        <CoverArt
          artwork={track.artwork}
          alt={track.title}
          className="w-12 h-12"
          roundedClass="rounded-xl"
          sizeHint="sm"
        />
        <div
          className={`absolute inset-0 flex items-center justify-center bg-black/50 transition-opacity ${
            isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          {isCurrent && isPlaying ? (
            <Pause className="w-4 h-4 text-[#00E640] fill-current" />
          ) : (
            <Play className="w-4 h-4 text-white fill-current ml-0.5" />
          )}
        </div>
      </button>

      {/* Title & Artist */}
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={handlePlayClick}
          className={`block text-left text-sm font-semibold truncate w-full cursor-pointer ${
            isCurrent ? 'text-[#00E640]' : 'text-white'
          }`}
        >
          {track.title}
        </button>
        <div className="flex items-center gap-1.5 text-xs text-zinc-400 truncate mt-0.5">
          {onOpenArtist ? (
            <button
              type="button"
              onClick={() => onOpenArtist(track.artistId)}
              className="hover:text-white hover:underline truncate cursor-pointer"
            >
              {track.artistName}
            </button>
          ) : (
            <span className="truncate">{track.artistName}</span>
          )}
          <span aria-hidden="true">·</span>
          <span className="truncate hidden md:inline">{track.genre}</span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={() => void toggleFavoriteTrack(track.id)}
          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-white/5 transition-colors cursor-pointer"
          aria-label={t.library.favorites}
        >
          <Heart
            className={`w-4 h-4 ${
              isFav ? 'fill-[#00E640] text-[#00E640]' : 'text-zinc-400 hover:text-white'
            }`}
          />
        </button>

        <button
          type="button"
          onClick={() => void toggleDownloadTrack(track.id)}
          className="min-w-[40px] min-h-[40px] hidden sm:flex items-center justify-center rounded-xl hover:bg-white/5 transition-colors cursor-pointer"
          aria-label={t.library.downloads}
        >
          <Download
            className={`w-4 h-4 ${
              isDownloaded ? 'text-[#00E640]' : 'text-zinc-400 hover:text-white'
            }`}
          />
        </button>

        <span className="text-xs font-mono tabular-nums text-zinc-400 w-10 text-right hidden sm:inline-block">
          {formatDuration(track.duration)}
        </span>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
            aria-label="Options"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-11 z-30 w-56 rounded-2xl bg-[#222222] border border-white/10 shadow-xl p-1.5 space-y-1">
              <button
                type="button"
                onClick={() => {
                  addToQueue(trackToPlayable(track));
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <ListPlus className="w-4 h-4 text-[#00E640]" />
                {t.common.addToQueue}
              </button>
              <button
                type="button"
                onClick={() => {
                  requestShareInMessages({
                    kind: 'track',
                    itemId: track.id,
                    title: track.title,
                    subtitle: track.artistName,
                  });
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Share2 className="w-4 h-4 text-[#00E640]" />
                {t.messages.shareTrack}
              </button>
              <button
                type="button"
                onClick={() => {
                  void toggleDownloadTrack(track.id);
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-white hover:bg-white/10 transition-colors cursor-pointer sm:hidden"
              >
                <Download className="w-4 h-4 text-[#00E640]" />
                {isDownloaded ? t.library.offlineReady : t.library.downloads}
              </button>
              {customPlaylists.map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => {
                    void addTrackToCustomPlaylist(pl.id, track.id);
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-zinc-200 hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-zinc-400" />
                  <span className="truncate">{pl.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
