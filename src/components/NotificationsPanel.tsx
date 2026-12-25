import { useEffect, useMemo, useState } from 'react';
import { Bell, BellOff, Check, Clock3, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/src/components/ui/button.tsx';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog.tsx';
import type { AppBootstrapData, NavSection } from '@/src/shared/types.ts';

interface Reminder {
  id: string;
  title: string;
  detail: string;
  section: NavSection;
  tone: 'amber' | 'rose' | 'blue';
}

function dayDifference(fromDate: string, toDate: string) {
  const [fromYear, fromMonth, fromDay] = fromDate.split('-').map(Number);
  const [toYear, toMonth, toDay] = toDate.split('-').map(Number);
  const from = Date.UTC(fromYear, fromMonth - 1, fromDay);
  const to = Date.UTC(toYear, toMonth - 1, toDay);
  return Math.round((to - from) / 86_400_000);
}

function readDismissed(key: string): string[] {
  try {
    const value = JSON.parse(window.localStorage.getItem(key) || '[]') as unknown;
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export function NotificationsPanel({
  data,
  onNavigate,
}: {
  data: AppBootstrapData;
  onNavigate: (section: NavSection) => void;
}) {
  const [open, setOpen] = useState(false);
  const [browserAlertsEnabled, setBrowserAlertsEnabled] = useState(() =>
    typeof window !== 'undefined' && window.localStorage.getItem(`learntrack-browser-alerts:${data.profile.uid}`) === 'true',
  );
  const dismissedKey = `learntrack-notifications-dismissed:${data.profile.uid}:${data.todayDate}`;
  const [dismissedIds, setDismissedIds] = useState<string[]>(() => readDismissed(dismissedKey));

  useEffect(() => {
    setDismissedIds(readDismissed(dismissedKey));
  }, [dismissedKey]);

  const reminders = useMemo<Reminder[]>(() => {
    const today = data.todayDate;
    const next: Reminder[] = [];

    data.studyPlan.filter((block) => block.active).forEach((block) => {
      const loggedMinutes = data.sessions
        .filter((session) => session.planBlockId === block.id && session.sessionDate === today)
        .reduce((total, session) => total + session.durationMinutes, 0);
      const minutesLeft = Math.max(0, block.durationMinutes - loggedMinutes);
      if (minutesLeft > 0) {
        next.push({
          id: `plan:${today}:${block.id}`,
          title: `${block.title} is still on today’s plan`,
          detail: `${minutesLeft} planned minute${minutesLeft === 1 ? '' : 's'} left to log.`,
          section: 'today-plan',
          tone: 'blue',
        });
      }
    });

    data.revisions
      .filter((revision) => revision.status === 'Pending' && revision.scheduledDate <= today)
      .forEach((revision) => {
        const overdue = revision.scheduledDate < today;
        next.push({
          id: `revision:${today}:${revision.id}`,
          title: `${overdue ? 'Overdue revision' : 'Revision due today'}: ${revision.topicName}`,
          detail: revision.subjectName,
          section: 'revisions',
          tone: overdue ? 'rose' : 'amber',
        });
      });

    data.goals
      .filter((goal) => goal.status === 'Active' && goal.deadline)
      .forEach((goal) => {
        const daysLeft = dayDifference(today, goal.deadline!);
        if (daysLeft > 3) return;
        const detail = daysLeft < 0
          ? `Overdue by ${Math.abs(daysLeft)} day${Math.abs(daysLeft) === 1 ? '' : 's'}.`
          : daysLeft === 0
            ? 'Deadline is today.'
            : daysLeft === 1
              ? 'Deadline is tomorrow.'
              : `Deadline in ${daysLeft} days.`;
        next.push({
          id: `goal:${today}:${goal.id}`,
          title: `Goal deadline: ${goal.title}`,
          detail,
          section: 'goals',
          tone: daysLeft < 0 ? 'rose' : 'amber',
        });
      });

    return next;
  }, [data.goals, data.revisions, data.sessions, data.studyPlan, data.todayDate]);

  const visibleReminders = reminders.filter((reminder) => !dismissedIds.includes(reminder.id));

  const dismissReminder = (id: string) => {
    const updated = [...dismissedIds, id];
    setDismissedIds(updated);
    window.localStorage.setItem(dismissedKey, JSON.stringify(updated));
  };

  const enableBrowserAlerts = async () => {
    if (!('Notification' in window)) {
      toast.error('Browser notifications are not supported in this browser.');
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      toast.info('Browser alerts were not enabled. You can still see reminders here.');
      return;
    }
    window.localStorage.setItem(`learntrack-browser-alerts:${data.profile.uid}`, 'true');
    setBrowserAlertsEnabled(true);
    toast.success('Browser alerts enabled while LearnTrack is open.');
  };

  useEffect(() => {
    if (!browserAlertsEnabled || visibleReminders.length === 0 || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    const lastNoticeKey = `learntrack-browser-alert-date:${data.profile.uid}`;
    if (window.localStorage.getItem(lastNoticeKey) === data.todayDate) return;

    const summary = `${visibleReminders.length} reminder${visibleReminders.length === 1 ? '' : 's'}: ${visibleReminders
      .slice(0, 3)
      .map((reminder) => reminder.title)
      .join('; ')}`;
    new Notification('LearnTrack reminders', { body: summary });
    window.localStorage.setItem(lastNoticeKey, data.todayDate);
  }, [browserAlertsEnabled, data.profile.uid, data.todayDate, visibleReminders]);

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setOpen(true)}
        aria-label={`Open notifications${visibleReminders.length ? `, ${visibleReminders.length} active` : ''}`}
        className="relative"
      >
        <Bell className="h-4 w-4" />
        {visibleReminders.length > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-semibold leading-none text-primary-foreground">
            {visibleReminders.length > 9 ? '9+' : visibleReminders.length}
          </span>
        )}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Notifications</DialogTitle>
            <DialogDescription>
              Reminders for today’s plan, revisions, and goal deadlines.
            </DialogDescription>
          </DialogHeader>

          <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background/60 p-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {browserAlertsEnabled ? <Bell className="h-4 w-4 text-primary" /> : <BellOff className="h-4 w-4" />}
              <span>{browserAlertsEnabled ? 'Browser alerts enabled while the app is open.' : 'Browser alerts are optional and work while the app is open.'}</span>
            </div>
            <Button size="sm" variant="outline" onClick={enableBrowserAlerts} disabled={browserAlertsEnabled}>
              {browserAlertsEnabled ? <Check className="h-3.5 w-3.5" /> : <Bell className="h-3.5 w-3.5" />}
              {browserAlertsEnabled ? 'Enabled' : 'Enable'}
            </Button>
          </div>

          {visibleReminders.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border px-4 py-10 text-center">
              <Check className="mx-auto h-5 w-5 text-emerald-500" />
              <p className="mt-2 text-sm font-medium">You’re all caught up.</p>
              <p className="mt-1 text-xs text-muted-foreground">No plan, revision, or goal reminders right now.</p>
            </div>
          ) : (
            <div className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
              {visibleReminders.map((reminder) => (
                <div key={reminder.id} className="flex items-start gap-3 rounded-lg border border-border bg-background/60 p-3">
                  <span className={`mt-0.5 rounded-full p-1.5 ${reminder.tone === 'rose' ? 'bg-rose-500/10 text-rose-500' : reminder.tone === 'amber' ? 'bg-amber-500/10 text-amber-500' : 'bg-primary/10 text-primary'}`}>
                    <Clock3 className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-foreground">{reminder.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{reminder.detail}</p>
                    <div className="mt-2 flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs"
                        onClick={() => {
                          setOpen(false);
                          onNavigate(reminder.section);
                        }}
                      >
                        Open <ExternalLink className="h-3 w-3" />
                      </Button>
                      <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => dismissReminder(reminder.id)}>
                        Dismiss
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
