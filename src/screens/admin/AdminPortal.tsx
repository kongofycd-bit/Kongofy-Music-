import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { OFFICIAL_LOGO_URL } from '../../data/kongoCatalog';
import { auth } from '../../firebase/config';
import { VerifiedAdminSession, adminService } from '../../services/adminService';
import { normalizeAdminPath } from '../../utils/adminRoutes';
import { AdminAuthScreen } from './AdminAuthScreen';
import { AdminDashboardScreen } from './AdminDashboardScreen';

export { normalizeAdminPath };

interface AdminPortalProps {
  pathname: string;
  onNavigateUrl: (path: string) => void;
}

export const AdminPortal: React.FC<AdminPortalProps> = ({ pathname, onNavigateUrl }) => {
  const routePath = normalizeAdminPath(pathname);

  const [authInitialized, setAuthInitialized] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [session, setSession] = useState<VerifiedAdminSession | null>(null);
  const [rejectionMessage, setRejectionMessage] = useState<string | null>(null);

  const runServerVerification = useCallback(async (user: User | null) => {
    if (!user) {
      setSession(null);
      setRejectionMessage(null);
      setVerifying(false);
      return;
    }

    setVerifying(true);
    setRejectionMessage(null);
    const res = await adminService.verifyCurrentAdmin(user);
    if (res.ok) {
      setSession(res.session);
      setRejectionMessage(null);
    } else {
      setSession(null);
      setRejectionMessage(res.message);
    }
    setVerifying(false);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthInitialized(true);
      void runServerVerification(user);
    });
    return () => unsub();
  }, [runServerVerification]);

  useEffect(() => {
    if (!authInitialized || verifying) return;
    if (!session && routePath !== '/admin/auth') {
      onNavigateUrl('/admin/auth');
    } else if (session && routePath === '/admin/auth') {
      onNavigateUrl('/admin');
    }
  }, [authInitialized, verifying, session, routePath, onNavigateUrl]);

  if (!authInitialized) {
    return (
      <div className="min-h-screen bg-[#050505] flex flex-col items-center justify-center gap-4">
        <img
          src={OFFICIAL_LOGO_URL}
          alt="Kongofy Admin"
          className="w-16 h-16 object-contain animate-pulse"
        />
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <Loader2 className="w-4 h-4 animate-spin text-[#00E640]" />
          <span>Initialisation sécurisée Kongofy Admin…</span>
        </div>
      </div>
    );
  }

  // Default deny: ONLY verified server Custom Claims + active /adminAccounts session may enter
  if (!session) {
    return (
      <AdminAuthScreen
        currentUser={firebaseUser}
        verifying={verifying}
        rejectionMessage={rejectionMessage}
        onRetryVerification={() => void runServerVerification(firebaseUser)}
        onBackToApp={() => onNavigateUrl('/')}
      />
    );
  }

  return (
    <AdminDashboardScreen
      session={session}
      currentPath={routePath === '/admin/auth' ? '/admin' : routePath}
      onNavigatePath={(next) => onNavigateUrl(next)}
      onBackToApp={() => onNavigateUrl('/')}
    />
  );
};
