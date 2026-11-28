import type { ButtonHTMLAttributes } from 'react';
import { cx } from '../cx';

type Variant = 'primary' | 'accent' | 'outline' | 'ghost';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-900',
  accent: 'bg-accent text-on-accent hover:brightness-95',
  outline: 'bg-surface text-brand border-2 border-brand hover:bg-accent-50',
  ghost: 'bg-transparent text-brand hover:bg-accent-50',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  loading?: boolean;
  fullWidth?: boolean;
}

export function Button({ variant = 'primary', loading, fullWidth, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-control px-6 py-3 text-base font-bold transition',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        'disabled:cursor-not-allowed disabled:opacity-60',
        VARIANTS[variant],
        fullWidth && 'w-full',
        className,
      )}
    >
      {loading ? 'Please wait…' : children}
    </button>
  );
}

/** Same look as Button, for links (pass your router's Link via `as` in the app). */
export const buttonClasses = (variant: Variant = 'primary', extra?: string) =>
  cx('inline-flex items-center justify-center rounded-control px-6 py-3 text-base font-bold transition', VARIANTS[variant], extra);
