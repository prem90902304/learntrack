import { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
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
import { getDifficultyColorClass, getStatusColorClass } from '@/src/lib/utils.ts';
import type {
  DifficultyLevel,
  SubjectRecord,
  TopicRecord,
  TopicStatus,
  UnderstandingLevel,
} from '@/src/shared/types.ts';

interface TopicsViewProps {
  topics: TopicRecord[];
  subjects: SubjectRecord[];
  initialSubjectId?: number | null;
  onCreateTopic: (payload: {
    subjectId: number;
    name: string;
    status: TopicStatus;
    difficulty: DifficultyLevel;
    understanding: UnderstandingLevel;
    notes: string;
  }) => Promise<void>;
  onUpdateTopic: (
    id: number,
    payload: Partial<{
      subjectId: number;
      name: string;
      status: TopicStatus;
      difficulty: DifficultyLevel;
      understanding: UnderstandingLevel;
      notes: string;
    }>,
  ) => Promise<void>;
  onDeleteTopic: (id: number) => Promise<void>;
  onQuickScheduleRevision: (topic: TopicRecord) => void;
  onSeedTopics: () => Promise<void>;
  seedingTopics: boolean;
}

const STATUS_TABS: ('All' | TopicStatus)[] = [
  'All',
  'Not Started',
  'In Progress',
  'Completed',
  'Needs Revision',
];

export function TopicsView({
  topics,
  subjects,
  initialSubjectId,
  onCreateTopic,
  onUpdateTopic,
  onDeleteTopic,
  onQuickScheduleRevision,
  onSeedTopics,
  seedingTopics,
}: TopicsViewProps) {
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<string>(
    initialSubjectId ? String(initialSubjectId) : 'all',
  );
  const [statusFilter, setStatusFilter] = useState<'All' | TopicStatus>('All');

  useEffect(() => {
    if (initialSubjectId) {
      setSubjectFilter(String(initialSubjectId));
    }
  }, [initialSubjectId]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TopicRecord | null>(null);
  const [subjectId, setSubjectId] = useState('');
  const [name, setName] = useState('');
  const [status, setStatus] = useState<TopicStatus>('Not Started');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Medium');
  const [understanding, setUnderstanding] = useState<UnderstandingLevel>('Beginner');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return topics.filter((t) => {
      if (subjectFilter !== 'all' && String(t.subjectId) !== subjectFilter) return false;
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      if (q) {
        const hay = `${t.name} ${t.subjectName} ${t.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [topics, search, subjectFilter, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setSubjectId(
      subjectFilter !== 'all' ? subjectFilter : subjects[0] ? String(subjects[0].id) : '',
    );
    setName('');
    setStatus('Not Started');
    setDifficulty('Medium');
    setUnderstanding('Beginner');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (t: TopicRecord) => {
    setEditing(t);
    setSubjectId(String(t.subjectId));
    setName(t.name);
    setStatus(t.status);
    setDifficulty(t.difficulty);
    setUnderstanding(t.understanding);
    setNotes(t.notes);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectId || !name.trim()) {
      toast.error('Subject and topic name are required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        subjectId: Number(subjectId),
        name: name.trim(),
        status,
        difficulty,
        understanding,
        notes: notes.trim(),
      };
      if (editing) {
        await onUpdateTopic(editing.id, payload);
      } else {
        await onCreateTopic(payload);
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              placeholder="Search topics..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="w-[200px]"
            aria-label="Filter by subject"
          >
            <option value="all">All Subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex items-center gap-2">
          {topics.length === 0 && (
            <Button variant="outline" size="sm" onClick={onSeedTopics} disabled={seedingTopics}>
              {seedingTopics ? 'Loading...' : 'Load Starter Topics'}
            </Button>
          )}
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" />
            Add Topic
          </Button>
        </div>
      </div>

      {/* Status segmented filter */}
      <div className="flex items-center gap-1 p-1 rounded-lg bg-secondary/70 overflow-x-auto w-fit max-w-full">
        {STATUS_TABS.map((tab) => {
          const count =
            tab === 'All'
              ? topics.filter((t) => subjectFilter === 'all' || String(t.subjectId) === subjectFilter).length
              : topics.filter(
                  (t) =>
                    t.status === tab &&
                    (subjectFilter === 'all' || String(t.subjectId) === subjectFilter),
                ).length;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                statusFilter === tab
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab} <span className="font-mono opacity-75 ml-1">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Topics Table */}
      <Card>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="py-14 px-4 text-center space-y-3">
              <p className="text-sm font-medium text-foreground">
                {topics.length === 0 ? 'No topics added yet.' : 'No topics match your current filter.'}
              </p>
              <div className="flex items-center justify-center gap-2">
                {topics.length === 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={onSeedTopics}
                    disabled={seedingTopics}
                  >
                    Load Starter Syllabus
                  </Button>
                )}
                <Button size="sm" onClick={openCreate}>
                  <Plus className="h-3.5 w-3.5" />
                  Add Topic
                </Button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th className="py-3 px-4 font-medium">Topic</th>
                    <th className="py-3 px-3 font-medium">Subject</th>
                    <th className="py-3 px-3 font-medium">Difficulty</th>
                    <th className="py-3 px-3 font-medium">Understanding</th>
                    <th className="py-3 px-3 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {filtered.map((t) => (
                    <tr key={t.id} className="hover:bg-secondary/25 transition-colors">
                      <td className="py-3 px-4 max-w-[300px]">
                        <div className="font-medium text-foreground truncate">{t.name}</div>
                        {t.notes && (
                          <div className="text-xs text-muted-foreground truncate mt-0.5">
                            {t.notes}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs text-foreground/85 whitespace-nowrap">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="h-2 w-2 rounded-[2px] shrink-0"
                            style={{ backgroundColor: t.subjectColor }}
                          />
                          {t.subjectName}
                        </span>
                      </td>
                      <td
                        className={`py-3 px-3 text-xs font-medium whitespace-nowrap ${getDifficultyColorClass(
                          t.difficulty,
                        )}`}
                      >
                        {t.difficulty}
                      </td>
                      <td className="py-3 px-3 text-xs text-muted-foreground whitespace-nowrap">
                        {t.understanding}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <select
                          aria-label={`Change status for ${t.name}`}
                          value={t.status}
                          onChange={(e) =>
                            onUpdateTopic(t.id, { status: e.target.value as TopicStatus })
                          }
                          className={`bg-transparent text-xs font-medium focus:outline-none focus:ring-1 focus:ring-ring rounded px-1 py-0.5 cursor-pointer ${getStatusColorClass(
                            t.status,
                          )}`}
                        >
                          <option className="text-foreground bg-popover" value="Not Started">
                            Not Started
                          </option>
                          <option className="text-foreground bg-popover" value="In Progress">
                            In Progress
                          </option>
                          <option className="text-foreground bg-popover" value="Completed">
                            Completed
                          </option>
                          <option className="text-foreground bg-popover" value="Needs Revision">
                            Needs Revision
                          </option>
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => onQuickScheduleRevision(t)}
                            title="Schedule revision"
                            aria-label={`Schedule revision for ${t.name}`}
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => openEdit(t)}
                            aria-label={`Edit ${t.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 hover:text-destructive"
                            onClick={() => onDeleteTopic(t.id)}
                            aria-label={`Delete ${t.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Topic' : 'Add New Topic'}</DialogTitle>
            <DialogDescription>Track syllabus coverage and mastery level per subject.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="topic-subj">Subject</Label>
              <Select
                id="topic-subj"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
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
            <div className="space-y-1.5">
              <Label htmlFor="topic-name">Topic Name</Label>
              <Input
                id="topic-name"
                placeholder="e.g., Dijkstra Shortest Path Algorithm"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="topic-status">Status</Label>
                <Select
                  id="topic-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TopicStatus)}
                >
                  <option value="Not Started">Not Started</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                  <option value="Needs Revision">Needs Revision</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="topic-diff">Difficulty</Label>
                <Select
                  id="topic-diff"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                >
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="topic-und">Understanding</Label>
                <Select
                  id="topic-und"
                  value={understanding}
                  onChange={(e) => setUnderstanding(e.target.value as UnderstandingLevel)}
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Good">Good</option>
                  <option value="Mastered">Mastered</option>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="topic-notes">Notes (Optional)</Label>
              <Textarea
                id="topic-notes"
                placeholder="Reference links, key patterns, or interview traps..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Topic'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
