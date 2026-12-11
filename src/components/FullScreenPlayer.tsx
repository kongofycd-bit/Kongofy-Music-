import React from 'react';
import {
  Bookmark,
  ChevronDown,
  Download,
  Heart,
  ListMusic,
  Mic2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  Shuffle,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import { formatDuration } from '../data/kongoCatalog';
import { CoverArt } from './CoverArt';

interface FullScreenPlayerProps {
  onOpenArtist: (artistId: string) => void;
  onOpenPremium: () => void;
}

export const FullScreenPlayer: React.FC<FullScreenPlayerProps> = ({
  onOpenArtist,
  onOpenPremium,
}) => {
  const { t, profile, audioQuality } = useAuth();
  const {
    isFavoriteTrack,
    toggleFavoriteTrack,
    isDownloadedTrack,
    toggleDownloadTrack,
    isSavedPodcast,
    toggleSavePodcast,
  } = useLibrary();
  const {
    currentItem,
    queue,
    isPlaying,
    currentTime,
    volume,
    isMuted,
    isShuffled,
    repeatMode,
    isExpanded,
    activeTab,
    audioStatus,
    setIsExpanded,
    setActiveTab,
    playQueueItem,
    togglePlayPause,
    nextTrack,
    previousTrack,
    seekTo,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    retryAudio,
  } = usePlayer();

  const showAudioRecovery =
    isPlaying && (audioStatus === 'interrupted' || audioStatus === 'error');
  const audioIssueText =
    audioStatus === 'interrupted' ? t.player.audioInterrupted : t.player.audioError;

  const isFav = currentItem.kind === 'track' && isFavoriteTrack(currentItem.id);
  const isDownloaded = currentItem.kind === 'track' && isDownloadedTrack(currentItem.id);
  const isPodcastSaved = currentItem.kind === 'podcast' && isSavedPodcast(currentItem.id);
  const lyrics = currentItem.lyrics || [];

  const activeLyricIndex = lyrics.reduce((acc, line, index) => {
    return currentTime >= line.time ? index : acc;
  }, 0);

  return (
    <AnimatePresence>
      {isExpanded && (
        <motion.div
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 32, stiffness: 300 }}
          className="fixed inset-0 z-50 bg-[#080808] text-white flex flex-col overflow-hidden"
        >
          {/* Ambient Blurred Background Artwork */}
          <div
            className="absolute inset-0 pointer-events-none opacity-45 blur-3xl scale-110"
            style={{
              background: `radial-gradient(circle at 30% 25%, ${currentItem.artwork.accentColor}44, transparent 55%), linear-gradient(160deg, ${currentItem.artwork.gradientFrom} 0%, #080808 75%)`,
            }}
          />
          {currentItem.artwork.imageUrl && (
            <img
              src={currentItem.artwork.imageUrl}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-20 blur-3xl scale-125 pointer-events-none"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-[#080808]/75 to-[#080808] pointer-events-none" />

          {/* Header Bar */}
          <div className="relative z-10 flex items-center justify-between px-4 sm:px-8 pt-4 pb-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsExpanded(false)}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/15 transition-colors cursor-pointer"
              aria-label={t.common.close}
            >
              <ChevronDown className="w-6 h-6" />
            </button>

            <div className="text-center min-w-0 px-3">
              <p className="text-xs font-medium text-zinc-400">{t.player.nowPlaying}</p>
              <button
                type="button"
                onClick={() => {
                  if (!profile?.isPremium) {
                    setIsExpanded(false);
                    onOpenPremium();
                  }
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#00E640] hover:underline cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {audioQuality === 'lossless' || profile?.isPremium
                  ? t.player.losslessBadge
                  : audioQuality === 'standard'
                    ? 'Audio Standard'
                    : t.player.standardBadge}
              </button>
            </div>

            {/* Panel Switcher: Artwork / Lyrics / Queue */}
            <div className="flex items-center gap-1 bg-white/10 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setActiveTab('artwork')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'artwork'
                    ? 'bg-white text-[#080808]'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                Audio
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('lyrics')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                  activeTab === 'lyrics'
                    ? 'bg-white text-[#080808]'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                <Mic2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.player.lyrics}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('queue')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                  activeTab === 'queue'
                    ? 'bg-white text-[#080808]'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                <ListMusic className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.player.queue}</span>
              </button>
            </div>
          </div>

          {/* Main Body */}
          <div className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-8 md:px-12 py-4 flex flex-col justify-between max-w-6xl w-full mx-auto">
            {activeTab === 'artwork' && (
              <div className="my-auto flex flex-col md:flex-row items-center justify-center gap-6 md:gap-10 desktop:gap-14">
                <motion.div
                  animate={{ scale: isPlaying ? 1 : 0.94 }}
                  transition={{ duration: 0.35 }}
                  className="w-56 h-56 sm:w-72 sm:h-72 md:w-80 md:h-80 desktop:w-[380px] desktop:h-[380px] shrink-0 shadow-2xl shadow-black/70 rounded-3xl"
                >
                  <CoverArt
                    artwork={currentItem.artwork}
                    alt={currentItem.title}
                    className="w-full h-full"
                    roundedClass="rounded-3xl"
                    sizeHint="lg"
                  />
                </motion.div>

                <div className="w-full max-w-md desktop:max-w-lg space-y-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h2 className="text-2xl sm:text-3xl desktop:text-4xl font-bold font-display text-white leading-tight truncate">
                        {currentItem.title}
                      </h2>
                      {currentItem.artistId ? (
                        <button
                          type="button"
                          onClick={() => {
                            setIsExpanded(false);
                            onOpenArtist(currentItem.artistId!);
                          }}
                          className="text-base text-zinc-300 hover:text-[#00E640] transition-colors mt-1 text-left cursor-pointer"
                        >
                          {currentItem.subtitle}
                        </button>
                      ) : (
                        <p className="text-base text-zinc-300 mt-1">{currentItem.subtitle}</p>
                      )}
                      {currentItem.description && (
                        <p className="text-xs text-zinc-400 mt-2 line-clamp-2">
                          {currentItem.description}
                        </p>
                      )}
                    </div>

                    {currentItem.kind === 'track' ? (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void toggleFavoriteTrack(currentItem.id)}
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/15 transition-colors cursor-pointer"
                          aria-label={t.library.favorites}
                        >
                          <Heart
                            className={`w-5 h-5 ${
                              isFav ? 'fill-[#00E640] text-[#00E640]' : 'text-white'
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleDownloadTrack(currentItem.id)}
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/15 transition-colors cursor-pointer"
                          aria-label={t.library.downloads}
                        >
                          <Download
                            className={`w-5 h-5 ${
                              isDownloaded ? 'text-[#00E640]' : 'text-white'
                            }`}
                          />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void toggleSavePodcast(currentItem.id)}
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/15 transition-colors cursor-pointer shrink-0"
                        aria-label={t.library.podcasts}
                      >
                        <Bookmark
                          className={`w-5 h-5 ${
                            isPodcastSaved ? 'fill-[#00E640] text-[#00E640]' : 'text-white'
                          }`}
                        />
                      </button>
                    )}
                  </div>

                  {/* Quick preview of current lyric line */}
                  {lyrics.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('lyrics')}
                      className="w-full text-left p-4 rounded-2xl bg-white/[0.06] hover:bg-white/[0.09] transition-colors cursor-pointer"
                    >
                      <p className="text-xs text-[#00E640] font-medium mb-1">{t.player.lyrics}</p>
                      <p className="text-sm font-medium text-white">
                        {lyrics[activeLyricIndex]?.text}
                      </p>
                      {lyrics[activeLyricIndex]?.translation && (
                        <p className="text-xs text-zinc-400 mt-0.5">
                          {lyrics[activeLyricIndex].translation}
                        </p>
                      )}
                    </button>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'lyrics' && (
              <div className="my-auto max-w-2xl w-full mx-auto space-y-4 py-4">
                <div className="flex items-center gap-3 pb-3 border-b border-white/10">
                  <CoverArt
                    artwork={currentItem.artwork}
                    alt={currentItem.title}
                    className="w-12 h-12"
                    roundedClass="rounded-xl"
                    sizeHint="sm"
                  />
                  <div>
                    <h3 className="font-semibold text-white">{currentItem.title}</h3>
                    <p className="text-xs text-zinc-400">{currentItem.subtitle}</p>
                  </div>
                </div>

                {lyrics.length === 0 ? (
                  <p className="text-zinc-400 text-base py-12 text-center">
                    {t.player.noLyrics}
                  </p>
                ) : (
                  <div className="space-y-4 max-h-[46vh] overflow-y-auto pr-2">
                    {lyrics.map((line, idx) => {
                      const active = idx === activeLyricIndex;
                      return (
                        <button
                          key={`${line.time}-${idx}`}
                          type="button"
                          onClick={() => seekTo(line.time)}
                          className={`block w-full text-left p-3 rounded-2xl transition-all cursor-pointer ${
                            active
                              ? 'bg-white/10 text-white'
                              : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/5'
                          }`}
                        >
                          <p
                            className={`font-display font-bold transition-colors ${
                              active ? 'text-xl sm:text-2xl text-[#00E640]' : 'text-lg'
                            }`}
                          >
                            {line.text}
                          </p>
                          {line.translation && (
                            <p className="text-sm text-zinc-400 mt-1">{line.translation}</p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'queue' && (
              <div className="my-auto max-w-2xl w-full mx-auto space-y-3 py-4">
                <h3 className="text-sm font-semibold text-zinc-400">{t.player.upNext}</h3>
                <div className="space-y-2 max-h-[46vh] overflow-y-auto pr-1">
                  {queue.map((item) => {
                    const isCurrent = item.id === currentItem.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => playQueueItem(item)}
                        className={`w-full flex items-center gap-3 p-2.5 rounded-2xl text-left transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-[#00E640]/15 border border-[#00E640]/30'
                            : 'bg-white/[0.04] hover:bg-white/[0.08]'
                        }`}
                      >
                        <CoverArt
                          artwork={item.artwork}
                          alt={item.title}
                          className="w-11 h-11"
                          roundedClass="rounded-xl"
                          sizeHint="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm font-semibold truncate ${
                              isCurrent ? 'text-[#00E640]' : 'text-white'
                            }`}
                          >
                            {item.title}
                          </p>
                          <p className="text-xs text-zinc-400 truncate">{item.subtitle}</p>
                        </div>
                        <span className="text-xs font-mono tabular-nums text-zinc-400">
                          {formatDuration(item.duration)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Playback Scrubber & Transport Controls */}
            <div className="pt-4 pb-6 max-w-2xl w-full mx-auto space-y-5 shrink-0">
              {showAudioRecovery && (
                <div className="px-4 py-2.5 rounded-2xl bg-amber-500/12 border border-amber-500/30 flex items-center justify-between gap-3 text-xs text-amber-200">
                  <span>{audioIssueText}</span>
                  <button
                    type="button"
                    onClick={retryAudio}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#00E640] text-[#050505] font-semibold shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {t.player.audioRetry}
                  </button>
                </div>
              )}
              {/* Progress Scrubber */}
              <div className="space-y-2">
                <input
                  type="range"
                  min={0}
                  max={currentItem.duration}
                  value={currentTime}
                  onChange={(e) => seekTo(Number(e.target.value))}
                  aria-label="Position"
                  className="w-full h-1.5 rounded-full accent-[#00E640] bg-white/20 cursor-pointer"
                />
                <div className="flex items-center justify-between text-xs font-mono tabular-nums text-zinc-400">
                  <span>{formatDuration(currentTime)}</span>
                  <span>{formatDuration(currentItem.duration)}</span>
                </div>
              </div>

              {/* Main Controls */}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={toggleShuffle}
                  className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                    isShuffled ? 'text-[#00E640] bg-[#00E640]/15' : 'text-zinc-400 hover:text-white'
                  }`}
                  aria-label={t.player.shuffle}
                >
                  <Shuffle className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={previousTrack}
                  className="min-w-[48px] min-h-[48px] flex items-center justify-center rounded-2xl text-white hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="Previous"
                >
                  <SkipBack className="w-7 h-7 fill-current" />
                </button>

                <button
                  type="button"
                  onClick={togglePlayPause}
                  className="w-16 h-16 rounded-full bg-[#00E640] text-[#080808] flex items-center justify-center shadow-lg shadow-[#00E640]/25 hover:scale-105 active:scale-95 transition-transform cursor-pointer"
                  aria-label={isPlaying ? t.common.pause : t.common.play}
                >
                  {isPlaying ? (
                    <Pause className="w-7 h-7 fill-current" />
                  ) : (
                    <Play className="w-7 h-7 fill-current ml-1" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={nextTrack}
                  className="min-w-[48px] min-h-[48px] flex items-center justify-center rounded-2xl text-white hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="Next"
                >
                  <SkipForward className="w-7 h-7 fill-current" />
                </button>

                <button
                  type="button"
                  onClick={cycleRepeat}
                  className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                    repeatMode !== 'off'
                      ? 'text-[#00E640] bg-[#00E640]/15'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                  aria-label={t.player.repeat}
                >
                  {repeatMode === 'one' ? (
                    <Repeat1 className="w-5 h-5" />
                  ) : (
                    <Repeat className="w-5 h-5" />
                  )}
                </button>
              </div>

              {/* Volume Control */}
              <div className="flex items-center gap-3 px-2">
                <button
                  type="button"
                  onClick={toggleMute}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center text-zinc-400 hover:text-white transition-colors cursor-pointer"
                  aria-label={t.player.volume}
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="w-5 h-5" />
                  ) : (
                    <Volume2 className="w-5 h-5" />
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
                  className="flex-1 h-1.5 rounded-full accent-[#00E640] bg-white/20 cursor-pointer"
                />
                <span className="text-xs font-mono tabular-nums text-zinc-400 w-9 text-right">
                  {Math.round((isMuted ? 0 : volume) * 100)}%
                </span>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
