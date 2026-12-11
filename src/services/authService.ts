import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { appleProvider, auth, googleProvider } from '../firebase/config';

export interface AuthResult {
  ok: boolean;
  error?: string;
  message?: string;
}

const REMEMBERED_IDENTIFIER_KEY = 'kongofy_remembered_identifier';

function formatAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
      return 'Ce mode de connexion n’est pas encore activé dans la console Firebase (Authentication > Sign-in method). Utilisez Google ou activez ce fournisseur.';
    case 'auth/popup-closed-by-user':
      return 'La fenêtre de connexion a été fermée avant la confirmation.';
    case 'auth/popup-blocked':
      return 'La fenêtre contextuelle a été bloquée par votre navigateur. Autorisez les popups pour continuer.';
    case 'auth/invalid-email':
      return 'Adresse e-mail invalide.';
    case 'auth/user-disabled':
      return 'Ce compte a été désactivé.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Identifiants incorrects. Vérifiez votre e-mail et votre mot de passe.';
    case 'auth/email-already-in-use':
      return 'Un compte est déjà associé à cette adresse e-mail.';
    case 'auth/weak-password':
      return 'Le mot de passe doit contenir au moins 6 caractères.';
    case 'auth/too-many-requests':
      return 'Trop de tentatives. Veuillez patienter quelques instants.';
    default:
      return err instanceof Error ? err.message : 'Erreur d’authentification.';
  }
}

export const authService = {
  getRememberedIdentifier(): string {
    try {
      return localStorage.getItem(REMEMBERED_IDENTIFIER_KEY) || '';
    } catch {
      return '';
    }
  },

  async loginWithCredentials(
    identifier: string,
    password: string,
    rememberMe: boolean,
  ): Promise<AuthResult> {
    const clean = identifier.trim();
    if (!clean) {
      return { ok: false, error: 'Veuillez saisir votre e-mail ou nom d’utilisateur.' };
    }
    if (!password) {
      return { ok: false, error: 'Veuillez saisir votre mot de passe.' };
    }

    // Real Firebase email/password auth requires an email address
    if (!clean.includes('@') || clean.startsWith('@')) {
      return {
        ok: false,
        error: 'Veuillez saisir votre adresse e-mail complète (ex. nom@domaine.com) pour la connexion sécurisée.',
      };
    }

    try {
      await setPersistence(
        auth,
        rememberMe ? browserLocalPersistence : browserSessionPersistence,
      );
      await signInWithEmailAndPassword(auth, clean, password);
      if (rememberMe) {
        localStorage.setItem(REMEMBERED_IDENTIFIER_KEY, clean);
      } else {
        localStorage.removeItem(REMEMBERED_IDENTIFIER_KEY);
      }
      return {
        ok: true,
        message: 'Connexion réussie. Bienvenue sur Kongofy Music.',
      };
    } catch (err) {
      return { ok: false, error: formatAuthError(err) };
    }
  },

  async registerAccount(params: {
    fullName: string;
    username: string;
    email: string;
    password: string;
    confirmPassword: string;
    acceptedTerms: boolean;
  }): Promise<AuthResult> {
    const cleanName = params.fullName.trim();
    const cleanUsername = params.username.trim().replace(/^@+/, '');
    const cleanEmail = params.email.trim();

    if (cleanName.length < 2) {
      return { ok: false, error: 'Veuillez saisir votre nom complet.' };
    }
    if (!/^[a-zA-Z0-9_.]{2,40}$/.test(cleanUsername)) {
      return {
        ok: false,
        error: 'Le nom d’utilisateur doit contenir 2 à 40 caractères (lettres, chiffres, _ ou .).',
      };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, error: 'Veuillez saisir une adresse e-mail valide.' };
    }
    if (params.password.length < 6) {
      return { ok: false, error: 'Le mot de passe doit contenir au moins 6 caractères.' };
    }
    if (params.password !== params.confirmPassword) {
      return { ok: false, error: 'Les deux mots de passe ne correspondent pas.' };
    }
    if (!params.acceptedTerms) {
      return {
        ok: false,
        error: 'Vous devez accepter les conditions d’utilisation et la politique de confidentialité.',
      };
    }

    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, params.password);
      await updateProfile(cred.user, { displayName: cleanName.slice(0, 80) });
      localStorage.setItem(`kongofy_pending_username_${cred.user.uid}`, cleanUsername);
      await sendEmailVerification(cred.user);
      return {
        ok: true,
        message: 'Compte créé ! Vérifiez votre boîte e-mail pour confirmer votre adresse.',
      };
    } catch (err) {
      return { ok: false, error: formatAuthError(err) };
    }
  },

  async resetPassword(email: string): Promise<AuthResult> {
    const clean = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      return { ok: false, error: 'Veuillez saisir une adresse e-mail valide.' };
    }
    try {
      await sendPasswordResetEmail(auth, clean);
      return {
        ok: true,
        message: 'Un lien de réinitialisation vient d’être envoyé à votre adresse e-mail.',
      };
    } catch (err) {
      return { ok: false, error: formatAuthError(err) };
    }
  },

  async signInWithGoogle(): Promise<AuthResult> {
    try {
      await signInWithPopup(auth, googleProvider);
      return { ok: true, message: 'Connexion Google réussie.' };
    } catch (err) {
      return { ok: false, error: formatAuthError(err) };
    }
  },

  async signInWithApple(): Promise<AuthResult> {
    try {
      await signInWithPopup(auth, appleProvider);
      return { ok: true, message: 'Connexion Apple réussie.' };
    } catch (err) {
      return { ok: false, error: formatAuthError(err) };
    }
  },
};
