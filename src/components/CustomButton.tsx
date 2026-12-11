import React from 'react';
import { Loader2 } from 'lucide-react';

interface CustomButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  loading?: boolean;
  variant?: 'primary' | 'secondary' | 'ghost';
  icon?: React.ReactNode;
}

export const CustomButton: React.FC<CustomButtonProps> = ({
  label,
  loading = false,
  variant = 'primary',
  icon,
  disabled,
  className = '',
  type = 'button',
  ...rest
}) => {
  const isDisabled = disabled || loading;

  const baseStyles =
    'w-full min-h-[52px] px-6 rounded-2xl font-display font-semibold text-sm tracking-wide flex items-center justify-center gap-2.5 transition-all duration-200 cursor-pointer active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap';

  const variantStyles =
    variant === 'primary'
      ? 'bg-gradient-to-r from-[#00E640] via-[#00C837] to-[#00992A] text-white shadow-[0_12px_30px_rgba(0,230,64,0.28)] hover:shadow-[0_14px_34px_rgba(0,230,64,0.42)] hover:brightness-105'
      : variant === 'secondary'
        ? 'bg-[#151515]/90 backdrop-blur-md text-white border border-white/15 hover:bg-white/10 hover:border-white/25'
        : 'bg-transparent text-[#A0A0A0] hover:text-white';

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`${baseStyles} ${variantStyles} ${className}`}
      {...rest}
    >
      {loading ? (
        <Loader2 className="w-5 h-5 animate-spin" />
      ) : (
        <>
          {icon}
          <span>{label}</span>
        </>
      )}
    </button>
  );
};
