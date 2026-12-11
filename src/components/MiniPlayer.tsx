import React from 'react';
import {
  Download,
  Heart,
  ListMusic,
  Maximize2,
  Mic2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import { formatDuration } from '../data/kongoCatalog';
import { CoverArt } from './CoverArt';

interface MiniPlayerProps {
  tabletSidebarExpanded?: boolean;
  onOpenArtist?: (artistId: string) => void;
}

export const MiniPlayer: React.FC<MiniPlayerProps> = ({
  tabletSidebarExpanded = false,
  onOpenArtist,
}) => {
  const { t } = useAuth();
  const {
    isFavoriteTrack,
    toggleFavoriteTrack,
    isDownloadedTrack,
    toggleDownloadTrack,
  } = useLibrary();
  const {
    currentItem,
    isPlaying,
    currentTime,
    volume,
    isMuted,
    isShuffled,
    repeatMode,
    desktopQueueOpen,
    audioStatus,
    togglePlayPause,
    nextTrack,
    previousTrack,
    seekTo,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    setIsExpanded,
    setActiveTab,
    toggleDesktopQueue,
    retryAudio,
  } = usePlayer();

  const showAudioRecovery =
    isPlaying && (audioStatus === 'interrupted' || audioStatus === 'error');
  const audioIssueText =
    audioStatus === 'interrupted' ? t.player.audioInterrupted : t.player.audioError;

  const progressPct =
    currentItem.duration > 0 ? Math.min(100, (currentTime / currentItem.duration) * 100) : 0;
  const isFav = currentItem.kind === 'track' && isFavoriteTrack(currentItem.id);
  const isDownloaded = currentItem.kind === 'track' && isDownloadedTrack(currentItem.id);

  return (
    <>
      {/* MOBILE (320-767px) & TABLET (768-1199px) PERSISTENT MINI-PLAYER */}
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.25 }}
        className={`desktop:hidden fixed z-40 left-3 right-3 bottom-[72px] md:bottom-4 md:right-5 transition-[left] duration-200 ${
          tabletSidebarExpanded ? 'md:left-[264px]' : 'md:left-[96px]'
        }`}
      >
        <div className="relative overflow-hidden rounded-2xl bg-[#191919]/95 backdrop-blur-xl border border-white/10 shadow-2xl shadow-black/60">
          {/* Top thin progress indicator */}
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-white/10">
            <div
              className="h-full bg-[#00E640] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between gap-2.5 px-3 py-2.5 md:px-4 md:py-3">
            {/* Clickable track info to open Full-Screen Player */}
            <button
              type="button"
              onClick={() => setIsExpanded(true)}
              className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer group"
              aria-label={t.player.nowPlaying}
            >
              <div className="relative w-11 h-11 md:w-12 md:h-12 shrink-0">
                <CoverArt
                  artwork={currentItem.artwork}
                  alt={currentItem.title}
                  className="w-full h-full"
                  roundedClass="rounded-xl"
                  sizeHint="sm"
                />
                {isPlaying && (
                  <div className="absolute inset-0 bg-black/40 rounded-xl flex items-end justify-center gap-[3px] pb-2">
                    <span className="w-[3px] h-3.5 bg-[#00E640] rounded-full animate-eq-1" />
                    <span className="w-[3px] h-4 bg-[#00E640] rounded-full animate-eq-2" />
                    <span className="w-[3px] h-3 bg-[#00E640] rounded-full animate-eq-3" />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white truncate group-hover:text-[#00E640] transition-colors">
                  {currentItem.title}
                </p>
                <p className="text-xs text-zinc-400 truncate">{currentItem.subtitle}</p>
              </div>
            </button>

            {/* Controls */}
            <div className="flex items-center gap-1 shrink-0">
              {currentItem.kind === 'track' && (
                <button
                  type="button"
                  onClick={() => void toggleFavoriteTrack(currentItem.id)}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-white/5 transition-colors cursor-pointer"
                  aria-label={t.library.favorites}
                >
                  <Heart
                    className={`w-5 h-5 transition-colors ${
                      isFav ? 'fill-[#00E640] text-[#00E640]' : 'text-zinc-300'
                    }`}
                  />
                </button>
              )}

              <button
                type="button"
                onClick={previousTrack}
                className="min-w-[44px] min-h-[44px] hidden md:flex items-center justify-center rounded-xl text-zinc-300 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                aria-label="Previous"
              >
                <SkipBack className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={togglePlayPause}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white text-[#080808] hover:bg-[#00E640] transition-colors cursor-pointer"
                aria-label={isPlaying ? t.common.pause : t.common.play}
              >
                {isPlaying ? (
                  <Pause className="w-5 h-5 fill-current" />
                ) : (
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={nextTrack}
                className="min-w-[44px] min-h-[44px] hidden sm:flex items-center justify-center rounded-xl text-zinc-300 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                aria-label="Next"
              >
                <SkipForward className="w-5 h-5" />
              </button>
            </div>
          </div>
          {showAudioRecovery && (
            <div className="px-3 pb-2 flex items-center justify-between gap-2 text-[11px] text-amber-200 bg-amber-500/10 border-t border-amber-500/20">
              <span className="truncate">{audioIssueText}</span>
              <button
                type="button"
                onClick={retryAudio}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#00E640] text-[#050505] font-semibold shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                {t.player.audioRetry}
              </button>
            </div>
          )}
        </div>
      </motion.div>

      {/* DESKTOP (1200px+) FULL-WIDTH BOTTOM MUSIC PLAYER BAR */}
      <footer
        aria-label={t.player.nowPlaying}
        className="hidden desktop:flex fixed bottom-0 left-0 right-0 z-40 h-[88px] bg-[#0A0A0A]/95 backdrop-blur-2xl border-t border-white/[0.08] px-6 items-center justify-between gap-6"
      >
        {/* Left Zone: Track Info */}
        <div className="flex items-center gap-3.5 w-[28%] min-w-[240px]">
          <button
            type="button"
            onClick={() => {
              setActiveTab('artwork');
              setIsExpanded(true);
            }}
            className="relative w-14 h-14 shrink-0 rounded-xl overflow-hidden cursor-pointer group"
            aria-label={t.player.nowPlaying}
          >
            <CoverArt
              artwork={currentItem.artwork}
              alt={currentItem.title}
              className="w-14 h-14"
              roundedClass="rounded-xl"
              sizeHint="sm"
            />
            {isPlaying && (
              <div className="absolute inset-0 bg-black/40 flex items-end justify-center gap-[3px] pb-2">
                <span className="w-[3px] h-3.5 bg-[#00E640] rounded-full animate-eq-1" />
                <span className="w-[3px] h-4 bg-[#00E640] rounded-full animate-eq-2" />
                <span className="w-[3px] h-3 bg-[#00E640] rounded-full animate-eq-3" />
              </div>
            )}
          </button>

          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => {
                setActiveTab('artwork');
                setIsExpanded(true);
              }}
              className="text-sm font-semibold text-white hover:text-[#00E640] transition-colors truncate block max-w-full text-left cursor-pointer"
            >
              {currentItem.title}
            </button>
            {currentItem.artistId && onOpenArtist ? (
              <button
                type="button"
                onClick={() => onOpenArtist(currentItem.artistId!)}
                className="text-xs text-[#A0A0A0] hover:text-white transition-colors truncate block max-w-full text-left cursor-pointer"
              >
                {currentItem.subtitle}
              </button>
            ) : (
              <p className="text-xs text-[#A0A0A0] truncate">{currentItem.subtitle}</p>
            )}
          </div>

          {currentItem.kind === 'track' && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => void toggleFavoriteTrack(currentItem.id)}
                className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-white/5 transition-colors cursor-pointer"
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
                onClick={() => void toggleDownloadTrack(currentItem.id)}
                className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-white/5 transition-colors cursor-pointer"
                aria-label={t.library.downloads}
              >
                <Download
                  className={`w-4 h-4 ${
                    isDownloaded ? 'text-[#00E640]' : 'text-zinc-400 hover:text-white'
                  }`}
                />
              </button>
            </div>
          )}
        </div>

        {/* Center Zone: Transport Controls + Scrubber */}
        <div className="flex-1 max-w-xl flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleShuffle}
              title={`${t.player.shuffle} (S)`}
              aria-label={t.player.shuffle}
              className={`w-8 h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                isShuffled ? 'text-[#00E640]' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Shuffle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={previousTrack}
              aria-label="Previous"
              className="w-9 h-9 flex items-center justify-center rounded-xl text-zinc-200 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
            >
              <SkipBack className="w-5 h-5 fill-current" />
            </button>

            <button
              type="button"
              onClick={togglePlayPause}
              title={`${isPlaying ? t.common.pause : t.common.play} (Space)`}
              aria-label={isPlaying ? t.common.pause : t.common.play}
              className="w-10 h-10 rounded-full bg-[#00E640] text-[#050505] flex items-center justify-center hover:brightness-110 active:scale-95 transition-all cursor-pointer shadow-md shadow-[#00E640]/20"
            >
              {isPlaying ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={nextTrack}
              aria-label="Next"
              className="w-9 h-9 flex items-center justify-center rounded-xl text-zinc-200 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
            >
              <SkipForward className="w-5 h-5 fill-current" />
            </button>

            <button
              type="button"
              onClick={cycleRepeat}
              title={`${t.player.repeat} (R)`}
              aria-label={t.player.repeat}
              className={`w-8 h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                repeatMode !== 'off' ? 'text-[#00E640]' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {repeatMode === 'one' ? (
                <Repeat1 className="w-4 h-4" />
              ) : (
                <Repeat className="w-4 h-4" />
              )}
            </button>
          </div>

          <div className="w-full flex items-center gap-2.5">
            <span className="text-[11px] font-mono tabular-nums text-zinc-400 w-9 text-right">
              {formatDuration(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={currentItem.duration}
              value={currentTime}
              onChange={(e) => seekTo(Number(e.target.value))}
              aria-label="Position"
              className="flex-1 h-1.5 rounded-full accent-[#00E640] bg-white/15 cursor-pointer"
            />
            <span className="text-[11px] font-mono tabular-nums text-zinc-400 w-9">
              {formatDuration(currentItem.duration)}
            </span>
          </div>
        </div>

        {/* Right Zone: Lyrics, Queue Toggle, Volume, Full-Screen Expand */}
        <div className="flex items-center justify-end gap-2 w-[26%] min-w-[220px]">
          <button
            type="button"
            onClick={() => {
              setActiveTab('lyrics');
              setIsExpanded(true);
            }}
            title={`${t.player.lyrics} (L)`}
            aria-label={t.player.lyrics}
            className="w-9 h-9 flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <Mic2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleDesktopQueue}
            title={`${t.player.queue} (Q)`}
            aria-label={t.player.queue}
            aria-pressed={desktopQueueOpen}
            className={`w-9 h-9 flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
              desktopQueueOpen
                ? 'text-[#00E640] bg-[#00E640]/15'
                : 'text-zinc-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <ListMusic className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5 w-28">
            <button
              type="button"
              onClick={toggleMute}
              title={`${t.player.volume} (M)`}
              aria-label={t.player.volume}
              className="w-8 h-8 flex items-center justify-center rounded-lg text-zinc-400 hover:text-white transition-colors cursor-pointer"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={isMuted ? 0 : volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label={t.player.volume}
              className="w-full h-1.5 rounded-full accent-[#00E640] bg-white/15 cursor-pointer"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setActiveTab('artwork');
              setIsExpanded(true);
            }}
            title="Plein écran (F)"
            aria-label={t.player.nowPlaying}
            className="w-9 h-9 flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </footer>
    </>
  );
};
