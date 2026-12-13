import { cn } from '@/lib/utils';

interface ProgressBarProps {
  value: number;
  max?: number;
  label?: string;
  showPercent?: boolean;
  /** `lime` is the accent; other variants render as neutral fills. */
  variant?: 'lime' | 'cyan' | 'violet' | 'orange';
  size?: 'sm' | 'md';
  className?: string;
}

export function ProgressBar({
  value,
  max = 100,
  label,
  showPercent = false,
  variant = 'lime',
  size = 'md',
  className,
}: ProgressBarProps) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));

  return (
    <div className={cn('w-full', className)}>
      {(label || showPercent) && (
        <div className="flex justify-between items-center mb-1.5">
          {label && <span className="text-xs text-ink-muted">{label}</span>}
          {showPercent && <span className="font-mono text-[11px] text-ink tabular-nums">{Math.round(pct)}%</span>}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        className={cn('w-full rounded-sm bg-surface-600 overflow-hidden', size === 'sm' ? 'h-1' : 'h-1.5')}
      >
        <div
          className={cn('h-full rounded-sm transition-[width] duration-500', variant === 'lime' ? 'bg-primary-400' : 'bg-ink-muted')}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
