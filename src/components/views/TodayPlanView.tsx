import { useEffect, useState } from 'react';
import { BookOpenCheck, Clock3, Pause, Pencil, Play, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from '@/src/components/ui/button.tsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card.tsx';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/src/components/ui/dialog.tsx';
import { Input, Label, Textarea } from '@/src/components/ui/controls.tsx';
import { ProgressBar } from '@/src/components/ui/switch-progress.tsx';
import type { LearningSessionRecord, StudyPlanBlockRecord } from '@/src/shared/types.ts';

interface TodayPlanViewProps {
  studyPlan: StudyPlanBlockRecord[];
  sessions: LearningSessionRecord[];
  todayDate: string;
  userUid: string;
  onLogBlock: (block: StudyPlanBlockRecord, durationMinutes?: number) => void;
  onSaveBlock: (id: number | null, payload: { title: string; description: string; durationMinutes: number }) => Promise<boolean>;
  onDeleteBlock: (block: StudyPlanBlockRecord) => Promise<boolean>;
}

interface SavedTimer {
  elapsedMs: number;
  startedAt: number | null;
}

type SavedTimers = Record<string, SavedTimer>;

function readSavedTimers(key: string): SavedTimers {
  try {
    const value = JSON.parse(window.localStorage.getItem(key) || '{}') as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(value).flatMap(([id, item]) => {
        if (!item || typeof item !== 'object') return [];
        const timer = item as Partial<SavedTimer>;
        if (typeof timer.elapsedMs !== 'number' || timer.elapsedMs < 0) return [];
        if (timer.startedAt !== null && typeof timer.startedAt !== 'number') return [];
        return [[id, { elapsedMs: timer.elapsedMs, startedAt: timer.startedAt ?? null }]];
      }),
    );
  } catch {
    return {};
  }
}

