'use client';

import { useQuery } from '@tanstack/react-query';
import { Activity, TrendingUp, Users, ChevronRight, Trophy, Clock } from 'lucide-react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { StatCard } from '@/components/ui/StatCard';
import { Avatar } from '@/components/ui/Avatar';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { workoutsApi, assignedWorkoutsApi, statsApi } from '@/lib/api';
import { formatRelative, cn } from '@/lib/utils';
import { useUserRole } from '@/hooks/useUserRole';

function ActivityRow({ name, workout, time }: { name: string; workout: string; time: string }) {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <Avatar name={name} size={26} />
      <p className="text-[13px] font-medium text-ink truncate w-40 shrink-0">{name}</p>
      <p className="text-[13px] text-ink-muted truncate flex-1">{workout}</p>
      <span className="font-mono text-[11px] text-ink-subtle shrink-0 tabular-nums">{time}</span>
    </div>
  );
}

function TodayWorkoutCard() {
  const { data, isLoading } = useQuery({
    queryKey: ['today-workouts'],
    queryFn: () => assignedWorkoutsApi.getToday(),
    staleTime: 60_000,
  });

  const workouts: any[] = (data?.data as any)?.data ?? data?.data ?? [];
  const pending   = workouts.filter((w) => w.status === 'pending');
  const completed = workouts.filter((w) => w.status === 'completed');
  const total     = workouts.length;

  if (isLoading) {
    return <div className="rounded-lg h-28 shimmer" />;
  }

  const allDone = total > 0 && completed.length === total;

  return (
    <section className="rounded-lg border border-surface-border bg-surface-800">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-surface-border">
        <p className="label">Today</p>
        {total > 0 && (
          <p className="font-mono text-[11px] text-ink-subtle tabular-nums">
            {completed.length}/{total} done
          </p>
        )}
      </div>

      <div className="p-4 flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          {total === 0 ? (
            <>
              <p className="text-lg font-semibold tracking-tight text-ink">Rest day</p>
              <p className="text-[13px] text-ink-muted mt-0.5">Nothing is scheduled for today.</p>
            </>
          ) : (
            <>
              <p className="text-lg font-semibold tracking-tight text-ink">
                {allDone ? `All ${total} workout${total !== 1 ? 's' : ''} logged` : `${pending.length} to do`}
              </p>
              <ul className="mt-3 divide-y divide-surface-border border-y border-surface-border">
                {workouts.slice(0, 4).map((w: any) => (
                  <li key={w.id} className="flex items-center gap-3 py-2 text-[13px]">
                    <span
                      aria-hidden
                      className={cn('w-1.5 h-1.5 rounded-full shrink-0', w.status === 'completed' ? 'bg-emerald-400' : 'bg-primary-400')}
                    />
                    <span className={cn('truncate flex-1', w.status === 'completed' ? 'text-ink-subtle' : 'text-ink')}>{w.title}</span>
                    <span className="label">{w.status === 'completed' ? 'Logged' : 'Pending'}</span>
                  </li>
                ))}
              </ul>
              {total > 4 && <p className="text-xs text-ink-subtle mt-2">+{total - 4} more</p>}
            </>
          )}
        </div>
        <Link
          href="/dashboard/workouts"
          className="btn-lime shrink-0 inline-flex items-center gap-1 text-[13px] h-8 px-3 rounded-md"
        >
          {total === 0 ? 'Open plan' : allDone ? 'Review' : 'Start'}
          <ChevronRight size={14} strokeWidth={2.2} />
        </Link>
      </div>

      {total > 0 && (
        <div className="px-4 pb-4">
          <ProgressBar value={completed.length} max={total} variant="lime" size="sm" />
        </div>
      )}
    </section>
  );
}

