'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  addDays, addMonths, addWeeks, differenceInCalendarDays, eachDayOfInterval, endOfMonth, endOfWeek,
  format, isSameMonth, parseISO, startOfMonth, startOfWeek,
} from 'date-fns';
import { ChevronLeft, ChevronRight, Copy, ClipboardPaste, Plus, Pencil, Trash2, X, GripVertical } from 'lucide-react';
import { cn } from '@/lib/utils';

/* ---------------------------------- types --------------------------------- */

// Blocks carry extra fields (timer, scaling, scoreType, …) — we edit name/description and keep the rest.
export type Block = { name: string; description?: string; [k: string]: any };
export type Workout = {
  id: string;
  scheduled_date: string; // yyyy-MM-dd (templates map day_index onto real dates)
  title: string;
  description: string | null;
  blocks: Block[] | null;
  position: number;
  [k: string]: any;
};
export type PasteItem = {
  athleteId?: string;
  date: string;
  title: string;
  description: string | null;
  blocks: Block[] | null;
};

/** Everything the board needs from the outside world. Dates are always yyyy-MM-dd. */
export type PlannerAdapter = {
  /** react-query key prefix; changing it (e.g. a different athlete) loads fresh data */
  key: unknown[];
  /** true when load() returns everything regardless of range (templates) */
  rangeless?: boolean;
  load: (from: string, to: string) => Promise<Workout[]>;
  create: (date: string, dto: { title: string; description: string; blocks: Block[] }) => Promise<unknown>;
  bulk: (items: PasteItem[]) => Promise<unknown>;
  update: (
    id: string,
    dto: { date?: string; position?: number; title?: string; description?: string; blocks?: Block[] },
  ) => Promise<unknown>;
  remove: (id: string) => Promise<unknown>;
};

export type EditorProps = { date: string; workout?: Workout; onClose: () => void; onSaved: () => void };

export type PlannerBoardProps = {
  adapter: PlannerAdapter;
  enabled?: boolean;
  emptyMessage?: string;
  /** rendered at the start of the toolbar (e.g. the athlete picker) */
  leading?: ReactNode;
  /** athletes offered as paste targets (calendar mode) */
  athletes?: any[];
  defaultAthlete?: string;
  /** earliest date that may hold workouts (template day 1) */
  minDate?: string;
  initialDate?: Date;
  /** extra label per day, e.g. "Day 3" */
  dayCaption?: (date: string) => string;
  /** custom editor dialog; defaults to a simple title/blocks form */
  renderEditor?: (p: EditorProps) => ReactNode;
  /** called after any change so the host can refresh its own queries */
  onChanged?: () => void;
  /** changes → selection is cleared (athlete / template switch) */
  resetKey?: string;
};

const iso = (d: Date) => format(d, 'yyyy-MM-dd');

/* ---------- scaling: percentages and sets, e.g. "80%" and "5x3" ---------- */
function scaleText(text: string, pct: number, sets: number) {
  return text
    .replace(/(\d+(?:\.\d+)?)\s*%/g, (_, n) => `${Math.round(parseFloat(n) * pct)}%`)
    .replace(/\b(\d+)(\s*[x×]\s*)(\d+)/gi, (_, a, sep, b) => `${Math.max(1, Math.round(parseInt(a) * sets))}${sep}${b}`);
}
function scaleBlock(b: Block, pct: number, sets: number): Block {
  const sc = (t?: string) => (t ? scaleText(t, pct, sets) : t);
  return {
    ...b,
    description: sc(b.description),
    notes: sc(b.notes),
    scaling: b.scaling ? { ...b.scaling, rxPlus: sc(b.scaling.rxPlus), rx: sc(b.scaling.rx), scaled: sc(b.scaling.scaled) } : b.scaling,
  };
}
function scaleWorkout(w: Pick<Workout, 'description' | 'blocks'>, pct: number, sets: number) {
  return {
    description: w.description ? scaleText(w.description, pct, sets) : null,
    blocks: w.blocks?.map((b) => scaleBlock(b, pct, sets)) ?? null,
  };
}

