import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Bell,
  CheckCircle2,
  CreditCard,
  Disc3,
  FileWarning,
  Headphones,
  LayoutDashboard,
  LogOut,
  Menu,
  Mic2,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { signOut } from 'firebase/auth';
import {
  AdminSectionId,
  ArtistsAndCatalogPanel,
  FinanceAndPayoutsPanel,
  NotificationsAdminPanel,
  OverviewPanel,
  ReportsModerationPanel,
  SettingsAndLogsPanel,
  UsersAndPremiumPanel,
} from '../../components/admin/AdminSectionPanels';
import { OFFICIAL_LOGO_URL } from '../../data/kongoCatalog';
import { auth } from '../../firebase/config';
import {
  AdminAccountRecord,
  AdminAuditLogItem,
  AdminBadgeItem,
  AdminCatalogPodcastItem,
  AdminCatalogTrackItem,
  AdminOverviewStats,
  AdminPaymentLedgerItem,
  AdminPayoutItem,
  AdminPlatformSettingsData,
  AdminSupportReportItem,
  AdminUserRow,
  VerifiedAdminSession,
  adminService,
} from '../../services/adminService';
import type { AdminRoutePath } from '../../utils/adminRoutes';

export type { AdminRoutePath };

interface AdminDashboardScreenProps {
  session: VerifiedAdminSession;
  currentPath: AdminRoutePath;
  onNavigatePath: (path: AdminRoutePath) => void;
  onBackToApp: () => void;
}

const ROUTE_DEFAULT_SECTION: Record<Exclude<AdminRoutePath, '/admin/auth'>, AdminSectionId> = {
  '/admin': 'overview',
  '/admin/users': 'users',
  '/admin/artists': 'artists',
  '/admin/payments': 'payments',
  '/admin/settings': 'settings',
};

const SECTION_ROUTE_MAP: Record<AdminSectionId, Exclude<AdminRoutePath, '/admin/auth'>> = {
  overview: '/admin',
  users: '/admin/users',
  premium: '/admin/users',
  notifications: '/admin/users',
  reports: '/admin/users',
  artists: '/admin/artists',
  releases: '/admin/artists',
  podcasts: '/admin/artists',
  badges: '/admin/artists',
  payments: '/admin/payments',
  payouts: '/admin/payments',
  settings: '/admin/settings',
};

