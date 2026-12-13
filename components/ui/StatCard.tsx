import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  change?: string;
  changeType?: 'up' | 'down' | 'neutral';
  /** Kept for backwards compatibility — stat cards are neutral now. */
  color?: string;
  href?: string;
  className?: string;
}

/**
 * A figure, not a decoration: mono label, large tabular number, hairline border.
 * No tinted icon tile — the icon is a quiet marker in the corner.
 */
export function StatCard({ label, value, icon: Icon, change, changeType = 'neutral', className }: StatCardProps) {
  return (
    <div className={cn('rounded-lg border border-surface-border bg-surface-800 p-4 transition-colors hover:border-surface-border-strong', className)}>
      <div className="flex items-center justify-between">
        <p className="label">{label}</p>
        <Icon size={14} strokeWidth={1.6} className="text-ink-dim" />
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        <p className="text-[28px] leading-none font-semibold text-ink tracking-tight tabular-nums">{value}</p>
        {change && (
          <span
            className={cn(
              'font-mono text-[11px] tabular-nums',
              changeType === 'up' && 'text-emerald-400',
              changeType === 'down' && 'text-red-400',
              changeType === 'neutral' && 'text-ink-subtle',
            )}
          >
            {change}
          </span>
        )}
      </div>
    </div>
  );
}
