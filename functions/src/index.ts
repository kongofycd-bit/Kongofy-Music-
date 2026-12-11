import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { CallableRequest, HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import {
  AdminPermission,
  KongofyAdminRole,
  canAssignAdminRole,
  evaluateAdminAuthorization,
  getPermissionsForRole,
  hasAdminPermission,
  isValidFirestoreDocId,
  sanitizeAdminText,
} from './adminHelpers';
import {
  KONGOFY_FIRESTORE_DB_ID,
  StoredFcmTokenRecord,
  UserNotificationPrefsSnapshot,
  extractInvalidFcmTokenIds,
  isPreferenceEnabledForNotification,
  isSenderBlockedByRecipient,
  sanitizePushPayload,
} from './notificationHelpers';
import {
  isWebhookTimestampFresh,
  validatePaymentWebhookPayload,
  verifyHmacSha256Signature,
} from './paymentWebhookHelpers';

const app = getApps().length ? getApp() : initializeApp();
const db = getFirestore(app, KONGOFY_FIRESTORE_DB_ID);
const adminAuth = getAuth(app);
const messaging = getMessaging(app);

interface VerifiedAdminContext {
  uid: string;
  email: string;
  displayName: string;
  role: KongofyAdminRole;
  permissions: AdminPermission[];
}

async function verifyAdminCaller(
  request: CallableRequest<unknown>,
  requiredPermission: AdminPermission = 'overview',
): Promise<VerifiedAdminContext> {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentification requise pour accéder à Kongofy Admin.');
  }

  const uid = request.auth.uid;
  const token = request.auth.token as Record<string, unknown>;

  const [userRecord, adminDocSnap] = await Promise.all([
    adminAuth.getUser(uid).catch(() => null),
    db.doc(`adminAccounts/${uid}`).get(),
  ]);

  if (!userRecord) {
    throw new HttpsError('permission-denied', 'Compte administrateur introuvable.');
  }

  const adminData = adminDocSnap.exists
    ? (adminDocSnap.data() as { active?: boolean; role?: string; displayName?: string } | undefined)
    : undefined;

  const tokensValidAfterTimeMs = userRecord.tokensValidAfterTime
    ? Date.parse(userRecord.tokensValidAfterTime)
    : 0;

  const evalResult = evaluateAdminAuthorization({
    uid,
    emailVerified: token.email_verified === true && userRecord.emailVerified === true,
    disabled: userRecord.disabled === true,
    tokenClaims: token,
    userRecordClaims: (userRecord.customClaims ?? {}) as Record<string, unknown>,
    adminDocActive: adminData?.active === true,
    adminDocRole: adminData?.role,
    tokenAuthTimeSeconds: typeof token.auth_time === 'number' ? token.auth_time : undefined,
    tokensValidAfterTimeMs: Number.isFinite(tokensValidAfterTimeMs) ? tokensValidAfterTimeMs : 0,
  });

  if (!evalResult.ok) {
    throw new HttpsError(
      'permission-denied',
      `Accès administrateur refusé (${evalResult.reason}).`,
    );
  }

  if (!hasAdminPermission(evalResult.role, requiredPermission)) {
    throw new HttpsError(
      'permission-denied',
      `Permission insuffisante pour cette opération (${requiredPermission}).`,
    );
  }

  return {
    uid: evalResult.uid,
    email: userRecord.email || '',
    displayName: adminData?.displayName || userRecord.displayName || userRecord.email || 'Admin',
    role: evalResult.role,
    permissions: getPermissionsForRole(evalResult.role),
  };
}

