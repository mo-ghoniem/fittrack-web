'use client';

import { useState, useRef, useEffect } from 'react';
import { ChevronDown, LogOut, Settings } from 'lucide-react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useUserRole } from '@/hooks/useUserRole';
import { NotificationBell } from './NotificationBell';
import { Avatar } from '@/components/ui/Avatar';

interface HeaderProps {
  title: string;
  subtitle?: string;
}

export function Header({ title, subtitle }: HeaderProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const { role, loading } = useUserRole();
  const [userName, setUserName] = useState<string>('');
  const [userEmail, setUserEmail] = useState<string>('');

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        setUserName(
          user.user_metadata?.firstName
            ? `${user.user_metadata.firstName} ${user.user_metadata.lastName ?? ''}`.trim()
            : user.user_metadata?.name ?? '',
        );
        setUserEmail(user.email ?? '');
      }
    });
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const displayName = userName || userEmail;

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/login');
  };

  return (
    <header className="h-14 flex items-center justify-between pl-14 pr-4 sm:px-6 shrink-0 sticky top-0 z-30 bg-surface-base border-b border-surface-border">
      {/* Title */}
      <div className="min-w-0 flex items-baseline gap-3">
        <h1 className="text-[15px] font-semibold text-ink tracking-tight truncate">{title}</h1>
        {subtitle && <p className="hidden md:block text-xs text-ink-subtle truncate">{subtitle}</p>}
      </div>

      <div className="flex items-center gap-1">
        <NotificationBell />

        {/* Account menu */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setDropdownOpen((o) => !o)}
            aria-haspopup="menu"
            aria-expanded={dropdownOpen}
            className="flex items-center gap-2 h-8 pl-1 pr-2 rounded-md hover:bg-surface-700 active:translate-y-px transition-colors"
          >
            <Avatar name={displayName} size={24} />
            {!loading && (
              <span className="hidden sm:block text-[13px] text-ink max-w-[120px] truncate">
                {displayName}
              </span>
            )}
            <ChevronDown
              size={12}
              className={`text-ink-subtle hidden sm:block transition-transform duration-150 ${dropdownOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {dropdownOpen && (
            <div
              role="menu"
              className="absolute right-0 top-full mt-1.5 w-60 rounded-lg z-50 overflow-hidden animate-fade-in bg-surface-800 shadow-pop"
            >
              <div className="px-3.5 py-3 border-b border-surface-border">
                <p className="text-[13px] font-medium text-ink truncate">{userName || 'User'}</p>
                <p className="text-xs text-ink-subtle truncate">{userEmail}</p>
                {!loading && <p className="label mt-2">{role === 'coach' ? 'Coach' : role === 'admin' ? 'Admin' : 'Athlete'}</p>}
              </div>

              <div className="p-1">
                <Link
                  href="/dashboard/settings"
                  role="menuitem"
                  onClick={() => setDropdownOpen(false)}
                  className="w-full flex items-center gap-2.5 h-8 px-2.5 rounded-md text-[13px] text-ink-muted hover:text-ink hover:bg-surface-700 transition-colors"
                >
                  <Settings size={14} strokeWidth={1.7} />
                  Settings
                </Link>
                <button
                  role="menuitem"
                  onClick={handleSignOut}
                  className="w-full flex items-center gap-2.5 h-8 px-2.5 rounded-md text-[13px] text-ink-muted hover:text-red-400 hover:bg-red-500/10 transition-colors"
                >
                  <LogOut size={14} strokeWidth={1.7} />
                  Sign out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
