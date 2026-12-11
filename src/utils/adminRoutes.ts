export type AdminRoutePath =
  | '/admin'
  | '/admin/auth'
  | '/admin/users'
  | '/admin/artists'
  | '/admin/payments'
  | '/admin/settings';

const ADMIN_ROUTES = new Set<string>([
  '/admin',
  '/admin/auth',
  '/admin/users',
  '/admin/artists',
  '/admin/payments',
  '/admin/settings',
]);

export function isAdminRoutePath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

export function normalizeAdminPath(pathname: string): AdminRoutePath {
  const clean = pathname.replace(/\/+$/, '') || '/admin';
  if (ADMIN_ROUTES.has(clean)) {
    return clean as AdminRoutePath;
  }
  return '/admin';
}
