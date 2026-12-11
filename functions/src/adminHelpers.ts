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

export const ADMIN_ROLE_PERMISSIONS: Record<KongofyAdminRole, readonly AdminPermission[]> = {
  super_admin: [
    'overview',
    'users',
    'artists',
    'releases',
    'podcasts',
    'premium',
    'payments',
    'payouts',
    'badges',
    'notifications',
    'reports',
    'settings',
    'manage_admins',
  ],
  admin: [
    'overview',
    'users',
    'artists',
    'releases',
    'podcasts',
    'premium',
    'payments',
    'payouts',
    'badges',
    'notifications',
    'reports',
    'settings',
  ],
  moderator: ['overview', 'users', 'badges', 'reports', 'notifications'],
  finance: ['overview', 'premium', 'payments', 'payouts'],
  content: ['overview', 'artists', 'releases', 'podcasts', 'badges', 'notifications'],
};

const VALID_ROLES = new Set<string>(['super_admin', 'admin', 'moderator', 'finance', 'content']);

export function isValidAdminRole(value: unknown): value is KongofyAdminRole {
  return typeof value === 'string' && VALID_ROLES.has(value);
}

export function getPermissionsForRole(role: KongofyAdminRole): AdminPermission[] {
  return [...ADMIN_ROLE_PERMISSIONS[role]];
}

export function hasAdminPermission(
  role: KongofyAdminRole,
  permission: AdminPermission,
): boolean {
  return ADMIN_ROLE_PERMISSIONS[role].includes(permission);
}

export interface AdminClaimEvaluationInput {
  uid?: string;
  emailVerified?: boolean;
  disabled?: boolean;
  tokenClaims?: Record<string, unknown>;
  userRecordClaims?: Record<string, unknown>;
  adminDocActive?: boolean;
  adminDocRole?: unknown;
  tokenAuthTimeSeconds?: number;
  tokensValidAfterTimeMs?: number;
}

export function evaluateAdminAuthorization(
  input: AdminClaimEvaluationInput,
): { ok: true; role: KongofyAdminRole; uid: string } | { ok: false; reason: string } {
  const uid = typeof input.uid === 'string' ? input.uid.trim() : '';
  if (!uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) {
    return { ok: false, reason: 'INVALID_ADMIN_UID' };
  }
  if (input.emailVerified !== true) {
    return { ok: false, reason: 'EMAIL_NOT_VERIFIED' };
  }
  if (input.disabled === true) {
    return { ok: false, reason: 'ACCOUNT_DISABLED' };
  }
  if (input.tokenClaims?.kongofyAdmin !== true) {
    return { ok: false, reason: 'MISSING_TOKEN_ADMIN_CLAIM' };
  }
  if (input.userRecordClaims?.kongofyAdmin !== true) {
    return { ok: false, reason: 'REVOKED_OR_MISSING_SERVER_CLAIM' };
  }
  if (
    typeof input.tokenAuthTimeSeconds === 'number' &&
    typeof input.tokensValidAfterTimeMs === 'number' &&
    input.tokensValidAfterTimeMs > 0 &&
    input.tokenAuthTimeSeconds * 1000 < input.tokensValidAfterTimeMs - 1000
  ) {
    return { ok: false, reason: 'TOKEN_REVOKED' };
  }
  if (input.adminDocActive !== true) {
    return { ok: false, reason: 'ADMIN_RECORD_INACTIVE_OR_MISSING' };
  }

  const serverRole = isValidAdminRole(input.userRecordClaims?.adminRole)
    ? input.userRecordClaims.adminRole
    : isValidAdminRole(input.adminDocRole)
      ? input.adminDocRole
      : null;

  if (!serverRole) {
    return { ok: false, reason: 'INVALID_ADMIN_ROLE' };
  }

  return { ok: true, role: serverRole, uid };
}

export function canAssignAdminRole(params: {
  actorUid: string;
  actorRole: KongofyAdminRole;
  targetUid: string;
  nextActive: boolean;
  nextRole: unknown;
}): { ok: true; role: KongofyAdminRole } | { ok: false; reason: string } {
  if (params.actorRole !== 'super_admin') {
    return { ok: false, reason: 'ONLY_SUPER_ADMIN_MAY_MANAGE_ROLES' };
  }
  if (!params.targetUid || !/^[a-zA-Z0-9_-]{1,128}$/.test(params.targetUid)) {
    return { ok: false, reason: 'INVALID_TARGET_UID' };
  }
  if (params.actorUid === params.targetUid && (!params.nextActive || params.nextRole !== 'super_admin')) {
    return { ok: false, reason: 'CANNOT_SELF_DEMOTE_OR_REVOKE' };
  }
  if (!isValidAdminRole(params.nextRole)) {
    return { ok: false, reason: 'INVALID_NEXT_ROLE' };
  }
  return { ok: true, role: params.nextRole };
}

export function sanitizeAdminText(input: unknown, maxLength: number): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLength);
}

export function isValidFirestoreDocId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id.trim());
}
