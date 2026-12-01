import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { audioManager } from '../game/managers/audioManager';

interface HorrorButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost';
  active?: boolean;
  ref?: Ref<HTMLButtonElement>;
  children: ReactNode;
}

export function HorrorButton({
  variant = 'secondary',
  active = false,
  className = '',
  children,
  onClick,
  onMouseEnter,
  ref,
  ...rest
}: HorrorButtonProps) {
  const base =
    'group inline-flex items-center justify-between gap-3 rounded-md px-5 py-3 text-sm font-semibold tracking-wide transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#05070b] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

  const variantClasses =
    variant === 'primary'
      ? 'bg-red-700 text-slate-50 border border-red-500/70 hover:bg-red-600 shadow-lg shadow-red-950/40'
      : variant === 'ghost'
        ? 'bg-transparent text-slate-300 border border-slate-800 hover:border-slate-600 hover:bg-slate-900/70 hover:text-slate-100'
        : 'bg-[#0b101b]/90 text-slate-100 border border-slate-700/80 hover:border-red-500/70 hover:bg-[#131b2b]';

  const activeClasses = active
    ? 'ring-2 ring-red-500/80 border-red-500/80 bg-[#141c2c]'
    : '';

  return (
    <button
      ref={ref}
      type="button"
      className={`${base} ${variantClasses} ${activeClasses} ${className}`}
      onMouseEnter={(e) => {
        audioManager.playUiHover();
        onMouseEnter?.(e);
      }}
      onClick={(e) => {
        audioManager.playUiConfirm();
        onClick?.(e);
      }}
      {...rest}
    >
      {children}
    </button>
  );
}
