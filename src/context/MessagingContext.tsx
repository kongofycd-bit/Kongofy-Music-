import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError, isFirestoreOfflineError } from '../firebase/config';
import {
  ChatMessage,
  ConversationThread,
  MessageKind,
  PublicProfile,
} from '../types/music';
import {
  MESSAGE_LIMITS,
  buildConversationId,
  getConversationUnreadForUser,
  isConversationDeletedForUser,
  isUserBlocked,
  sanitizeMessageText,
  sanitizePreviewText,
  sortParticipantPair,
  toMillis,
} from '../utils/messagingUtils';
import { useAuth } from './AuthContext';

export interface ShareableMusicAttachment {
  kind: Exclude<MessageKind, 'text'>;
  itemId: string;
  title: string;
  subtitle: string;
}

interface MessagingContextValue {
  conversations: ConversationThread[];
  visibleConversations: ConversationThread[];
  activeConversationId: string | null;
  activeConversation: ConversationThread | null;
  activeMessages: ChatMessage[];
  activePeerProfile: PublicProfile | null;
  directoryUsers: PublicProfile[];
  isLoadingConversations: boolean;
  isLoadingMessages: boolean;
  isSearchingUsers: boolean;
  unreadMessagesCount: number;
  pendingShareAttachment: ShareableMusicAttachment | null;
  shareRequestNonce: number;
  setActiveConversationId: (conversationId: string | null) => void;
  setPendingShareAttachment: (item: ShareableMusicAttachment | null) => void;
  requestShareInMessages: (item: ShareableMusicAttachment) => void;
  searchPublicUsers: (term: string) => Promise<PublicProfile[]>;
  startConversationWithUser: (otherUser: PublicProfile) => Promise<string | null>;
  sendMessage: (params: {
    conversationId?: string;
    otherUser: PublicProfile;
    text: string;
    attachment?: ShareableMusicAttachment | null;
  }) => Promise<boolean>;
  markConversationRead: (conversationId: string) => Promise<void>;
  setTypingIndicator: (conversationId: string, typing: boolean) => Promise<void>;
  deleteConversationForMe: (conversationId: string) => Promise<void>;
  toggleBlockPeer: (otherUid: string, otherUsername?: string) => Promise<boolean>;
  isPeerBlocked: (otherUid: string, otherUsername?: string) => boolean;
  reportPeer: (otherUser: PublicProfile, reason: string) => Promise<boolean>;
}

const MessagingContext = createContext<MessagingContextValue | null>(null);

