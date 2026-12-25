import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog.tsx';
import { Button } from '@/src/components/ui/button.tsx';
import { Input, Label, Select, Textarea } from '@/src/components/ui/controls.tsx';
import type {
  DifficultyLevel,
  LearningSessionRecord,
  SessionStatus,
  SubjectRecord,
  TopicRecord,
  UnderstandingLevel,
} from '@/src/shared/types.ts';
import { getLocalTodayDate } from '@/src/lib/utils.ts';

export interface SessionFormPayload {
  subjectId: number;
  topicId: number | null;
  planBlockId: number | null;
  sessionDate: string;
  topicName: string;
  subtopics: string;
  description: string;
  startTime: string;
  durationMinutes: number;
  problemsSolved: number;
  difficulty: DifficultyLevel;
  understanding: UnderstandingLevel;
  status: SessionStatus;
  personalNotes: string;
  improvementNotes: string;
}

interface SessionFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subjects: SubjectRecord[];
  topics: TopicRecord[];
  sessions: LearningSessionRecord[];
  editingSession?: LearningSessionRecord | null;
  defaultDate?: string;
  initialValues?: Partial<SessionFormPayload>;
  onSubmit: (payload: SessionFormPayload, id?: number) => Promise<void>;
}

export function SessionFormModal({
  open,
  onOpenChange,
  subjects,
  topics,
  sessions,
  editingSession,
  defaultDate,
  initialValues,
  onSubmit,
}: SessionFormModalProps) {
  const [sessionDate, setSessionDate] = useState(defaultDate || getLocalTodayDate());
  const [subjectId, setSubjectId] = useState<string>('');
  const [topicId, setTopicId] = useState<string>('');
  const [planBlockId, setPlanBlockId] = useState<number | null>(null);
  const [topicName, setTopicName] = useState('');
  const [subtopics, setSubtopics] = useState('');
  const [description, setDescription] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [problemsSolved, setProblemsSolved] = useState('0');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Medium');
  const [understanding, setUnderstanding] = useState<UnderstandingLevel>('Intermediate');
  const [status, setStatus] = useState<SessionStatus>('Completed');
  const [personalNotes, setPersonalNotes] = useState('');
  const [improvementNotes, setImprovementNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingSession) {
      setSessionDate(editingSession.sessionDate);
      setSubjectId(String(editingSession.subjectId));
      setTopicId(editingSession.topicId ? String(editingSession.topicId) : '');
      setPlanBlockId(editingSession.planBlockId);
      setTopicName(editingSession.topicName);
      setSubtopics(editingSession.subtopics);
      setDescription(editingSession.description);
      setStartTime(editingSession.startTime || '09:00');
      setDurationMinutes(String(editingSession.durationMinutes));
      setProblemsSolved(String(editingSession.problemsSolved));
      setDifficulty(editingSession.difficulty);
      setUnderstanding(editingSession.understanding);
      setStatus(editingSession.status);
      setPersonalNotes(editingSession.personalNotes);
      setImprovementNotes(editingSession.improvementNotes);
    } else {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      setSessionDate(defaultDate || getLocalTodayDate());
      setSubjectId(initialValues?.subjectId ? String(initialValues.subjectId) : subjects[0] ? String(subjects[0].id) : '');
      setTopicId(initialValues?.topicId ? String(initialValues.topicId) : '');
      setPlanBlockId(initialValues?.planBlockId ?? null);
      setTopicName(initialValues?.topicName || '');
      setSubtopics(initialValues?.subtopics || '');
      setDescription(initialValues?.description || '');
      setStartTime(initialValues?.startTime || `${hh}:${mm}`);
      setDurationMinutes(String(initialValues?.durationMinutes ?? 60));
      setProblemsSolved(String(initialValues?.problemsSolved ?? 0));
      setDifficulty(initialValues?.difficulty || 'Medium');
      setUnderstanding(initialValues?.understanding || 'Intermediate');
      setStatus(initialValues?.status || 'Completed');
      setPersonalNotes(initialValues?.personalNotes || '');
      setImprovementNotes(initialValues?.improvementNotes || '');
    }
  }, [open, editingSession, defaultDate, subjects, initialValues]);

  const subjectTopics = useMemo(
    () => topics.filter((t) => String(t.subjectId) === subjectId),
    [topics, subjectId],
  );

  // Compute preview Learning Day Number accurately
  const calculatedDayNumber = useMemo(() => {
    if (editingSession && editingSession.sessionDate === sessionDate) {
      return editingSession.learningDayNumber;
    }
    const existingDates = new Set(sessions.map((s) => s.sessionDate));
    existingDates.add(sessionDate);
    const sorted = Array.from(existingDates).sort();
    return sorted.indexOf(sessionDate) + 1;
  }, [sessions, sessionDate, editingSession]);

  const handleTopicPick = (pickedId: string) => {
    setTopicId(pickedId);
    const found = subjectTopics.find((t) => String(t.id) === pickedId);
    if (found) {
      setTopicName(found.name);
      setDifficulty(found.difficulty);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericSubject = Number(subjectId);
    const numericDuration = Number(durationMinutes);
    const numericProblems = Number(problemsSolved);

    if (!numericSubject) {
      toast.error('Please select a subject.');
      return;
    }
    if (!topicName.trim()) {
      toast.error('Please enter a topic name.');
      return;
    }
    if (!Number.isFinite(numericDuration) || numericDuration < 1 || numericDuration > 960) {
      toast.error('Duration must be between 1 and 960 minutes.');
      return;
    }
    if (!Number.isFinite(numericProblems) || numericProblems < 0 || numericProblems > 500) {
      toast.error('Problems solved must be between 0 and 500.');
      return;
    }

    setSaving(true);
    try {
      await onSubmit(
        {
          subjectId: numericSubject,
          topicId: topicId ? Number(topicId) : null,
          planBlockId,
          sessionDate,
          topicName: topicName.trim(),
          subtopics: subtopics.trim(),
          description: description.trim(),
          startTime,
          durationMinutes: Math.round(numericDuration),
          problemsSolved: Math.round(numericProblems),
          difficulty,
          understanding,
          status,
          personalNotes: personalNotes.trim(),
          improvementNotes: improvementNotes.trim(),
        },
        editingSession?.id,
      );
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {editingSession ? 'Edit Learning Session' : 'Log Daily Learning Session'}
          </DialogTitle>
          <DialogDescription>
            Day #{calculatedDayNumber} · Multiple sessions on the same date count as one active
            learning day.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleFormSubmit} className="space-y-4 mt-1">
          <div className="grid sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="session-date">Date</Label>
              <Input
                id="session-date"
                type="date"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="session-start">Start Time</Label>
              <Input
                id="session-start"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="session-subject">Subject</Label>
            <Select
              id="session-subject"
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

          <div className="space-y-1.5">
            <Label htmlFor="session-topic-name">Topic</Label>
            <Input
              id="session-topic-name"
              placeholder="What did you study?"
              value={topicName}
              onChange={(e) => setTopicName(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="session-duration">Duration (min)</Label>
              <Input
                id="session-duration"
                type="number"
                min={1}
                max={960}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                required
                className="font-mono"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="session-problems">Problems</Label>
              <Input
                id="session-problems"
                type="number"
                min={0}
                max={500}
                value={problemsSolved}
                onChange={(e) => setProblemsSolved(e.target.value)}
                className="font-mono"
              />
            </div>
            <div className="space-y-1.5 col-span-2 sm:col-span-1">
              <Label htmlFor="session-status">Status</Label>
              <Select
                id="session-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as SessionStatus)}
              >
                <option value="Completed">Completed</option>
                <option value="In Progress">In Progress</option>
                <option value="Needs Revision">Needs Revision</option>
              </Select>
            </div>
          </div>

          <details className="group rounded-lg border border-border px-3.5 py-3">
            <summary className="cursor-pointer select-none text-xs font-medium text-muted-foreground marker:text-primary">
              More details <span className="ml-1 text-[11px] font-normal">(optional)</span>
            </summary>
            <div className="mt-4 space-y-4 border-t border-border pt-4">
              <div className="grid sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <Label htmlFor="session-topic-link">Link Existing Topic</Label>
                  <Select
                    id="session-topic-link"
                    value={topicId}
                    onChange={(e) => handleTopicPick(e.target.value)}
                  >
                    <option value="">None / Custom topic</option>
                    {subjectTopics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.status})
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="session-subtopics">Subtopics Covered</Label>
                  <Input
                    id="session-subtopics"
                    placeholder="e.g., Lower bound, Aggressive Cows"
                    value={subtopics}
                    onChange={(e) => setSubtopics(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="session-desc">What I Learned</Label>
                <Textarea
                  id="session-desc"
                  placeholder="Key concepts or takeaways..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <Label htmlFor="session-difficulty">Difficulty</Label>
                  <Select
                    id="session-difficulty"
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                  >
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="session-understanding">Understanding</Label>
                  <Select
                    id="session-understanding"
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
              <div className="grid sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <Label htmlFor="session-notes">Personal Notes</Label>
                  <Textarea
                    id="session-notes"
                    placeholder="Edge cases, formulas, or code snippets..."
                    value={personalNotes}
                    onChange={(e) => setPersonalNotes(e.target.value)}
                    className="min-h-[64px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="session-improve">What I Need to Improve</Label>
                  <Textarea
                    id="session-improve"
                    placeholder="Areas to practice more..."
                    value={improvementNotes}
                    onChange={(e) => setImprovementNotes(e.target.value)}
                    className="min-h-[64px]"
                  />
                </div>
              </div>
            </div>
          </details>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editingSession ? 'Save Changes' : 'Save Session'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