async function writeAdminAuditLog(params: {
  actor: VerifiedAdminContext;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
}): Promise<string> {
  const logId = `adm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  await db.doc(`adminAuditLogs/${logId}`).set({
    logId,
    actorUid: params.actor.uid,
    actorEmail: params.actor.email.slice(0, 160),
    actorRole: params.actor.role,
    action: sanitizeAdminText(params.action, 80),
    targetType: sanitizeAdminText(params.targetType, 40),
    targetId: sanitizeAdminText(params.targetId, 128) || 'platform',
    summary: sanitizeAdminText(params.summary, 400) || params.action,
    createdAt: FieldValue.serverTimestamp(),
  });
  return logId;
}

/**
 * Sends a Firebase Cloud Messaging push notification whenever a new notification
 * document is created inside a user's isolated /users/{userId}/notifications subcollection,
 * respecting user preferences and automatically deleting invalid/unregistered FCM tokens.
 */
export const deliverUserNotificationPush = onDocumentCreated(
  {
    document: 'users/{userId}/notifications/{notificationId}',
    database: KONGOFY_FIRESTORE_DB_ID,
  },
  async (event) => {
    const snap = event.data;
    if (!snap) return;

    const { userId, notificationId } = event.params;
    const notif = snap.data() as {
      ownerId?: string;
      category?: string;
      subType?: string;
      title?: string;
      body?: string;
      deepLinkScreen?: string;
      deepLinkTargetId?: string;
    };

    if (notif.ownerId !== userId) return;

    const userSnap = await db.doc(`users/${userId}`).get();
    if (!userSnap.exists) return;

    const userPrefs = userSnap.data() as UserNotificationPrefsSnapshot;
    const subType = typeof notif.subType === 'string' ? notif.subType : '';
    if (!isPreferenceEnabledForNotification(subType, userPrefs)) {
      return;
    }

    const tokensSnap = await db
      .collection(`users/${userId}/fcmTokens`)
      .where('enabled', '==', true)
      .limit(25)
      .get();

    if (tokensSnap.empty) return;

    const records: StoredFcmTokenRecord[] = [];
    tokensSnap.forEach((docSnap) => {
      const data = docSnap.data() as { token?: string; permission?: string };
      if (
        typeof data.token === 'string' &&
        data.token.trim().length >= 10 &&
        data.permission === 'granted'
      ) {
        records.push({
          docId: docSnap.id,
          token: data.token.trim(),
          enabled: true,
        });
      }
    });

    if (records.length === 0) return;

    const clean = sanitizePushPayload(notif);
    const linkQuery =
      `/?notifScreen=${encodeURIComponent(clean.deepLinkScreen)}` +
      (clean.deepLinkTargetId
        ? `&notifTarget=${encodeURIComponent(clean.deepLinkTargetId)}`
        : '');

    const batchResult = await messaging.sendEachForMulticast({
      tokens: records.map((r) => r.token),
      notification: {
        title: clean.title,
        body: clean.body,
      },
      data: {
        notificationId,
        category: typeof notif.category === 'string' ? notif.category : 'kongofy',
        deepLinkScreen: clean.deepLinkScreen,
        deepLinkTargetId: clean.deepLinkTargetId,
        title: clean.title,
        body: clean.body,
      },
      webpush: {
        fcmOptions: {
          link: linkQuery,
        },
      },
    });

    const invalidDocIds = extractInvalidFcmTokenIds(records, batchResult.responses);
    if (invalidDocIds.length > 0) {
      const batch = db.batch();
      for (const docId of invalidDocIds) {
        batch.delete(db.doc(`users/${userId}/fcmTokens/${docId}`));
      }
      await batch.commit();
    }
  },
);

/**
 * Generates an isolated recipient notification whenever a 1-to-1 chat message
 * is written under /conversations/{conversationId}/messages/{messageId}, enabling
 * background push delivery even when the recipient's browser is closed.
 */
export const createMessageNotificationOnSend = onDocumentCreated(
  {
    document: 'conversations/{conversationId}/messages/{messageId}',
    database: KONGOFY_FIRESTORE_DB_ID,
  },
  async (event) => {
    const msgSnap = event.data;
    if (!msgSnap) return;

    const { conversationId, messageId } = event.params;
    const msg = msgSnap.data() as {
      senderId?: string;
      recipientId?: string;
      kind?: string;
      text?: string;
      sharedTitle?: string;
    };

    const senderId = typeof msg.senderId === 'string' ? msg.senderId : '';
    const recipientId = typeof msg.recipientId === 'string' ? msg.recipientId : '';
    if (!senderId || !recipientId || senderId === recipientId) return;

    const recipientSnap = await db.doc(`users/${recipientId}`).get();
    if (!recipientSnap.exists) return;

    const recipientData = recipientSnap.data() as UserNotificationPrefsSnapshot;
    if (isSenderBlockedByRecipient(recipientData.blockedUsers, senderId)) {
      return;
    }

    const senderPublicSnap = await db.doc(`publicProfiles/${senderId}`).get();
    const senderName =
      (senderPublicSnap.data() as { displayName?: string } | undefined)?.displayName ||
      'Kongofy Listener';

    const preview =
      typeof msg.text === 'string' && msg.text.trim()
        ? msg.text.trim()
        : typeof msg.sharedTitle === 'string' && msg.sharedTitle.trim()
          ? msg.sharedTitle.trim()
          : 'Nouveau contenu partagé';

    const notificationId = `msg_${conversationId}_${messageId}`
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 128);

    await db.doc(`users/${recipientId}/notifications/${notificationId}`).set(
      {
        ownerId: recipientId,
        notificationId,
        category: 'social',
        subType: 'new_message',
        title: `Message · ${senderName}`.slice(0, 120),
        body: preview.slice(0, 300),
        read: false,
        deepLinkScreen: 'messages',
        deepLinkTargetId: conversationId.slice(0, 128),
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
  },
);

/**
 * Authenticated operator endpoint for sending targeted Music, Podcast, or Kongofy
 * platform notifications server-side using Firebase Admin credentials.
 */
export const dispatchKongofyUserNotification = onCall(async (request) => {
  if (!request.auth || request.auth.token.kongofyAdmin !== true) {
    throw new HttpsError(
      'permission-denied',
      'Only authorized Kongofy operators may dispatch platform notifications.',
    );
  }

  const data = request.data as {
    targetUserId?: unknown;
    category?: unknown;
    subType?: unknown;
    title?: unknown;
    body?: unknown;
    deepLinkScreen?: unknown;
    deepLinkTargetId?: unknown;
  };

  const targetUserId = typeof data.targetUserId === 'string' ? data.targetUserId.trim() : '';
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(targetUserId)) {
    throw new HttpsError('invalid-argument', 'Invalid targetUserId.');
  }

  const allowedCategories = new Set(['music', 'social', 'podcast', 'kongofy']);
  const category =
    typeof data.category === 'string' && allowedCategories.has(data.category)
      ? data.category
      : 'kongofy';

  const allowedSubTypes = new Set([
    'new_release',
    'new_album',
    'artist_update',
    'new_playlist',
    'new_message',
    'new_follower',
    'profile_interaction',
    'new_episode',
    'podcast_announcement',
    'official_announcement',
    'platform_update',
    'premium_update',
  ]);
  const subType =
    typeof data.subType === 'string' && allowedSubTypes.has(data.subType)
      ? data.subType
      : 'official_announcement';

  const userSnap = await db.doc(`users/${targetUserId}`).get();
  if (!userSnap.exists) {
    throw new HttpsError('not-found', 'Target user does not exist.');
  }

  const clean = sanitizePushPayload(data);
  const notificationId = `srv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  await db.doc(`users/${targetUserId}/notifications/${notificationId}`).set({
    ownerId: targetUserId,
    notificationId,
    category,
    subType,
    title: clean.title,
    body: clean.body,
    read: false,
    deepLinkScreen: clean.deepLinkScreen,
    ...(clean.deepLinkTargetId ? { deepLinkTargetId: clean.deepLinkTargetId } : {}),
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  return { ok: true, notificationId };
});

/**
 * Scheduled maintenance: deletes disabled or unrefreshed (>60 days) FCM tokens.
 */
export const cleanupStaleFcmTokens = onSchedule('every 24 hours', async () => {
  const cutoff = Timestamp.fromMillis(Date.now() - 60 * 24 * 60 * 60 * 1000);
  const staleSnap = await db
    .collectionGroup('fcmTokens')
    .where('updatedAt', '<', cutoff)
    .limit(400)
    .get();

  const disabledSnap = await db
    .collectionGroup('fcmTokens')
    .where('enabled', '==', false)
    .limit(400)
    .get();

  if (staleSnap.empty && disabledSnap.empty) return;

  const seenPaths = new Set<string>();
  const batch = db.batch();
  for (const docSnap of [...staleSnap.docs, ...disabledSnap.docs]) {
    if (!seenPaths.has(docSnap.ref.path)) {
      seenPaths.add(docSnap.ref.path);
      batch.delete(docSnap.ref);
    }
  }
  await batch.commit();
});

/**
 * Verified server-side webhook handler for Kongofy Premium subscriptions
 * (Stripe / Mobile Money aggregators). Never relies on client-side assertions.
 */
export const handlePremiumPaymentWebhook = onRequest({ cors: false }, async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
    return;
  }

  const secret = process.env.KONGOFY_BILLING_WEBHOOK_SECRET;
  if (!secret || secret.trim().length < 16) {
    res.status(503).json({ ok: false, error: 'WEBHOOK_SECRET_NOT_CONFIGURED' });
    return;
  }

  const timestampHeader = req.get('x-kongofy-timestamp');
  const signatureHeader = req.get('x-kongofy-signature');
  if (!isWebhookTimestampFresh(timestampHeader)) {
    res.status(401).json({ ok: false, error: 'EXPIRED_OR_INVALID_TIMESTAMP' });
    return;
  }

  const rawBody = req.rawBody ? req.rawBody : JSON.stringify(req.body ?? {});
  if (!verifyHmacSha256Signature(rawBody, timestampHeader, signatureHeader, secret)) {
    res.status(401).json({ ok: false, error: 'INVALID_WEBHOOK_SIGNATURE' });
    return;
  }

  const parsed = validatePaymentWebhookPayload(req.body);
  if (!parsed.ok) {
    res.status(400).json({ ok: false, error: parsed.error });
    return;
  }

  const event = parsed.event;
  const userRef = db.doc(`users/${event.uid}`);
  const paymentRef = db.doc(`users/${event.uid}/payments/${event.eventId}`);
  const notificationId = `pay_${event.eventId}`.slice(0, 128);
  const notificationRef = db.doc(`users/${event.uid}/notifications/${notificationId}`);

  try {
    const result = await db.runTransaction(async (tx) => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists) {
        return { status: 'user_not_found' as const };
      }
      const existingPayment = await tx.get(paymentRef);
      if (existingPayment.exists) {
        return { status: 'already_processed' as const };
      }

      const activate = event.status === 'succeeded';
      tx.set(paymentRef, {
        eventId: event.eventId,
        ownerId: event.uid,
        plan: event.plan,
        provider: event.provider,
        amountCents: event.amountCents,
        currency: event.currency,
        status: event.status,
        verifiedAt: FieldValue.serverTimestamp(),
      });

      tx.update(userRef, {
        isPremium: activate,
        premiumPlan: activate ? event.plan : 'free',
        updatedAt: FieldValue.serverTimestamp(),
      });

      tx.set(notificationRef, {
        ownerId: event.uid,
        notificationId,
        category: 'kongofy',
        subType: 'premium_update',
        title: activate ? `Kongofy Premium · ${event.plan}` : 'Kongofy Premium',
        body: activate
          ? 'Votre abonnement Kongofy Premium a été activé après validation du paiement.'
          : 'Votre abonnement est repassé sur Kongofy Gratuit suite à la mise à jour de facturation.',
        read: false,
        deepLinkScreen: 'premium',
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });

      return { status: 'applied' as const };
    });

    if (result.status === 'user_not_found') {
      res.status(404).json({ ok: false, error: 'USER_NOT_FOUND' });
      return;
    }

    res.status(200).json({ ok: true, idempotent: result.status === 'already_processed' });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'WEBHOOK_PROCESSING_FAILED',
    });
  }
});

