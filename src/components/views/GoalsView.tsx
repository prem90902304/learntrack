import { useEffect, useState } from 'react';
import { Clock3, Pause, Pencil, Play, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent } from '@/src/components/ui/card.tsx';
import { Button } from '@/src/components/ui/button.tsx';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog.tsx';
import { Input, Label, Select } from '@/src/components/ui/controls.tsx';
import { ProgressBar, Switch } from '@/src/components/ui/switch-progress.tsx';
import { GoalDeadline } from '@/src/components/GoalDeadline.tsx';
import { getStatusColorClass } from '@/src/lib/utils.ts';
import type {
  GoalCategory,
  GoalRecord,
  GoalStatus,
  GoalUnit,
  SubjectRecord,
} from '@/src/shared/types.ts';

interface GoalsViewProps {
  uid: string;
  goals: GoalRecord[];
  subjects: SubjectRecord[];
  onCreateGoal: (payload: {
    title: string;
    category: GoalCategory;
    targetValue: number;
    currentValue: number;
    unit: GoalUnit;
    deadline: string | null;
    autoTrack: boolean;
    subjectId: number | null;
    status: GoalStatus;
  }) => Promise<void>;
  onUpdateGoal: (
    id: number,
    payload: Partial<{
      title: string;
      category: GoalCategory;
      targetValue: number;
      currentValue: number;
      unit: GoalUnit;
      deadline: string | null;
      autoTrack: boolean;
      subjectId: number | null;
      status: GoalStatus;
    }>,
  ) => Promise<boolean>;
  onDeleteGoal: (id: number) => Promise<void>;
  onLogGoalTime: (goal: GoalRecord, durationMinutes: number) => Promise<boolean>;
}

interface GoalTimerState {
  elapsedMs: number;
  startedAt: number | null;
}

type GoalTimers = Record<number, GoalTimerState>;

const readGoalTimers = (uid: string): GoalTimers => {
  try {
    const value = localStorage.getItem(`learntrack:goal-timers:${uid}`);
    return value ? (JSON.parse(value) as GoalTimers) : {};
  } catch {
    return {};
  }
};