export function MessagingProvider({ children }: { children: React.ReactNode }) {
  const { authReady, firebaseUser, profile, updateUserProfile, submitSupportReport } = useAuth();
  const [conversations, setConversations] = useState<ConversationThread[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [activeMessages, setActiveMessages] = useState<ChatMessage[]>([]);
  const [activePeerProfile, setActivePeerProfile] = useState<PublicProfile | null>(null);
  const [directoryUsers, setDirectoryUsers] = useState<PublicProfile[]>([]);
  const [isLoadingConversations, setIsLoadingConversations] = useState(false);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isSearchingUsers, setIsSearchingUsers] = useState(false);
  const [pendingShareAttachment, setPendingShareAttachment] =
    useState<ShareableMusicAttachment | null>(null);
  const [shareRequestNonce, setShareRequestNonce] = useState(0);

  const requestShareInMessages = (item: ShareableMusicAttachment) => {
    setPendingShareAttachment(item);
    setShareRequestNonce((prev) => prev + 1);
  };

  const lastTypingSentRef = useRef<{ convId: string; typing: boolean; at: number }>({
    convId: '',
    typing: false,
    at: 0,
  });

  const uid = firebaseUser?.uid || '';
  const isVerifiedSignedIn = Boolean(authReady && firebaseUser && firebaseUser.emailVerified);

  // 1. Real-time conversations listener
  useEffect(() => {
    if (!isVerifiedSignedIn || !uid) {
      setConversations([]);
      setActiveConversationId(null);
      setActiveMessages([]);
      setActivePeerProfile(null);
      setIsLoadingConversations(false);
      return;
    }

    setIsLoadingConversations(true);
    const path = 'conversations';
    const q = query(
      collection(db, path),
      where('participantIds', 'array-contains', uid),
      limit(50),
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: ConversationThread[] = [];
        snap.forEach((docSnap) => {
          list.push(docSnap.data() as ConversationThread);
        });
        list.sort((a, b) => toMillis(b.lastMessageAt) - toMillis(a.lastMessageAt));
        setConversations(list);
        setIsLoadingConversations(false);
      },
      (error) => {
        setIsLoadingConversations(false);
        if (isFirestoreOfflineError(error)) {
          return;
        }
        handleFirestoreError(error, OperationType.LIST, path);
      },
    );

    return unsubscribe;
  }, [isVerifiedSignedIn, uid]);

  // 2. Load initial discoverable public users
  useEffect(() => {
    if (!isVerifiedSignedIn || !uid) {
      setDirectoryUsers([]);
      return;
    }
    void searchPublicUsers('');
  }, [isVerifiedSignedIn, uid]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.conversationId === activeConversationId) || null,
    [conversations, activeConversationId],
  );

  // 3. Real-time messages & peer presence listener for active conversation
  useEffect(() => {
    if (!isVerifiedSignedIn || !uid || !activeConversationId) {
      setActiveMessages([]);
      setActivePeerProfile(null);
      setIsLoadingMessages(false);
      return;
    }

    const conv = conversations.find((c) => c.conversationId === activeConversationId);
    const otherUid = conv
      ? conv.participantAId === uid
        ? conv.participantBId
        : conv.participantAId
      : activeConversationId.startsWith('dm_')
        ? activeConversationId
            .slice(3)
            .split('_')
            .find((part) => part !== uid) || ''
        : '';

    let unsubPeer: (() => void) | null = null;
    if (otherUid) {
      unsubPeer = onSnapshot(
        doc(db, 'publicProfiles', otherUid),
        (snap) => {
          if (snap.exists()) {
            setActivePeerProfile(snap.data() as PublicProfile);
          } else if (conv) {
            const isUserA = conv.participantAId === uid;
            setActivePeerProfile({
              uid: otherUid,
              displayName: isUserA ? conv.participantBName : conv.participantAName,
              displayNameLower: (isUserA ? conv.participantBName : conv.participantAName).toLowerCase(),
              photoURL: isUserA ? conv.participantBPhoto : conv.participantAPhoto,
              accountType: 'listener',
              profileVisibility: 'public',
              isOnline: false,
            });
          }
        },
        () => {
          // Non-blocking if peer set profile to private
        },
      );
    }

    setIsLoadingMessages(true);
    const messagesPath = `conversations/${activeConversationId}/messages`;
    const msgQuery = query(
      collection(db, 'conversations', activeConversationId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(150),
    );

    const clearedAtMs = conv
      ? toMillis(conv.participantAId === uid ? conv.clearedAtA : conv.clearedAtB)
      : 0;

    const unsubMessages = onSnapshot(
      msgQuery,
      (snap) => {
        const list: ChatMessage[] = [];
        snap.forEach((docSnap) => {
          const msg = docSnap.data() as ChatMessage;
          const createdMs = toMillis(msg.createdAt);
          if (!clearedAtMs || createdMs === 0 || createdMs > clearedAtMs) {
            list.push(msg);
          }
        });
        setActiveMessages(list);
        setIsLoadingMessages(false);
      },
      (error) => {
        setIsLoadingMessages(false);
        if (isFirestoreOfflineError(error)) {
          return;
        }
        // If conversation doc hasn't been created yet, treat as empty thread
        if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
          setActiveMessages([]);
          return;
        }
        handleFirestoreError(error, OperationType.LIST, messagesPath);
      },
    );

    return () => {
      unsubMessages();
      if (unsubPeer) unsubPeer();
    };
  }, [isVerifiedSignedIn, uid, activeConversationId, conversations]);

  const visibleConversations = useMemo(
    () =>
      conversations.filter((conv) => {
        if (isConversationDeletedForUser(conv, uid)) return false;
        const otherUid = conv.participantAId === uid ? conv.participantBId : conv.participantAId;
        return !isUserBlocked(profile?.blockedUsers, otherUid);
      }),
    [conversations, uid, profile?.blockedUsers],
  );

  const unreadMessagesCount = useMemo(
    () =>
      visibleConversations.reduce(
        (sum, conv) => sum + getConversationUnreadForUser(conv, uid),
        0,
      ),
    [visibleConversations, uid],
  );

  // Auto-mark active conversation unread messages as read
  useEffect(() => {
    if (!isVerifiedSignedIn || !uid || !activeConversationId || !activeConversation) return;
    const unread = getConversationUnreadForUser(activeConversation, uid);
    const hasUnreadMessages = activeMessages.some(
      (m) => m.recipientId === uid && !m.readByRecipient,
    );
    if (unread > 0 || hasUnreadMessages) {
      void markConversationRead(activeConversationId);
    }
  }, [isVerifiedSignedIn, uid, activeConversationId, activeConversation, activeMessages]);

  const searchPublicUsers = async (term: string): Promise<PublicProfile[]> => {
    if (!isVerifiedSignedIn || !uid) return [];
    setIsSearchingUsers(true);
    const path = 'publicProfiles';
    try {
      const q = query(
        collection(db, path),
        where('profileVisibility', '==', 'public'),
        limit(40),
      );
      const snap = await getDocs(q);
      const needle = term.trim().replace(/^@+/, '').toLowerCase();
      const results: PublicProfile[] = [];
      snap.forEach((docSnap) => {
        const user = docSnap.data() as PublicProfile;
        if (user.uid === uid) return;
        if (isUserBlocked(profile?.blockedUsers, user.uid, user.username)) return;
        if (!needle) {
          results.push(user);
          return;
        }
        const nameMatch = (user.displayNameLower || user.displayName.toLowerCase()).includes(needle);
        const handleMatch = (user.usernameLower || user.username?.toLowerCase() || '').includes(
          needle,
        );
        if (nameMatch || handleMatch) {
          results.push(user);
        }
      });
      results.sort((a, b) => Number(b.isOnline) - Number(a.isOnline));
      setDirectoryUsers(results);
      return results;
    } catch (error) {
      if (isFirestoreOfflineError(error)) {
        return [];
      }
      handleFirestoreError(error, OperationType.LIST, path);
      return [];
    } finally {
      setIsSearchingUsers(false);
    }
  };

  const startConversationWithUser = async (otherUser: PublicProfile): Promise<string | null> => {
    if (!isVerifiedSignedIn || !uid || !otherUser?.uid || otherUser.uid === uid) return null;
    const convId = buildConversationId(uid, otherUser.uid);
    setActivePeerProfile(otherUser);
    setActiveConversationId(convId);
    return convId;
  };

  const sendMessage = async (params: {
    conversationId?: string;
    otherUser: PublicProfile;
    text: string;
    attachment?: ShareableMusicAttachment | null;
  }): Promise<boolean> => {
    if (!isVerifiedSignedIn || !uid || !profile) return false;
    const { otherUser, text, attachment } = params;
    if (!otherUser?.uid || otherUser.uid === uid) return false;
    if (isUserBlocked(profile.blockedUsers, otherUser.uid, otherUser.username)) return false;

    const cleanText = sanitizeMessageText(text);
    const kind: MessageKind = attachment ? attachment.kind : 'text';
    if (!attachment && !cleanText) return false;

    const [participantAId, participantBId] = sortParticipantPair(uid, otherUser.uid);
    const conversationId = params.conversationId || buildConversationId(uid, otherUser.uid);
    const isSenderA = participantAId === uid;

    const myName = (profile.displayName || 'Mélomane').trim().slice(0, 80) || 'Mélomane';
    const otherName = (otherUser.displayName || 'Mélomane').trim().slice(0, 80) || 'Mélomane';
    const myPhoto = (profile.photoURL || '').slice(0, 500);
    const otherPhoto = (otherUser.photoURL || '').slice(0, 500);

    const previewSource = attachment
      ? cleanText || attachment.title
      : cleanText;
    const preview = sanitizePreviewText(previewSource);

    const convRef = doc(db, 'conversations', conversationId);
    const messageId = `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const msgRef = doc(db, 'conversations', conversationId, 'messages', messageId);

    const messagePayload: Record<string, unknown> = {
      messageId,
      conversationId,
      senderId: uid,
      recipientId: otherUser.uid,
      kind,
      text: cleanText,
      readByRecipient: false,
      createdAt: serverTimestamp(),
    };

    if (attachment) {
      messagePayload.sharedItemId = attachment.itemId.slice(0, 128);
      messagePayload.sharedTitle = attachment.title.slice(0, MESSAGE_LIMITS.sharedTitleMax);
      messagePayload.sharedSubtitle = attachment.subtitle.slice(
        0,
        MESSAGE_LIMITS.sharedSubtitleMax,
      );
    }

    try {
      const existingConv = await getDoc(convRef);
      if (!existingConv.exists()) {
        await setDoc(convRef, {
          conversationId,
          participantIds: [participantAId, participantBId],
          participantAId,
          participantBId,
          participantAName: isSenderA ? myName : otherName,
          participantBName: isSenderA ? otherName : myName,
          participantAPhoto: isSenderA ? myPhoto : otherPhoto,
          participantBPhoto: isSenderA ? otherPhoto : myPhoto,
          unreadCountA: isSenderA ? 0 : 1,
          unreadCountB: isSenderA ? 1 : 0,
          typingA: false,
          typingB: false,
          deletedForA: false,
          deletedForB: false,
          lastMessageText: preview,
          lastMessageType: kind,
          lastMessageSenderId: uid,
          lastMessageAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await setDoc(msgRef, messagePayload);
      } else {
        const existingData = existingConv.data() as ConversationThread;
        const nextUnreadA = isSenderA ? 0 : Math.min(9999, (existingData.unreadCountA || 0) + 1);
        const nextUnreadB = isSenderA ? Math.min(9999, (existingData.unreadCountB || 0) + 1) : 0;

        const batch = writeBatch(db);
        batch.set(msgRef, messagePayload);
        batch.update(convRef, {
          participantAName: isSenderA ? myName : otherName,
          participantBName: isSenderA ? otherName : myName,
          participantAPhoto: isSenderA ? myPhoto : otherPhoto,
          participantBPhoto: isSenderA ? otherPhoto : myPhoto,
          unreadCountA: nextUnreadA,
          unreadCountB: nextUnreadB,
          typingA: isSenderA ? false : existingData.typingA,
          typingB: isSenderA ? existingData.typingB : false,
          deletedForA: isSenderA ? false : false,
          deletedForB: isSenderA ? false : false,
          lastMessageText: preview,
          lastMessageType: kind,
          lastMessageSenderId: uid,
          lastMessageAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      }
      setActiveConversationId(conversationId);
      setPendingShareAttachment(null);
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `conversations/${conversationId}/messages`);
      return false;
    }
  };

  const markConversationRead = async (conversationId: string) => {
    if (!isVerifiedSignedIn || !uid || !conversationId) return;
    const conv = conversations.find((c) => c.conversationId === conversationId);
    if (!conv) return;

    const isUserA = conv.participantAId === uid;
    const convRef = doc(db, 'conversations', conversationId);
    try {
      const batch = writeBatch(db);
      let hasBatchOps = false;

      if (getConversationUnreadForUser(conv, uid) > 0) {
        batch.update(
          convRef,
          isUserA
            ? {
                unreadCountA: 0,
                lastReadAtA: serverTimestamp(),
                updatedAt: serverTimestamp(),
              }
            : {
                unreadCountB: 0,
                lastReadAtB: serverTimestamp(),
                updatedAt: serverTimestamp(),
              },
        );
        hasBatchOps = true;
      }

      const unreadMsgRefs = activeMessages
        .filter((m) => m.recipientId === uid && !m.readByRecipient)
        .slice(0, 50);

      for (const msg of unreadMsgRefs) {
        batch.update(doc(db, 'conversations', conversationId, 'messages', msg.messageId), {
          readByRecipient: true,
          readAt: serverTimestamp(),
        });
        hasBatchOps = true;
      }

      if (hasBatchOps) {
        await batch.commit();
      }
    } catch {
      // Non-blocking read receipt sync
    }
  };

  const setTypingIndicator = async (conversationId: string, typing: boolean) => {
    if (!isVerifiedSignedIn || !uid || !conversationId) return;
    const conv = conversations.find((c) => c.conversationId === conversationId);
    if (!conv) return;

    const now = Date.now();
    if (
      lastTypingSentRef.current.convId === conversationId &&
      lastTypingSentRef.current.typing === typing &&
      now - lastTypingSentRef.current.at < 2500
    ) {
      return;
    }
    lastTypingSentRef.current = { convId: conversationId, typing, at: now };

    const isUserA = conv.participantAId === uid;
    try {
      await updateDoc(
        doc(db, 'conversations', conversationId),
        isUserA
          ? {
              typingA: typing,
              typingUpdatedAtA: serverTimestamp(),
              updatedAt: serverTimestamp(),
            }
          : {
              typingB: typing,
              typingUpdatedAtB: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
      );
    } catch {
      // Non-blocking typing indicator
    }
  };

  const deleteConversationForMe = async (conversationId: string) => {
    if (!isVerifiedSignedIn || !uid || !conversationId) return;
    const conv = conversations.find((c) => c.conversationId === conversationId);
    if (!conv) return;
    const isUserA = conv.participantAId === uid;
    const path = `conversations/${conversationId}`;
    try {
      await updateDoc(
        doc(db, 'conversations', conversationId),
        isUserA
          ? {
              deletedForA: true,
              clearedAtA: serverTimestamp(),
              unreadCountA: 0,
              updatedAt: serverTimestamp(),
            }
          : {
              deletedForB: true,
              clearedAtB: serverTimestamp(),
              unreadCountB: 0,
              updatedAt: serverTimestamp(),
            },
      );
      if (activeConversationId === conversationId) {
        setActiveConversationId(null);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const isPeerBlocked = (otherUid: string, otherUsername?: string) =>
    isUserBlocked(profile?.blockedUsers, otherUid, otherUsername);

  const toggleBlockPeer = async (otherUid: string, otherUsername?: string): Promise<boolean> => {
    if (!profile) return false;
    const current = profile.blockedUsers || [];
    const identifier = otherUsername?.trim().replace(/^@+/, '') || otherUid;
    const blockedNow = isPeerBlocked(otherUid, otherUsername);
    const next = blockedNow
      ? current.filter(
          (entry) =>
            entry.toLowerCase() !== otherUid.toLowerCase() &&
            (!otherUsername ||
              entry.toLowerCase() !== otherUsername.trim().replace(/^@+/, '').toLowerCase()),
        )
      : [...current, identifier];
    return updateUserProfile({ blockedUsers: next });
  };

  const reportPeer = async (otherUser: PublicProfile, reason: string): Promise<boolean> => {
    const cleanReason = reason.trim().slice(0, 900);
    if (!cleanReason) return false;
    return submitSupportReport(
      'user_abuse',
      `Signalement utilisateur: ${otherUser.displayName}`.slice(0, 120),
      `UID: ${otherUser.uid}${otherUser.username ? ` (@${otherUser.username})` : ''}\n${cleanReason}`,
    );
  };

  return (
    <MessagingContext.Provider
      value={{
        conversations,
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
        shareRequestNonce,
        setActiveConversationId,
        setPendingShareAttachment,
        requestShareInMessages,
        searchPublicUsers,
        startConversationWithUser,
        sendMessage,
        markConversationRead,
        setTypingIndicator,
        deleteConversationForMe,
        toggleBlockPeer,
        isPeerBlocked,
        reportPeer,
      }}
    >
      {children}
    </MessagingContext.Provider>
  );
}

export function useMessaging() {
  const ctx = useContext(MessagingContext);
  if (!ctx) {
    throw new Error('useMessaging must be used inside MessagingProvider');
  }
  return ctx;
}