// ============================================================================
// KONGOFY ADMIN PANEL — SERVER-SIDE FIREBASE ADMIN SDK & CUSTOM CLAIMS API
// ============================================================================

export const verifyAdminSession = onCall(async (request) => {
  const admin = await verifyAdminCaller(request, 'overview');
  return {
    ok: true,
    admin: {
      uid: admin.uid,
      email: admin.email,
      displayName: admin.displayName,
      role: admin.role,
      permissions: admin.permissions,
    },
    verifiedAtMs: Date.now(),
  };
});

export const getAdminDashboardOverview = onCall(async (request) => {
  const admin = await verifyAdminCaller(request, 'overview');

  const [
    usersSnap,
    tracksSnap,
    podcastsSnap,
    payoutsSnap,
    badgesSnap,
    reportsSnap,
    paymentsSnap,
    adminsSnap,
    auditSnap,
    settingsSnap,
  ] = await Promise.all([
    db.collection('users').limit(300).get(),
    db.collection('catalogTracks').orderBy('updatedAt', 'desc').limit(100).get(),
    db.collection('catalogPodcasts').orderBy('updatedAt', 'desc').limit(100).get(),
    db.collection('payoutRequests').orderBy('createdAt', 'desc').limit(100).get(),
    db.collection('badgeVerifications').orderBy('createdAt', 'desc').limit(100).get(),
    db.collectionGroup('supportReports').limit(150).get(),
    db.collectionGroup('payments').limit(150).get(),
    db.collection('adminAccounts').limit(50).get(),
    db.collection('adminAuditLogs').orderBy('createdAt', 'desc').limit(40).get(),
    db.doc('adminSettings/global').get(),
  ]);

  let premiumUsers = 0;
  let artistsAndCreators = 0;
  for (const docSnap of usersSnap.docs) {
    const d = docSnap.data() as { isPremium?: boolean; accountType?: string };
    if (d.isPremium === true) premiumUsers += 1;
    if (d.accountType === 'artist' || d.accountType === 'creator' || d.accountType === 'business') {
      artistsAndCreators += 1;
    }
  }

  let totalRevenueCentsUsd = 0;
  for (const docSnap of paymentsSnap.docs) {
    const d = docSnap.data() as { status?: string; currency?: string; amountCents?: number };
    if (d.status === 'succeeded' && d.currency === 'USD' && typeof d.amountCents === 'number') {
      totalRevenueCentsUsd += d.amountCents;
    }
  }

  let pendingPayouts = 0;
  for (const docSnap of payoutsSnap.docs) {
    const d = docSnap.data() as { status?: string };
    if (d.status === 'pending' || d.status === 'under_review') pendingPayouts += 1;
  }

  let pendingBadges = 0;
  for (const docSnap of badgesSnap.docs) {
    const d = docSnap.data() as { status?: string };
    if (d.status === 'pending') pendingBadges += 1;
  }

  return {
    ok: true,
    actor: admin,
    stats: {
      totalUsers: usersSnap.size,
      premiumUsers,
      artistsAndCreators,
      firestoreTracks: tracksSnap.size,
      firestorePodcasts: podcastsSnap.size,
      pendingPayouts,
      pendingBadges,
      totalReports: reportsSnap.size,
      totalPayments: paymentsSnap.size,
      totalRevenueCentsUsd,
      activeAdmins: adminsSnap.docs.filter((d) => (d.data() as { active?: boolean }).active === true).length,
    },
    settings: settingsSnap.exists
      ? settingsSnap.data()
      : {
          settingId: 'global',
          maintenanceMode: false,
          allowNewRegistrations: true,
          allowArtistBadgeRequests: true,
          minPayoutCentsUsd: 2000,
        },
    recentAuditLogs: auditSnap.docs.map((d) => d.data()),
  };
});

