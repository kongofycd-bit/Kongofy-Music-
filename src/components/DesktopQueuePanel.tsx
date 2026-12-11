import React from 'react';
import { ListMusic, Mic2, Play, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { formatDuration } from '../data/kongoCatalog';
import { CoverArt } from './CoverArt';

interface DesktopQueuePanelProps {
  onOpenArtist: (artistId: string) => void;
}

export const DesktopQueuePanel: React.FC<DesktopQueuePanelProps> = ({ onOpenArtist }) => {
  const { t } = useAuth();
  const {
    currentItem,
    queue,
    isPlaying,
    currentTime,
    desktopQueueOpen,
    setDesktopQueueOpen,
    playQueueItem,
    setIsExpanded,
    setActiveTab,
  } = usePlayer();

  if (!desktopQueueOpen) return null;

  const lyrics = currentItem.lyrics || [];
  const activeLyricIndex = lyrics.reduce(
    (acc, line, idx) => (currentTime >= line.time ? idx : acc),
    0,
  );

  return (
    <aside
      aria-label={t.player.queue}
      className="hidden desktop:flex desktop:flex-col desktop:w-80 desktop:fixed desktop:top-0 desktop:right-0 desktop:bottom-[88px] bg-[#0A0A0A]/95 backdrop-blur-2xl border-l border-white/[0.07] z-30"
    >
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
        <div className="flex items-center gap-2 text-sm font-bold font-display text-white">
          <ListMusic className="w-4 h-4 text-[#00E640]" />
          <span>{t.player.queue}</span>
        </div>
        <button
          type="button"
          onClick={() => setDesktopQueueOpen(false)}
          aria-label={t.common.close}
          className="w-8 h-8 rounded-xl flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Now Playing Spotlight */}
        <div className="rounded-2xl bg-[#151515] border border-white/[0.06] p-3.5 space-y-3">
          <p className="text-[11px] font-semibold text-[#00E640]">{t.player.nowPlaying}</p>
          <button
            type="button"
            onClick={() => {
              setActiveTab('artwork');
              setIsExpanded(true);
            }}
            className="w-full text-left group cursor-pointer space-y-2.5"
          >
            <div className="relative">
              <CoverArt
                artwork={currentItem.artwork}
                alt={currentItem.title}
                className="w-full aspect-square"
                roundedClass="rounded-2xl"
              />
              {isPlaying && (
                <div className="absolute bottom-2.5 right-2.5 px-2 py-1 rounded-lg bg-black/70 backdrop-blur-md flex items-end gap-[3px] h-6">
                  <span className="w-[3px] h-3 bg-[#00E640] rounded-full animate-eq-1" />
                  <span className="w-[3px] h-4 bg-[#00E640] rounded-full animate-eq-2" />
                  <span className="w-[3px] h-2.5 bg-[#00E640] rounded-full animate-eq-3" />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white truncate group-hover:text-[#00E640] transition-colors">
                {currentItem.title}
              </p>
            </div>
          </button>
          {currentItem.artistId ? (
            <button
              type="button"
              onClick={() => onOpenArtist(currentItem.artistId!)}
              className="text-xs text-[#A0A0A0] hover:text-[#00E640] transition-colors truncate block w-full text-left cursor-pointer"
            >
              {currentItem.subtitle}
            </button>
          ) : (
            <p className="text-xs text-[#A0A0A0] truncate">{currentItem.subtitle}</p>
          )}

          {lyrics.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('lyrics');
                setIsExpanded(true);
              }}
              className="w-full text-left p-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] transition-colors cursor-pointer space-y-0.5"
            >
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00E640]">
                <Mic2 className="w-3 h-3" />
                {t.player.lyrics}
              </span>
              <p className="text-xs text-zinc-200 line-clamp-2">
                {lyrics[activeLyricIndex]?.text}
              </p>
            </button>
          )}
        </div>

        {/* Up Next Queue List */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#A0A0A0] px-1">{t.player.upNext}</p>
          <div className="space-y-1">
            {queue.map((item) => {
              const isCurrent = item.id === currentItem.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => playQueueItem(item)}
                  className={`w-full flex items-center gap-2.5 p-2 rounded-xl text-left transition-colors cursor-pointer group ${
                    isCurrent
                      ? 'bg-[#00E640]/12 border border-[#00E640]/30'
                      : 'hover:bg-[#151515]'
                  }`}
                >
                  <div className="relative w-10 h-10 shrink-0">
                    <CoverArt
                      artwork={item.artwork}
                      alt={item.title}
                      className="w-10 h-10"
                      roundedClass="rounded-lg"
                      sizeHint="sm"
                    />
                    {!isCurrent && (
                      <span className="absolute inset-0 bg-black/50 rounded-lg opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                        <Play className="w-3.5 h-3.5 fill-current text-white" />
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs font-semibold truncate ${
                        isCurrent ? 'text-[#00E640]' : 'text-white'
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="text-[11px] text-[#A0A0A0] truncate">{item.subtitle}</p>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-zinc-500">
                    {formatDuration(item.duration)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
};
