import React, { useState } from 'react';
import { Bookmark, Check, Edit3, Play, Share2, Trash2, X } from 'lucide-react';
import { CoverArt } from './CoverArt';
import { TrackRow } from './TrackRow';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { useMessaging } from '../context/MessagingContext';
import { usePlayer } from '../context/PlayerContext';
import { TRACKS } from '../data/kongoCatalog';
import { Album, Playlist } from '../types/music';

interface CollectionDetailModalProps {
  album: Album | null;
  playlist: Playlist | null;
  onClose: () => void;
  onOpenArtist: (artistId: string) => void;
}

export const CollectionDetailModal: React.FC<CollectionDetailModalProps> = ({
  album,
  playlist,
  onClose,
  onOpenArtist,
}) => {
  const { t } = useAuth();
  const {
    customPlaylists,
    isSavedAlbum,
    toggleSaveAlbum,
    isSavedPlaylist,
    toggleSavePlaylist,
    renameCustomPlaylist,
    deleteCustomPlaylist,
    removeTrackFromCustomPlaylist,
  } = useLibrary();
  const { requestShareInMessages } = useMessaging();
  const { playTrack } = usePlayer();

  const [renaming, setRenaming] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!album && !playlist) return null;

  // Resolve latest version of custom playlist from live LibraryContext
  const livePlaylist =
    playlist && playlist.isCustom
      ? customPlaylists.find((p) => p.id === playlist.id) || playlist
      : playlist;

  const trackIds = album ? album.trackIds : livePlaylist!.trackIds;
  const tracks = trackIds
    .map((id) => TRACKS.find((tr) => tr.id === id))
    .filter((tr): tr is (typeof TRACKS)[number] => Boolean(tr));

  const title = album ? album.title : livePlaylist!.title;
  const subtitle = album
    ? `${album.artistName} · ${album.releaseYear} · ${album.genre}`
    : `${livePlaylist!.curator} · ${tracks.length} ${t.common.tracks}`;
  const description = album ? album.description : livePlaylist!.subtitle;
  const artwork = album ? album.artwork : livePlaylist!.artwork;
  const isSaved = album
    ? isSavedAlbum(album.id)
    : livePlaylist?.isCustom
      ? true
      : isSavedPlaylist(livePlaylist!.id);

  const handleToggleSave = () => {
    if (album) void toggleSaveAlbum(album.id);
    else if (livePlaylist && !livePlaylist.isCustom) void toggleSavePlaylist(livePlaylist.id);
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!livePlaylist?.isCustom || !titleDraft.trim()) return;
    await renameCustomPlaylist(livePlaylist.id, titleDraft);
    setRenaming(false);
  };

  const handleDeletePlaylist = async () => {
    if (!livePlaylist?.isCustom) return;
    await deleteCustomPlaylist(livePlaylist.id);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4 md:p-6"
      onClick={onClose}
    >
      <div
        className="max-w-2xl desktop:max-w-3xl w-full bg-[#121212] rounded-3xl border border-white/10 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 sm:p-7 bg-[#191919] flex flex-col sm:flex-row items-center sm:items-end gap-5 relative">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 w-11 h-11 rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center text-white cursor-pointer"
            aria-label={t.common.close}
          >
            <X className="w-5 h-5" />
          </button>

          <CoverArt
            artwork={artwork}
            alt={title}
            className="w-32 h-32 sm:w-36 sm:h-36 md:w-44 md:h-44 shadow-xl shrink-0"
            roundedClass="rounded-2xl"
          />

          <div className="flex-1 text-center sm:text-left space-y-2 min-w-0">
            {renaming && livePlaylist?.isCustom ? (
              <form onSubmit={handleRenameSubmit} className="flex items-center gap-2 pr-10">
                <input
                  type="text"
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  maxLength={120}
                  autoFocus
                  className="flex-1 h-10 px-3 rounded-xl bg-[#080808] border border-[#00E640] text-sm text-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3.5 h-10 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold cursor-pointer"
                >
                  OK
                </button>
              </form>
            ) : (
              <h2 className="text-2xl font-bold font-display text-white">{title}</h2>
            )}

            <p className="text-xs text-zinc-300">{subtitle}</p>
            <p className="text-xs text-zinc-400 line-clamp-2">{description}</p>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 pt-2">
              {tracks.length > 0 && (
                <button
                  type="button"
                  onClick={() => playTrack(tracks[0], tracks)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#00E640] text-[#080808] font-semibold text-xs hover:brightness-110 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  {t.home.playAll}
                </button>
              )}
              {(!livePlaylist || !livePlaylist.isCustom) && (
                <button
                  type="button"
                  onClick={handleToggleSave}
                  className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    isSaved
                      ? 'bg-white text-[#080808] border-white'
                      : 'bg-transparent text-white border-white/15 hover:border-[#00E640]'
                  }`}
                >
                  {isSaved ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                  {t.nav.library}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (album) {
                    requestShareInMessages({
                      kind: 'album',
                      itemId: album.id,
                      title: album.title,
                      subtitle: `${album.artistName} · ${album.releaseYear}`,
                    });
                  } else if (livePlaylist) {
                    requestShareInMessages({
                      kind: 'playlist',
                      itemId: livePlaylist.id,
                      title: livePlaylist.title,
                      subtitle: livePlaylist.curator,
                    });
                  }
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold border border-white/15 hover:border-[#00E640] text-white transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-[#00E640]" />
                {album ? t.messages.shareAlbum : t.messages.sharePlaylist}
              </button>
              {livePlaylist?.isCustom && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setTitleDraft(livePlaylist.title);
                      setRenaming((prev) => !prev);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/15 text-white cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    {t.library.renamePlaylist}
                  </button>
                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-red-500/15 hover:bg-red-500/25 text-red-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {t.library.deletePlaylist}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleDeletePlaylist()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-red-500 text-white cursor-pointer"
                    >
                      {t.library.confirmDeletePlaylist}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-1">
          {tracks.length === 0 ? (
            <p className="text-xs text-zinc-400 text-center py-8">{t.library.emptyTitle}</p>
          ) : (
            tracks.map((track, idx) => (
              <div key={track.id} className="flex items-center gap-2">
                <div className="flex-1 min-w-0">
                  <TrackRow
                    track={track}
                    index={idx}
                    queueContext={tracks}
                    onOpenArtist={(artistId) => {
                      onClose();
                      onOpenArtist(artistId);
                    }}
                  />
                </div>
                {livePlaylist?.isCustom && (
                  <button
                    type="button"
                    onClick={() => void removeTrackFromCustomPlaylist(livePlaylist.id, track.id)}
                    aria-label={`${t.library.deletePlaylist} ${track.title}`}
                    className="w-9 h-9 rounded-xl text-zinc-400 hover:text-red-400 hover:bg-red-500/10 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
