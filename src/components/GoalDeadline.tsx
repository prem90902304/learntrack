import { useEffect, useState } from 'react';
import { Clock3 } from 'lucide-react';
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

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="text-muted-foreground">Due {formatDisplayDate(deadline, 'MMM d, yyyy')}</span>
      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 font-semibold tabular-nums ring-1 ring-inset ${overdue
        ? 'bg-destructive/10 text-destructive ring-destructive/25'
        : 'bg-amber-500/10 text-amber-700 ring-amber-500/25 dark:text-amber-300'
      }`}>
        <Clock3 className="h-3 w-3" />
        {getDeadlineTime(deadline, now)}
      </span>
    </span>
  );
}
