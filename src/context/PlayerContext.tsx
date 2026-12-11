import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { AudioEngineStatus, kongofyAudioEngine } from '../audio/kongofyAudioEngine';
import { OFFICIAL_LOGO_URL, TRACKS } from '../data/kongoCatalog';
import {
  ArtworkTheme,
  AudioProfile,
  LyricLine,
  PodcastEpisode,
  RepeatMode,
  Track,
} from '../types/music';
import { useAuth } from './AuthContext';
import { useLibrary } from './LibraryContext';

export interface PlayableItem {
  id: string;
  kind: 'track' | 'podcast';
  title: string;
  subtitle: string;
  artistId?: string;
  duration: number;
  artwork: ArtworkTheme;
  audioProfile: AudioProfile;
  lyrics?: LyricLine[];
  description?: string;
  isExplicit?: boolean;
}

export function trackToPlayable(track: Track): PlayableItem {
  return {
    id: track.id,
    kind: 'track',
    title: track.title,
    subtitle: track.artistName,
    artistId: track.artistId,
    duration: track.duration,
    artwork: track.artwork,
    audioProfile: track.audioProfile,
    lyrics: track.lyrics,
    isExplicit: track.isExplicit,
  };
}

export function episodeToPlayable(ep: PodcastEpisode): PlayableItem {
  return {
    id: ep.id,
    kind: 'podcast',
    title: ep.title,
    subtitle: `${ep.podcastTitle} · ${ep.host}`,
    duration: ep.duration,
    artwork: ep.artwork,
    audioProfile: ep.audioProfile,
    description: ep.description,
  };
}

