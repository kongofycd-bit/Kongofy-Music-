import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Check,
  CheckCheck,
  Disc3,
  Flag,
  ListMusic,
  Lock,
  MessageCircle,
  MoreVertical,
  Music2,
  Play,
  Plus,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { CoverArt } from '../components/CoverArt';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { ShareableMusicAttachment, useMessaging } from '../context/MessagingContext';
import { ALBUMS, ARTISTS, PLAYLISTS, TRACKS } from '../data/kongoCatalog';
import { getLocaleForLanguage } from '../i18n/translations';
import { Album, MessageKind, Playlist, PublicProfile, Track } from '../types/music';
import {
  getConversationUnreadForUser,
  getOtherParticipantInfo,
  toMillis,
} from '../utils/messagingUtils';

interface MessagesScreenProps {
  onBack: () => void;
  onRequireAuth: () => void;
  onOpenArtist: (artistId: string) => void;
  onOpenAlbum: (album: Album) => void;
  onOpenPlaylist: (playlist: Playlist) => void;
  onPlayTrack: (track: Track) => void;
}

function formatShortTime(raw: unknown, locale: string): string {
  const ms = toMillis(raw);
  if (!ms) return '';
  const date = new Date(ms);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
}

export const MessagesScreen: React.FC<MessagesScreenProps> = ({
  onBack,
  onRequireAuth,
  onOpenArtist,
  onOpenAlbum,
  onOpenPlaylist,
  onPlayTrack,
}) => {
  const { firebaseUser, language, t } = useAuth();
  const { customPlaylists } = useLibrary();
  const {
    visibleConversations,
    activeConversationId,
    activeConversation,
    activeMessages,
    activePeerProfile,
    directoryUsers,
    isLoadingConversations,
    isLoadingMessages,
    isSearchingUsers,
    unreadMessagesCount,
    pendingShareAttachment,
    setActiveConversationId,
    setPendingShareAttachment,
    searchPublicUsers,
    startConversationWithUser,
    sendMessage,
    setTypingIndicator,
    deleteConversationForMe,
    toggleBlockPeer,
    isPeerBlocked,
    reportPeer,
  } = useMessaging();

  const [searchTerm, setSearchTerm] = useState('');
  const [composerText, setComposerText] = useState('');
  const [sending, setSending] = useState(false);
  const [sharePickerOpen, setSharePickerOpen] = useState(false);
  const [shareCategory, setShareCategory] = useState<Exclude<MessageKind, 'text'>>('track');
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [confirmDeleteThread, setConfirmDeleteThread] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportFeedback, setReportFeedback] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);

  const uid = firebaseUser?.uid || '';
  const isVerifiedSignedIn = Boolean(firebaseUser && firebaseUser.emailVerified);
  const locale = getLocaleForLanguage(language);

  // Search public users when user types
  useEffect(() => {
    if (!isVerifiedSignedIn) return;
    const timer = window.setTimeout(() => {
      void searchPublicUsers(searchTerm);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchTerm, isVerifiedSignedIn]);

  // Scroll smoothly to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages.length, activeConversationId]);

  useEffect(() => {
    setHeaderMenuOpen(false);
    setConfirmDeleteThread(false);
  }, [activeConversationId]);

  const currentPeer: PublicProfile | null = useMemo(() => {
    if (activePeerProfile) return activePeerProfile;
    if (!activeConversation || !uid) return null;
    const other = getOtherParticipantInfo(activeConversation, uid);
    return {
      uid: other.uid,
      displayName: other.displayName,
      displayNameLower: other.displayName.toLowerCase(),
      photoURL: other.photoURL,
      accountType: 'listener',
      profileVisibility: 'public',
      isOnline: false,
    };
  }, [activePeerProfile, activeConversation, uid]);

  const otherInfo = useMemo(() => {
    if (!activeConversation || !uid) return null;
    return getOtherParticipantInfo(activeConversation, uid);
  }, [activeConversation, uid]);

  const filteredConversations = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return visibleConversations;
    return visibleConversations.filter((conv) => {
      const other = getOtherParticipantInfo(conv, uid);
      return (
        other.displayName.toLowerCase().includes(q) ||
        conv.lastMessageText.toLowerCase().includes(q)
      );
    });
  }, [visibleConversations, searchTerm, uid]);

  const filteredDirectory = useMemo(() => {
    const existingPeerIds = new Set(
      visibleConversations.map((c) => (c.participantAId === uid ? c.participantBId : c.participantAId)),
    );
    return directoryUsers.filter((u) => {
      if (u.uid === uid) return false;
      if (searchTerm.trim()) return true;
      return !existingPeerIds.has(u.uid);
    });
  }, [directoryUsers, visibleConversations, uid, searchTerm]);

  const peerBlocked = currentPeer ? isPeerBlocked(currentPeer.uid, currentPeer.username) : false;

  const handleComposerChange = (value: string) => {
    setComposerText(value);
    if (!activeConversation) return;
    void setTypingIndicator(activeConversation.conversationId, value.trim().length > 0);
    if (typingTimeoutRef.current) {
      window.clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = window.setTimeout(() => {
      if (activeConversation) {
        void setTypingIndicator(activeConversation.conversationId, false);
      }
    }, 3200);
  };

  const handleSendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPeer || sending || peerBlocked) return;
    if (!composerText.trim() && !pendingShareAttachment) return;

    setSending(true);
    const ok = await sendMessage({
      conversationId: activeConversationId || undefined,
      otherUser: currentPeer,
      text: composerText,
      attachment: pendingShareAttachment,
    });
    setSending(false);

    if (ok) {
      setComposerText('');
      setSharePickerOpen(false);
      if (activeConversationId) {
        void setTypingIndicator(activeConversationId, false);
      }
    }
  };

  const handleOpenSharedItem = (kind: MessageKind, itemId?: string) => {
    if (!itemId) return;
    if (kind === 'track') {
      const track = TRACKS.find((tr) => tr.id === itemId);
      if (track) onPlayTrack(track);
      return;
    }
    if (kind === 'album') {
      const album = ALBUMS.find((al) => al.id === itemId);
      if (album) onOpenAlbum(album);
      return;
    }
    if (kind === 'playlist') {
      const pl = [...PLAYLISTS, ...customPlaylists].find((p) => p.id === itemId);
      if (pl) onOpenPlaylist(pl);
      return;
    }
    if (kind === 'artist') {
      onOpenArtist(itemId);
    }
  };

  const allPlaylists = useMemo(() => [...PLAYLISTS, ...customPlaylists], [customPlaylists]);

  if (!isVerifiedSignedIn) {
    return (
      <div className="space-y-6 pb-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="w-11 h-11 rounded-2xl bg-[#151515] hover:bg-[#1E1E1E] border border-white/[0.08] flex items-center justify-center text-white cursor-pointer"
            aria-label={t.common.back}
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold font-display text-white">{t.messages.title}</h1>
            <p className="text-xs text-zinc-400">{t.messages.subtitle}</p>
          </div>
        </div>

        <div className="max-w-lg mx-auto bg-[#151515] rounded-3xl border border-white/[0.08] p-7 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#00E640]/15 border border-[#00E640]/30 flex items-center justify-center mx-auto text-[#00E640]">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-white">{t.messages.authRequiredTitle}</h2>
          <p className="text-sm text-zinc-400 leading-relaxed">{t.messages.authRequiredBody}</p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="px-6 py-3 rounded-2xl bg-gradient-to-r from-[#00E640] to-[#00B833] text-white font-semibold text-sm hover:brightness-110 transition-all cursor-pointer"
          >
            {t.auth.signIn}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-8">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="w-11 h-11 rounded-2xl bg-[#151515] hover:bg-[#1E1E1E] border border-white/[0.08] flex items-center justify-center text-white cursor-pointer shrink-0"
            aria-label={t.common.back}
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold font-display text-white truncate">
                {t.messages.title}
              </h1>
              {unreadMessagesCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#00E640] text-[#050505] text-[11px] font-bold tabular-nums">
                  {unreadMessagesCount}
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-400 truncate">{t.messages.subtitle}</p>
          </div>
        </div>
      </div>

      {/* Pending Music Attachment Banner */}
      {pendingShareAttachment && (
        <div className="p-3.5 rounded-2xl bg-[#003B20]/45 border border-[#00E640]/35 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#00E640]/20 text-[#00E640] flex items-center justify-center shrink-0">
              <Music2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#00E640]">
                {t.messages.pendingAttachmentHint}
              </p>
              <p className="text-sm font-semibold text-white truncate">
                {pendingShareAttachment.title} · {pendingShareAttachment.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPendingShareAttachment(null)}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
            aria-label={t.common.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Responsive Messaging Workspace: Mobile stacked / Tablet split / Desktop 2-column */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-5 items-stretch">
        {/* LEFT COLUMN: Inbox + User Search */}
        <section
          className={`md:col-span-5 desktop:col-span-4 bg-[#121212] rounded-3xl border border-white/[0.06] flex flex-col overflow-hidden min-h-[540px] max-h-[74vh] ${
            activeConversationId ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="p-4 border-b border-white/[0.06] space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={t.messages.searchUsersPlaceholder}
                className="w-full h-11 pl-10 pr-3 rounded-2xl bg-[#1A1A1A] border border-white/[0.08] text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00E640]"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-4">
            {/* Existing Conversations */}
            <div className="space-y-1">
              <p className="px-2.5 text-[11px] font-semibold text-zinc-400">
                {t.messages.inboxTab}
              </p>

              {isLoadingConversations ? (
                <div className="space-y-2 p-2">
                  <div className="h-14 rounded-2xl bg-white/[0.04] animate-pulse" />
                  <div className="h-14 rounded-2xl bg-white/[0.04] animate-pulse" />
                </div>
              ) : filteredConversations.length === 0 ? (
                <div className="px-3 py-5 text-center space-y-1">
                  <p className="text-xs font-semibold text-zinc-300">
                    {t.messages.noConversations}
                  </p>
                  <p className="text-[11px] text-zinc-500">{t.messages.noConversationsHint}</p>
                </div>
              ) : (
                filteredConversations.map((conv) => {
                  const other = getOtherParticipantInfo(conv, uid);
                  const unread = getConversationUnreadForUser(conv, uid);
                  const selected = conv.conversationId === activeConversationId;
                  const peerDir = directoryUsers.find((u) => u.uid === other.uid);
                  const isOnline = peerDir?.isOnline ?? false;

                  return (
                    <button
                      key={conv.conversationId}
                      type="button"
                      onClick={() => setActiveConversationId(conv.conversationId)}
                      className={`w-full flex items-center gap-3 p-3 rounded-2xl text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#00E640]/15 border border-[#00E640]/35'
                          : 'hover:bg-[#1B1B1B] border border-transparent'
                      }`}
                    >
                      <div className="relative w-11 h-11 rounded-full bg-[#1F1F1F] border border-white/10 shrink-0 flex items-center justify-center overflow-hidden">
                        {other.photoURL ? (
                          <img
                            src={other.photoURL}
                            alt={other.displayName}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-sm font-bold text-[#00E640]">
                            {other.displayName.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        {isOnline && (
                          <span
                            title={t.messages.online}
                            className="absolute right-0 bottom-0 w-3 h-3 rounded-full bg-[#00E640] ring-2 ring-[#121212]"
                          />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-white truncate">
                            {other.displayName}
                          </span>
                          <span className="text-[11px] text-zinc-500 tabular-nums shrink-0">
                            {formatShortTime(conv.lastMessageAt, locale)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <p
                            className={`text-xs truncate ${
                              other.isOtherTyping
                                ? 'text-[#00E640] font-medium'
                                : unread > 0
                                  ? 'text-white font-semibold'
                                  : 'text-zinc-400'
                            }`}
                          >
                            {other.isOtherTyping
                              ? t.messages.typingIndicator
                              : conv.lastMessageText || t.messages.startChatHint}
                          </p>
                          {unread > 0 && (
                            <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#00E640] text-[#050505] text-[10px] font-bold flex items-center justify-center tabular-nums shrink-0">
                              {unread}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Public Directory / Search Users */}
            <div className="space-y-1 pt-2 border-t border-white/[0.06]">
              <p className="px-2.5 text-[11px] font-semibold text-zinc-400">
                {t.messages.searchResultsTitle}
              </p>

              {isSearchingUsers ? (
                <p className="px-3 py-3 text-xs text-zinc-500">{t.common.loading}</p>
              ) : filteredDirectory.length === 0 ? (
                <p className="px-3 py-3 text-xs text-zinc-500">{t.messages.noUsersFound}</p>
              ) : (
                filteredDirectory.map((member) => (
                  <button
                    key={member.uid}
                    type="button"
                    onClick={() => void startConversationWithUser(member)}
                    className="w-full flex items-center gap-3 p-2.5 rounded-2xl text-left hover:bg-[#1B1B1B] transition-colors cursor-pointer"
                  >
                    <div className="relative w-10 h-10 rounded-full bg-[#1F1F1F] border border-white/10 shrink-0 flex items-center justify-center overflow-hidden">
                      {member.photoURL ? (
                        <img
                          src={member.photoURL}
                          alt={member.displayName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-xs font-bold text-[#00E640]">
                          {member.displayName.slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      {member.isOnline && (
                        <span
                          title={t.messages.online}
                          className="absolute right-0 bottom-0 w-2.5 h-2.5 rounded-full bg-[#00E640] ring-2 ring-[#121212]"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white truncate">
                        {member.displayName}
                      </p>
                      <p className="text-xs text-zinc-400 truncate">
                        {member.username ? `@${member.username}` : t.auth.accountTypes[member.accountType]}
                        {' · '}
                        {member.isOnline ? t.messages.online : t.messages.offline}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: Active Chat Window */}
        <section
          className={`md:col-span-7 desktop:col-span-8 bg-[#121212] rounded-3xl border border-white/[0.06] flex flex-col overflow-hidden min-h-[540px] max-h-[74vh] ${
            activeConversationId ? 'flex' : 'hidden md:flex'
          }`}
        >
          {!activeConversationId || !currentPeer ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center">
                <MessageCircle className="w-7 h-7" />
              </div>
              <h2 className="text-lg font-bold text-white">
                {t.messages.selectConversationTitle}
              </h2>
              <p className="text-sm text-zinc-400 max-w-md">{t.messages.selectConversationBody}</p>
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <div className="p-3.5 sm:p-4 border-b border-white/[0.06] flex items-center justify-between gap-3 bg-[#161616]">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setActiveConversationId(null)}
                    className="md:hidden w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-white cursor-pointer shrink-0"
                    aria-label={t.common.back}
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>

                  <div className="relative w-10 h-10 rounded-full bg-[#1F1F1F] border border-white/10 shrink-0 flex items-center justify-center overflow-hidden">
                    {currentPeer.photoURL ? (
                      <img
                        src={currentPeer.photoURL}
                        alt={currentPeer.displayName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-sm font-bold text-[#00E640]">
                        {currentPeer.displayName.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    {currentPeer.isOnline && (
                      <span className="absolute right-0 bottom-0 w-2.5 h-2.5 rounded-full bg-[#00E640] ring-2 ring-[#161616]" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-bold text-white truncate">
                      {currentPeer.displayName}
                    </h2>
                    <p className="text-[11px] text-zinc-400 truncate">
                      {otherInfo?.isOtherTyping
                        ? t.messages.typingIndicator
                        : currentPeer.isOnline
                          ? t.messages.online
                          : t.messages.offline}
                    </p>
                  </div>
                </div>

                {/* Conversation Actions Menu */}
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setHeaderMenuOpen((prev) => !prev)}
                    className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
                    aria-label="Conversation options"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>

                  {headerMenuOpen && (
                    <div className="absolute right-0 top-11 z-30 w-60 rounded-2xl bg-[#1F1F1F] border border-white/10 shadow-2xl p-1.5 space-y-1">
                      {activeConversation &&
                        (!confirmDeleteThread ? (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteThread(true)}
                            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs text-zinc-200 hover:bg-white/10 cursor-pointer text-left"
                          >
                            <Trash2 className="w-4 h-4 text-red-400 shrink-0" />
                            <span>{t.messages.deleteConversation}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              void deleteConversationForMe(activeConversation.conversationId);
                              setHeaderMenuOpen(false);
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs bg-red-500/20 text-red-300 hover:bg-red-500/30 cursor-pointer text-left font-semibold"
                          >
                            <Trash2 className="w-4 h-4 shrink-0" />
                            <span>{t.messages.confirmDeleteConversation}</span>
                          </button>
                        ))}

                      <button
                        type="button"
                        onClick={() => {
                          void toggleBlockPeer(currentPeer.uid, currentPeer.username);
                          setHeaderMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs text-zinc-200 hover:bg-white/10 cursor-pointer text-left"
                      >
                        <Ban className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>
                          {peerBlocked ? t.messages.unblockUser : t.messages.blockUser}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setHeaderMenuOpen(false);
                          setReportFeedback(null);
                          setReportModalOpen(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs text-zinc-200 hover:bg-white/10 cursor-pointer text-left"
                      >
                        <Flag className="w-4 h-4 text-red-400 shrink-0" />
                        <span>{t.messages.reportUser}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {isLoadingMessages ? (
                  <p className="text-xs text-zinc-400 text-center py-8">{t.common.loading}</p>
                ) : activeMessages.length === 0 ? (
                  <div className="text-center py-12 space-y-2">
                    <p className="text-xs text-zinc-400">{t.messages.startChatHint}</p>
                  </div>
                ) : (
                  activeMessages.map((msg) => {
                    const isMine = msg.senderId === uid;
                    const sharedTrack =
                      msg.kind === 'track'
                        ? TRACKS.find((tr) => tr.id === msg.sharedItemId)
                        : undefined;
                    const sharedAlbum =
                      msg.kind === 'album'
                        ? ALBUMS.find((al) => al.id === msg.sharedItemId)
                        : undefined;
                    const sharedPlaylist =
                      msg.kind === 'playlist'
                        ? allPlaylists.find((pl) => pl.id === msg.sharedItemId)
                        : undefined;
                    const sharedArtist =
                      msg.kind === 'artist'
                        ? ARTISTS.find((ar) => ar.id === msg.sharedItemId)
                        : undefined;
                    const sharedArtwork =
                      sharedTrack?.artwork ||
                      sharedAlbum?.artwork ||
                      sharedPlaylist?.artwork ||
                      sharedArtist?.artwork;

                    return (
                      <div
                        key={msg.messageId}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[85%] sm:max-w-[72%] rounded-2xl px-4 py-2.5 space-y-2 ${
                            isMine
                              ? 'bg-[#00E640] text-[#050505]'
                              : 'bg-[#1D1D1D] text-white border border-white/[0.06]'
                          }`}
                        >
                          {msg.kind !== 'text' && msg.sharedItemId && (
                            <button
                              type="button"
                              onClick={() => handleOpenSharedItem(msg.kind, msg.sharedItemId)}
                              className={`w-full flex items-center gap-3 p-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                                isMine
                                  ? 'bg-[#050505]/15 hover:bg-[#050505]/25'
                                  : 'bg-[#121212] hover:bg-[#262626]'
                              }`}
                            >
                              {sharedArtwork ? (
                                <CoverArt
                                  artwork={sharedArtwork}
                                  alt={msg.sharedTitle || 'Kongo Music'}
                                  className="w-11 h-11 shrink-0"
                                  roundedClass={msg.kind === 'artist' ? 'rounded-full' : 'rounded-lg'}
                                  sizeHint="sm"
                                />
                              ) : (
                                <div className="w-11 h-11 rounded-lg bg-[#00E640]/20 flex items-center justify-center shrink-0">
                                  <Music2 className="w-5 h-5 text-[#00E640]" />
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="text-[10px] font-bold uppercase tracking-wider opacity-75">
                                  {msg.kind === 'track'
                                    ? t.messages.shareTrack
                                    : msg.kind === 'album'
                                      ? t.messages.shareAlbum
                                      : msg.kind === 'playlist'
                                        ? t.messages.sharePlaylist
                                        : t.messages.shareArtist}
                                </p>
                                <p className="text-xs font-bold truncate">{msg.sharedTitle}</p>
                                <p className="text-[11px] opacity-80 truncate">
                                  {msg.sharedSubtitle}
                                </p>
                              </div>
                              <Play className="w-4 h-4 shrink-0 fill-current" />
                            </button>
                          )}

                          {msg.text && (
                            <p className="text-sm whitespace-pre-wrap break-words leading-relaxed">
                              {msg.text}
                            </p>
                          )}

                          <div
                            className={`flex items-center justify-end gap-1.5 text-[10px] tabular-nums ${
                              isMine ? 'text-[#050505]/70' : 'text-zinc-400'
                            }`}
                          >
                            <span>{formatShortTime(msg.createdAt, locale)}</span>
                            {isMine &&
                              (msg.readByRecipient ? (
                                <span
                                  className="inline-flex items-center gap-0.5 font-semibold"
                                  title={t.messages.readLabel}
                                >
                                  <CheckCheck className="w-3.5 h-3.5" />
                                </span>
                              ) : (
                                <span
                                  className="inline-flex items-center"
                                  title={t.messages.sentLabel}
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </span>
                              ))}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}

                {otherInfo?.isOtherTyping && (
                  <div className="flex items-center gap-2 text-xs text-[#00E640] px-2">
                    <span>{t.messages.typingIndicator}</span>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Music Share Drawer */}
              {sharePickerOpen && !peerBlocked && (
                <div className="border-t border-white/[0.06] bg-[#161616] p-3 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                      {(
                        [
                          { id: 'track', label: t.messages.shareTrack, icon: Music2 },
                          { id: 'album', label: t.messages.shareAlbum, icon: Disc3 },
                          { id: 'playlist', label: t.messages.sharePlaylist, icon: ListMusic },
                          { id: 'artist', label: t.messages.shareArtist, icon: UserIcon },
                        ] as const
                      ).map((tab) => {
                        const Icon = tab.icon;
                        const active = shareCategory === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setShareCategory(tab.id)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                              active
                                ? 'bg-[#00E640] text-[#050505]'
                                : 'bg-[#222222] text-zinc-300 hover:text-white'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSharePickerOpen(false)}
                      className="w-8 h-8 rounded-lg text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
                      aria-label={t.common.close}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="max-h-40 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {shareCategory === 'track' &&
                      TRACKS.map((tr) => (
                        <button
                          key={tr.id}
                          type="button"
                          onClick={() => {
                            const att: ShareableMusicAttachment = {
                              kind: 'track',
                              itemId: tr.id,
                              title: tr.title,
                              subtitle: tr.artistName,
                            };
                            setPendingShareAttachment(att);
                            setSharePickerOpen(false);
                          }}
                          className="flex items-center gap-2.5 p-2 rounded-xl bg-[#1F1F1F] hover:bg-[#2A2A2A] text-left cursor-pointer"
                        >
                          <CoverArt artwork={tr.artwork} alt={tr.title} className="w-9 h-9 shrink-0" roundedClass="rounded-lg" sizeHint="sm" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-white truncate">{tr.title}</p>
                            <p className="text-[11px] text-zinc-400 truncate">{tr.artistName}</p>
                          </div>
                        </button>
                      ))}

                    {shareCategory === 'album' &&
                      ALBUMS.map((al) => (
                        <button
                          key={al.id}
                          type="button"
                          onClick={() => {
                            setPendingShareAttachment({
                              kind: 'album',
                              itemId: al.id,
                              title: al.title,
                              subtitle: al.artistName,
                            });
                            setSharePickerOpen(false);
                          }}
                          className="flex items-center gap-2.5 p-2 rounded-xl bg-[#1F1F1F] hover:bg-[#2A2A2A] text-left cursor-pointer"
                        >
                          <CoverArt artwork={al.artwork} alt={al.title} className="w-9 h-9 shrink-0" roundedClass="rounded-lg" sizeHint="sm" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-white truncate">{al.title}</p>
                            <p className="text-[11px] text-zinc-400 truncate">{al.artistName}</p>
                          </div>
                        </button>
                      ))}

                    {shareCategory === 'playlist' &&
                      allPlaylists.map((pl) => (
                        <button
                          key={pl.id}
                          type="button"
                          onClick={() => {
                            setPendingShareAttachment({
                              kind: 'playlist',
                              itemId: pl.id,
                              title: pl.title,
                              subtitle: pl.curator,
                            });
                            setSharePickerOpen(false);
                          }}
                          className="flex items-center gap-2.5 p-2 rounded-xl bg-[#1F1F1F] hover:bg-[#2A2A2A] text-left cursor-pointer"
                        >
                          <CoverArt artwork={pl.artwork} alt={pl.title} className="w-9 h-9 shrink-0" roundedClass="rounded-lg" sizeHint="sm" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-white truncate">{pl.title}</p>
                            <p className="text-[11px] text-zinc-400 truncate">{pl.curator}</p>
                          </div>
                        </button>
                      ))}

                    {shareCategory === 'artist' &&
                      ARTISTS.map((ar) => (
                        <button
                          key={ar.id}
                          type="button"
                          onClick={() => {
                            setPendingShareAttachment({
                              kind: 'artist',
                              itemId: ar.id,
                              title: ar.name,
                              subtitle: ar.genre,
                            });
                            setSharePickerOpen(false);
                          }}
                          className="flex items-center gap-2.5 p-2 rounded-xl bg-[#1F1F1F] hover:bg-[#2A2A2A] text-left cursor-pointer"
                        >
                          <CoverArt artwork={ar.artwork} alt={ar.name} className="w-9 h-9 shrink-0" roundedClass="rounded-full" sizeHint="sm" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-white truncate">{ar.name}</p>
                            <p className="text-[11px] text-zinc-400 truncate">{ar.genre}</p>
                          </div>
                        </button>
                      ))}
                  </div>
                </div>
              )}

              {/* Composer / Blocked Banner */}
              {peerBlocked ? (
                <div className="p-4 border-t border-white/[0.06] bg-amber-500/10 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-amber-200">{t.messages.blockedBanner}</p>
                  <button
                    type="button"
                    onClick={() => void toggleBlockPeer(currentPeer.uid, currentPeer.username)}
                    className="px-3.5 py-2 rounded-xl bg-amber-400 text-[#050505] text-xs font-semibold cursor-pointer"
                  >
                    {t.messages.unblockUser}
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleSendSubmit}
                  className="p-3 sm:p-4 border-t border-white/[0.06] bg-[#161616] flex items-center gap-2"
                >
                  <button
                    type="button"
                    onClick={() => setSharePickerOpen((prev) => !prev)}
                    aria-label={t.messages.shareMusic}
                    title={t.messages.shareMusic}
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                      sharePickerOpen
                        ? 'bg-[#00E640] text-[#050505]'
                        : 'bg-[#222222] text-zinc-300 hover:text-white'
                    }`}
                  >
                    <Plus className="w-5 h-5" />
                  </button>

                  <input
                    type="text"
                    value={composerText}
                    onChange={(e) => handleComposerChange(e.target.value)}
                    onBlur={() => {
                      if (activeConversation) {
                        void setTypingIndicator(activeConversation.conversationId, false);
                      }
                    }}
                    maxLength={1000}
                    placeholder={t.messages.typeMessagePlaceholder}
                    className="flex-1 h-11 px-4 rounded-2xl bg-[#0D0D0D] border border-white/[0.08] text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00E640]"
                  />

                  <button
                    type="submit"
                    disabled={sending || (!composerText.trim() && !pendingShareAttachment)}
                    className="h-11 px-4 rounded-2xl bg-[#00E640] text-[#050505] font-semibold text-sm inline-flex items-center gap-1.5 hover:brightness-110 disabled:opacity-45 cursor-pointer shrink-0"
                    aria-label={t.messages.send}
                  >
                    <Send className="w-4 h-4" />
                    <span className="hidden sm:inline">{t.messages.send}</span>
                  </button>
                </form>
              )}
            </>
          )}
        </section>
      </div>

      {/* Report User Modal */}
      {reportModalOpen && currentPeer && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setReportModalOpen(false)}
        >
          <div
            className="max-w-md w-full bg-[#151515] rounded-3xl border border-white/10 p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 text-red-400">
              <ShieldAlert className="w-5 h-5" />
              <h3 className="text-base font-bold text-white">{t.messages.reportUser}</h3>
            </div>
            <p className="text-xs text-zinc-400">{currentPeer.displayName}</p>
            {reportFeedback ? (
              <p className="text-xs text-[#00E640] font-semibold">{reportFeedback}</p>
            ) : (
              <textarea
                rows={4}
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                maxLength={800}
                placeholder={t.messages.reportReasonPlaceholder}
                className="w-full p-3 rounded-2xl bg-[#0C0C0C] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00E640]"
              />
            )}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-white/10 text-xs font-semibold text-white cursor-pointer"
              >
                {t.common.close}
              </button>
              {!reportFeedback && (
                <button
                  type="button"
                  disabled={!reportReason.trim()}
                  onClick={async () => {
                    const ok = await reportPeer(currentPeer, reportReason);
                    if (ok) {
                      setReportReason('');
                      setReportFeedback(t.messages.reportSubmitted);
                    }
                  }}
                  className="px-4 py-2.5 rounded-xl bg-red-500 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {t.messages.reportUser}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
