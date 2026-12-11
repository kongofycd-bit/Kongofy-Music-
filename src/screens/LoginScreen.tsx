import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, Lock, Mail } from 'lucide-react';
import { CustomButton } from '../components/CustomButton';
import { CustomInput } from '../components/CustomInput';
import { SocialLogin } from '../components/SocialLogin';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/authService';

interface LoginScreenProps {
  onSwitchToRegister: () => void;
  onSuccess: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onSwitchToRegister,
  onSuccess,
}) => {
  const { t } = useAuth();
  const [identifier, setIdentifier] = useState(() => authService.getRememberedIdentifier());
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [forgotMode, setForgotMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');

  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState<'google' | 'apple' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    identifier?: string;
    password?: string;
    resetEmail?: string;
  }>({});

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const nextErrors: typeof fieldErrors = {};
    if (!identifier.trim()) {
      nextErrors.identifier = 'Champ requis.';
    }
    if (!password) {
      nextErrors.password = 'Veuillez saisir votre mot de passe.';
    }
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    const res = await authService.loginWithCredentials(identifier, password, rememberMe);
    setLoading(false);

    if (!res.ok) {
      setErrorMsg(res.error || 'Connexion impossible.');
      return;
    }

    setSuccessMsg(res.message || 'Connexion réussie.');
    onSuccess();
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!resetEmail.trim()) {
      setFieldErrors({ resetEmail: 'Veuillez saisir votre adresse e-mail.' });
      return;
    }
    setFieldErrors({});
    setLoading(true);
    const res = await authService.resetPassword(resetEmail);
    setLoading(false);

    if (!res.ok) {
      setErrorMsg(res.error || 'Impossible d’envoyer le lien.');
      return;
    }
    setSuccessMsg(res.message || 'Lien envoyé.');
  };

  const handleSocial = async (provider: 'google' | 'apple') => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setSocialLoading(provider);
    const res =
      provider === 'google'
        ? await authService.signInWithGoogle()
        : await authService.signInWithApple();
    setSocialLoading(null);

    if (!res.ok) {
      setErrorMsg(res.error || 'Échec de l’authentification sociale.');
      return;
    }
    setSuccessMsg(res.message || 'Connexion réussie.');
    onSuccess();
  };

  if (forgotMode) {
    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => {
            setForgotMode(false);
            setErrorMsg(null);
            setSuccessMsg(null);
          }}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#A0A0A0] hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {t.common.back}
        </button>

        <div className="space-y-1.5">
          <h2 className="font-display text-2xl font-bold text-white">
            {t.auth.resetPassword}
          </h2>
          <p className="text-sm text-[#A0A0A0]">
            {t.auth.resetSent}
          </p>
        </div>

        {errorMsg && <StatusAlert type="error" message={errorMsg} />}
        {successMsg && <StatusAlert type="success" message={successMsg} />}

        <form onSubmit={handleResetSubmit} className="space-y-5">
          <CustomInput
            label={t.auth.emailLabel}
            type="email"
            placeholder="nom@exemple.com"
            icon={<Mail className="w-4 h-4" />}
            value={resetEmail}
            onChange={(e) => setResetEmail(e.target.value)}
            error={fieldErrors.resetEmail}
          />

          <CustomButton
            type="submit"
            label={t.auth.resetPassword}
            loading={loading}
          />
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h2 className="font-display text-2xl font-bold text-white">
          Bienvenue sur Kongofy Music
        </h2>
        <p className="text-sm text-[#A0A0A0]">
          Connectez-vous pour écouter votre musique préférée.
        </p>
      </div>

      {errorMsg && <StatusAlert type="error" message={errorMsg} />}
      {successMsg && <StatusAlert type="success" message={successMsg} />}

      <form onSubmit={handleLoginSubmit} className="space-y-4">
        <CustomInput
          label={t.auth.emailLabel}
          type="text"
          placeholder="nom@exemple.com"
          autoComplete="username"
          icon={<Mail className="w-4 h-4" />}
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          error={fieldErrors.identifier}
        />

        <CustomInput
          label={t.auth.passwordLabel}
          isPassword
          placeholder="••••••••"
          autoComplete="current-password"
          icon={<Lock className="w-4 h-4" />}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
        />

        <div className="flex items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2.5 text-xs text-[#A0A0A0] cursor-pointer select-none min-h-[36px]">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded border-white/20 bg-[#151515] accent-[#00E640] cursor-pointer"
            />
            <span>{t.auth.rememberMe}</span>
          </label>

          <button
            type="button"
            onClick={() => {
              setForgotMode(true);
              setResetEmail(identifier.includes('@') ? identifier : '');
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className="text-xs font-semibold text-[#00E640] hover:underline cursor-pointer min-h-[36px] flex items-center"
          >
            {t.auth.forgotPassword}
          </button>
        </div>

        <div className="pt-1">
          <CustomButton
            type="submit"
            label={t.auth.signIn}
            loading={loading}
            disabled={socialLoading !== null}
          />
        </div>
      </form>

      <SocialLogin
        dividerLabel={t.auth.loginTab}
        loadingProvider={socialLoading}
        disabled={loading}
        onGooglePress={() => void handleSocial('google')}
        onApplePress={() => void handleSocial('apple')}
      />

      <p className="text-center text-xs text-[#A0A0A0] pt-1">
        <button
          type="button"
          onClick={onSwitchToRegister}
          className="font-semibold text-[#00E640] hover:underline cursor-pointer"
        >
          {t.auth.noAccount}
        </button>
      </p>
    </div>
  );
};

function StatusAlert({ type, message }: { type: 'error' | 'success'; message: string }) {
  return (
    <div
      role="alert"
      className={`p-3.5 rounded-2xl text-xs flex items-start gap-2.5 border ${
        type === 'error'
          ? 'bg-red-500/10 border-red-500/30 text-red-200'
          : 'bg-[#00E640]/12 border-[#00E640]/35 text-emerald-200'
      }`}
    >
      {type === 'error' ? (
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
      ) : (
        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#00E640]" />
      )}
      <span>{message}</span>
    </div>
  );
}