interface PlayerContextValue {
  currentItem: PlayableItem;
  queue: PlayableItem[];
  isPlaying: boolean;
  currentTime: number;
  volume: number;
  isMuted: boolean;
  isShuffled: boolean;
  repeatMode: RepeatMode;
  isExpanded: boolean;
  activeTab: 'artwork' | 'lyrics' | 'queue';
  desktopQueueOpen: boolean;
  audioStatus: AudioEngineStatus;
  audioError: string | null;
  setIsExpanded: (val: boolean) => void;
  setActiveTab: (tab: 'artwork' | 'lyrics' | 'queue') => void;
  setDesktopQueueOpen: (val: boolean) => void;
  toggleDesktopQueue: () => void;
  playTrack: (track: Track, newQueue?: Track[]) => void;
  playEpisode: (ep: PodcastEpisode, newQueue?: PodcastEpisode[]) => void;
  playQueueItem: (item: PlayableItem) => void;
  addToQueue: (item: PlayableItem) => void;
  togglePlayPause: () => void;
  nextTrack: () => void;
  previousTrack: () => void;
  seekTo: (seconds: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  retryAudio: () => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const { autoplayNext, explicitContentAllowed } = useAuth();
  const { recordRecentPlay } = useLibrary();
  const initialQueue = TRACKS.slice(0, 6).map(trackToPlayable);

  const [queue, setQueue] = useState<PlayableItem[]>(initialQueue);
  const [currentItem, setCurrentItem] = useState<PlayableItem>(initialQueue[0]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [volume, setVolumeState] = useState(0.82);
  const [isMuted, setIsMuted] = useState(false);
  const [isShuffled, setIsShuffled] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [isExpanded, setIsExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<'artwork' | 'lyrics' | 'queue'>('artwork');
  const [audioStatus, setAudioStatus] = useState<AudioEngineStatus>('idle');
  const [audioError, setAudioError] = useState<string | null>(null);
  const [desktopQueueOpen, setDesktopQueueOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1320 : false,
  );
  const toggleDesktopQueue = () => setDesktopQueueOpen((prev) => !prev);

  const currentItemRef = useRef(currentItem);
  currentItemRef.current = currentItem;

  useEffect(() => {
    return kongofyAudioEngine.onStatusChange((snap) => {
      setAudioStatus(snap.status);
      setAudioError(snap.error);
    });
  }, []);

  useEffect(() => {
    kongofyAudioEngine.setVolume(volume, isMuted);
  }, [volume, isMuted]);

  useEffect(() => {
    if (isPlaying) {
      kongofyAudioEngine.start(currentItem.audioProfile);
    } else {
      kongofyAudioEngine.stop();
    }
    return () => {
      kongofyAudioEngine.stop();
    };
  }, [isPlaying, currentItem.id]);

  // Playback clock advancing real seconds
  useEffect(() => {
    if (!isPlaying) return;
    const interval = window.setInterval(() => {
      setCurrentTime((prev) => {
        const dur = currentItemRef.current.duration;
        if (prev + 1 >= dur) {
          return dur;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isPlaying]);

  // Auto-advance at track end
  useEffect(() => {
    if (isPlaying && currentTime >= currentItem.duration) {
      if (repeatMode === 'one') {
        setCurrentTime(0);
      } else {
        handleNextInternal(true);
      }
    }
  }, [currentTime, isPlaying, repeatMode]);

  const startItem = (item: PlayableItem) => {
    setCurrentItem(item);
    setCurrentTime(0);
    setIsPlaying(true);
    if (item.kind === 'track') {
      void recordRecentPlay(item.id);
    }
  };

  const playTrack = (track: Track, newQueue?: Track[]) => {
    if (!explicitContentAllowed && track.isExplicit) {
      return;
    }
    const item = trackToPlayable(track);
    if (newQueue && newQueue.length > 0) {
      const filteredQueue = explicitContentAllowed
        ? newQueue
        : newQueue.filter((t) => !t.isExplicit);
      setQueue(filteredQueue.map(trackToPlayable));
    } else if (!queue.some((q) => q.id === item.id)) {
      setQueue((prev) => [item, ...prev]);
    }
    startItem(item);
  };

  const playEpisode = (ep: PodcastEpisode, newQueue?: PodcastEpisode[]) => {
    const item = episodeToPlayable(ep);
    if (newQueue && newQueue.length > 0) {
      setQueue(newQueue.map(episodeToPlayable));
    } else if (!queue.some((q) => q.id === item.id)) {
      setQueue((prev) => [item, ...prev]);
    }
    startItem(item);
  };

  const playQueueItem = (item: PlayableItem) => {
    startItem(item);
  };

  const addToQueue = (item: PlayableItem) => {
    setQueue((prev) => {
      if (prev.some((q) => q.id === item.id)) return prev;
      return [...prev, item];
    });
  };

  const togglePlayPause = () => {
    setIsPlaying((prev) => !prev);
  };

  const handleNextInternal = (fromAutoEnd: boolean) => {
    const playableQueue = explicitContentAllowed
      ? queue
      : queue.filter((q) => !q.isExplicit);
    if (playableQueue.length === 0) return;
    if (fromAutoEnd && !autoplayNext && repeatMode === 'off') {
      setIsPlaying(false);
      setCurrentTime(0);
      return;
    }
    if (isShuffled && playableQueue.length > 1) {
      const candidates = playableQueue.filter((q) => q.id !== currentItem.id);
      const randomNext =
        candidates[Math.floor(Math.random() * candidates.length)] || playableQueue[0];
      startItem(randomNext);
      return;
    }

    const idx = playableQueue.findIndex((q) => q.id === currentItem.id);
    const nextIdx = idx + 1;
    if (nextIdx < playableQueue.length) {
      startItem(playableQueue[nextIdx]);
    } else if (repeatMode === 'all' || !fromAutoEnd) {
      startItem(playableQueue[0]);
    } else {
      setIsPlaying(false);
      setCurrentTime(0);
    }
  };

  const nextTrack = () => handleNextInternal(false);

  const previousTrack = () => {
    if (currentTime > 4) {
      setCurrentTime(0);
      return;
    }
    if (queue.length === 0) return;
    const idx = queue.findIndex((q) => q.id === currentItem.id);
    const prevIdx = idx <= 0 ? queue.length - 1 : idx - 1;
    startItem(queue[prevIdx]);
  };

  const seekTo = (seconds: number) => {
    const clamped = Math.max(0, Math.min(currentItem.duration, Math.floor(seconds)));
    setCurrentTime(clamped);
  };

  const setVolume = (vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    if (clamped > 0 && isMuted) {
      setIsMuted(false);
    }
  };

  const toggleMute = () => setIsMuted((prev) => !prev);
  const toggleShuffle = () => setIsShuffled((prev) => !prev);
  const cycleRepeat = () => {
    setRepeatMode((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  };

  const retryAudio = () => {
    setIsPlaying(true);
    void kongofyAudioEngine.retry();
  };

  // Media Session metadata + lockscreen / hardware transport controls
  const mediaCallbacksRef = useRef({
    play: () => setIsPlaying(true),
    pause: () => setIsPlaying(false),
    nextTrack,
    previousTrack,
    seekTo,
  });
  mediaCallbacksRef.current = {
    play: () => setIsPlaying(true),
    pause: () => setIsPlaying(false),
    nextTrack,
    previousTrack,
    seekTo,
  };

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const session = navigator.mediaSession;
    try {
      if (typeof MediaMetadata !== 'undefined') {
        const artworkSrc = currentItem.artwork.imageUrl || OFFICIAL_LOGO_URL;
        session.metadata = new MediaMetadata({
          title: currentItem.title,
          artist: currentItem.subtitle,
          album: 'Kongofy Music',
          artwork: [{ src: artworkSrc, sizes: '512x512', type: 'image/png' }],
        });
      }
      session.playbackState = isPlaying ? 'playing' : 'paused';
    } catch {
      // Ignore environments with restricted MediaSession API
    }
  }, [currentItem.id, currentItem.title, currentItem.subtitle, currentItem.artwork.imageUrl, isPlaying]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const session = navigator.mediaSession;
    const register = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        session.setActionHandler(action, handler);
      } catch {
        // Unsupported MediaSession action in this browser
      }
    };
    register('play', () => mediaCallbacksRef.current.play());
    register('pause', () => mediaCallbacksRef.current.pause());
    register('previoustrack', () => mediaCallbacksRef.current.previousTrack());
    register('nexttrack', () => mediaCallbacksRef.current.nextTrack());
    register('seekto', (details) => {
      if (typeof details.seekTime === 'number') {
        mediaCallbacksRef.current.seekTo(details.seekTime);
      }
    });
    return () => {
      register('play', null);
      register('pause', null);
      register('previoustrack', null);
      register('nexttrack', null);
      register('seekto', null);
    };
  }, []);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const session = navigator.mediaSession;
    if (typeof session.setPositionState === 'function' && currentItem.duration > 0) {
      try {
        session.setPositionState({
          duration: currentItem.duration,
          playbackRate: 1,
          position: Math.min(currentItem.duration, Math.max(0, currentTime)),
        });
      } catch {
        // Ignore position-state sync exceptions
      }
    }
  }, [currentTime, currentItem.duration]);

  return (
    <PlayerContext.Provider
      value={{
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
        desktopQueueOpen,
        audioStatus,
        audioError,
        setIsExpanded,
        setActiveTab,
        setDesktopQueueOpen,
        toggleDesktopQueue,
        playTrack,
        playEpisode,
        playQueueItem,
        addToQueue,
        togglePlayPause,
        nextTrack,
        previousTrack,
        seekTo,
        setVolume,
        toggleMute,
        toggleShuffle,
        cycleRepeat,
        retryAudio,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) {
    throw new Error('usePlayer must be used inside PlayerProvider');
  }
  return ctx;
}
