import { useEffect, useState } from 'react';
import { CalendarDays, Clock3 } from 'lucide-react';
import { formatDisplayDate } from '@/src/lib/utils.ts';

function getDeadlineTime(deadline: string, now: number) {
  const [year, month, day] = deadline.split('-').map(Number);
  const dueAt = new Date(year, month - 1, day, 23, 59, 59, 999).getTime();
  const totalMinutes = Math.ceil(Math.abs(dueAt - now) / 60_000);
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;
  const time = [days ? `${days}d` : '', hours ? `${hours}h` : '', !days && minutes ? `${minutes}m` : '']
    .filter(Boolean)
    .join(' ');

  if (dueAt < now) return `Overdue by ${time || 'less than 1m'}`;
  const remaining = [hours ? `${hours}h` : '', !days && minutes ? `${minutes}m` : '']
    .filter(Boolean)
    .join(' ');
  return `${days ? `${days} day${days === 1 ? '' : 's'}` : 'Due today'} · ${remaining || '<1m'} left`;
}

export function GoalDeadline({ deadline }: { deadline: string }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(interval);
  }, []);

  const [year, month, day] = deadline.split('-').map(Number);
  const dueAt = new Date(year, month - 1, day, 23, 59, 59, 999).getTime();
  const overdue = dueAt < now;
  const daysLeft = Math.ceil((dueAt - now) / (24 * 60 * 60 * 1000));
  const tone = overdue
    ? 'bg-destructive/10 text-destructive ring-destructive/25'
    : daysLeft <= 3
      ? 'bg-amber-500/10 text-amber-700 ring-amber-500/25 dark:text-amber-300'
      : daysLeft <= 7
        ? 'bg-violet-500/10 text-violet-700 ring-violet-500/25 dark:text-violet-300'
        : daysLeft <= 14
          ? 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300'
          : 'bg-blue-500/10 text-blue-700 ring-blue-500/25 dark:text-blue-300';

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1 text-muted-foreground">
        <CalendarDays className="h-3 w-3 text-blue-500" />
        Due {formatDisplayDate(deadline, 'MMM d, yyyy')}
      </span>
      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 font-semibold tabular-nums ring-1 ring-inset ${tone}`}>
        <Clock3 className="h-3 w-3" />
        {getDeadlineTime(deadline, now)}
      </span>
    </span>
  );
}
