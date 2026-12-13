'use client';

import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus, Trash2, Loader2, ClipboardList, ChevronRight,
  Users, X, Check, Send, ArrowLeft, Calendar,
  BarChart2, Copy,
} from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { CoachGuard } from '@/components/layout/CoachGuard';
import { Badge } from '@/components/ui/Badge';
import { templatesApi, coachingApi } from '@/lib/api';
import { PlannerBoard, type PlannerAdapter } from '@/components/planner/PlannerBoard';

/* ═══════════════════════════════════════════════════════════════
   DATE HELPERS
═══════════════════════════════════════════════════════════════ */

function toDateStr(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function addDays(d: Date, n: number) {
  const r = new Date(d); r.setDate(r.getDate() + n); return r;
}
function diffDays(a: Date, b: Date) {
  return Math.round((a.getTime() - b.getTime()) / 86400000);
}
function formatDisplayDate(d: Date) {
  return d.toLocaleDateString('en-US', { weekday:'long', month:'long', day:'numeric', year:'numeric' });
}

// Day index relative to program start (1-based)
function dateToDayIndex(date: Date, programStart: Date) {
  return diffDays(date, programStart) + 1;
}
function dayIndexToDate(dayIndex: number, programStart: Date) {
  return addDays(programStart, dayIndex - 1);
}

/* ═══════════════════════════════════════════════════════════════
   BLOCK EDITOR
═══════════════════════════════════════════════════════════════ */

type TimerMode = 'amrap' | 'emom' | 'tabata' | 'for_time' | 'stopwatch';

interface TimerConfig {
  mode: TimerMode;
  /** Minutes for AMRAP / For Time time cap (default 20) */
  timeCap?: number;
  /** Total minutes for EMOM (default 20) */
  emomMinutes?: number;
  /** Minutes per EMOM round/interval (default 1, e.g. 2 = every 2 min) */
  emomInterval?: number;
  /** Tabata work duration in seconds (default 20) */
  tabataWork?: number;
  /** Tabata rest duration in seconds (default 10) */
  tabataRest?: number;
  /** Number of Tabata rounds (default 8) */
  tabataRounds?: number;
}

interface BlockScaling {
  rx?: string;     // Standard / As Prescribed
  scaled?: string; // Scaled / Modification
  rxPlus?: string; // Elite / RX+
}

interface Block {
  name: string;
  description: string;
  videoUrl: string;
  isTracked?: boolean;
  scoreType?: 'weight' | 'time' | 'reps' | 'rounds';
  timer?: TimerConfig;
  scaling?: BlockScaling;
}

const SCORE_TYPE_OPTIONS: { value: Block['scoreType']; label: string }[] = [
  { value: 'weight', label: 'Weight (kg)' },
  { value: 'time',   label: 'Time (fastest)' },
  { value: 'reps',   label: 'Reps (most)' },
  { value: 'rounds', label: 'Rounds (most)' },
];

const TIMER_MODE_OPTIONS: { value: TimerMode; label: string; icon: string; hint: string }[] = [
  { value: 'amrap',     label: 'AMRAP',      icon: '🔄', hint: 'Countdown from time cap' },
  { value: 'emom',      label: 'EMOM',       icon: '⏱️', hint: 'Every Minute On the Minute' },
  { value: 'tabata',    label: 'Tabata',     icon: '🔥', hint: '20s work / 10s rest × 8' },
  { value: 'for_time',  label: 'For Time',   icon: '⚡', hint: 'Count up with optional cap' },
  { value: 'stopwatch', label: 'Stopwatch',  icon: '🕐', hint: 'Simple stopwatch' },
];

function Checkbox({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return (
    <button
      type="button"
      onClick={onChange}
      className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${
        checked ? 'bg-primary-600 border-primary-600' : 'border-slate-300 hover:border-primary-400'
      }`}
    >
      {checked && <Check size={10} className="text-white" />}
    </button>
  );
}

function BlockEditor({ blocks, onChange }: { blocks: Block[]; onChange:(b:Block[])=>void }) {
  function update(i: number, patch: Partial<Block>) {
    const b = [...blocks];
    b[i] = { ...b[i], ...patch };
    onChange(b);
  }

  function updateTimer(i: number, patch: Partial<TimerConfig>) {
    const existing = blocks[i].timer ?? { mode: 'amrap', timeCap: 20 };
    update(i, { timer: { ...existing, ...patch } });
  }

  return (
    <div className="space-y-3">
      {blocks.map((block, i) => {
        const hasTimer = !!block.timer;
        const timerMode = block.timer?.mode ?? 'amrap';
        const modeInfo = TIMER_MODE_OPTIONS.find(m => m.value === timerMode)!;

        return (
          <div key={i} className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
            {/* Block header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Block {i+1}</span>
                {block.isTracked && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-primary-100 text-primary-700 border border-primary-200">
                    <BarChart2 size={9}/> Tracked
                  </span>
                )}
                {hasTimer && (() => {
                  let detail = '';
                  if (timerMode === 'amrap' || timerMode === 'for_time') {
                    detail = ` · ${block.timer?.timeCap ?? 20} min`;
                  } else if (timerMode === 'emom') {
                    const interval = block.timer?.emomInterval ?? 1;
                    const total    = block.timer?.emomMinutes  ?? 20;
                    detail = interval > 1
                      ? ` · E${interval}MOM · ${total} min`
                      : ` · ${total} min`;
                  } else if (timerMode === 'tabata') {
                    const w = block.timer?.tabataWork   ?? 20;
                    const r = block.timer?.tabataRest   ?? 10;
                    const n = block.timer?.tabataRounds ?? 8;
                    detail = ` · ${w}s/${r}s × ${n}`;
                  }
                  return (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                      {modeInfo.icon} {modeInfo.label}{detail}
                    </span>
                  );
                })()}
              </div>
              <button type="button" onClick={() => onChange(blocks.filter((_,idx)=>idx!==i))}
                className="text-slate-400 hover:text-red-500 transition-colors">
                <X size={13}/>
              </button>
            </div>

            {/* Block fields */}
            <input
              value={block.name}
              onChange={e => update(i, { name: e.target.value })}
              placeholder="e.g. 21-15-9 Thrusters + Pull-ups"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
            <textarea
              value={block.description}
              onChange={e => update(i, { description: e.target.value })}
              placeholder="Description / instructions… Use @75% for percentage-based weights"
              rows={4}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 resize-y"
            />
            <input
              value={block.videoUrl}
              onChange={e => update(i, { videoUrl: e.target.value })}
              placeholder="Video URL (optional)"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            />

            {/* ── Track for analytics ─────────────────────────────── */}
            <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
              <Checkbox
                checked={!!block.isTracked}
                onChange={() => update(i, { isTracked: !block.isTracked, scoreType: !block.isTracked ? 'weight' : undefined })}
              />
              <span className="text-xs text-slate-600 font-medium select-none">Track for analytics</span>
              {block.isTracked && (
                <select
                  value={block.scoreType ?? 'weight'}
                  onChange={e => update(i, { scoreType: e.target.value as Block['scoreType'] })}
                  className="ml-auto text-xs border border-primary-200 bg-primary-50 text-primary-700 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-primary-500 font-medium"
                >
                  {SCORE_TYPE_OPTIONS.map(o => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              )}
            </div>

            {/* ── Include Timer ────────────────────────────────────── */}
            <div className="border-t border-slate-100 pt-2 space-y-2">
              <div className="flex items-center gap-2">
                <Checkbox
                  checked={hasTimer}
                  onChange={() => update(i, {
                    timer: hasTimer ? undefined : { mode: 'amrap' as TimerMode, timeCap: 20 },
                  })}
                />
                <span className="text-xs text-slate-600 font-medium select-none">Include timer</span>
              </div>

              {hasTimer && (
                <div className="ml-6 space-y-2.5 animate-fadeIn">
                  {/* Timer mode selector */}
                  <div className="grid grid-cols-5 gap-1">
                    {TIMER_MODE_OPTIONS.map(opt => (
                      <button
                        key={opt.value}
                        type="button"
                        title={opt.hint}
                        onClick={() => updateTimer(i, { mode: opt.value })}
                        className={`flex flex-col items-center gap-0.5 py-1.5 px-1 rounded-lg border text-[10px] font-semibold transition-colors ${
                          timerMode === opt.value
                            ? 'border-amber-400 bg-amber-50 text-amber-700'
                            : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-700'
                        }`}
                      >
                        <span className="text-base leading-none">{opt.icon}</span>
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {/* Hint text */}
                  <p className="text-[11px] text-slate-400 italic">{modeInfo.hint}</p>

                  {/* Mode-specific config */}
                  {(timerMode === 'amrap' || timerMode === 'for_time') && (
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-slate-600 font-medium shrink-0">Time cap</label>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={1} max={120}
                          value={block.timer?.timeCap ?? 20}
                          onChange={e => updateTimer(i, { timeCap: Math.max(1, parseInt(e.target.value) || 20) })}
                          className="w-16 px-2 py-1 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400 text-center font-semibold"
                        />
                        <span className="text-xs text-slate-500">min</span>
                      </div>
                    </div>
                  )}

                  {timerMode === 'emom' && (() => {
                    const interval  = block.timer?.emomInterval ?? 1;
                    const total     = block.timer?.emomMinutes  ?? 20;
                    const rounds    = Math.floor(total / interval);
                    return (
                      <div className="space-y-2">
                        <div className="flex items-center gap-3 flex-wrap">
                          <div className="flex items-center gap-1.5">
                            <label className="text-xs text-slate-600 font-medium shrink-0">Every</label>
                            <input
                              type="number" min={1} max={10}
                              value={interval}
                              onChange={e => updateTimer(i, { emomInterval: Math.max(1, parseInt(e.target.value) || 1) })}
                              className="w-14 px-2 py-1 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400 text-center font-semibold"
                            />
                            <span className="text-xs text-slate-500">min</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <label className="text-xs text-slate-600 font-medium shrink-0">Total</label>
                            <input
                              type="number" min={1} max={120}
                              value={total}
                              onChange={e => updateTimer(i, { emomMinutes: Math.max(1, parseInt(e.target.value) || 20) })}
                              className="w-14 px-2 py-1 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400 text-center font-semibold"
                            />
                            <span className="text-xs text-slate-500">min</span>
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-400">
                          = {rounds} round{rounds !== 1 ? 's' : ''} · {interval} min each
                        </p>
                      </div>
                    );
                  })()}

                  {timerMode === 'tabata' && (() => {
                    const work   = block.timer?.tabataWork   ?? 20;
                    const rest   = block.timer?.tabataRest   ?? 10;
                    const rounds = block.timer?.tabataRounds ?? 8;
                    const totalSec = rounds * (work + rest);
                    const totalMin = Math.floor(totalSec / 60);
                    const totalRemSec = totalSec % 60;
                    return (
                      <div className="space-y-2">
                        <div className="flex items-center gap-3 flex-wrap">
                          <div className="flex items-center gap-1.5">
                            <label className="text-xs text-emerald-700 font-medium shrink-0">Work</label>
                            <input
                              type="number" min={5} max={300}
                              value={work}
                              onChange={e => updateTimer(i, { tabataWork: Math.max(5, parseInt(e.target.value) || 20) })}
                              className="w-14 px-2 py-1 text-sm border border-emerald-200 bg-emerald-50 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-400 text-center font-semibold text-emerald-800"
                            />
                            <span className="text-xs text-slate-500">s</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <label className="text-xs text-blue-700 font-medium shrink-0">Rest</label>
                            <input
                              type="number" min={5} max={300}
                              value={rest}
                              onChange={e => updateTimer(i, { tabataRest: Math.max(5, parseInt(e.target.value) || 10) })}
                              className="w-14 px-2 py-1 text-sm border border-blue-200 bg-blue-50 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 text-center font-semibold text-blue-800"
                            />
                            <span className="text-xs text-slate-500">s</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <label className="text-xs text-slate-600 font-medium shrink-0">Rounds</label>
                            <input
                              type="number" min={1} max={100}
                              value={rounds}
                              onChange={e => updateTimer(i, { tabataRounds: Math.max(1, parseInt(e.target.value) || 8) })}
                              className="w-14 px-2 py-1 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400 text-center font-semibold"
                            />
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-400">
                          Total: {totalMin > 0 ? `${totalMin}m ` : ''}{totalRemSec > 0 ? `${totalRemSec}s` : ''}
                          {' '}· {work}s work / {rest}s rest × {rounds}
                        </p>
                      </div>
                    );
                  })()}

                  {timerMode === 'stopwatch' && (
                    <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                      <span className="text-sm">🕐</span>
                      <span>Simple count-up stopwatch — no time limit</span>
                    </div>
                  )}
                </div>
              )}

              {/* ── Scaling variants (RX / Scaled / RX+) ── */}
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="flex items-center justify-between px-3 py-2 bg-slate-50 border-b border-slate-200">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">Scaling options</span>
                  <span className="text-[10px] text-slate-400">Describe each level — athletes pick when logging</span>
                </div>
                <div className="p-3 space-y-2">
                  {([
                    { key: 'rxPlus', label: 'RX+', color: 'border-purple-200 bg-purple-50 focus:ring-purple-400', badge: 'bg-purple-100 text-purple-700', emoji: '⚡' },
                    { key: 'rx',     label: 'RX',  color: 'border-emerald-200 bg-emerald-50 focus:ring-emerald-400', badge: 'bg-emerald-100 text-emerald-700', emoji: '✅' },
                    { key: 'scaled', label: 'Scaled', color: 'border-amber-200 bg-amber-50 focus:ring-amber-400', badge: 'bg-amber-100 text-amber-700', emoji: '🔧' },
                  ] as const).map(({ key, label, color, badge, emoji }) => (
                    <div key={key} className="flex items-start gap-2">
                      <span className={`mt-1.5 shrink-0 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold ${badge}`}>
                        {emoji} {label}
                      </span>
                      <input
                        type="text"
                        value={(block.scaling as any)?.[key] ?? ''}
                        onChange={e => update(i, { scaling: { ...block.scaling, [key]: e.target.value } })}
                        placeholder={
                          key === 'rxPlus' ? 'e.g. 100 kg / strict pull-ups'
                          : key === 'rx'   ? 'e.g. 70 kg / kipping pull-ups'
                          :                  'e.g. 40 kg / ring rows'
                        }
                        className={`flex-1 px-2.5 py-1.5 text-xs border rounded-lg focus:outline-none focus:ring-2 ${color}`}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   WORKOUT DIALOG  (add / edit a workout on a date)
═══════════════════════════════════════════════════════════════ */
function WorkoutDialog({
  date, dayIndex, existingWorkout, templateId, onClose,
}: {
  date: Date; dayIndex: number; existingWorkout?: any;
  templateId: string; onClose: ()=>void;
}) {
  const qc = useQueryClient();
  const isEdit = !!existingWorkout;
  const [title, setTitle]       = useState(existingWorkout?.title ?? '');
  const [desc,  setDesc]        = useState(existingWorkout?.description ?? '');
  const [blocks,setBlocks]      = useState<Block[]>(existingWorkout?.blocks ?? [{ name: '', description: '', videoUrl: '' }]);
  const [error, setError]       = useState('');

  const saveMutation = useMutation({
    mutationFn: () => {
      const resolvedTitle = title.trim() || `Day ${dayIndex}`;
      return isEdit
        ? templatesApi.updateWorkout(templateId, existingWorkout.id, { title: resolvedTitle, description: desc || undefined, blocks })
        : templatesApi.addWorkout(templateId, { dayIndex, title: resolvedTitle, description: desc || undefined, blocks });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['template', templateId] });
      onClose();
    },
    onError: (err:any) => setError(err?.response?.data?.message ?? 'Failed to save'),
  });

  const deleteMutation = useMutation({
    mutationFn: () => templatesApi.removeWorkout(templateId, existingWorkout.id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['template', templateId] }); onClose(); },
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-surface-800 rounded-lg border border-surface-border-strong shadow-pop w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-primary-600 uppercase tracking-wide">
              Day {dayIndex}
            </p>
            <h2 className="font-semibold text-slate-900">{formatDisplayDate(date)}</h2>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 rounded-lg"><X size={16}/></button>
        </div>

        <form onSubmit={e=>{e.preventDefault();setError('');saveMutation.mutate();}}
          className="p-6 space-y-4">
          {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">{error}</div>}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Workout title</label>
            <input value={title} onChange={e=>setTitle(e.target.value)} placeholder={`Day ${dayIndex}`}
              autoFocus
              className="w-full px-4 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"/>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Description</label>
            <textarea value={desc} onChange={e=>setDesc(e.target.value)} placeholder="Optional…" rows={2}
              className="w-full px-4 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 resize-y"/>
          </div>
          <div>
            <BlockEditor blocks={blocks} onChange={setBlocks}/>
          </div>

          <div className="flex gap-3 pt-1">
            {isEdit && (
              <button type="button" onClick={()=>{ if(confirm('Delete this workout?')) deleteMutation.mutate(); }}
                disabled={deleteMutation.isPending}
                className="px-4 py-2.5 text-sm font-medium text-red-600 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors disabled:opacity-50">
                Delete
              </button>
            )}
            <button type="button" onClick={onClose}
              className="flex-1 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={saveMutation.isPending}
              className="flex-1 py-2.5 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-60 flex items-center justify-center gap-2">
              {saveMutation.isPending && <Loader2 size={14} className="animate-spin"/>}
              {isEdit ? 'Save changes' : 'Add workout'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   ASSIGN MODAL
═══════════════════════════════════════════════════════════════ */
function AssignModal({ template, onClose }: { template:any; onClose:()=>void }) {
  const qc = useQueryClient();
  const [startDate,      setStartDate]      = useState(new Date().toISOString().split('T')[0]);
  const [selectedAthletes, setSelectedAthletes] = useState<string[]>([]);
  const [error, setError] = useState('');

  const { data: athletesData, isLoading } = useQuery({ queryKey:['my-athletes'], queryFn: coachingApi.getMyAthletes });
  const athletes = athletesData?.data ?? [];

  const assignMutation = useMutation({
    mutationFn: () => templatesApi.assign(template.id, { athleteIds:selectedAthletes, startDate }),
    onSuccess: () => { qc.invalidateQueries({queryKey:['templates']}); onClose(); },
    onError: (err:any) => setError(err?.response?.data?.message ?? 'Failed to assign'),
  });

  const toggle = (id:string) => setSelectedAthletes(p => p.includes(id) ? p.filter(x=>x!==id) : [...p,id]);

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="bg-surface-800 rounded-lg border border-surface-border-strong shadow-pop w-full max-w-md">
        <div className="px-6 py-5 border-b border-slate-100">
          <h2 className="font-semibold text-slate-900 flex items-center gap-2">
            <Send size={16} className="text-primary-600"/> Assign "{template.name}"
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {(template.template_workouts?.length??0)} workout days
          </p>
        </div>
        <div className="p-6 space-y-4">
          {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">{error}</div>}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Start date *</label>
            <input type="date" value={startDate} onChange={e=>setStartDate(e.target.value)}
              className="w-full px-4 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"/>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Select athletes *</label>
            {isLoading ? <div className="py-6 flex justify-center"><Loader2 size={20} className="animate-spin text-primary-500"/></div>
              : athletes.length === 0 ? <p className="text-sm text-slate-400 text-center py-4">No athletes yet</p>
              : (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {athletes.map((a:any) => {
                    const name = a.profile?.name ?? a.athleteId;
                    const sel  = selectedAthletes.includes(a.athleteId);
                    return (
                      <button key={a.athleteId} type="button" onClick={()=>toggle(a.athleteId)}
                        className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition-colors ${sel?'border-primary-300 bg-primary-50':'border-slate-200 hover:bg-slate-50'}`}>
                        <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 ${sel?'bg-primary-600 border-primary-600':'border-slate-300'}`}>
                          {sel && <Check size={11} className="text-white"/>}
                        </div>
                        <span className="text-sm font-medium text-slate-800">{name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
          </div>
        </div>
        <div className="px-6 pb-6 flex gap-3">
          <button onClick={onClose} className="flex-1 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 rounded-xl hover:bg-slate-200 transition-colors">Cancel</button>
          <button onClick={()=>{ if(!selectedAthletes.length){setError('Select at least one athlete');return;} setError(''); assignMutation.mutate(); }}
            disabled={assignMutation.isPending}
            className="flex-1 py-2.5 text-sm font-medium text-white bg-primary-600 rounded-xl hover:bg-primary-700 transition-colors disabled:opacity-60 flex items-center justify-center gap-2">
            {assignMutation.isPending && <Loader2 size={14} className="animate-spin"/>}
            Assign{selectedAthletes.length>0?` to ${selectedAthletes.length}`:''}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   TEMPLATE EDITOR  (calendar view for a single template)
═══════════════════════════════════════════════════════════════ */
function TemplateEditor({ template, onBack }: { template:any; onBack:()=>void }) {
  const qc = useQueryClient();

  // Program start = day 1 reference (template days are stored as day_index, shown on real dates)
  // Default: Monday of this week, so Day 1 starts a clean Mon–Sun grid.
  const [programStart, setProgramStart] = useState(() => {
    const d = new Date(); d.setHours(0,0,0,0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d;
  });
  const [showAssign, setShowAssign] = useState(false);

  // Full template — only used for the header (day count) and the assign dialog
  const { data: fullData } = useQuery({
    queryKey: ['template', template.id],
    queryFn: () => templatesApi.getById(template.id),
  });
  const dayCount: number = fullData?.data?.template_workouts?.length ?? 0;
  const fullTemplate = fullData?.data ?? template;

  const startStr = toDateStr(programStart);
  const toDay  = (date: string) => dateToDayIndex(new Date(date + 'T00:00:00'), programStart);
  const toDate = (dayIndex: number) => toDateStr(dayIndexToDate(dayIndex, programStart));

  // Same board as the Planner, but reading/writing this template's days
  const adapter = useMemo<PlannerAdapter>(() => ({
    key: ['template-board', template.id, startStr],
    rangeless: true,
    load: async () => {
      const res = await templatesApi.getById(template.id);
      return (res?.data?.template_workouts ?? []).map((w: any) => ({
        ...w, scheduled_date: toDate(w.day_index), position: w.position ?? 0,
      }));
    },
    create: (date, dto) => templatesApi.addWorkout(template.id, { dayIndex: toDay(date), ...dto }),
    bulk: (items) =>
      templatesApi.addWorkoutsBulk(template.id, items.map((i) => ({
        dayIndex: toDay(i.date),
        title: i.title,
        description: i.description ?? undefined,
        blocks: i.blocks ?? [],
      }))),
    update: (id, { date, ...rest }) =>
      templatesApi.updateWorkout(template.id, id, { ...(date ? { dayIndex: toDay(date) } : {}), ...rest }),
    remove: (id) => templatesApi.removeWorkout(template.id, id),
  }), [template.id, startStr]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex flex-col min-h-full">
      {/* Top bar */}
      <div className="bg-white border-b border-slate-200 px-6 py-3 flex items-center gap-4">
        <button onClick={onBack}
          className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 transition-colors">
          <ArrowLeft size={16}/> Templates
        </button>
        <div className="h-5 w-px bg-slate-200"/>
        <h1 className="font-bold text-slate-900 text-lg truncate flex-1">{template.name}</h1>

        <div className="flex items-center gap-2">
          <Badge variant="default">
            {dayCount} workout{dayCount!==1?'s':''}
          </Badge>
          <button onClick={()=>setShowAssign(true)}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-primary-700 bg-primary-50 border border-primary-200 rounded-lg hover:bg-primary-100 transition-colors">
            <Users size={14}/> Assign to athletes
          </button>
        </div>
      </div>

      <div className="flex-1 p-6 space-y-4 overflow-x-auto">
        {/* Program start date */}
        <div className="flex items-center gap-2 text-sm">
          <Calendar size={14} className="text-slate-400"/>
          <span className="text-slate-500 font-medium">Day 1:</span>
          <input type="date" value={startStr}
            onChange={e => {
              const d = new Date(e.target.value+'T00:00:00');
              if (!isNaN(d.getTime())) setProgramStart(d);
            }}
            className="text-sm font-semibold text-slate-800 border-0 bg-transparent focus:outline-none cursor-pointer"/>
          <span className="text-xs text-slate-400">Changes are saved to the template as you plan; the start date only moves the calendar.</span>
        </div>

        <PlannerBoard
          key={startStr}
          adapter={adapter}
          minDate={startStr}
          initialDate={programStart}
          resetKey={template.id}
          dayCaption={(date) => `Day ${toDay(date)}`}
          onChanged={() => {
            qc.invalidateQueries({ queryKey: ['template', template.id] });
            qc.invalidateQueries({ queryKey: ['templates'] });
          }}
          renderEditor={({ date, workout, onSaved }) => (
            <WorkoutDialog
              date={new Date(date + 'T00:00:00')}
              dayIndex={toDay(date)}
              existingWorkout={workout}
              templateId={template.id}
              onClose={onSaved}
            />
          )}
        />
      </div>

      {/* Assign modal */}
      {showAssign && (
        <AssignModal template={fullTemplate} onClose={()=>setShowAssign(false)}/>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   TEMPLATES LIST
═══════════════════════════════════════════════════════════════ */
function TemplatesList({ onSelect }: { onSelect:(t:any)=>void }) {
  const qc = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [name,  setName]  = useState('');
  const [desc,  setDesc]  = useState('');
  const [error, setError] = useState('');

  const { data, isLoading } = useQuery({ queryKey:['templates'], queryFn: templatesApi.list });
  const templates = data?.data ?? [];

  const createMutation = useMutation({
    mutationFn: () => templatesApi.create({ name:name.trim(), description:desc.trim()||undefined }),
    onSuccess: (res) => {
      qc.invalidateQueries({queryKey:['templates']});
      setShowCreate(false); setName(''); setDesc(''); setError('');
      // Auto-open the new template in editor
      if (res?.data) onSelect(res.data);
    },
    onError: (err:any) => setError(err?.response?.data?.message ?? 'Failed to create'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id:string) => templatesApi.delete(id),
    onSuccess: () => qc.invalidateQueries({queryKey:['templates']}),
  });

  const duplicateMutation = useMutation({
    mutationFn: (id:string) => templatesApi.duplicate(id),
    onSuccess: (res) => {
      qc.invalidateQueries({queryKey:['templates']});
      if (res?.data) onSelect(res.data);
    },
  });

  return (
    <div className="flex flex-col min-h-full">
      <Header title="Workout Templates" subtitle="Build programs and assign them to your athletes"/>
      <main className="flex-1 p-6 overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <p className="text-sm text-slate-500">{templates.length} template{templates.length!==1?'s':''}</p>
          <button onClick={()=>setShowCreate(true)}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors">
            <Plus size={15}/> New Template
          </button>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 size={28} className="animate-spin text-primary-500"/>
          </div>
        ) : templates.length === 0 ? (
          <div className="flex flex-col items-center gap-4 py-24 text-center">
            <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center">
              <ClipboardList size={28} className="text-slate-300"/>
            </div>
            <div>
              <p className="font-semibold text-slate-700 text-lg">No templates yet</p>
              <p className="text-sm text-slate-400 mt-1 max-w-sm">
                Create a multi-day workout program and assign it to your athletes with a calendar-style builder.
              </p>
            </div>
            <button onClick={()=>setShowCreate(true)}
              className="mt-2 px-6 py-2.5 text-sm font-medium text-white bg-primary-600 rounded-xl hover:bg-primary-700 transition-colors">
              Create your first template
            </button>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {templates.map((t:any) => {
              const workoutCount = t.template_workouts?.length ?? 0;
              return (
                <div key={t.id}
                  className="relative bg-surface-800 rounded-lg border border-surface-border hover:border-ink-dim hover:bg-surface-700 transition-colors cursor-pointer group"
                  onClick={()=>onSelect(t)}>
                  <div className="p-5 flex flex-col items-center text-center">
                    <div className="w-10 h-10 rounded-xl bg-primary-50 flex items-center justify-center shrink-0">
                      <ClipboardList size={20} className="text-primary-600"/>
                    </div>
                    <div className="absolute top-3 right-3 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={e=>{e.stopPropagation();duplicateMutation.mutate(t.id);}}
                          title="Duplicate template"
                          disabled={duplicateMutation.isPending}
                          className="p-1.5 text-slate-300 hover:text-primary-500 hover:bg-primary-50 rounded-lg transition-colors">
                          <Copy size={14}/>
                        </button>
                        <button
                          onClick={e=>{e.stopPropagation();if(confirm(`Delete "${t.name}"?`))deleteMutation.mutate(t.id);}}
                          className="p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                          <Trash2 size={14}/>
                        </button>
                    </div>
                    <h3 className="font-bold text-slate-900 mt-3 text-base w-full truncate" title={t.name}>{t.name}</h3>
                    {t.description && (
                      <p className="text-sm text-slate-400 mt-1 line-clamp-2">{t.description}</p>
                    )}
                    <div className="flex flex-col items-center gap-2 mt-4">
                      <Badge variant="default">
                        {workoutCount} day{workoutCount!==1?'s':''}
                      </Badge>
                      <span className="text-xs text-primary-600 font-semibold opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                        Open in calendar <ChevronRight size={13}/>
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Create modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-surface-800 rounded-lg border border-surface-border-strong shadow-pop w-full max-w-md">
            <div className="px-6 py-5 border-b border-slate-100">
              <h2 className="font-semibold text-slate-900">New Template</h2>
              <p className="text-sm text-slate-500 mt-0.5">Give your program a name. You'll add workout days in the calendar.</p>
            </div>
            <form onSubmit={e=>{e.preventDefault();if(!name.trim()){setError('Name is required');return;}setError('');createMutation.mutate();}}
              className="p-6 space-y-4">
              {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">{error}</div>}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Template name *</label>
                <input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. 4-Week Strength Program"
                  autoFocus className="w-full px-4 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"/>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Description</label>
                <textarea value={desc} onChange={e=>setDesc(e.target.value)} placeholder="Optional…" rows={3}
                  className="w-full px-4 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 resize-y"/>
              </div>
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={()=>{setShowCreate(false);setName('');setDesc('');setError('');}}
                  className="flex-1 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors">
                  Cancel
                </button>
                <button type="submit" disabled={createMutation.isPending}
                  className="flex-1 py-2.5 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-60 flex items-center justify-center gap-2">
                  {createMutation.isPending && <Loader2 size={14} className="animate-spin"/>}
                  Create & Open
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   PAGE ROOT
═══════════════════════════════════════════════════════════════ */
export default function TemplatesPage() {
  const [selectedTemplate, setSelectedTemplate] = useState<any>(null);

  return (
    <CoachGuard>
      {selectedTemplate ? (
        <TemplateEditor template={selectedTemplate} onBack={()=>setSelectedTemplate(null)}/>
      ) : (
        <TemplatesList onSelect={setSelectedTemplate}/>
      )}
    </CoachGuard>
  );
}
