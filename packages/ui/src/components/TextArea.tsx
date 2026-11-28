import { forwardRef, useId, type TextareaHTMLAttributes } from 'react';
import { cx } from '../cx';

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hint?: string;
  error?: string;
}

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea({ label, hint, error, className, id, maxLength, value, ...rest }, ref) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const count = typeof value === 'string' ? value.length : 0;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-bold text-ink">{label}</label>
      <textarea
        ref={ref}
        id={inputId}
        value={value}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
        {...rest}
        className={cx(
          'min-h-28 rounded-control border bg-surface px-4 py-3 text-base text-ink placeholder:text-ink-subtle',
          'focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20',
          error ? 'border-danger' : 'border-line',
          className,
        )}
      />
      <div className="flex justify-between gap-4 text-sm">
        {error ? <p id={`${inputId}-error`} className="text-danger">{error}</p> : <p id={`${inputId}-hint`} className="text-ink-muted">{hint}</p>}
        {maxLength ? <span className="shrink-0 text-ink-subtle">{count}/{maxLength}</span> : null}
      </div>
    </div>
  );
});
