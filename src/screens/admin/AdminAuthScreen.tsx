import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Loader2,
  Lock,
  LogOut,
  Mail,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { signOut, User } from 'firebase/auth';
import { OFFICIAL_LOGO_URL } from '../../data/kongoCatalog';
import { auth } from '../../firebase/config';
import { authService } from '../../services/authService';

interface AdminAuthScreenProps {
  currentUser: User | null;
  verifying: boolean;
  rejectionMessage: string | null;
  onRetryVerification: () => void;
  onBackToApp: () => void;
}

export const AdminAuthScreen: React.FC<AdminAuthScreenProps> = ({
  currentUser,
  verifying,
  rejectionMessage,
  onRetryVerification,
  onBackToApp,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loadingEmail, setLoadingEmail] = useState(false);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setLoadingEmail(true);
    const res = await authService.loginWithCredentials(email, password, false);
    setLoadingEmail(false);
    if (!res.ok) {
      setLocalError(res.error || 'Connexion administrateur impossible.');
      return;
    }
    onRetryVerification();
  };

  const handleGoogleLogin = async () => {
    setLocalError(null);
    setLoadingGoogle(true);
    const res = await authService.signInWithGoogle();
    setLoadingGoogle(false);
    if (!res.ok) {
      setLocalError(res.error || 'Authentification Google refusée.');
      return;
    }
    onRetryVerification();
  };

  const handleSignOut = async () => {
    setLocalError(null);
    await signOut(auth);
  };

  return (
    <div className="min-h-screen bg-[#050505] text-white flex flex-col justify-between p-4 sm:p-8">
      <div className="max-w-lg w-full mx-auto flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={onBackToApp}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#121212] hover:bg-[#1B1B1B] border border-white/[0.08] text-xs font-semibold text-zinc-200 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Kongofy Music
        </button>

        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#00E640]">
          <ShieldCheck className="w-4 h-4" />
          KONGOFY ADMIN · PRIVÉ
        </span>
      </div>

      <main className="max-w-lg w-full mx-auto my-8 rounded-3xl bg-[#0C0C0C] border border-white/[0.08] p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="flex items-center gap-3.5">
          <img
            src={OFFICIAL_LOGO_URL}
            alt="Kongofy Music"
            className="w-12 h-12 object-contain shrink-0"
          />
          <div>
            <h1 className="text-2xl font-bold font-display text-white tracking-tight">
              KONGOFY ADMIN
            </h1>
            <p className="text-xs text-zinc-400">
              Espace d’administration privé · Vérification Custom Claims &amp; Admin SDK
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-[#131A15] border border-[#00E640]/25 p-3.5 text-xs text-zinc-300 leading-relaxed flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#00E640] shrink-0 mt-0.5" />
          <span>
            Accès refusé par défaut. Une simple connexion ou inscription Google ne donne aucun droit
            administrateur : seuls les comptes explicitement dotés du Custom Claim serveur{' '}
            <code className="text-[#00E640]">kongofyAdmin</code> sont autorisés.
          </span>
        </div>

        {(localError || rejectionMessage) && (
          <div
            role="alert"
            className="rounded-2xl bg-red-500/10 border border-red-500/35 p-4 text-xs text-red-200 space-y-2"
          >
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold text-red-300">Accès administrateur non autorisé</p>
                <p className="leading-relaxed">{localError || rejectionMessage}</p>
              </div>
            </div>
          </div>
        )}

        {verifying && (
          <div className="rounded-2xl bg-[#151515] border border-white/[0.08] p-4 flex items-center gap-3 text-xs text-zinc-200">
            <Loader2 className="w-4 h-4 animate-spin text-[#00E640] shrink-0" />
            <span>Vérification sécurisée des jetons et rôles côté serveur en cours…</span>
          </div>
        )}

        {currentUser ? (
          <div className="rounded-2xl bg-[#141414] border border-white/[0.08] p-4 space-y-4">
            <div className="space-y-1">
              <p className="text-[11px] uppercase tracking-wider text-zinc-400">
                Session Firebase détectée
              </p>
              <p className="text-sm font-semibold text-white truncate">
                {currentUser.displayName || 'Utilisateur connecté'}
              </p>
              <p className="text-xs text-zinc-400 truncate">{currentUser.email}</p>
              <p className="text-[11px] font-mono text-zinc-500 truncate">UID : {currentUser.uid}</p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={verifying}
                onClick={onRetryVerification}
                className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-[#00E640] text-[#050505] text-xs font-bold hover:brightness-110 disabled:opacity-50 cursor-pointer"
              >
                Re-vérifier l’accès serveur
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1E1E1E] hover:bg-[#272727] text-xs font-semibold text-zinc-200 inline-flex items-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Changer de compte
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <form onSubmit={(e) => void handleEmailLogin(e)} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-300">
                  E-mail administrateur
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@kongofy.com"
                    autoComplete="username"
                    className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-[#151515] border border-white/[0.08] focus:border-[#00E640] outline-none text-sm text-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-300">Mot de passe</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-[#151515] border border-white/[0.08] focus:border-[#00E640] outline-none text-sm text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loadingEmail || loadingGoogle}
                className="w-full min-h-[46px] rounded-xl bg-[#00E640] text-[#050505] text-sm font-bold hover:brightness-110 transition-all disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {loadingEmail && <Loader2 className="w-4 h-4 animate-spin" />}
                Connexion administrateur
              </button>
            </form>

            <div className="relative flex items-center justify-center">
              <div className="border-t border-white/[0.08] w-full" />
              <span className="px-3 bg-[#0C0C0C] text-[11px] uppercase tracking-wider text-zinc-500">
                ou
              </span>
              <div className="border-t border-white/[0.08] w-full" />
            </div>

            <button
              type="button"
              disabled={loadingEmail || loadingGoogle}
              onClick={() => void handleGoogleLogin()}
              className="w-full min-h-[46px] rounded-xl bg-white text-[#050505] text-sm font-bold hover:bg-zinc-200 transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2.5 cursor-pointer"
            >
              {loadingGoogle ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
              )}
              Continuer avec Google (compte autorisé)
            </button>
          </div>
        )}

        <div className="pt-2 border-t border-white/[0.06] flex items-start gap-2 text-[11px] text-zinc-500">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-zinc-400" />
          <span>
            Pas de création de compte administrateur en libre-service. Pour promouvoir un premier
            Super Admin, exécutez le script serveur{' '}
            <code className="text-zinc-300">functions/src/bootstrapAdmin.ts</code> avec Firebase
            Admin SDK.
          </span>
        </div>
      </main>

      <footer className="max-w-lg w-full mx-auto text-center text-[11px] text-zinc-600">
        Kongofy Music — Feel the Kongo Sound · Console d’administration sécurisée
      </footer>
    </div>
  );
};
