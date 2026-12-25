import { useMemo, useState } from 'react';
import { CalendarDays, Clock3, Target } from 'lucide-react';
import { format, parseISO, startOfMonth, startOfYear, subMonths } from 'date-fns';
import type { HeatmapDay } from '@/src/shared/types.ts';
import { formatDuration } from '@/src/lib/utils.ts';

interface ActivityHeatmapProps {
  days: HeatmapDay[];
  onSelectDate?: (date: string) => void;
}

const LEVEL_COLORS: Record<HeatmapDay['level'], string> = {
  0: 'var(--heatmap-0)',
  1: 'var(--heatmap-1)',
  2: 'var(--heatmap-2)',
  3: 'var(--heatmap-3)',
  4: 'var(--heatmap-4)',
};

export function ActivityHeatmap({ days, onSelectDate }: ActivityHeatmapProps) {
  const [hovered, setHovered] = useState<HeatmapDay | null>(null);
  const [range, setRange] = useState<'3m' | '6m' | 'year'>('3m');

  const visibleDays = useMemo(() => {
    if (days.length === 0) return [];
    const lastDay = parseISO(days[days.length - 1].date);
    const cutoff = range === 'year'
      ? startOfYear(lastDay)
      : startOfMonth(subMonths(lastDay, range === '3m' ? 2 : 5));
    return days.filter((day) => parseISO(day.date) >= cutoff);
  }, [days, range]);

  const weeks = useMemo(() => {
    if (visibleDays.length === 0) return [];
    const firstDate = parseISO(visibleDays[0].date);
    const startPad = firstDate.getDay(); // 0=Sun..6=Sat
    const padded: (HeatmapDay | null)[] = [
      ...Array.from({ length: startPad }, () => null),
      ...visibleDays,
    ];
    const cols: (HeatmapDay | null)[][] = [];
    for (let i = 0; i < padded.length; i += 7) {
      cols.push(padded.slice(i, i + 7));
    }
    return cols;
  }, [visibleDays]);

  const monthLabels = useMemo(() => {
    const labels: { colIndex: number; label: string }[] = [];
    let lastMonth = '';
    weeks.forEach((col, colIndex) => {
      const firstReal = col.find((c) => c !== null);
      if (!firstReal) return;
      const m = firstReal.date.slice(0, 7);
      if (m !== lastMonth) {
        lastMonth = m;
        const partialLeadingMonth = colIndex === 0 && Number(firstReal.date.slice(8, 10)) > 1;
        if (!partialLeadingMonth) labels.push({ colIndex, label: format(parseISO(firstReal.date), 'MMM') });
      }
    });
    return labels;
  }, [weeks]);

  const activeDays = visibleDays.filter((day) => day.minutes > 0).length;
  const totalMinutes = visibleDays.reduce((sum, day) => sum + day.minutes, 0);
  const consistency = visibleDays.length ? Math.round((activeDays / visibleDays.length) * 100) : 0;

  return (
    <div className="space-y-3">
      <div className="inline-flex rounded-full border border-border bg-secondary/40 p-1">
        {([
          ['3m', '3 Months'],
          ['6m', '6 Months'],
          ['year', 'This Year'],
        ] as const).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setRange(value)}
            aria-pressed={range === value}
            className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors ${range === value ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex flex-col gap-1.5 min-w-max">
          {/* Month markers */}
          <div className="flex pl-8 relative h-4 text-[11px] text-muted-foreground font-mono">
            {monthLabels.map((m) => (
              <span
                key={`${m.colIndex}-${m.label}`}
                style={{ position: 'absolute', left: `${32 + m.colIndex * 40}px` }}
              >
                {m.label}
              </span>
            ))}
          </div>

          <div className="flex gap-1.5">
            {/* Weekday labels */}
            <div className="flex flex-col justify-between py-0.5 pr-1 text-[10px] text-muted-foreground font-mono w-7 shrink-0">
              <span></span>
              <span>Mon</span>
              <span></span>
              <span>Wed</span>
              <span></span>
              <span>Fri</span>
              <span></span>
            </div>

            {/* Week columns */}
            <div className="flex gap-[20px]">
              {weeks.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-2">
                  {Array.from({ length: 7 }).map((_, dIdx) => {
                    const cell = week[dIdx];
                    if (!cell) {
                      return <div key={dIdx} className="h-5 w-5" />;
                    }
                    return (
                      <button
                        key={cell.date}
                        type="button"
                        onMouseEnter={() => setHovered(cell)}
                        onMouseLeave={() => setHovered(null)}
                        onFocus={() => setHovered(cell)}
                        onBlur={() => setHovered(null)}
                        onClick={() => onSelectDate?.(cell.date)}
                        title={`${cell.date}: ${cell.minutes > 0 ? formatDuration(cell.minutes) : 'No activity'}`}
                        aria-label={`${cell.date}, ${cell.sessions} sessions, ${formatDuration(cell.minutes)}`}
                        className="h-5 w-5 rounded-[4px] transition-transform duration-150 hover:scale-125 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                        style={{ backgroundColor: LEVEL_COLORS[cell.level] }}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 divide-x divide-border rounded-xl border border-primary/15 bg-primary/[0.035] py-2.5">
        <div className="flex items-center justify-center gap-2 px-2">
          <CalendarDays className="h-4 w-4 shrink-0 text-blue-500" />
          <div>
            <p className="font-mono text-sm font-semibold tabular-nums text-foreground">{activeDays}</p>
            <p className="text-[10px] text-muted-foreground">Learning days</p>
          </div>
        </div>
        <div className="flex items-center justify-center gap-2 px-2">
          <Clock3 className="h-4 w-4 shrink-0 text-violet-500" />
          <div>
            <p className="font-mono text-sm font-semibold tabular-nums text-foreground">{formatDuration(totalMinutes)}</p>
            <p className="text-[10px] text-muted-foreground">Study time</p>
          </div>
        </div>
        <div className="flex items-center justify-center gap-2 px-2">
          <Target className="h-4 w-4 shrink-0 text-emerald-500" />
          <div>
            <p className="font-mono text-sm font-semibold tabular-nums text-foreground">{consistency}%</p>
            <p className="text-[10px] text-muted-foreground">Consistency</p>
          </div>
        </div>
      </div>

      {/* Footer readout + intensity legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <div className="font-mono tabular-nums min-h-[18px]">
          {hovered ? (
            <span>
              <strong className="text-foreground font-medium">
                {format(parseISO(hovered.date), 'EEE, MMM d, yyyy')}
              </strong>{' '}
              · {hovered.sessions} session{hovered.sessions === 1 ? '' : 's'} ·{' '}
              {hovered.minutes > 0 ? formatDuration(hovered.minutes) : 'No study logged'}
              {hovered.problems > 0 ? ` · ${hovered.problems} problems` : ''}
            </span>
          ) : (
            <span>Hover or click any day to inspect activity details.</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-[11px]">
          <span>Less</span>
          {([0, 1, 2, 3, 4] as const).map((lvl) => (
            <span
              key={lvl}
              className="inline-block h-[11px] w-[11px] rounded-[2px]"
              style={{ backgroundColor: LEVEL_COLORS[lvl] }}
            />
          ))}
          <span>More</span>
        </div>
      </div>
    </div>
  );
}
