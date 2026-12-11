import React from 'react';
import { ChevronRight } from 'lucide-react';

export type SettingsPageId =
  | 'personal-info'
  | 'edit-profile'
  | 'email'
  | 'password'
  | 'username'
  | 'language'
  | 'appearance'
  | 'dark-mode'
  | 'app-language'
  | 'audio-quality'
  | 'storage-management'
  | 'app-preferences'
  | 'notifications-push'
  | 'notifications-music'
  | 'notifications-artists'
  | 'notifications-albums'
  | 'notifications-playlists'
  | 'notifications-podcasts'
  | 'notifications-announcements'
  | 'notifications-premium'
  | 'privacy-account'
  | 'privacy-activity'
  | 'privacy-visibility'
  | 'privacy-blocked'
  | 'security-2fa'
  | 'security-devices'
  | 'security-sessions'
  | 'security-history'
  | 'security-recovery'
  | 'sub-premium'
  | 'sub-details'
  | 'sub-payment'
  | 'support-help'
  | 'support-contact'
  | 'support-report'
  | 'support-terms'
  | 'support-privacy'
  | 'support-about';

interface IosSectionGroupProps {
  title: string;
  children: React.ReactNode;
}

export const IosSectionGroup: React.FC<IosSectionGroupProps> = ({ title, children }) => (
  <section className="space-y-2">
    <h2 className="px-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400">
      {title}
    </h2>
    <div className="rounded-2xl bg-[#111111] border border-white/[0.07] divide-y divide-white/[0.06] overflow-hidden shadow-lg shadow-black/30">
      {children}
    </div>
  </section>
);

interface IosRowButtonProps {
  icon: React.ReactNode;
  label: string;
  value?: string;
  subtitle?: string;
  active?: boolean;
  danger?: boolean;
  badge?: string;
  onClick: () => void;
}

export const IosRowButton: React.FC<IosRowButtonProps> = ({
  icon,
  label,
  value,
  subtitle,
  active = false,
  danger = false,
  badge,
  onClick,
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
      active
        ? 'bg-[#00E640]/12'
        : danger
          ? 'hover:bg-red-500/10 active:bg-red-500/15'
          : 'hover:bg-[#181818] active:bg-[#1E1E1E]'
    }`}
  >
    <div className="flex items-center gap-3.5 min-w-0">
      <div
        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
          danger
            ? 'bg-red-500/15 text-red-400'
            : active
              ? 'bg-[#00E640] text-[#050505]'
              : 'bg-[#00E640]/15 text-[#00E640]'
        }`}
      >
        {icon}
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span
            className={`text-sm font-medium truncate ${
              danger ? 'text-red-400' : active ? 'text-[#00E640]' : 'text-white'
            }`}
          >
            {label}
          </span>
          {badge && (
            <span className="px-2 py-0.5 rounded-md bg-[#00E640]/15 border border-[#00E640]/30 text-[10px] font-semibold text-[#00E640] shrink-0">
              {badge}
            </span>
          )}
        </div>
        {subtitle && <p className="text-[11px] text-zinc-400 truncate mt-0.5">{subtitle}</p>}
      </div>
    </div>

    <div className="flex items-center gap-2 shrink-0 max-w-[44%]">
      {value && <span className="text-xs text-zinc-400 truncate">{value}</span>}
      <ChevronRight
        className={`w-4 h-4 shrink-0 ${
          danger ? 'text-red-400/70' : active ? 'text-[#00E640]' : 'text-zinc-500'
        }`}
      />
    </div>
  </button>
);

interface IosToggleProps {
  checked: boolean;
  disabled?: boolean;
  label: string;
  description?: string;
  onToggle: () => void;
}

export const IosSwitchRow: React.FC<IosToggleProps> = ({
  checked,
  disabled = false,
  label,
  description,
  onToggle,
}) => (
  <div className="flex items-center justify-between gap-4 py-3.5">
    <div className="min-w-0">
      <p className="text-sm font-medium text-white">{label}</p>
      {description && <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">{description}</p>}
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={onToggle}
      className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer disabled:opacity-50 ${
        checked ? 'bg-[#00E640]' : 'bg-[#2A2A2A]'
      }`}
    >
      <span
        className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);

interface IosInlineToggleRowProps {
  icon: React.ReactNode;
  label: string;
  subtitle?: string;
  checked: boolean;
  disabled?: boolean;
  onToggle: () => void;
}

export const IosInlineToggleRow: React.FC<IosInlineToggleRowProps> = ({
  icon,
  label,
  subtitle,
  checked,
  disabled = false,
  onToggle,
}) => (
  <div className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3">
    <div className="flex items-center gap-3.5 min-w-0">
      <div className="w-8 h-8 rounded-xl bg-[#00E640]/15 text-[#00E640] flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-sm font-medium text-white truncate">{label}</p>
        {subtitle && <p className="text-[11px] text-zinc-400 truncate mt-0.5">{subtitle}</p>}
      </div>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={onToggle}
      className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer disabled:opacity-50 ${
        checked ? 'bg-[#00E640]' : 'bg-[#2A2A2A]'
      }`}
    >
      <span
        className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);
