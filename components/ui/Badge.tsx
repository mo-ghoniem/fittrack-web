import { cn } from '@/lib/utils';

type BadgeVariant = 'default' | 'success' | 'warning' | 'error' | 'info' | 'lime' | 'violet';

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  dot?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

// Hairline tags: tinted text and border, barely-there fill. Status colours are
// semantic only; the accent appears for `lime` (kept as the variant name).
const variantMap: Record<BadgeVariant, string> = {
  default: 'bg-surface-700 text-ink-muted border-surface-border-strong',
  success: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25',
  warning: 'bg-amber-500/10 text-amber-300 border-amber-500/25',
  error: 'bg-red-500/10 text-red-300 border-red-500/25',
  info: 'bg-surface-700 text-ink border-surface-border-strong',
  lime: 'bg-primary-400/10 text-primary-300 border-primary-400/30',
  violet: 'bg-surface-700 text-ink-muted border-surface-border-strong',
};

const dotColorMap: Record<BadgeVariant, string> = {
  default: 'bg-ink-subtle',
  success: 'bg-emerald-400',
  warning: 'bg-amber-400',
  error: 'bg-red-400',
  info: 'bg-ink-muted',
  lime: 'bg-primary-400',
  violet: 'bg-ink-subtle',
};

export function Badge({ children, variant = 'default', dot = false, size = 'md', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded border font-medium tabular-nums whitespace-nowrap',
        size === 'sm' ? 'px-1.5 py-px text-[10px]' : 'px-1.5 py-0.5 text-[11px]',
        variantMap[variant],
        className,
      )}
    >
      {dot && <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', dotColorMap[variant])} />}
      {children}
    </span>
  );
}
