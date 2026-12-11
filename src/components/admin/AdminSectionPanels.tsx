import React, { useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Bell,
  CheckCircle2,
  CreditCard,
  Disc3,
  FileWarning,
  Headphones,
  Loader2,
  Lock,
  Mic2,
  Plus,
  RefreshCw,
  Send,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import { ARTISTS, PODCAST_EPISODES, TRACKS } from '../../data/kongoCatalog';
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
  KongofyAdminRole,
  VerifiedAdminSession,
  adminService,
} from '../../services/adminService';

export type AdminSectionId =
  | 'overview'
  | 'users'
  | 'premium'
  | 'notifications'
  | 'reports'
  | 'artists'
  | 'releases'
  | 'podcasts'
  | 'badges'
  | 'payments'
  | 'payouts'
  | 'settings';

function formatTs(raw: unknown): string {
  if (!raw) return '—';
  if (typeof raw === 'string') {
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? raw : d.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
  }
  if (typeof raw === 'object' && raw !== null && 'toDate' in raw && typeof (raw as { toDate: () => Date }).toDate === 'function') {
    return (raw as { toDate: () => Date }).toDate().toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
  }
  if (typeof raw === 'object' && raw !== null && '_seconds' in raw) {
    return new Date(((raw as { _seconds: number })._seconds || 0) * 1000).toLocaleString('fr-FR', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  }
  if (typeof raw === 'object' && raw !== null && 'seconds' in raw) {
    return new Date(((raw as { seconds: number }).seconds || 0) * 1000).toLocaleString('fr-FR', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  }
  return '—';
}

export const OverviewPanel: React.FC<{
  stats: AdminOverviewStats | null;
  recentLogs: AdminAuditLogItem[];
  onNavigateSection: (sec: AdminSectionId) => void;
}> = ({ stats, recentLogs, onNavigateSection }) => {
  const cards = [
    {
      label: 'Utilisateurs inscrits',
      value: stats?.totalUsers ?? 0,
      sub: `${stats?.premiumUsers ?? 0} abonnés Premium`,
      icon: <Users className="w-5 h-5 text-[#00E640]" />,
      section: 'users' as AdminSectionId,
    },
    {
      label: 'Artistes & Créateurs',
      value: (stats?.artistsAndCreators ?? 0) + ARTISTS.length,
      sub: `${stats?.pendingBadges ?? 0} badge(s) en attente`,
      icon: <Mic2 className="w-5 h-5 text-[#00E640]" />,
      section: 'artists' as AdminSectionId,
    },
    {
      label: 'Publications & Podcasts',
      value: TRACKS.length + (stats?.firestoreTracks ?? 0) + PODCAST_EPISODES.length + (stats?.firestorePodcasts ?? 0),
      sub: `${stats?.firestoreTracks ?? 0} titres + ${stats?.firestorePodcasts ?? 0} podcasts Firestore`,
      icon: <Disc3 className="w-5 h-5 text-[#00E640]" />,
      section: 'releases' as AdminSectionId,
    },
    {
      label: 'Paiements & Retraits',
      value: `$${((stats?.totalRevenueCentsUsd ?? 0) / 100).toFixed(2)}`,
      sub: `${stats?.pendingPayouts ?? 0} retrait(s) en attente · ${stats?.totalPayments ?? 0} paiements`,
      icon: <Wallet className="w-5 h-5 text-[#00E640]" />,
      section: 'payments' as AdminSectionId,
    },
    {
      label: 'Signalements',
      value: stats?.totalReports ?? 0,
      sub: 'Support & modération',
      icon: <FileWarning className="w-5 h-5 text-[#00E640]" />,
      section: 'reports' as AdminSectionId,
    },
    {
      label: 'Administrateurs actifs',
      value: stats?.activeAdmins ?? 0,
      sub: 'Custom Claims vérifiés',
      icon: <Shield className="w-5 h-5 text-[#00E640]" />,
      section: 'settings' as AdminSectionId,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 desktop:grid-cols-3 gap-4">
        {cards.map((c) => (
          <button
            key={c.label}
            type="button"
            onClick={() => onNavigateSection(c.section)}
            className="text-left rounded-2xl bg-[#101010] hover:bg-[#161616] border border-white/[0.07] p-5 transition-colors cursor-pointer space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-400">{c.label}</span>
              <div className="w-9 h-9 rounded-xl bg-[#00E640]/12 flex items-center justify-center">
                {c.icon}
              </div>
            </div>
            <p className="text-2xl font-bold font-display text-white tabular-nums">{c.value}</p>
            <p className="text-xs text-zinc-400">{c.sub}</p>
          </button>
        ))}
      </div>

      <section className="rounded-3xl bg-[#101010] border border-white/[0.07] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold font-display text-white">
              Journaux d’administration récents
            </h2>
            <p className="text-xs text-zinc-400">
              Traçabilité immuable générée côté serveur sur chaque action sensible.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateSection('settings')}
            className="px-3 py-1.5 rounded-xl bg-[#191919] hover:bg-[#232323] text-xs font-semibold text-[#00E640] cursor-pointer"
          >
            Tout voir
          </button>
        </div>

        {recentLogs.length === 0 ? (
          <p className="text-xs text-zinc-500 py-4">Aucun journal enregistré pour le moment.</p>
        ) : (
          <div className="space-y-2">
            {recentLogs.slice(0, 8).map((log) => (
              <div
                key={log.logId}
                className="rounded-xl bg-[#161616] border border-white/[0.05] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-[#00E640]">
                      {log.action}
                    </span>
                    <span className="text-zinc-500">·</span>
                    <span className="text-zinc-300 truncate">{log.actorEmail || log.actorUid}</span>
                  </div>
                  <p className="text-zinc-400 truncate">{log.summary}</p>
                </div>
                <span className="text-[11px] text-zinc-500 shrink-0">{formatTs(log.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export const UsersAndPremiumPanel: React.FC<{
  mode: 'users' | 'premium';
  users: AdminUserRow[];
  busy: boolean;
  onRefresh: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}> = ({ mode, users, busy, onRefresh, onNotify }) => {
  const [query, setQuery] = useState('');
  const [selectedPlan, setSelectedPlan] = useState<Record<string, AdminUserRow['premiumPlan']>>({});

  const filtered = users.filter((u) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      u.displayName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      u.uid.toLowerCase().includes(q)
    );
  });

  const handleToggleDisable = async (u: AdminUserRow) => {
    try {
      await adminService.manageUser({
        targetUid: u.uid,
        operation: 'toggle_disabled',
        disabled: !u.disabled,
        reason: u.disabled ? 'Réactivation depuis Kongofy Admin' : 'Suspension modération Kongofy Admin',
      });
      onNotify(u.disabled ? `Compte ${u.email} réactivé.` : `Compte ${u.email} suspendu.`);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erreur opération utilisateur.', true);
    }
  };

  const handleAccountType = async (u: AdminUserRow, nextType: AdminUserRow['accountType']) => {
    try {
      await adminService.manageUser({
        targetUid: u.uid,
        operation: 'set_account_type',
        accountType: nextType,
        reason: `Changement rôle vers ${nextType}`,
      });
      onNotify(`Type de compte mis à jour pour ${u.displayName} (${nextType}).`);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Impossible de changer le type.', true);
    }
  };

  const handleUpdatePremium = async (u: AdminUserRow) => {
    const plan = selectedPlan[u.uid] || (u.isPremium ? u.premiumPlan : 'solo');
    const isPremium = plan !== 'free';
    try {
      await adminService.manageUser({
        targetUid: u.uid,
        operation: 'set_premium',
        premiumPlan: plan,
        isPremium,
        reason: isPremium
          ? `Activation manuelle plan ${plan} par admin`
          : 'Révocation Premium vers Free par admin',
      });
      onNotify(`Abonnement de ${u.displayName} mis à jour : ${plan}.`);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erreur mise à jour Premium.', true);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher par nom, e-mail, @username ou UID…"
          className="flex-1 min-w-[240px] min-h-[42px] px-4 rounded-xl bg-[#121212] border border-white/[0.08] focus:border-[#00E640] outline-none text-sm text-white"
        />
        <button
          type="button"
          disabled={busy}
          onClick={onRefresh}
          className="min-h-[42px] px-4 rounded-xl bg-[#181818] hover:bg-[#222222] text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
          Actualiser ({filtered.length})
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#101010] border border-white/[0.07] p-8 text-center text-xs text-zinc-400">
          Aucun utilisateur trouvé.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((u) => (
            <div
              key={u.uid}
              className="rounded-2xl bg-[#101010] border border-white/[0.07] p-4 flex flex-col desktop:flex-row desktop:items-center justify-between gap-4"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-white truncate">{u.displayName}</span>
                  {u.username && <span className="text-xs text-zinc-400">@{u.username}</span>}
                  {u.isPremium && (
                    <span className="text-[11px] font-semibold text-[#00E640]">
                      Premium · {u.premiumPlan}
                    </span>
                  )}
                  {u.disabled && (
                    <span className="text-[11px] font-semibold text-red-400">Suspendu</span>
                  )}
                </div>
                <p className="text-xs text-zinc-400 truncate">{u.email}</p>
                <p className="text-[11px] font-mono text-zinc-500 truncate">
                  UID : {u.uid} · Type : {u.accountType}
                </p>
              </div>

              {mode === 'users' ? (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={u.accountType}
                    onChange={(e) =>
                      void handleAccountType(u, e.target.value as AdminUserRow['accountType'])
                    }
                    className="min-h-[38px] px-3 rounded-xl bg-[#181818] border border-white/[0.08] text-xs text-white"
                  >
                    <option value="listener">Auditeur</option>
                    <option value="artist">Artiste</option>
                    <option value="creator">Créateur</option>
                    <option value="business">Business</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => void handleToggleDisable(u)}
                    className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer ${
                      u.disabled
                        ? 'bg-[#00E640] text-[#050505]'
                        : 'bg-red-500/15 text-red-300 border border-red-500/30 hover:bg-red-500/25'
                    }`}
                  >
                    {u.disabled ? 'Réactiver' : 'Suspendre'}
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={selectedPlan[u.uid] || u.premiumPlan}
                    onChange={(e) =>
                      setSelectedPlan((prev) => ({
                        ...prev,
                        [u.uid]: e.target.value as AdminUserRow['premiumPlan'],
                      }))
                    }
                    className="min-h-[38px] px-3 rounded-xl bg-[#181818] border border-white/[0.08] text-xs text-white"
                  >
                    <option value="free">Gratuit (free)</option>
                    <option value="solo">Solo</option>
                    <option value="duo">Duo</option>
                    <option value="family">Famille</option>
                    <option value="studio">Studio</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleUpdatePremium(u)}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#00E640] text-[#050505] text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Appliquer
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const ArtistsAndCatalogPanel: React.FC<{
  subSection: 'artists' | 'releases' | 'podcasts' | 'badges';
  users: AdminUserRow[];
  tracks: AdminCatalogTrackItem[];
  podcasts: AdminCatalogPodcastItem[];
  badges: AdminBadgeItem[];
  onRefresh: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}> = ({ subSection, users, tracks, podcasts, badges, onRefresh, onNotify }) => {
  const [title, setTitle] = useState('');
  const [secondary, setSecondary] = useState('');
  const [genreOrCat, setGenreOrCat] = useState('Rumba Congolaise');
  const [episodeTitle, setEpisodeTitle] = useState('');
  const [badgeUid, setBadgeUid] = useState('');
  const [badgeName, setBadgeName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const creatorAccounts = users.filter((u) => u.accountType !== 'listener');

  const handleCreatePublication = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await adminService.managePublications({
        kind: subSection === 'podcasts' ? 'podcast' : 'track',
        operation: 'upsert',
        title,
        artistName: subSection === 'releases' ? secondary : undefined,
        host: subSection === 'podcasts' ? secondary : undefined,
        genre: subSection === 'releases' ? genreOrCat : undefined,
        category: subSection === 'podcasts' ? genreOrCat : undefined,
        episodeTitle: subSection === 'podcasts' ? episodeTitle || title : undefined,
        status: 'published',
      });
      setTitle('');
      setSecondary('');
      setEpisodeTitle('');
      onNotify(subSection === 'podcasts' ? 'Podcast publié côté serveur.' : 'Titre publié côté serveur.');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erreur publication.', true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePubStatus = async (
    kind: 'track' | 'podcast',
    docId: string,
    itemTitle: string,
    artistOrHost: string,
    nextStatus: 'published' | 'hidden',
  ) => {
    try {
      await adminService.managePublications({
        kind,
        operation: 'upsert',
        docId,
        title: itemTitle,
        artistName: kind === 'track' ? artistOrHost : undefined,
        host: kind === 'podcast' ? artistOrHost : undefined,
        status: nextStatus,
      });
      onNotify(`Statut mis à jour -> ${nextStatus}.`);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erreur statut.', true);
    }
  };

  const handleDeletePublication = async (kind: 'track' | 'podcast', docId: string) => {
    try {
      await adminService.managePublications({ kind, operation: 'delete', docId });
      onNotify('Élément supprimé.');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erreur suppression.', true);
    }
  };

  const handleBadgeAction = async (
    targetUid: string,
    targetName: string,
    accountType: 'artist' | 'creator' | 'business',
    status: 'verified' | 'rejected',
  ) => {
    try {
      await adminService.manageBadges({
        operation: 'review',
        targetUid,
        targetName,
        accountType,
        status,
        reviewNote: status === 'verified' ? 'Badge vérifié par Kongofy Admin' : 'Critères non remplis',
      });
      onNotify(`Badge ${targetName} -> ${status}.`);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erreur badge.', true);
    }
  };

  if (subSection === 'artists') {
    return (
      <div className="space-y-6">
        <section className="rounded-2xl bg-[#101010] border border-white/[0.07] p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            Artistes &amp; Créateurs inscrits ({creatorAccounts.length})
          </h3>
          {creatorAccounts.length === 0 ? (
            <p className="text-xs text-zinc-500">Aucun compte créateur/artiste enregistré dans /users.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {creatorAccounts.map((u) => (
                <div
                  key={u.uid}
                  className="rounded-xl bg-[#161616] border border-white/[0.05] p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{u.displayName}</p>
                    <p className="text-xs text-zinc-400 truncate">
                      {u.email} · {u.accountType}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void handleBadgeAction(
                        u.uid,
                        u.displayName,
                        u.accountType === 'business'
                          ? 'business'
                          : u.accountType === 'creator'
                            ? 'creator'
                            : 'artist',
                        'verified',
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#00E640]/15 text-[#00E640] text-xs font-semibold cursor-pointer shrink-0"
                  >
                    Certifier
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl bg-[#101010] border border-white/[0.07] p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            Catalogue éditorial Kongofy ({ARTISTS.length} artistes)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 desktop:grid-cols-3 gap-3">
            {ARTISTS.map((a) => (
              <div
                key={a.id}
                className="rounded-xl bg-[#161616] border border-white/[0.05] p-3.5 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white truncate">{a.name}</span>
                  {a.verified && <BadgeCheck className="w-4 h-4 text-[#00E640] shrink-0" />}
                </div>
                <p className="text-xs text-zinc-400 truncate">{a.genre}</p>
                <p className="text-[11px] text-zinc-500 truncate">{a.location}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (subSection === 'badges') {
    return (
      <div className="space-y-5">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!badgeUid.trim()) return;
            await handleBadgeAction(badgeUid.trim(), badgeName.trim() || badgeUid.trim(), 'artist', 'verified');
            setBadgeUid('');
            setBadgeName('');
          }}
          className="rounded-2xl bg-[#101010] border border-white/[0.07] p-5 grid grid-cols-1 sm:grid-cols-3 gap-3"
        >
          <input
            type="text"
            required
            value={badgeUid}
            onChange={(e) => setBadgeUid(e.target.value)}
            placeholder="UID utilisateur à certifier"
            className="min-h-[42px] px-3.5 rounded-xl bg-[#171717] border border-white/[0.08] text-xs text-white"
          />
          <input
            type="text"
            value={badgeName}
            onChange={(e) => setBadgeName(e.target.value)}
            placeholder="Nom affiché (artiste/créateur)"
            className="min-h-[42px] px-3.5 rounded-xl bg-[#171717] border border-white/[0.08] text-xs text-white"
          />
          <button
            type="submit"
            className="min-h-[42px] px-4 rounded-xl bg-[#00E640] text-[#050505] text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-2"
          >
            <BadgeCheck className="w-4 h-4" />
            Accorder badge vérifié
          </button>
        </form>

        <div className="space-y-2.5">
          {badges.length === 0 ? (
            <div className="rounded-2xl bg-[#101010] border border-white/[0.07] p-6 text-center text-xs text-zinc-400">
              Aucune demande de badge dans Firestore pour l’instant.
            </div>
          ) : (
            badges.map((b) => (
              <div
                key={b.requestId}
                className="rounded-2xl bg-[#101010] border border-white/[0.07] p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-bold text-white">
                    {b.targetName} <span className="text-xs text-[#00E640]">· {b.status}</span>
                  </p>
                  <p className="text-xs text-zinc-400">
                    UID: {b.targetUid} · {b.accountType} · {b.reviewNote || ''}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void handleBadgeAction(b.targetUid, b.targetName, b.accountType, 'verified')}
                    className="px-3 py-1.5 rounded-xl bg-[#00E640] text-[#050505] text-xs font-bold cursor-pointer"
                  >
                    Valider
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleBadgeAction(b.targetUid, b.targetName, b.accountType, 'rejected')}
                    className="px-3 py-1.5 rounded-xl bg-red-500/15 text-red-300 text-xs font-semibold cursor-pointer"
                  >
                    Refuser
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  const isPodcast = subSection === 'podcasts';
  const rows = isPodcast ? podcasts : tracks;

  return (
    <div className="space-y-5">
      <form
        onSubmit={(e) => void handleCreatePublication(e)}
        className="rounded-2xl bg-[#101010] border border-white/[0.07] p-5 space-y-3"
      >
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          {isPodcast ? <Headphones className="w-4 h-4 text-[#00E640]" /> : <Plus className="w-4 h-4 text-[#00E640]" />}
          {isPodcast ? 'Ajouter une publication Podcast' : 'Ajouter une publication musicale'}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={isPodcast ? 'Nom de l’émission' : 'Titre du morceau'}
            className="min-h-[42px] px-3.5 rounded-xl bg-[#171717] border border-white/[0.08] text-xs text-white"
          />
          <input
            type="text"
            required
            value={secondary}
            onChange={(e) => setSecondary(e.target.value)}
            placeholder={isPodcast ? 'Animateur / Hôte' : 'Nom de l’artiste'}
            className="min-h-[42px] px-3.5 rounded-xl bg-[#171717] border border-white/[0.08] text-xs text-white"
          />
          <input
            type="text"
            value={genreOrCat}
            onChange={(e) => setGenreOrCat(e.target.value)}
            placeholder={isPodcast ? 'Catégorie' : 'Genre musical'}
            className="min-h-[42px] px-3.5 rounded-xl bg-[#171717] border border-white/[0.08] text-xs text-white"
          />
        </div>
        {isPodcast && (
          <input
            type="text"
            value={episodeTitle}
            onChange={(e) => setEpisodeTitle(e.target.value)}
            placeholder="Titre de l’épisode (optionnel)"
            className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#171717] border border-white/[0.08] text-xs text-white"
          />
        )}
        <button
          type="submit"
          disabled={submitting}
          className="min-h-[40px] px-4 rounded-xl bg-[#00E640] text-[#050505] text-xs font-bold cursor-pointer inline-flex items-center gap-2"
        >
          {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          Publier dans Firestore
        </button>
      </form>

      <div className="space-y-2.5">
        {rows.length === 0 ? (
          <div className="rounded-2xl bg-[#101010] border border-white/[0.07] p-6 text-center text-xs text-zinc-400">
            Aucune publication dynamique enregistrée dans Firestore ({isPodcast ? 'catalogPodcasts' : 'catalogTracks'}).
          </div>
        ) : (
          rows.map((item) => {
            const id = 'trackId' in item ? item.trackId : item.podcastId;
            const ownerLabel = 'artistName' in item ? item.artistName : item.host;
            const nextStatus = item.status === 'published' ? 'hidden' : 'published';
            return (
              <div
                key={id}
                className="rounded-2xl bg-[#101010] border border-white/[0.07] p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-bold text-white">
                    {item.title}{' '}
                    <span className="text-xs text-[#00E640]">· {item.status}</span>
                  </p>
                  <p className="text-xs text-zinc-400">
                    {ownerLabel} · {'genre' in item ? item.genre : item.category}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void handleTogglePubStatus(
                        isPodcast ? 'podcast' : 'track',
                        id,
                        item.title,
                        ownerLabel,
                        nextStatus,
                      )
                    }
                    className="px-3 py-1.5 rounded-xl bg-[#1B1B1B] hover:bg-[#242424] text-xs font-semibold text-white cursor-pointer"
                  >
                    {item.status === 'published' ? 'Masquer' : 'Publier'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeletePublication(isPodcast ? 'podcast' : 'track', id)}
                    className="p-2 rounded-xl bg-red-500/15 text-red-300 hover:bg-red-500/25 cursor-pointer"
                    aria-label="Supprimer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export const FinanceAndPayoutsPanel: React.FC<{
  mode: 'payments' | 'payouts';
  payments: AdminPaymentLedgerItem[];
  payouts: AdminPayoutItem[];
  onRefresh: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}> = ({ mode, payments, payouts, onRefresh, onNotify }) => {
  const [noteById, setNoteById] = useState<Record<string, string>>({});

  const totalUsd = payments
    .filter((p) => p.status === 'succeeded' && p.currency === 'USD')
    .reduce((acc, p) => acc + (p.amountCents || 0), 0);

  const handleReviewPayout = async (
    requestId: string,
    status: 'under_review' | 'approved' | 'rejected',
  ) => {
    try {
      await adminService.manageFinance({
        operation: 'review_payout',
        requestId,
        status,
        reviewNote: noteById[requestId] || `Décision admin (${status})`,
      });
      onNotify(`Retrait ${requestId} mis à jour : ${status}.`);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erreur traitement retrait.', true);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-[#131A15] border border-[#00E640]/25 p-4 text-xs text-zinc-300 leading-relaxed flex items-start gap-2.5">
        <CreditCard className="w-4 h-4 text-[#00E640] shrink-0 mt-0.5" />
        <span>
          L’intégration <strong>iKeePay (Payin et Payout)</strong> n’a pas été modifiée en
          attendant votre documentation officielle iKeePay. Cet espace supervise en lecture/revue
          serveur les paiements vérifiés (<code className="text-[#00E640]">/users/*/payments</code>)
          et la file de demandes de retrait (<code className="text-[#00E640]">/payoutRequests</code>).
        </span>
      </div>

      {mode === 'payments' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-[#101010] border border-white/[0.07] p-4">
              <p className="text-xs text-zinc-400">Volume USD vérifié</p>
              <p className="text-2xl font-bold font-display text-white mt-1">
                ${(totalUsd / 100).toFixed(2)}
              </p>
            </div>
            <div className="rounded-2xl bg-[#101010] border border-white/[0.07] p-4">
              <p className="text-xs text-zinc-400">Transactions enregistrées</p>
              <p className="text-2xl font-bold font-display text-white mt-1">{payments.length}</p>
            </div>
            <div className="rounded-2xl bg-[#101010] border border-white/[0.07] p-4">
              <p className="text-xs text-zinc-400">Demandes de retrait</p>
              <p className="text-2xl font-bold font-display text-white mt-1">{payouts.length}</p>
            </div>
          </div>

          {payments.length === 0 ? (
            <div className="rounded-2xl bg-[#101010] border border-white/[0.07] p-6 text-center text-xs text-zinc-400">
              Aucune transaction de paiement vérifiée enregistrée pour le moment.
            </div>
          ) : (
            <div className="space-y-2.5">
              {payments.map((p) => (
                <div
                  key={`${p.ownerId}_${p.eventId}`}
                  className="rounded-2xl bg-[#101010] border border-white/[0.07] p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-bold text-white">
                      {p.plan.toUpperCase()} · {(p.amountCents / 100).toFixed(2)} {p.currency}
                    </p>
                    <p className="text-xs text-zinc-400">
                      UID: {p.ownerId} · Provider: {p.provider} · Statut: {p.status}
                    </p>
                  </div>
                  <span className="text-[11px] font-mono text-zinc-500">
                    {formatTs(p.verifiedAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : payouts.length === 0 ? (
        <div className="rounded-2xl bg-[#101010] border border-white/[0.07] p-6 text-center text-xs text-zinc-400">
          Aucune demande de retrait en file d’attente.
        </div>
      ) : (
        <div className="space-y-3">
          {payouts.map((reqItem) => (
            <div
              key={reqItem.requestId}
              className="rounded-2xl bg-[#101010] border border-white/[0.07] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-white">
                    {reqItem.recipientName} · {(reqItem.amountCents / 100).toFixed(2)}{' '}
                    {reqItem.currency}
                  </p>
                  <p className="text-xs text-zinc-400">
                    Canal : {reqItem.channel} · Statut :{' '}
                    <span className="text-[#00E640] font-semibold">{reqItem.status}</span>
                  </p>
                </div>
                <span className="text-[11px] text-zinc-500">{formatTs(reqItem.createdAt)}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={noteById[reqItem.requestId] ?? ''}
                  onChange={(e) =>
                    setNoteById((prev) => ({ ...prev, [reqItem.requestId]: e.target.value }))
                  }
                  placeholder="Note de vérification Finance…"
                  className="flex-1 min-w-[200px] min-h-[38px] px-3 rounded-xl bg-[#171717] border border-white/[0.08] text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => void handleReviewPayout(reqItem.requestId, 'under_review')}
                  className="px-3 py-1.5 rounded-xl bg-[#1D1D1D] text-xs font-semibold text-zinc-200 cursor-pointer"
                >
                  En examen
                </button>
                <button
                  type="button"
                  onClick={() => void handleReviewPayout(reqItem.requestId, 'approved')}
                  className="px-3 py-1.5 rounded-xl bg-[#00E640] text-[#050505] text-xs font-bold cursor-pointer"
                >
                  Approuver
                </button>
                <button
                  type="button"
                  onClick={() => void handleReviewPayout(reqItem.requestId, 'rejected')}
                  className="px-3 py-1.5 rounded-xl bg-red-500/15 text-red-300 text-xs font-semibold cursor-pointer"
                >
                  Rejeter
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const NotificationsAdminPanel: React.FC<{
  onNotify: (msg: string, isError?: boolean) => void;
}> = ({ onNotify }) => {
  const [broadcastAll, setBroadcastAll] = useState(false);
  const [targetUid, setTargetUid] = useState('');
  const [category, setCategory] = useState<'music' | 'social' | 'podcast' | 'kongofy'>('kongofy');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await adminService.dispatchNotification({
        broadcastAll,
        targetUid: broadcastAll ? undefined : targetUid,
        category,
        subType:
          category === 'music'
            ? 'new_release'
            : category === 'podcast'
              ? 'new_episode'
              : 'official_announcement',
        title,
        body,
        deepLinkScreen: category === 'music' ? 'explore' : category === 'podcast' ? 'podcast' : 'home',
      });
      onNotify(`Notification transmise à ${res.sentCount} compte(s).`);
      setTitle('');
      setBody('');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erreur d’envoi.', true);
    } finally {
      setSending(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSend(e)}
      className="rounded-2xl bg-[#101010] border border-white/[0.07] p-5 sm:p-6 space-y-4 max-w-2xl"
    >
      <div className="flex items-center gap-2.5">
        <Bell className="w-5 h-5 text-[#00E640]" />
        <h3 className="text-base font-bold text-white">Diffuser une notification serveur (FCM)</h3>
      </div>

      <label className="flex items-center gap-2.5 text-xs text-zinc-200 cursor-pointer">
        <input
          type="checkbox"
          checked={broadcastAll}
          onChange={(e) => setBroadcastAll(e.target.checked)}
          className="accent-[#00E640] w-4 h-4"
        />
        Diffuser aux utilisateurs enregistrés (jusqu’à 150 comptes par lot)
      </label>

      {!broadcastAll && (
        <input
          type="text"
          required
          value={targetUid}
          onChange={(e) => setTargetUid(e.target.value)}
          placeholder="UID utilisateur destinataire"
          className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#171717] border border-white/[0.08] text-xs text-white"
        />
      )}

      <select
        value={category}
        onChange={(e) => setCategory(e.target.value as 'music' | 'social' | 'podcast' | 'kongofy')}
        className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#171717] border border-white/[0.08] text-xs text-white"
      >
        <option value="kongofy">Kongofy Officiel</option>
        <option value="music">Musique &amp; Sorties</option>
        <option value="podcast">Podcasts</option>
        <option value="social">Social</option>
      </select>

      <input
        type="text"
        required
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Titre de la notification"
        className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#171717] border border-white/[0.08] text-xs text-white"
      />

      <textarea
        required
        rows={3}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Message de la notification…"
        className="w-full p-3.5 rounded-xl bg-[#171717] border border-white/[0.08] text-xs text-white"
      />

      <button
        type="submit"
        disabled={sending}
        className="min-h-[42px] px-5 rounded-xl bg-[#00E640] text-[#050505] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
      >
        {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        Envoyer via Firebase Admin SDK
      </button>
    </form>
  );
};

export const ReportsModerationPanel: React.FC<{
  reports: AdminSupportReportItem[];
  onRefresh: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}> = ({ reports, onRefresh, onNotify }) => {
  const [notes, setNotes] = useState<Record<string, string>>({});

  const handleReview = async (
    rep: AdminSupportReportItem,
    status: 'investigating' | 'resolved' | 'dismissed',
  ) => {
    try {
      await adminService.manageReports({
        operation: 'review',
        reportId: rep.reportId,
        ownerId: rep.ownerId,
        category: rep.category,
        status,
        resolutionNote: notes[rep.reportId] || `Statut modération -> ${status}`,
      });
      onNotify(`Signalement ${rep.reportId} marqué comme ${status}.`);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erreur traitement signalement.', true);
    }
  };

  if (reports.length === 0) {
    return (
      <div className="rounded-2xl bg-[#101010] border border-white/[0.07] p-8 text-center text-xs text-zinc-400">
        Aucun signalement reçu.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {reports.map((r) => (
        <div
          key={`${r.ownerId}_${r.reportId}`}
          className="rounded-2xl bg-[#101010] border border-white/[0.07] p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-white">
                {r.subject}{' '}
                <span className="text-xs text-[#00E640]">· {r.reviewStatus}</span>
              </p>
              <p className="text-xs text-zinc-400">
                Catégorie : {r.category} · UID auteur : {r.ownerId}
              </p>
            </div>
            <span className="text-[11px] text-zinc-500">{formatTs(r.createdAt)}</span>
          </div>
          <p className="text-xs text-zinc-300 bg-[#161616] rounded-xl p-3">{r.message}</p>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={notes[r.reportId] ?? ''}
              onChange={(e) => setNotes((prev) => ({ ...prev, [r.reportId]: e.target.value }))}
              placeholder="Note de modération…"
              className="flex-1 min-w-[200px] min-h-[38px] px-3 rounded-xl bg-[#171717] border border-white/[0.08] text-xs text-white"
            />
            <button
              type="button"
              onClick={() => void handleReview(r, 'investigating')}
              className="px-3 py-1.5 rounded-xl bg-[#1E1E1E] text-xs font-semibold text-zinc-200 cursor-pointer"
            >
              En cours
            </button>
            <button
              type="button"
              onClick={() => void handleReview(r, 'resolved')}
              className="px-3 py-1.5 rounded-xl bg-[#00E640] text-[#050505] text-xs font-bold cursor-pointer"
            >
              Résolu
            </button>
            <button
              type="button"
              onClick={() => void handleReview(r, 'dismissed')}
              className="px-3 py-1.5 rounded-xl bg-red-500/15 text-red-300 text-xs font-semibold cursor-pointer"
            >
              Classer sans suite
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};

export const SettingsAndLogsPanel: React.FC<{
  session: VerifiedAdminSession;
  settings: AdminPlatformSettingsData | null;
  admins: AdminAccountRecord[];
  logs: AdminAuditLogItem[];
  onRefresh: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}> = ({ session, settings, admins, logs, onRefresh, onNotify }) => {
  const [maintenanceMode, setMaintenanceMode] = useState(Boolean(settings?.maintenanceMode));
  const [allowNewRegistrations, setAllowNewRegistrations] = useState(
    settings?.allowNewRegistrations !== false,
  );
  const [allowArtistBadgeRequests, setAllowArtistBadgeRequests] = useState(
    settings?.allowArtistBadgeRequests !== false,
  );
  const [minPayoutUsd, setMinPayoutUsd] = useState(
    String(((settings?.minPayoutCentsUsd ?? 2000) / 100).toFixed(0)),
  );
  const [savingSettings, setSavingSettings] = useState(false);

  const [targetAdminEmail, setTargetAdminEmail] = useState('');
  const [targetAdminRole, setTargetAdminRole] = useState<KongofyAdminRole>('moderator');
  const [assigning, setAssigning] = useState(false);

  const isSuperAdmin = session.role === 'super_admin';

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const cents = Math.max(500, Math.round(Number(minPayoutUsd || 20) * 100));
      await adminService.updateSettings({
        maintenanceMode,
        allowNewRegistrations,
        allowArtistBadgeRequests,
        minPayoutCentsUsd: cents,
      });
      onNotify('Paramètres globaux enregistrés côté serveur.');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erreur paramètres.', true);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAssignAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAssigning(true);
    try {
      await adminService.manageAdmins({
        operation: 'assign',
        email: targetAdminEmail,
        role: targetAdminRole,
        active: true,
      });
      setTargetAdminEmail('');
      onNotify('Rôle administrateur + Custom Claims mis à jour côté serveur.');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Attribution refusée.', true);
    } finally {
      setAssigning(false);
    }
  };

  const handleRevokeAdmin = async (adm: AdminAccountRecord) => {
    try {
      await adminService.manageAdmins({
        operation: 'assign',
        targetUid: adm.uid,
        role: adm.role,
        active: false,
      });
      onNotify(`Accès admin révoqué pour ${adm.email}.`);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Révocation refusée.', true);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 desktop:grid-cols-2 gap-6">
        <form
          onSubmit={(e) => void handleSaveSettings(e)}
          className="rounded-2xl bg-[#101010] border border-white/[0.07] p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-[#00E640]" />
            <h3 className="text-sm font-bold text-white">Gouvernance plateforme</h3>
          </div>

          <label className="flex items-center justify-between gap-3 text-xs text-zinc-200 cursor-pointer">
            <span>Mode maintenance plateforme</span>
            <input
              type="checkbox"
              checked={maintenanceMode}
              onChange={(e) => setMaintenanceMode(e.target.checked)}
              className="accent-[#00E640] w-4 h-4"
            />
          </label>
          <label className="flex items-center justify-between gap-3 text-xs text-zinc-200 cursor-pointer">
            <span>Autoriser les nouvelles inscriptions</span>
            <input
              type="checkbox"
              checked={allowNewRegistrations}
              onChange={(e) => setAllowNewRegistrations(e.target.checked)}
              className="accent-[#00E640] w-4 h-4"
            />
          </label>
          <label className="flex items-center justify-between gap-3 text-xs text-zinc-200 cursor-pointer">
            <span>Autoriser les demandes de badge vérifié</span>
            <input
              type="checkbox"
              checked={allowArtistBadgeRequests}
              onChange={(e) => setAllowArtistBadgeRequests(e.target.checked)}
              className="accent-[#00E640] w-4 h-4"
            />
          </label>

          <div className="space-y-1">
            <label className="text-xs text-zinc-400">Seuil minimum de retrait (USD)</label>
            <input
              type="number"
              min={5}
              max={5000}
              value={minPayoutUsd}
              onChange={(e) => setMinPayoutUsd(e.target.value)}
              className="w-full min-h-[40px] px-3 rounded-xl bg-[#171717] border border-white/[0.08] text-xs text-white"
            />
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="min-h-[40px] px-4 rounded-xl bg-[#00E640] text-[#050505] text-xs font-bold cursor-pointer inline-flex items-center gap-2"
          >
            {savingSettings && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Enregistrer les paramètres
          </button>
        </form>

        <div className="rounded-2xl bg-[#101010] border border-white/[0.07] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#00E640]" />
              <h3 className="text-sm font-bold text-white">Administrateurs (Custom Claims)</h3>
            </div>
            <span className="text-[11px] font-semibold text-[#00E640]">
              Votre rôle : {session.role}
            </span>
          </div>

          {isSuperAdmin ? (
            <form onSubmit={(e) => void handleAssignAdmin(e)} className="flex flex-wrap gap-2">
              <input
                type="email"
                required
                value={targetAdminEmail}
                onChange={(e) => setTargetAdminEmail(e.target.value)}
                placeholder="E-mail Firebase vérifié"
                className="flex-1 min-w-[180px] min-h-[38px] px-3 rounded-xl bg-[#171717] border border-white/[0.08] text-xs text-white"
              />
              <select
                value={targetAdminRole}
                onChange={(e) => setTargetAdminRole(e.target.value as KongofyAdminRole)}
                className="min-h-[38px] px-3 rounded-xl bg-[#171717] border border-white/[0.08] text-xs text-white"
              >
                <option value="moderator">Modérateur</option>
                <option value="content">Contenu</option>
                <option value="finance">Finance</option>
                <option value="admin">Admin</option>
                <option value="super_admin">Super Admin</option>
              </select>
              <button
                type="submit"
                disabled={assigning}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#00E640] text-[#050505] text-xs font-bold cursor-pointer"
              >
                Attribuer
              </button>
            </form>
          ) : (
            <p className="text-xs text-zinc-400 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              Seul un compte <code className="text-white">super_admin</code> peut nommer ou
              révoquer d’autres administrateurs.
            </p>
          )}

          <div className="space-y-2 max-h-60 overflow-y-auto">
            {admins.map((adm) => (
              <div
                key={adm.uid}
                className="rounded-xl bg-[#161616] px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-white truncate">
                    {adm.email}{' '}
                    <span className="text-[#00E640]">· {adm.role}</span>
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    {adm.active ? 'Actif' : 'Révoqué'} · UID: {adm.uid}
                  </p>
                </div>
                {isSuperAdmin && adm.uid !== session.uid && adm.active && (
                  <button
                    type="button"
                    onClick={() => void handleRevokeAdmin(adm)}
                    className="px-2.5 py-1 rounded-lg bg-red-500/15 text-red-300 text-[11px] font-semibold cursor-pointer"
                  >
                    Révoquer
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <section className="rounded-2xl bg-[#101010] border border-white/[0.07] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#00E640]" />
            Journal complet d’audit administratif ({logs.length})
          </h3>
          <button
            type="button"
            onClick={onRefresh}
            className="text-xs font-semibold text-[#00E640] cursor-pointer"
          >
            Actualiser
          </button>
        </div>

        <div className="space-y-2 max-h-96 overflow-y-auto">
          {logs.map((log) => (
            <div
              key={log.logId}
              className="rounded-xl bg-[#161616] border border-white/[0.05] p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="font-mono text-[11px] text-[#00E640]">
                  {log.action} · {log.actorEmail} ({log.actorRole})
                </p>
                <p className="text-zinc-300">{log.summary}</p>
              </div>
              <span className="text-[11px] text-zinc-500">{formatTs(log.createdAt)}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
