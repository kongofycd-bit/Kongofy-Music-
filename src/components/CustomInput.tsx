import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface CustomInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  icon?: React.ReactNode;
  error?: string;
  isPassword?: boolean;
  prefixText?: string;
}

export const CustomInput: React.FC<CustomInputProps> = ({
  label,
  icon,
  error,
  isPassword = false,
  prefixText,
  className = '',
  id,
  ...rest
}) => {
  const [showPassword, setShowPassword] = useState(false);
  const inputId = id || `input-${label.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={inputId}
        className="block text-xs font-medium text-[#A0A0A0] pl-1"
      >
        {label}
      </label>

      <div
        className={`relative flex items-center rounded-2xl bg-[#151515]/85 backdrop-blur-xl border transition-colors ${
          error
            ? 'border-red-500/70 focus-within:border-red-400'
            : 'border-white/[0.1] focus-within:border-[#00E640]'
        }`}
      >
        {icon && (
          <span className="pl-4 text-[#A0A0A0] shrink-0 pointer-events-none">
            {icon}
          </span>
        )}

        {prefixText && (
          <span className="pl-3.5 text-sm font-semibold text-[#00E640] select-none">
            {prefixText}
          </span>
        )}

        <input
          id={inputId}
          type={isPassword ? (showPassword ? 'text' : 'password') : rest.type || 'text'}
          className={`w-full h-12 bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none ${
            icon ? 'pl-3' : prefixText ? 'pl-1' : 'pl-4'
          } ${isPassword ? 'pr-12' : 'pr-4'} ${className}`}
          {...rest}
        />

        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center text-[#A0A0A0] hover:text-white transition-colors cursor-pointer"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        )}
      </div>

      {error && <p className="text-xs text-red-400 pl-1">{error}</p>}
    </div>
  );
};
