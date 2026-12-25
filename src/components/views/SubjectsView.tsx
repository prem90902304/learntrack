import { useState } from 'react';
import { ArrowRight, Pencil, Plus, Trash2 } from 'lucide-react';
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
import { Input, Label, Textarea } from '@/src/components/ui/controls.tsx';
import { ProgressBar } from '@/src/components/ui/switch-progress.tsx';
import { formatDuration } from '@/src/lib/utils.ts';
import type { SubjectRecord } from '@/src/shared/types.ts';

const SWATCH_COLORS = [
  '#5B7CFA',
  '#38BDF8',
  '#10B981',
  '#F59E0B',
  '#A78BFA',
  '#14B8A6',
  '#6366F1',
  '#F97316',
  '#06B6D4',
  '#84CC16',
  '#EC4899',
  '#EF4444',
];

interface SubjectsViewProps {
  subjects: SubjectRecord[];
  onCreateSubject: (payload: { name: string; description: string; color: string }) => Promise<void>;
  onUpdateSubject: (
    id: number,
    payload: { name: string; description: string; color: string },
  ) => Promise<void>;
  onDeleteSubject: (id: number) => Promise<void>;
  onSeedTopics: () => Promise<void>;
  onOpenSubjectTopics: (subjectId: number) => void;
  seedingTopics: boolean;
}

export function SubjectsView({
  subjects,
  onCreateSubject,
  onUpdateSubject,
  onDeleteSubject,
  onSeedTopics,
  onOpenSubjectTopics,
  seedingTopics,
}: SubjectsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SubjectRecord | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(SWATCH_COLORS[0]);
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setColor(SWATCH_COLORS[subjects.length % SWATCH_COLORS.length]);
    setModalOpen(true);
  };

  const openEdit = (subj: SubjectRecord) => {
    setEditing(subj);
    setName(subj.name);
    setDescription(subj.description);
    setColor(subj.color);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Please enter a subject name.');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await onUpdateSubject(editing.id, {
          name: name.trim(),
          description: description.trim(),
          color,
        });
      } else {
        await onCreateSubject({
          name: name.trim(),
          description: description.trim(),
          color,
        });
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (subj: SubjectRecord) => {
    await onDeleteSubject(subj.id);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {subjects.length} subject{subjects.length === 1 ? '' : 's'} tracked · Click any card to
          manage its topics.
        </p>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={onSeedTopics} disabled={seedingTopics}>
            {seedingTopics ? 'Loading...' : 'Load Starter Topics'}
          </Button>
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" />
            Add Subject
          </Button>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {subjects.map((subj) => (
          <Card key={subj.id} className="flex flex-col hover:border-primary/40 transition-colors">
            <CardContent className="p-5 flex-1 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-2.5 w-2.5 rounded-[3px] shrink-0"
                      style={{ backgroundColor: subj.color }}
                    />
                    <h3 className="font-display text-base font-semibold text-foreground truncate">
                      {subj.name}
                    </h3>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => openEdit(subj)}
                      aria-label={`Edit ${subj.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    {!subj.isDefault && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 hover:text-destructive"
                        onClick={() => handleDelete(subj)}
                        aria-label={`Delete ${subj.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>

                {subj.description && (
                  <p className="text-xs text-muted-foreground line-clamp-2">{subj.description}</p>
                )}

                <div className="pt-2 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Completion</span>
                    <span className="font-mono font-medium tabular-nums text-foreground">
                      {subj.completionPercentage}%
                    </span>
                  </div>
                  <ProgressBar value={subj.completionPercentage} color={subj.color} />
                </div>

                <div className="grid grid-cols-4 gap-2 pt-2 text-center border-t border-border/60">
                  <div>
                    <p className="font-mono text-sm font-semibold tabular-nums">
                      {subj.totalTopics}
                    </p>
                    <p className="text-[11px] text-muted-foreground">Total</p>
                  </div>
                  <div>
                    <p className="font-mono text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {subj.completedTopics}
                    </p>
                    <p className="text-[11px] text-muted-foreground">Done</p>
                  </div>
                  <div>
                    <p className="font-mono text-sm font-semibold tabular-nums">
                      {subj.pendingTopics}
                    </p>
                    <p className="text-[11px] text-muted-foreground">Pending</p>
                  </div>
                  <div>
                    <p className="font-mono text-sm font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                      {subj.revisionTopics}
                    </p>
                    <p className="text-[11px] text-muted-foreground">Revision</p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-border/60 text-xs">
                <span className="font-mono text-muted-foreground tabular-nums">
                  {formatDuration(subj.totalMinutes)} · {subj.totalProblems} prob
                </span>
                <button
                  type="button"
                  onClick={() => onOpenSubjectTopics(subj.id)}
                  className="inline-flex items-center gap-1 font-medium text-primary hover:underline cursor-pointer"
                >
                  Topics
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Subject' : 'Add Custom Subject'}</DialogTitle>
            <DialogDescription>
              Organize your placement prep and daily study topics under this subject.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="subj-name">Subject Name</Label>
              <Input
                id="subj-name"
                placeholder="e.g., System Design"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="subj-desc">Focus Areas (Optional)</Label>
              <Textarea
                id="subj-desc"
                placeholder="Key subtopics or exam scope..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="min-h-[64px]"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Accent Color</Label>
              <div className="flex flex-wrap gap-2">
                {SWATCH_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setColor(hex)}
                    aria-label={`Select color ${hex}`}
                    className={`h-7 w-7 rounded-md transition-transform cursor-pointer ${
                      color === hex ? 'ring-2 ring-ring ring-offset-2 ring-offset-card scale-105' : ''
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Subject'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
