import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Home,
  Library,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import { CollectionDetailModal } from './components/CollectionDetailModal';
import { DesktopQueuePanel } from './components/DesktopQueuePanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FullScreenPlayer } from './components/FullScreenPlayer';
import { MiniPlayer } from './components/MiniPlayer';
import { SettingsPageId } from './components/settings/SettingsPrimitives';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LibraryProvider } from './context/LibraryContext';
import { MessagingProvider, useMessaging } from './context/MessagingContext';
import { NotificationsProvider } from './context/NotificationsContext';
import { PlayerProvider, usePlayer } from './context/PlayerContext';
import { ALBUMS, OFFICIAL_LOGO_URL, PLAYLISTS, TRACKS } from './data/kongoCatalog';
import { AuthNavigator } from './navigation/AuthNavigator';
import { ArtistProfileScreen } from './screens/ArtistProfileScreen';
import { ExploreScreen } from './screens/ExploreScreen';
import { HomeScreen } from './screens/HomeScreen';
import { LibraryScreen } from './screens/LibraryScreen';
import { MessagesScreen } from './screens/MessagesScreen';
import { NotificationsScreen } from './screens/NotificationsScreen';
import { PremiumScreen } from './screens/PremiumScreen';
import { ProfileAuthScreen } from './screens/ProfileAuthScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { AdminPortal } from './screens/admin/AdminPortal';
import { Album, DeepLinkScreen, Playlist } from './types/music';
import { isAdminRoutePath } from './utils/adminRoutes';

type BottomTab = 'home' | 'explore' | 'library' | 'profile';

