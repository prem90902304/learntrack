import { useEffect, useState } from 'react';
import { Download, LogOut, Moon, Sun, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/card.tsx';
import { Button } from '@/src/components/ui/button.tsx';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog.tsx';
import { Input, Label } from '@/src/components/ui/controls.tsx';
import { Switch } from '@/src/components/ui/switch-progress.tsx';
import { downloadCsv } from '@/src/lib/utils.ts';
import type { AppBootstrapData, UserProfile } from '@/src/shared/types.ts';

interface SettingsViewProps {
  data: AppBootstrapData;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onUpdateProfile: (payload: Partial<Pick<UserProfile, 'displayName' | 'dailyStudyTargetMinutes' | 'dailyProblemsTarget' | 'themePreference'>>) => Promise<void>;
  onSeedTopics: () => Promise<void>;
  onResetData: () => Promise<void>;
  onSignOut: () => Promise<void>;
  seedingTopics: boolean;
}

export function SettingsView({
  data,
  theme,
  onToggleTheme,
  onUpdateProfile,
  onSeedTopics,
  onResetData,
  onSignOut,
  seedingTopics,
}: SettingsViewProps) {
  const [displayName, setDisplayName] = useState(data.profile.displayName);
  const [dailyMinutes, setDailyMinutes] = useState(String(data.profile.dailyStudyTargetMinutes));
  const [dailyProblems, setDailyProblems] = useState(String(data.profile.dailyProblemsTarget));
  const [saving, setSaving] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    setDisplayName(data.profile.displayName);
    setDailyMinutes(String(data.profile.dailyStudyTargetMinutes));
    setDailyProblems(String(data.profile.dailyProblemsTarget));
  }, [data.profile.displayName, data.profile.dailyStudyTargetMinutes, data.profile.dailyProblemsTarget]);

  const handleSaveTargets = async (e: React.FormEvent) => {
    e.preventDefault();
    const minVal = Number(dailyMinutes);
    const probVal = Number(dailyProblems);
    if (!displayName.trim()) {
      toast.error('Display name cannot be empty.');
      return;
    }
    if (!Number.isFinite(minVal) || minVal < 15 || minVal > 960) {
      toast.error('Daily study target must be between 15 and 960 minutes.');
      return;
    }
    if (!Number.isFinite(probVal) || probVal < 0 || probVal > 200) {
      toast.error('Daily problems target must be between 0 and 200.');
      return;
    }
    setSaving(true);
    try {
      await onUpdateProfile({
        displayName: displayName.trim(),
        dailyStudyTargetMinutes: Math.round(minVal),
        dailyProblemsTarget: Math.round(probVal),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleExportAll = () => {
    downloadCsv(
      `learntrack-backup-${data.todayDate}.csv`,
      [
        'Date',
        'Day #',
        'Subject',
        'Topic',
        'Duration (min)',
        'Problems',
        'Difficulty',
        'Understanding',
        'Status',
        'Notes',
      ],
      data.sessions.map((s) => [
        s.sessionDate,
        s.learningDayNumber,
        s.subjectName,
        s.topicName,
        s.durationMinutes,
        s.problemsSolved,
        s.difficulty,
        s.understanding,
        s.status,
        s.personalNotes,
      ]),
    );
    toast.success('Exported your learning sessions as CSV.');
  };

  const handleConfirmReset = async () => {
    setResetting(true);
    try {
      await onResetData();
      setResetDialogOpen(false);
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Profile & Daily Targets */}
      <Card>
        <CardHeader>
          <CardTitle>Profile &amp; Daily Targets</CardTitle>
          <CardDescription>
            These targets power Today&apos;s Overview on your dashboard.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveTargets} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="settings-name">Display Name</Label>
                <Input
                  id="settings-name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="settings-email">Account Email</Label>
                <Input
                  id="settings-email"
                  value={data.profile.email}
                  readOnly
                  className="bg-secondary/40 text-muted-foreground"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="settings-minutes">Daily Study Target (minutes)</Label>
                <Input
                  id="settings-minutes"
                  type="number"
                  min={15}
                  max={960}
                  value={dailyMinutes}
                  onChange={(e) => setDailyMinutes(e.target.value)}
                  className="font-mono"
                  required
                />
                <p className="text-[11px] text-muted-foreground">
                  180 minutes equals 3 hours per day.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="settings-problems">Daily Problems Target</Label>
                <Input
                  id="settings-problems"
                  type="number"
                  min={0}
                  max={200}
                  value={dailyProblems}
                  onChange={(e) => setDailyProblems(e.target.value)}
                  className="font-mono"
                  required
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Preferences'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Appearance */}
      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
          <CardDescription>Switch between dark and light workspace themes.</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-sm">
            {theme === 'dark' ? (
              <Moon className="h-4 w-4 text-primary" />
            ) : (
              <Sun className="h-4 w-4 text-amber-500" />
            )}
            <div>
              <p className="font-medium text-foreground">
                {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
              </p>
              <p className="text-xs text-muted-foreground">Default theme is dark mode.</p>
            </div>
          </div>
          <Switch
            aria-label="Toggle dark mode"
            checked={theme === 'dark'}
            onCheckedChange={onToggleTheme}
          />
        </CardContent>
      </Card>

      {/* Data Management */}
      <Card>
        <CardHeader>
          <CardTitle>Data Management</CardTitle>
          <CardDescription>
            Load starter syllabus topics, export your study log, or sign out.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 py-2 border-b border-border/60">
            <div>
              <p className="text-sm font-medium text-foreground">Starter Placement Syllabus</p>
              <p className="text-xs text-muted-foreground">
                Adds unstarted core topics across your 11 default subjects without duplicates.
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={onSeedTopics} disabled={seedingTopics}>
              {seedingTopics ? 'Adding...' : 'Load Starter Topics'}
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 py-2 border-b border-border/60">
            <div>
              <p className="text-sm font-medium text-foreground">Export Study Log</p>
              <p className="text-xs text-muted-foreground">
                Download all {data.sessions.length} logged learning session
                {data.sessions.length === 1 ? '' : 's'} as CSV.
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={handleExportAll}>
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 py-2 border-b border-border/60">
            <div>
              <p className="text-sm font-medium text-foreground">Reset Learning Data</p>
              <p className="text-xs text-muted-foreground">
                Permanently removes your sessions, topics, revisions, goals, and custom subjects.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="text-destructive border-destructive/30 hover:bg-destructive/10"
              onClick={() => setResetDialogOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Reset Data
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div>
              <p className="text-sm font-medium text-foreground">Sign Out</p>
              <p className="text-xs text-muted-foreground">
                Signed in as {data.profile.email}
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={onSignOut}>
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reset all learning data?</DialogTitle>
            <DialogDescription>
              This permanently deletes all sessions, topics, revisions, goals, and custom subjects.
              Your 11 default subjects will remain intact.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setResetDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleConfirmReset} disabled={resetting}>
              {resetting ? 'Resetting...' : 'Yes, Reset Data'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
