import { useEffect, useMemo, useState } from 'react';
import { addDays, format, parseISO } from 'date-fns';
import { Check, ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';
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
import { Input, Label, Select, Textarea } from '@/src/components/ui/controls.tsx';
import { Switch } from '@/src/components/ui/switch-progress.tsx';
import { formatDisplayDate } from '@/src/lib/utils.ts';
import type {
  RevisionRecord,
  SubjectRecord,
  TopicRecord,
  UnderstandingLevel,
} from '@/src/shared/types.ts';

interface RevisionsViewProps {
  revisions: RevisionRecord[];
  subjects: SubjectRecord[];
  topics: TopicRecord[];
  todayDate: string;
  prefillTopic?: TopicRecord | null;
  onClearPrefillTopic?: () => void;
  onCreateRevision: (payload: {
    subjectId: number;
    topicId: number | null;
    topicName: string;
    scheduledDate: string;
    notes: string;
  }) => Promise<void>;
  onCompleteRevision: (
    id: number,
    payload: {
      revisedDate: string;
      confidence: UnderstandingLevel;
      notes: string;
      scheduleNext: boolean;
      nextScheduledDate?: string;
    },
  ) => Promise<void>;
  onDeleteRevision: (id: number) => Promise<void>;
}

type RevisionTab = 'All' | 'Overdue' | 'Upcoming' | 'Revised';

export function RevisionsView({
  revisions,
  subjects,
  topics,
  todayDate,
  prefillTopic,
  onClearPrefillTopic,
  onCreateRevision,
  onCompleteRevision,
  onDeleteRevision,
}: RevisionsViewProps) {
  const [tab, setTab] = useState<RevisionTab>('All');
  const [expandedId, setExpandedId] = useState<number | null>(null);

  // Add revision modal
  const [addOpen, setAddOpen] = useState(false);
  const [subjectId, setSubjectId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [topicName, setTopicName] = useState('');
  const [scheduledDate, setScheduledDate] = useState(todayDate);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Complete revision modal
  const [completingRev, setCompletingRev] = useState<RevisionRecord | null>(null);
  const [revisedDate, setRevisedDate] = useState(todayDate);
  const [confidence, setConfidence] = useState<UnderstandingLevel>('Good');
  const [revNotes, setRevNotes] = useState('');
  const [scheduleNext, setScheduleNext] = useState(true);
  const [nextDate, setNextDate] = useState('');
  const [completing, setCompleting] = useState(false);

  useEffect(() => {
    if (prefillTopic) {
      setSubjectId(String(prefillTopic.subjectId));
      setTopicId(String(prefillTopic.id));
      setTopicName(prefillTopic.name);
      setScheduledDate(format(addDays(parseISO(todayDate), 1), 'yyyy-MM-dd'));
      setNotes('');
      setAddOpen(true);
      onClearPrefillTopic?.();
    }
  }, [prefillTopic, todayDate, onClearPrefillTopic]);

  const counts = useMemo(() => {
    const overdue = revisions.filter((r) => r.isOverdue).length;
    const upcoming = revisions.filter((r) => r.status === 'Pending' && !r.isOverdue).length;
    const revised = revisions.filter((r) => r.status === 'Revised').length;
    const totalLogs = revisions.reduce((acc, r) => acc + r.logs.length, 0);
    return { overdue, upcoming, revised, totalLogs, all: revisions.length };
  }, [revisions]);

  const filtered = useMemo(() => {
    return revisions.filter((r) => {
      if (tab === 'Overdue') return r.isOverdue;
      if (tab === 'Upcoming') return r.status === 'Pending' && !r.isOverdue;
      if (tab === 'Revised') return r.status === 'Revised';
      return true;
    });
  }, [revisions, tab]);

  const subjectTopics = useMemo(
    () => topics.filter((t) => String(t.subjectId) === subjectId),
    [topics, subjectId],
  );

  const openAdd = () => {
    setSubjectId(subjects[0] ? String(subjects[0].id) : '');
    setTopicId('');
    setTopicName('');
    setScheduledDate(todayDate);
    setNotes('');
    setAddOpen(true);
  };

  const openComplete = (r: RevisionRecord) => {
    setCompletingRev(r);
    setRevisedDate(todayDate);
    setConfidence('Good');
    setRevNotes('');
    setScheduleNext(true);
    const interval = r.revisionCount === 0 ? 3 : r.revisionCount === 1 ? 7 : r.revisionCount === 2 ? 14 : 30;
    setNextDate(format(addDays(parseISO(todayDate), interval), 'yyyy-MM-dd'));
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectId || !topicName.trim()) {
      toast.error('Please pick a subject and enter a topic.');
      return;
    }
    setSaving(true);
    try {
      await onCreateRevision({
        subjectId: Number(subjectId),
        topicId: topicId ? Number(topicId) : null,
        topicName: topicName.trim(),
        scheduledDate,
        notes: notes.trim(),
      });
      setAddOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleCompleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completingRev) return;
    setCompleting(true);
    try {
      await onCompleteRevision(completingRev.id, {
        revisedDate,
        confidence,
        notes: revNotes.trim(),
        scheduleNext,
        nextScheduledDate: scheduleNext ? nextDate : undefined,
      });
      setCompletingRev(null);
    } finally {
      setCompleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Overdue</p>
          <p
            className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${
              counts.overdue > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-foreground'
            }`}
          >
            {counts.overdue}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Upcoming &amp; Due Today</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">{counts.upcoming}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Completed Topics</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
            {counts.revised}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Total Revision Cycles</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">{counts.totalLogs}</p>
        </Card>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-secondary/70">
          {(['All', 'Overdue', 'Upcoming', 'Revised'] as RevisionTab[]).map((item) => {
            const c =
              item === 'All'
                ? counts.all
                : item === 'Overdue'
                  ? counts.overdue
                  : item === 'Upcoming'
                    ? counts.upcoming
                    : counts.revised;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setTab(item)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === item
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {item} <span className="font-mono opacity-75 ml-1">{c}</span>
              </button>
            );
          })}
        </div>

        <Button size="sm" onClick={openAdd}>
          <Plus className="h-3.5 w-3.5" />
          Schedule Revision
        </Button>
      </div>

      {/* Revisions list */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-14 text-center space-y-3">
            <p className="text-sm font-medium text-foreground">
              {tab === 'All' ? 'No revision topics scheduled yet.' : `No ${tab.toLowerCase()} revisions.`}
            </p>
            <Button size="sm" onClick={openAdd}>
              <Plus className="h-3.5 w-3.5" />
              Add Topic for Revision
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card className="divide-y divide-border overflow-hidden">
          {filtered.map((rev) => {
            const isExpanded = expandedId === rev.id;
            return (
              <div key={rev.id} className="p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                      <span
                        className="inline-block h-2 w-2 rounded-[2px]"
                        style={{ backgroundColor: rev.subjectColor }}
                      />
                      <span className="font-medium text-foreground/90">{rev.subjectName}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-mono tabular-nums ${
                          rev.isOverdue
                            ? 'text-rose-600 dark:text-rose-400 font-medium'
                            : rev.scheduledDate === todayDate && rev.status === 'Pending'
                              ? 'text-amber-600 dark:text-amber-400 font-medium'
                              : ''
                        }`}
                      >
                        {rev.status === 'Revised'
                          ? `Revised ${formatDisplayDate(rev.lastRevisedDate, 'MMM d')}`
                          : rev.isOverdue
                            ? `Overdue (${formatDisplayDate(rev.scheduledDate, 'MMM d')})`
                            : rev.scheduledDate === todayDate
                              ? 'Due today'
                              : `Scheduled ${formatDisplayDate(rev.scheduledDate, 'MMM d')}`}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {rev.revisionCount}x revised
                      </span>
                    </div>
                    <h3 className="font-display text-[15px] font-semibold text-foreground">
                      {rev.topicName}
                    </h3>
                    {rev.notes && <p className="text-xs text-muted-foreground">{rev.notes}</p>}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button size="sm" variant="outline" onClick={() => openComplete(rev)}>
                      <Check className="h-3.5 w-3.5" />
                      Mark Revised
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => setExpandedId(isExpanded ? null : rev.id)}
                      aria-label="Toggle revision history"
                    >
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 hover:text-destructive"
                      onClick={() => onDeleteRevision(rev.id)}
                      aria-label={`Delete ${rev.topicName}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="pt-3 border-t border-border/60">
                    <p className="text-xs font-medium text-muted-foreground mb-2">
                      Revision History ({rev.logs.length})
                    </p>
                    {rev.logs.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        No completed revision logs yet for this topic.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {rev.logs.map((log) => (
                          <div
                            key={log.id}
                            className="flex flex-wrap items-baseline justify-between gap-2 text-xs py-1 border-b border-border/40 last:border-b-0"
                          >
                            <div className="space-x-2">
                              <span className="font-mono tabular-nums text-foreground">
                                {formatDisplayDate(log.revisedDate, 'MMM d, yyyy')}
                              </span>
                              <span className="text-muted-foreground">·</span>
                              <span className="text-primary font-medium">{log.confidence}</span>
                            </div>
                            {log.notes && (
                              <span className="text-muted-foreground max-w-md">{log.notes}</span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </Card>
      )}

      {/* Add Revision Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Schedule Revision Topic</DialogTitle>
            <DialogDescription>Set a target date to reinforce recall.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="rev-subj">Subject</Label>
              <Select
                id="rev-subj"
                value={subjectId}
                onChange={(e) => {
                  setSubjectId(e.target.value);
                  setTopicId('');
                }}
                required
              >
                <option value="" disabled>
                  Select subject
                </option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
            {subjectTopics.length > 0 && (
              <div className="space-y-1.5">
                <Label htmlFor="rev-topic-pick">Link Topic (Optional)</Label>
                <Select
                  id="rev-topic-pick"
                  value={topicId}
                  onChange={(e) => {
                    setTopicId(e.target.value);
                    const found = subjectTopics.find((t) => String(t.id) === e.target.value);
                    if (found) setTopicName(found.name);
                  }}
                >
                  <option value="">Custom topic</option>
                  {subjectTopics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </Select>
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="rev-name">Topic Name</Label>
              <Input
                id="rev-name"
                placeholder="e.g., ACID Properties & Isolation Levels"
                value={topicName}
                onChange={(e) => setTopicName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rev-date">Revision Date</Label>
              <Input
                id="rev-date"
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rev-notes">Focus Notes (Optional)</Label>
              <Textarea
                id="rev-notes"
                placeholder="What to quiz yourself on..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Scheduling...' : 'Save Revision'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Mark Revised Dialog */}
      <Dialog open={Boolean(completingRev)} onOpenChange={(o) => !o && setCompletingRev(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Record Revision</DialogTitle>
            <DialogDescription>
              {completingRev ? `Topic: ${completingRev.topicName}` : ''}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCompleteSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="comp-date">Revised Date</Label>
                <Input
                  id="comp-date"
                  type="date"
                  value={revisedDate}
                  onChange={(e) => setRevisedDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="comp-conf">Confidence</Label>
                <Select
                  id="comp-conf"
                  value={confidence}
                  onChange={(e) => setConfidence(e.target.value as UnderstandingLevel)}
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Good">Good</option>
                  <option value="Mastered">Mastered</option>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="comp-notes">Notes (Optional)</Label>
              <Textarea
                id="comp-notes"
                placeholder="Key takeaways or gaps discovered during recall..."
                value={revNotes}
                onChange={(e) => setRevNotes(e.target.value)}
              />
            </div>
            <div className="flex items-center justify-between gap-3 pt-2 border-t border-border">
              <div>
                <Label htmlFor="comp-next">Schedule next spaced revision</Label>
                <p className="text-[11px] text-muted-foreground">
                  Keeps this topic in your upcoming queue.
                </p>
              </div>
              <Switch id="comp-next" checked={scheduleNext} onCheckedChange={setScheduleNext} />
            </div>
            {scheduleNext && (
              <div className="space-y-1.5">
                <Label htmlFor="comp-next-date">Next Revision Date</Label>
                <Input
                  id="comp-next-date"
                  type="date"
                  value={nextDate}
                  onChange={(e) => setNextDate(e.target.value)}
                  required
                />
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setCompletingRev(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={completing}>
                {completing ? 'Saving...' : 'Complete Revision'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