const formatTimer = (ms: number) => {
  const seconds = Math.floor(ms / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
};

const CATEGORIES: GoalCategory[] = [
  'Daily Study Hours',
  'Daily Problems',
  'Topic Completion',
  'Problem Solving',
  'Subject Hours',
  'Custom',
];

const UNITS: GoalUnit[] = ['hours', 'minutes', 'problems', 'topics', 'days', 'units'];

export function GoalsView({
  uid,
  goals,
  subjects,
  onCreateGoal,
  onUpdateGoal,
  onDeleteGoal,
  onLogGoalTime,
}: GoalsViewProps) {
  const [timers, setTimers] = useState<GoalTimers>(() => readGoalTimers(uid));
  const [, setClock] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<GoalRecord | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<GoalCategory>('Daily Study Hours');
  const [targetValue, setTargetValue] = useState('3');
  const [currentValue, setCurrentValue] = useState('0');
  const [unit, setUnit] = useState<GoalUnit>('hours');
  const [deadline, setDeadline] = useState('');
  const [autoTrack, setAutoTrack] = useState(true);
  const [subjectId, setSubjectId] = useState('');
  const [status, setStatus] = useState<GoalStatus>('Active');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setTimers(readGoalTimers(uid));
  }, [uid]);

  useEffect(() => {
    if (!Object.values(timers).some((timer) => timer.startedAt !== null)) return;
    const interval = window.setInterval(() => setClock((tick) => tick + 1), 1000);
    return () => window.clearInterval(interval);
  }, [timers]);

  const saveTimer = (goalId: number, timer: GoalTimerState) => {
    setTimers((current) => {
      const next = { ...current, [goalId]: timer };
      try {
        localStorage.setItem(`learntrack:goal-timers:${uid}`, JSON.stringify(next));
      } catch {
        toast.error('Could not save this timer in browser storage.');
      }
      return next;
    });
  };

  const elapsedFor = (goalId: number) => {
    const timer = timers[goalId] ?? { elapsedMs: 0, startedAt: null };
    return timer.elapsedMs + (timer.startedAt === null ? 0 : Date.now() - timer.startedAt);
  };

  const toggleTimer = (goalId: number) => {
    const timer = timers[goalId] ?? { elapsedMs: 0, startedAt: null };
    if (timer.startedAt === null) {
      saveTimer(goalId, { ...timer, startedAt: Date.now() });
    } else {
      saveTimer(goalId, {
        elapsedMs: timer.elapsedMs + Date.now() - timer.startedAt,
        startedAt: null,
      });
    }
  };

  const resetTimer = (goalId: number) => saveTimer(goalId, { elapsedMs: 0, startedAt: null });

  const logElapsed = async (goal: GoalRecord) => {
    const elapsedMs = elapsedFor(goal.id);
    if (goal.autoTrack) {
      const durationMinutes = Math.floor(elapsedMs / 60_000);
      if (durationMinutes < 1) {
        toast.error('Log at least one full minute.');
        return;
      }
      const logged = await onLogGoalTime(goal, durationMinutes);
      if (!logged) return;
      saveTimer(goal.id, { elapsedMs: elapsedMs - durationMinutes * 60_000, startedAt: null });
      return;
    }

    const wholeUnits = goal.unit === 'hours'
      ? Math.floor(elapsedMs / 3_600_000)
      : Math.floor(elapsedMs / 60_000);
    if (wholeUnits < 1) {
      toast.error(goal.unit === 'hours' ? 'Log at least one full hour.' : 'Log at least one full minute.');
      return;
    }

    const nextValue = goal.currentValue + wholeUnits;
    const updated = await onUpdateGoal(goal.id, {
      currentValue: nextValue,
      status: nextValue >= goal.targetValue ? 'Completed' : goal.status,
    });
    if (!updated) return;

    const consumedMs = wholeUnits * (goal.unit === 'hours' ? 3_600_000 : 60_000);
    saveTimer(goal.id, { elapsedMs: Math.max(0, elapsedMs - consumedMs), startedAt: null });
  };

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setCategory('Daily Study Hours');
    setTargetValue('3');
    setCurrentValue('0');
    setUnit('hours');
    setDeadline('');
    setAutoTrack(true);
    setSubjectId('');
    setStatus('Active');
    setModalOpen(true);
  };

  const openEdit = (g: GoalRecord) => {
    setEditing(g);
    setTitle(g.title);
    setCategory(g.category);
    setTargetValue(String(g.targetValue));
    setCurrentValue(String(g.currentValue));
    setUnit(g.unit);
    setDeadline(g.deadline || '');
    setAutoTrack(g.autoTrack);
    setSubjectId(g.subjectId ? String(g.subjectId) : '');
    setStatus(g.status);
    setModalOpen(true);
  };

  const handleCategoryChange = (next: GoalCategory) => {
    setCategory(next);
    if (next === 'Daily Study Hours' || next === 'Subject Hours') {
      setUnit('hours');
      setAutoTrack(true);
    } else if (next === 'Daily Problems' || next === 'Problem Solving') {
      setUnit('problems');
      setAutoTrack(true);
    } else if (next === 'Topic Completion') {
      setUnit('topics');
      setAutoTrack(true);
    } else {
      setAutoTrack(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numTarget = Number(targetValue);
    const numCurrent = Number(currentValue);
    if (!title.trim()) {
      toast.error('Please enter a goal title.');
      return;
    }
    if (!Number.isFinite(numTarget) || numTarget < 1) {
      toast.error('Target value must be at least 1.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        category,
        targetValue: Math.round(numTarget),
        currentValue: Math.max(0, Math.round(numCurrent)),
        unit,
        deadline: deadline || null,
        autoTrack,
        subjectId: subjectId ? Number(subjectId) : null,
        status,
      };
      if (editing) {
        await onUpdateGoal(editing.id, payload);
      } else {
        await onCreateGoal(payload);
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleIncrement = async (g: GoalRecord) => {
    await onUpdateGoal(g.id, {
      currentValue: g.currentValue + 1,
      status: g.currentValue + 1 >= g.targetValue ? 'Completed' : g.status,
    });
  };

  const activeCount = goals.filter((g) => g.status === 'Active').length;
  const completedCount = goals.filter((g) => g.status === 'Completed').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {activeCount} active · {completedCount} completed · Auto-tracked goals sync directly with
          your sessions and topics.
        </p>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-3.5 w-3.5" />
          New Goal
        </Button>
      </div>

      {goals.length === 0 ? (
        <Card>
          <CardContent className="py-14 text-center space-y-3">
            <p className="text-sm font-medium text-foreground">No learning goals created yet.</p>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              Examples: Study 3 hours daily, Solve 5 DSA problems daily, Complete 20 Java topics, or
              Finish aptitude prep in 30 days.
            </p>
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" />
              Create Your First Goal
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {goals.map((goal) => (
            <Card key={goal.id} className="flex flex-col">
              <CardContent className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-xs text-muted-foreground">
                        {goal.category}
                        {goal.subjectName ? ` · ${goal.subjectName}` : ''}
                      </div>
                      <h3 className="font-display text-base font-semibold text-foreground leading-snug">
                        {goal.title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => openEdit(goal)}
                        aria-label={`Edit ${goal.title}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 hover:text-destructive"
                        onClick={() => onDeleteGoal(goal.id)}
                        aria-label={`Delete ${goal.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="text-foreground">
                        {goal.computedValue} / {goal.targetValue} {goal.unit}
                      </span>
                      <span className="font-semibold text-primary">
                        {goal.completionPercentage}%
                      </span>
                    </div>
                    <ProgressBar
                      value={goal.completionPercentage}
                      color={goal.status === 'Completed' ? '#10B981' : 'var(--primary)'}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-border/60 text-xs">
                  <div className="flex items-center gap-2">
                    <span className={`font-medium ${getStatusColorClass(goal.status)}`}>
                      {goal.status}
                    </span>
                    {goal.deadline && (
                      <>
                        <span className="text-muted-foreground">·</span>
                        <GoalDeadline deadline={goal.deadline} />
                      </>
                    )}
                  </div>

                  {!goal.autoTrack && goal.status !== 'Completed' ? (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 px-2.5 text-xs"
                      onClick={() => handleIncrement(goal)}
                    >
                      +1 {goal.unit}
                    </Button>
                  ) : goal.autoTrack ? (
                    <span className="text-[11px] text-muted-foreground">Auto-synced</span>
                  ) : null}
                </div>
                {(goal.unit === 'hours' || goal.unit === 'minutes') && (
                  <div className="rounded-lg border border-border/70 bg-secondary/30 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Clock3 className="h-4 w-4 text-primary" />
                        <span className="font-mono text-lg tabular-nums text-foreground" aria-live="off">
                          {formatTimer(elapsedFor(goal.id))}
                        </span>
                        {timers[goal.id]?.startedAt != null && (
                          <span className="text-[11px] text-emerald-500">Running</span>
                        )}
                      </div>
                      <div className="flex gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 px-2.5"
                          onClick={() => toggleTimer(goal.id)}
                          disabled={goal.status !== 'Active'}
                        >
                          {timers[goal.id]?.startedAt != null ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                          {timers[goal.id]?.startedAt != null ? 'Pause' : 'Start'}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => resetTimer(goal.id)}
                          aria-label={`Reset timer for ${goal.title}`}
                          title="Reset timer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="h-8 w-full"
                      onClick={() => void logElapsed(goal)}
                      disabled={elapsedFor(goal.id) < (goal.autoTrack || goal.unit === 'minutes' ? 60_000 : 3_600_000)}
                    >
                      Log elapsed time
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Goal' : 'Create Learning Goal'}</DialogTitle>
            <DialogDescription>
              Link a goal to live progress or track custom milestones manually.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="goal-title">Goal Name</Label>
              <Input
                id="goal-title"
                placeholder="e.g., Complete 20 Java topics"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="goal-cat">Category</Label>
                <Select
                  id="goal-cat"
                  value={category}
                  onChange={(e) => handleCategoryChange(e.target.value as GoalCategory)}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="goal-subj">Subject Scope (Optional)</Label>
                <Select
                  id="goal-subj"
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                >
                  <option value="">All subjects</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="goal-target">Target</Label>
                <Input
                  id="goal-target"
                  type="number"
                  min={1}
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                  required
                  className="font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="goal-unit">Unit</Label>
                <Select
                  id="goal-unit"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as GoalUnit)}
                >
                  {UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="goal-deadline">Deadline</Label>
                <Input
                  id="goal-deadline"
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                />
              </div>
            </div>

            {category !== 'Custom' && (
              <div className="flex items-center justify-between gap-3 pt-1">
                <div>
                  <Label htmlFor="goal-auto">Auto-calculate from records</Label>
                  <p className="text-[11px] text-muted-foreground">
                    Updates automatically when sessions or topics change.
                  </p>
                </div>
                <Switch id="goal-auto" checked={autoTrack} onCheckedChange={setAutoTrack} />
              </div>
            )}

            {!autoTrack && (
              <div className="space-y-1.5">
                <Label htmlFor="goal-current">Current Achievement</Label>
                <Input
                  id="goal-current"
                  type="number"
                  min={0}
                  value={currentValue}
                  onChange={(e) => setCurrentValue(e.target.value)}
                  className="font-mono"
                />
              </div>
            )}

            {editing && (
              <div className="space-y-1.5">
                <Label htmlFor="goal-status">Status</Label>
                <Select
                  id="goal-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as GoalStatus)}
                >
                  <option value="Active">Active</option>
                  <option value="Completed">Completed</option>
                  <option value="Paused">Paused</option>
                </Select>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Goal'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
