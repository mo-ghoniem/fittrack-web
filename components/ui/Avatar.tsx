import { cn } from '@/lib/utils';

interface AvatarProps {
  name?: string | null;
  size?: number;
  className?: string;
}

/** Monochrome initials tile — identity without a rainbow of colours. */
export function Avatar({ name, size = 32, className }: AvatarProps) {
  const display = name?.trim() || '?';
  const initials = display
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
  const fontSize = Math.max(9, Math.round(size * 0.4));

  return (
    <div
      className={cn(
        'rounded-md shrink-0 flex items-center justify-center font-semibold select-none',
        'bg-surface-600 text-ink-muted border border-surface-border-strong',
        className,
      )}
      style={{ width: size, height: size, fontSize }}
    >
      {initials}
    </div>
  );
}
