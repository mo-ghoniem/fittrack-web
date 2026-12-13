'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  UserCheck,
  Activity,
  BarChart3,
  Settings,
  LogOut,
  ClipboardList,
  CreditCard,
  Menu,
  X,
  ClipboardCheck,
  CalendarDays,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '@/lib/supabase';
import { useUserRole } from '@/hooks/useUserRole';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  coachOnly?: boolean;
  athleteOnly?: boolean;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/dashboard/athletes', label: 'My Athletes', icon: UserCheck, coachOnly: true },
  { href: '/dashboard/planner', label: 'Planner', icon: CalendarDays, coachOnly: true },
  { href: '/dashboard/templates', label: 'Templates', icon: ClipboardList, coachOnly: true },
  { href: '/dashboard/results', label: 'Results Board', icon: ClipboardCheck, coachOnly: true },
  { href: '/dashboard/users', label: 'All Users', icon: Users, adminOnly: true },
  { href: '/dashboard/workouts', label: 'My Workouts', icon: Activity, athleteOnly: true },
  { href: '/dashboard/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/dashboard/subscriptions', label: 'Subscriptions', icon: CreditCard, coachOnly: true },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings },
];

export function Sidebar() {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { role, loading } = useUserRole();

  const isCoach = role === 'coach';
  const isAdmin = role === 'admin';

  const visibleItems = NAV_ITEMS.filter(
    (item) =>
      (!item.adminOnly || isAdmin) &&
      (!item.coachOnly || isCoach || isAdmin) &&
      (!item.athleteOnly || (!isCoach && !isAdmin)),
  );

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/login');
  };

  const roleLabel = isAdmin ? 'Admin' : isCoach ? 'Coach' : 'Athlete';

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        aria-label="Open navigation"
        className="md:hidden fixed top-2.5 left-3 z-40 grid place-items-center w-8 h-8 rounded-md bg-surface-800 border border-surface-border-strong text-ink-muted hover:text-ink hover:bg-surface-700 active:translate-y-px transition-colors"
      >
        <Menu size={16} />
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 bg-black/70 z-50 md:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-56 flex flex-col bg-surface-900 border-r border-surface-border',
          'transition-transform duration-200 md:relative md:translate-x-0 shrink-0 h-[100dvh]',
          isOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        {/* Wordmark */}
        <div className="h-14 px-4 flex items-center justify-between border-b border-surface-border">
          <div className="flex items-center gap-2.5">
            <span aria-hidden className="block w-2.5 h-2.5 rounded-[2px] bg-primary-400" />
            <span className="text-[15px] font-semibold tracking-tight text-ink">FitTrack</span>
            <span className="label">{loading ? '' : roleLabel}</span>
          </div>
          <button
            aria-label="Close navigation"
            className="md:hidden text-ink-subtle hover:text-ink p-1 rounded-md hover:bg-surface-700 transition-colors"
            onClick={() => setIsOpen(false)}
          >
            <X size={16} />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-2 py-3 space-y-px overflow-y-auto scrollbar-hide">
          {visibleItems.map(({ href, label, icon: Icon }) => {
            const active =
              href === '/dashboard'
                ? pathname === '/dashboard'
                : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setIsOpen(false)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex items-center gap-2.5 h-8 px-2.5 rounded-md text-[13px] transition-colors',
                  active
                    ? 'bg-surface-700 text-ink font-medium'
                    : 'text-ink-muted hover:text-ink hover:bg-surface-800',
                )}
              >
                {active && <span aria-hidden className="absolute -left-2 top-1.5 bottom-1.5 w-0.5 rounded-full bg-primary-400" />}
                <Icon size={15} strokeWidth={1.7} />
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Account */}
        <div className="p-2 border-t border-surface-border">
          <button
            onClick={handleSignOut}
            className="flex items-center gap-2.5 h-8 px-2.5 w-full rounded-md text-[13px] text-ink-subtle hover:text-ink hover:bg-surface-800 transition-colors"
          >
            <LogOut size={15} strokeWidth={1.7} />
            Sign out
          </button>
        </div>
      </aside>
    </>
  );
}
