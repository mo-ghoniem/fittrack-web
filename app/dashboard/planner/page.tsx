'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Header } from '@/components/layout/Header';
import { CoachGuard } from '@/components/layout/CoachGuard';
import { PlannerBoard, type PlannerAdapter } from '@/components/planner/PlannerBoard';
import { coachingApi, plannerApi } from '@/lib/api';

export default function PlannerPage() {
  const [athleteId, setAthleteId] = useState('');

  const { data: athletesRes } = useQuery({ queryKey: ['coach-athletes'], queryFn: coachingApi.getMyAthletes });
  const athletes: any[] = athletesRes?.data ?? [];
  const activeAthlete = athleteId || athletes[0]?.athleteId || '';

  const adapter = useMemo<PlannerAdapter>(() => ({
    key: ['planner', activeAthlete],
    load: async (from, to) => (await plannerApi.getRange(activeAthlete, from, to)).data ?? [],
    create: (date, dto) => plannerApi.create({ athleteId: activeAthlete, scheduledDate: date, ...dto }),
    bulk: (items) =>
      plannerApi.bulk(items.map((i) => ({
        athleteId: i.athleteId ?? activeAthlete,
        scheduledDate: i.date,
        title: i.title,
        description: i.description ?? undefined,
        blocks: i.blocks ?? undefined,
      }))),
    update: (id, { date, ...rest }) => plannerApi.update(id, { ...(date ? { scheduledDate: date } : {}), ...rest }),
    remove: (id) => plannerApi.remove(id),
  }), [activeAthlete]);

  return (
    <CoachGuard>
      <div className="flex flex-col min-h-full">
        <Header title="Planner" subtitle="Plan, reorder, copy and scale workouts" />
        <main className="flex-1 p-6 overflow-x-auto">
          <PlannerBoard
            adapter={adapter}
            enabled={!!activeAthlete}
            emptyMessage="Add an athlete first (My Athletes) to start planning."
            athletes={athletes}
            defaultAthlete={activeAthlete}
            resetKey={activeAthlete}
            leading={
              <select
                value={activeAthlete}
                onChange={(e) => setAthleteId(e.target.value)}
                className="border border-surface-border-strong rounded-lg px-3 py-2 text-sm bg-surface-700 text-ink"
              >
                {athletes.length === 0 && <option value="">No athletes</option>}
                {athletes.map((a) => (
                  <option key={a.athleteId} value={a.athleteId}>{a.profile?.name ?? a.athleteId}</option>
                ))}
              </select>
            }
          />
        </main>
      </div>
    </CoachGuard>
  );
}
