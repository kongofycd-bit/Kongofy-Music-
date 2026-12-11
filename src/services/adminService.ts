import { User } from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase/config';

export type KongofyAdminRole = 'super_admin' | 'admin' | 'moderator' | 'finance' | 'content';

export type AdminPermission =
  | 'overview'
  | 'users'
  | 'artists'
  | 'releases'
  | 'podcasts'
  | 'premium'
  | 'payments'
  | 'payouts'
  | 'badges'
  | 'notifications'
  | 'reports'
  | 'settings'
  | 'manage_admins';

export interface VerifiedAdminSession {
  uid: string;
  email: string;
  displayName: string;
  role: KongofyAdminRole;
  permissions: AdminPermission[];
  verifiedAtMs: number;
}

export interface AdminOverviewStats {
  totalUsers: number;
  premiumUsers: number;
  artistsAndCreators: number;
  firestoreTracks: number;
  firestorePodcasts: number;
  pendingPayouts: number;
  pendingBadges: number;
  totalReports: number;
  totalPayments: number;
  totalRevenueCentsUsd: number;
  activeAdmins: number;
}

export interface AdminPlatformSettingsData {
  settingId: string;
  maintenanceMode: boolean;
  allowNewRegistrations: boolean;
  allowArtistBadgeRequests: boolean;
  minPayoutCentsUsd: number;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface AdminAuditLogItem {
  logId: string;
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt?: unknown;
}

export interface AdminUserRow {
  uid: string;
  displayName: string;
  username: string;
  email: string;
  accountType: 'listener' | 'artist' | 'creator' | 'business';
  isPremium: boolean;
  premiumPlan: 'free' | 'solo' | 'duo' | 'family' | 'studio';
  paymentMethod: string;
  language: string;
  disabled: boolean;
  createdAt?: unknown;
}

export interface AdminCatalogTrackItem {
  trackId: string;
  title: string;
  artistId: string;
  artistName: string;
  albumTitle?: string;
  genre: string;
  duration: number;
  status: 'draft' | 'published' | 'hidden';
  explicit?: boolean;
  createdBy?: string;
  updatedAt?: unknown;
}

export interface AdminCatalogPodcastItem {
  podcastId: string;
  title: string;
  host: string;
  category: string;
  episodeTitle: string;
  duration: number;
  status: 'draft' | 'published' | 'hidden';
  createdBy?: string;
  updatedAt?: unknown;
}

export interface AdminBadgeItem {
  requestId: string;
  targetUid: string;
  targetName: string;
  accountType: 'artist' | 'creator' | 'business';
  status: 'pending' | 'verified' | 'rejected';
  reviewNote?: string;
  reviewedBy?: string;
  updatedAt?: unknown;
}

export interface AdminPaymentLedgerItem {
  eventId: string;
  ownerId: string;
  plan: string;
  provider: string;
  amountCents: number;
  currency: string;
  status: string;
  verifiedAt?: unknown;
}

export interface AdminPayoutItem {
  requestId: string;
  ownerId: string;
  recipientName: string;
  channel: string;
  amountCents: number;
  currency: string;
  status: 'pending' | 'under_review' | 'approved' | 'rejected';
  reviewNote?: string;
  reviewedBy?: string;
  createdAt?: unknown;
}

export interface AdminSupportReportItem {
  reportId: string;
  ownerId: string;
  category: string;
  subject: string;
  message: string;
  createdAt?: unknown;
  reviewStatus: 'open' | 'investigating' | 'resolved' | 'dismissed';
  resolutionNote?: string;
  reviewedBy?: string;
}

export interface AdminAccountRecord {
  uid: string;
  email: string;
  displayName: string;
  role: KongofyAdminRole;
  active: boolean;
  grantedBy?: string;
  updatedAt?: unknown;
}

function callFn<TReq, TRes>(name: string) {
  const fn = httpsCallable<TReq, TRes>(functions, name);
  return async (payload?: TReq): Promise<TRes> => {
    const res = await fn((payload ?? {}) as TReq);
    return res.data;
  };
}

export const adminService = {
  async verifyCurrentAdmin(user: User): Promise<
    | { ok: true; session: VerifiedAdminSession }
    | { ok: false; code: 'EMAIL_UNVERIFIED' | 'NOT_ADMIN_CLAIM' | 'SERVER_DENIED'; message: string }
  > {
    await user.reload();
    const tokenResult = await user.getIdTokenResult(true);

    if (!user.emailVerified) {
      return {
        ok: false,
        code: 'EMAIL_UNVERIFIED',
        message: 'Adresse e-mail non vérifiée. L’accès administrateur requiert un compte vérifié.',
      };
    }

    if (tokenResult.claims.kongofyAdmin !== true) {
      return {
        ok: false,
        code: 'NOT_ADMIN_CLAIM',
        message:
          'Accès refusé : ce compte ne possède pas le Custom Claim administrateur (kongofyAdmin) attribué côté serveur.',
      };
    }

    try {
      const verifyFn = callFn<
        Record<string, never>,
        { ok: boolean; admin: Omit<VerifiedAdminSession, 'verifiedAtMs'>; verifiedAtMs: number }
      >('verifyAdminSession');
      const result = await verifyFn({});
      if (!result?.ok || !result.admin) {
        return {
          ok: false,
          code: 'SERVER_DENIED',
          message: 'Vérification serveur Firebase Admin SDK refusée.',
        };
      }
      return {
        ok: true,
        session: {
          ...result.admin,
          verifiedAtMs: result.verifiedAtMs,
        },
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur de vérification serveur.';
      return {
        ok: false,
        code: 'SERVER_DENIED',
        message: `Vérification serveur refusée par défaut (${msg}). Vérifiez que Cloud Functions est déployé et que votre compte est actif dans /adminAccounts.`,
      };
    }
  },

  getDashboardOverview: callFn<
    Record<string, never>,
    {
      ok: boolean;
      stats: AdminOverviewStats;
      settings: AdminPlatformSettingsData;
      recentAuditLogs: AdminAuditLogItem[];
    }
  >('getAdminDashboardOverview'),

  listUsers: callFn<{ limitCount?: number }, { ok: boolean; users: AdminUserRow[] }>(
    'adminListUsers',
  ),

  manageUser: callFn<
    {
      targetUid: string;
      operation: 'toggle_disabled' | 'set_account_type' | 'set_premium';
      disabled?: boolean;
      accountType?: AdminUserRow['accountType'];
      premiumPlan?: AdminUserRow['premiumPlan'];
      isPremium?: boolean;
      reason: string;
    },
    { ok: boolean }
  >('adminManageUser'),

  managePublications: callFn<
    {
      kind: 'track' | 'podcast';
      operation: 'list' | 'upsert' | 'delete';
      docId?: string;
      title?: string;
      artistId?: string;
      artistName?: string;
      albumTitle?: string;
      genre?: string;
      host?: string;
      category?: string;
      episodeTitle?: string;
      duration?: number;
      status?: 'draft' | 'published' | 'hidden';
      explicit?: boolean;
    },
    { ok: boolean; items?: (AdminCatalogTrackItem | AdminCatalogPodcastItem)[]; docId?: string }
  >('adminListAndManagePublications'),

  manageBadges: callFn<
    {
      operation: 'list' | 'review' | 'create_or_update';
      requestId?: string;
      targetUid?: string;
      targetName?: string;
      accountType?: 'artist' | 'creator' | 'business';
      status?: 'pending' | 'verified' | 'rejected';
      reviewNote?: string;
    },
    { ok: boolean; items?: AdminBadgeItem[]; requestId?: string }
  >('adminManageBadges'),

  manageFinance: callFn<
    {
      operation: 'list' | 'review_payout';
      requestId?: string;
      status?: 'pending' | 'under_review' | 'approved' | 'rejected';
      reviewNote?: string;
    },
    { ok: boolean; payments?: AdminPaymentLedgerItem[]; payouts?: AdminPayoutItem[] }
  >('adminListFinanceAndReviewPayout'),

  manageReports: callFn<
    {
      operation: 'list' | 'review';
      reportId?: string;
      ownerId?: string;
      category?: string;
      status?: 'open' | 'investigating' | 'resolved' | 'dismissed';
      resolutionNote?: string;
    },
    { ok: boolean; reports?: AdminSupportReportItem[] }
  >('adminListAndReviewReports'),

  dispatchNotification: callFn<
    {
      targetUid?: string;
      broadcastAll?: boolean;
      category: 'music' | 'social' | 'podcast' | 'kongofy';
      subType: string;
      title: string;
      body: string;
      deepLinkScreen?: string;
      deepLinkTargetId?: string;
    },
    { ok: boolean; sentCount: number }
  >('adminDispatchNotificationBatch'),

  manageAdmins: callFn<
    {
      operation: 'list' | 'assign';
      email?: string;
      targetUid?: string;
      role?: KongofyAdminRole;
      active?: boolean;
    },
    { ok: boolean; admins?: AdminAccountRecord[]; targetUid?: string }
  >('adminManageAdminAccount'),

  updateSettings: callFn<
    {
      maintenanceMode: boolean;
      allowNewRegistrations: boolean;
      allowArtistBadgeRequests: boolean;
      minPayoutCentsUsd: number;
    },
    { ok: boolean; settings: AdminPlatformSettingsData }
  >('adminUpdatePlatformSettings'),

  listAuditLogs: callFn<Record<string, never>, { ok: boolean; logs: AdminAuditLogItem[] }>(
    'adminListAuditLogs',
  ),
};