function formatTimer(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return hours > 0
    ? `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
    : `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function TodayPlanView({ studyPlan, sessions, todayDate, userUid, onLogBlock, onSaveBlock, onDeleteBlock }: TodayPlanViewProps) {
  const activeBlocks = studyPlan.filter((block) => block.active);
  const totalMinutes = activeBlocks.reduce((total, block) => total + block.durationMinutes, 0);
  const storageKey = `learntrack-study-timers:${userUid}`;
  const [timers, setTimers] = useState<SavedTimers>(() => readSavedTimers(storageKey));
  const [now, setNow] = useState(() => Date.now());
  const [editingBlock, setEditingBlock] = useState<StudyPlanBlockRecord | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('30');

  useEffect(() => {
    setTimers(readSavedTimers(storageKey));
  }, [storageKey]);

  useEffect(() => {
    window.localStorage.setItem(storageKey, JSON.stringify(timers));
  }, [storageKey, timers]);

  useEffect(() => {
    if (!Object.values(timers).some((timer) => timer.startedAt !== null)) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [timers]);

  const getElapsed = (timer?: SavedTimer) =>
    timer ? timer.elapsedMs + (timer.startedAt === null ? 0 : now - timer.startedAt) : 0;

  const startTimer = (blockId: number) => {
    const anotherBlockRunning = Object.entries(timers).some(
      ([id, timer]) => id !== String(blockId) && timer.startedAt !== null,
    );
    if (anotherBlockRunning) return;
    setTimers((current) => ({
      ...current,
      [blockId]: {
        elapsedMs: current[blockId]?.elapsedMs || 0,
        startedAt: Date.now(),
      },
    }));
    setNow(Date.now());
  };

  const pauseTimer = (blockId: number) => {
    setTimers((current) => {
      const timer = current[blockId];
      if (!timer || timer.startedAt === null) return current;
      return {
        ...current,
        [blockId]: { elapsedMs: timer.elapsedMs + Date.now() - timer.startedAt, startedAt: null },
      };
    });
    setNow(Date.now());
  };

  const resetTimer = (blockId: number) => {
    setTimers((current) => {
      const next = { ...current };
      delete next[blockId];
      return next;
    });
  };

  const openEditor = (block?: StudyPlanBlockRecord) => {
    setEditingBlock(block ?? null);
    setTitle(block?.title ?? '');
    setDescription(block?.description ?? '');
    setDurationMinutes(String(block?.durationMinutes ?? 30));
    setEditorOpen(true);
  };

  const saveBlock = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const minutes = Number(durationMinutes);
    if (!title.trim() || !Number.isInteger(minutes) || minutes < 1 || minutes > 600) return;
    const saved = await onSaveBlock(editingBlock?.id ?? null, { title: title.trim(), description: description.trim(), durationMinutes: minutes });
    if (saved) setEditorOpen(false);
  };

  return (
    <div className="space-y-5">
      <Card className="border-primary/20 bg-gradient-to-br from-primary/8 via-card to-card">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <BookOpenCheck className="h-5 w-5" />
              </div>
              <div>
                <CardTitle>Today’s placement plan</CardTitle>
                <CardDescription className="mt-1">
                  Your recurring plan saved in PostgreSQL. Log a block after you study to add it to your progress.
                </CardDescription>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-full border border-border bg-background/70 px-3 py-1.5 text-xs font-medium text-muted-foreground">
                <Clock3 className="h-3.5 w-3.5" />
                {Math.floor(totalMinutes / 60)}h {totalMinutes % 60 ? `${totalMinutes % 60}m` : ''} planned
              </div>
              <Button size="sm" onClick={() => openEditor()}><Plus className="h-3.5 w-3.5" />Add block</Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {activeBlocks.length ? (
            activeBlocks.map((block, index) => (
              (() => {
                const timer = timers[block.id];
                const elapsedMs = getElapsed(timer);
                const timerRunning = timer?.startedAt !== null && timer !== undefined;
                const anotherBlockRunning = Object.entries(timers).some(
                  ([id, item]) => id !== String(block.id) && item.startedAt !== null,
                );
                const loggedMinutes = sessions
                  .filter((session) => session.planBlockId === block.id && session.sessionDate === todayDate)
                  .reduce((total, session) => total + session.durationMinutes, 0);
                const progress = block.durationMinutes > 0
                  ? Math.min(100, Math.round((loggedMinutes / block.durationMinutes) * 100))
                  : 0;

                return (
                  <Card key={block.id} className="bg-background/60">
                    <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 items-start gap-3">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                            {index + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                              <h3 className="text-sm font-semibold text-foreground">{block.title}</h3>
                              <span className="font-mono text-xs text-primary">{block.durationMinutes} min planned</span>
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{block.description}</p>
                            <ProgressBar value={progress} className="mt-3" />
                            <p className="mt-1 text-[11px] text-muted-foreground">
                              {loggedMinutes} / {block.durationMinutes} min logged today
                            </p>
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              <span className="min-w-[76px] font-mono text-sm tabular-nums text-foreground">
                                {formatTimer(elapsedMs)}
                              </span>
                              <Button
                                size="sm"
                                variant={timerRunning ? 'secondary' : 'outline'}
                                disabled={!timerRunning && anotherBlockRunning}
                                onClick={() => timerRunning ? pauseTimer(block.id) : startTimer(block.id)}
                              >
                                {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                                {timerRunning ? 'Pause' : elapsedMs > 0 ? 'Resume' : 'Start timer'}
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={elapsedMs === 0}
                                onClick={() => resetTimer(block.id)}
                              >
                                <RotateCcw className="h-3.5 w-3.5" />Reset timer
                              </Button>
                              {elapsedMs > 0 && (
                                <>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      const finalElapsedMs = getElapsed(timer);
                                      pauseTimer(block.id);
                                      onLogBlock(block, Math.max(1, Math.ceil(finalElapsedMs / 60_000)));
                                    }}
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                    Log elapsed
                                  </Button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" onClick={() => openEditor(block)}><Pencil className="h-3.5 w-3.5" />Edit plan</Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-destructive hover:text-destructive"
                          onClick={async () => {
                            if (!window.confirm(`Delete “${block.title}” from Today’s Plan?`)) return;
                            if (await onDeleteBlock(block)) resetTimer(block.id);
                          }}
                        ><Trash2 className="h-3.5 w-3.5" />Delete</Button>
                        <Button size="sm" variant="outline" onClick={() => onLogBlock(block)}><Plus className="h-3.5 w-3.5" />Log this block</Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })()
            ))
          ) : (
            <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              There are no active plan blocks yet.
            </div>
          )}
        </CardContent>
      </Card>
      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingBlock ? 'Edit plan block' : 'Add plan block'}</DialogTitle>
            <DialogDescription>Changes are saved to your account and apply to your recurring daily plan.</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={saveBlock}>
            <div className="space-y-2"><Label htmlFor="plan-title">Block name</Label><Input id="plan-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={80} required placeholder="e.g. Data structures" /></div>
            <div className="space-y-2"><Label htmlFor="plan-duration">Planned minutes</Label><Input id="plan-duration" type="number" min={1} max={600} value={durationMinutes} onChange={(event) => setDurationMinutes(event.target.value)} required /></div>
            <div className="space-y-2"><Label htmlFor="plan-description">What to study</Label><Textarea id="plan-description" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={240} rows={3} placeholder="A short reminder for this block" /></div>
            <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setEditorOpen(false)}>Cancel</Button><Button type="submit">Save plan</Button></div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