export const AdminDashboardScreen: React.FC<AdminDashboardScreenProps> = ({
  session,
  currentPath,
  onNavigatePath,
  onBackToApp,
}) => {
  const [activeSection, setActiveSection] = useState<AdminSectionId>(
    currentPath === '/admin/auth' ? 'overview' : ROUTE_DEFAULT_SECTION[currentPath],
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [loadingData, setLoadingData] = useState(false);
  const [feedback, setFeedback] = useState<{ msg: string; isError: boolean } | null>(null);

  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [settings, setSettings] = useState<AdminPlatformSettingsData | null>(null);
  const [recentLogs, setRecentLogs] = useState<AdminAuditLogItem[]>([]);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [tracks, setTracks] = useState<AdminCatalogTrackItem[]>([]);
  const [podcasts, setPodcasts] = useState<AdminCatalogPodcastItem[]>([]);
  const [badges, setBadges] = useState<AdminBadgeItem[]>([]);
  const [payments, setPayments] = useState<AdminPaymentLedgerItem[]>([]);
  const [payouts, setPayouts] = useState<AdminPayoutItem[]>([]);
  const [reports, setReports] = useState<AdminSupportReportItem[]>([]);
  const [admins, setAdmins] = useState<AdminAccountRecord[]>([]);
  const [fullLogs, setFullLogs] = useState<AdminAuditLogItem[]>([]);

  useEffect(() => {
    if (currentPath !== '/admin/auth') {
      const mapped = ROUTE_DEFAULT_SECTION[currentPath];
      setActiveSection((prev) => (SECTION_ROUTE_MAP[prev] === currentPath ? prev : mapped));
    }
  }, [currentPath]);

  const notify = useCallback((msg: string, isError = false) => {
    setFeedback({ msg, isError });
  }, []);

  const loadSectionData = useCallback(
    async (sec: AdminSectionId) => {
      setLoadingData(true);
      try {
        if (sec === 'overview') {
          const ov = await adminService.getDashboardOverview();
          setStats(ov.stats);
          setSettings(ov.settings);
          setRecentLogs(ov.recentAuditLogs || []);
        } else if (sec === 'users' || sec === 'premium') {
          const res = await adminService.listUsers({ limitCount: 150 });
          setUsers(res.users || []);
        } else if (sec === 'artists') {
          const res = await adminService.listUsers({ limitCount: 150 });
          setUsers(res.users || []);
        } else if (sec === 'releases') {
          const res = await adminService.managePublications({ kind: 'track', operation: 'list' });
          setTracks((res.items as AdminCatalogTrackItem[]) || []);
        } else if (sec === 'podcasts') {
          const res = await adminService.managePublications({ kind: 'podcast', operation: 'list' });
          setPodcasts((res.items as AdminCatalogPodcastItem[]) || []);
        } else if (sec === 'badges') {
          const res = await adminService.manageBadges({ operation: 'list' });
          setBadges(res.items || []);
        } else if (sec === 'payments' || sec === 'payouts') {
          const res = await adminService.manageFinance({ operation: 'list' });
          setPayments(res.payments || []);
          setPayouts(res.payouts || []);
        } else if (sec === 'reports') {
          const res = await adminService.manageReports({ operation: 'list' });
          setReports(res.reports || []);
        } else if (sec === 'settings') {
          const [ov, logsRes, adminsRes] = await Promise.all([
            adminService.getDashboardOverview(),
            adminService.listAuditLogs(),
            session.role === 'super_admin'
              ? adminService.manageAdmins({ operation: 'list' })
              : Promise.resolve({ ok: true, admins: [] }),
          ]);
          setSettings(ov.settings);
          setFullLogs(logsRes.logs || []);
          setAdmins(adminsRes.admins || []);
        }
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Erreur de chargement serveur.', true);
      } finally {
        setLoadingData(false);
      }
    },
    [notify, session.role],
  );

  useEffect(() => {
    void loadSectionData(activeSection);
  }, [activeSection, loadSectionData]);

  const navigateSection = (sec: AdminSectionId) => {
    setActiveSection(sec);
    setMobileMenuOpen(false);
    const targetPath = SECTION_ROUTE_MAP[sec];
    if (targetPath !== currentPath) {
      onNavigatePath(targetPath);
    }
  };

  const navGroups: {
    group: string;
    items: { id: AdminSectionId; label: string; icon: React.ReactNode }[];
  }[] = [
    {
      group: 'Pilotage',
      items: [
        { id: 'overview', label: 'Vue générale & stats', icon: <LayoutDashboard className="w-4 h-4" /> },
      ],
    },
    {
      group: 'Communauté & Abonnés',
      items: [
        { id: 'users', label: 'Utilisateurs', icon: <Users className="w-4 h-4" /> },
        { id: 'premium', label: 'Abonnements Premium', icon: <Sparkles className="w-4 h-4" /> },
        { id: 'notifications', label: 'Notifications', icon: <Bell className="w-4 h-4" /> },
        { id: 'reports', label: 'Signalements', icon: <FileWarning className="w-4 h-4" /> },
      ],
    },
    {
      group: 'Catalogue & Créateurs',
      items: [
        { id: 'artists', label: 'Artistes & Créateurs', icon: <Mic2 className="w-4 h-4" /> },
        { id: 'releases', label: 'Publications musicales', icon: <Disc3 className="w-4 h-4" /> },
        { id: 'podcasts', label: 'Podcasts', icon: <Headphones className="w-4 h-4" /> },
        { id: 'badges', label: 'Vérification badges', icon: <BadgeCheck className="w-4 h-4" /> },
      ],
    },
    {
      group: 'Finance & Gouvernance',
      items: [
        { id: 'payments', label: 'Paiements & Portefeuilles', icon: <CreditCard className="w-4 h-4" /> },
        { id: 'payouts', label: 'Demandes de retrait', icon: <Wallet className="w-4 h-4" /> },
        { id: 'settings', label: 'Paramètres & Journaux', icon: <Settings className="w-4 h-4" /> },
      ],
    },
  ];

  const mobileTabs: { path: Exclude<AdminRoutePath, '/admin/auth'>; label: string; icon: React.ReactNode }[] = [
    { path: '/admin', label: 'Aperçu', icon: <LayoutDashboard className="w-4 h-4" /> },
    { path: '/admin/users', label: 'Comptes', icon: <Users className="w-4 h-4" /> },
    { path: '/admin/artists', label: 'Catalogue', icon: <Mic2 className="w-4 h-4" /> },
    { path: '/admin/payments', label: 'Finance', icon: <Wallet className="w-4 h-4" /> },
    { path: '/admin/settings', label: 'Admin', icon: <Settings className="w-4 h-4" /> },
  ];

  const activeTitle =
    navGroups.flatMap((g) => g.items).find((i) => i.id === activeSection)?.label || 'Kongofy Admin';

  return (
    <div className="min-h-screen bg-[#050505] text-white flex flex-col desktop:flex-row">
      {/* DESKTOP SIDEBAR */}
      <aside className="hidden desktop:flex desktop:flex-col desktop:w-72 desktop:fixed desktop:inset-y-0 desktop:left-0 bg-[#0A0A0A] border-r border-white/[0.07] p-5 justify-between z-30">
        <div className="space-y-6 overflow-y-auto pr-1">
          <div className="flex items-center gap-3">
            <img src={OFFICIAL_LOGO_URL} alt="Kongofy Music" className="w-10 h-10 object-contain" />
            <div className="min-w-0">
              <span className="block text-sm font-bold font-display text-white">KONGOFY ADMIN</span>
              <span className="block text-[11px] font-semibold text-[#00E640] truncate">
                {session.role}
              </span>
            </div>
          </div>

          <div className="space-y-5">
            {navGroups.map((group) => (
              <div key={group.group} className="space-y-1">
                <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  {group.group}
                </p>
                {group.items.map((item) => {
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateSection(item.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#00E640] text-[#050505]'
                          : 'text-zinc-300 hover:bg-[#151515] hover:text-white'
                      }`}
                    >
                      {item.icon}
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-white/[0.06] space-y-2">
          <p className="text-[11px] text-zinc-400 truncate px-1">{session.email}</p>
          <button
            type="button"
            onClick={onBackToApp}
            className="w-full py-2 px-3 rounded-xl bg-[#151515] hover:bg-[#1E1E1E] text-xs font-semibold text-zinc-200 inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            App Kongofy Music
          </button>
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="w-full py-2 px-3 rounded-xl bg-red-500/12 hover:bg-red-500/20 text-xs font-semibold text-red-300 inline-flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Déconnexion admin
          </button>
        </div>
      </aside>

      {/* MOBILE / TABLET TOP HEADER */}
      <header className="desktop:hidden sticky top-0 z-30 bg-[#080808]/95 backdrop-blur-xl border-b border-white/[0.07] px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="p-2 rounded-xl bg-[#151515] text-white cursor-pointer"
            aria-label="Menu Admin"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <img src={OFFICIAL_LOGO_URL} alt="Kongofy" className="w-8 h-8 object-contain shrink-0" />
          <div className="min-w-0">
            <span className="block text-xs font-bold text-white truncate">KONGOFY ADMIN</span>
            <span className="block text-[10px] text-[#00E640] truncate">{session.role}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void signOut(auth)}
          className="px-3 py-2 rounded-xl bg-red-500/15 text-red-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Quitter
        </button>
      </header>

      {/* MOBILE DRAWER */}
      {mobileMenuOpen && (
        <div className="desktop:hidden fixed inset-0 z-40 bg-black/80 backdrop-blur-md flex">
          <div className="w-72 max-w-[85vw] bg-[#0A0A0A] border-r border-white/[0.08] p-5 overflow-y-auto space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold font-display text-white">Sections Admin</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-xl bg-[#161616] text-zinc-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {navGroups.map((g) => (
              <div key={g.group} className="space-y-1">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  {g.group}
                </p>
                {g.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateSection(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                      activeSection === item.id
                        ? 'bg-[#00E640] text-[#050505]'
                        : 'text-zinc-300 hover:bg-[#151515]'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            ))}
            <button
              type="button"
              onClick={onBackToApp}
              className="w-full py-2.5 px-3 rounded-xl bg-[#181818] text-xs font-semibold text-white inline-flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Retour à Kongofy Music
            </button>
          </div>
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* MAIN CONTENT */}
      <main className="flex-1 min-w-0 desktop:pl-72 pb-24 desktop:pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 desktop:px-10 py-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-semibold text-[#00E640]">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Route : {currentPath}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold font-display text-white mt-0.5">
                {activeTitle}
              </h1>
            </div>

            <button
              type="button"
              onClick={() => void loadSectionData(activeSection)}
              className="min-h-[40px] px-4 rounded-xl bg-[#131313] hover:bg-[#1C1C1C] border border-white/[0.08] text-xs font-semibold text-zinc-200 inline-flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              Synchroniser
            </button>
          </div>

          {/* Sub-section pill tabs when inside /admin/users, /admin/artists, /admin/payments */}
          {SECTION_ROUTE_MAP[activeSection] !== '/admin' &&
            SECTION_ROUTE_MAP[activeSection] !== '/admin/settings' && (
              <div className="flex flex-wrap gap-2">
                {navGroups
                  .flatMap((g) => g.items)
                  .filter((i) => SECTION_ROUTE_MAP[i.id] === SECTION_ROUTE_MAP[activeSection])
                  .map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => navigateSection(tab.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                        activeSection === tab.id
                          ? 'bg-[#00E640] text-[#050505]'
                          : 'bg-[#121212] text-zinc-300 border border-white/[0.07] hover:text-white'
                      }`}
                    >
                      {tab.icon}
                      {tab.label}
                    </button>
                  ))}
              </div>
            )}

          {feedback && (
            <div
              role="status"
              className={`rounded-2xl p-3.5 text-xs flex items-center justify-between gap-3 border ${
                feedback.isError
                  ? 'bg-red-500/10 border-red-500/30 text-red-200'
                  : 'bg-[#00E640]/12 border-[#00E640]/30 text-emerald-200'
              }`}
            >
              <div className="flex items-center gap-2">
                {feedback.isError ? (
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-[#00E640] shrink-0" />
                )}
                <span>{feedback.msg}</span>
              </div>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {activeSection === 'overview' && (
            <OverviewPanel
              stats={stats}
              recentLogs={recentLogs}
              onNavigateSection={navigateSection}
            />
          )}
          {(activeSection === 'users' || activeSection === 'premium') && (
            <UsersAndPremiumPanel
              mode={activeSection}
              users={users}
              busy={loadingData}
              onRefresh={() => void loadSectionData(activeSection)}
              onNotify={notify}
            />
          )}
          {(activeSection === 'artists' ||
            activeSection === 'releases' ||
            activeSection === 'podcasts' ||
            activeSection === 'badges') && (
            <ArtistsAndCatalogPanel
              subSection={activeSection}
              users={users}
              tracks={tracks}
              podcasts={podcasts}
              badges={badges}
              onRefresh={() => void loadSectionData(activeSection)}
              onNotify={notify}
            />
          )}
          {(activeSection === 'payments' || activeSection === 'payouts') && (
            <FinanceAndPayoutsPanel
              mode={activeSection}
              payments={payments}
              payouts={payouts}
              onRefresh={() => void loadSectionData(activeSection)}
              onNotify={notify}
            />
          )}
          {activeSection === 'notifications' && <NotificationsAdminPanel onNotify={notify} />}
          {activeSection === 'reports' && (
            <ReportsModerationPanel
              reports={reports}
              onRefresh={() => void loadSectionData('reports')}
              onNotify={notify}
            />
          )}
          {activeSection === 'settings' && (
            <SettingsAndLogsPanel
              session={session}
              settings={settings}
              admins={admins}
              logs={fullLogs}
              onRefresh={() => void loadSectionData('settings')}
              onNotify={notify}
            />
          )}
        </div>
      </main>

      {/* MOBILE / ANDROID BOTTOM BAR */}
      <nav
        aria-label="Navigation mobile admin"
        className="desktop:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-[#070707]/95 backdrop-blur-xl border-t border-white/[0.08] grid grid-cols-5 items-center px-1"
      >
        {mobileTabs.map((tab) => {
          const active = SECTION_ROUTE_MAP[activeSection] === tab.path;
          return (
            <button
              key={tab.path}
              type="button"
              onClick={() => navigateSection(ROUTE_DEFAULT_SECTION[tab.path])}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-1 cursor-pointer ${
                active ? 'text-[#00E640]' : 'text-zinc-400'
              }`}
            >
              {tab.icon}
              <span className="text-[10px] font-medium truncate">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
