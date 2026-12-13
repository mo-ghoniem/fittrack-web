import { cn } from '@/lib/utils';

// Dense, hairline table. Column heads are mono labels; numbers align (tabular).
export function Table({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className="w-full overflow-x-auto rounded-lg border border-surface-border">
      <table className={cn('w-full text-[13px] bg-surface-800 tabular-nums', className)}>{children}</table>
    </div>
  );
}

export function Thead({ children }: { children: React.ReactNode }) {
  return <thead className="bg-surface-900 border-b border-surface-border">{children}</thead>;
}

export function Tbody({ children }: { children: React.ReactNode }) {
  return <tbody className="divide-y divide-surface-border">{children}</tbody>;
}

export function Th({ children, className }: { children: React.ReactNode; className?: string }) {
  return <th className={cn('label px-4 py-2.5 text-left font-medium', className)}>{children}</th>;
}

export function Td({ children, className, colSpan }: { children: React.ReactNode; className?: string; colSpan?: number }) {
  return (
    <td colSpan={colSpan} className={cn('px-4 py-2.5 text-ink align-middle', className)}>
      {children}
    </td>
  );
}

export function Tr({
  children,
  className,
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <tr
      className={cn('transition-colors', onClick && 'cursor-pointer hover:bg-surface-700', className)}
      onClick={onClick}
    >
      {children}
    </tr>
  );
}