/* ---------------------------------- board --------------------------------- */

type View = 'week' | 'month';
const WEEK = { weekStartsOn: 1 as const };

export function PlannerBoard({
  adapter, enabled = true, emptyMessage = 'Nothing to plan yet.', leading, athletes = [], defaultAthlete,
  minDate, initialDate, dayCaption, renderEditor, onChanged, resetKey,
}: PlannerBoardProps) {
  const qc = useQueryClient();
  const [view, setView] = useState<View>('week');
  const [cursor, setCursor] = useState(() => initialDate ?? new Date());
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [clipboard, setClipboard] = useState<Workout[]>([]);
  const [editor, setEditor] = useState<{ date: string; workout?: Workout } | null>(null);
  const [pasteTarget, setPasteTarget] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overDay, setOverDay] = useState<string | null>(null);
  const [lastReset, setLastReset] = useState(resetKey);
  if (lastReset !== resetKey) { setLastReset(resetKey); setSelected(new Set()); }

  const isMonth = view === 'month';
  const rangeStart = isMonth ? startOfWeek(startOfMonth(cursor), WEEK) : startOfWeek(cursor, WEEK);
  const rangeEnd = isMonth ? endOfWeek(endOfMonth(cursor), WEEK) : endOfWeek(cursor, WEEK);
  const from = iso(rangeStart);
  const to = iso(rangeEnd);
  const days = useMemo(() => eachDayOfInterval({ start: rangeStart, end: rangeEnd }), [from, to]); // eslint-disable-line react-hooks/exhaustive-deps

  const key = adapter.rangeless ? [...adapter.key] : [...adapter.key, from, to];
  const { data: loaded, isLoading } = useQuery({
    queryKey: key,
    queryFn: () => adapter.load(from, to),
    enabled,
  });
  const workouts: Workout[] = useMemo(
    () => (loaded ?? []).filter((w) => w.scheduled_date >= from && w.scheduled_date <= to),
    [loaded, from, to],
  );

  const byDay = useMemo(() => {
    const m: Record<string, Workout[]> = {};
    for (const w of workouts) (m[w.scheduled_date] ??= []).push(w);
    for (const k in m) m[k].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
    return m;
  }, [workouts]);

  const refresh = () => { qc.invalidateQueries({ queryKey: adapter.key }); onChanged?.(); };
  const locked = (date: string) => !!minDate && date < minDate;

  // Any navigation clears the selection so "Delete selected" never acts on cards you can't see.
  const nav = (fn: () => void) => { setSelected(new Set()); fn(); };
  const step = (dir: 1 | -1) => nav(() => setCursor((c) => (isMonth ? addMonths(c, dir) : addWeeks(c, dir))));

  /* ---- drag & drop: move a card to a day, before another card (or at the end) ---- */
  const move = async (id: string, date: string, beforeId: string | null) => {
    const moving = workouts.find((w) => w.id === id);
    if (!moving || id === beforeId || locked(date)) return;
    const target = (byDay[date] ?? []).filter((w) => w.id !== id);
    const idx = beforeId ? Math.max(0, target.findIndex((w) => w.id === beforeId)) : target.length;
    target.splice(idx, 0, { ...moving, scheduled_date: date });
    const source = (byDay[moving.scheduled_date] ?? []).filter((w) => w.id !== id);

    const next = new Map<string, Workout>();
    const renumber = (list: Workout[]) => list.forEach((w, i) => next.set(w.id, { ...w, position: i }));
    renumber(target);
    if (moving.scheduled_date !== date) renumber(source);

    const patches: { id: string; position: number; date: string }[] = [];
    for (const [wid, nw] of next) {
      const old = workouts.find((w) => w.id === wid)!;
      if (old.position !== nw.position || old.scheduled_date !== nw.scheduled_date) {
        patches.push({ id: wid, position: nw.position, date: nw.scheduled_date });
      }
    }
    qc.setQueryData(key, (loaded ?? []).map((w) => next.get(w.id) ?? w));
    try {
      await Promise.all(patches.map((p) => adapter.update(p.id, { position: p.position, date: p.date })));
    } finally {
      refresh();
    }
  };

  const del = useMutation({ mutationFn: (id: string) => adapter.remove(id), onSuccess: refresh });

  const selectedList = workouts.filter((w) => selected.has(w.id));
  const delSelected = useMutation({
    mutationFn: async (ids: string[]) => {
      const res = await Promise.allSettled(ids.map((id) => adapter.remove(id)));
      return res.filter((r) => r.status === 'rejected').length;
    },
    onSuccess: (failed) => {
      setSelected(new Set());
      refresh();
      if (failed) alert(`${failed} workout${failed > 1 ? 's' : ''} could not be deleted.`);
    },
  });
  const deleteSelected = () => {
    const n = selectedList.length;
    if (n && confirm(`Delete ${n} selected workout${n > 1 ? 's' : ''}? This can't be undone.`)) {
      delSelected.mutate(selectedList.map((w) => w.id));
    }
  };

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  const copy = (list: Workout[]) => {
    if (!list.length) return;
    setClipboard(list);
    setSelected(new Set());
  };
  const periodAll = days
    .filter((d) => !isMonth || isSameMonth(d, cursor))
    .flatMap((d) => byDay[iso(d)] ?? []);
  const allSelected = workouts.length > 0 && selectedList.length === workouts.length;

  const btn = 'flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-surface-border-strong bg-surface-800 text-[13px] text-ink-muted hover:text-ink hover:bg-surface-700 active:translate-y-px transition-colors disabled:opacity-40 disabled:pointer-events-none';

  const renderCard = (w: Workout, date: string, compact: boolean) => (
    <div
      key={w.id}
      draggable
      onDragStart={() => setDragId(w.id)}
      onDragEnd={() => { setDragId(null); setOverDay(null); }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); e.stopPropagation(); setOverDay(null); if (dragId) move(dragId, date, w.id); setDragId(null); }}
      className={cn('group bg-surface-800 rounded-md border text-left cursor-grab active:cursor-grabbing transition-colors',
        compact ? 'px-1.5 py-1' : 'p-2.5',
        selected.has(w.id) ? 'border-primary-400 bg-primary-400/5' : 'border-surface-border-strong hover:border-ink-dim',
        dragId === w.id && 'opacity-40')}
    >
      <div className="flex items-start gap-1.5">
        {!compact && <GripVertical size={14} className="text-ink-subtle mt-0.5 shrink-0" />}
        <input type="checkbox" checked={selected.has(w.id)} onChange={() => toggle(w.id)} className="mt-0.5 shrink-0" />
        <p className={cn('font-medium text-ink flex-1 leading-snug', compact ? 'text-xs truncate' : 'text-sm')} title={w.title}>{w.title}</p>
        {compact && (
          <div className="flex shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
            <button title="Edit" onClick={() => setEditor({ date, workout: w })} className="p-0.5 rounded text-ink-subtle hover:text-ink"><Pencil size={12} /></button>
            <button title="Delete" onClick={() => confirm(`Delete "${w.title}"?`) && del.mutate(w.id)} className="p-0.5 rounded text-ink-subtle hover:text-red-400"><Trash2 size={12} /></button>
          </div>
        )}
      </div>
      {!compact && (
        <>
          {w.blocks && w.blocks.length > 0 && (
            <ul className="mt-1.5 space-y-0.5 pl-5">
              {w.blocks.slice(0, 3).map((b, i) => (
                <li key={i} className="text-xs text-ink-muted truncate">{b.name}{b.description ? ` · ${b.description}` : ''}</li>
              ))}
              {w.blocks.length > 3 && <li className="text-xs text-ink-subtle">+{w.blocks.length - 3} more</li>}
            </ul>
          )}
          {!w.blocks?.length && w.description && <p className="mt-1 pl-5 text-xs text-ink-muted line-clamp-2">{w.description}</p>}
          <div className="mt-1.5 flex justify-end gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
            <button title="Edit" onClick={() => setEditor({ date, workout: w })} className="p-1 rounded text-ink-subtle hover:text-ink hover:bg-surface-600"><Pencil size={13} /></button>
            <button title="Delete" onClick={() => confirm(`Delete "${w.title}"?`) && del.mutate(w.id)} className="p-1 rounded text-ink-subtle hover:text-red-400 hover:bg-red-500/10"><Trash2 size={13} /></button>
          </div>
        </>
      )}
    </div>
  );

  const closeEditor = () => setEditor(null);
  const savedEditor = () => { setEditor(null); refresh(); };

  return (
    <div className="space-y-4">
      {/* toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        {leading}

        <div className="flex rounded-md border border-surface-border-strong overflow-hidden divide-x divide-surface-border-strong">
          {(['week', 'month'] as View[]).map((v) => (
            <button key={v} onClick={() => nav(() => setView(v))}
              className={cn('h-8 px-3 text-[13px] capitalize transition-colors', view === v ? 'bg-surface-600 text-ink font-medium' : 'bg-surface-800 text-ink-subtle hover:text-ink')}>
              {v}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <button aria-label="Previous" className={cn(btn, 'w-8 justify-center px-0')} onClick={() => step(-1)}><ChevronLeft size={15} /></button>
          <button className={btn} onClick={() => nav(() => setCursor(initialDate ?? new Date()))}>
            {initialDate ? 'Start' : 'Today'}
          </button>
          <button aria-label="Next" className={cn(btn, 'w-8 justify-center px-0')} onClick={() => step(1)}><ChevronRight size={15} /></button>
        </div>
        <span className="font-mono text-[13px] text-ink tabular-nums">
          {isMonth ? format(cursor, 'MMMM yyyy') : `${format(rangeStart, 'MMM d')} – ${format(rangeEnd, 'MMM d, yyyy')}`}
        </span>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button disabled={!workouts.length} onClick={() => setSelected(allSelected ? new Set() : new Set(workouts.map((w) => w.id)))} className={btn}>
            {allSelected ? 'Clear selection' : 'Select all'}
          </button>
          <button disabled={!selectedList.length} onClick={() => copy(selectedList)} className={btn}>
            <Copy size={14} /> Copy selected{selectedList.length ? ` (${selectedList.length})` : ''}
          </button>
          <button disabled={!selectedList.length || delSelected.isPending} onClick={deleteSelected}
            className="flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-red-500/30 text-red-400 text-[13px] hover:bg-red-500/10 active:translate-y-px transition-colors disabled:opacity-40 disabled:pointer-events-none">
            <Trash2 size={14} /> {delSelected.isPending ? 'Deleting…' : `Delete selected${selectedList.length ? ` (${selectedList.length})` : ''}`}
          </button>
          <button disabled={!periodAll.length} onClick={() => copy(periodAll)} className={btn}>
            <Copy size={14} /> Copy {isMonth ? 'month' : 'week'}
          </button>
          {clipboard.length > 0 && (
            <div className="flex items-stretch h-8 rounded-full bg-primary-400 text-white font-semibold text-[13px] overflow-hidden">
              <button onClick={() => setPasteTarget(iso(isMonth ? startOfMonth(cursor) : rangeStart))} className="flex items-center gap-1.5 px-2.5 hover:bg-primary-300 transition-colors">
                <ClipboardPaste size={14} /> Paste ({clipboard.length})
              </button>
              <button title="Discard copied workouts" onClick={() => setClipboard([])} className="px-2 border-l border-white/25 hover:bg-primary-300"><X size={14} /></button>
            </div>
          )}
        </div>
      </div>

      {/* grid */}
      {!enabled ? (
        <p className="text-sm text-ink-muted">{emptyMessage}</p>
      ) : (
        <div className="min-w-[1050px] space-y-2 overflow-x-auto">
          {isMonth && (
            <div className="grid grid-cols-7 gap-2">
              {days.slice(0, 7).map((d) => (
                <p key={iso(d)} className="label px-1">{format(d, 'EEE')}</p>
              ))}
            </div>
          )}
          <div className={cn('grid grid-cols-7', isMonth ? 'gap-2' : 'gap-3')}>
            {days.map((d) => {
              const date = iso(d);
              const list = byDay[date] ?? [];
              const isToday = !dayCaption && date === iso(new Date());
              const dim = (isMonth && !isSameMonth(d, cursor)) || locked(date);
              const off = locked(date);
              const caption = dayCaption && !off ? dayCaption(date) : '';
              return (
                <div
                  key={date}
                  onDragOver={(e) => { if (!off) { e.preventDefault(); setOverDay(date); } }}
                  onDragLeave={() => setOverDay((o) => (o === date ? null : o))}
                  onDrop={(e) => { e.preventDefault(); setOverDay(null); if (dragId) move(dragId, date, null); setDragId(null); }}
                  className={cn('rounded-lg border bg-surface-900 p-2 flex flex-col gap-1.5 transition-colors',
                    isMonth ? 'min-h-[120px]' : 'min-h-[320px] gap-2',
                    dim && 'opacity-50',
                    overDay === date ? 'border-primary-400 bg-primary-400/10' : isToday ? 'border-primary-400/50' : 'border-surface-border')}
                >
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-baseline gap-1.5">
                      {!isMonth && <p className={cn('label', isToday && '!text-primary-400')}>{format(d, 'EEE')}</p>}
                      <p className={cn('font-medium tabular-nums', isMonth ? 'text-xs' : 'text-[13px]', isToday ? 'text-primary-400' : 'text-ink')}>
                        {isMonth ? format(d, d.getDate() === 1 ? 'MMM d' : 'd') : format(d, 'MMM d')}
                      </p>
                      {caption && <p className="label !text-primary-400">{caption}</p>}
                    </div>
                    {!off && (
                      <div className="flex gap-0.5">
                        <button title="Copy day" disabled={!list.length} onClick={() => copy(list)} className="p-1 rounded text-ink-subtle hover:text-ink hover:bg-surface-600 disabled:opacity-30"><Copy size={13} /></button>
                        {clipboard.length > 0 && (
                          <button title="Paste here" onClick={() => setPasteTarget(date)} className="p-1 rounded text-primary-400 hover:bg-surface-600"><ClipboardPaste size={13} /></button>
                        )}
                        {isMonth && (
                          <button title="Add workout" onClick={() => setEditor({ date })} className="p-1 rounded text-ink-subtle hover:text-primary-400 hover:bg-surface-600"><Plus size={13} /></button>
                        )}
                      </div>
                    )}
                  </div>

                  {isLoading && <div className="h-8 rounded-lg bg-surface-600 animate-pulse" />}
                  {list.map((w) => renderCard(w, date, isMonth))}

                  {!isMonth && !off && (
                    <button onClick={() => setEditor({ date })} className="mt-auto flex items-center justify-center gap-1 h-7 rounded-md border border-dashed border-surface-border-strong text-xs text-ink-muted hover:border-primary-400 hover:text-primary-400 hover:bg-surface-600">
                      <Plus size={13} /> Add
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {editor && enabled && (
        renderEditor
          ? renderEditor({ date: editor.date, workout: editor.workout, onClose: closeEditor, onSaved: savedEditor })
          : <EditorModal adapter={adapter} date={editor.date} workout={editor.workout} onClose={closeEditor} onSaved={savedEditor} />
      )}
      {pasteTarget && (
        <PasteModal clipboard={clipboard} targetDate={pasteTarget} athletes={athletes} defaultAthlete={defaultAthlete} minDate={minDate}
          adapter={adapter} onClose={() => setPasteTarget(null)} onDone={() => { setPasteTarget(null); setClipboard([]); setSelected(new Set()); refresh(); }} />
      )}
    </div>
  );
}

/* ------------------------------ editor modal ------------------------------ */

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bg-surface-800 rounded-lg border border-surface-border-strong w-full max-w-xl max-h-[90vh] overflow-y-auto p-5 space-y-4 shadow-pop">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-ink">{title}</h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-surface-600"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

const inputCls = 'w-full border border-surface-border-strong bg-surface-600 text-ink placeholder:text-ink-subtle rounded-md px-3 py-2 text-sm focus:outline-none focus:border-primary-400 focus:ring-1 focus:ring-primary-400';

function EditorModal({ adapter, date, workout, onClose, onSaved }: {
  adapter: PlannerAdapter; date: string; workout?: Workout; onClose: () => void; onSaved: () => void;
}) {
  const [title, setTitle] = useState(workout?.title ?? '');
  const [description, setDescription] = useState(workout?.description ?? '');
  const [blocks, setBlocks] = useState<Block[]>(workout?.blocks ?? []);
  const [error, setError] = useState('');

  const save = useMutation({
    mutationFn: () => {
      const cleanBlocks = blocks.filter((b) => b.name.trim());
      return workout
        ? adapter.update(workout.id, { title, description, blocks: cleanBlocks })
        : adapter.create(date, { title, description, blocks: cleanBlocks });
    },
    onSuccess: onSaved,
    onError: (e: any) => setError(e?.response?.data?.message?.toString() ?? 'Failed to save'),
  });

  const setBlock = (i: number, patch: Partial<Block>) => setBlocks((b) => b.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  return (
    <Modal title={`${workout ? 'Edit' : 'New'} workout · ${format(parseISO(date), 'EEE, MMM d')}`} onClose={onClose}>
      <input autoFocus className={inputCls} placeholder="Title (e.g. Back Squat)" value={title} onChange={(e) => setTitle(e.target.value)} />
      <textarea className={inputCls} rows={2} placeholder="Notes / description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} />
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase text-ink-subtle">Blocks <span className="normal-case font-normal">(name required)</span></p>
        {blocks.map((b, i) => (
          <div key={i} className="flex gap-2 items-start">
            <input className={cn(inputCls, 'w-36 shrink-0')} placeholder="Name" value={b.name} onChange={(e) => setBlock(i, { name: e.target.value })} />
            <textarea className={inputCls} rows={2} placeholder="e.g. 5x3 @ 80%" value={b.description ?? ''} onChange={(e) => setBlock(i, { description: e.target.value })} />
            <button onClick={() => setBlocks((x) => x.filter((_, j) => j !== i))} className="p-2 text-ink-subtle hover:text-red-400"><Trash2 size={14} /></button>
          </div>
        ))}
        <button onClick={() => setBlocks((x) => [...x, { name: '', description: '' }])} className="text-sm text-primary-400 hover:underline">+ Add block</button>
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
      <div className="flex justify-end gap-2">
        <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm hover:bg-surface-600">Cancel</button>
        <button disabled={!title.trim() || save.isPending} onClick={() => save.mutate()} className="px-4 py-2 rounded-lg bg-primary-400 text-white font-semibold text-sm disabled:opacity-50">
          {save.isPending ? 'Saving…' : 'Save'}
        </button>
      </div>
    </Modal>
  );
}

/* ------------------------------- paste modal ------------------------------ */

function PasteModal({ clipboard, targetDate, athletes, defaultAthlete, minDate, adapter, onClose, onDone }: {
  clipboard: Workout[]; targetDate: string; athletes: any[]; defaultAthlete?: string; minDate?: string;
  adapter: PlannerAdapter; onClose: () => void; onDone: () => void;
}) {
  const [date, setDate] = useState(minDate && targetDate < minDate ? minDate : targetDate);
  const [pct, setPct] = useState(100);
  const [sets, setSets] = useState(100);
  const [targets, setTargets] = useState<Set<string>>(new Set([defaultAthlete ?? '']));
  const [error, setError] = useState('');

  // keep relative day offsets when pasting several days (e.g. a whole week)
  const base = clipboard.map((w) => w.scheduled_date).sort()[0];
  const sorted = [...clipboard].sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date) || a.position - b.position);

  const items: PasteItem[] = useMemo(() =>
    [...targets].flatMap((athleteId) =>
      sorted.map((w) => ({
        athleteId: athleteId || undefined,
        date: iso(addDays(parseISO(date), differenceInCalendarDays(parseISO(w.scheduled_date), parseISO(base)))),
        title: w.title,
        ...scaleWorkout(w, pct / 100, sets / 100),
      })),
    ), [targets, sorted, date, pct, sets, base]);

  const paste = useMutation({
    mutationFn: () => adapter.bulk(items),
    onSuccess: onDone,
    onError: (e: any) => setError(e?.response?.data?.message?.toString() ?? 'Failed to paste'),
  });

  const preview = sorted.find((w) => /%|\d\s*[x×]\s*\d/i.test(`${w.description ?? ''} ${w.blocks?.map((b) => b.description ?? '').join(' ') ?? ''}`)) ?? sorted[0];
  const scaled = preview ? scaleWorkout(preview, pct / 100, sets / 100) : null;
  const lines = (w: Pick<Workout, 'description' | 'blocks'>) => [w.description, ...(w.blocks?.map((b) => `${b.name}: ${b.description ?? ''}`) ?? [])].filter(Boolean) as string[];

  return (
    <Modal title={`Paste ${clipboard.length} workout${clipboard.length > 1 ? 's' : ''}`} onClose={onClose}>
      <label className="block text-sm">
        <span className="text-xs font-bold uppercase text-ink-subtle">Paste starting on</span>
        <input type="date" min={minDate} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className={cn(inputCls, 'mt-1')} />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm">
          <span className="text-xs font-bold uppercase text-ink-subtle">Percentages (80% → …)</span>
          <div className="flex items-center gap-2 mt-1"><input type="number" value={pct} min={1} onChange={(e) => setPct(+e.target.value || 100)} className={inputCls} /><span>%</span></div>
        </label>
        <label className="text-sm">
          <span className="text-xs font-bold uppercase text-ink-subtle">Sets (5x3 → …)</span>
          <div className="flex items-center gap-2 mt-1"><input type="number" value={sets} min={1} onChange={(e) => setSets(+e.target.value || 100)} className={inputCls} /><span>%</span></div>
        </label>
      </div>
      <p className="text-xs text-ink-subtle -mt-2">100% = unchanged. 105 raises every “%” by 5%; 120 turns 5x3 into 6x3. Results are rounded.</p>

      {preview && scaled && (
        <div className="rounded-lg bg-surface-700 border border-surface-border-strong p-3 text-xs space-y-1">
          <p className="font-semibold text-ink">Preview · {preview.title}</p>
          {lines(scaled).map((l, i) => {
            const before = lines(preview)[i];
            return <p key={i} className={before !== l ? 'text-primary-400 font-medium' : 'text-ink-muted'}>{before !== l && <span className="line-through text-ink-subtle mr-1">{before}</span>}{l}</p>;
          })}
        </div>
      )}

      {athletes.length > 1 && (
        <div>
          <p className="text-xs font-bold uppercase text-ink-subtle mb-1">Paste to athletes</p>
          <div className="flex flex-wrap gap-2">
            {athletes.map((a) => (
              <label key={a.athleteId} className={cn('flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-sm cursor-pointer', targets.has(a.athleteId) ? 'border-primary-500 bg-primary-400/10' : 'border-surface-border-strong')}>
                <input type="checkbox" className="hidden" checked={targets.has(a.athleteId)}
                  onChange={() => setTargets((t) => { const n = new Set(t); n.has(a.athleteId) ? n.delete(a.athleteId) : n.add(a.athleteId); return n; })} />
                {a.profile?.name ?? 'Athlete'}
              </label>
            ))}
          </div>
        </div>
      )}

      {error && <p className="text-sm text-red-400">{error}</p>}
      <div className="flex justify-end gap-2">
        <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm hover:bg-surface-600">Cancel</button>
        <button disabled={!items.length || paste.isPending} onClick={() => paste.mutate()} className="px-4 py-2 rounded-lg bg-primary-400 text-white font-semibold text-sm disabled:opacity-50">
          {paste.isPending ? 'Pasting…' : `Paste ${items.length}`}
        </button>
      </div>
    </Modal>
  );
}
