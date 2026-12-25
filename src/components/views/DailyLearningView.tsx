import { useMemo, useState } from 'react';
import { BookOpenCheck, Clock3, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { Card, CardContent } from '@/src/components/ui/card.tsx';
import { Button } from '@/src/components/ui/button.tsx';
import { Input, Select } from '@/src/components/ui/controls.tsx';
import {
  formatDisplayDate,
  formatDuration,
  getDifficultyColorClass,
  getStatusColorClass,
} from '@/src/lib/utils.ts';
import type {
  LearningSessionRecord,
  StudyPlanBlockRecord,
  SubjectRecord,
} from '@/src/shared/types.ts';

interface DailyLearningViewProps {
  sessions: LearningSessionRecord[];
  subjects: SubjectRecord[];
  studyPlan: StudyPlanBlockRecord[];
  todayDate: string;
  onAddSession: (date?: string) => void;
  onEditSession: (session: LearningSessionRecord) => void;
  onDeleteSession: (id: number) => Promise<void>;
}

export function DailyLearningView({
  sessions,
  subjects,
  studyPlan,
  todayDate,
  onAddSession,
  onEditSession,
  onDeleteSession,
}: DailyLearningViewProps) {
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sessions.filter((s) => {
      if (subjectFilter !== 'all' && String(s.subjectId) !== subjectFilter) return false;
      if (dateFilter && s.sessionDate !== dateFilter) return false;
      if (q) {
        const hay = [
          s.topicName,
          s.subtopics,
          s.subjectName,
          s.description,
          s.personalNotes,
          s.improvementNotes,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sessions, search, subjectFilter, dateFilter]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, LearningSessionRecord[]>();
    for (const s of filtered) {
      const list = map.get(s.sessionDate) || [];
      list.push(s);
      map.set(s.sessionDate, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  const summary = useMemo(() => {
    const totalMinutes = filtered.reduce((acc, s) => acc + s.durationMinutes, 0);
    const totalProblems = filtered.reduce((acc, s) => acc + s.problemsSolved, 0);
    const uniqueDays = new Set(filtered.map((s) => s.sessionDate)).size;
    return { totalMinutes, totalProblems, uniqueDays, count: filtered.length };
  }, [filtered]);

  const hasFilters = Boolean(search.trim() || subjectFilter !== 'all' || dateFilter);
  const activePlan = studyPlan.filter((block) => block.active);
  const planMinutes = activePlan.reduce((total, block) => total + block.durationMinutes, 0);

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    try {
      await onDeleteSession(id);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <Card className="border-primary/20 bg-gradient-to-br from-primary/8 via-card to-card">
        <div className="flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <BookOpenCheck className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-sm font-semibold">Today’s prep plan</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Your saved daily plan. Log sessions below as you complete them.
                </p>
              </div>
            </div>
            <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-background/70 px-2.5 py-1 text-xs font-medium text-muted-foreground">
              <Clock3 className="h-3.5 w-3.5" />
              {Math.floor(planMinutes / 60)}h {planMinutes % 60 ? `${planMinutes % 60}m` : ''}
            </span>
          </div>
          {activePlan.length ? (
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
              {activePlan.map((block) => (
                <div key={block.id} className="rounded-lg border border-border/70 bg-background/55 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-xs font-semibold">{block.title}</span>
                    <span className="shrink-0 font-mono text-[11px] text-primary">
                      {block.durationMinutes} min
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
                    {block.description}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              No active plan blocks yet. Add a study plan to get started.
            </p>
          )}
        </div>
      </Card>

      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              placeholder="Search topics, subtopics, or notes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="w-[190px]"
            aria-label="Filter by subject"
          >
            <option value="all">All Subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
          <Input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="w-[160px]"
            aria-label="Filter by date"
          />
          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch('');
                setSubjectFilter('all');
                setDateFilter('');
              }}
            >
              <X className="h-3.5 w-3.5" />
              Clear
            </Button>
          )}
        </div>
        <Button onClick={() => onAddSession(dateFilter || todayDate)}>
          <Plus className="h-4 w-4" />
          Log Session
        </Button>
      </div>

      {/* Filtered summary row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="p-3.5">
          <p className="text-[11px] text-muted-foreground">Sessions Shown</p>
          <p className="mt-1 font-mono text-lg font-semibold tabular-nums">{summary.count}</p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-muted-foreground">Active Days</p>
          <p className="mt-1 font-mono text-lg font-semibold tabular-nums">{summary.uniqueDays}</p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-muted-foreground">Total Duration</p>
          <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
            {formatDuration(summary.totalMinutes)}
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] text-muted-foreground">Problems Solved</p>
          <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
            {summary.totalProblems}
          </p>
        </Card>
      </div>

      {/* Session timeline grouped by date */}
      {groupedByDate.length === 0 ? (
        <Card>
          <CardContent className="py-14 text-center space-y-3">
            <p className="text-sm font-medium text-foreground">
              {hasFilters ? 'No sessions match your filters.' : 'No learning sessions recorded yet.'}
            </p>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              {hasFilters
                ? 'Try clearing your search term, subject, or date filter.'
                : 'Log what you study each day — multiple sessions on the same date are grouped together and counted as one learning day.'}
            </p>
            <Button size="sm" onClick={() => onAddSession(todayDate)}>
              <Plus className="h-3.5 w-3.5" />
              Log First Session
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {groupedByDate.map(([dateStr, items]) => {
            const dayTotalMin = items.reduce((acc, s) => acc + s.durationMinutes, 0);
            const dayTotalProb = items.reduce((acc, s) => acc + s.problemsSolved, 0);
            const dayNumber = items[0]?.learningDayNumber;
            return (
              <div key={dateStr} className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-display text-sm font-semibold text-foreground">
                      {formatDisplayDate(dateStr, 'EEEE, MMM d, yyyy')}
                    </span>
                    <span className="text-muted-foreground">·</span>
                    <span className="font-mono text-primary font-medium">Day {dayNumber}</span>
                    {dateStr === todayDate && (
                      <>
                        <span className="text-muted-foreground">·</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                          Today
                        </span>
                      </>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-xs font-mono text-muted-foreground tabular-nums">
                    <span>{formatDuration(dayTotalMin)}</span>
                    <span>·</span>
                    <span>{dayTotalProb} problems</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() => onAddSession(dateStr)}
                    >
                      <Plus className="h-3 w-3" />
                      Add
                    </Button>
                  </div>
                </div>

                <Card className="divide-y divide-border overflow-hidden">
                  {items.map((session) => (
                    <div
                      key={session.id}
                      className="p-4 hover:bg-secondary/25 transition-colors flex flex-col gap-2.5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                            <span
                              className="inline-block h-2 w-2 rounded-[2px] shrink-0"
                              style={{ backgroundColor: session.subjectColor }}
                            />
                            <span className="text-foreground/90 font-medium">
                              {session.subjectName}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{session.startTime}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatDuration(session.durationMinutes)}
                            </span>
                            {session.problemsSolved > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  {session.problemsSolved} problem
                                  {session.problemsSolved === 1 ? '' : 's'}
                                </span>
                              </>
                            )}
                          </div>
                          <h3 className="font-display text-[15px] font-semibold text-foreground">
                            {session.topicName}
                          </h3>
                          {session.subtopics && (
                            <p className="text-xs text-muted-foreground">
                              Subtopics: {session.subtopics}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <span
                            className={`text-xs font-medium mr-2 ${getStatusColorClass(
                              session.status,
                            )}`}
                          >
                            {session.status}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => onEditSession(session)}
                            aria-label={`Edit ${session.topicName}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            disabled={deletingId === session.id}
                            onClick={() => handleDelete(session.id)}
                            aria-label={`Delete ${session.topicName}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>

                      {session.description && (
                        <p className="text-sm text-foreground/85 leading-relaxed">
                          {session.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                        <span className={getDifficultyColorClass(session.difficulty)}>
                          {session.difficulty} difficulty
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Understanding: {session.understanding}</span>
                      </div>

                      {(session.personalNotes || session.improvementNotes) && (
                        <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-border/60 text-xs">
                          {session.personalNotes && (
                            <div>
                              <span className="font-medium text-foreground/80">Notes: </span>
                              <span className="text-muted-foreground">{session.personalNotes}</span>
                            </div>
                          )}
                          {session.improvementNotes && (
                            <div>
                              <span className="font-medium text-amber-600 dark:text-amber-400">
                                To improve:{' '}
                              </span>
                              <span className="text-muted-foreground">
                                {session.improvementNotes}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </Card>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
