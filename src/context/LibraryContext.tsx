import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError, isFirestoreOfflineError } from '../firebase/config';
import { PLAYLISTS } from '../data/kongoCatalog';
import { LibraryState, Playlist } from '../types/music';
import { useAuth } from './AuthContext';

export type LibrarySyncStatus = 'live' | 'unverified' | 'guest';

interface LibraryContextValue extends LibraryState {
  isLoadingLibrary: boolean;
  syncStatus: LibrarySyncStatus;
  isFavoriteTrack: (trackId: string) => boolean;
  isSavedAlbum: (albumId: string) => boolean;
  isSavedPlaylist: (playlistId: string) => boolean;
  isDownloadedTrack: (trackId: string) => boolean;
  isFollowedArtist: (artistId: string) => boolean;
  isSavedPodcast: (episodeId: string) => boolean;
  toggleFavoriteTrack: (trackId: string) => Promise<void>;
  toggleSaveAlbum: (albumId: string) => Promise<void>;
  toggleSavePlaylist: (playlistId: string) => Promise<void>;
  toggleDownloadTrack: (trackId: string) => Promise<void>;
  toggleFollowArtist: (artistId: string) => Promise<void>;
  toggleSavePodcast: (episodeId: string) => Promise<void>;
  recordRecentPlay: (trackId: string) => Promise<void>;
  clearListeningHistory: () => Promise<void>;
  clearDownloadedTracks: () => Promise<void>;
  createCustomPlaylist: (title: string, initialTrackId?: string) => Promise<Playlist>;
  renameCustomPlaylist: (playlistId: string, newTitle: string) => Promise<void>;
  deleteCustomPlaylist: (playlistId: string) => Promise<void>;
  addTrackToCustomPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  removeTrackFromCustomPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  seedStarterLibrary: () => Promise<void>;
}

const LOCAL_LIBRARY_PREFIX = 'kongofy_local_library_v2_';

const EMPTY_LIBRARY: LibraryState = {
  favoriteTrackIds: [],
  savedAlbumIds: [],
  savedPlaylistIds: [],
  downloadedTrackIds: [],
  followedArtistIds: [],
  recentTrackIds: [],
  savedPodcastIds: [],
  customPlaylists: [],
};

const STARTER_LIBRARY: LibraryState = {
  favoriteTrackIds: ['track-1', 'track-3'],
  savedAlbumIds: ['album-kinshasa-nights', 'album-fleuve-kongo'],
  savedPlaylistIds: ['pl-rumba-eternelle'],
  downloadedTrackIds: ['track-1'],
  followedArtistIds: ['artist-loketo', 'artist-mamie'],
  recentTrackIds: ['track-1', 'track-3', 'track-5'],
  savedPodcastIds: ['ep-1'],
  customPlaylists: [],
};

const LibraryContext = createContext<LibraryContextValue | null>(null);