export const adminListUsers = onCall(async (request) => {
  await verifyAdminCaller(request, 'users');
  const data = (request.data ?? {}) as { limitCount?: unknown };
  const limitCount =
    typeof data.limitCount === 'number' && data.limitCount > 0 && data.limitCount <= 250
      ? Math.floor(data.limitCount)
      : 150;

  const snap = await db.collection('users').limit(limitCount).get();
  const authList = await adminAuth.listUsers(250).catch(() => ({ users: [] }));
  const disabledMap = new Map<string, boolean>();
  for (const u of authList.users) {
    disabledMap.set(u.uid, u.disabled === true);
  }

  const users = snap.docs.map((docSnap) => {
    const d = docSnap.data() as Record<string, unknown>;
    return {
      uid: docSnap.id,
      displayName: d.displayName || 'Sans nom',
      username: d.username || '',
      email: d.email || '',
      accountType: d.accountType || 'listener',
      isPremium: d.isPremium === true,
      premiumPlan: d.premiumPlan || 'free',
      paymentMethod: d.paymentMethod || 'none',
      language: d.language || 'fr',
      disabled: disabledMap.get(docSnap.id) === true,
      createdAt: d.createdAt ?? null,
    };
  });

  return { ok: true, users };
});

export const adminManageUser = onCall(async (request) => {
  const data = (request.data ?? {}) as {
    targetUid?: unknown;
    operation?: unknown;
    accountType?: unknown;
    premiumPlan?: unknown;
    isPremium?: unknown;
    disabled?: unknown;
    reason?: unknown;
  };

  const operation = typeof data.operation === 'string' ? data.operation : '';
  const requiredPerm: AdminPermission = operation === 'set_premium' ? 'premium' : 'users';
  const admin = await verifyAdminCaller(request, requiredPerm);

  if (!isValidFirestoreDocId(data.targetUid)) {
    throw new HttpsError('invalid-argument', 'Identifiant utilisateur invalide.');
  }
  const targetUid = data.targetUid.trim();
  const reason = sanitizeAdminText(data.reason, 240) || 'Action administrative Kongofy';

  const userRef = db.doc(`users/${targetUid}`);
  const userSnap = await userRef.get();
  if (!userSnap.exists) {
    throw new HttpsError('not-found', 'Utilisateur introuvable.');
  }

  if (operation === 'toggle_disabled') {
    if (targetUid === admin.uid) {
      throw new HttpsError('failed-precondition', 'Vous ne pouvez pas suspendre votre propre compte admin.');
    }
    const disabled = data.disabled === true;
    await adminAuth.updateUser(targetUid, { disabled });
    if (disabled) {
      await adminAuth.revokeRefreshTokens(targetUid);
    }
    await writeAdminAuditLog({
      actor: admin,
      action: disabled ? 'SUSPEND_USER' : 'REACTIVATE_USER',
      targetType: 'user',
      targetId: targetUid,
      summary: `${disabled ? 'Suspension' : 'Réactivation'} du compte (${reason})`,
    });
    return { ok: true };
  }

  if (operation === 'set_account_type') {
    const allowedTypes = new Set(['listener', 'artist', 'creator', 'business']);
    const nextType = typeof data.accountType === 'string' ? data.accountType : '';
    if (!allowedTypes.has(nextType)) {
      throw new HttpsError('invalid-argument', 'Type de compte invalide.');
    }
    await userRef.update({
      accountType: nextType,
      updatedAt: FieldValue.serverTimestamp(),
    });
    const pubRef = db.doc(`publicProfiles/${targetUid}`);
    const pubSnap = await pubRef.get();
    if (pubSnap.exists) {
      await pubRef.update({ accountType: nextType, updatedAt: FieldValue.serverTimestamp() });
    }
    await writeAdminAuditLog({
      actor: admin,
      action: 'UPDATE_ACCOUNT_TYPE',
      targetType: 'user',
      targetId: targetUid,
      summary: `Type de compte mis à jour -> ${nextType} (${reason})`,
    });
    return { ok: true };
  }

  if (operation === 'set_premium') {
    const allowedPlans = new Set(['free', 'solo', 'duo', 'family', 'studio']);
    const nextPlan = typeof data.premiumPlan === 'string' ? data.premiumPlan : 'free';
    if (!allowedPlans.has(nextPlan)) {
      throw new HttpsError('invalid-argument', 'Plan Premium invalide.');
    }
    const isPremium = nextPlan !== 'free' && data.isPremium === true;
    const effectivePlan = isPremium ? nextPlan : 'free';
    await userRef.update({
      isPremium,
      premiumPlan: effectivePlan,
      updatedAt: FieldValue.serverTimestamp(),
    });
    await writeAdminAuditLog({
      actor: admin,
      action: isPremium ? 'GRANT_PREMIUM_ADMIN' : 'REVOKE_PREMIUM_ADMIN',
      targetType: 'subscription',
      targetId: targetUid,
      summary: `Plan mis à jour -> ${effectivePlan} (${reason})`,
    });
    return { ok: true };
  }

  throw new HttpsError('invalid-argument', 'Opération utilisateur non reconnue.');
});

