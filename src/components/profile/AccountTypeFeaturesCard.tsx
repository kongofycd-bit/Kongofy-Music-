import React from 'react';
import {
  AudioWaveform,
  Building2,
  Disc3,
  Download,
  Headphones,
  Mic2,
  Music2,
  Radio,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLibrary } from '../../context/LibraryContext';
import { UserProfile } from '../../types/music';

interface AccountTypeFeaturesCardProps {
  profile: UserProfile;
  onEditRole: () => void;
  onOpenPremium: () => void;
}

export const AccountTypeFeaturesCard: React.FC<AccountTypeFeaturesCardProps> = ({
  profile,
  onEditRole,
  onOpenPremium,
}) => {
  const { t } = useAuth();
  const { downloadedTrackIds, customPlaylists } = useLibrary();

  const renderRoleContent = () => {
    switch (profile.accountType) {
      case 'artist':
        return {
          icon: <Music2 className="w-5 h-5 text-[#00E640]" />,
          title: 'Espace Artiste Kongofy',
          subtitle: t.auth.accountTypeDesc.artist,
          features: [
            {
              icon: <Disc3 className="w-4 h-4 text-[#00E640]" />,
              label: 'Vitrine discographie & sorties',
              detail: 'Mettez en valeur vos liens officiels et playlists d’artiste.',
            },
            {
              icon: <AudioWaveform className="w-4 h-4 text-[#00E640]" />,
              label: 'Profil public & réseaux sociaux',
              detail: profile.website
                ? 'Site officiel connecté à votre fiche.'
                : 'Ajoutez votre site et réseaux depuis Modifier le profil.',
            },
          ],
        };
      case 'creator':
        return {
          icon: <Mic2 className="w-5 h-5 text-[#00E640]" />,
          title: 'Espace Créateur & Podcasts',
          subtitle: t.auth.accountTypeDesc.creator,
          features: [
            {
              icon: <Radio className="w-4 h-4 text-[#00E640]" />,
              label: 'Curations & Playlists publiques',
              detail: `${customPlaylists.length} playlist(s) personnelle(s) gérée(s).`,
            },
            {
              icon: <Sparkles className="w-4 h-4 text-[#00E640]" />,
              label: 'Visibilité des sélections',
              detail: profile.playlistsPublic
                ? 'Vos playlists sont configurées en mode public.'
                : 'Vos playlists sont actuellement privées.',
            },
          ],
        };
      case 'business':
        return {
          icon: <Building2 className="w-5 h-5 text-[#00E640]" />,
          title: 'Espace Entreprise & Diffusion',
          subtitle: t.auth.accountTypeDesc.business,
          features: [
            {
              icon: <ShieldCheck className="w-4 h-4 text-[#00E640]" />,
              label: 'Sonorisation d’espaces Kongo',
              detail: 'Playlists continues adaptées aux hôtels, studios et boutiques.',
            },
            {
              icon: <Sparkles className="w-4 h-4 text-[#00E640]" />,
              label: 'Formule Studio & Licences',
              detail: profile.isPremium
                ? `Plan actif : ${profile.premiumPlan}`
                : 'Passez au plan Studio pour la diffusion professionnelle.',
            },
          ],
        };
      case 'listener':
      default:
        return {
          icon: <Headphones className="w-5 h-5 text-[#00E640]" />,
          title: 'Espace Auditeur Premium',
          subtitle: t.auth.accountTypeDesc.listener,
          features: [
            {
              icon: <Download className="w-4 h-4 text-[#00E640]" />,
              label: 'Écoute hors connexion',
              detail: `${downloadedTrackIds.length} titre(s) disponible(s) hors ligne.`,
            },
            {
              icon: <Sparkles className="w-4 h-4 text-[#00E640]" />,
              label: 'Qualité sonore Kongo',
              detail: profile.isPremium
                ? 'Audio Studio 24-bit activé sur votre compte.'
                : 'Activez Kongofy Premium pour l’audio 24-bit sans publicité.',
            },
          ],
        };
    }
  };

  const role = renderRoleContent();

  return (
    <section className="rounded-3xl bg-gradient-to-br from-[#0D2718] via-[#121212] to-[#0E0E0E] border border-[#00E640]/20 p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#00E640]/15 border border-[#00E640]/30 flex items-center justify-center shrink-0">
            {role.icon}
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#00E640]">
              {t.profile.accountTypeFeaturesTitle}
            </p>
            <h3 className="text-base sm:text-lg font-bold font-display text-white">
              {role.title}
            </h3>
            <p className="text-xs text-zinc-400">{role.subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onEditRole}
            className="px-3.5 py-2 rounded-xl bg-[#191919] hover:bg-[#242424] border border-white/10 text-xs font-semibold text-zinc-200 transition-colors cursor-pointer"
          >
            {t.auth.accountTypeLabel}
          </button>
          {!profile.isPremium && (
            <button
              type="button"
              onClick={onOpenPremium}
              className="px-3.5 py-2 rounded-xl bg-[#00E640] text-[#050505] text-xs font-semibold hover:brightness-110 transition-all cursor-pointer"
            >
              Premium
            </button>
          )}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        {role.features.map((feat) => (
          <div
            key={feat.label}
            className="rounded-2xl bg-[#0C0C0C]/70 border border-white/[0.06] p-3.5 flex items-start gap-3"
          >
            <div className="mt-0.5 shrink-0">{feat.icon}</div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white">{feat.label}</p>
              <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">{feat.detail}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
