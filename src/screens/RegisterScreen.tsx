import React, { useState } from 'react';
import { AlertCircle, AtSign, CheckCircle2, Lock, Mail, User } from 'lucide-react';
import { CustomButton } from '../components/CustomButton';
import { CustomInput } from '../components/CustomInput';
import { SocialLogin } from '../components/SocialLogin';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/authService';

interface RegisterScreenProps {
  onSwitchToLogin: () => void;
  onSuccess: () => void;
}

export const RegisterScreen: React.FC<RegisterScreenProps> = ({
  onSwitchToLogin,
  onSuccess,
}) => {
  const { t } = useAuth();
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState<'google' | 'apple' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    fullName?: string;
    username?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
    terms?: string;
  }>({});

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const nextErrors: typeof fieldErrors = {};
    const cleanUser = username.trim().replace(/^@+/, '');

    if (fullName.trim().length < 2) {
      nextErrors.fullName = 'Veuillez saisir votre nom complet.';
    }
    if (!/^[a-zA-Z0-9_.]{2,40}$/.test(cleanUser)) {
      nextErrors.username = '2 à 40 caractères (lettres, chiffres, _ ou .).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Adresse e-mail invalide.';
    }
    if (password.length < 6) {
      nextErrors.password = 'Minimum 6 caractères requis.';
    }
    if (confirmPassword !== password) {
      nextErrors.confirmPassword = 'Les mots de passe ne correspondent pas.';
    }
    if (!acceptedTerms) {
      nextErrors.terms = 'Acceptation requise pour créer un compte.';
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    const res = await authService.registerAccount({
      fullName,
      username: cleanUser,
      email,
      password,
      confirmPassword,
      acceptedTerms,
    });
    setLoading(false);

    if (!res.ok) {
      setErrorMsg(res.error || 'Création du compte impossible.');
      return;
    }

    setSuccessMsg(res.message || 'Compte créé avec succès.');
    onSuccess();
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
      setErrorMsg(res.error || 'Échec de l’inscription sociale.');
      return;
    }
    setSuccessMsg(res.message || 'Inscription réussie.');
    onSuccess();
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h2 className="font-display text-2xl font-bold text-white">
          {t.auth.signUp}
        </h2>
        <p className="text-sm text-[#A0A0A0]">
          {t.auth.launchReadySubtitle}
        </p>
      </div>

      {errorMsg && <StatusAlert type="error" message={errorMsg} />}
      {successMsg && <StatusAlert type="success" message={successMsg} />}

      <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
        <CustomInput
          label={t.auth.nameLabel}
          type="text"
          placeholder="Loketo Masamba"
          autoComplete="name"
          icon={<User className="w-4 h-4" />}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          error={fieldErrors.fullName}
        />

        <CustomInput
          label={`${t.settings.rows.username} (@username)`}
          type="text"
          placeholder="username"
          autoComplete="off"
          icon={<AtSign className="w-4 h-4" />}
          value={username}
          onChange={(e) => setUsername(e.target.value.replace(/^@+/, ''))}
          error={fieldErrors.username}
        />

        <CustomInput
          label={t.auth.emailLabel}
          type="email"
          placeholder="nom@exemple.com"
          autoComplete="email"
          icon={<Mail className="w-4 h-4" />}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email}
        />

        <CustomInput
          label={t.auth.passwordLabel}
          isPassword
          placeholder="••••••••"
          autoComplete="new-password"
          icon={<Lock className="w-4 h-4" />}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
        />

        <CustomInput
          label={t.auth.confirmPasswordLabel}
          isPassword
          placeholder="••••••••"
          autoComplete="new-password"
          icon={<Lock className="w-4 h-4" />}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          error={fieldErrors.confirmPassword}
        />

        <div className="space-y-1 pt-1">
          <label className="flex items-start gap-2.5 text-xs text-[#A0A0A0] cursor-pointer select-none leading-relaxed">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-white/20 bg-[#151515] accent-[#00E640] cursor-pointer shrink-0"
            />
            <span>{t.auth.termsAcceptLabel}</span>
          </label>
          {fieldErrors.terms && (
            <p className="text-xs text-red-400 pl-1">{fieldErrors.terms}</p>
          )}
        </div>

        <div className="pt-1">
          <CustomButton
            type="submit"
            label={t.auth.signUp}
            loading={loading}
            disabled={socialLoading !== null}
          />
        </div>
      </form>

      <SocialLogin
        dividerLabel={t.auth.registerTab}
        loadingProvider={socialLoading}
        disabled={loading}
        onGooglePress={() => void handleSocial('google')}
        onApplePress={() => void handleSocial('apple')}
      />

      <p className="text-center text-xs text-[#A0A0A0] pt-1">
        <button
          type="button"
          onClick={onSwitchToLogin}
          className="font-semibold text-[#00E640] hover:underline cursor-pointer"
        >
          {t.auth.haveAccount}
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