export const adminListAndManagePublications = onCall(async (request) => {
  const data = (request.data ?? {}) as {
    kind?: unknown;
    operation?: unknown;
    docId?: unknown;
    title?: unknown;
    artistId?: unknown;
    artistName?: unknown;
    albumTitle?: unknown;
    genre?: unknown;
    host?: unknown;
    category?: unknown;
    episodeTitle?: unknown;
    duration?: unknown;
    status?: unknown;
    explicit?: unknown;
  };

  const kind = data.kind === 'podcast' ? 'podcast' : 'track';
  const admin = await verifyAdminCaller(request, kind === 'podcast' ? 'podcasts' : 'releases');
  const operation = typeof data.operation === 'string' ? data.operation : 'list';
  const collectionName = kind === 'podcast' ? 'catalogPodcasts' : 'catalogTracks';

  if (operation === 'list') {
    const snap = await db.collection(collectionName).orderBy('updatedAt', 'desc').limit(150).get();
    return { ok: true, items: snap.docs.map((d) => d.data()) };
  }

  const allowedStatuses = new Set(['draft', 'published', 'hidden']);
  if (operation === 'upsert') {
    const docId = isValidFirestoreDocId(data.docId)
      ? data.docId.trim()
      : `${kind === 'podcast' ? 'pod' : 'trk'}_${Date.now().toString(36)}`;
    const status = typeof data.status === 'string' && allowedStatuses.has(data.status)
      ? data.status
      : 'published';
    const duration =
      typeof data.duration === 'number' && Number.isFinite(data.duration) && data.duration > 0
        ? Math.min(36000, Math.floor(data.duration))
        : 210;

    const ref = db.doc(`${collectionName}/${docId}`);
    const existing = await ref.get();

    if (kind === 'track') {
      const title = sanitizeAdminText(data.title, 120);
      const artistName = sanitizeAdminText(data.artistName, 80);
      const genre = sanitizeAdminText(data.genre, 60) || 'Rumba Congolaise';
      if (!title || !artistName) {
        throw new HttpsError('invalid-argument', 'Titre et nom de l’artiste requis.');
      }
      await ref.set(
        {
          trackId: docId,
          title,
          artistId: isValidFirestoreDocId(data.artistId) ? data.artistId.trim() : 'artist-kongofy',
          artistName,
          albumTitle: sanitizeAdminText(data.albumTitle, 120) || 'Single Kongofy',
          genre,
          duration,
          status,
          explicit: data.explicit === true,
          createdBy: admin.uid,
          createdAt: existing.exists ? existing.data()?.createdAt ?? FieldValue.serverTimestamp() : FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      );
    } else {
      const title = sanitizeAdminText(data.title, 120);
      const host = sanitizeAdminText(data.host, 80);
      const episodeTitle = sanitizeAdminText(data.episodeTitle, 140) || title;
      const category = sanitizeAdminText(data.category, 60) || 'Culture & Studio';
      if (!title || !host) {
        throw new HttpsError('invalid-argument', 'Titre du podcast et animateur requis.');
      }
      await ref.set(
        {
          podcastId: docId,
          title,
          host,
          category,
          episodeTitle,
          duration,
          status,
          createdBy: admin.uid,
          createdAt: existing.exists ? existing.data()?.createdAt ?? FieldValue.serverTimestamp() : FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      );
    }

    await writeAdminAuditLog({
      actor: admin,
      action: existing.exists ? `UPDATE_${kind.toUpperCase()}` : `CREATE_${kind.toUpperCase()}`,
      targetType: kind,
      targetId: docId,
      summary: `${kind === 'podcast' ? 'Podcast' : 'Publication'} "${sanitizeAdminText(data.title, 80)}" (${status})`,
    });
    return { ok: true, docId };
  }

  if (operation === 'delete') {
    if (!isValidFirestoreDocId(data.docId)) {
      throw new HttpsError('invalid-argument', 'Identifiant invalide.');
    }
    const docId = data.docId.trim();
    await db.doc(`${collectionName}/${docId}`).delete();
    await writeAdminAuditLog({
      actor: admin,
      action: `DELETE_${kind.toUpperCase()}`,
      targetType: kind,
      targetId: docId,
      summary: `Suppression ${kind} ${docId}`,
    });
    return { ok: true };
  }

  throw new HttpsError('invalid-argument', 'Opération publication non reconnue.');
});

export const adminManageBadges = onCall(async (request) => {
  const admin = await verifyAdminCaller(request, 'badges');
  const data = (request.data ?? {}) as {
    operation?: unknown;
    requestId?: unknown;
    targetUid?: unknown;
    targetName?: unknown;
    accountType?: unknown;
    status?: unknown;
    reviewNote?: unknown;
  };
  const operation = typeof data.operation === 'string' ? data.operation : 'list';

  if (operation === 'list') {
    const snap = await db.collection('badgeVerifications').orderBy('updatedAt', 'desc').limit(100).get();
    return { ok: true, items: snap.docs.map((d) => d.data()) };
  }

  if (operation === 'review' || operation === 'create_or_update') {
    if (!isValidFirestoreDocId(data.targetUid)) {
      throw new HttpsError('invalid-argument', 'UID cible invalide.');
    }
    const targetUid = data.targetUid.trim();
    const requestId = isValidFirestoreDocId(data.requestId)
      ? data.requestId.trim()
      : `bdg_${targetUid}`;
    const allowedStatus = new Set(['pending', 'verified', 'rejected']);
    const status = typeof data.status === 'string' && allowedStatus.has(data.status)
      ? data.status
      : 'verified';
    const allowedTypes = new Set(['artist', 'creator', 'business']);
    const accountType = typeof data.accountType === 'string' && allowedTypes.has(data.accountType)
      ? data.accountType
      : 'artist';
    const targetName = sanitizeAdminText(data.targetName, 80) || targetUid;
    const reviewNote = sanitizeAdminText(data.reviewNote, 300) || 'Revue badge Kongofy Admin';

    const ref = db.doc(`badgeVerifications/${requestId}`);
    const existing = await ref.get();
    await ref.set(
      {
        requestId,
        targetUid,
        targetName,
        accountType,
        status,
        reviewNote,
        reviewedBy: admin.uid,
        createdAt: existing.exists ? existing.data()?.createdAt ?? FieldValue.serverTimestamp() : FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );

    await writeAdminAuditLog({
      actor: admin,
      action: `BADGE_${status.toUpperCase()}`,
      targetType: 'badge',
      targetId: targetUid,
      summary: `Badge ${accountType} pour ${targetName} -> ${status} (${reviewNote})`,
    });
    return { ok: true, requestId };
  }

  throw new HttpsError('invalid-argument', 'Opération badge inconnue.');
});

export const adminListFinanceAndReviewPayout = onCall(async (request) => {
  const data = (request.data ?? {}) as {
    operation?: unknown;
    requestId?: unknown;
    status?: unknown;
    reviewNote?: unknown;
  };
  const operation = typeof data.operation === 'string' ? data.operation : 'list';
  const admin = await verifyAdminCaller(request, operation === 'review_payout' ? 'payouts' : 'payments');

  if (operation === 'list') {
    const [paymentsSnap, payoutsSnap] = await Promise.all([
      db.collectionGroup('payments').limit(150).get(),
      db.collection('payoutRequests').orderBy('createdAt', 'desc').limit(150).get(),
    ]);
    return {
      ok: true,
      payments: paymentsSnap.docs.map((d) => d.data()),
      payouts: payoutsSnap.docs.map((d) => d.data()),
    };
  }

  if (operation === 'review_payout') {
    if (!isValidFirestoreDocId(data.requestId)) {
      throw new HttpsError('invalid-argument', 'Identifiant de retrait invalide.');
    }
    const requestId = data.requestId.trim();
    const allowedStatuses = new Set(['pending', 'under_review', 'approved', 'rejected']);
    const nextStatus = typeof data.status === 'string' ? data.status : '';
    if (!allowedStatuses.has(nextStatus)) {
      throw new HttpsError('invalid-argument', 'Statut de retrait invalide.');
    }
    const reviewNote = sanitizeAdminText(data.reviewNote, 300) || 'Vérification manuelle Kongofy Finance';
    const ref = db.doc(`payoutRequests/${requestId}`);
    const snap = await ref.get();
    if (!snap.exists) {
      throw new HttpsError('not-found', 'Demande de retrait introuvable.');
    }

    await ref.update({
      status: nextStatus,
      reviewNote,
      reviewedBy: admin.uid,
      updatedAt: FieldValue.serverTimestamp(),
    });

    await writeAdminAuditLog({
      actor: admin,
      action: `PAYOUT_${nextStatus.toUpperCase()}`,
      targetType: 'payout',
      targetId: requestId,
      summary: `Statut retrait -> ${nextStatus} (${reviewNote})`,
    });
    return { ok: true };
  }

  throw new HttpsError('invalid-argument', 'Opération finance inconnue.');
});

export const adminListAndReviewReports = onCall(async (request) => {
  const admin = await verifyAdminCaller(request, 'reports');
  const data = (request.data ?? {}) as {
    operation?: unknown;
    reportId?: unknown;
    ownerId?: unknown;
    category?: unknown;
    status?: unknown;
    resolutionNote?: unknown;
  };
  const operation = typeof data.operation === 'string' ? data.operation : 'list';

  if (operation === 'list') {
    const [reportsSnap, reviewsSnap] = await Promise.all([
      db.collectionGroup('supportReports').limit(150).get(),
      db.collection('adminReportReviews').limit(150).get(),
    ]);
    const reviewMap = new Map<string, Record<string, unknown>>();
    for (const r of reviewsSnap.docs) {
      reviewMap.set(r.id, r.data() as Record<string, unknown>);
    }
    const reports = reportsSnap.docs.map((d) => {
      const review = reviewMap.get(d.id);
      return {
        reportId: d.id,
        ...d.data(),
        reviewStatus: review?.status ?? 'open',
        resolutionNote: review?.resolutionNote ?? '',
        reviewedBy: review?.reviewedBy ?? '',
      };
    });
    return { ok: true, reports };
  }

  if (operation === 'review') {
    if (!isValidFirestoreDocId(data.reportId) || !isValidFirestoreDocId(data.ownerId)) {
      throw new HttpsError('invalid-argument', 'Identifiant signalement invalide.');
    }
    const reportId = data.reportId.trim();
    const ownerId = data.ownerId.trim();
    const allowedStatus = new Set(['open', 'investigating', 'resolved', 'dismissed']);
    const status = typeof data.status === 'string' && allowedStatus.has(data.status)
      ? data.status
      : 'resolved';
    const category = sanitizeAdminText(data.category, 40) || 'other';
    const resolutionNote = sanitizeAdminText(data.resolutionNote, 400) || 'Traité par modération Kongofy';

    await db.doc(`adminReportReviews/${reportId}`).set(
      {
        reportId,
        ownerId,
        category,
        status,
        resolutionNote,
        reviewedBy: admin.uid,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );

    await writeAdminAuditLog({
      actor: admin,
      action: `REPORT_${status.toUpperCase()}`,
      targetType: 'report',
      targetId: reportId,
      summary: `Signalement ${reportId} (${category}) -> ${status}: ${resolutionNote}`,
    });
    return { ok: true };
  }

  throw new HttpsError('invalid-argument', 'Opération signalement inconnue.');
});

export const adminDispatchNotificationBatch = onCall(async (request) => {
  const admin = await verifyAdminCaller(request, 'notifications');
  const data = (request.data ?? {}) as {
    targetUid?: unknown;
    broadcastAll?: unknown;
    category?: unknown;
    subType?: unknown;
    title?: unknown;
    body?: unknown;
    deepLinkScreen?: unknown;
    deepLinkTargetId?: unknown;
  };

  const allowedCategories = new Set(['music', 'social', 'podcast', 'kongofy']);
  const category = typeof data.category === 'string' && allowedCategories.has(data.category)
    ? data.category
    : 'kongofy';
  const clean = sanitizePushPayload(data);
  const subType = sanitizeAdminText(data.subType, 40) || 'official_announcement';

  let targetUids: string[] = [];
  if (data.broadcastAll === true) {
    const usersSnap = await db.collection('users').limit(150).get();
    targetUids = usersSnap.docs.map((d) => d.id);
  } else if (isValidFirestoreDocId(data.targetUid)) {
    targetUids = [data.targetUid.trim()];
  } else {
    throw new HttpsError('invalid-argument', 'Précisez un UID cible valide ou activez la diffusion globale.');
  }

  const batch = db.batch();
  const baseId = `adm_${Date.now().toString(36)}`;
  let sentCount = 0;
  for (const uid of targetUids.slice(0, 150)) {
    const notificationId = `${baseId}_${sentCount}`.slice(0, 128);
    batch.set(db.doc(`users/${uid}/notifications/${notificationId}`), {
      ownerId: uid,
      notificationId,
      category,
      subType,
      title: clean.title,
      body: clean.body,
      read: false,
      deepLinkScreen: clean.deepLinkScreen,
      ...(clean.deepLinkTargetId ? { deepLinkTargetId: clean.deepLinkTargetId } : {}),
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    sentCount += 1;
  }

  if (sentCount > 0) {
    await batch.commit();
  }

  await writeAdminAuditLog({
    actor: admin,
    action: 'DISPATCH_NOTIFICATION',
    targetType: 'notification',
    targetId: data.broadcastAll === true ? 'all_users' : targetUids[0] || 'none',
    summary: `Notification (${category}/${subType}) envoyée à ${sentCount} compte(s) : ${clean.title}`,
  });

  return { ok: true, sentCount };
});

export const adminManageAdminAccount = onCall(async (request) => {
  const actor = await verifyAdminCaller(request, 'manage_admins');
  const data = (request.data ?? {}) as {
    operation?: unknown;
    email?: unknown;
    targetUid?: unknown;
    role?: unknown;
    active?: unknown;
  };
  const operation = typeof data.operation === 'string' ? data.operation : 'list';

  if (operation === 'list') {
    const snap = await db.collection('adminAccounts').orderBy('updatedAt', 'desc').limit(100).get();
    return { ok: true, admins: snap.docs.map((d) => d.data()) };
  }

  if (operation === 'assign') {
    const emailInput = typeof data.email === 'string' ? data.email.trim() : '';
    const uidInput = isValidFirestoreDocId(data.targetUid) ? data.targetUid.trim() : '';
    const targetUser = uidInput
      ? await adminAuth.getUser(uidInput).catch(() => null)
      : emailInput
        ? await adminAuth.getUserByEmail(emailInput).catch(() => null)
        : null;

    if (!targetUser) {
      throw new HttpsError('not-found', 'Aucun compte Firebase trouvé pour cet e-mail ou UID.');
    }
    if (!targetUser.emailVerified) {
      throw new HttpsError(
        'failed-precondition',
        'Le compte cible doit avoir une adresse e-mail vérifiée avant de recevoir un rôle administrateur.',
      );
    }

    const nextActive = data.active !== false;
    const roleCheck = canAssignAdminRole({
      actorUid: actor.uid,
      actorRole: actor.role,
      targetUid: targetUser.uid,
      nextActive,
      nextRole: data.role,
    });
    if (!roleCheck.ok) {
      throw new HttpsError('permission-denied', `Modification refusée (${roleCheck.reason}).`);
    }

    const existingClaims = (targetUser.customClaims ?? {}) as Record<string, unknown>;
    await adminAuth.setCustomUserClaims(targetUser.uid, {
      ...existingClaims,
      kongofyAdmin: nextActive,
      adminRole: nextActive ? roleCheck.role : null,
    });
    await adminAuth.revokeRefreshTokens(targetUser.uid);

    await db.doc(`adminAccounts/${targetUser.uid}`).set(
      {
        uid: targetUser.uid,
        email: (targetUser.email || emailInput).slice(0, 160),
        displayName: (targetUser.displayName || targetUser.email || 'Admin Kongofy').slice(0, 80),
        role: roleCheck.role,
        active: nextActive,
        grantedBy: actor.uid,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );

    await writeAdminAuditLog({
      actor,
      action: nextActive ? 'GRANT_OR_UPDATE_ADMIN' : 'REVOKE_ADMIN',
      targetType: 'admin',
      targetId: targetUser.uid,
      summary: `${targetUser.email || targetUser.uid} -> role=${roleCheck.role}, active=${nextActive}`,
    });

    return { ok: true, targetUid: targetUser.uid };
  }

  throw new HttpsError('invalid-argument', 'Opération admin inconnue.');
});

export const adminUpdatePlatformSettings = onCall(async (request) => {
  const admin = await verifyAdminCaller(request, 'settings');
  const data = (request.data ?? {}) as {
    maintenanceMode?: unknown;
    allowNewRegistrations?: unknown;
    allowArtistBadgeRequests?: unknown;
    minPayoutCentsUsd?: unknown;
  };

  const minPayoutCentsUsd =
    typeof data.minPayoutCentsUsd === 'number' &&
    Number.isFinite(data.minPayoutCentsUsd) &&
    data.minPayoutCentsUsd >= 500 &&
    data.minPayoutCentsUsd <= 500000
      ? Math.floor(data.minPayoutCentsUsd)
      : 2000;

  const payload = {
    settingId: 'global',
    maintenanceMode: data.maintenanceMode === true,
    allowNewRegistrations: data.allowNewRegistrations !== false,
    allowArtistBadgeRequests: data.allowArtistBadgeRequests !== false,
    minPayoutCentsUsd,
    updatedBy: admin.uid,
    updatedAt: FieldValue.serverTimestamp(),
  };

  await db.doc('adminSettings/global').set(payload, { merge: true });
  await writeAdminAuditLog({
    actor: admin,
    action: 'UPDATE_PLATFORM_SETTINGS',
    targetType: 'settings',
    targetId: 'global',
    summary: `Maintenance=${payload.maintenanceMode}, Inscriptions=${payload.allowNewRegistrations}, Seuil retrait=$${(minPayoutCentsUsd / 100).toFixed(2)}`,
  });

  return { ok: true, settings: payload };
});

export const adminListAuditLogs = onCall(async (request) => {
  await verifyAdminCaller(request, 'settings');
  const snap = await db.collection('adminAuditLogs').orderBy('createdAt', 'desc').limit(100).get();
  return { ok: true, logs: snap.docs.map((d) => d.data()) };
});