export default function DashboardPage() {
  const { role } = useUserRole();
  const isCoach = role === 'coach';

  const { data: feed } = useQuery({
    queryKey: ['feed'],
    queryFn: () => workoutsApi.feed({ limit: 8 }),
  });

  const { data: stats } = useQuery({
    queryKey: ['stats', '30d'],
    queryFn: () => statsApi.get('30d'),
  });

  const recentWorkouts = feed?.data ?? [];

  const coachLinks = [
    { label: 'Planner', href: '/dashboard/planner', desc: 'Schedule workouts by day' },
    { label: 'Templates', href: '/dashboard/templates', desc: 'Reusable multi-day programs' },
    { label: 'Results Board', href: '/dashboard/results', desc: 'What athletes logged today' },
    { label: 'My Athletes', href: '/dashboard/athletes', desc: 'Roster and invitations' },
  ];
  const athleteLinks = [
    { label: 'My Workouts', href: '/dashboard/workouts', desc: 'Your schedule by day' },
    { label: 'Analytics', href: '/dashboard/analytics', desc: 'Volume, PRs and trends' },
  ];
  const links = isCoach ? coachLinks : athleteLinks;

  return (
    <div className="flex flex-col min-h-full">
      <Header title="Overview" subtitle={isCoach ? 'Coach' : 'Athlete'} />

      <main className="flex-1 p-6 overflow-y-auto">
        <div className="max-w-6xl mx-auto grid gap-6 xl:grid-cols-[minmax(0,1fr)_280px]">
          {/* Main column */}
          <div className="space-y-6 min-w-0">
            {!isCoach && <TodayWorkoutCard />}

            {/* Figures: one strip, hairline-divided */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-px rounded-lg overflow-hidden border border-surface-border bg-surface-border">
              <StatCard
                className="rounded-none border-0"
                label="Workouts · 30d"
                value={stats ? String(stats.workoutCount ?? 0) : '—'}
                icon={Activity}
              />
              <StatCard
                className="rounded-none border-0"
                label="Streak"
                value={stats ? `${stats.streak ?? 0}d` : '—'}
                icon={TrendingUp}
              />
              {isCoach ? (
                <StatCard className="rounded-none border-0" label="Athletes" value="—" icon={Users} />
              ) : (
                <StatCard
                  className="rounded-none border-0"
                  label="Personal records"
                  value={stats ? String(stats.personalRecords?.length ?? 0) : '—'}
                  icon={Trophy}
                />
              )}
            </div>

            {/* Recent activity */}
            <section className="rounded-lg border border-surface-border bg-surface-800 overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-surface-border">
                <p className="label">Recent activity</p>
                <Link
                  href="/dashboard/workouts"
                  className="text-xs text-ink-muted hover:text-ink transition-colors flex items-center gap-0.5"
                >
                  All workouts <ChevronRight size={12} />
                </Link>
              </div>
              <div className="divide-y divide-surface-border">
                {(recentWorkouts as any[]).length === 0 ? (
                  <EmptyState
                    icon={Clock}
                    title="No activity yet"
                    description="Completed workouts from you and your athletes show up here."
                  />
                ) : (
                  (recentWorkouts as any[]).map((w: any) => (
                    <ActivityRow
                      key={w.id}
                      name={w.user?.name ?? 'Unknown'}
                      workout={w.name}
                      time={formatRelative(w.completed_at ?? w.started_at)}
                    />
                  ))
                )}
              </div>
            </section>
          </div>

          {/* Side column: plain index of where to go */}
          <aside className="min-w-0">
            <p className="label mb-2 px-1">Go to</p>
            <nav className="rounded-lg border border-surface-border bg-surface-800 divide-y divide-surface-border overflow-hidden">
              {links.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group flex items-center gap-3 px-3.5 py-2.5 hover:bg-surface-700 active:bg-surface-600 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium text-ink">{item.label}</p>
                    <p className="text-xs text-ink-subtle truncate">{item.desc}</p>
                  </div>
                  <ChevronRight size={14} className="text-ink-dim group-hover:text-ink-muted group-hover:translate-x-0.5 transition-all" />
                </Link>
              ))}
            </nav>
          </aside>
        </div>
      </main>
    </div>
  );
}
