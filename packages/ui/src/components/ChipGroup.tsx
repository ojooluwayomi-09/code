import { cx } from '../cx';

export interface ChipGroupProps<V extends string> {
  label: string;
  options: readonly { value: V; label: string }[];
  selected: readonly V[];
  onChange: (next: V[]) => void;
  hint?: string;
  error?: string;
  size?: 'md' | 'sm';
}

/** Multi-select as toggle chips. Each chip is a real checkbox for keyboards and screen readers. */
export function ChipGroup<V extends string>({ label, options, selected, onChange, hint, error, size = 'md' }: ChipGroupProps<V>) {
  const toggle = (v: V) => onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 text-sm font-bold text-ink">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = selected.includes(o.value);
          return (
            <label
              key={o.value}
              className={cx(
                'cursor-pointer rounded-full border-2 font-medium transition select-none',
                'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent',
                size === 'sm' ? 'px-3 py-1 text-sm' : 'px-4 py-2 text-[15px]',
                on ? 'border-brand bg-brand text-white' : 'border-line bg-surface text-ink hover:border-brand',
              )}
            >
              <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(o.value)} />
              {on ? '✓ ' : ''}{o.label}
            </label>
          );
        })}
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : hint ? <p className="text-sm text-ink-muted">{hint}</p> : null}
    </fieldset>
  );
}