function KongofyAppShell() {
  const { t, profile, firebaseUser, authReady } = useAuth();
  const {
    desktopQueueOpen,
    isExpanded,
    setIsExpanded,
    setActiveTab: setPlayerTab,
    playTrack,
    togglePlayPause,
    nextTrack,
    previousTrack,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    toggleDesktopQueue,
  } = usePlayer();
  const { shareRequestNonce } = useMessaging();

  const [enteredApp, setEnteredApp] = useState(false);
  const [activeTab, setActiveTab] = useState<BottomTab>('home');
  const [tabletSidebarExpanded, setTabletSidebarExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [exploreFocusPodcasts, setExploreFocusPodcasts] = useState(false);
  const [selectedArtistId, setSelectedArtistId] = useState<string | null>(null);
  const [showPremium, setShowPremium] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [settingsInitialPage, setSettingsInitialPage] = useState<SettingsPageId | undefined>(undefined);
  const [showMessages, setShowMessages] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [modalAlbum, setModalAlbum] = useState<Album | null>(null);
  const [modalPlaylist, setModalPlaylist] = useState<Playlist | null>(null);

  const isInApp = Boolean(firebaseUser || enteredApp);
  const isSignedInProfileDesktopView =
    (activeTab === 'profile' && !selectedArtistId && !showPremium && Boolean(firebaseUser)) ||
    showSettings ||
    showMessages ||
    showNotifications;
  const showDesktopQueue = desktopQueueOpen && !isSignedInProfileDesktopView;

  // Desktop & Accessibility Keyboard Shortcuts
  useEffect(() => {
    if (!isInApp) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      const isTyping =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        Boolean(target?.isContentEditable);

      if (e.key === 'Escape') {
        if (isExpanded) {
          setIsExpanded(false);
          return;
        }
        if (modalAlbum || modalPlaylist) {
          setModalAlbum(null);
          setModalPlaylist(null);
          return;
        }
        if (showSettings) {
          setShowSettings(false);
          setSettingsInitialPage(undefined);
          return;
        }
        if (showMessages) {
          setShowMessages(false);
          return;
        }
        if (showNotifications) {
          setShowNotifications(false);
          return;
        }
      }

      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      switch (e.key) {
        case ' ':
          e.preventDefault();
          togglePlayPause();
          break;
        case 'n':
        case 'N':
          nextTrack();
          break;
        case 'p':
        case 'P':
          previousTrack();
          break;
        case 'm':
        case 'M':
          toggleMute();
          break;
        case 's':
        case 'S':
          toggleShuffle();
          break;
        case 'r':
        case 'R':
          cycleRepeat();
          break;
        case 'q':
        case 'Q':
          toggleDesktopQueue();
          break;
        case 'f':
        case 'F':
          setIsExpanded(!isExpanded);
          break;
        case 'l':
        case 'L':
          setPlayerTab('lyrics');
          setIsExpanded(true);
          break;
        case '/':
          e.preventDefault();
          setSelectedArtistId(null);
          setShowPremium(false);
          setShowSettings(false);
          setSettingsInitialPage(undefined);
          setShowMessages(false);
          setShowNotifications(false);
          setExploreFocusPodcasts(false);
          setActiveTab('explore');
          window.setTimeout(() => {
            const input = document.querySelector<HTMLInputElement>('input[type="search"]');
            input?.focus();
          }, 80);
          break;
        case '1':
          setSelectedArtistId(null);
          setShowPremium(false);
          setShowSettings(false);
          setSettingsInitialPage(undefined);
          setShowMessages(false);
          setShowNotifications(false);
          setActiveTab('home');
          break;
        case '2':
          setSelectedArtistId(null);
          setShowPremium(false);
          setShowSettings(false);
          setSettingsInitialPage(undefined);
          setShowMessages(false);
          setShowNotifications(false);
          setActiveTab('explore');
          break;
        case '3':
          setSelectedArtistId(null);
          setShowPremium(false);
          setShowSettings(false);
          setSettingsInitialPage(undefined);
          setShowMessages(false);
          setShowNotifications(false);
          setActiveTab('library');
          break;
        case '4':
          setSelectedArtistId(null);
          setShowPremium(false);
          setShowSettings(false);
          setSettingsInitialPage(undefined);
          setShowMessages(false);
          setShowNotifications(false);
          setActiveTab('profile');
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isInApp,
    isExpanded,
    modalAlbum,
    modalPlaylist,
    showSettings,
    showMessages,
    showNotifications,
    togglePlayPause,
    nextTrack,
    previousTrack,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    toggleDesktopQueue,
    setIsExpanded,
    setPlayerTab,
  ]);

  const handleTabSelect = (tab: BottomTab) => {
    setSelectedArtistId(null);
    setShowPremium(false);
    setShowSettings(false);
    setSettingsInitialPage(undefined);
    setShowMessages(false);
    setShowNotifications(false);
    if (tab !== 'explore') {
      setExploreFocusPodcasts(false);
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openArtist = (artistId: string) => {
    setShowPremium(false);
    setShowSettings(false);
    setSettingsInitialPage(undefined);
    setShowMessages(false);
    setShowNotifications(false);
    setSelectedArtistId(artistId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openPremium = () => {
    setSelectedArtistId(null);
    setShowSettings(false);
    setSettingsInitialPage(undefined);
    setShowMessages(false);
    setShowNotifications(false);
    setShowPremium(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openSettings = (initialPage?: SettingsPageId) => {
    setSelectedArtistId(null);
    setShowPremium(false);
    setShowMessages(false);
    setShowNotifications(false);
    setSettingsInitialPage(initialPage);
    setShowSettings(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openMessages = () => {
    setSelectedArtistId(null);
    setShowPremium(false);
    setShowSettings(false);
    setSettingsInitialPage(undefined);
    setShowNotifications(false);
    setShowMessages(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openNotifications = () => {
    setSelectedArtistId(null);
    setShowPremium(false);
    setShowSettings(false);
    setSettingsInitialPage(undefined);
    setShowMessages(false);
    setShowNotifications(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNotificationDeepLink = (screen: DeepLinkScreen, targetId?: string) => {
    setShowNotifications(false);
    switch (screen) {
      case 'home':
        handleTabSelect('home');
        break;
      case 'explore':
        setExploreFocusPodcasts(false);
        handleTabSelect('explore');
        break;
      case 'podcast':
        setExploreFocusPodcasts(true);
        setSelectedArtistId(null);
        setShowPremium(false);
        setShowSettings(false);
        setShowMessages(false);
        setActiveTab('explore');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'library':
        handleTabSelect('library');
        break;
      case 'profile':
        handleTabSelect('profile');
        break;
      case 'messages':
        openMessages();
        break;
      case 'premium':
        openPremium();
        break;
      case 'settings':
        openSettings('notifications-push');
        break;
      case 'artist':
        if (targetId) openArtist(targetId);
        else handleTabSelect('explore');
        break;
      case 'album': {
        const matched = ALBUMS.find((a) => a.id === targetId);
        if (matched) setModalAlbum(matched);
        else handleTabSelect('explore');
        break;
      }
      case 'playlist': {
        const matched = PLAYLISTS.find((p) => p.id === targetId);
        if (matched) setModalPlaylist(matched);
        else handleTabSelect('explore');
        break;
      }
      case 'track': {
        const matched = TRACKS.find((tr) => tr.id === targetId);
        if (matched) playTrack(matched, TRACKS);
        else handleTabSelect('home');
        break;
      }
      default:
        handleTabSelect('home');
    }
  };

  // Automatically navigate to Messages when a share request is triggered from Track/Album/Playlist/Artist
  useEffect(() => {
    if (shareRequestNonce > 0) {
      openMessages();
    }
  }, [shareRequestNonce]);

  const deepLinkHandlerRef = useRef<(screen: DeepLinkScreen, targetId?: string) => void>(() => {});
  deepLinkHandlerRef.current = (screen, targetId) => {
    if (screen === ('notifications' as string)) {
      openNotifications();
    } else {
      handleNotificationDeepLink(screen, targetId);
    }
  };

  // Listen for Service Worker background notification click messages
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'KONGOfy_NOTIFICATION_CLICK') {
        const screen = (event.data.deepLinkScreen || 'home') as DeepLinkScreen;
        const targetId = event.data.deepLinkTargetId || undefined;
        deepLinkHandlerRef.current(screen, targetId);
      }
    };
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => navigator.serviceWorker.removeEventListener('message', handleSwMessage);
  }, []);

  // Route initial URL query params (?notifScreen=...&notifTarget=...) when launched from closed-tab push click
  useEffect(() => {
    if (!authReady || !isInApp || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const notifScreen = params.get('notifScreen');
    if (!notifScreen) return;
    const notifTarget = params.get('notifTarget') || undefined;
    params.delete('notifScreen');
    params.delete('notifTarget');
    const cleanSearch = params.toString();
    const cleanUrl = `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', cleanUrl);
    deepLinkHandlerRef.current(notifScreen as DeepLinkScreen, notifTarget);
  }, [authReady, isInApp]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center">
        <img
          src={OFFICIAL_LOGO_URL}
          alt="Kongofy Music"
          className="w-20 h-20 object-contain animate-pulse"
        />
      </div>
    );
  }

  if (!isInApp) {
    return (
      <AuthNavigator
        initialRoute="launch"
        initialAuthTab="login"
        onAuthenticated={() => {
          setEnteredApp(true);
          setActiveTab('home');
        }}
        onExploreGuest={() => {
          setEnteredApp(true);
          setActiveTab('home');
        }}
      />
    );
  }

  const navItems: { id: BottomTab; label: string; shortcut: string; icon: React.ReactNode }[] = [
    { id: 'home', label: t.nav.home, shortcut: '1', icon: <Home className="w-5 h-5 shrink-0" /> },
    { id: 'explore', label: t.nav.explore, shortcut: '2', icon: <Search className="w-5 h-5 shrink-0" /> },
    { id: 'library', label: t.nav.library, shortcut: '3', icon: <Library className="w-5 h-5 shrink-0" /> },
    { id: 'profile', label: t.nav.profile, shortcut: '4', icon: <UserIcon className="w-5 h-5 shrink-0" /> },
  ];

  return (
    <div className="min-h-screen bg-[var(--kongofy-bg,#050505)] text-white flex flex-col md:flex-row transition-colors duration-200">
      {/* TABLET (768px–1199px) COLLAPSIBLE SIDEBAR */}
      <aside
        aria-label="Navigation tablette"
        className={`hidden md:flex desktop:hidden flex-col fixed inset-y-0 left-0 bg-[#0A0A0A]/95 backdrop-blur-2xl border-r border-white/[0.06] py-5 px-3 justify-between z-30 transition-[width] duration-200 ${
          tabletSidebarExpanded ? 'w-60' : 'w-[76px]'
        }`}
      >
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-2 px-1">
            <button
              type="button"
              onClick={() => handleTabSelect('home')}
              className="flex items-center gap-2.5 text-left cursor-pointer min-w-0"
              title={t.brandName}
            >
              <img
                src={OFFICIAL_LOGO_URL}
                alt="Kongofy Music"
                className="w-9 h-9 object-contain shrink-0"
              />
              {tabletSidebarExpanded && (
                <div className="min-w-0">
                  <span className="block text-sm font-bold font-display text-white truncate">
                    {t.brandName}
                  </span>
                  <span className="block text-[10px] text-[#00E640] truncate">{t.slogan}</span>
                </div>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setTabletSidebarExpanded((prev) => !prev)}
            aria-label={tabletSidebarExpanded ? t.common.close : t.nav.explore}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 px-2.5 rounded-2xl bg-[#151515] text-zinc-300 hover:text-white border border-white/[0.06] cursor-pointer"
          >
            {tabletSidebarExpanded ? (
              <>
                <PanelLeftClose className="w-4 h-4 shrink-0" />
                <span className="text-xs font-medium truncate">{t.common.close}</span>
              </>
            ) : (
              <PanelLeftOpen className="w-4 h-4 shrink-0" />
            )}
          </button>

          <nav className="space-y-1.5" aria-label="Navigation tablette principale">
            {navItems.map((item) => {
              const active =
                !selectedArtistId &&
                !showPremium &&
                !showMessages &&
                !showNotifications &&
                (showSettings ? item.id === 'profile' : activeTab === item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabSelect(item.id)}
                  title={item.label}
                  className={`w-full min-h-[44px] flex items-center ${
                    tabletSidebarExpanded ? 'justify-start px-3.5 gap-3' : 'justify-center px-2'
                  } py-2.5 rounded-2xl text-sm font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#00E640] text-[#050505]'
                      : 'text-zinc-300 hover:bg-[#151515] hover:text-white'
                  }`}
                >
                  {item.icon}
                  {tabletSidebarExpanded && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={openPremium}
          title="Kongofy Premium"
          className={`w-full min-h-[44px] flex items-center ${
            tabletSidebarExpanded ? 'justify-start px-3.5 gap-2.5' : 'justify-center px-2'
          } py-2.5 rounded-2xl bg-[#151515] border border-[#00E640]/30 text-[#00E640] hover:bg-[#00E640]/15 transition-colors cursor-pointer`}
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          {tabletSidebarExpanded && (
            <span className="text-xs font-semibold truncate">Kongofy Premium</span>
          )}
        </button>
      </aside>

      {/* DESKTOP (1200px+) LEFT SIDEBAR NAVIGATION */}
      <aside
        aria-label="Navigation ordinateur"
        className="hidden desktop:flex desktop:flex-col desktop:w-64 desktop:fixed desktop:top-0 desktop:left-0 desktop:bottom-[88px] bg-[#0A0A0A] border-r border-white/[0.06] p-5 justify-between z-30"
      >
        <div className="space-y-8">
          <button
            type="button"
            onClick={() => handleTabSelect('home')}
            className="flex items-center gap-3 text-left cursor-pointer group"
          >
            <img
              src={OFFICIAL_LOGO_URL}
              alt="Kongofy Music"
              className="w-10 h-10 object-contain"
            />
            <div>
              <span className="block text-base font-bold font-display text-white group-hover:text-[#00E640] transition-colors">
                {t.brandName}
              </span>
              <span className="block text-[11px] text-[#A0A0A0]">{t.slogan}</span>
            </div>
          </button>

          <nav className="space-y-1.5" aria-label="Navigation principale">
            {navItems.map((item) => {
              const active =
                !selectedArtistId &&
                !showPremium &&
                !showMessages &&
                !showNotifications &&
                (showSettings ? item.id === 'profile' : activeTab === item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabSelect(item.id)}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl text-sm font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#00E640] text-[#050505]'
                      : 'text-zinc-300 hover:bg-[#151515] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3.5 min-w-0">
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span
                    className={`text-[10px] font-mono tabular-nums ${
                      active ? 'text-[#050505]/70' : 'text-zinc-600'
                    }`}
                  >
                    {item.shortcut}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3">
          {!firebaseUser && (
            <button
              type="button"
              onClick={() => setEnteredApp(false)}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#00E640] to-[#00B833] text-white text-xs font-semibold hover:brightness-110 transition-all cursor-pointer"
            >
              {t.auth.signIn}
            </button>
          )}

          <div className="bg-[#151515] rounded-2xl p-4 border border-white/[0.06] space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#00E640]">
              <Sparkles className="w-4 h-4" />
              <span>Kongofy Premium</span>
            </div>
            <p className="text-xs text-[#A0A0A0] leading-relaxed">
              {profile?.isPremium
                ? `${t.premium.activePlan}: ${profile.premiumPlan}`
                : t.premium.features.hifiDesc}
            </p>
            <button
              type="button"
              onClick={openPremium}
              className="w-full py-2.5 rounded-xl bg-white text-[#050505] text-xs font-semibold hover:bg-[#00E640] transition-colors cursor-pointer"
            >
              {profile?.isPremium ? t.profile.managePremium : t.profile.upgradePremium}
            </button>
          </div>

          <p className="text-[11px] text-zinc-500 px-1">
            Space · / · Q · F
          </p>
        </div>
      </aside>

      {/* MAIN ADAPTIVE CONTENT AREA */}
      <main
        className={`flex-1 min-w-0 pb-36 md:pb-24 desktop:pb-28 transition-[padding] duration-200 ${
          tabletSidebarExpanded ? 'md:pl-60' : 'md:pl-[76px]'
        } desktop:pl-64 ${showDesktopQueue ? 'desktop:pr-80' : ''}`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 desktop:px-10 pt-4 sm:pt-6 md:pt-8">
          {showPremium ? (
            <PremiumScreen
              onBack={() => setShowPremium(false)}
              onRequireAuth={() => {
                setShowPremium(false);
                setShowSettings(false);
                setSettingsInitialPage(undefined);
                setActiveTab('profile');
              }}
            />
          ) : showSettings ? (
            <SettingsScreen
              initialPage={settingsInitialPage}
              onBack={() => {
                setShowSettings(false);
                setSettingsInitialPage(undefined);
              }}
              onOpenPremium={openPremium}
              onRequireAuth={() => {
                setShowSettings(false);
                setSettingsInitialPage(undefined);
                setActiveTab('profile');
              }}
            />
          ) : showMessages ? (
            <MessagesScreen
              onBack={() => setShowMessages(false)}
              onRequireAuth={() => {
                setShowMessages(false);
                setActiveTab('profile');
              }}
              onOpenArtist={openArtist}
              onOpenAlbum={(al) => setModalAlbum(al)}
              onOpenPlaylist={(pl) => setModalPlaylist(pl)}
              onPlayTrack={(tr) => playTrack(tr, TRACKS)}
            />
          ) : showNotifications ? (
            <NotificationsScreen
              onBack={() => setShowNotifications(false)}
              onRequireAuth={() => {
                setShowNotifications(false);
                setActiveTab('profile');
              }}
              onOpenPreferences={() => openSettings('notifications-push')}
              onDeepLink={handleNotificationDeepLink}
            />
          ) : selectedArtistId ? (
            <ArtistProfileScreen
              artistId={selectedArtistId}
              onBack={() => setSelectedArtistId(null)}
              onOpenAlbum={(al) => setModalAlbum(al)}
              onOpenPlaylist={(pl) => setModalPlaylist(pl)}
            />
          ) : (
            <>
              {activeTab === 'home' && (
                <HomeScreen
                  onNavigateSearch={(q) => {
                    setSearchQuery(q || '');
                    setExploreFocusPodcasts(false);
                    setActiveTab('explore');
                  }}
                  onNavigateExplorePodcasts={() => {
                    setSearchQuery('');
                    setExploreFocusPodcasts(true);
                    setActiveTab('explore');
                  }}
                  onNavigateProfile={() => handleTabSelect('profile')}
                  onOpenMessages={openMessages}
                  onOpenNotifications={openNotifications}
                  onOpenArtist={openArtist}
                  onOpenAlbum={(al) => setModalAlbum(al)}
                  onOpenPlaylist={(pl) => setModalPlaylist(pl)}
                  onOpenPremium={openPremium}
                />
              )}
              {activeTab === 'explore' && (
                <ExploreScreen
                  initialQuery={searchQuery}
                  onOpenArtist={openArtist}
                  onOpenAlbum={(al) => setModalAlbum(al)}
                  onOpenPlaylist={(pl) => setModalPlaylist(pl)}
                  focusPodcasts={exploreFocusPodcasts}
                />
              )}
              {activeTab === 'library' && (
                <LibraryScreen
                  onOpenArtist={openArtist}
                  onOpenAlbum={(al) => setModalAlbum(al)}
                  onOpenPlaylist={(pl) => setModalPlaylist(pl)}
                />
              )}
              {activeTab === 'profile' && (
                <ProfileAuthScreen
                  onOpenPremium={openPremium}
                  onOpenSettings={() => openSettings()}
                  onExploreAsGuest={() => handleTabSelect('home')}
                  onOpenArtist={openArtist}
                  onOpenAlbum={(al) => setModalAlbum(al)}
                  onOpenPlaylist={(pl) => setModalPlaylist(pl)}
                />
              )}
            </>
          )}
        </div>
      </main>

      {/* DESKTOP (1200px+) RIGHT-SIDE QUEUE PANEL */}
      {!isSignedInProfileDesktopView && <DesktopQueuePanel onOpenArtist={openArtist} />}

      {/* ADAPTIVE PLAYER: MOBILE/TABLET MINI-PLAYER & DESKTOP BOTTOM BAR */}
      <MiniPlayer
        tabletSidebarExpanded={tabletSidebarExpanded}
        onOpenArtist={openArtist}
      />

      {/* MOBILE (320–767px) 4-TAB iOS BOTTOM NAVIGATION */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#050505]/95 backdrop-blur-2xl border-t border-white/[0.08] grid grid-cols-4 items-center px-1"
        aria-label="Navigation iOS"
      >
        {navItems.map((item) => {
          const active =
            !selectedArtistId &&
            !showPremium &&
            !showMessages &&
            !showNotifications &&
            (showSettings ? item.id === 'profile' : activeTab === item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleTabSelect(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                active ? 'text-[#00E640]' : 'text-[#A0A0A0] hover:text-white'
              }`}
            >
              {item.icon}
              <span className="text-[10px] font-medium tracking-tight truncate max-w-[72px]">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* FULL-SCREEN MUSIC PLAYER */}
      <FullScreenPlayer
        onOpenArtist={openArtist}
        onOpenPremium={openPremium}
      />

      {/* ALBUM / PLAYLIST DETAIL MODAL */}
      <CollectionDetailModal
        album={modalAlbum}
        playlist={modalPlaylist}
        onClose={() => {
          setModalAlbum(null);
          setModalPlaylist(null);
        }}
        onOpenArtist={openArtist}
      />
    </div>
  );
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/',
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      setPathname(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateUrl = useCallback((nextPath: string) => {
    if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setPathname(nextPath);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  if (isAdminRoutePath(pathname)) {
    return (
      <ErrorBoundary>
        <AdminPortal pathname={pathname} onNavigateUrl={navigateUrl} />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <AuthProvider>
        <LibraryProvider>
          <PlayerProvider>
            <MessagingProvider>
              <NotificationsProvider>
                <KongofyAppShell />
              </NotificationsProvider>
            </MessagingProvider>
          </PlayerProvider>
        </LibraryProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