function makeItemDocId(kind: string, targetId: string) {
  return `${kind}_${targetId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
}

function getLocalLibraryKey(uid?: string) {
  return `${LOCAL_LIBRARY_PREFIX}${uid || 'guest'}`;
}

function getTimestampMillis(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'object' && value !== null) {
    if ('toMillis' in value) {
      const ts = value as { toMillis?: () => number };
      if (typeof ts.toMillis === 'function') return ts.toMillis();
    }
    if ('seconds' in value && typeof (value as { seconds?: unknown }).seconds === 'number') {
      const { seconds, nanoseconds = 0 } = value as { seconds: number; nanoseconds?: number };
      return seconds * 1000 + Math.floor(nanoseconds / 1_000_000);
    }
  }
  return 0;
}

function readLocalCache(uid?: string): LibraryState | null {
  try {
    const raw = localStorage.getItem(getLocalLibraryKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LibraryState>;
    return {
      ...EMPTY_LIBRARY,
      ...parsed,
      savedPodcastIds: Array.isArray(parsed.savedPodcastIds) ? parsed.savedPodcastIds : [],
      customPlaylists: Array.isArray(parsed.customPlaylists) ? parsed.customPlaylists : [],
    };
  } catch {
    return null;
  }
}

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const { authReady, firebaseUser } = useAuth();
  const [state, setState] = useState<LibraryState>(() => readLocalCache(undefined) || STARTER_LIBRARY);
  const [isLoadingLibrary, setIsLoadingLibrary] = useState(false);

  const uid = firebaseUser?.uid;
  const isVerifiedCloudUser = Boolean(authReady && firebaseUser && firebaseUser.emailVerified);
  const syncStatus: LibrarySyncStatus = !firebaseUser
    ? 'guest'
    : firebaseUser.emailVerified
      ? 'live'
      : 'unverified';

  const persistLocal = (next: LibraryState, targetUid?: string) => {
    setState(next);
    try {
      localStorage.setItem(getLocalLibraryKey(targetUid ?? uid), JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    if (!authReady) return;

    // Guest or unverified account: use UID-scoped local cache strictly isolated from other accounts
    if (!firebaseUser || !firebaseUser.emailVerified) {
      const cached = readLocalCache(uid);
      if (cached) {
        setState(cached);
      } else {
        setState(STARTER_LIBRARY);
      }
      setIsLoadingLibrary(false);
      return;
    }

    // Verified signed-in user: preload UID-scoped cache if present, then attach live onSnapshot listener
    const cachedForUid = readLocalCache(firebaseUser.uid);
    if (cachedForUid) {
      setState(cachedForUid);
    }

    setIsLoadingLibrary(true);
    const path = `users/${firebaseUser.uid}/libraryItems`;
    const q = query(
      collection(db, 'users', firebaseUser.uid, 'libraryItems'),
      where('ownerId', '==', firebaseUser.uid),
      limit(200),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const next: LibraryState = {
          favoriteTrackIds: [],
          savedAlbumIds: [],
          savedPlaylistIds: [],
          downloadedTrackIds: [],
          followedArtistIds: [],
          recentTrackIds: [],
          savedPodcastIds: [],
          customPlaylists: [],
        };

        const recentPairs: { targetId: string; ts: number }[] = [];
        const customPairs: { playlist: Playlist; ts: number }[] = [];

        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          const ts = getTimestampMillis(d.updatedAt) || getTimestampMillis(d.createdAt);

          if (d.kind === 'favorite_track') next.favoriteTrackIds.push(d.targetId);
          else if (d.kind === 'saved_album') next.savedAlbumIds.push(d.targetId);
          else if (d.kind === 'saved_playlist') next.savedPlaylistIds.push(d.targetId);
          else if (d.kind === 'downloaded_track') next.downloadedTrackIds.push(d.targetId);
          else if (d.kind === 'followed_artist') next.followedArtistIds.push(d.targetId);
          else if (d.kind === 'saved_podcast') next.savedPodcastIds.push(d.targetId);
          else if (d.kind === 'recent_play') {
            recentPairs.push({ targetId: d.targetId, ts });
          } else if (d.kind === 'custom_playlist') {
            const title = d.title || 'Ma Playlist';
            customPairs.push({
              ts,
              playlist: {
                id: d.targetId,
                title,
                subtitle: d.subtitle || 'Collection personnelle',
                curator: firebaseUser.displayName || 'Moi',
                trackIds: Array.isArray(d.trackIds) ? d.trackIds : [],
                artwork: {
                  ...PLAYLISTS[0].artwork,
                  monogram: String(title).slice(0, 2).toUpperCase() || 'PL',
                },
                isCustom: true,
              },
            });
          }
        });

        recentPairs.sort((a, b) => b.ts - a.ts);
        customPairs.sort((a, b) => b.ts - a.ts);
        next.recentTrackIds = recentPairs.map((p) => p.targetId).slice(0, 30);
        next.customPlaylists = customPairs.map((p) => p.playlist);

        persistLocal(next, firebaseUser.uid);
        setIsLoadingLibrary(false);
      },
      (error) => {
        setIsLoadingLibrary(false);
        if (isFirestoreOfflineError(error)) {
          return;
        }
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch {
          // Keep cached state if offline/permission check triggers
        }
      },
    );

    return () => unsubscribe();
  }, [authReady, firebaseUser?.uid, firebaseUser?.emailVerified]);

  const syncToggleDoc = async (
    kind:
      | 'favorite_track'
      | 'saved_album'
      | 'saved_playlist'
      | 'downloaded_track'
      | 'followed_artist'
      | 'saved_podcast',
    targetId: string,
    shouldExist: boolean,
  ) => {
    if (!isVerifiedCloudUser || !firebaseUser) return;
    const itemId = makeItemDocId(kind, targetId);
    const ref = doc(db, 'users', firebaseUser.uid, 'libraryItems', itemId);
    const path = `users/${firebaseUser.uid}/libraryItems/${itemId}`;
    try {
      if (shouldExist) {
        await setDoc(ref, {
          ownerId: firebaseUser.uid,
          kind,
          targetId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await deleteDoc(ref);
      }
    } catch (error) {
      handleFirestoreError(
        error,
        shouldExist ? OperationType.CREATE : OperationType.DELETE,
        path,
      );
    }
  };

  const toggleFavoriteTrack = async (trackId: string) => {
    const exists = state.favoriteTrackIds.includes(trackId);
    const nextIds = exists
      ? state.favoriteTrackIds.filter((id) => id !== trackId)
      : [trackId, ...state.favoriteTrackIds];
    persistLocal({ ...state, favoriteTrackIds: nextIds });
    await syncToggleDoc('favorite_track', trackId, !exists);
  };

  const toggleSaveAlbum = async (albumId: string) => {
    const exists = state.savedAlbumIds.includes(albumId);
    const nextIds = exists
      ? state.savedAlbumIds.filter((id) => id !== albumId)
      : [albumId, ...state.savedAlbumIds];
    persistLocal({ ...state, savedAlbumIds: nextIds });
    await syncToggleDoc('saved_album', albumId, !exists);
  };

  const toggleSavePlaylist = async (playlistId: string) => {
    const exists = state.savedPlaylistIds.includes(playlistId);
    const nextIds = exists
      ? state.savedPlaylistIds.filter((id) => id !== playlistId)
      : [playlistId, ...state.savedPlaylistIds];
    persistLocal({ ...state, savedPlaylistIds: nextIds });
    await syncToggleDoc('saved_playlist', playlistId, !exists);
  };

  const toggleDownloadTrack = async (trackId: string) => {
    const exists = state.downloadedTrackIds.includes(trackId);
    const nextIds = exists
      ? state.downloadedTrackIds.filter((id) => id !== trackId)
      : [trackId, ...state.downloadedTrackIds];
    persistLocal({ ...state, downloadedTrackIds: nextIds });
    await syncToggleDoc('downloaded_track', trackId, !exists);
  };

  const toggleFollowArtist = async (artistId: string) => {
    const exists = state.followedArtistIds.includes(artistId);
    const nextIds = exists
      ? state.followedArtistIds.filter((id) => id !== artistId)
      : [artistId, ...state.followedArtistIds];
    persistLocal({ ...state, followedArtistIds: nextIds });
    await syncToggleDoc('followed_artist', artistId, !exists);
  };

  const toggleSavePodcast = async (episodeId: string) => {
    const exists = state.savedPodcastIds.includes(episodeId);
    const nextIds = exists
      ? state.savedPodcastIds.filter((id) => id !== episodeId)
      : [episodeId, ...state.savedPodcastIds];
    persistLocal({ ...state, savedPodcastIds: nextIds });
    await syncToggleDoc('saved_podcast', episodeId, !exists);
  };

  const recordRecentPlay = async (trackId: string) => {
    const deduped = [trackId, ...state.recentTrackIds.filter((id) => id !== trackId)].slice(0, 30);
    persistLocal({ ...state, recentTrackIds: deduped });
    if (!isVerifiedCloudUser || !firebaseUser) return;
    const itemId = makeItemDocId('recent_play', trackId);
    const ref = doc(db, 'users', firebaseUser.uid, 'libraryItems', itemId);
    try {
      await setDoc(ref, {
        ownerId: firebaseUser.uid,
        kind: 'recent_play',
        targetId: trackId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking recent play sync
    }
  };

  const clearListeningHistory = async () => {
    const idsToDelete = [...state.recentTrackIds];
    persistLocal({ ...state, recentTrackIds: [] });
    if (!isVerifiedCloudUser || !firebaseUser || idsToDelete.length === 0) return;
    try {
      const batch = writeBatch(db);
      for (const trackId of idsToDelete) {
        const itemId = makeItemDocId('recent_play', trackId);
        batch.delete(doc(db, 'users', firebaseUser.uid, 'libraryItems', itemId));
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${firebaseUser.uid}/libraryItems`);
    }
  };

  const clearDownloadedTracks = async () => {
    const idsToDelete = [...state.downloadedTrackIds];
    persistLocal({ ...state, downloadedTrackIds: [] });
    if (!isVerifiedCloudUser || !firebaseUser || idsToDelete.length === 0) return;
    try {
      const batch = writeBatch(db);
      for (const trackId of idsToDelete) {
        const itemId = makeItemDocId('downloaded_track', trackId);
        batch.delete(doc(db, 'users', firebaseUser.uid, 'libraryItems', itemId));
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${firebaseUser.uid}/libraryItems`);
    }
  };

  const createCustomPlaylist = async (title: string, initialTrackId?: string): Promise<Playlist> => {
    const cleanTitle = title.trim().slice(0, 120) || 'Ma Playlist Kongofy';
    const playlistId = `cpl_${Date.now()}`;
    const newPlaylist: Playlist = {
      id: playlistId,
      title: cleanTitle,
      subtitle: 'Collection personnelle',
      curator: firebaseUser?.displayName || 'Vous',
      trackIds: initialTrackId ? [initialTrackId] : [],
      artwork: {
        gradientFrom: '#0E331D',
        gradientTo: '#090A09',
        accentColor: '#00E640',
        pattern: 'kongo',
        monogram: cleanTitle.slice(0, 2).toUpperCase(),
      },
      isCustom: true,
    };

    persistLocal({
      ...state,
      customPlaylists: [newPlaylist, ...state.customPlaylists],
    });

    if (isVerifiedCloudUser && firebaseUser) {
      const itemId = makeItemDocId('custom_playlist', playlistId);
      const path = `users/${firebaseUser.uid}/libraryItems/${itemId}`;
      try {
        await setDoc(doc(db, 'users', firebaseUser.uid, 'libraryItems', itemId), {
          ownerId: firebaseUser.uid,
          kind: 'custom_playlist',
          targetId: playlistId,
          title: cleanTitle,
          subtitle: 'Collection personnelle',
          trackIds: newPlaylist.trackIds,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    }

    return newPlaylist;
  };

  const renameCustomPlaylist = async (playlistId: string, newTitle: string) => {
    const cleanTitle = newTitle.trim().slice(0, 120);
    if (!cleanTitle) return;
    const updatedList = state.customPlaylists.map((p) =>
      p.id === playlistId
        ? {
            ...p,
            title: cleanTitle,
            artwork: {
              ...p.artwork,
              monogram: cleanTitle.slice(0, 2).toUpperCase() || p.artwork.monogram,
            },
          }
        : p,
    );
    persistLocal({ ...state, customPlaylists: updatedList });

    if (isVerifiedCloudUser && firebaseUser) {
      const itemId = makeItemDocId('custom_playlist', playlistId);
      const path = `users/${firebaseUser.uid}/libraryItems/${itemId}`;
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid, 'libraryItems', itemId), {
          title: cleanTitle,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    }
  };

  const deleteCustomPlaylist = async (playlistId: string) => {
    const updatedList = state.customPlaylists.filter((p) => p.id !== playlistId);
    persistLocal({ ...state, customPlaylists: updatedList });

    if (isVerifiedCloudUser && firebaseUser) {
      const itemId = makeItemDocId('custom_playlist', playlistId);
      const path = `users/${firebaseUser.uid}/libraryItems/${itemId}`;
      try {
        await deleteDoc(doc(db, 'users', firebaseUser.uid, 'libraryItems', itemId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    }
  };

  const addTrackToCustomPlaylist = async (playlistId: string, trackId: string) => {
    const target = state.customPlaylists.find((p) => p.id === playlistId);
    if (!target) return;
    if (target.trackIds.includes(trackId) || target.trackIds.length >= 50) return;

    const updatedTracks = [...target.trackIds, trackId];
    const updatedList = state.customPlaylists.map((p) =>
      p.id === playlistId ? { ...p, trackIds: updatedTracks } : p,
    );
    persistLocal({ ...state, customPlaylists: updatedList });

    if (isVerifiedCloudUser && firebaseUser) {
      const itemId = makeItemDocId('custom_playlist', playlistId);
      const path = `users/${firebaseUser.uid}/libraryItems/${itemId}`;
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid, 'libraryItems', itemId), {
          trackIds: updatedTracks,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    }
  };

  const removeTrackFromCustomPlaylist = async (playlistId: string, trackId: string) => {
    const target = state.customPlaylists.find((p) => p.id === playlistId);
    if (!target) return;

    const updatedTracks = target.trackIds.filter((id) => id !== trackId);
    const updatedList = state.customPlaylists.map((p) =>
      p.id === playlistId ? { ...p, trackIds: updatedTracks } : p,
    );
    persistLocal({ ...state, customPlaylists: updatedList });

    if (isVerifiedCloudUser && firebaseUser) {
      const itemId = makeItemDocId('custom_playlist', playlistId);
      const path = `users/${firebaseUser.uid}/libraryItems/${itemId}`;
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid, 'libraryItems', itemId), {
          trackIds: updatedTracks,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    }
  };

  const seedStarterLibrary = async () => {
    persistLocal(STARTER_LIBRARY);
    if (!isVerifiedCloudUser || !firebaseUser) return;
    try {
      const batch = writeBatch(db);
      const addBatchItem = (kind: string, targetId: string) => {
        const itemId = makeItemDocId(kind, targetId);
        batch.set(doc(db, 'users', firebaseUser.uid, 'libraryItems', itemId), {
          ownerId: firebaseUser.uid,
          kind,
          targetId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      };
      STARTER_LIBRARY.favoriteTrackIds.forEach((id) => addBatchItem('favorite_track', id));
      STARTER_LIBRARY.savedAlbumIds.forEach((id) => addBatchItem('saved_album', id));
      STARTER_LIBRARY.savedPlaylistIds.forEach((id) => addBatchItem('saved_playlist', id));
      STARTER_LIBRARY.downloadedTrackIds.forEach((id) => addBatchItem('downloaded_track', id));
      STARTER_LIBRARY.followedArtistIds.forEach((id) => addBatchItem('followed_artist', id));
      STARTER_LIBRARY.recentTrackIds.forEach((id) => addBatchItem('recent_play', id));
      STARTER_LIBRARY.savedPodcastIds.forEach((id) => addBatchItem('saved_podcast', id));
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${firebaseUser.uid}/libraryItems`);
    }
  };

  return (
    <LibraryContext.Provider
      value={{
        ...state,
        isLoadingLibrary,
        syncStatus,
        isFavoriteTrack: (id) => state.favoriteTrackIds.includes(id),
        isSavedAlbum: (id) => state.savedAlbumIds.includes(id),
        isSavedPlaylist: (id) => state.savedPlaylistIds.includes(id),
        isDownloadedTrack: (id) => state.downloadedTrackIds.includes(id),
        isFollowedArtist: (id) => state.followedArtistIds.includes(id),
        isSavedPodcast: (id) => state.savedPodcastIds.includes(id),
        toggleFavoriteTrack,
        toggleSaveAlbum,
        toggleSavePlaylist,
        toggleDownloadTrack,
        toggleFollowArtist,
        toggleSavePodcast,
        recordRecentPlay,
        clearListeningHistory,
        clearDownloadedTracks,
        createCustomPlaylist,
        renameCustomPlaylist,
        deleteCustomPlaylist,
        addTrackToCustomPlaylist,
        removeTrackFromCustomPlaylist,
        seedStarterLibrary,
      }}
    >
      {children}
    </LibraryContext.Provider>
  );
}

export function useLibrary() {
  const ctx = useContext(LibraryContext);
  if (!ctx) {
    throw new Error('useLibrary must be used inside LibraryProvider');
  }
  return ctx;
}
